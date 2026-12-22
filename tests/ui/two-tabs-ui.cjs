'use strict';
// Audit C05: one unreadable macro no longer hides the library; the complete original is kept, and unreadable
// macros do not block the saved draft. Audit C06: two open tabs do not overwrite each other's macros, draft or
// "Nicht an KI" switches.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const MACROS = 'befundungstool-macros-v1', DRAFT = 'befundungstool-draft-v1';
const url = 'https://befundungstool.test/';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], external = [];
  async function newContext() {
    const context = await browser.newContext();
    await context.route('**/*', route => {
      if (route.request().url().startsWith(url)) return route.fulfill({ contentType: 'text/html', body: html });
      external.push(route.request().url());
      return route.abort();
    });
    const open = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('dialog', d => d.accept());
      await page.goto(url);
      return page;
    };
    return { context, open };
  }
  const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
  const codes = async page => (await stored(page, MACROS)).map(m => m.code);
  const shown = page => page.locator('#macros .macro').count();
  const toast = (page, text) => page.waitForFunction(t => document.querySelector('#toast').textContent.startsWith(t), text);
  async function saveMacro(page, code) {
    if (!await page.locator('#macroDialog').evaluate(d => d.open)) await page.locator('#add').click();
    await page.locator('#macroTitle').fill('Synthetisch ' + code);
    await page.locator('#macroCode').fill(code);
    await page.locator('#macroText').fill('Text ' + code);
    await page.locator('#macroForm button.primary').click();
  }
  const notice = page => page.locator('#draftNotice');
  try {
    // C05: 40 macros, one with a title that is too long.
    {
      const { context, open } = await newContext();
      const page = await open();
      const library = Array.from({ length: 40 }, (_, i) => ({ title: 'Baustein ' + i, code: '.b' + i, text: 'Synthetischer Text ' + i, trigger: 'tab' }));
      library[7].title = 'x'.repeat(81);
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [MACROS, JSON.stringify(library)]);
      await page.reload();
      await toast(page, 'Einige gespeicherte Textbausteine konnten nicht gelesen werden.');
      assert.equal(await shown(page), 39);
      await saveMacro(page, 'neu');
      assert.equal((await stored(page, MACROS)).length, 40, '39 readable macros and the new one');
      assert.deepEqual(await stored(page, MACROS + '-unreadable'), library, 'the complete original is kept');
      await page.reload();
      assert.equal(await shown(page), 40);

      // A second, different unreadable library does not replace the first copy; the draft is still loaded.
      await ui.setSetting(page, '#persist', true);
      await page.locator('#findings').fill('Synthetischer Entwurf.');
      await page.evaluate(k => localStorage.setItem(k, '{broken'), MACROS);
      await page.reload();
      await toast(page, 'Einige gespeicherte Textbausteine');
      assert.equal(await page.locator('#findings').inputValue(), 'Synthetischer Entwurf.');
      assert.equal((await stored(page, DRAFT)).findings, 'Synthetischer Entwurf.');
      assert.deepEqual(await stored(page, MACROS + '-unreadable'), library);
      assert.equal(await page.evaluate(k => localStorage.getItem(k + '-unreadable-2'), MACROS), '{broken');
      await context.close();
    }

    // C05: without room for the copy, the unreadable library is not overwritten.
    {
      const { context, open } = await newContext();
      await context.addInitScript(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) { if (key.includes('-unreadable')) throw new DOMException('full', 'QuotaExceededError'); return setItem.call(this, key, value); };
      });
      const page = await open();
      await page.evaluate(k => localStorage.setItem(k, '{broken'), MACROS);
      await page.reload();
      await saveMacro(page, 'neu');
      await toast(page, 'Textbausteine nur für diese Sitzung gespeichert');
      assert.equal(await page.evaluate(k => localStorage.getItem(k), MACROS), '{broken');
      await context.close();
    }

    // C06, macros: each tab adopts what the other one saved, also while a macro is being edited.
    const { context, open } = await newContext();
    const one = await open(), two = await open();
    const initial = await shown(one);
    await saveMacro(one, 'tabeins');
    await two.waitForFunction(n => document.querySelectorAll('#macros .macro').length === n, initial + 1);
    await saveMacro(two, 'tabzwei');
    assert.deepEqual((await codes(one)).filter(c => c.startsWith('tab')), ['tabeins', 'tabzwei']);
    await one.waitForFunction(n => document.querySelectorAll('#macros .macro').length === n, initial + 2);
    // Tab 2 edits "tabzwei" while tab 1 deletes "tabeins": the right macro changes, nothing else.
    await two.locator('#macros button[aria-label$="Synthetisch tabzwei"]').click();
    await one.locator('#macros button[aria-label$="Synthetisch tabeins"]').click();
    await one.locator('#deleteMacro').click();
    await two.waitForFunction(n => document.querySelectorAll('#macros .macro').length === n, initial + 1);
    await saveMacro(two, 'tabdrei');
    assert.deepEqual((await codes(one)).filter(c => c.startsWith('tab')), ['tabdrei']);
    assert.equal((await codes(one)).length, initial + 1);

    // C06, "Nicht an KI": a change of another preference in tab 2 does not switch the section back on.
    await one.locator('#editTemplate').click();
    await one.locator('.template-row[data-field-id=indication] .template-field-ai').setChecked(false);
    await one.locator('#templateForm button.primary').click();
    await two.locator('.ai-off-hint[data-field=indication]').waitFor({ state: 'visible' });
    await ui.setSetting(two, '#theme', 'dark');
    assert.deepEqual((await stored(one, 'befundungstool-preferences-v1')).templateAi, { structured: { excluded: ['indication'] } });

    // C06, draft: tab 1 saves; tab 2 follows the setting but says that it does not save.
    await ui.setSetting(one, '#persist', true);
    await one.locator('#findings').fill('Synthetischer Befund A.');
    await notice(two).waitFor({ state: 'visible' });
    assert(await notice(one).isHidden());
    assert.match(await notice(two).textContent(), /wird nicht gespeichert/);
    assert(await two.locator('#persist').isChecked());
    await two.locator('#findings').fill('Synthetischer Befund B.');
    assert.match(await two.locator('#status').textContent(), /^Nicht gespeichert/);
    await two.locator('#impression').focus();
    await two.locator('.footer').scrollIntoViewIfNeeded();
    assert(await notice(two).evaluate(e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the notice stays in view while scrolling');
    assert.equal((await stored(one, DRAFT)).findings, 'Synthetischer Befund A.');
    await one.reload();
    assert.equal(await one.locator('#findings').inputValue(), 'Synthetischer Befund A.', 'reloading keeps the own report');
    assert(await notice(one).isHidden());

    // Taking over is explicit; the other tab keeps its text and says that it no longer saves.
    await two.locator('#draftClaim').click();
    assert(await notice(two).isHidden());
    assert.equal((await stored(two, DRAFT)).findings, 'Synthetischer Befund B.');
    await notice(one).waitFor({ state: 'visible' });
    await one.locator('#findings').fill('Synthetischer Befund A, ergänzt.');
    assert.equal((await stored(two, DRAFT)).findings, 'Synthetischer Befund B.');

    // A new tab next to an open one is a guest as well; after all other tabs are closed it saves again.
    const three = await open();
    await notice(three).waitFor({ state: 'visible' });
    await two.close({ runBeforeUnload: true });
    await one.close({ runBeforeUnload: true });
    await three.waitForFunction(() => localStorage.getItem('befundungstool-draft-owner') === null);
    assert.equal((await stored(three, DRAFT)).findings, 'Synthetischer Befund B.', 'closing the owner does not hand over silently');
    await three.reload();
    assert(await notice(three).isHidden());
    await three.locator('#findings').fill('Synthetischer Befund B, ergänzt.');
    assert.equal((await stored(three, DRAFT)).findings, 'Synthetischer Befund B, ergänzt.');

    // Switching draft saving off applies to every tab and removes the draft.
    const four = await open();
    await notice(four).waitFor({ state: 'visible' });
    await ui.setSetting(four, '#persist', false);
    await toast(three, 'Entwurfsspeicherung wurde in einem anderen Tab ausgeschaltet');
    assert(!await three.locator('#persist').isChecked());
    assert(await notice(four).isHidden());
    await three.locator('#findings').fill('Synthetischer Befund, nur Sitzung.');
    assert.equal(await stored(three, DRAFT), null);
    assert.equal(await three.evaluate(() => Object.keys(localStorage).filter(k => /draft-(owner|ask|answer)/.test(k)).length), 0);
    await context.close();

    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('Textbausteine: lesbare bleiben, Original wird aufbewahrt, Entwurf unabhängig. Zwei Tabs: Textbausteine, „Nicht an KI“ und Entwurf überschreiben sich nicht.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
