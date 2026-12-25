/* GGUF reader and virtual splitter for in-browser llama.cpp (wllama).
   Large files are handed over in parts (browser file size limits). Instead of asking users to run
   llama-gguf-split, the app builds split shards as Blobs: a new header plus slices of the original
   file, without copying tensor data. The shard layout matches llama-gguf-split: the first shard
   carries all metadata, every shard carries split.no / split.count / split.tensors.count.
   Format reference: GGUF v2/v3 (magic "GGUF", little-endian). */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('../core/runtime.js') : root.BefundRuntime);
  if (node) module.exports = api;
  else root.AiGguf = api;
})(globalThis, function (Runtime) {
  'use strict';

  const MAGIC = 0x46554747; // "GGUF" little-endian
  const TYPE = { UINT8: 0, INT8: 1, UINT16: 2, INT16: 3, UINT32: 4, INT32: 5, FLOAT32: 6, BOOL: 7, STRING: 8, ARRAY: 9, UINT64: 10, INT64: 11, FLOAT64: 12 };
  const FIXED_SIZE = { 0: 1, 1: 1, 2: 2, 3: 2, 4: 4, 5: 4, 6: 4, 7: 1, 10: 8, 11: 8, 12: 8 };
  const DEFAULT_ALIGNMENT = 32;
  const DEFAULT_SHARD_BYTES = 512 * 1024 * 1024; // wllama recommends ≤ 512 MB per file
  const MAX_HEADER_BYTES = 256 * 1024 * 1024;

  class NeedMore extends Error {}

  function reader(bytes) {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    let pos = 0;
    const need = n => { if (pos + n > bytes.byteLength) throw new NeedMore(); };
    const r = {
      get pos() { return pos; },
      u32() { need(4); const v = view.getUint32(pos, true); pos += 4; return v; },
      u64() { need(8); const v = view.getBigUint64(pos, true); pos += 8; if (v > BigInt(Number.MAX_SAFE_INTEGER)) throw new Error('Invalid GGUF file'); return Number(v); },
      skip(n) { need(n); pos += n; },
      string() { const n = r.u64(); need(n); const s = new TextDecoder().decode(bytes.subarray(pos, pos + n)); pos += n; return s; },
      value(type) {
        if (FIXED_SIZE[type] !== undefined) {
          need(FIXED_SIZE[type]);
          const v = type === TYPE.UINT32 ? view.getUint32(pos, true) : type === TYPE.UINT16 ? view.getUint16(pos, true) : type === TYPE.INT32 ? view.getInt32(pos, true) : null;
          pos += FIXED_SIZE[type];
          return v;
        }
        if (type === TYPE.STRING) return r.string();
        if (type === TYPE.ARRAY) {
          const itemType = r.u32(), count = r.u64();
          if (FIXED_SIZE[itemType] !== undefined) r.skip(FIXED_SIZE[itemType] * count);
          else for (let i = 0; i < count; i++) r.value(itemType);
          return null;
        }
        throw new Error('Invalid GGUF file');
      }
    };
    return r;
  }

  // Parses the header of a GGUF Blob/File. Returns byte ranges needed to build shards.
  async function parse(blob) {
    let size = Math.min(blob.size, 8 * 1024 * 1024);
    for (;;) {
      const bytes = new Uint8Array(await blob.slice(0, size).arrayBuffer());
      try { return parseBytes(bytes, blob.size); } catch (error) {
        if (!(error instanceof NeedMore) || size >= blob.size || size >= MAX_HEADER_BYTES) throw error instanceof NeedMore ? new Error('Invalid GGUF file') : error;
        size = Math.min(blob.size, size * 4, MAX_HEADER_BYTES);
      }
    }
  }

  function parseBytes(bytes, fileSize) {
    const r = reader(bytes);
    if (r.u32() !== MAGIC) throw new Error('Not a GGUF file');
    const version = r.u32();
    if (version < 2 || version > 3) throw new Error('Unsupported GGUF version');
    const tensorCount = r.u64(), kvCount = r.u64();
    const kvStart = r.pos, kvs = new Map();
    let alignment = DEFAULT_ALIGNMENT, alignmentRange = null;
    for (let i = 0; i < kvCount; i++) {
      const start = r.pos, key = r.string(), type = r.u32(), value = r.value(type);
      if (key === 'general.alignment' && type === TYPE.UINT32 && value > 0) { alignment = value; alignmentRange = [start, r.pos]; }
      if (key.startsWith('split.')) throw new Error('This GGUF file is already split. Select the first part instead.');
      if (type === TYPE.STRING || (FIXED_SIZE[type] !== undefined && value !== null)) kvs.set(key, value);
    }
    const kvEnd = r.pos, tensors = [];
    for (let i = 0; i < tensorCount; i++) {
      const start = r.pos, name = r.string(), dims = r.u32();
      r.skip(8 * dims);
      r.u32(); // ggml type
      const offsetPos = r.pos, offset = r.u64();
      tensors.push({ name, start, end: r.pos, offsetPos, offset });
    }
    const dataStart = Math.ceil(r.pos / alignment) * alignment;
    for (let i = 1; i < tensors.length; i++) if (tensors[i].offset < tensors[i - 1].offset) throw new Error('Unsupported GGUF tensor order');
    return { version, alignment, alignmentRange, kvStart, kvEnd, kvCount, kvs, tensors, dataStart, fileSize, header: bytes.subarray(0, r.pos) };
  }

  // Greedy grouping of consecutive tensors so each shard's tensor data stays under maxBytes.
  function plan(info, maxBytes = DEFAULT_SHARD_BYTES) {
    const dataSize = info.fileSize - info.dataStart;
    const end = i => (i + 1 < info.tensors.length ? info.tensors[i + 1].offset : dataSize);
    const groups = [];
    let first = 0;
    for (let i = 0; i < info.tensors.length; i++) {
      if (i > first && end(i) - info.tensors[first].offset > maxBytes) { groups.push([first, i - 1]); first = i; }
    }
    if (info.tensors.length) groups.push([first, info.tensors.length - 1]);
    return groups.map(([a, b]) => ({ first: a, last: b, from: info.tensors[a].offset, to: end(b) }));
  }

  function kvBytes(key, type, write) {
    const k = new TextEncoder().encode(key);
    const out = new Uint8Array(8 + k.length + 4 + (type === TYPE.UINT16 ? 2 : 4));
    const v = new DataView(out.buffer);
    v.setBigUint64(0, BigInt(k.length), true); out.set(k, 8);
    v.setUint32(8 + k.length, type, true);
    write(v, 12 + k.length);
    return out;
  }

  // Returns shard Blobs; files at or below maxBytes are returned unchanged.
  async function split(blob, { maxBytes = DEFAULT_SHARD_BYTES } = {}) {
    if (blob.size <= maxBytes) return [blob];
    const info = await parse(blob);
    const groups = plan(info, maxBytes);
    if (groups.length < 2) return [blob];
    return groups.map((g, index) => {
      const n = g.last - g.first + 1;
      const splitKvs = [
        kvBytes('split.no', TYPE.UINT16, (v, o) => v.setUint16(o, index, true)),
        kvBytes('split.count', TYPE.UINT16, (v, o) => v.setUint16(o, groups.length, true)),
        kvBytes('split.tensors.count', TYPE.INT32, (v, o) => v.setInt32(o, info.tensors.length, true))
      ];
      const base = index === 0 ? [info.header.subarray(info.kvStart, info.kvEnd)] : info.alignmentRange ? [info.header.subarray(...info.alignmentRange)] : [];
      const kvCount = (index === 0 ? info.kvCount : info.alignmentRange ? 1 : 0) + splitKvs.length;
      const fixed = new Uint8Array(24);
      const fv = new DataView(fixed.buffer);
      fv.setUint32(0, MAGIC, true); fv.setUint32(4, info.version, true);
      fv.setBigUint64(8, BigInt(n), true); fv.setBigUint64(16, BigInt(kvCount), true);
      const infos = [];
      for (let i = g.first; i <= g.last; i++) {
        const t = info.tensors[i];
        const copy = info.header.slice(t.start, t.end);
        new DataView(copy.buffer).setBigUint64(t.offsetPos - t.start, BigInt(t.offset - g.from), true);
        infos.push(copy);
      }
      const headerLength = [fixed, ...base, ...splitKvs, ...infos].reduce((sum, part) => sum + part.length, 0);
      const padding = new Uint8Array(Math.ceil(headerLength / info.alignment) * info.alignment - headerLength);
      return new Blob([fixed, ...base, ...splitKvs, ...infos, padding, blob.slice(info.dataStart + g.from, info.dataStart + g.to)]);
    });
  }

  // llama.cpp finds the other parts by this file name pattern.
  function shardName(prefix, index, count) {
    const pad = x => String(x).padStart(5, '0');
    return `${prefix}-${pad(index + 1)}-of-${pad(count)}.gguf`;
  }

  /* In-browser llama.cpp runtime (wllama, MIT). Loaded lazily from jsDelivr at a pinned version
     and checked against its checksum (src/core/runtime.js); the model file stays on this device. WebGPU is used automatically when available, otherwise CPU
     (multi-threaded only when the page is cross-origin isolated, e.g. through the local launcher). */
  const { URLS, FILES } = Runtime;
  // 8192 fits the radgen 3–4B models in browser memory (tested); long reports need the room.
  const CONTEXT_TOKENS = 8192;

  /* Speed settings; measurements in docs/modules/local-models.md.
     - spec_type: a revision mostly repeats the report. When the last 4 tokens already occurred, the 8 that
       followed them are proposed and checked in one step. The model still decides on every token.
     - n_parallel, cache_idle_slots: the instructions of all questions stay in memory (four for Review, one each
       for Revise and the draft), so the next request reads only what is new. They share the context; a long report pushes them out.
     - n_ctx_checkpoints: such copies share the 4 GB of a WebAssembly instance with the model.
     - reasoning: "thinking" models otherwise write long notes to themselves first, which take minutes. */
  const LOAD = {
    n_ctx: CONTEXT_TOKENS, n_parallel: 6, cache_idle_slots: false, n_ctx_checkpoints: 4, reasoning: false,
    spec_type: 'ngram-simple', spec_ngram_simple_size_n: 4, spec_ngram_simple_size_m: 8
  };
  // Tokens read per step. Small steps on the CPU end a cancelled request sooner, at the same speed.
  const STEP = { cpu: 128, gpu: 512 };

  function abortError() {
    const e = new Error('Cancelled');
    e.name = 'AbortError';
    return e;
  }

  // On file:// pages browsers refuse module workers from Blob URLs (wllama would wait forever), and a worker
  // cannot read the page's Blob URLs. wllama's worker code also runs as a classic worker, so there the module
  // gets its own Worker class and the WebAssembly file as a data: URL.
  const isFilePage = () => location.protocol === 'file:';
  const CLASSIC_WORKER = 'const Worker = class extends globalThis.Worker { constructor(url) { super(url); } };\n';
  const importWllama = url => Runtime.importVerified(url, FILES, isFilePage() ? CLASSIC_WORKER : '');
  const dataURL = blob => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });

  // The same small test program as in wllama: does the browser know relaxed SIMD?
  const RELAXED_SIMD = [0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 15, 1, 13, 0, 65, 0, 253, 15, 65, 0, 253, 15, 253, 128, 2, 11];
  // wllama's own choice (getWorkerResources): the compat build without JSPI or relaxed SIMD (Safari);
  // Firefox is faster with the main build, unless relaxed SIMD is missing.
  function needsCompat() {
    const relaxed = WebAssembly.validate(new Uint8Array(RELAXED_SIMD));
    return !relaxed || (typeof WebAssembly.Suspending !== 'function' && !/Firefox\//.test(navigator.userAgent));
  }

  // Checked copy of the WebAssembly file this browser needs; it also contains the worker script.
  async function wasmFiles() {
    const url = async source => {
      const blob = await Runtime.fetchVerified(source, FILES, 'application/wasm');
      return isFilePage() ? dataURL(blob) : URL.createObjectURL(blob);
    };
    const compat = needsCompat();
    const wasm = await url(compat ? URLS.wllamaCompatWasm : URLS.wllamaWasm);
    return compat ? { wasm, compat: { wasm } } : { wasm };
  }

  // importer, loadWasm and FileImpl are injectable for tests.
  /* Lifecycle (audit A03): every unload, cancellation or file change advances `generation`. Work that
     started under an older generation is obsolete: after each asynchronous step it is rejected and its
     runtime instance is disposed (once), so a cancelled or replaced load never becomes current and the
     model in use always matches the selected file. */
  const SUPERSEDED = 'The browser model was unloaded or changed while it was working. Run the action again.';
  // Same message (and translation key) as AiProviders.TOO_LONG; carries the token counts.
  const TOO_LONG = "The report is too long for this model's context. Shorten the report, use Review instead of Revise, or choose a model with a larger context.";
  function tooLong(used) {
    const error = new Error(TOO_LONG);
    error.name = 'ProviderError';
    error.hint = TOO_LONG;
    error.code = 'context';
    error.tokens = { used, limit: CONTEXT_TOKENS };
    return error;
  }
  function createRunner({ onProgress = () => {}, importer = importWllama, loadWasm = wasmFiles, hasGpu = Runtime.hasGpu, FileImpl = globalThis.File } = {}) {
    let wllama = null, loadedKey = null, loading = null, usesGpu = false, gemma = false, file = null, busy = false, preparing = null, generation = 0;
    const pending = new Set();          // instances still loading
    const disposed = new WeakSet();
    const keyOf = f => (f ? [f.name, f.size, f.lastModified].join(':') : null);

    async function dispose(instance) {
      if (!instance || disposed.has(instance)) return;
      disposed.add(instance);
      pending.delete(instance);
      try { await instance.exit(); } catch { /* worker already gone */ }
    }

    async function release() {
      generation++;
      const current = wllama;
      wllama = null;
      loadedKey = null;
      loading = null;
      await Promise.all([current, ...pending].map(dispose));
    }

    // A request that arrives while the chosen file is still being prepared waits for the same load.
    function ensureLoaded() {
      if (!file) return Promise.reject(new Error('Choose a GGUF model file.'));
      const key = keyOf(file);
      if (wllama && loadedKey === key) return Promise.resolve(wllama);
      if (loading?.key === key) return loading.promise;
      const released = release();
      loading = { key, promise: load(file, key, released) };
      return loading.promise;
    }

    async function load(target, key, released) {
      const started = generation;
      const obsolete = () => started !== generation;
      await released;
      if (obsolete()) throw new Error(SUPERSEDED);
      onProgress('Loading browser model:', ' ' + target.name);
      let lib, runtime;
      try {
        try { [lib, runtime] = await Promise.all([importer(URLS.wllama), loadWasm()]); } catch (error) {
          throw new Error(error?.name === 'IntegrityError' ? Runtime.CHANGED : 'The llama.cpp browser runtime could not load from jsDelivr. Check network access or workplace download restrictions.');
        }
        const freeWasm = () => URL.revokeObjectURL(runtime.wasm);
        if (obsolete()) { freeWasm(); throw new Error(SUPERSEDED); }
        const instance = new lib.Wllama({ default: runtime.wasm }, { suppressNativeLog: true });
        instance.setCompat?.(runtime.compat || null); // never wllama's own, unchecked download
        pending.add(instance);
        try {
          const [info, shards, gpu] = await Promise.all([parse(target), split(target), hasGpu()]);
          if (obsolete()) throw new Error(SUPERSEDED);
          const files = shards.map((blob, i) => new FileImpl([blob], shardName('model', i, shards.length)));
          try {
            await instance.loadModel(files, { ...LOAD, n_threads: Runtime.threadCount(), n_ubatch: gpu ? STEP.gpu : STEP.cpu, ...(gpu ? {} : { n_gpu_layers: 0 }) });
          } catch (error) {
            if (obsolete()) throw new Error(SUPERSEDED);
            throw new Error(loadError(String(error?.message || '')));
          }
          if (obsolete()) throw new Error(SUPERSEDED);
          usesGpu = gpu;
          gemma = /^gemma/.test(info.kvs.get('general.architecture') || '');
        } catch (error) {
          await dispose(instance);
          throw error;
        } finally {
          freeWasm();
        }
        pending.delete(instance);
        wllama = instance;
        loadedKey = key;
        return instance;
      } finally {
        if (loading?.key === key && !obsolete()) loading = null;
      }
    }

    function loadError(message) {
      if (/single-thread|multi-thread/i.test(message)) return 'This model is too large for a page that may use only one processor core. Open the app through the launcher, the desktop app or the website, or choose a smaller model.';
      if (/memory|alloc|does not fit/i.test(message)) return 'The model does not fit into browser memory. Close other tabs or choose a smaller model.';
      return 'The browser runtime could not load this model. Its architecture may not be supported yet; LM Studio can still run it.';
    }

    const readyLabel = instance => (usesGpu && instance.isSupportWebGPU?.() ? ' (WebGPU)' : ' (CPU)');

    /* Loads the chosen model ahead of the first request and lets it read what every request starts with
       (`prompts`: messages that end where the report begins; never report text). A request then reads only
       the report. Failures are shown, and the request reports them again. */
    async function prepare(prompts) {
      while (preparing) await stopPreparation(null);
      if (busy || !file) return;
      const run = preparing = { current: null, controller: new AbortController(), stopped: false, done: null };
      let finish;
      run.done = new Promise(resolve => { finish = resolve; });
      const loaded = ensureLoaded(), started = generation;
      const current = () => started === generation && !run.stopped;
      try {
        const instance = await loaded;
        for (const messages of prompts) {
          if (!current()) break;
          run.current = messages[0].content;
          onProgress('Preparing browser model…');
          await instance.createChatCompletion({ messages: gemma ? padded(messages) : messages, max_tokens: 1, temperature: 0, abortSignal: run.controller.signal });
        }
        if (current()) onProgress('Browser model ready.', readyLabel(instance));
      } catch (error) {
        if (current()) onProgress(error.message);
      } finally {
        preparing = null;
        finish();
      }
    }
    /* Gemma keeps only a short window of its memory, and can return only to certain points of a prompt:
       one step and 4 tokens before its end. The filler puts such a point just before the report. */
    const padded = messages => [...messages.slice(0, -1), { ...messages.at(-1), content: messages.at(-1).content + ' x'.repeat((usesGpu ? STEP.gpu : STEP.cpu) - 16) }];

    // Ends the preparation; what it is reading right now is finished if it is exactly what `instructions` needs.
    async function stopPreparation(instructions) {
      const run = preparing;
      if (!run) return;
      run.stopped = true;
      if (run.current !== null && run.current !== instructions) run.controller.abort();
      await run.done;
    }

    /* Prompt size with the model's own tokenizer when the runtime offers it (the chat template adds a few
       tokens per message), otherwise ≈ 3 characters per token (conservative). */
    async function promptTokens(instance, messages) {
      try {
        if (instance.tokenize) {
          let n = 32;
          for (const m of messages) n += (await instance.tokenize(String(m.content || ''))).length + 16;
          return n;
        }
      } catch { /* fall back to the estimate */ }
      return Math.ceil(messages.reduce((n, m) => n + String(m.content || '').length, 0) / 3) + 64;
    }

    /* The answer arrives in pieces, so that progress can be shown. onStep: { read, total } while the
       prompt is processed, then { written, perSecond }. A grammar fixes the whole answer, so text that the
       runtime sorts as "reasoning" (some models cannot switch it off) belongs to it as well. */
    async function generate(instance, options, onStep) {
      let content = '', reasoning = '', finish = null, written = 0, perSecond = 0;
      await instance.createChatCompletion({
        ...options, stream: true, return_progress: true, timings_per_token: true,
        onData: chunk => {
          const read = chunk.prompt_progress, choice = chunk.choices?.[0];
          if (chunk.timings) ({ predicted_n: written, predicted_per_second: perSecond } = chunk.timings);
          content += choice?.delta?.content || '';
          reasoning += choice?.delta?.reasoning_content || '';
          finish = choice?.finish_reason || finish;
          if (read && read.processed < read.total) onStep({ read: read.processed - read.cache, total: read.total - read.cache });
          else if (written) onStep({ written, perSecond });
        }
      });
      return { choices: [{ finish_reason: finish, message: { role: 'assistant', content: options.grammar ? reasoning + content : content || reasoning } }] };
    }

    /* minOutput: tokens a complete answer needs (AiContract.outputTokens). If prompt + answer do not fit
       the context, nothing is generated: a cut-off answer would be useless and could look complete. */
    async function request(messages, { grammar, signal, minOutput = 1024, temperature = 0.2, onStep = () => {} } = {}) {
      if (busy) throw new Error('A browser model request is already running.');
      if (signal?.aborted) throw abortError();
      busy = true;
      const abort = () => { release(); onProgress('Browser model unloaded.'); };
      signal?.addEventListener('abort', abort, { once: true });
      try {
        await stopPreparation(messages[0]?.content);
        if (signal?.aborted) throw abortError();
        const instance = await ensureLoaded();
        const started = generation;
        if (signal?.aborted) throw abortError();
        const prompt = await promptTokens(instance, messages);
        if (started !== generation) throw new Error(SUPERSEDED);
        const room = CONTEXT_TOKENS - prompt - 32;
        if (room < minOutput) throw tooLong(prompt + minOutput);
        onProgress('Generating locally…');
        const response = await generate(instance, {
          messages, max_tokens: Math.min(room, Math.max(4096, minOutput)), temperature, abortSignal: signal, ...(grammar ? { grammar } : {})
        }, step => { if (started === generation) onStep(step); });
        if (signal?.aborted) throw abortError();
        if (started !== generation) throw new Error(SUPERSEDED);
        onProgress('Browser model ready.', readyLabel(instance));
        return response;
      } catch (error) {
        if (signal?.aborted) throw abortError();
        throw error;
      } finally {
        busy = false;
        signal?.removeEventListener('abort', abort);
      }
    }

    return {
      // A different file unloads the current model and invalidates a load in progress; the same file keeps it.
      setFile(next) { if (keyOf(next) !== keyOf(file)) { file = next || null; release(); } },
      get file() { return file; },
      get loaded() { return !!wllama; },
      get active() { return !!wllama || !!loading; },
      prepare,
      request,
      stop() { release(); onProgress('Browser model unloaded.'); }
    };
  }

  return { TYPE, DEFAULT_SHARD_BYTES, SUPERSEDED, TOO_LONG, CONTEXT_TOKENS, parse, plan, split, shardName, createRunner };
});
