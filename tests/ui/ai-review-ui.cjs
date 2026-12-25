'use strict';
// "Prüfen" in small steps against a mocked OpenAI endpoint: many questions, answers checked by fixed rules, notes that
// lead to the words, nothing repeated that the copy check already found, own instructions as a single request.
// Synthetic data only.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');
const { reviewAnswer } = require('../helpers/review-model.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const FINDINGS = 'Rundherd im rechten Oberlappen, 14 mm. Pankreas regelrecht. Kein Pleuraergus. <b>Milz</b> 11 cm.';
const IMPRESSION = 'Rundherd im linken Oberlappen. Raumforderung im Pankreaskopf. Kein Erguss.';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [];
  let asked = [], running = 0, most = 0, garble = null, hold = null;
  const answers = {
    match: { B1: ['F1'], B2: ['F2'], B3: ['F3'] },
    // The model answers "side" for the first pair, a real contradiction for the second and an invented one for the third.
    compare: input => (input.includes('linken') ? { kind: 'side', a: 'rechten Oberlappen', b: 'linken Oberlappen' }
      : input.includes('Pankreas') ? { kind: 'normal', a: 'Pankreas regelrecht', b: 'Raumforderung im Pankreaskopf' }
        : { kind: 'negation', a: 'Pleuraergus', b: 'Kein Erguss' }),
    typos: [{ wrong: 'Pleuraergus', right: 'Pleuraerguss' }, { wrong: 'regelrecht', right: 'regelrechte' }],
    spelling: input => input.split('\n').find(l => l.endsWith('Pleuraerguss'))?.[0]
  };
  try {
    const context = await browser.newContext();
    await context.route('**/*', async route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (url !== 'https://api.openai.com/v1/chat/completions') { errors.push('unexpected request ' + url); return route.abort(); }
      const { messages } = route.request().postDataJSON(), system = messages[0].content, input = messages[1].content;
      const [name, reply] = reviewAnswer({ system, input }, answers) || ['single', JSON.stringify({ issues: [{ category: 'Hinweis', detail: 'Eigene Anweisung.' }], changes: [] })];
      asked.push({ name, input, system });
      most = Math.max(most, ++running);
      await (hold ? hold(name) : new Promise(r => setTimeout(r, 30)));
      running--;
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: garble?.(name) || reply } }] }) }).catch(() => {});
    });
    context.setDefaultTimeout(10000);
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    await ui.configureAi(page, { provider: 'openai', key: 'sk-synthetic-review', model: 'synthetic-model' });
    const status = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text);
    const review = async (text = 'Prüfung abgeschlossen') => { asked = []; await page.locator('#aiReview').click(); await status(text); };
    const names = () => asked.map(q => q.name).sort();
    const notes = page.locator('#aiNotes .ai-issue'), checked = page.locator('#aiNotes .ai-checked');
    const selected = () => page.evaluate(() => { const e = document.activeElement; return [e.id, e.value?.slice(e.selectionStart, e.selectionEnd)]; });

    // Many small questions; notes only for what the rules confirm.
    await page.locator('#indication').fill('Geheime Fragestellung.');
    await page.locator('#findings').fill(FINDINGS);
    await page.locator('#impression').fill(IMPRESSION);
    await page.locator('#editTemplate').click();
    await page.locator('.template-row[data-field-id=indication] .template-field-ai').setChecked(false);
    await page.locator('#templateForm button.primary').click();
    await review();
    assert.deepEqual(names(), ['compare', 'compare', 'compare', 'match', 'spelling', 'words']);
    assert(most > 1 && most <= 4, 'a cloud service gets a few questions at once: ' + most);
    assert(!JSON.stringify(asked).includes('Geheime'), 'switched-off sections are part of no question');
    assert(!JSON.stringify(asked).includes('Feste Regel'), 'the model is not told what the rules found');
    assert.deepEqual(await notes.allTextContents(), [
      'Seitenangaben verschieden (Feste Regel, keine KI) · BeurteilungBeurteilung: „linken Oberlappen“ – Befund: „rechten Oberlappen“',
      'Unauffällig und krankhaft · BeurteilungBeurteilung: „Raumforderung im Pankreaskopf.“ – Befund: „Pankreas regelrecht.“',
      'Rechtschreibung · Befund„Pleuraergus“ → „Pleuraerguss“'
    ], 'the side is not reported twice, the invented contradiction is dropped');
    assert.equal(await checked.textContent(), 'Mit dem Befund verglichen: 3 Aussagen der Beurteilung.');
    assert.equal(await page.locator('#findings').inputValue(), FINDINGS, 'the report stays as written');
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });

    // A note leads to its words, also after they moved.
    await page.locator('#tabNotes').click();
    await notes.nth(2).click();
    assert.deepEqual(await selected(), ['findings', 'Pleuraergus']);
    await page.locator('#findings').fill('Neu. ' + FINDINGS);
    await notes.nth(2).click();
    assert.deepEqual(await selected(), ['findings', 'Pleuraergus']);
    assert.match(await page.locator('#aiNotes .ai-provenance').textContent(), /^Veraltet/);
    await page.locator('#findings').fill(FINDINGS.replace('Pleuraergus', 'Pleuraerguss'));
    await notes.nth(2).click();
    assert.equal((await selected())[0], 'findings', 'the words are gone: the section only');

    // Without the copy check the model's note about the side appears.
    await ui.openSettings(page, 'general');
    await page.locator('[data-feature="check"]').evaluate(e => e.click());
    await ui.closeSettings(page);
    await review();
    assert.equal(await notes.first().textContent(), 'Seitenangaben verschieden · BeurteilungBeurteilung: „Rundherd im linken Oberlappen.“ – Befund: „Rundherd im rechten Oberlappen, 14 mm.“');
    assert.equal(await notes.count(), 2);

    // Some unusable answers are left out and counted.
    let broken = 0;
    garble = name => name === 'compare' && !broken++ ? 'Sure!' : null;
    await review();
    assert.match(await checked.textContent(), /^Mit dem Befund verglichen: 3 Aussagen der Beurteilung\. 1 unbrauchbare Antwort des Modells wurde ausgelassen\.$/);
    // The first question unusable: nothing is accepted, the earlier notes stay, the raw text is shown as text.
    const before = await notes.allTextContents();
    garble = () => 'Sure! <b>Everything is fine.</b>';
    await review('Das Modell hat keine gültige strukturierte Antwort');
    assert.deepEqual(names(), ['match']);
    assert.deepEqual(await notes.allTextContents(), before);
    assert.equal(await page.locator('#aiRaw').textContent(), 'Sure! <b>Everything is fine.</b>');
    garble = null;

    // The running step is shown; cancelling stops all further questions.
    let release;
    hold = name => (name === 'compare' ? new Promise(resolve => { release = resolve; }) : Promise.resolve());
    asked = [];
    await page.locator('#aiReview').click();
    await page.waitForFunction(() => /^Befund und Beurteilung werden verglichen \(\d\/3\)$/.test(document.querySelector('#aiStep').textContent));
    await page.locator('#aiCancel').click();
    await status('Abgebrochen');
    release();
    hold = null;
    await page.waitForTimeout(150);
    assert(!names().includes('words'), 'nothing is asked after cancelling');
    assert.equal(await page.locator('#aiStep').textContent(), '');
    assert.deepEqual(await notes.allTextContents(), before);

    // Findings only: the spelling is checked, and the notes say so. No note at all is not "everything is right".
    await page.locator('#impression').fill('');
    await review();
    assert.deepEqual(names(), ['words']);
    assert.equal(await notes.count(), 0);
    assert.equal(await checked.textContent(), 'Nur die Rechtschreibung wurde geprüft: Für den Vergleich braucht es Befund und Beurteilung.');
    await page.locator('#impression').fill(IMPRESSION);

    // Own instructions: one request as before. Removing them returns to the steps.
    await ui.configureAi(page, { reviewPrompt: 'Eigene Prüfanweisung.' });
    await review();
    assert.deepEqual(names(), ['single']);
    assert.match(asked[0].system, /^Eigene Prüfanweisung\./);
    assert.equal(await notes.first().textContent(), 'HinweisEigene Anweisung.');
    assert.equal(await checked.count(), 0);
    await ui.openSettings(page, 'ai');
    page.once('dialog', d => d.accept());
    await page.locator('#aiAdvanced button').first().click();
    assert.equal(await page.inputValue('#aiReviewPrompt'), '');
    await ui.closeSettings(page);

    // English questions for English reports, English notes in the English interface.
    await ui.setSetting(page, '#language', 'en');
    await ui.configureAi(page, { reportLanguage: 'English' });
    await review('Review complete');
    assert.match(asked[0].system, /^You assign the sentences/);
    assert.equal(await checked.textContent(), 'Compared with the findings: 3 statements of the impression.');
    assert.deepEqual(errors, []);
    console.log('Prüfen UI: kleine Fragen, Prüfung durch feste Regeln, Sprung zur Stelle, unbrauchbare Antworten, Abbruch, eigene Anweisungen, Englisch bestanden.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
