'use strict';
// Optional desktop app (Windows, macOS, Linux): Electron window around the loopback launcher (server/local-server.cjs).
// The launcher runs in this process on a fixed port, so the app gets the same session token, /api proxy
// and cross-origin isolation headers as `npm start`, without any change in src/. The bundled Chromium
// does not read Chrome/Edge policies, and the switches in gpu.cjs turn on WebGPU despite the blocklist.
//
// Kept small on purpose: native inference (llama.cpp / whisper.cpp helpers) would be a separate module
// started from here and reached through the same loopback server.
const { app, BrowserWindow, Menu, clipboard, dialog, net, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { createServer } = require('../server/local-server.cjs');
const policy = require('./policy.cjs');
const { dataFolder } = require('./data-folder.cjs');
const gpu = require('./gpu.cjs');

const has = flag => process.argv.includes(flag);
const SAFE_GPU = has('--safe-gpu');
const DEVTOOLS = has('--devtools');
const GPU_INFO_AT_START = has('--gpu-info');
const MAC = process.platform === 'darwin';
const APP_ROOT = path.join(__dirname, '..', 'dist');
const ICON = path.join(APP_ROOT, 'icons', 'icon-512.png');

// Overrides for tests and unusual setups only. Changing the port changes the origin, and with it all
// browser data (settings, vault, drafts, cached models), so the default never changes on its own.
const PORT = Number(process.env.BEFUNDUNGSTOOL_DESKTOP_PORT || policy.DEFAULT_PORT);
const ORIGIN = policy.appOrigin(PORT);
const DATA = process.env.BEFUNDUNGSTOOL_DESKTOP_DATA
  ? path.resolve(process.env.BEFUNDUNGSTOOL_DESKTOP_DATA)
  : dataFolder({ platform: process.platform, name: app.getName(), local: process.env.LOCALAPPDATA, roaming: process.env.APPDATA });
if (DATA) app.setPath('userData', DATA);

let mainWindow = null;
let server = null;
let quitting = false;
const german = () => /^de\b/i.test(app.getLocale());
const text = (de, en) => (german() ? de : en);

// ---- Before ready: GPU switches, sandbox, no background traffic -------------------------------------
const switches = gpu.applyGpuSwitches(app, { safe: SAFE_GPU, platform: process.platform });
app.enableSandbox();
// The core editor must stay silent until the user picks a provider or model. Electron has no updater or
// crash upload unless started; this switch also turns off Chromium's remaining background fetches.
app.commandLine.appendSwitch('disable-background-networking');
if (process.platform === 'win32') app.setAppUserModelId('befundungstool');

function fail(reason) {
  const port = `127.0.0.1:${PORT}`;
  const messages = {
    EADDRINUSE: [`Port ${port} wird bereits von einem anderen Programm verwendet. Beenden Sie dieses Programm und starten Sie Befundungstool erneut.`,
      `Port ${port} is already used by another program. Close that program and start Befundungstool again.`],
    EACCES: [`Das Betriebssystem verweigert den Zugriff auf Port ${port} (z. B. reservierter Portbereich unter Windows). Bitte wenden Sie sich an Ihre IT.`,
      `The operating system denied access to port ${port} (for example a reserved port range on Windows). Please contact your IT department.`],
    MISSING: ['Die App-Dateien fehlen (befundungstool.html). Bitte "npm run build" ausführen oder die App neu installieren.',
      'The app files are missing (befundungstool.html). Run "npm run build" or reinstall the app.']
  };
  const [de, en] = messages[reason] || ['Befundungstool konnte nicht gestartet werden.', 'Befundungstool could not start.'];
  // A fixed origin keeps the user's data reachable, so there is no silent fallback to another port.
  process.stderr.write(`Befundungstool: start failed (${reason || 'unknown'}) on ${port}\n`);
  dialog.showErrorBox('Befundungstool', `${de}\n\n${en}`);
  app.exit(1);
}

function startServer() {
  if (!fs.existsSync(path.join(APP_ROOT, 'befundungstool.html'))) return Promise.reject(Object.assign(new Error('missing'), { code: 'MISSING' }));
  // Provider requests go through Chromium's network stack instead of Node's fetch: it uses the system
  // proxy settings and certificate store, which managed (hospital) networks with TLS inspection require.
  // no-store: a model list cached on disk would outlive a changed key.
  const instance = createServer({ root: APP_ROOT, upstreamFetch: (url, init) => net.fetch(url, { ...init, credentials: 'omit', cache: 'no-store', bypassCustomProtocolHandlers: true }) });
  return new Promise((resolve, reject) => {
    instance.once('error', reject);
    instance.listen(PORT, '127.0.0.1', () => { instance.off('error', reject); resolve(instance); });
  });
}

// ---- Security: every web contents (app window, GPU details window) ----------------------------------
function openExternal(url) {
  if (policy.isExternalLink(url)) shell.openExternal(url).catch(() => {});
}

function harden(contents) {
  const keepInApp = (event, url) => {
    const target = event.url || url;
    if (policy.isAppUrl(target, ORIGIN) && contents === mainWindow?.webContents) return;
    event.preventDefault();
    openExternal(target);
  };
  contents.on('will-navigate', keepInApp);
  contents.on('will-redirect', keepInApp);
  contents.on('will-attach-webview', event => event.preventDefault());
  contents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
}

function configureSession(ses) {
  disableSpellchecker(ses);
  ses.setPermissionRequestHandler((contents, permission, callback, details) => {
    callback(policy.allowPermission(permission, { origin: ORIGIN, requestingUrl: details.requestingUrl, mediaTypes: details.mediaTypes }));
  });
  ses.setPermissionCheckHandler((contents, permission, requestingOrigin, details) =>
    policy.allowPermissionCheck(permission, { origin: ORIGIN, requestingUrl: details.requestingUrl || requestingOrigin, mediaType: details.mediaType }));
  ses.setDevicePermissionHandler(() => false);
}

// On Linux Chromium downloads Hunspell dictionaries from Google's CDN as soon as a session has spellcheck
// languages (seen in CI: redirector.gvt1.com). Called on session creation, before any page loads; without
// languages nothing is fetched, and the download URL points at a closed loopback port as a second guard.
// Windows and macOS use the system spellchecker (no download); the calls are harmless there.
function disableSpellchecker(ses) {
  ses.setSpellCheckerEnabled(false);
  if (process.platform === 'darwin') return;
  ses.setSpellCheckerLanguages([]);
  ses.setSpellCheckerDictionaryDownloadURL('http://127.0.0.1:9/');
}

// ---- Diagnostics ------------------------------------------------------------------------------------
async function gpuInfo() {
  return gpu.collectGpuInfo({ app, webContents: mainWindow.webContents, switches, safe: SAFE_GPU });
}

async function showGpuStatus() {
  if (!mainWindow) return null;
  const info = await gpuInfo();
  const buttons = [text('Details kopieren', 'Copy details'), text('Chromium-GPU-Bericht', 'Chromium GPU report'), 'OK'];
  const { response } = await dialog.showMessageBox(mainWindow, {
    type: 'info', title: text('GPU-Status', 'GPU status'), message: text('GPU-Status', 'GPU status'),
    detail: gpu.summarize(info, german()), buttons, defaultId: 2, cancelId: 2, noLink: true
  });
  if (response === 0) clipboard.writeText(JSON.stringify(info, null, 2));
  if (response === 1) openGpuReport();
  return info;
}

// chrome://gpu explains why a feature is off (driver bugs, blocklist entries). Local page, no network.
function openGpuReport() {
  const report = new BrowserWindow({ width: 1000, height: 800, parent: mainWindow, title: text('GPU-Bericht', 'GPU report'), icon: ICON, autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: DEVTOOLS } });
  report.removeMenu();
  report.loadURL('chrome://gpu');
}

