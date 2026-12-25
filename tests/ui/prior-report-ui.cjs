'use strict';
// Prior report in the side panel: paste, read, take sentences over; it is never copied, exported, printed or sent
// to an AI, follows draft saving, and "Neuer Befund" removes it. All text is synthetic.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');
const { saveConfiguration } = require('../helpers/config-file.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const MARK = 'Synthetischer Vorbefundsatz';
const PRIOR = `CT Thorax vom 12.03.2025\n\nBefund:\nRundherd im rechten Oberlappen, 8 mm. Kleiner Pleuraerguss links.\nRechte Niere:\nZyste 2 cm. ${MARK}.\n\nBeurteilung:\n<img src=x onerror="window.pwned=1"> Kontrolle in 6 Monaten.`;

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], apiCalls = [], external = [];
  const open = async (options = {}) => {
    const context = await browser.newContext({ viewport: { width: 1360, height: 860 }, ...options });
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (url === 'https://api.openai.com/v1/chat/completions') {
        apiCalls.push(route.request().postData());
        return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify({ issues: [], changes: [] }) } }] }) });
      }
      external.push(url);
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    await page.evaluate(() => { window.copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async text => window.copied.push(text) } }); });
    return page;
  };
  // Like Ctrl+V: a paste event, then the inserted text.
  const paste = (page, text) => page.locator('#priorText').evaluate((field, value) => {
    field.focus();
    const data = new DataTransfer();
    data.setData('text/plain', value);
    if (field.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true }))) document.execCommand('insertText', false, value);
  }, text);
  const answer = (page, accept) => page.once('dialog', d => (accept ? d.accept() : d.dismiss()));
  try {
    const page = await open();
    const spot = text => page.locator('.prior-sentence', { hasText: text });
    const toast = () => page.locator('#toast').textContent();
    const used = () => page.locator('.prior-used').allTextContents();

    // Third tab, reachable with the arrow keys; a pasted report is shown for reading at once.
    await page.locator('#tabMacros').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tabPrior');
    assert(await page.locator('#panelPrior').isVisible() && await page.locator('#panelMacros').isHidden());
    assert.equal(await page.locator('#tabPrior').textContent(), 'Vorbefund');
    assert(await page.locator('#priorDone').isDisabled());
    await paste(page, PRIOR);
    await page.locator('.prior-view').waitFor();
    assert.deepEqual(await page.locator('.prior-view h3').allTextContents(), ['Befund', 'Beurteilung']);
    assert.equal(await page.locator('.prior-view img').count(), 0, 'pasted text is shown as text');
    assert.match(await page.locator('.prior-view').textContent(), /<img src=x onerror="window\.pwned=1"> Kontrolle/);

    // A click takes one sentence over into "Vergleich", in the order of the clicks, and marks it.
    assert.equal(await page.inputValue('#priorTarget'), 'comparison');
    await spot('Rundherd im rechten').click();
    assert.equal(await page.inputValue('#comparison'), 'Rundherd im rechten Oberlappen, 8 mm.');
    assert.equal(await toast(), 'Eingefügt in: Vergleich');
    await spot('Zyste 2 cm').dblclick();
    assert.equal(await page.inputValue('#comparison'), 'Rundherd im rechten Oberlappen, 8 mm. Rechte Niere: Zyste 2 cm.', 'a double click inserts once, the heading with the side comes along');
    assert.equal(await toast(), 'Eingefügt in: Vergleich · Rechte Niere: Zyste 2 cm.');
    assert.deepEqual(await used(), ['Rundherd im rechten Oberlappen, 8 mm.', 'Zyste 2 cm.']);
    assert.match(await spot('Zyste 2 cm').getAttribute('title'), /^Steht schon in diesem Abschnitt/);
    // Undo works from the panel, and the mark follows.
    await page.keyboard.press('Control+z');
    assert.equal(await page.inputValue('#comparison'), 'Rundherd im rechten Oberlappen, 8 mm.');
    assert.deepEqual(await used(), ['Rundherd im rechten Oberlappen, 8 mm.']);

    // Marking text to copy it inserts nothing.
    const box = await spot('Kleiner Pleuraerguss').boundingBox();
    await page.mouse.move(box.x + 60, box.y + box.height - 6);
    await page.mouse.down();
    await page.mouse.move(box.x + 5, box.y + box.height - 6, { steps: 4 });
    await page.mouse.up();
    assert(await page.evaluate(() => String(getSelection()).length > 0));
    assert.equal(await page.inputValue('#comparison'), 'Rundherd im rechten Oberlappen, 8 mm.');
    await page.evaluate(() => getSelection().removeAllRanges());

    // Keyboard: one tab stop, arrow keys, Enter.
    assert.equal(await page.locator('.prior-sentence[tabindex="0"]').count(), 1);
    await page.locator('.prior-sentence[tabindex="0"]').focus();
    await page.keyboard.press('Home');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    assert.equal(await page.inputValue('#comparison'), 'Rundherd im rechten Oberlappen, 8 mm. Kleiner Pleuraerguss links.');
    assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Kleiner Pleuraerguss links.', 'the focus stays in the panel');

    // Another section: at its cursor if it was used last; marked text is not replaced, frozen text is protected.
    await page.selectOption('#priorTarget', 'findings');
    assert.deepEqual(await used(), []);
    await page.locator('#findings').fill('Anfang. Ende.');
    await page.locator('#findings').evaluate(e => e.setSelectionRange(0, 7));
    await spot('Kleiner Pleuraerguss').click();
    assert.equal(await page.inputValue('#findings'), 'Anfang. Kleiner Pleuraerguss links. Ende.');
    await page.locator('#findings').evaluate(e => { e.focus(); e.setSelectionRange(0, 7); });
    await page.locator('#findings').locator('..').locator('.freeze-action').click();
    await page.locator('#findings').evaluate(e => e.setSelectionRange(3, 3));
    await spot('Rundherd im rechten').click();
    assert.match(await toast(), /geschützt/);
    assert.equal(await page.inputValue('#findings'), 'Anfang. Kleiner Pleuraerguss links. Ende.');

    // Templates without "Vergleich" use what they have; coming back, the choice counts again.
    await page.selectOption('#template', 'chest');
    assert.deepEqual(await page.locator('#priorTarget option').allTextContents(), ['Befund']);
    await page.selectOption('#template', 'structured');
    assert.equal(await page.locator('#priorTarget option').count(), 5);

    // The prior report itself is not part of what is copied, exported, printed or sent.
    await page.locator('#copy').click();
    const download = page.waitForEvent('download');
    await page.locator('#export').click();
    const file = fs.readFileSync(await (await download).path(), 'utf8');
    const copied = await page.evaluate(() => window.copied.at(-1));
    for (const text of [file, copied]) assert(text.includes('Kleiner Pleuraerguss links.') && !text.includes(MARK));
    await page.emulateMedia({ media: 'print' });
    assert(await page.locator('.prior-view').isHidden());
    await page.emulateMedia({ media: null });
    await ui.configureAi(page, { provider: 'openai', key: 'synthetic-key', model: 'synthetic-model', reviewPrompt: 'Eigene Prüfanweisung.' });
    const sent = page.waitForResponse('https://api.openai.com/v1/chat/completions');
    await page.locator('#aiReview').click();
    await sent;
    assert.equal(apiCalls.length, 1);
    assert(apiCalls[0].includes('Kleiner Pleuraerguss links.') && !apiCalls[0].includes(MARK), 'only the report is sent');
    const saved = await saveConfiguration(page);
    assert(!JSON.stringify(saved.data).includes(MARK), 'no report text in the configuration file');
    assert.equal(saved.data.settings.sidebar.prior, true);

    // Stored only together with the draft.
    const stored = () => page.evaluate(mark => Object.keys(localStorage).filter(k => localStorage.getItem(k).includes(mark)), MARK);
    assert.deepEqual(await stored(), []);
    assert.equal(await page.evaluate(() => window.BefundungstoolUnsavedWork()), true);
    await ui.setSetting(page, '#persist', true);
    assert.deepEqual(await stored(), ['befundungstool-draft-v1']);
    await page.reload();
    await page.locator('#tabPrior').click();
    assert(await spot(MARK).isVisible(), 'restored with the draft');

    // "Neuer Befund": the next patient must not see it. Cancelling keeps it, undoing brings it back, redoing removes it.
    answer(page, false);
    await page.locator('#new').click();
    assert(await spot(MARK).isVisible());
    answer(page, true);
    await page.locator('#new').click();
    assert.equal(await page.inputValue('#priorText'), '');
    assert.deepEqual(await stored(), []);
    await page.locator('#undo').click();
    assert(await spot(MARK).isVisible());
    assert.match(await page.inputValue('#findings'), /Pleuraerguss/);
    await page.keyboard.press('Control+Shift+z');
    assert.equal(await page.inputValue('#priorText'), '');
    assert.equal(await page.inputValue('#findings'), 'Anfang.', 'frozen text stays');
    // Undoing single steps of the report does not touch a prior report pasted in between.
    await page.locator('#impression').fill('Test.');
    await paste(page, PRIOR);
    await page.locator('.prior-view').waitFor();
    await page.locator('#undo').click();
    assert.equal(await page.inputValue('#impression'), '');
    assert(await spot(MARK).isVisible());
    await ui.setSetting(page, '#persist', false);
    assert.deepEqual(await stored(), []);

    // Correct and remove it.
    await page.locator('#priorEdit').click();
    assert.equal(await page.inputValue('#priorText'), PRIOR);
    await page.locator('#priorText').press('End');
    await page.keyboard.type(' Nachtrag.');
    await page.locator('#priorDone').click();
    assert(await spot('Nachtrag.').isVisible());
    answer(page, false);
    await page.locator('#priorRemove').click();
    assert(await spot(MARK).isVisible());

    // Switched off, the tab disappears and the text is kept; English labels.
    await ui.setSetting(page, '#sidebarPrior', false);
    assert(await page.locator('#tabPrior').isHidden() && await page.locator('#panelMacros').isVisible());
    await ui.setSetting(page, '#sidebarPrior', true);
    await ui.setSetting(page, '#language', 'en');
    await page.locator('#tabPrior').click();
    assert.equal(await page.locator('#tabPrior').textContent(), 'Prior report');
    assert.equal(await page.locator('#priorTarget option').nth(2).textContent(), 'Comparison');
    assert(await spot(MARK).isVisible());
    answer(page, true);
    await page.locator('#priorRemove').click();
    assert.equal(await page.inputValue('#priorText'), '');

    // Only a prior report: the page must not reload by itself, and "New report" asks first.
    const second = await open();
    assert.equal(await second.evaluate(() => window.BefundungstoolCanReload()), true);
    await second.locator('#tabPrior').click();
    await second.locator('#priorText').fill('Nur ein Vorbefund');
    assert.equal(await second.evaluate(() => window.BefundungstoolCanReload()), false);
    let asked = 0;
    second.on('dialog', d => { asked++; d.accept(); });
    await second.locator('#new').click();
    assert.equal(asked, 1);
    assert.equal(await second.inputValue('#priorText'), '');
    // Undoing "Neuer Befund" also takes the prior report of the next patient away, even if the old report had none.
    await second.locator('#findings').fill('Befund A.');
    await second.locator('#new').click();
    await second.locator('#priorText').fill('Vorbefund B');
    await second.locator('#undo').click();
    assert.equal(await second.inputValue('#findings'), 'Befund A.');
    assert.equal(await second.locator('#panelPrior').evaluate(e => e.textContent.includes('Vorbefund B') || e.querySelector('#priorText')?.value.includes('Vorbefund B')), false);
    await second.locator('#findings').press('Control+Shift+z');
    assert.equal(await second.inputValue('#findings'), '');
    assert.equal(await second.locator('.prior-sentence').textContent(), 'Vorbefund B');
    // Three tabs fit into the narrow sidebar; below 900 px the tab bar is above its panel.
    await ui.setSetting(second, '#sidebarWidth', 'narrow');
    await second.evaluate(() => { const n = document.getElementById('notesCount'); n.hidden = false; n.textContent = '12'; });
    assert(await second.locator('.side-tabs').evaluate(e => e.scrollWidth <= e.clientWidth));
    await second.setViewportSize({ width: 800, height: 800 });
    const tabs = await second.locator('.side-tabs').boundingBox(), panel = await second.locator('#panelPrior').boundingBox();
    assert(tabs.y + tabs.height <= panel.y && Math.abs(tabs.x - panel.x) < 8);

    // Whoever had switched off every section before keeps a page without sidebar.
    await second.evaluate(() => {
      const key = 'befundungstool-preferences-v1', settings = JSON.parse(localStorage.getItem(key));
      settings.sidebar = { side: 'right', width: 'normal', macros: false, shortcuts: false, notes: false };
      localStorage.setItem(key, JSON.stringify(settings));
    });
    await second.reload();
    assert(await second.locator('.side').isHidden());

    assert.equal(await page.evaluate(() => window.pwned), undefined);
    assert.deepEqual(external, []);
    assert.deepEqual(errors, []);
    console.log('Vorbefund: Einfügen, Lesen, Sätze übernehmen, Tastatur, Zielabschnitt, fixierter Text, Entwurf, Neuer Befund mit Rückgängig, nie kopiert/exportiert/gesendet bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
