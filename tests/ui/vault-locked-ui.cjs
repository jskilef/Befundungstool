'use strict';
// Audit C04: a locked encrypted copy of the API keys is never replaced. Saving or loading a configuration file
// while it is locked leaves it untouched and says so; after unlocking, saving includes the keys again.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');
const Crypto = require('../../src/settings/crypto.js');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const KEY = 'befundungstool-vault-v1';
const VAULT_PASSWORD = 'synthetic-password-vault', FILE_PASSWORD = 'synthetic-password-file';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], external = [];
  try {
    const context = await browser.newContext({ acceptDownloads: true });
    await context.route('**/*', route => {
      if (route.request().url().startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      external.push(route.request().url());
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    const vault = () => page.evaluate(k => localStorage.getItem(k), KEY);
    const toast = text => page.waitForFunction(t => document.querySelector('#toast').textContent.startsWith(t), text);
    const clearToast = () => page.locator('#toast').evaluate(e => { e.textContent = ''; });
    async function fillPassword(password, confirm = true) {
      await page.locator('#settingsPassword').fill(password);
      if (confirm) await page.locator('#settingsPasswordConfirm').fill(password);
      await page.locator('#passwordSubmit').click();
    }
    async function saveFile(check) {
      await ui.openSettings(page, 'file');
      await clearToast();
      const download = page.waitForEvent('download');
      download.catch(() => {}); // a failed check below is reported instead
      await page.locator('#saveMacros').click();
      await check();
      await fillPassword(FILE_PASSWORD);
      const file = await download;
      await toast('Verschlüsselte Konfiguration gespeichert');
      await ui.closeSettings(page);
      return Crypto.decrypt(JSON.parse(fs.readFileSync(await file.path(), 'utf8')), FILE_PASSWORD);
    }

    await ui.configureAi(page, { provider: 'openai', key: 'sk-synthetic-keep', model: 'synthetic-model' });
    await ui.openSettings(page, 'ai');
    await page.locator('#vaultSave').click();
    await fillPassword(VAULT_PASSWORD);
    await page.waitForFunction(k => localStorage.getItem(k), KEY);
    const original = await vault();

    // Locked ("Später"): saving a file does not offer to replace the copy and says that the keys are missing.
    await page.reload();
    await page.locator('#unlockLater').click();
    const locked = await saveFile(async () => {
      assert(await page.locator('#rememberRow').isHidden(), 'no "keep a copy" choice while locked');
      assert.match(await page.locator('#passwordHelp').textContent(), /gesperrt.*nicht in der Datei/);
    });
    assert.equal(await vault(), original, 'saving leaves the locked copy untouched');
    assert.equal(locked.ai?.profiles?.openai?.apiKey, undefined);

    // Loading an encrypted file with another key: the key works in this session, the locked copy stays.
    const other = structuredClone(locked);
    other.ai.profiles.openai.apiKey = 'sk-synthetic-other';
    await clearToast();
    await page.locator('#macroFile').setInputFiles({ name: 'k.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(await Crypto.encrypt(other, FILE_PASSWORD))) });
    await page.locator('#passwordDialog').waitFor({ state: 'visible' });
    assert(await page.locator('#rememberRow').isHidden());
    assert.match(await page.locator('#passwordHelp').textContent(), /gesperrt.*bleibt unverändert/);
    await fillPassword(FILE_PASSWORD, false);
    await toast('Konfiguration geladen');
    assert.equal(await vault(), original, 'loading leaves the locked copy untouched');
    assert.equal((await Crypto.openVault(JSON.parse(await vault()), VAULT_PASSWORD)).payload.profiles.openai.apiKey, 'sk-synthetic-keep');

    // Unlocked: the file contains the key and the copy may be renewed as before.
    await page.reload();
    await page.locator('#unlockPassword').fill(VAULT_PASSWORD);
    await page.locator('#unlockSubmit').click();
    await page.locator('#unlockDialog').waitFor({ state: 'hidden' });
    const unlocked = await saveFile(async () => {
      assert(await page.locator('#rememberRow').isVisible());
      assert(!/gesperrt/.test(await page.locator('#passwordHelp').textContent()));
    });
    assert.equal(unlocked.ai.profiles.openai.apiKey, 'sk-synthetic-keep');
    assert.equal((await Crypto.openVault(JSON.parse(await vault()), FILE_PASSWORD)).payload.profiles.openai.apiKey, 'sk-synthetic-keep');

    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('Gesperrte Schlüsselkopie: Speichern und Laden einer Konfigurationsdatei lassen sie unverändert, Hinweis im Dialog, nach dem Entsperren wie bisher.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
