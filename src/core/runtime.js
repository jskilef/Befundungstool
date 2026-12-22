/* Program code for browser models (Transformers.js, WebLLM, wllama). It comes from jsDelivr, and only after
   the user starts such a model. Each file must match the SHA-384 of the file in the original npm package;
   a changed file is refused, never run (audit R1). The checked copy runs from a Blob URL, so the page's
   Content-Security-Policy needs no network host for scripts.
   New runtime version: update the URL and hash here (openssl dgst -sha384 -binary FILE | base64). */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.BefundRuntime = api;
})(globalThis, function () {
  'use strict';

  const NPM = 'https://cdn.jsdelivr.net/npm/';
  const ORT_4 = NPM + 'onnxruntime-web@1.31.0-dev.20260914-8d85527a0/dist/ort-wasm-simd-threaded';
  const URLS = {
    transformers3: NPM + '@huggingface/transformers@3.8.1/dist/transformers.min.js',
    transformers4: NPM + '@huggingface/transformers@4.3.0/dist/transformers.min.js',
    webllm: NPM + '@mlc-ai/web-llm@0.2.85/lib/index.js',
    wllama: NPM + '@wllama/wllama@3.8.1/esm/index.js',
    wllamaWasm: NPM + '@wllama/wllama@3.8.1/esm/wasm/wllama.wasm',
    // Safari: no JSPI or 64-bit memory.
    wllamaCompat: NPM + '@wllama/wllama-compat@3.8.1/wasm/wllama.js',
    wllamaCompatWasm: NPM + '@wllama/wllama-compat@3.8.1/wasm/wllama.wasm'
  };
  const FILES = {
    [URLS.transformers3]: 'sha384-sOua6i337lNLWtuIG44PBf5JXIvhoicFClCcI4XHDe/eHW3dwhQ3Y6t6wQjfRrkT',
    [NPM + '@huggingface/transformers@3.8.1/dist/ort-wasm-simd-threaded.jsep.mjs']: 'sha384-7GJqH5vc83Yt7VHwrMXTM8bNCrt/e/8eCtok8zlB2u5dwqmhzSakzCkQWrfYGRN4',
    [NPM + '@huggingface/transformers@3.8.1/dist/ort-wasm-simd-threaded.jsep.wasm']: 'sha384-u/bDsx39c+wt0LbHmOCydxt4fyiig3118hQgOTfOvrfkgScM4hRo2IwTtlxyoI02',
    [URLS.transformers4]: 'sha384-qgXJ7dcf8bYoYbel57c9rhOd7qRdLSraaF9XvjXERQll0Pf5e/HV8CDccvn3xgTp',
    [ORT_4 + '.asyncify.mjs']: 'sha384-ik7L7J2uXfXmGuWHh3yOUDPpUslz/dJjcvZgdX5hcItLjxlkEpUF7mpCcATr3Dg8',
    [ORT_4 + '.asyncify.wasm']: 'sha384-JuzrCV6BUmTUbsgNhgU94qo0vZ4l3w0VqgQAKPm0La2hXL9kmv8P9pGenfsWJY9c',
    [ORT_4 + '.mjs']: 'sha384-rwgdUeIyqfd2lxMuhdqXYPnZiluDqSM5liz/q+ulIt4vYtB52NCoTVWBkm1KFOeN',
    [ORT_4 + '.wasm']: 'sha384-LrOPe1yNsLVzhsriuQfxO06RWx/XakR0S8uiOMx7HVJP6N/IEaR1EAgJMFeTanif',
    [URLS.webllm]: 'sha384-rfElDdXnNkSgbLTTGiKHTrsetCVAYzzLZBD96/rZdD9XYvryEyShqz3ph8j+x7HH',
    [URLS.wllama]: 'sha384-prue3k/WDKn/IwjBdMzQoEq1saYB/CZG9GTX+Pb6FxWKiKa14jg6b7AnwctBvD6O',
    [URLS.wllamaWasm]: 'sha384-56p/t0mFNj87LTqSNRyYCBY3VPJAzWVLU3PY24Q69/zq6K9V2rPPig7HXMnKcK/c',
    [URLS.wllamaCompat]: 'sha384-s1NNabSFVb7sOehGTnUE23ExQIyu72v0XVkPoke2pGTvW5bbdOH/dpnotByMbMSQ',
    [URLS.wllamaCompatWasm]: 'sha384-LnJZl8deN9JoVVe251X91Zx8Ds/SygtH8ad5aSRJRYYk4OfVNKS4TJS1RpWjsK+0'
  };

  const CHANGED = 'A program file from jsDelivr differs from the checked version and was not run. Try again later or use another connection; if it happens again, report it.';

  /* The next functions also run inside the model workers, which get their source text (workerSource).
     They may therefore use only their parameters, each other and browser globals. */

  // → Blob with exactly the expected bytes; otherwise an IntegrityError or the network error.
  async function fetchVerified(url, files, type) {
    const refuse = () => Object.assign(new Error('Runtime file does not match its checksum: ' + url), { name: 'IntegrityError' });
    if (!files[url]) throw refuse();
    let response;
    try {
      response = await fetch(url, { integrity: files[url], credentials: 'omit' });
    } catch (error) {
      // Browsers report a wrong checksum like a network failure; if the file can be reached, it was changed.
      const reachable = await fetch(url, { method: 'HEAD', credentials: 'omit' }).then(r => r.ok, () => false);
      throw reachable ? refuse() : error;
    }
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return new Blob([await response.arrayBuffer()], { type });
  }

  // before: own code to run in the same module, ahead of the checked file.
  async function importVerified(url, files, before = '') {
    const checked = await fetchVerified(url, files, 'text/javascript');
    const blobURL = URL.createObjectURL(new Blob([before, checked], { type: 'text/javascript' }));
    try { return await import(blobURL); } finally { URL.revokeObjectURL(blobURL); }
  }

  // Transformers.js loads ONNX Runtime by itself later on; hand it checked copies of the files it chose.
  async function verifyOnnx(lib, files) {
    const wasm = lib.env.backends.onnx.wasm, chosen = wasm.wasmPaths;
    const prefix = typeof chosen === 'string' ? chosen + 'ort-wasm-simd-threaded.jsep' : null;
    const [script, binary] = await Promise.all([
      fetchVerified(prefix ? prefix + '.mjs' : String(chosen?.mjs), files, 'text/javascript'),
      fetchVerified(prefix ? prefix + '.wasm' : String(chosen?.wasm), files, 'application/wasm')
    ]);
    wasm.wasmPaths = { mjs: URL.createObjectURL(script), wasm: URL.createObjectURL(binary) };
    lib.env.useWasmCache = false; // version 4 would store its own, unchecked copy
  }

  /* Is there a graphics card for browser models? Chromium can offer a software imitation instead (SwiftShader;
     the desktop app's GPU switches unlock it), which is many times slower than CPU mode (audit E03). */
  async function hasGpu(gpu = globalThis.navigator?.gpu) {
    const adapter = await gpu?.requestAdapter?.();
    return !!adapter && !(adapter.info?.isFallbackAdapter ?? adapter.isFallbackAdapter);
  }

  const workerSource = () => [`const RUNTIME_FILES=${JSON.stringify(FILES)};`, fetchVerified, importVerified, verifyOnnx].join('\n') + '\n';

  return { URLS, FILES, CHANGED, fetchVerified, importVerified, verifyOnnx, hasGpu, workerSource };
});
