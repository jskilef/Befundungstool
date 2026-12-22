'use strict';
/* Loaded into the desktop app before its own code (electron -r) by tests/desktop/closing-desktop.cjs: ends the
   page process once after its first load and reports what follows. This runs without Playwright, which itself fails
   when a page crashes. BT_TEST_ANSWER is the button "pressed" in the app's message (0 reload, 1 quit). */
const { app, dialog } = require('electron');

dialog.showMessageBox = async (win, options) => {
  console.log('MESSAGE ' + options.message);
  return { response: Number(process.env.BT_TEST_ANSWER) };
};

app.on('browser-window-created', (event, { webContents }) => {
  webContents.once('did-finish-load', () => {
    webContents.once('render-process-gone', () => {
      webContents.once('did-finish-load', async () => {
        console.log('RELOADED ' + await webContents.executeJavaScript('typeof window.BefundungstoolUnsavedWork'));
        app.quit();
      });
    });
    // Killed as by a system that runs out of memory. forcefullyCrashRenderer() aborts the process instead; on GitHub's
    // Ubuntu runner the app then heard nothing of it for minutes, probably because a core dump was being written.
    setImmediate(() => process.kill(webContents.getOSProcessId(), 'SIGKILL'));
  });
});
