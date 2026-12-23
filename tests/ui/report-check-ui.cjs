'use strict';
// Notice after copying or exporting: open placeholders and conflicting sides, buttons that jump to the spot,
// follows corrections, never changes or holds back the text; can be switched off in the settings.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const page = await (await browser.newContext({ viewport: { width: 1360, height: 860 } })).newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.route('https://befundungstool.test/**', r => r.fulfill({ contentType: 'text/html', body: html }));
    await page.goto('https://befundungstool.test/');
    await page.evaluate(() => { window.copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => window.copied.push(text) } }); });
    const notice = page.locator('#checkNotice'), toast = page.locator('#toast');
    const spots = () => notice.locator('li button').allTextContents();
    const selected = () => page.evaluate(() => { const e = document.activeElement; return [e.id, e.value.slice(e.selectionStart, e.selectionEnd)]; });
    const copied = () => page.evaluate(() => window.copied.at(-1));

    // A faultless report: copied as before, no notice.
    await page.locator('#findings').fill('Rundherd im rechten Oberlappen.');
    await page.locator('#impression').fill('Rundherd im rechten Oberlappen.');
    await page.locator('#copy').click();
    assert.equal(await toast.textContent(), 'Befund kopiert');
    assert(await notice.isHidden());

    // Open points: the text is still copied at once and exactly as written.
    const filler = Array.from({ length: 60 }, (_, i) => `Synthetische Zeile ${i + 1}.`).join('\n');
    const findings = `${filler}\nEin [[Größe]] mm messender Rundherd im rechten Oberlappen.\n${filler}`;
    await page.locator('#findings').fill(findings);
    await page.locator('#impression').fill('Rundherd im linken Oberlappen <b>x</b>.');
    assert(await notice.isHidden(), 'nothing appears while writing');
    await page.locator('#copy').click();
    assert.equal(await toast.textContent(), 'Befund kopiert. Bitte Hinweise prüfen.');
    assert((await copied()).includes(findings) && (await copied()).includes('Rundherd im linken Oberlappen <b>x</b>.'));
    assert.match(await notice.textContent(), /Unverändert kopiert\. Bitte prüfen:/);
    assert.deepEqual(await spots(), ['Beurteilung: linken Oberlappen', 'Befund: rechten Oberlappen', 'Befund: [[Größe]]']);

    // Each button selects its spot and brings it into view, also in the middle of a long field.
    await notice.getByRole('button', { name: 'Befund: rechten Oberlappen' }).click();
    assert.deepEqual(await selected(), ['findings', 'rechten Oberlappen']);
    const place = await page.locator('#findings').evaluate(e => {
      const line = 24 * e.value.slice(0, e.selectionStart).split('\n').length - e.scrollTop, box = e.getBoundingClientRect();
      const bar = document.querySelector('.template-control').getBoundingClientRect();
      return { inField: line > 0 && line <= e.clientHeight + 24, inWindow: box.top + line > bar.bottom && box.top + line < innerHeight };
    });
    assert.deepEqual(place, { inField: true, inWindow: true });
    await notice.getByRole('button', { name: 'Beurteilung: linken Oberlappen' }).click();
    assert.deepEqual(await selected(), ['impression', 'linken Oberlappen']);

    // The notice follows the corrections and asks to copy again; the next copy is clean.
    await page.keyboard.type('rechten Oberlappen');
    assert.deepEqual(await spots(), ['Befund: [[Größe]]']);
    await notice.getByRole('button', { name: 'Befund: [[Größe]]' }).click();
    await page.keyboard.type('8');
    assert.match(await notice.textContent(), /Keine Hinweise mehr\. Bitte erneut kopieren\./);
    await page.locator('#copy').click();
    assert(await notice.isHidden());
    assert.equal(await toast.textContent(), 'Befund kopiert');
    assert.match(await copied(), /Ein 8 mm messender/);

    // Copying one section shows what concerns it; a faultless one leaves open notices alone.
    await page.locator('#impression').fill('Rundherd im linken Oberlappen.');
    await page.locator('#technique').fill('Synthetische Technik [[Kontrastmittel]].');
    const fieldCopy = id => page.locator('.section', { has: page.locator('#' + id) }).locator('.field-copy').click();
    await fieldCopy('impression');
    assert.equal(await toast.textContent(), 'Feld kopiert. Bitte Hinweise prüfen.');
    assert.equal(await copied(), 'Rundherd im linken Oberlappen.');
    assert.deepEqual(await spots(), ['Beurteilung: linken Oberlappen', 'Befund: rechten Oberlappen']);
    await page.locator('#comparison').fill('Keine Voraufnahmen.');
    await fieldCopy('comparison');
    assert.equal(await toast.textContent(), 'Feld kopiert');
    assert.equal((await spots()).length, 2);
    await fieldCopy('technique');
    assert.deepEqual(await spots(), ['Technik: [[Kontrastmittel]]']);

    // Closing; the .txt export shows the same notice.
    await notice.getByRole('button', { name: 'Hinweise ausblenden' }).click();
    assert(await notice.isHidden());
    const download = page.waitForEvent('download');
    await page.locator('#export').click();
    assert.match(fs.readFileSync(await (await download).path(), 'utf8'), /\[\[Kontrastmittel\]\]/);
    assert.match(await notice.textContent(), /Unverändert exportiert\. Bitte prüfen:/);
    assert.equal(await toast.textContent(), 'Entwurf mit unausgefüllten Platzhaltern exportiert');

    // English interface.
    await ui.setSetting(page, '#language', 'en');
    assert.match(await notice.textContent(), /Exported unchanged\. Please check:/);
    assert.deepEqual((await spots()).slice(0, 2), ['Impression: linken Oberlappen', 'Findings: rechten Oberlappen']);
    await ui.setSetting(page, '#language', 'de');

    // "Neuer Befund" removes the notice.
    page.once('dialog', d => d.accept());
    await page.locator('#new').click();
    assert(await notice.isHidden());

    // Switched off: no notice, remembered after a reload; the export keeps its short message.
    await page.locator('#findings').fill('Ein [[Größe]] mm messender Rundherd.');
    await page.locator('#copy').click();
    assert(await notice.isVisible());
    await ui.openSettings(page, 'general');
    assert.equal(await page.locator('.switch-row', { has: page.locator('#featureCheck') }).textContent(), 'Prüfung beim Kopieren');
    await page.locator('#featureCheck').uncheck();
    await ui.closeSettings(page);
    assert(await notice.isHidden(), 'switching off closes the notice');
    await page.locator('#copy').click();
    assert(await notice.isHidden());
    assert.equal(await toast.textContent(), 'Befund kopiert');
    page.on('dialog', d => d.accept());
    await page.reload();
    await ui.openSettings(page, 'general');
    assert(!await page.locator('#featureCheck').isChecked());

    assert.deepEqual(errors, []);
    console.log('Prüfung beim Kopieren: Hinweise, Sprung zur Stelle, Korrektur, einzelne Felder, Export und Abschalten bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
