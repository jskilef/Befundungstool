'use strict';
// Content-Security-Policy, embedding by other pages, changed program files and file:// pages (audit R1/R2).
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { createServer } = require('../../server/local-server.cjs');
const { buildGguf } = require('../helpers/gguf.cjs');
const runtime = require('../helpers/runtime.cjs');
const ui = require('../helpers/ui.cjs');

const dist = path.join(__dirname, '../../dist');
const html = fs.readFileSync(path.join(dist, 'befundungstool.html'), 'utf8');

// Like wllama: answers from a module worker of its own, which reads the WebAssembly file.
const fakeWllama = `
export class Wllama {
  constructor(paths) { this.paths = paths; }
  isSupportWebGPU() { return false; }
  setCompat() {}
  async loadModel() {
    const source = 'fetch(' + JSON.stringify(this.paths.default) + ').then(r => r.text()).then(postMessage, e => postMessage(String(e)))';
    const worker = new Worker(URL.createObjectURL(new Blob([source], { type: 'text/javascript' })), { type: 'module' });
    this.wasm = await new Promise((resolve, reject) => { worker.onmessage = e => resolve(e.data); worker.onerror = () => reject(new Error('worker blocked')); });
    worker.terminate();
  }
  async createChatCompletion(options) { options.onData?.({ choices: [{ finish_reason: 'stop', delta: { content: JSON.stringify({ issues: [{ category: 'wasm', detail: this.wasm }], changes: [] }) } }] }); }
  async exit() {}
}`;
const files = { [runtime.URLS.wllama]: fakeWllama, [runtime.URLS.wllamaWasm]: 'synthetic wasm' };

// Tries to run foreign code in every common way. Returns the ways that worked.
const attack = () => new Promise(resolve => {
  window.ran = [];
  const inline = document.createElement('script');
  inline.textContent = 'window.ran.push("inline script")';
  document.head.append(inline);
  const remote = document.createElement('script');
  remote.src = 'https://cdn.jsdelivr.net/npm/evil@1.0.0/index.js';
  document.head.append(remote);
  const box = document.createElement('div');
  box.innerHTML = '<img src="data:," onerror="window.ran.push(\'event handler\')"><a href="javascript:window.ran.push(\'link\')">x</a>';
  document.body.append(box);
  box.querySelector('a').click();
  // In a timer: Playwright itself lifts the eval ban while its own call runs.
  setTimeout(() => { try { (0, eval)('window.ran.push("eval")'); } catch { /* expected */ } }, 0);
  setTimeout(() => { box.remove(); resolve(window.ran); }, 300);
});

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bt-security-'));
  const page1 = path.join(dir, 'befundungstool.html');
  fs.writeFileSync(page1, runtime.expecting(html, files));
  const model = path.join(dir, 'synthetic-Q4_K_M.gguf');
  fs.writeFileSync(model, buildGguf({ tensors: [{ name: 'a', size: 100 }], arch: 'mistral3' }));

  const server = createServer({ root: dist });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const launcher = `http://127.0.0.1:${server.address().port}/`;
  const outer = http.createServer((req, res) => res.setHeader('Content-Type', 'text/html').end(`<iframe src="${launcher}"></iframe>`));
  await new Promise(r => outer.listen(0, '127.0.0.1', r));

  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const context = await browser.newContext();
    let tampered = false;
    await context.route('https://**/*', route => {
      const url = route.request().url();
      if (url.includes('/evil@')) return route.fulfill(runtime.respond('window.ran.push("remote script")'));
      return files[url] ? route.fulfill(runtime.respond(files[url] + (tampered ? '/* changed */' : ''))) : route.abort();
    });
    const open = async url => {
      const page = await context.newPage();
      page.on('pageerror', e => errors.push(e.message));
      await page.addInitScript(() => { window.violations = []; document.addEventListener('securitypolicyviolation', e => window.violations.push(e.violatedDirective + ' ' + e.blockedURI)); });
      await page.goto(url);
      return page;
    };

    for (const url of [pathToFileURL(page1).href, launcher]) {
      const page = await open(url);
      await page.locator('#findings').fill('Synthetischer Befund.');
      await ui.openSettings(page, 'ai');
      await ui.closeSettings(page);
      assert.deepEqual(await page.evaluate(() => window.violations), [], 'the app itself respects the policy: ' + url);
      assert.deepEqual(await page.evaluate(attack), [], 'no foreign code runs: ' + url);
      await page.close();
    }

    // Another page cannot embed the app from the launcher.
    const headers = (await fetch(launcher)).headers;
    assert.equal(headers.get('x-frame-options'), 'DENY');
    assert.equal(headers.get('content-security-policy'), "frame-ancestors 'none'");
    const embedding = await context.newPage();
    await embedding.goto(`http://127.0.0.1:${outer.address().port}/`);
    assert.equal(await embedding.frames()[1].locator('#findings').count(), 0);
    await embedding.close();

    // GGUF on a file:// page: wllama's own worker starts and can read the checked file.
    const page = await open(pathToFileURL(page1).href);
    const status = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text, { timeout: 15000 });
    await page.locator('#findings').fill('Synthetischer Befund.');
    await ui.openSettings(page, 'ai');
    await page.selectOption('#aiProvider', 'gguf');
    await page.locator('#aiGgufFile').setInputFiles(model);
    await page.waitForFunction(() => document.querySelector('#aiGgufStatus').textContent.startsWith('GGUF-Modell gewählt'));
    await ui.configureAi(page, { reviewPrompt: 'Eigene Prüfanweisung.' });
    await page.locator('#aiReview').click();
    await status('Prüfung abgeschlossen');
    assert.equal(await page.locator('#aiNotes .ai-issue').textContent(), 'wasmsynthetic wasm');
    assert.deepEqual(await page.evaluate(() => window.violations), []);

    // A changed program file is refused, never run.
    tampered = true;
    await ui.openSettings(page, 'ai');
    await page.locator('#aiGgufFile').setInputFiles(model);
    await page.selectOption('#aiProvider', 'wasm');
    await page.selectOption('#aiProvider', 'gguf');
    fs.utimesSync(model, 1, 1);
    await page.locator('#aiGgufFile').setInputFiles(model);
    await ui.closeSettings(page);
    await page.locator('#aiReview').click();
    await status('Eine Programmdatei von jsDelivr weicht von der geprüften Version ab');

    assert.deepEqual(errors, []);
    console.log('Sicherheit: Richtlinie für Skripte (file:// und Starter), kein Einbetten, GGUF auf file://, geänderte Programmdatei abgelehnt bestanden.');
  } finally {
    await browser.close();
    server.close();
    outer.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
