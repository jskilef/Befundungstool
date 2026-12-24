'use strict';
// GGUF virtual splitting (byte-exact shards in llama-gguf-split layout) and the wllama runner with a fake runtime.
const assert = require('node:assert/strict');
const G = require('../../src/ai/gguf.js');
const { buildGguf, readGguf } = require('../helpers/gguf.cjs');

(async () => {
  const sizes = [700, 300, 1200, 50, 900, 400];
  const original = buildGguf({ tensors: sizes.map((size, i) => ({ name: 'blk.' + i + '.weight', size })) });
  const blob = new Blob([original]);
  const info = await G.parse(blob);
  assert.equal(info.tensors.length, 6);
  assert.equal(info.alignment, 32);
  assert.equal(info.kvs.get('general.architecture'), 'synthetic');

  // Small files stay whole.
  assert.equal((await G.split(blob)).length, 1);

  // Split with a 1500-byte budget: every shard is a valid GGUF with split keys; tensor bytes are identical.
  const shards = await G.split(blob, { maxBytes: 1500 });
  assert(shards.length >= 3);
  const ref = readGguf(original);
  const seen = [];
  for (const [index, shard] of shards.entries()) {
    const buf = Buffer.from(await shard.arrayBuffer());
    const h = readGguf(buf);
    assert.equal(h.kv['split.no'], index);
    assert.equal(h.kv['split.count'], shards.length);
    assert.equal(h.kv['split.tensors.count'], 6);
    assert.equal(h.kv['general.alignment'], 32);
    if (index === 0) assert.deepEqual(h.kv['tokenizer.ggml.tokens'], ['<s>', '</s>', 'Befund'], 'first shard keeps all metadata');
    else assert.equal(h.kv['general.architecture'], undefined);
    assert.equal(h.dataStart % 32, 0);
    for (const t of h.tensors) {
      const o = ref.tensors.find(x => x.name === t.name);
      const size = sizes[ref.tensors.indexOf(o)];
      assert.equal(t.offset % 32, 0);
      assert(buf.subarray(h.dataStart + t.offset, h.dataStart + t.offset + size).equals(original.subarray(ref.dataStart + o.offset, ref.dataStart + o.offset + size)), t.name + ' bytes');
      seen.push(t.name);
    }
  }
  assert.deepEqual(seen, ref.tensors.map(t => t.name), 'every tensor exactly once, in order');
  assert.equal(G.shardName('model', 0, 6), 'model-00001-of-00006.gguf');

  await assert.rejects(G.parse(new Blob([Buffer.from('NOTGGUF....')])), /Not a GGUF file/);
  await assert.rejects(G.parse(new Blob([original.subarray(0, 40)])), /Invalid GGUF file/);

  // Runner with a fake wllama module. The answer arrives in pieces, as from the real one.
  const answer = (options, pieces = ['{', '}'], delta = 'content') => {
    options.onData({ choices: [], prompt_progress: { total: 100, cache: 60, processed: 80 } });
    pieces.forEach((text, i) => options.onData({ choices: [{ delta: { [delta]: text }, finish_reason: null }], timings: { predicted_n: i + 1, predicted_per_second: 12 } }));
    options.onData({ choices: [{ delta: {}, finish_reason: 'stop' }], timings: { predicted_n: pieces.length, predicted_per_second: 12 } });
  };
  const calls = [];
  class FakeWllama {
    constructor(paths) { calls.push(['new', paths.default]); }
    isSupportWebGPU() { return false; }
    async loadModel(files, params) { calls.push(['load', files.map(f => f.name), params]); }
    async createChatCompletion(options) { calls.push(['chat', options]); answer(options); }
    async exit() { calls.push(['exit']); }
  }
  const loadWasm = async () => ({ wasm: 'blob:synthetic' });
  const progress = [];
  const runner = G.createRunner({ loadWasm, importer: async url => { calls.push(['import', url]); return { Wllama: FakeWllama }; }, onProgress: (k, s = '') => progress.push(k + s) });
  await assert.rejects(runner.request([]), /Choose a GGUF model file/);
  const file = new File([original], 'radgen-synthetic-Q4_K_M.gguf', { lastModified: 1 });
  runner.setFile(file);
  const steps = [];
  const response = await runner.request([{ role: 'user', content: 'x' }], { grammar: 'root ::= "{}"', onStep: step => steps.push(step) });
  assert.deepEqual(response.choices, [{ finish_reason: 'stop', message: { role: 'assistant', content: '{}' } }], 'pieces put together');
  assert.deepEqual(steps, [{ read: 20, total: 40 }, { written: 1, perSecond: 12 }, { written: 2, perSecond: 12 }, { written: 2, perSecond: 12 }], 'progress without the part already read');
  assert.equal(calls[0][1], 'https://cdn.jsdelivr.net/npm/@wllama/wllama@4.1.0/esm/index.js');
  assert.equal(calls[1][1], 'blob:synthetic', 'checked copy');
  assert.deepEqual(calls[2][1], ['model-00001-of-00001.gguf']);
  assert.equal(calls[2][2].n_ctx, 8192, 'context');
  assert.equal(calls[2][2].n_threads, 1, 'one thread without isolation');
  assert.equal(calls[2][2].spec_type, 'ngram-simple', 'passages of the report are reused');
  assert.equal(calls[2][2].reasoning, false, 'no long thinking before the answer');
  assert.equal(calls[3][1].grammar, 'root ::= "{}"');
  assert.equal(calls[3][1].max_tokens, 4096, 'short prompt: full output budget');
  // A grammar fixes the whole answer, also where a "thinking" model's text is sorted as reasoning.
  {
    class Thinking extends FakeWllama { async loadModel() {} async createChatCompletion(options) { answer(options, ['{"a":', '1}'], 'reasoning_content'); } }
    const thinking = G.createRunner({ loadWasm, importer: async () => ({ Wllama: Thinking }) });
    thinking.setFile(file);
    assert.equal((await thinking.request([], { grammar: 'g' })).choices[0].message.content, '{"a":1}');
  }
  assert(progress.includes('Browser model ready. (CPU)'));
  // Without a real graphics card the model is kept off WebGPU, although the browser offers it (audit E03).
  for (const [gpu, layers, label] of [[false, 0, ' (CPU)'], [true, undefined, ' (WebGPU)']]) {
    const loads = [], notes = [];
    class GpuWllama extends FakeWllama {
      isSupportWebGPU() { return true; }
      async loadModel(files, params) { loads.push(params.n_gpu_layers); }
    }
    const checked = G.createRunner({ loadWasm, hasGpu: async () => gpu, importer: async () => ({ Wllama: GpuWllama }), onProgress: (k, s = '') => notes.push(k + s) });
    checked.setFile(file);
    await checked.request([{ role: 'user', content: 'x' }]);
    assert.deepEqual(loads, [layers]);
    assert.equal(notes.at(-1), 'Browser model ready.' + label);
  }
  // Long prompts: the output budget is what the context leaves; a report that cannot fit is refused
  // before generation (no cut-off answer), with token counts.
  await runner.request([{ role: 'user', content: 'x'.repeat(15000) }]);
  assert.equal(calls.at(-1)[1].max_tokens, 8192 - (Math.ceil(15000 / 3) + 64) - 32);
  const chatsBefore = calls.filter(c => c[0] === 'chat').length;
  await assert.rejects(runner.request([{ role: 'user', content: 'x'.repeat(15000) }], { minOutput: 4000 }),
    e => e.code === 'context' && e.hint === G.TOO_LONG && e.tokens.limit === 8192 && e.tokens.used === Math.ceil(15000 / 3) + 64 + 4000);
  assert.equal(calls.filter(c => c[0] === 'chat').length, chatsBefore, 'nothing generated');
  // With the runtime's tokenizer and chat template the exact count is used (here 4 characters per token).
  {
    let budget;
    class TokenizingWllama {
      isSupportWebGPU() { return false; }
      async loadModel() {}
      async exit() {}
      async tokenize(text) { return new Array(Math.ceil(text.length / 4)).fill(1); }
      async createChatCompletion(options) { budget = options.max_tokens; answer(options); }
    }
    const exact = G.createRunner({ loadWasm, importer: async () => ({ Wllama: TokenizingWllama }) });
    exact.setFile(file);
    await exact.request([{ role: 'user', content: 'x'.repeat(24000) }]);
    assert.equal(budget, 8192 - 6000 - 16 - 32 - 32, 'fits by the real count although the estimate would refuse it');
  }
  // Same file: no reload. Different file: unload and reload.
  await runner.request([{ role: 'user', content: 'y' }]);
  assert.equal(calls.filter(c => c[0] === 'load').length, 1);
  assert.equal(calls.at(-1)[1].grammar, undefined);
  runner.setFile(new File([original], 'other.gguf', { lastModified: 2 }));
  await runner.request([{ role: 'user', content: 'z' }]);
  assert.equal(calls.filter(c => c[0] === 'load').length, 2);
  assert(calls.some(c => c[0] === 'exit'));

  // Abort unloads; load failures give a clear message.
  const controller = new AbortController();
  controller.abort();
  await assert.rejects(runner.request([], { signal: controller.signal }), e => e.name === 'AbortError');
  const failing = G.createRunner({ loadWasm, importer: async () => ({ Wllama: class extends FakeWllama { async loadModel() { throw new Error('unknown model architecture: xyz'); } } }) });
  failing.setFile(file);
  await assert.rejects(failing.request([]), /architecture may not be supported/);
  // wllama's own words for a model above the 4 GB of one instance, on a page without and with threads.
  for (const [reason, message] of [['the single-thread build does not support more than that.', /only one processor core/], ['rpc workers need a browser with JSPI', /does not fit into browser memory/]]) {
    const tooLarge = G.createRunner({ loadWasm, importer: async () => ({ Wllama: class extends FakeWllama { async loadModel() { throw new Error('The model does not fit in one wasm instance (4GB): ' + reason); } } }) });
    tooLarge.setFile(file);
    await assert.rejects(tooLarge.request([]), message);
  }
  const offline = G.createRunner({ loadWasm, importer: async () => { throw new TypeError('Failed to fetch'); } });
  offline.setFile(file);
  await assert.rejects(offline.request([]), /could not load from jsDelivr/);
  // Audit A03: abort, unload or a file change while a model is loading leaves nothing behind.
  function controllable() {
    const log = { loads: [], exits: 0, chats: 0 };
    let releaseLoad;
    class SlowWllama {
      constructor() { this.name = null; }
      isSupportWebGPU() { return false; }
      async loadModel(files) { log.loads.push(files.length); await new Promise(r => { releaseLoad = r; }); }
      async createChatCompletion(options) { log.chats++; answer(options); }
      async exit() { log.exits++; }
    }
    const r = G.createRunner({ loadWasm, importer: async () => ({ Wllama: SlowWllama }) });
    const waitLoading = async () => { while (!releaseLoad) await new Promise(res => setTimeout(res, 5)); };
    return { r, log, waitLoading, finish: () => releaseLoad() };
  }
  const fileA = new File([original], 'a.gguf', { lastModified: 10 });
  const fileB = new File([original], 'b.gguf', { lastModified: 20 });
  {
    const { r, log, waitLoading, finish } = controllable();
    r.setFile(fileA);
    const c = new AbortController();
    const pending = r.request([{ role: 'user', content: 'x' }], { signal: c.signal });
    await waitLoading();
    c.abort();
    finish();
    await assert.rejects(pending, e => e.name === 'AbortError');
    assert.equal(r.loaded, false, 'abort during load: nothing loaded');
    assert.equal(log.exits, 1, 'loading instance disposed once');
    assert.equal(log.chats, 0);
  }
  {
    const { r, log, waitLoading, finish } = controllable();
    r.setFile(fileA);
    const pending = r.request([{ role: 'user', content: 'x' }]);
    await waitLoading();
    r.stop();
    finish();
    await assert.rejects(pending, new RegExp(G.SUPERSEDED.slice(0, 40)));
    assert.equal(r.loaded, false, 'unload during load: nothing loaded');
    assert.equal(log.chats, 0, 'no generation after unload');
    assert.equal(log.exits, 1);
  }
  {
    const { r, log, waitLoading, finish } = controllable();
    r.setFile(fileA);
    const pending = r.request([{ role: 'user', content: 'x' }]);
    await waitLoading();
    r.setFile(fileB);
    finish();
    await assert.rejects(pending, /unloaded or changed/);
    assert.equal(r.loaded, false, 'A never becomes current after switching to B');
    assert.equal(log.exits, 1);
    assert.equal(r.file, fileB);
  }
  // Preparation: loads the chosen model and reads the fixed instructions; a request waits for it or stops it.
  {
    const log = [], notes = [], waiting = [];
    class PreparingWllama {
      isSupportWebGPU() { return false; }
      async loadModel() { log.push('load'); }
      async exit() { log.push('exit'); waiting.splice(0).forEach(w => w.reject(new Error('The model was unloaded'))); }
      createChatCompletion(options) {
        log.push(options.messages[0].content + (options.onData ? '' : ':prepared'));
        if (options.onData) { answer(options); return Promise.resolve(); }
        assert.equal(options.max_tokens, 1);
        return new Promise((resolve, reject) => {
          waiting.push({ resolve, reject });
          options.abortSignal.addEventListener('abort', () => { log.push('aborted'); reject(new Error('aborted')); });
        });
      }
    }
    const start = mode => [{ role: 'system', content: mode }, { role: 'user', content: '{"sections":[' }];
    const create = () => G.createRunner({ loadWasm, importer: async () => ({ Wllama: PreparingWllama }), onProgress: (k, s = '') => notes.push(k + s) });
    const settle = () => new Promise(resolve => setTimeout(resolve, 20));
    const reset = () => { log.length = 0; notes.length = 0; waiting.length = 0; };
    let r = create();
    await r.prepare([start('review')]);
    assert.deepEqual(log, [], 'no file: nothing is loaded');
    // Undisturbed: both instructions, then ready.
    r.setFile(fileA);
    let prepared = r.prepare([start('review'), start('revise')]);
    await settle(); waiting.shift().resolve(); await settle(); waiting.shift().resolve();
    await prepared;
    assert.deepEqual(log, ['load', 'review:prepared', 'revise:prepared']);
    assert.equal(notes.at(-1), 'Browser model ready. (CPU)');
    await r.request(start('review'));
    assert.deepEqual(log.slice(3), ['review'], 'the prepared model is used');
    // A request for the instructions being read waits for them; the rest is skipped.
    reset(); r = create(); r.setFile(fileA);
    prepared = r.prepare([start('review'), start('revise')]);
    await settle();
    let answered = r.request(start('review'));
    await settle();
    assert.deepEqual(log, ['load', 'review:prepared']);
    waiting.shift().resolve();
    await Promise.all([prepared, answered]);
    assert.deepEqual(log, ['load', 'review:prepared', 'review']);
    // A request for the other action does not wait.
    reset(); r = create(); r.setFile(fileA);
    prepared = r.prepare([start('review'), start('revise')]);
    await settle();
    answered = r.request(start('revise'));
    await Promise.all([prepared, answered]);
    assert.deepEqual(log, ['load', 'review:prepared', 'aborted', 'revise']);
    // Request during loading: one load for both.
    reset(); r = create(); r.setFile(fileA);
    prepared = r.prepare([start('review')]);
    answered = r.request(start('review'));
    await Promise.all([prepared, answered]);
    assert.deepEqual(log, ['load', 'review']);
    // Unloading or another file ends it; nothing obsolete is reported and the new file is prepared.
    reset(); r = create(); r.setFile(fileA);
    prepared = r.prepare([start('review')]);
    await settle();
    r.stop();
    await prepared;
    assert.equal(notes.at(-1), 'Browser model unloaded.');
    assert.equal(r.active, false);
    r.setFile(fileA);
    const first = r.prepare([start('review')]);
    await settle();
    r.setFile(fileB);
    const second = r.prepare([start('review')]);
    await settle(); waiting.at(-1).resolve();
    await Promise.all([first, second]);
    assert.equal(r.loaded, true);
    assert.equal(notes.at(-1), 'Browser model ready. (CPU)');
    assert.equal(log.filter(x => x === 'load').length, 3);
    // A model that cannot be loaded is reported at once.
    reset();
    const broken = G.createRunner({ loadWasm, importer: async () => ({ Wllama: class extends PreparingWllama { async loadModel() { throw new Error('unknown model architecture'); } } }), onProgress: k => notes.push(k) });
    broken.setFile(fileA);
    await broken.prepare([start('review')]);
    assert.match(notes.at(-1), /could not load this model/);
    assert.equal(broken.active, false);
  }
  console.log('GGUF: Kopfzeile, virtuelle Teilung (bytegenau, llama-gguf-split-Format), Runner mit Laden/Wiederverwenden/Abbruch/Fehlern bestanden.');
})().catch(error => { console.error(error); process.exit(1); });
