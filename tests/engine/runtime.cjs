'use strict';
// Program files for browser models: every address has a checksum, and only checked files are used (audit R1).
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const R = require('../../src/core/runtime.js');
const L = require('../../src/ai/local.js');
const W = require('../../src/speech/whisper.js');

(async () => {
  for (const [url, hash] of Object.entries(R.FILES)) {
    assert.match(url, /^https:\/\/cdn\.jsdelivr\.net\/npm\/(@[\w-]+\/)?[\w-]+@\d+\.\d+\.\d+[^/]*\/.+\.(js|mjs|wasm)$/, 'exact version and file: ' + url);
    assert.match(hash, /^sha384-[A-Za-z0-9+/]{64}$/, url);
  }
  for (const url of Object.values(R.URLS)) assert(R.FILES[url], 'checksum for ' + url);

  const downloads = fs.readFileSync(path.join(__dirname, '../../docs/MODEL_DOWNLOADS.md'), 'utf8');
  for (const model of Object.keys(L.PINNED)) assert(downloads.includes(L.downloadPage(model) + ' |'), 'documented revision: ' + model);

  const sources = require('../../licenses/SOURCES.json');
  for (const { url } of sources.files) assert(!/\/(master|main)\//.test(url), 'licence text at a fixed version: ' + url);

  // No other source file may load program code from the network by itself.
  const src = path.join(__dirname, '../../src');
  for (const file of fs.readdirSync(src, { recursive: true }).filter(f => f.endsWith('.js'))) {
    const code = fs.readFileSync(path.join(src, file), 'utf8');
    if (file !== path.join('core', 'runtime.js')) assert(!code.includes('cdn.jsdelivr.net'), file + ' has no jsDelivr address');
  }

  // Fake network: the browser rejects a wrong checksum exactly like a lost connection.
  const url = R.URLS.wllama, real = globalThis.fetch;
  let calls = [], reachable = true, matches = true;
  globalThis.fetch = async (target, options) => {
    calls.push([target, options.method || 'GET', options.integrity, options.credentials]);
    if (!reachable || (options.integrity && !matches)) throw new TypeError('Failed to fetch');
    return new Response(options.method === 'HEAD' ? null : 'export const ok = 1;');
  };
  try {
    assert.equal(await (await R.fetchVerified(url, R.FILES, 'text/javascript')).text(), 'export const ok = 1;');
    assert.deepEqual(calls, [[url, 'GET', R.FILES[url], 'omit']]);
    matches = false;
    await assert.rejects(R.fetchVerified(url, R.FILES, 'text/javascript'), { name: 'IntegrityError' });
    reachable = false;
    await assert.rejects(R.fetchVerified(url, R.FILES, 'text/javascript'), { name: 'TypeError' }, 'offline is not reported as a changed file');
    calls = [];
    await assert.rejects(R.fetchVerified('https://cdn.jsdelivr.net/npm/other@1.0.0/index.js', R.FILES, 'text/javascript'), { name: 'IntegrityError' });
    assert.deepEqual(calls, [], 'an unlisted file is not even requested');

    // ONNX Runtime: both ways Transformers.js names its files; anything unknown is refused.
    reachable = matches = true;
    const onnx = async wasmPaths => {
      const lib = { env: { backends: { onnx: { wasm: { wasmPaths } } } } };
      calls = [];
      await R.verifyOnnx(lib, R.FILES);
      for (const value of Object.values(lib.env.backends.onnx.wasm.wasmPaths)) assert.match(value, /^blob:/);
      assert.equal(lib.env.useWasmCache, false);
      return calls.map(c => c[0].split('/').pop());
    };
    assert.deepEqual(await onnx(R.URLS.transformers3.replace(/[^/]+$/, '')), ['ort-wasm-simd-threaded.jsep.mjs', 'ort-wasm-simd-threaded.jsep.wasm']);
    const four = Object.keys(R.FILES).filter(f => f.includes('.asyncify.'));
    assert.deepEqual(await onnx({ mjs: four[0], wasm: four[1] }), ['ort-wasm-simd-threaded.asyncify.mjs', 'ort-wasm-simd-threaded.asyncify.wasm']);
    await assert.rejects(onnx(undefined), { name: 'IntegrityError' });
    await assert.rejects(onnx('https://cdn.jsdelivr.net/npm/other@1/'), { name: 'IntegrityError' });
  } finally {
    globalThis.fetch = real;
  }

  // The workers get the functions as text: it must be complete and valid.
  for (const source of [L.CPU_WORKER_SOURCE, L.BROWSER_WORKER_SOURCE, W.WORKER_SOURCE]) {
    new Function('self', 'RUNTIME', 'return async () => {' + R.workerSource() + source + '}');
  }
  // Graphics card check: a software adapter counts as none, whichever way the browser reports it (audit E03).
  const answers = adapter => ({ requestAdapter: async () => adapter });
  assert.equal(await R.hasGpu(undefined), false, 'no WebGPU');
  assert.equal(await R.hasGpu(answers(null)), false, 'no adapter');
  assert.equal(await R.hasGpu(answers({ info: { isFallbackAdapter: true } })), false);
  assert.equal(await R.hasGpu(answers({ isFallbackAdapter: true })), false);
  assert.equal(await R.hasGpu(answers({ info: { isFallbackAdapter: false } })), true);
  assert.equal(await R.hasGpu(answers({ info: {} })), true, 'browsers without this information');
  // Processor threads: one without isolation, else all of a few cores or half of many.
  assert.deepEqual([1, 2, 4, 6, 8, 16, 20].map(cores => R.threadCount(cores, true)), [1, 2, 4, 3, 4, 8, 10]);
  assert.equal(R.threadCount(16, false), 1);
  // Both dictionaries translate the message.
  for (const file of ['ai/panel.js', 'speech/panel.js']) assert(fs.readFileSync(path.join(src, file), 'utf8').includes(`'${R.CHANGED}':`), file);
  console.log('Laufzeitdateien: Prüfsummen für alle Adressen, geänderte und unbekannte Dateien abgelehnt, ONNX-Dateien geprüft, Worker-Quelltext vollständig, Software-Grafik zählt nicht als Grafikkarte bestanden.');
})().catch(error => { console.error(error); process.exit(1); });
