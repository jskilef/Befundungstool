'use strict';
// Closing the window, quitting and page crashes (audit E01, E02, E04): a report is never discarded without a
// question, an empty or stored one never causes one, and a crashed page can be reloaded.
const assert = require('node:assert/strict');
const { launchDesktop } = require('../helpers/desktop.cjs');

// Replaces the native message box: records each question and gives the prepared answer (0 = the safe button).
async function prepareAnswers(app, answer) {
  await app.evaluate(({ dialog }, response) => {
    globalThis.testAnswer = response;
    globalThis.testAsked ||= [];
    dialog.showMessageBox = async (win, options) => { globalThis.testAsked.push(options); return { response: globalThis.testAnswer }; };
  }, answer);
}
const asked = app => app.evaluate(() => globalThis.testAsked.length);
const closeWindow = app => app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].close(); });
const quit = app => app.evaluate(({ app: electron }) => { electron.quit(); });

async function until(check, label) {
  for (let i = 0; i < 100; i++) {
    if (await check()) return;
    await new Promise(r => setTimeout(r, 50));
  }
  throw new Error('Timed out: ' + label);
}

// Runs the action and waits until the whole process has ended. macOS keeps the app in the Dock after its window
// was closed, so there only the closed window is awaited.
async function ends(desktop, action, { windowOnly = false } = {}) {
  if (windowOnly && process.platform === 'darwin') {
    const closed = desktop.page.waitForEvent('close', { timeout: 10000 });
    await action(desktop.app);
    await closed;
    return;
  }
  const exited = new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('The app did not end.')), 10000);
    desktop.app.process().once('exit', () => { clearTimeout(timer); resolve(); });
  });
  await action(desktop.app).catch(() => {}); // the connection may end before the answer arrives
  await exited;
}

// The label is printed first: if a step hangs, the log shows which one.
async function withDesktop(label, run, options) {
  console.log(label);
  const desktop = await launchDesktop(options);
  try { await run(desktop); } finally { await desktop.close(); }
}

(async () => {
  // Unsaved report: closing and quitting ask; "back" keeps window and text, a repeated attempt asks again.
  await withDesktop('unsaved report', async desktop => {
    const { app, page } = desktop;
    await prepareAnswers(app, 0);
    await page.fill('#findings', 'Synthetischer Befundtext.');
    await closeWindow(app);
    await until(async () => await asked(app) === 1, 'question on closing');
    await quit(app);
    await until(async () => await asked(app) === 2, 'question on quitting');
    assert.equal(await page.inputValue('#findings'), 'Synthetischer Befundtext.');
    const question = await app.evaluate(() => globalThis.testAsked[0]);
    assert.match(question.message, /nicht gespeichert|not saved/);
    assert.equal(question.defaultId, 0, 'Enter keeps the report');
    assert.equal(question.cancelId, 0, 'Escape keeps the report');
    // Native question boxes of the page must not offer "prevent additional dialogs" (audit E02).
    assert.equal(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences().safeDialogs), false);
    await prepareAnswers(app, 1);
    await ends(desktop, quit);
  });

  // Nothing to lose: no question.
  await withDesktop('empty report', async desktop => {
    const { app, page } = desktop;
    await prepareAnswers(app, 0); // a question would keep the app open
    assert.equal(await page.evaluate(() => window.BefundungstoolUnsavedWork()), false, 'fresh report');
    await page.fill('#patient', 'Synthetisch');
    assert.equal(await page.evaluate(() => window.BefundungstoolUnsavedWork()), true, 'patient field counts');
    await page.fill('#patient', '');
    await ends(desktop, closeWindow, { windowOnly: true });
  });

  // A stored draft is safe: no question, and the text is back after the next start.
  await withDesktop('stored draft', async first => {
    await prepareAnswers(first.app, 0);
    await first.page.evaluate(() => { const box = document.getElementById('persist'); box.checked = true; box.dispatchEvent(new Event('change')); });
    await first.page.fill('#findings', 'Synthetischer Entwurf.');
    assert.equal(await first.page.evaluate(() => window.BefundungstoolUnsavedWork()), false, 'stored draft');
    await ends(first, quit);
    await withDesktop('draft after a restart', async ({ page }) => {
      assert.equal(await page.inputValue('#findings'), 'Synthetischer Entwurf.');
      // After a killed start the app first asks for a second whether another window owns the draft.
      await page.waitForFunction(() => !window.BefundungstoolUnsavedWork(), null, { timeout: 5000 });
    }, { dataDir: first.dataDir, env: { BEFUNDUNGSTOOL_DESKTOP_PORT: String(first.port) } }); // same port = same browser storage
  });

  // Crashed page: the user is told and can reload; the window works again. Closing a crashed page never hangs.
  await withDesktop('crash, reload', async ({ app }) => {
    await prepareAnswers(app, 0);
    const reloaded = app.evaluate(({ BrowserWindow }) => new Promise(resolve => {
      const { webContents } = BrowserWindow.getAllWindows()[0];
      webContents.once('did-finish-load', () => resolve(webContents.executeJavaScript('typeof window.BefundungstoolUnsavedWork')));
      webContents.forcefullyCrashRenderer();
    }));
    assert.equal(await reloaded, 'function', 'the page works again');
    const [crash] = await app.evaluate(() => globalThis.testAsked);
    assert.match(crash.message, /abgestürzt|crashed/);
  });
  await withDesktop('crash, quit', async desktop => {
    await prepareAnswers(desktop.app, 1); // "quit"
    await ends(desktop, app => app.evaluate(({ BrowserWindow }) => { BrowserWindow.getAllWindows()[0].webContents.forcefullyCrashRenderer(); }));
  });
  console.log('Desktop-Schließen: Rückfrage bei ungesichertem Befund, keine bei leerem oder gespeichertem, Wiederherstellung nach Absturz bestanden.');
})().catch(e => { console.error(e); process.exit(1); });
