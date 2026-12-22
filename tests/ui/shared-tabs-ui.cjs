'use strict';
// Audit C06, rest: two open tabs do not overwrite each other's templates, favourites and preferences, and a
// template deleted in one tab never takes report text of the other with it.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const TEMPLATES = 'befundungstool-templates-v1', PREFERENCES = 'befundungstool-preferences-v1';
const url = 'https://befundungstool.test/';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const context = await browser.newContext();
    await context.route('**/*', route => (route.request().url().startsWith(url) ? route.fulfill({ contentType: 'text/html', body: html }) : route.abort()));
    const open = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(6000);
      page.on('pageerror', e => errors.push(e.message));
      page.on('dialog', d => d.accept());
      await page.goto(url);
      return page;
    };
    const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
    const names = page => page.locator('#template option[data-custom]').allTextContents();
    const seesTemplates = (page, list) => page.waitForFunction(l => JSON.stringify([...document.querySelectorAll('#template option[data-custom]')].map(o => o.textContent)) === l, JSON.stringify(list));
    async function addTemplate(page, name, ...fields) {
      await page.locator('#addTemplate').click();
      await page.locator('#templateName').fill(name);
      for (const [i, field] of fields.entries()) {
        if (i) await page.locator('#addTemplateField').click();
        await page.locator('.template-field-name').nth(i).fill(field);
      }
      await page.locator('#templateForm button.primary').click();
    }
    const customField = (page, label) => page.locator('[data-custom-field]').filter({ has: page.locator('label', { hasText: new RegExp('^' + label + '$') }) }).locator('textarea');
    const one = await open(), two = await open();

    // Templates: both survive, and the tab that did nothing keeps its undo history and selection.
    await two.locator('#findings').fill('Synthetischer Befund B.');
    await addTemplate(one, 'Vorlage A', 'Feld A1', 'Feld A2');
    await seesTemplates(two, ['Vorlage A']);
    assert.equal(await two.inputValue('#template'), 'structured');
    await addTemplate(two, 'Vorlage B', 'Feld B1');
    await seesTemplates(one, ['Vorlage A', 'Vorlage B']);
    assert.deepEqual((await stored(one, TEMPLATES)).map(t => t.name), ['Vorlage A', 'Vorlage B']);

    // A field removed in tab 1 stays in tab 2 while it holds report text there; an empty one goes.
    await two.selectOption('#template', { label: 'Vorlage A' });
    await customField(two, 'Feld A2').fill('Synthetischer Text in A2.');
    await one.selectOption('#template', { label: 'Vorlage A' });
    await one.locator('#editTemplate').click();
    await one.locator('.template-row').nth(1).getByRole('button', { name: 'Feld entfernen' }).click();
    await one.locator('#templateForm button.primary').click();
    await two.waitForFunction(() => document.querySelector('#toast').textContent.startsWith('Eine Vorlage wurde in einem anderen Tab geändert.'));
    assert.equal(await customField(two, 'Feld A2').inputValue(), 'Synthetischer Text in A2.');
    assert.equal(await customField(one, 'Feld A2').count(), 0);
    // The whole template deleted: the same; a template without report text disappears everywhere.
    await one.locator('#editTemplate').click();
    await one.locator('#deleteTemplate').click();
    await seesTemplates(one, ['Vorlage B']);
    await two.waitForTimeout(200);
    assert.equal(await customField(two, 'Feld A2').inputValue(), 'Synthetischer Text in A2.');
    assert(await customField(two, 'Feld A2').isVisible());
    await one.selectOption('#template', { label: 'Vorlage B' });
    await one.locator('#editTemplate').click();
    await one.locator('#deleteTemplate').click();
    await seesTemplates(two, ['Vorlage A']);
    // Undo still works across the change, also back to a template that is gone.
    while (await two.locator('#undo').isEnabled()) await two.locator('#undo').click();
    assert.notEqual(await two.inputValue('#template'), '');

    // Favourites from both tabs are kept.
    for (const [page, name] of [[one, 'Favorit eins'], [two, 'Favorit zwei']]) {
      await page.selectOption('#builder', 'chest');
      await page.locator('[data-preset=bibasal]').click();
      await page.locator('#chestPanel .cx-favorites summary').click();
      await page.locator('#chestFavoriteName').fill(name);
      await page.locator('#chestSaveFavorite').click();
    }
    await one.waitForFunction(() => document.querySelectorAll('#chestPanel .cx-favorite').length === 2);
    assert.deepEqual((await stored(one, 'befundungstool-chest-favorites-v1')).map(f => f.name), ['Favorit eins', 'Favorit zwei']);
    for (const [page, name] of [[one, 'Kopf eins'], [two, 'Kopf zwei']]) {
      await page.selectOption('#builder', 'head');
      await page.locator('#headPanel .cx-favorites summary').click();
      await page.locator('#headFavoriteName').fill(name);
      await page.locator('#headSaveFavorite').click();
    }
    assert.deepEqual((await stored(one, 'befundungstool-builder-favorites-v1')).head.map(f => f.name), ['Kopf eins', 'Kopf zwei']);

    // Preferences: each tab saves its own change only; the view of the other tab stays until it is reloaded.
    await ui.setSetting(one, '#theme', 'midnight');
    await ui.setSetting(two, '#sidebarWidth', 'wide');
    await ui.setSetting(one, '#featureDictation', false);
    await ui.setSetting(two, '#featureMeta', false);
    assert.equal(await two.evaluate(() => document.documentElement.dataset.palette === 'midnight'), false);
    const prefs = await stored(one, PREFERENCES);
    assert.equal(prefs.theme, 'midnight');
    assert.equal(prefs.sidebar.width, 'wide');
    assert.equal(prefs.features.dictation, false);
    assert.equal(prefs.features.meta, false);
    await two.reload();
    assert.equal(await two.inputValue('#theme'), 'midnight');
    assert.equal(await two.inputValue('#sidebarWidth'), 'wide');

    // The last chosen template was deleted elsewhere: the other preferences still load ("Nicht an KI" among them).
    await two.evaluate(k => { const p = JSON.parse(localStorage.getItem(k)); p.selectedTemplate = 'custom-gone'; p.templateAi = { structured: { excluded: ['indication'] } }; localStorage.setItem(k, JSON.stringify(p)); }, PREFERENCES);
    await two.close();
    const three = await open();
    assert.equal(await three.inputValue('#template'), 'structured');
    assert.equal(await three.inputValue('#theme'), 'midnight');
    assert(await three.locator('.ai-off-hint[data-field=indication]').isVisible());

    // The saved draft opens with its own template, not with the one last chosen in another tab.
    await ui.setSetting(three, '#persist', true);
    await three.selectOption('#template', 'freestyle');
    await three.locator('#freestyle').fill('Synthetischer Entwurf.');
    await one.selectOption('#template', 'chest');
    await three.reload();
    assert.equal(await three.inputValue('#template'), 'freestyle');
    assert.equal(await three.inputValue('#freestyle'), 'Synthetischer Entwurf.');

    assert.deepEqual(errors, []);
    console.log('Zwei Tabs: Vorlagen, Favoriten und Einstellungen überschreiben sich nicht; Befundtext bleibt bei gelöschten Vorlagen erhalten.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
