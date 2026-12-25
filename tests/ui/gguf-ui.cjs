'use strict';
// GGUF model file in the browser: file check, fake llama.cpp runtime (no inference), structured request, chip, reload.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');
const { buildGguf } = require('../helpers/gguf.cjs');

const runtime = require('../helpers/runtime.cjs');
// Fake wllama: records what the app passes and answers in pieces, from the report sections it receives.
// Requests without onData only prepare the instructions. window.__hold keeps an answer half finished.
const fakeRuntime = `
export class Wllama {
  constructor(paths) { window.__wllama = { paths, loads: [], prepared: [], chats: [] }; }
  isSupportWebGPU() { return false; }
  async loadModel(files, params) { window.__wllama.loads.push({ names: files.map(f => f.name), n_ctx: params.n_ctx }); }
  async createChatCompletion(options) {
    const { onData, abortSignal, ...plain } = options;
    window.__wllama[onData ? 'chats' : 'prepared'].push(plain);
    if (!onData) return;
    const input = options.messages[1].content;
    const revise = () => ({ sections: [{ id: 'findings', text: JSON.parse(input).sections.find(s => s.id === 'findings').text.replace('gross', 'groß') }], issues: [], changes: [] });
    const text = JSON.stringify(input.startsWith('{') ? revise() : { typos: [] });
    const piece = (content, finish_reason, predicted_n) => onData({ choices: [{ delta: { content }, finish_reason }], timings: { predicted_n, predicted_per_second: 11.6 } });
    onData({ choices: [], prompt_progress: { total: 500, cache: 300, processed: 350 } });
    if (window.__hold) await window.__hold('read');
    piece(text.slice(0, 10), null, 4);
    if (window.__hold) await window.__hold('write');
    piece(text.slice(10), 'stop', 20);
  }
  async exit() { window.__wllama.exited = true; }
  setCompat(compat) { window.__wllama.compat = compat; }
}`;
const files = { [runtime.URLS.wllama]: fakeRuntime, [runtime.URLS.wllamaWasm]: 'synthetic wasm' };
const html = runtime.expecting(fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8'), files);

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-gguf-'));
  const modelPath = path.join(dir, 'radgen-synthetic-Q4_K_M.gguf');
  fs.writeFileSync(modelPath, buildGguf({ tensors: [{ name: 'a', size: 100 }, { name: 'b', size: 200 }], arch: 'mistral3' }));
  const notGguf = path.join(dir, 'notes.gguf');
  fs.writeFileSync(notGguf, 'not a model');

  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], external = [];
  try {
    const context = await browser.newContext();
    await context.addInitScript(() => Object.defineProperty(Navigator.prototype, 'gpu', { get: () => undefined }));
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (files[url]) return route.fulfill(runtime.respond(files[url]));
      external.push(url);
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    const waitStatus = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text);

    await ui.openSettings(page, 'ai');
    await page.selectOption('#aiProvider', 'gguf');
    for (const id of ['#aiEndpoint', '#aiKey', '#aiModel', '#aiLocalModel']) assert(await page.locator(id).isHidden(), id + ' hidden');
    assert(await page.locator('#aiGgufFile').isVisible());
    assert.match(await page.locator('#aiCoresHint').textContent(), /nur auf einem Prozessorkern/, 'page without isolation');
    assert(await page.locator('#aiCoresHint').isVisible());
    assert.equal(await page.locator('#aiDestination').textContent(), 'Befundverarbeitung: auf diesem Gerät · GGUF · CPU');
    await page.locator('#aiGgufFile').setInputFiles(notGguf);
    await page.waitForFunction(() => document.querySelector('#aiGgufStatus').textContent === 'Keine GGUF-Datei');
    await ui.closeSettings(page);
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: auf diesem Gerät · Modelldatei fehlt');
    await page.locator('#findings').fill('Herz normal gross.');
    await page.locator('#aiReview').click();
    await waitStatus('Eine GGUF-Modelldatei wählen.');

    await ui.openSettings(page, 'ai');
    await page.locator('#aiGgufFile').setInputFiles(modelPath);
    await page.waitForFunction(() => document.querySelector('#aiGgufStatus').textContent.startsWith('GGUF-Modell gewählt'));
    assert.match(await page.locator('#aiGgufStatus').textContent(), /radgen-synthetic-Q4_K_M\.gguf · 0\.0 GB · mistral3$/);
    // The chosen model is loaded at once and reads all instructions up to the report, without report text: Revise,
    // the four questions of Review and the draft of the impression.
    await page.waitForFunction(() => document.querySelector('#aiGgufProgress').textContent === 'Browser-Modell bereit. (CPU)');
    const prepared = await page.evaluate(() => window.__wllama.prepared);
    assert.equal(prepared.length, 6);
    for (const [i, { messages, max_tokens }] of prepared.entries()) {
      assert.equal(max_tokens, 1);
      if (i) assert.equal(messages[1].content, '');
      else assert.match(messages[1].content, /^\{"language":.*"template":\{.*\},"sections":\[$/);
      assert(!JSON.stringify(messages).includes('Herz normal gross'), 'no report text');
    }
    await ui.closeSettings(page);
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: auf diesem Gerät · radgen-synthetic-Q4_K_M');

    // Progress next to the report while the model reads and writes; gone afterwards.
    await page.evaluate(() => { window.__hold = step => new Promise(resolve => { window.__held = step; window.__go = resolve; }); });
    const step = () => page.locator('#aiStep').textContent();
    await page.locator('#aiRevise').click();
    await page.waitForFunction(() => window.__held === 'read');
    assert.equal(await step(), 'Befund wird gelesen: 25 %');
    assert.equal(await page.locator('#aiStatus').textContent(), 'Wird überarbeitet…');
    await page.evaluate(() => window.__go());
    await page.waitForFunction(() => window.__held === 'write');
    assert.equal(await step(), 'Antwort wird geschrieben: 4 Token (12/s)');
    await page.evaluate(() => { const go = window.__go; window.__hold = null; go(); });
    await waitStatus('Überarbeitung abgeschlossen');
    assert.equal(await step(), '');
    const state = await page.evaluate(() => window.__wllama);
    assert.match(state.paths.default, /^blob:/, 'checked copy of the WebAssembly file');
    assert.equal(state.compat, null, 'no unchecked fallback download');
    assert.deepEqual(state.loads, [{ names: ['model-00001-of-00001.gguf'], n_ctx: 8192 }]);
    assert.match(state.chats[0].grammar, /^section0 ::= .*findings/m, 'grammar bound to the sent sections');
    assert(!/^section1 ::=/m.test(state.chats[0].grammar));
    for (const { messages } of prepared) {
      const same = messages[0].content === state.chats[0].messages[0].content;
      assert.equal(same, messages === prepared[0].messages, 'one instruction for each action');
      if (same) assert(state.chats[0].messages[1].content.startsWith(messages[1].content), 'the request continues exactly what was prepared');
    }
    assert.deepEqual(JSON.parse(state.chats[0].messages[1].content).sections.map(s => s.id), ['findings']);
    assert.equal(await page.locator('.ai-section[data-section=findings] ins').textContent(), 'groß');
    assert.equal(await page.locator('#aiGgufProgress').textContent(), 'Browser-Modell bereit. (CPU)');

    // A report that cannot fit the 8,192-token context: one specific message with token counts,
    // nothing generated, no raw or partial output.
    const chatsBefore = await page.evaluate(() => window.__wllama.chats.length);
    await page.locator('#findings').fill('Synthetischer Befund ohne Bedeutung. '.repeat(900));
    await page.locator('#aiRevise').click();
    await waitStatus('Der Befund ist zu lang für den Kontext dieses Modells.');
    assert.match(await page.locator('#aiStatus').textContent(), /\(etwa [\d.]+ \/ 8\.192 Token\)$/);
    assert.equal(await page.evaluate(() => window.__wllama.chats.length), chatsBefore, 'nothing generated');
    assert(await page.locator('#aiRawBox').isHidden(), 'no raw output');
    await page.locator('#findings').fill('Herz normal gross.');

    // Second request reuses the loaded model; unloading works; the file must be chosen again after reload.
    await page.locator('#aiReview').click();
    await waitStatus('Prüfung abgeschlossen');
    assert.equal((await page.evaluate(() => window.__wllama.loads.length)), 1);
    const question = (await page.evaluate(() => window.__wllama.chats)).at(-1);
    assert(prepared.slice(1).some(p => p.messages[0].content === question.messages[0].content), 'Review asks with instructions the model has read');
    assert.match(question.grammar, /^word ::= "normal"$/m, 'only words of the report can be named');
    assert.equal(question.temperature, 0);
    await ui.openSettings(page, 'ai');
    await page.locator('#aiGgufUnload').click();
    assert.equal(await page.locator('#aiGgufProgress').textContent(), 'Browser-Modell entladen.');
    await ui.closeSettings(page);
    await page.reload();
    assert.equal(await page.inputValue('#aiProvider'), 'gguf');
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: auf diesem Gerät · Modelldatei fehlt');

    assert.deepEqual(external, [], 'only the (fake) runtime is fetched');
    assert.deepEqual(errors, []);
    console.log('GGUF UI: Dateiprüfung, Laufzeit über jsDelivr (simuliert), strukturierte Anfrage, Wiederverwendung, Entladen, Neuauswahl nach Neuladen bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
