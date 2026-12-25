'use strict';
// Safer AI suggestions (user request 2026-12-24) against a mocked endpoint: added formatting is removed, changed facts
// are listed and applying asks once, conflicting sides appear with the AI notes. Synthetic data only.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ui = require('../helpers/ui.cjs');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const FINDINGS = '14 mm großer Rundherd im rechten Oberlappen. Kein Pleuraergus.';
const IMPRESSION = 'Rundherd im linken Oberlappen.';

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], sent = [];
  let answer = {};
  try {
    const context = await browser.newContext();
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (url !== 'https://api.openai.com/v1/chat/completions') return route.abort();
      sent.push(route.request().postData());
      return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(answer) } }] }) });
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    await ui.openSettings(page, 'ai');
    await page.selectOption('#aiProvider', 'openai');
    await page.locator('#aiKey').fill('sk-synthetic-facts');
    await page.locator('#aiModel').fill('synthetic-model');
    await ui.configureAi(page, { reviewPrompt: 'Eigene Prüfanweisung.' });
    const run = async (button, reply) => {
      answer = { issues: [], changes: [], ...reply };
      const before = sent.length;
      await page.locator(button).click();
      await page.waitForFunction(() => /abgeschlossen|keine gültige/.test(document.querySelector('#aiStatus').textContent) && !document.querySelector('#aiReview').disabled);
      assert.equal(sent.length, before + 1);
    };
    const card = id => page.locator(`.ai-section[data-section=${id}]`);
    const lines = id => card(id).locator('.ai-facts li').allTextContents();
    // Clicks a button; returns the questions the page asked.
    const click = async (locator, accept) => {
      const questions = [], onDialog = d => { questions.push(d.message()); return accept ? d.accept() : d.dismiss(); };
      page.on('dialog', onDialog);
      await locator.click();
      page.off('dialog', onDialog);
      return questions;
    };
    await page.locator('#findings').fill(FINDINGS);
    await page.locator('#impression').fill(IMPRESSION);

    // Review: the fixed side check stands with the model's notes, also if the model reports nothing.
    await run('#aiReview', { issues: [{ category: 'Tippfehler', detail: '**Pleuraergus**', section: 'findings' }] });
    const notes = page.locator('#aiNotes .ai-issue');
    assert.deepEqual(await notes.allTextContents(), [
      'Seitenangaben verschieden (Feste Regel, keine KI) · BeurteilungBeurteilung: „linken Oberlappen“ – Befund: „rechten Oberlappen“',
      'Tippfehler · BefundPleuraergus'
    ]);
    assert.equal(await page.locator('#notesCount').textContent(), '2');
    assert.match(await page.locator('.section:has(> .ai-inline):has(#impression) .ai-inline-note').textContent(), /^Seitenangaben verschieden \(Feste Regel, keine KI\): /);
    assert(!sent.at(-1).includes('Feste Regel'), 'the model is not told');

    // Contradictions of other kinds stand there, too; one about a size alone names one spot.
    await page.locator('#findings').fill('Fraktur LWK 1. Milz 12 mm.');
    await page.locator('#impression').fill('Fraktur LWK 3.');
    await run('#aiReview', {});
    assert.deepEqual(await notes.allTextContents(), [
      'Höhe oder Segment verschieden (Feste Regel, keine KI) · BeurteilungBeurteilung: „Fraktur LWK 3“ – Befund: „Fraktur LWK 1“',
      'Größe unplausibel: Einheit prüfen (Feste Regel, keine KI) · BefundBefund: „Milz 12 mm“'
    ]);
    await page.locator('#findings').fill(FINDINGS);
    await page.locator('#impression').fill(IMPRESSION);

    // Only editing: added marks and the repeated title are gone, no list, no question.
    await run('#aiRevise', { sections: [{ id: 'findings', text: '**Befund:**\n\n14 mm großer Rundherd im rechten **Oberlappen**. Kein Pleuraerguss.' }] });
    assert.equal(await card('findings').locator('.ai-draft').inputValue(), FINDINGS.replace('ergus.', 'erguss.'));
    assert(await card('findings').locator('.ai-tidied').isVisible(), 'the card says that something was removed');
    assert(await card('findings').locator('.ai-facts').isHidden());
    assert.deepEqual(await click(card('findings').locator('[data-apply=replace]'), false), []);
    assert.equal(await page.inputValue('#findings'), FINDINGS.replace('ergus.', 'erguss.'));

    // A suggestion that consists of formatting only is none.
    await run('#aiRevise', { sections: [{ id: 'impression', text: '**Beurteilung:** ' + IMPRESSION }] });
    assert.equal(await page.locator('.ai-section').count(), 0);

    // Changed facts are listed; one question names them all; declining changes nothing.
    await run('#aiRevise', { sections: [
      { id: 'findings', text: '12 mm großer Rundherd im rechten Oberlappen. Pleuraerguss.' },
      { id: 'impression', text: 'Rundherd im rechten Oberlappen (unbestätigt, da keine Biopsie vorliegt).' }
    ] });
    assert.deepEqual(await lines('findings'), ['Zahl: 14 mm → 12 mm', 'Verneinung: „Kein Pleuraerguss.“ → „Pleuraerguss.“']);
    assert.deepEqual((await lines('impression')).slice(0, 1), ['Seite: links → rechts']);
    assert.match((await lines('impression')).join('\n'), /Neu: „.*Biopsie.*“/);
    const before = await page.inputValue('#findings');
    const questions = await click(card('findings').locator('[data-apply=replace]'), false);
    assert.deepEqual(questions, ['Die KI hat Angaben im Befund geändert:\n– Zahl: 14 mm → 12 mm\n– Verneinung: „Kein Pleuraerguss.“ → „Pleuraerguss.“\n\nTrotzdem übernehmen?']);
    assert.equal(await page.inputValue('#findings'), before);
    if (process.env.SHOT) await card('findings').screenshot({ path: process.env.SHOT });

    // Corrected in the suggestion: the list gets shorter; what the user types there needs no question.
    await card('findings').locator('[data-action=edit]').click();
    await card('findings').locator('.ai-draft').fill('14 mm großer Rundherd im rechten Oberlappen. Pleuraerguss.');
    assert.deepEqual(await lines('findings'), ['Verneinung: „Kein Pleuraerguss.“ → „Pleuraerguss.“']);
    await card('findings').locator('.ai-draft').fill('16 mm großer Rundherd im rechten Oberlappen. Kein Pleuraerguss. Rippen intakt.');
    assert(await card('findings').locator('.ai-facts').isHidden());
    assert.deepEqual(await click(card('findings').locator('[data-apply=replace]'), false), []);
    assert.equal(await page.inputValue('#findings'), '16 mm großer Rundherd im rechten Oberlappen. Kein Pleuraerguss. Rippen intakt.');

    // Several reasons, still one question; accepted: applied and undoable.
    await page.locator('#technique').fill('CT nativ.');
    const all = await click(card('impression').locator('[data-apply=replace]'), true);
    assert.equal(all.length, 1);
    assert.match(all[0], /^Dieses Ergebnis ist veraltet[^]*Die KI hat Angaben im Befund geändert:[^]*Trotzdem übernehmen\?$/);
    assert.match(await page.inputValue('#impression'), /^Rundherd im rechten Oberlappen \(unbestätigt/);
    await page.locator('#undo').click();
    assert.equal(await page.inputValue('#impression'), IMPRESSION);

    // Without the copy check there are no fixed-rule notes either.
    await ui.openSettings(page, 'general');
    await page.locator('[data-feature="check"]').evaluate(e => e.click());
    await ui.closeSettings(page);
    await run('#aiReview', {});
    assert.equal(await notes.count(), 0);
    assert.deepEqual(errors, []);
    console.log('KI-Vorschläge UI: Formatierung entfernt, geänderte Angaben aufgelistet, eine Rückfrage, eigene Änderungen ohne Rückfrage, Seitenprüfung bei den Hinweisen bestanden.');
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