function showAbout() {
  dialog.showMessageBox(mainWindow, {
    type: 'info', title: 'Befundungstool', message: `Befundungstool ${app.getVersion()}`, buttons: ['OK'], noLink: true,
    detail: text(`Desktop-App (Electron ${process.versions.electron}). Einstellungen, gespeicherte Entwürfe und Modelle liegen in diesem Ordner:\n${app.getPath('userData')}\n\nBefundtext verlässt die App nur, wenn Sie ihn kopieren, exportieren oder drucken oder eine KI-Aktion starten; das Ziel steht dort dabei.\n\nMIT-Lizenz. Kein Medizinprodukt: Befunde immer ärztlich prüfen.`,
      `Desktop app (Electron ${process.versions.electron}). Settings, saved drafts and models are kept in this folder:\n${app.getPath('userData')}\n\nReport text leaves the app only when you copy, export or print it or start an AI action; the destination is shown there.\n\nMIT license. Not a medical device: always review reports clinically.`)
  });
}

// No Reload entry (it would discard unsaved report text) and no Undo/Redo roles (Ctrl/Cmd+Z belongs to
// the app's own undo). Windows and Linux handle copy/paste shortcuts without menu roles; macOS needs
// Cut/Copy/Paste/Select All in an Edit menu for Cmd+X/C/V/A to work.
function buildMenu() {
  const view = [
    { role: 'zoomIn', label: text('Vergrößern', 'Zoom in') },
    { role: 'zoomOut', label: text('Verkleinern', 'Zoom out') },
    { role: 'resetZoom', label: text('Originalgröße', 'Actual size') },
    { type: 'separator' },
    { role: 'togglefullscreen', label: text('Vollbild', 'Full screen') }
  ];
  if (DEVTOOLS) view.push({ type: 'separator' }, { role: 'toggleDevTools', label: text('Entwicklertools', 'Developer tools') });
  const about = { id: 'about', label: text('Über Befundungstool', 'About Befundungstool'), click: showAbout };
  const help = { label: text('&Hilfe', '&Help'), submenu: [
    { id: 'gpu-status', label: text('GPU-Status', 'GPU status'), click: () => showGpuStatus().catch(() => {}) },
    ...(MAC ? [] : [{ type: 'separator' }, about])
  ] };
  if (!MAC) {
    return Menu.buildFromTemplate([
      { label: text('&Datei', '&File'), submenu: [{ role: 'quit', label: text('Beenden', 'Quit') }] },
      { label: text('&Ansicht', '&View'), submenu: view },
      help
    ]);
  }
  return Menu.buildFromTemplate([
    { label: 'Befundungstool', submenu: [
      about, { type: 'separator' },
      { role: 'hide', label: text('Befundungstool ausblenden', 'Hide Befundungstool') },
      { role: 'hideOthers', label: text('Andere ausblenden', 'Hide Others') },
      { role: 'unhide', label: text('Alle einblenden', 'Show All') },
      { type: 'separator' },
      { role: 'quit', label: text('Befundungstool beenden', 'Quit Befundungstool') }
    ] },
    { label: text('Bearbeiten', 'Edit'), submenu: [
      { role: 'cut', label: text('Ausschneiden', 'Cut') },
      { role: 'copy', label: text('Kopieren', 'Copy') },
      { role: 'paste', label: text('Einfügen', 'Paste') },
      { role: 'selectAll', label: text('Alles auswählen', 'Select All') }
    ] },
    { label: text('Darstellung', 'View'), submenu: view },
    { label: text('Fenster', 'Window'), submenu: [
      { role: 'minimize', label: text('Im Dock ablegen', 'Minimize') },
      { role: 'close', label: text('Fenster schließen', 'Close Window') }
    ] },
    help
  ]);
}

