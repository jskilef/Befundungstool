'use strict';
// Browser-local AI with the app's real CPU worker and a synthetic Transformers.js module (no model inference).
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const runtime = require('../helpers/runtime.cjs');
const { PINNED } = require('../../src/ai/local.js');

// Runs inside the real worker. Behaviour is driven by markers in the synthetic report text.
const fakeRuntime = `
export const env = ${runtime.ENV};
export async function pipeline(task, model, options) {
  options.progress_callback({status: 'progress', progress: 100});
  let lastMessages = null;
  // Version 4 finds a tokenizer only under a path that is not a URL.
  if (env.allowLocalModels && (/^https?:/.test(env.localModelPath) || !(await fetch(env.localModelPath + model + '/tokenizer.json')).ok)) throw new Error('no tokenizer');
  const generator = async rendered => {
    const content = lastMessages.at(-1).content;
    const payload = JSON.parse(content.slice(content.indexOf('{"language"')));
    const findings = payload.sections.find(s => s.id === 'findings') || payload.sections[0];
    if (findings.text.includes('FAKE_HANG')) await new Promise(() => {});
    if (findings.text.includes('FAKE_PROSE')) return [{generated_text: 'The report looks fine.'}];
    const checked = Object.values(env.backends.onnx.wasm.wasmPaths).every(url => url.startsWith('blob:'));
    const info = [model, options.revision, options.dtype, options.device, 'merged:' + (lastMessages.length === 1), 'checked:' + checked].join('|');
    // Like a real model: rewritten sections only for Revise (a Review answer with sections is rejected).
    const review = lastMessages.map(m => m.content).join(' ').includes('Nur prüfen');
    return [{generated_text: JSON.stringify({...(review ? {} : {sections: [{id: findings.id, text: findings.text.replace('gross', 'groß')}]}), issues: [{category: 'runtime', detail: info}], changes: []})}];
  };
  generator.tokenizer = () => ({input_ids: {dims: [1, 100]}});
  generator.tokenizer.apply_chat_template = messages => { lastMessages = messages; return 'rendered'; };
  generator.dispose = async () => {};
  return generator;
}`;
const files = { [runtime.URLS.transformers3]: fakeRuntime, [runtime.URLS.transformers4]: fakeRuntime, ...runtime.ONNX_FILES };
const html = runtime.expecting(fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8'), files);

function makeFolder(name, files) {
  const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bt-model-')), name);
  for (const [rel, content] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(dir, rel)), { recursive: true });
    fs.writeFileSync(path.join(dir, rel), content);
  }
  return dir;
}

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], external = [];
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (files[url]) return route.fulfill(runtime.respond(files[url]));
      if (url.startsWith('blob:')) return route.continue();
      external.push(url);
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    const waitStatus = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text, { timeout: 20000 });

    const ui = require('../helpers/ui.cjs');
    await ui.openSettings(page, 'ai');
    await page.selectOption('#aiProvider', 'wasm');
    for (const id of ['#aiEndpoint', '#aiKey', '#aiModel']) assert(await page.locator(id).isHidden(), id + ' hidden in local mode');
    assert.equal(await page.inputValue('#aiLocalModel'), 'onnx-community/Qwen3-0.6B-ONNX');
    assert.equal(await page.locator('#aiDestination').textContent(), 'Befundverarbeitung: auf diesem Gerät · CPU / WASM');
    assert.equal(await page.locator('#aiModelDownload').getAttribute('href'), 'https://huggingface.co/onnx-community/Qwen3-0.6B-ONNX/tree/' + PINNED['onnx-community/Qwen3-0.6B-ONNX'].revision);
    await ui.configureAi(page, { reviewPrompt: 'Eigene Prüfanweisung.' });
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: auf diesem Gerät');

    // Preset CPU model: real worker, synthetic runtime, per-section result.
    await page.locator('#findings').fill('Herz normal gross.');
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    assert.equal(await page.inputValue('.ai-draft'), 'Herz normal groß.');
    assert.equal(await page.locator('#aiNotes .ai-issue').textContent(), 'runtimeonnx-community/Qwen3-0.6B-ONNX|' + PINNED['onnx-community/Qwen3-0.6B-ONNX'].revision + '|q8|wasm|merged:false|checked:true');
    assert.equal(await page.locator('#aiModelProgress').textContent(), 'Browser-Modell bereit.');
    assert(await page.locator('#aiRevise').isEnabled());

    // A revision that cannot fit the CPU worker's 1,024 new tokens is refused before the worker runs.
    await page.locator('#findings').fill('Synthetischer Befund. '.repeat(46));
    await page.locator('#aiRevise').click();
    await waitStatus('Der Befund ist zu lang für den Kontext dieses Modells.');
    assert.match(await page.locator('#aiStatus').textContent(), /\(etwa 1\.\d{3} \/ 1\.024 Token\)$/);
    assert(await page.locator('#aiRawBox').isHidden());

    // Unstructured output is rejected and shown as raw text.
    await page.locator('#findings').fill('FAKE_PROSE');
    await page.locator('#aiReview').click();
    await waitStatus('Das Modell hat keine gültige strukturierte Antwort');
    assert.equal(await page.locator('#aiRaw').textContent(), 'The report looks fine.');

    // Cancel a hanging generation, then recover with a fresh worker.
    await page.locator('#findings').fill('FAKE_HANG');
    await page.locator('#aiReview').click();
    await page.waitForFunction(() => document.querySelector('#aiModelProgress').textContent === 'Lokale Erzeugung läuft…');
    await page.locator('#aiCancel').click();
    await waitStatus('Abgebrochen');
    assert.equal(await page.locator('#aiModelProgress').textContent(), 'Browser-Modell entladen.');
    await page.locator('#findings').fill('Herz normal gross.');
    await page.locator('#aiReview').click();
    await waitStatus('Prüfung abgeschlossen');

    // Custom ONNX folder: detected format and weights, Gemma merges the system prompt, files are used locally.
    await ui.openSettings(page, 'ai');
    await page.selectOption('#aiLocalModel', 'custom-local');
    assert(await page.locator('#aiCustomRows').isVisible());
    assert(await page.locator('#aiModelDownload').isHidden());
    await ui.closeSettings(page);
    await page.locator('#aiReview').click();
    await waitStatus('Zum Fortfahren einen eigenen Modellordner wählen.');
    await ui.openSettings(page, 'ai');
    const onnxDir = makeFolder('Synthetic-Gemma-ONNX', { 'config.json': '{"model_type":"gemma3"}', 'tokenizer.json': '{}', 'onnx/model_q4.onnx': 'x' });
    await page.locator('#aiModelFolder').setInputFiles(onnxDir);
    await page.waitForFunction(() => document.querySelector('#aiFolderStatus').textContent.startsWith('Lokale Modelldateien geladen'));
    assert.equal(await page.locator('#aiFolderStatus').textContent(), 'Lokale Modelldateien geladen: 3 · Synthetic-Gemma-ONNX · ONNX');
    assert.equal(await page.inputValue('#aiCustomDtype'), 'q4');
    await ui.closeSettings(page);
    await page.locator('#aiReview').click();
    await waitStatus('Prüfung abgeschlossen');
    assert.equal(await page.locator('#aiNotes .ai-issue').textContent(), 'runtimelocal-model||q4|wasm|merged:true|checked:true');

    // MLC folders need WebGPU.
    await ui.openSettings(page, 'ai');
    const mlcDir = makeFolder('Synthetic-MLC', { 'mlc-chat-config.json': '{}', 'tensor-cache.json': '{"records":[{"dataPath":"p.bin"}]}', 'p.bin': 'x', 'tokenizer.json': '{}', 'lib.wasm': 'x' });
    await page.locator('#aiModelFolder').setInputFiles(mlcDir);
    await page.waitForFunction(() => document.querySelector('#aiFolderStatus').textContent.startsWith('MLC-Modelle benötigen'));
    await page.locator('#aiClearFolder').click();
    assert.equal(await page.locator('#aiFolderStatus').textContent(), 'Zum Fortfahren einen eigenen Modellordner wählen.');

    // WebGPU mode reports missing WebGPU instead of falling back to anything else.
    await page.selectOption('#aiProvider', 'webllm');
    assert.equal(await page.locator('#aiDestination').textContent(), 'Befundverarbeitung: auf diesem Gerät · WebGPU');
    await ui.closeSettings(page);
    await page.locator('#aiReview').click();
    await waitStatus('WebGPU ist auf diesem Computer nicht verfügbar');
    await ui.openSettings(page, 'ai');

    // Local settings persist without folders; model files must be selected again after reload.
    await page.selectOption('#aiProvider', 'wasm');
    await page.selectOption('#aiLocalModel', 'HuggingFaceTB/SmolLM2-135M-Instruct');
    await page.reload();
    assert.equal(await page.inputValue('#aiProvider'), 'wasm');
    assert.equal(await page.inputValue('#aiLocalModel'), 'HuggingFaceTB/SmolLM2-135M-Instruct');

    assert.deepEqual(external, [], 'no requests besides the synthetic runtime');
    assert.deepEqual(errors, []);
    console.log('Lokale KI: echter CPU-Worker, Ergebnisse je Abschnitt, ungültige Ausgaben, Abbruch und Neustart, eigener ONNX-Ordner, MLC-Prüfung, fehlendes WebGPU, gespeicherte Auswahl bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
