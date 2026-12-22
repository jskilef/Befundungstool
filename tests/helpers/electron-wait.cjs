'use strict';
/* Loaded into the desktop app before its own code (electron -r) by tests/helpers/desktop.cjs: the app starts only
   once Playwright is connected and calls __playwright_run(). Otherwise both race, and Playwright sometimes waits
   forever for a window that was opened too early. Playwright has such a file itself, but leaves it out when it is
   given a path to Electron, and it also sets about 30 Chromium switches (such as disable-background-networking),
   which would falsify the checks of this app's own switches and network traffic. */
const { app } = require('electron');

const ready = app.whenReady();
const emit = app.emit.bind(app);
let started = false, readyArgs = [], start;
const startAllowed = new Promise(resolve => { start = resolve; });

app.emit = (event, ...args) => {
  if (event !== 'ready') return emit(event, ...args);
  readyArgs = args;
  return true;
};
app.isReady = () => started;
app.whenReady = () => startAllowed;

globalThis.__playwright_run = async () => {
  const info = await ready;
  started = true;
  start(info);
  emit('ready', ...readyArgs);
};