function contextMenu(params) {
  const items = params.isEditable
    ? [{ role: 'cut', label: text('Ausschneiden', 'Cut') }, { role: 'copy', label: text('Kopieren', 'Copy') }, { role: 'paste', label: text('Einfügen', 'Paste') }, { type: 'separator' }, { role: 'selectAll', label: text('Alles auswählen', 'Select all') }]
    : params.selectionText ? [{ role: 'copy', label: text('Kopieren', 'Copy') }] : [];
  if (items.length) Menu.buildFromTemplate(items).popup({ window: mainWindow });
}

// ---- Closing and crashes ------------------------------------------------------------------------------
const PAGE_ANSWER_MS = 3000;

// A crashed page has nothing left to lose; one that does not answer in time may still hold a report.
function hasUnsavedWork(contents) {
  if (contents.isCrashed()) return false;
  return Promise.race([
    contents.executeJavaScript('window.BefundungstoolUnsavedWork?.() === true').catch(() => false),
    new Promise(resolve => setTimeout(resolve, PAGE_ANSWER_MS, true))
  ]);
}

async function mayDiscard(win) {
  if (win.isMinimized()) win.restore(); // the question belongs to the window and would stay hidden with it
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning', title: 'Befundungstool', noLink: true, defaultId: 0, cancelId: 0,
    message: text('Der aktuelle Befund ist nicht gespeichert.', 'The current report is not saved.'),
    detail: text('Beim Schließen geht er verloren. Kopieren oder exportieren Sie ihn vorher.', 'Closing discards it. Copy or export it first.'),
    buttons: [text('Zurück zum Befund', 'Back to the report'), text('Verwerfen und schließen', 'Discard and close')]
  });
  return response === 1;
}

