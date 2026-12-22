'use strict';
// Synthetic runtime files for browser-model tests. The app runs only files with a known checksum
// (src/core/runtime.js), so the page under test gets the checksums of the synthetic files instead.
const { createHash } = require('node:crypto');
const Runtime = require('../../src/core/runtime.js');
const { contentSecurityPolicy } = require('../../scripts/build.cjs');

const ONNX = Runtime.URLS.transformers3.replace(/[^/]+$/, 'ort-wasm-simd-threaded.jsep');
const ONNX_FILES = { [ONNX + '.mjs']: '/* synthetic ONNX script */', [ONNX + '.wasm']: 'synthetic ONNX wasm' };
// What Transformers.js 3.8.1 exports as env before the app replaces the paths.
const ENV = `{ backends: { onnx: { wasm: { wasmPaths: '${ONNX.replace(/[^/]+$/, '')}' } } } }`;

const sri = body => 'sha384-' + createHash('sha384').update(body).digest('base64');

// html: built page; files: { url: body }. Returns the page expecting exactly these files.
function expecting(html, files) {
  for (const [url, body] of Object.entries(files)) {
    if (html.split(Runtime.FILES[url]).length !== 2) throw new Error('Not one checksum in the page for ' + url);
    html = html.replace(Runtime.FILES[url], sri(body));
  }
  // The changed script also needs its new hash in the page's policy.
  return html.replace(/(<meta http-equiv="Content-Security-Policy" content=")[^"]*/, (_, start) => start + contentSecurityPolicy(html));
}

const respond = body => ({ contentType: 'application/javascript', headers: { 'Access-Control-Allow-Origin': '*' }, body });

module.exports = { ...Runtime, ENV, ONNX_FILES, expecting, respond };
