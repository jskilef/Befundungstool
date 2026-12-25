# Local AI models: speed

How GGUF models run in the browser (`src/ai/gguf.js`, wllama = llama.cpp as WebAssembly), what makes them fast and how this was measured.

## What takes the time

A request has two parts: the model **reads** the prompt (instructions, template, report) and then **writes** the answer word by word. On a processor both are slow, and reading is often the longer part: the fixed instructions alone are about as long as a typical report.

## What the app does

| Measure | Where | Effect |
| --- | --- | --- |
| wllama 4.1.0 instead of 3.8.1 | `src/core/runtime.js` | faster calculation routines (WebAssembly relaxed SIMD, 32-bit addresses) |
| Threads: all of up to 4 logical cores, otherwise half | `threadCount` in `src/core/runtime.js`; also for the Transformers.js CPU worker | wllama alone always takes half, the Transformers.js worker used one |
| The chosen file is loaded at once and reads the fixed instructions | `prepare` | the first request reads only the report |
| Six prompts stay in memory (Revise, the four questions of *Prüfen*, the draft of the impression) | `LOAD.n_parallel`, `cache_idle_slots` | later requests read only the report as well |
| Passages of the report are reused | `LOAD.spec_type` | a revision mostly repeats the report: if the last 4 tokens occurred before, the 8 that followed are proposed and checked in one step |
| Compact answer | `AiContract.responseGrammar` | the JSON schema leaves indentation to the model, which can double the answer |
| No thinking phase | `LOAD.reasoning` | "thinking" models otherwise write long notes to themselves first |

The reuse of passages does not change what the model says: every token is still chosen by the model.

`prepare` sends the instructions of every action, for *Überarbeiten* also the report language and the template name and style notes, up to the point where the report begins. It never contains report text. If a request arrives meanwhile, it waits for its own instructions; those for the other action are dropped.

### Gemma

Gemma keeps only a short window of its memory and can go back only to certain points of a prompt: one reading step plus 4 tokens before its end, and 4 tokens before its end. Its chat template also puts the instructions into the user message. `padded` therefore appends a filler of one step minus 16 tokens during preparation, so that such a point lies just before the report.

## Limits

- Several threads need a cross-origin isolated page (launcher, desktop app, website). A directly opened HTML file runs on one core.
- One WebAssembly instance has 4 GB of memory for the model, its context and the kept prompts. wllama spreads larger models over several instances; without isolation it cannot, and the app says so.
- With a graphics card the numbers below do not apply; that could not be measured here.
- If the memory of an instance is used up, llama.cpp drops its copies of earlier prompts and goes on (tested at the limit with nine different reports in a row, no error).
- Cancelling unloads the model, as before; the next request loads it again.

## Measurements (2026-12-24, small steps and draft 2026-12-25)

Virtual machine with 4 processor cores at 2.1 GHz, no graphics card, Chromium, page opened through the launcher, synthetic reports. Speeds in tokens per second (a token is about three characters).

| Model | wllama 3.8.1: read / write | Now: read / write |
| --- | --- | --- |
| Gemma 1B | 4.9 / 2.6 | 46 / 12 (up to 19 when revising) |
| Qwen3 1.7B | 5.1 / 3.1 | 27 / 11 |
| Ministral 3B | 2.5 / 1.9 | 14 / 7 |
| MedGemma 1.5 4B | not measured | 12 / 4–5 |

Whole requests in the app, from the click to the finished result:

| Request | Before | Now |
| --- | --- | --- |
| Review, short report, Gemma 1B | 238 s | 26 s (56 s when clicked right after choosing the file) |
| Review, chest CT, Qwen3 1.7B | stopped after 6 minutes without an answer (thinking) | 23 s |
| Revise, chest CT, Qwen3 1.7B | not measured | 72 s |
| Review, chest CT, Ministral 3B | not measured | 178 s (single request, all six allowed notes written); in small steps 65 to 130 s |
| Revise, chest CT, Ministral 3B | not measured | 296 s (long answer, four sections rewritten) |
| Review, chest CT, Qwen3 8B | not measured | 280 s |
| Revise, chest CT, Qwen3 8B | not measured | 339 s |
| Review in small steps, chest CT, Gemma 4 E4B | – | 137 s |
| Draft of the impression, chest CT, Gemma 4 E4B | – | 78 s, the second time 56 s |

Preparation after choosing the file: 30 s (Gemma 1B), 45 s (Qwen3 1.7B), 77 s (Ministral 3B; 217 s with the six prompts of today), 5 to 6 minutes (Gemma 4 E4B, 5 GB, six prompts), 415 s (Qwen3 8B, 5 GB; about 7 GB of memory in use on the whole machine), including loading.

CPU mode with Transformers.js (Qwen3 0.6B, 8-bit), read / write: 28 / 2.5 with one thread as before, 53 / 3.4 with two, 58 / 4.2 with four. The very small SmolLM2 135M gains only when reading.

Mostly single runs; where a request was repeated, the speeds differed by up to about 10 %. Larger models spend most of the time writing, so the length of the answer decides. Asking the model for compact JSON in the prompt (for LM Studio, which gets a schema instead of a grammar) was tried and left out: the models did not follow it reliably.
