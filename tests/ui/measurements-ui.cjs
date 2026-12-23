'use strict';
// Measurements of the current and the prior report in the "Vorbefund" tab: list, jumps, "(vormals 8 mm)", undo, frozen
// text, nothing leaves the panel by itself. All text is synthetic.
const { chromium, devices } = require('@playwright/test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const ui = require('../helpers/ui.cjs');

const url = pathToFileURL(path.join(__dirname, '../../dist/befundungstool.html')).href;
const PRIOR = 'CT vom 12.03.2025\n\nBefund:\nIm rechten Oberlappen ein 8 mm messender Rundherd. Milz 12 cm.\nLeber: Metastase in Segment 7, 2,4 x 2,1 cm.\n\nRechte Niere:\nZyste 2 cm. <img src=x onerror="window.pwned=1"> 3 mm.';
const REPORT = 'Rundherd im rechten Oberlappen, 10 mm. Milz 12 cm.\nLäsion in Segment 7 (1,8 x 1,5 cm).\nNeuer Rundherd im linken Unterlappen, 5 mm.';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], requests = [];
  const open = async (options = { viewport: { width: 1360, height: 860 } }) => {
    const page = await (await browser.newContext(options)).newPage();
    page.on('pageerror', e => errors.push(e.message));
    page.on('request', r => { if (/^https?:/.test(r.url())) requests.push(r.url()); });
    await page.goto(url);
    await page.locator('#tabPrior').click();
    await page.locator('#priorText').fill(PRIOR);
    await page.locator('#priorDone').click();
    return page;
  };
  const title = page => page.locator('.prior-sizes > summary').textContent();
  const waitTitle = (page, text) => page.waitForFunction(t => document.querySelector('.prior-sizes > summary')?.textContent === t, text, { timeout: 5000 });
  const changes = page => page.locator('.size-change').allTextContents().then(list => list.map(t => t.replace(/\u00a0/g, ' ')));
  try {
    const page = await open();
    // Before anything is measured, the sizes of the prior report are listed as not compared.
    assert.equal(await title(page), 'Maße verglichen: 0 von 5');
    assert.equal(await page.locator('.size-rest > summary').textContent(), 'Nicht verglichen: 5');
    assert(await page.locator('.size-rest li').first().isHidden());

    // The list follows the typing.
    await page.locator('#findings').fill(REPORT);
    await waitTitle(page, 'Maße verglichen: 3 von 5');
    assert.deepEqual(await changes(page), ['8 mm → 10 mm +2 mm (+25 %)', '12 cm → 12 cm ±0 cm', '2,4 x 2,1 cm → 1,8 x 1,5 cm −0,6 cm (−25 %), größter Durchmesser']);
    assert.equal(await page.locator('.prior-sizes li').nth(0).locator('.size-quote').nth(0).textContent(), 'Vorbefund: Im rechten Oberlappen ein 8 mm messender Rundherd.');
    assert.equal(await page.locator('.prior-sizes li').nth(0).locator('.size-quote b').nth(1).textContent(), '10 mm');
    // Only the third one is described differently, only changed sizes offer an addition.
    assert.deepEqual(await page.locator('.size-note').allTextContents(), ['Nicht ganz gleich beschrieben, bitte prüfen.']);
    assert.deepEqual(await page.locator('.size-add').allTextContents(), ['Ergänzen: (vormals 8 mm)', 'Ergänzen: vormals 2,4 x 2,1 cm']);
    assert.equal(await page.inputValue('#findings'), REPORT);

    // Both sentences can be shown.
    await page.locator('.size-quote', { hasText: 'Metastase' }).click();
    assert.equal(await page.locator('.prior-found').textContent(), 'Metastase in Segment 7, 2,4 x 2,1 cm.');
    assert.equal(await page.inputValue('#comparison'), '');
    await page.locator('.size-quote', { hasText: 'Läsion' }).click();
    assert.equal(await page.evaluate(() => { const e = document.activeElement; return e.id + ' ' + e.value.slice(e.selectionStart, e.selectionEnd); }), 'findings 1,8 x 1,5 cm');

    // The earlier size is added exactly behind the current one, once, and can be undone.
    await page.locator('.size-add').first().click();
    assert.equal(await page.inputValue('#findings'), REPORT.replace('10 mm.', '10 mm (vormals 8 mm).'));
    assert.equal((await page.locator('#toast').textContent()).trim(), 'Eingefügt in: Befund · (vormals 8 mm)');
    await page.locator('.size-add').click();
    assert.equal(await page.inputValue('#findings'), REPORT.replace('10 mm.', '10 mm (vormals 8 mm).').replace('1,5 cm)', '1,5 cm, vormals 2,4 x 2,1 cm)'));
    assert.equal(await page.locator('.size-add').count(), 0);
    assert.equal(await title(page), 'Maße verglichen: 3 von 5');
    await page.locator('#undo').click();
    await page.locator('#undo').click();
    assert.equal(await page.inputValue('#findings'), REPORT);

    // The text changed a moment ago: nothing is added at the old position.
    await page.waitForFunction(() => document.querySelectorAll('.size-add').length === 2);
    await page.evaluate(() => {
      const field = document.getElementById('findings');
      field.value = 'Verlaufskontrolle. ' + field.value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
      document.querySelector('.size-add').click();
    });
    assert.equal(await page.inputValue('#findings'), 'Verlaufskontrolle. ' + REPORT);
    // An earlier size in the report that does not fit the prior report is pointed out.
    await page.locator('#findings').fill('Rundherd im rechten Oberlappen, 10 mm (vormals 7 mm).');
    await waitTitle(page, 'Maße verglichen: 1 von 5');
    assert.equal(await page.locator('.size-note').textContent(), 'Im Befund steht ein anderes früheres Maß: 7 mm');
    assert.equal(await page.locator('.size-add').count(), 0);

    // Frozen text stays as it is.
    await page.locator('#findings').fill('Rundherd im rechten Oberlappen, 10 mm.');
    await page.waitForFunction(() => document.querySelectorAll('.size-add').length === 1);
    await page.locator('#findings').selectText();
    await page.locator('#findings').locator('..').locator('.freeze-action').click();
    await page.locator('.size-add').click();
    assert.equal(await page.inputValue('#findings'), 'Rundherd im rechten Oberlappen, 10 mm.');

    // Folded lists stay folded while typing; "Vergleich" holds text of the prior report and is not measured.
    const other = await open();
    await other.locator('.prior-sizes > summary').click();
    await other.locator('#comparison').fill('Rundherd im rechten Oberlappen, 8 mm.');
    await other.locator('#findings').fill(REPORT);
    await waitTitle(other, 'Maße verglichen: 3 von 5');
    assert.equal(await other.locator('.prior-sizes').getAttribute('open'), null);
    await other.locator('.prior-sizes > summary').click();
    // Without sizes in the prior report there is no list; "Neuer Befund" removes it; English labels.
    await ui.setSetting(other, '#language', 'en');
    await other.locator('#tabPrior').click();
    assert.equal(await title(other), 'Measurements compared: 3 of 5');
    assert.equal((await changes(other))[2], '2,4 x 2,1 cm → 1,8 x 1,5 cm −0.6 cm (−25 %), largest diameter');
    await other.locator('#priorEdit').click();
    await other.locator('#priorText').fill('Kein Rundherd.');
    await other.locator('#priorDone').click();
    assert(await other.locator('#priorSizes').isHidden());
    other.on('dialog', d => d.accept());
    await other.locator('#new').click();
    assert.equal(await other.locator('.prior-sizes').count(), 0);

    // Phones: no sideways scrolling, buttons work by touch.
    const phone = await open({ ...devices['Pixel 7'] });
    await phone.locator('#findings').fill(REPORT);
    await waitTitle(phone, 'Maße verglichen: 3 von 5');
    assert(await phone.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await phone.locator('.size-add').first().tap();
    assert((await phone.inputValue('#findings')).includes('10 mm (vormals 8 mm).'));

    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
    console.log('Maße im Vorbefund: Liste beim Tippen, Sprung zu beiden Sätzen, früheres Maß ergänzen mit Rückgängig, fixierter Text, Telefon, keine Netzwerkanfragen bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