// Closing the window or quitting never discards a report silently (audit E01). Whether there is one, only the page
// knows, so the first attempt is stopped and repeated after its answer.
function guardClosing(win) {
  let asking = false, settled = false, quitAfterwards = false;
  win.on('close', async event => {
    if (settled) return;
    event.preventDefault();
    quitAfterwards ||= quitting;
    quitting = false;
    if (asking) return;
    asking = true;
    const leave = !(await hasUnsavedWork(win.webContents)) || await mayDiscard(win);
    asking = false;
    if (win.isDestroyed()) return;
    if (!leave) { quitAfterwards = false; return; }
    settled = true;
    if (quitAfterwards) app.quit(); else win.close();
  });
}

// A crashed page leaves a dead window (audit E04). Large browser models can exhaust the memory, so this is expected
// now and then. The user decides about reloading: an automatic one could crash again in a loop.
function recoverFromCrash(win) {
  win.webContents.on('render-process-gone', async (event, { reason }) => {
    if (reason === 'clean-exit' || win.isDestroyed()) return;
    const { response } = await dialog.showMessageBox(win, {
      type: 'error', title: 'Befundungstool', noLink: true, defaultId: 0, cancelId: 0,
      message: text('Die Seite ist abgestürzt.', 'The page crashed.'),
      detail: text('Der angezeigte Befund ist verloren; ein gespeicherter Entwurf bleibt erhalten. Häufige Ursachen sind ein zu großes Browser-Modell oder ein Fehler des Grafiktreibers. Passiert es wieder, starten Sie die App mit --safe-gpu.',
        'The report shown is lost; a saved draft is kept. Common causes are a browser model that is too large or a graphics driver error. If it happens again, start the app with --safe-gpu.'),
      buttons: [text('Neu laden', 'Reload'), text('Beenden', 'Quit')]
    });
    if (win.isDestroyed()) return;
    if (response === 1) app.quit(); else win.webContents.reload();
  });
}

// ---- Window -----------------------------------------------------------------------------------------
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 950, minWidth: 720, minHeight: 500, show: false, title: 'Befundungstool', icon: ICON,
    webPreferences: {
      contextIsolation: true, sandbox: true, nodeIntegration: false, nodeIntegrationInWorker: false, webSecurity: true,
      spellcheck: false, devTools: DEVTOOLS, navigateOnDragDrop: false,
      // true would offer "prevent additional dialogs": once ticked, every question in the app counts as "no" without
      // being shown, and "Neuer Befund" does nothing while the previous report stays (audit E02).
      safeDialogs: false
    }
  });
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.on('closed', () => { mainWindow = null; });
  guardClosing(mainWindow);
  recoverFromCrash(mainWindow);
  mainWindow.webContents.on('context-menu', (event, params) => contextMenu(params));
  if (GPU_INFO_AT_START) {
    mainWindow.webContents.once('did-finish-load', async () => {
      const info = await gpuInfo().catch(error => ({ error: String(error?.message || error) }));
      process.stdout.write('GPU-INFO ' + JSON.stringify(info) + '\n');
      showGpuStatus().catch(() => {});
    });
  }
  mainWindow.loadURL(ORIGIN + '/');
}

function main() {
  // One instance per data folder: two windows would fight over the port and the stored drafts.
  if (!app.requestSingleInstanceLock()) return app.quit();
  app.on('second-instance', () => {
    if (!mainWindow) return server && createWindow();
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });
  app.on('session-created', disableSpellchecker);
  app.on('web-contents-created', (event, contents) => harden(contents));
  // macOS convention: closing the window keeps the app in the Dock; clicking the Dock icon reopens it.
  app.on('window-all-closed', () => { if (!MAC) app.quit(); });
  app.on('activate', () => { if (!mainWindow && server) createWindow(); });
  app.on('before-quit', () => { quitting = true; });
  app.on('will-quit', () => { server?.closeAllConnections(); server?.close(); });
  app.whenReady().then(async () => {
    configureSession(session.defaultSession);
    Menu.setApplicationMenu(buildMenu());
    try {
      server = await startServer();
    } catch (error) {
      return fail(error.code);
    }
    createWindow();
  });
}

main();
