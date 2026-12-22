# Desktop pull request audit — 22 December 2026

Audited: pull request 2 (`desktop-electron` at `78f27ce`): the Electron app for Windows, macOS and Linux and the phone support. Tested as it is and, in a throwaway copy, merged with `main` at `72f71e1`.

Nothing in the pull request was changed during the audit. All probes used synthetic data and ran outside the repository, on Linux without a graphics card.

## Summary

- **Not ready to merge yet** (state at the audit; see the status below). It conflicts with `main`, and one high-priority defect can cost a whole report.
- **Tests:** the four desktop tests pass on the branch. After resolving the conflicts, all 55 engine and browser tests and the four desktop tests pass. None of the defects below is covered by them.
- **Foundation:** the sandbox, navigation, permission and network rules hold; see "Checked and found fine".

## Status after the fixes (same day)

Fixed in pull request 2 (`desktop-electron`, up to `73b9d06`), which was merged after all checks on Windows, macOS and Linux had passed. The findings below describe the state before.

| Finding | Status |
| --- | --- |
| E01 | Fixed: closing and quitting ask "Der aktuelle Befund ist nicht gespeichert." and keep the report by default. No question when there is nothing to lose or the draft is stored. Logging off or shutting down Windows does not trigger the question. |
| E02 | Fixed: the box no longer appears. The buttons of these questions are still "OK" and "Cancel"; Electron offers no setting for them. |
| E03 | Fixed for dictation and GGUF models (they use the processor) and for WebLLM (it says that WebGPU is unavailable), also in the web version. Checked with a real Whisper and a real GGUF model on a computer without a graphics card. |
| E04 | Fixed: a message offers to reload the page or to quit. Where the system writes a memory dump of the crashed process first (probably on GitHub's Ubuntu runner), the message may appear late after some kinds of crash. |
| E05 | Fixed: `%LOCALAPPDATA%`, with a one-time move of data from earlier test builds; *Über Befundungstool* and the README corrected. The move is tested on Windows by the automated checks of the pull request, not by hand. |
| E06 | Fixed: model list, Linux menu entry, `--no-sandbox` in the AppImage's menu entry, GGUF status. Documented in the README: relay, terminal servers, reduced sandbox of the AppImage on newer Ubuntu versions. |
| Conflicts, Electron | `main` merged; Electron 45.8.2. `cross-spawn` and `tar` updated; 10 reports of `npm audit` remain in the build tools (none critical). |

New tests: `tests/desktop/closing-desktop.cjs` (E01, E02, E04), plus cases for E03, E05 and E06 in the existing files. The closing test fails on the code before the fixes. The automated checks also showed weaknesses in the desktop tests themselves (start of the app racing the connection of Playwright, cleanup on macOS, a time limit without effect); these are fixed in the same pull request.

## Confirmed defects

### E01 — High: closing the window discards the report without asking

- **Reproduce:** type a report with draft saving off (the default) and close the window.
- **Result:** the app ends within 0.1 s, without a question. After a restart the report is empty. Quitting through the menu does the same.
- **With draft saving on**, the text is there after a restart.
- **Why it matters:** the app leaves out "Reload" on purpose because it would discard text, but the window's X does the same. The web version does not ask when its tab is closed either.
- **Suggestion:** on closing, ask the page whether there is unsaved work (`BefundungstoolCanReload()` exists on `main`; add an active dictation) and show a German question. A `beforeunload` handler alone is not enough: Electron then refuses to close without any message.

### E02 — Medium: "Neuer Befund" can stop working without a message

- **Reproduce:** press *Neuer Befund* twice. From the second question on, Electron adds the box "Prevent this app from creating additional dialogs". Tick it and press Ok.
- **Result:** for the rest of the session every question counts as "no", without being shown. *Neuer Befund* does nothing, and the previous patient's text stays. Every confirmation in the app is affected, about 25 places (builders, imports, AI suggestions).
- **Cause:** `safeDialogs: true` in `desktop/main.cjs`. The buttons and the box are also in English.
- **Suggestion:** `safeDialogs: false`; German dialogs through the main process or in the page.

### E03 — Medium: dictation hangs on computers without a usable graphics card

- **Reproduce:** start the app on a computer without a graphics card and dictate with a model that supports WebGPU.
- **Result:** the switches `enable-unsafe-webgpu` and `ignore-gpu-blocklist` make Chromium offer a graphics card emulated in software. The app takes it for a real one. A tiny real Whisper model was not finished after 80 s; with `--safe-gpu` the same recording took 3 s on the processor. Normal Chromium on the same computer reports no graphics card and uses the processor.
- **Affected:** virtual desktops and PCs whose driver is blocked, which is the group the app is meant for. Both large dictation models and local model folders choose WebGPU this way; Whisper small always uses the processor. Seen on Linux; Windows and macOS were not tested.
- **Suggestion:** treat an adapter with `info.isFallbackAdapter` as "no graphics card" in `src/speech/whisper.js`, and say so in *GPU-Status*.

### E04 — Medium: no recovery after the page crashes

- **Reproduce:** let the page process crash (large models can exhaust the memory).
- **Result:** the window stays open but dead, without a message. Starting the app again only brings the dead window to the front.
- **Suggestion:** handle `render-process-gone`: say what happened and reload the page; also check for a crashed page when the app is started again.

### E05 — Medium: data folder and privacy statement (Windows)

- The data folder is `%APPDATA%\Befundungstool`, the roaming part of the Windows profile. Where a hospital uses roaming profiles, drafts, the key vault and downloaded models (up to several GB) are copied to a server and to other PCs.
- *Über Befundungstool* says "Berichte, Einstellungen und Modelle bleiben auf diesem Computer", and the README says "Data stays on this computer". Neither holds with roaming profiles, and reports also leave the computer when a cloud AI provider is used.
- **Suggestion:** use `%LOCALAPPDATA%` and correct both texts. This should happen before the first release; later it would need a data move.
- Based on the code and on how Windows profiles work; not tested on Windows.

### E06 — Low

- **AppImage with a reduced sandbox:** its menu entry starts the app with `--no-sandbox`. The app switches the sandbox back on, but only one of its two layers is then active (system call filter yes, separate namespaces no). The AppImage's start script adds the same flag where the system blocks the sandbox, for example on Ubuntu 24.04, so the app runs with less protection instead of failing as the README suggests. The `.deb` has both layers.
- **Cached model list:** provider answers go through Chromium's disk cache. If the provider allows caching, *Modelle laden* shows the old list even after the key was changed. `cache: 'no-store'` in the `net.fetch` call fixes it. Report text and keys were not found on disk.
- **Relay open to other local programs:** any program on the computer can read the session token from the start page and send requests through `/api`. It gets no reports and no keys. `npm start` behaves the same way.
- **One user per computer:** because of the fixed port, a second user on the same terminal server would only get "port in use". This follows from the design and is not documented.
- **Linux menu entry:** the German comment and the category "MedicalSoftware" in `package.json` have no effect; `description` and `category` override them.
- **GGUF status:** the app shows "(WebGPU)" even when no graphics card is available. This also affects the web version.

## Before merging

- **Conflicts** in `README.md`, `src/app.html` and `src/core/editor.js`. All three are simple: keep both sides. In `editor.js`, keep the version from `main` and add the phone rule for the space bar.
- **Electron is out of date:** 45.4.1 (19 November) contains Chromium 156.0.8078.100; the current 45.8.2 (18 December) contains 156.0.8078.159. The versions in between include security fixes. The app has no updater, so every release needs the newest Electron, and users have to be told about new versions.
- **Build tools:** `npm audit` reports 11 packages (1 critical, 5 high, 5 moderate; 6 moderate in November), all below `electron-builder`, none in the finished app. `main` alone has none. The critical one (`cross-spawn`, Windows) can be updated in the lock file; `tar` and `plist` depend on `electron-builder`, whose newest version is already in use.

## Checked and found fine

- **Navigation and windows:** other addresses are blocked, only `https:` links open in the default browser.
- **Permissions:** only the microphone and copying to the clipboard; camera, clipboard reading, location and notifications are refused.
- **Network:** only `127.0.0.1` until a provider or model is chosen.
- **AI relay:** redirects are refused and the key is not passed on; error texts of the provider are not passed on; no cookies.
- **With today's `main`:** the Content-Security-Policy, the checked program files, a real GGUF model and a real Whisper model (on the processor) work in the desktop window. Export works.
- **Packages (Linux):** `.deb` and AppImage build and start; they contain only the listed files; the Electron switches for debugging through Node are off. Licence texts of Chromium and Electron are included, on macOS too according to the build tool's code.
- **Phones:** layout, space bar for `.code` macros and tapping work at three phone sizes (emulated).

## Suggested order

1. Merge `main` into the branch and update Electron.
2. E01, E02 and E04 (all in `desktop/main.cjs`), each with a test.
3. E03 and E05.
4. E06, then a test on a real Windows PC.

## Not covered

Windows and macOS, real graphics cards and microphones, real phones, SmartScreen and Gatekeeper, printing, and terminal servers.
