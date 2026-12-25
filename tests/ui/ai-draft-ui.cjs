'use strict';
// "Beurteilung entwerfen" against a mocked OpenAI endpoint: what is sent, evidence and marks of every line, applying only
// after a question if something is not in the findings, own edits, frozen text, outdated and unusable answers. Synthetic data.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const FINDINGS = 'Rundherd im rechten Oberlappen, 14 mm. Kein Pleuraerguss. Cholezystolithiasis.';
const GOOD = { lines: [{ from: ['F1'], text: 'Rundherd im rechten Oberlappen, 14 mm.' }, { from: ['F2'], text: 'Kein Pleuraerguss.' }] };
const WRONG = { lines: [{ from: ['F1'], text: 'Malignomsuspekter Rundherd im linken Oberlappen, 15 mm.' }, { from: ['F3'], text: '<b>Cholezystolithiasis</b> bekannt.' }] };
const MIXED = { lines: [{ from: ['F1'], text: 'Pleuraerguss im rechten Oberlappen, 14 mm.' }] };

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], sent = [];
  let answer = GOOD;
  try {
    const context = await browser.newContext();
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (url !== 'https://api.openai.com/v1/chat/completions') { errors.push('unexpected request ' + url); return route.abort(); }
      sent.push(route.request().postDataJSON());
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: typeof answer === 'string' ? answer : JSON.stringify(answer) } }] }) });
    });
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    const button = page.locator('#aiDraft'), card = page.locator('.ai-section[data-section=impression]');
    const status = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text);
    const draft = async (reply = GOOD, text = 'Entwurf fertig') => {
      answer = reply;
      await page.locator('#aiStatus').evaluate(e => { e.textContent = ''; });
      await button.click();
      await status(text);
    };
    // Clicks a button; returns the questions the page asked.
    const click = async (locator, accept) => {
      const questions = [], onDialog = d => { questions.push(d.message()); return accept ? d.accept() : d.dismiss(); };
      page.on('dialog', onDialog);
      await locator.click();
      page.off('dialog', onDialog);
      return questions;
    };
    const impression = () => page.inputValue('#impression');

    // Offered with a provider and a section for the impression only.
    assert(await button.isHidden());
    await ui.configureAi(page, { provider: 'openai', key: 'sk-synthetic-draft', model: 'synthetic-model' });
    assert.equal(await button.textContent(), 'Beurteilung entwerfen');
    for (const [template, visible] of [['combined', false], ['freestyle', false], ['structured', true]]) {
      await page.selectOption('#template', template);
      assert.equal(await button.isVisible(), visible, template);
    }

    // Nothing to write from: no request.
    await page.locator('#indication').fill('Husten. Rundherd?');
    await draft(GOOD, 'Zuerst einen Befund eingeben');
    assert.equal(sent.length, 0);

    // The findings are sent, the impression and switched-off sections are not.
    await page.locator('#findings').fill(FINDINGS);
    await page.locator('#technique').fill('Geheime Technik.');
    await page.locator('#editTemplate').click();
    await page.locator('.template-row[data-field-id=technique] .template-field-ai').setChecked(false);
    await page.locator('#templateAiInstructions').fill('Kurze Zeilen.');
    await page.locator('#templateForm button.primary').click();
    await page.locator('#impression').fill('Bisheriger Text.');
    await draft();
    assert.equal(await page.locator('#aiStatus').textContent(), 'Entwurf fertig. Vor der Übernahme mit dem Befund vergleichen. · 1 Abschnitt nicht gesendet');
    assert.equal(sent.at(-1).messages[1].content, 'Stil: Kurze Zeilen.\nFragestellung: Husten. Rundherd?\nBefund:\nF1 Rundherd im rechten Oberlappen, 14 mm.\nF2 Kein Pleuraerguss.\nF3 Cholezystolithiasis.');
    assert(!JSON.stringify(sent).includes('Geheime') && !JSON.stringify(sent).includes('Bisheriger'));

    // Every line stands with its sentences; what the draft leaves out is listed. The report is unchanged.
    assert.equal(await card.locator('.ai-label').textContent(), 'Entwurf der Beurteilung');
    assert.deepEqual(await card.locator('.ai-draft-lines li').allTextContents(), ['Rundherd im rechten Oberlappen, 14 mm.„Rundherd im rechten Oberlappen, 14 mm.“', 'Kein Pleuraerguss.„Kein Pleuraerguss.“']);
    assert.equal(await card.locator('.ai-left').textContent(), 'Im Entwurf nicht erwähnt:„Cholezystolithiasis.“');
    assert.equal(await impression(), 'Bisheriger Text.');
    await card.locator('.ai-left .ai-source').click();
    assert.deepEqual(await page.evaluate(() => { const e = document.activeElement; return [e.id, e.value.slice(e.selectionStart, e.selectionEnd)]; }), ['findings', 'Cholezystolithiasis.']);

    // Everything is in the findings: applied without a question, undoable. Replace and append for existing text.
    assert.deepEqual(await card.locator('[data-apply]').allTextContents(), ['Ersetzen', 'Anhängen', 'Verwerfen']);
    assert.deepEqual(await click(card.locator('[data-apply=append]'), false), []);
    assert.equal(await impression(), 'Bisheriger Text.\n\nRundherd im rechten Oberlappen, 14 mm.\nKein Pleuraerguss.');
    assert.equal(await card.count(), 0);
    await page.locator('#undo').click();
    assert.equal(await impression(), 'Bisheriger Text.');

    // Something that is not in the findings is marked, and applying asks once.
    await draft(WRONG);
    assert.equal(await card.locator('b').count(), 0, 'text of the model is text');
    const marks = card.locator('.ai-draft-lines :is(.ai-warning, p.hint)');
    assert.deepEqual(await marks.allTextContents(), ['Nicht durch diese Sätze belegt: 15 mm · links (Befund: rechts) · Vermutung', 'Nicht durch diese Sätze belegt: das Wort „bekannt“']);
    assert.deepEqual(await click(card.locator('[data-apply=replace]'), false), ['Der Entwurf enthält Angaben, die so nicht im Befund stehen:\n– 15 mm\n– links (Befund: rechts)\n– Vermutung\n\nTrotzdem übernehmen?']);
    assert.equal(await impression(), 'Bisheriger Text.');

    // Corrected in the draft: the marks go, what the user adds needs none. A new word alone asks nothing.
    await card.locator('[data-action=edit]').click();
    const text = card.locator('.ai-draft');
    await text.fill('Rundherd im linken Oberlappen, 14 mm.\nCholezystolithiasis bekannt.');
    assert.equal(await marks.first().textContent(), 'Nicht durch diese Sätze belegt: links (Befund: rechts)');
    await text.fill('Rundherd im rechten Oberlappen, 14 mm.\nCholezystolithiasis bekannt.\nVerlaufskontrolle in 3 Monaten.');
    assert.deepEqual(await marks.allTextContents(), ['Nicht durch diese Sätze belegt: das Wort „bekannt“']);
    assert.match(await card.locator('.ai-draft-lines li').nth(2).textContent(), /Von Ihnen geändert$/);
    assert.deepEqual(await click(card.locator('[data-apply=replace]'), false), []);
    assert.equal(await impression(), 'Rundherd im rechten Oberlappen, 14 mm.\nCholezystolithiasis bekannt.\nVerlaufskontrolle in 3 Monaten.');

    // A word that stands only in another sentence.
    await draft(MIXED);
    assert.deepEqual(await marks.allTextContents(), ['Nicht durch diese Sätze belegt: das Wort „Pleuraerguss“ (aus einem anderen Satz)']);
    await click(card.locator('[data-apply=discard]'), false);

    // The findings changed afterwards: outdated, and applying asks.
    await page.locator('#impression').fill('');
    await draft();
    assert.deepEqual(await card.locator('[data-apply]').allTextContents(), ['Übernehmen', 'Verwerfen']);
    await page.locator('#findings').fill(FINDINGS + ' Emphysem.');
    assert.match(await card.locator('.ai-section-state').textContent(), /^Veraltet/);
    assert.match((await click(card.locator('[data-apply=replace]'), false))[0], /^Dieses Ergebnis ist veraltet/);
    assert.equal(await impression(), '');

    // An unusable answer never replaces the draft.
    await draft('Beurteilung: alles gut.', 'Das Modell hat keine gültige strukturierte Antwort');
    assert.equal(await page.locator('#aiRaw').textContent(), 'Beurteilung: alles gut.');
    assert.equal(await card.count(), 1);
    assert.match(await card.locator('.ai-section-state').textContent(), /^Früheres Ergebnis|^Vorheriges Ergebnis/);

    // Frozen text in the impression cannot be replaced; appending works.
    await page.locator('#impression').fill('Fixiert.');
    await page.locator('#impression').selectText();
    await page.locator('.section:has(#impression) button', { hasText: 'Auswahl fixieren' }).click();
    await draft({ lines: [{ from: ['F1'], text: 'Rundherd im rechten Oberlappen, 14 mm.' }] });
    await card.locator('[data-apply=replace]').click();
    assert.equal(await impression(), 'Fixiert.');
    await card.locator('[data-apply=append]').click();
    assert.equal(await impression(), 'Fixiert.\n\nRundherd im rechten Oberlappen, 14 mm.');

    // English interface; a new report removes the draft.
    await ui.setSetting(page, '#language', 'en');
    await draft(WRONG, 'Draft complete');
    assert.equal(await button.textContent(), 'Draft impression');
    assert.equal(await marks.first().textContent(), 'Not covered by these sentences: 15 mm · left (findings: right) · suspicion');
    page.once('dialog', d => d.accept());
    await page.locator('#new').click();
    assert.equal(await card.count(), 0);
    assert.deepEqual(errors, []);
    console.log('Entwurf der Beurteilung UI: Anfrage ohne Beurteilung und ausgeschaltete Abschnitte, Belege, Markierungen, eine Rückfrage, eigene Änderungen, Fixierung, Englisch bestanden.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
