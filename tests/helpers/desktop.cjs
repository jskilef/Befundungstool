'use strict';
// Launches the desktop app (desktop/main.cjs) through Playwright's Electron support, with its own data
// folder and a free port so tests never touch the user's real desktop data on port 8790.
const { _electron } = require('@playwright/test');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const root = path.join(__dirname, '../..');

// Reads the binary location the way the electron package does, but without require('electron'): that
// would start a download when the binary is missing (npm install --ignore-scripts), and tests stay offline.
function electronPath() {
  const dir = path.join(root, 'node_modules', 'electron');
  try {
    const name = fs.readFileSync(path.join(dir, 'path.txt'), 'utf8').trim();
    const executable = path.join(dir, 'dist', name);
    return name && fs.existsSync(executable) ? executable : null;
  } catch {
    return null;
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => { const { port } = probe.address(); probe.close(() => resolve(port)); });
  });
}

function desktopEnv({ port, dataDir, extra = {} }) {
  const env = { ...process.env, BEFUNDUNGSTOOL_DESKTOP_PORT: String(port), BEFUNDUNGSTOOL_DESKTOP_DATA: dataDir, ...extra };
  delete env.ELECTRON_RUN_AS_NODE;
  return env;
}

// On the Linux CI runner Playwright's attach to Electron sometimes never completes (1 in 5–8 launches),
// while 45/45 direct starts of the same app reached "ready" in ~0.2 s (max 4.6 s). The attach is retried;
// real startup hangs are caught by scripts/desktop-start-check.cjs, which runs without Playwright in CI.
const ATTACH_TIMEOUT_MS = 20000;
const ATTACH_ATTEMPTS = 3;
const CLOSE_TIMEOUT_MS = 20000;

async function launchWithRetry(options) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await _electron.launch({ ...options, timeout: ATTACH_TIMEOUT_MS });
    } catch (error) {
      if (error.name !== 'TimeoutError' || attempt >= ATTACH_ATTEMPTS) throw error;
      console.log(`Playwright attach to Electron timed out (attempt ${attempt}/${ATTACH_ATTEMPTS}); retrying.`);
    }
  }
}

/* An app that was just ended or killed can still have helper processes that write into its data folder for a
   moment. rmSync's own retries do not delete files that appear meanwhile (ENOTEMPTY), so everything is repeated. */
async function removeFolder(dir) {
  for (let attempt = 1; ; attempt++) {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
      return;
    } catch (error) {
      if (attempt >= 40) throw error;
      await new Promise(r => setTimeout(r, 250));
    }
  }
}

async function launchDesktop({ args = [], env = {}, dataDir } = {}) {
  const executablePath = electronPath();
  if (!executablePath) throw new Error('Electron binary missing: run "npm run desktop:setup".');
  const ownData = !dataDir;
  dataDir = dataDir || fs.mkdtempSync(path.join(os.tmpdir(), 'bt-desktop-'));
  const port = await freePort();
  const app = await launchWithRetry({ executablePath, args: [root, ...args], cwd: root, env: desktopEnv({ port, dataDir, extra: env }) });
  let stdout = '';
  app.process().stdout.on('data', chunk => { stdout += chunk; });
  const page = await app.firstWindow();
  await page.waitForLoadState('load');
  // The window stays hidden until its first paint; keystrokes sent before that are lost.
  for (let i = 0; i < 100 && !(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.isVisible())); i++) await page.waitForTimeout(100);
  return {
    app, page, port, dataDir, origin: `http://127.0.0.1:${port}`,
    stdout: () => stdout,
    async close() {
      // Text typed by a test would make the app ask before closing (audit E01): answer "discard".
      const closing = app.evaluate(({ dialog }) => { dialog.showMessageBox = async () => ({ response: 1 }); }).catch(() => {})
        .then(() => app.close()).then(() => true, () => { app.process().kill(); return true; });
      const ended = await Promise.race([closing, new Promise(r => setTimeout(r, CLOSE_TIMEOUT_MS, false).unref())]);
      if (!ended) app.process().kill('SIGKILL');
      if (ownData) await removeFolder(dataDir);
      if (!ended) throw new Error(`The app did not end within ${CLOSE_TIMEOUT_MS / 1000} s after quitting.`);
    }
  };
}

module.exports = { root, electronPath, freePort, desktopEnv, removeFolder, launchDesktop };
