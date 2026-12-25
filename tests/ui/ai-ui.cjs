'use strict';
// AI panel end to end against a mocked OpenAI endpoint. All other network access is blocked and counted.
const { chromium } = require('@playwright/test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '../../dist/befundungstool.html'), 'utf8');
const KEY = 'sk-synthetic-ai-ui';
const completion = content => ({ choices: [{ finish_reason: 'stop', message: { content: JSON.stringify(content) } }] });

(async () => {
  const browser = await chromium.launch({ headless: true, executablePath: process.env.BT_CHROMIUM_PATH || undefined, args: ['--no-sandbox'] });
  const errors = [], external = [], apiCalls = [];
  let reply = () => ({ status: 200, body: completion({ issues: [], changes: [] }) });
  try {
    const context = await browser.newContext();
    await context.route('**/*', route => {
      const url = route.request().url();
      if (url.startsWith('https://befundungstool.test/')) return route.fulfill({ contentType: 'text/html', body: html });
      if (url === 'https://api.openai.com/v1/chat/completions') {
        apiCalls.push(route.request().postDataJSON());
        const { status, body, delay = 0 } = reply();
        return new Promise(r => setTimeout(r, delay)).then(() => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })).catch(() => {});
      }
      external.push(url);
      return route.abort();
    });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(e.message));
    await page.goto('https://befundungstool.test/');
    const status = () => page.locator('#aiStatus').textContent();
    const waitStatus = text => page.waitForFunction(t => document.querySelector('#aiStatus').textContent.startsWith(t), text);

    // Nothing is sent without a provider: the toolbar offers setup instead of Review/Revise.
    assert.deepEqual(external, [], 'no network requests at startup');
    assert(await page.locator('#aiReview').isHidden());
    assert.equal(await page.locator('#aiChip').textContent(), 'KI aus');
    assert(await page.locator('#aiBanner').isHidden());
    await page.locator('#aiSetup').click();
    assert(await page.locator('#settingsSheet').evaluate(d => d.open), 'setup opens the settings sheet');
    assert(await page.locator('[data-sheet-tab=ai]').evaluate(t => t.getAttribute('aria-selected') === 'true'));
    assert.equal(await page.locator('#aiDestination').textContent(), 'Keine KI ausgewählt. Es wird nichts gesendet.');

    // Configure OpenAI in the settings sheet.
    await page.selectOption('#aiProvider', 'openai');
    assert.equal(await page.inputValue('#aiEndpoint'), 'https://api.openai.com/v1/chat/completions');
    await page.locator('#aiKey').fill(KEY);
    await page.locator('#aiModel').fill('synthetic-model');
    // Default prompts follow the author's language (report language, else interface language); edits are kept.
    assert.match(await page.inputValue('#aiRevisePrompt'), /^Du bist ein Assistent zur Überarbeitung/, 'German interface: German default');
    assert.equal(await page.inputValue('#aiReviewPrompt'), '', 'Review: the built-in check in steps (ai-review-ui.cjs)');
    await page.selectOption('#aiReportLanguage', 'English');
    assert.match(await page.inputValue('#aiRevisePrompt'), /^You are a radiology report editing assistant/);
    await page.locator('#aiRevisePrompt').evaluate(e => { e.closest('details').open = true; });
    await page.locator('#aiRevisePrompt').fill('Custom revise prompt.');
    await page.selectOption('#aiReportLanguage', 'German');
    await page.locator('#aiReviewPrompt').fill('Eigene Prüfanweisung.');
    assert.equal(await page.inputValue('#aiRevisePrompt'), 'Custom revise prompt.', 'edited prompt kept');
    page.once('dialog', dialog => dialog.accept());
    await page.locator('.ai-reset').nth(1).click();
    assert.match(await page.inputValue('#aiRevisePrompt'), /^Du bist ein Assistent zur Überarbeitung/);
    assert.equal(await page.locator('#aiDestination').textContent(), 'Befundziel: https://api.openai.com');
    await page.locator('#closeSettings').click();
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: OpenAI · synthetic-model');
    assert(await page.locator('#aiReview').isVisible());
    assert(await page.locator('#aiSetup').isHidden());

    // Report with frozen text.
    await page.locator('#findings').fill('Kein Pleuraerguss rechts. Herz normal gross.');
    await page.locator('#findings').evaluate(e => e.setSelectionRange(0, 25));
    await page.locator('#findings').locator('..').locator('.freeze-action').click();
    await page.locator('#impression').fill('Unauffaellig.');

    // Review: notes rendered as text only.
    reply = () => ({ status: 200, body: completion({ issues: [{ category: 'Rechtschreibung', detail: '<img src=x onerror="window.pwned=1"> gross → groß', section: 'findings' }], changes: [] }) });
    await page.locator('#aiReview').click();
    await waitStatus('Prüfung abgeschlossen');
    assert.equal(apiCalls.length, 1);
    const sent = apiCalls[0];
    assert.equal(sent.model, 'synthetic-model');
    assert.equal(sent.store, false);
    assert.match(sent.messages[0].content, /^Eigene Prüfanweisung\..*Antwortformat: Nur prüfen\..*Hinweise auf Deutsch schreiben\.$/s);
    const payload = JSON.parse(sent.messages[1].content);
    assert.deepEqual(payload.sections.map(s => s.id), ['findings', 'impression'], 'empty sections are not sent');
    assert.deepEqual(payload.sections[0].protected, ['Kein Pleuraerguss rechts.']);
    assert.equal(payload.language, 'German');
    assert.equal(await page.locator('#aiNotes .ai-issue strong').textContent(), 'Rechtschreibung · Befund');
    assert.equal(await page.locator('#aiNotes img').count(), 0, 'model text must never become HTML');
    assert.equal(await page.evaluate(() => window.pwned), undefined);
    // The note also appears directly under the Befund section, and the side tab shows a count.
    const inlineNote = page.locator('#findings').locator('xpath=ancestor::div[contains(@class,"section")]').locator('.ai-inline-note');
    assert.equal(await inlineNote.count(), 1);
    assert.match(await inlineNote.textContent(), /^Rechtschreibung: /);
    assert.equal(await page.locator('.ai-inline img').count(), 0);
    assert.equal(await page.locator('#notesCount').textContent(), '1');
    await page.locator('#tabNotes').click();
    assert(await page.locator('#aiNotes .ai-issue').isVisible());
    await page.locator('#aiNotes .ai-issue').click();
    assert.equal(await page.evaluate(() => document.activeElement.id), 'findings', 'note jumps to its section');
    await page.locator('#tabMacros').click();

    // Revise: per-section diff; frozen text blocks replace; append works; undo restores.
    reply = () => ({ status: 200, body: completion({
      sections: [{ id: 'findings', text: 'Kein Pleuraerguss rechts. Herz normal groß.' }, { id: 'impression', text: 'Unauffällig.' }],
      issues: [], changes: ['Rechtschreibung korrigiert']
    }) });
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    assert.equal(await page.locator('.ai-section').count(), 2);
    const findingsCard = page.locator('.ai-section[data-section=findings]');
    // Suggestions sit inside their own report section.
    assert(await findingsCard.evaluate(card => card.closest('.section')?.contains(document.getElementById('findings'))));
    assert.match(await page.locator('#aiStatus').textContent(), /\(2 Vorschläge\)$/);
    assert(await findingsCard.locator('.ai-draft').isHidden(), 'draft editor hidden until "Bearbeiten"');
    await findingsCard.locator('[data-action=edit]').click();
    assert(await findingsCard.locator('.ai-draft').isVisible());
    assert.equal(await findingsCard.locator('[data-apply=replace]').textContent(), 'Übernehmen');
    assert.equal(await findingsCard.locator('del').textContent(), 'gross');
    assert.equal(await findingsCard.locator('ins').textContent(), 'groß');
    assert.equal(await findingsCard.locator('.ai-warning:visible').count(), 0, 'frozen text, headings and facts intact: no warning');
    assert.equal(await page.inputValue('#findings'), 'Kein Pleuraerguss rechts. Herz normal gross.', 'nothing applied automatically');

    await findingsCard.locator('[data-apply=replace]').click();
    await page.waitForFunction(() => document.querySelector('#toast').textContent.startsWith('Fixierte Textstellen'));
    assert.equal(await page.inputValue('#findings'), 'Kein Pleuraerguss rechts. Herz normal gross.');

    const impressionCard = page.locator('.ai-section[data-section=impression]');
    await impressionCard.locator('[data-apply=replace]').click();
    assert.equal(await page.inputValue('#impression'), 'Unauffällig.');
    assert.equal(await impressionCard.count(), 0, 'applied suggestions disappear');
    await page.waitForFunction(() => document.querySelector('#toast').textContent === 'In den Befund übernommen.');
    await page.locator('#undo').click();
    assert.equal(await page.inputValue('#impression'), 'Unauffaellig.');

    // Outdated result: the report changed, so applying asks first; declining keeps the editor unchanged.
    await page.locator('#findings').press('End');
    await page.locator('#findings').type(' Neu.');
    assert.match(await findingsCard.locator('.ai-section-state').textContent(), /^Veraltet/);
    page.once('dialog', d => d.dismiss());
    await findingsCard.locator('[data-apply=append]').click();
    assert.equal(await page.inputValue('#findings'), 'Kein Pleuraerguss rechts. Herz normal gross. Neu.');
    page.once('dialog', d => d.accept());
    await findingsCard.locator('[data-apply=append]').click();
    assert.equal(await page.inputValue('#findings'), 'Kein Pleuraerguss rechts. Herz normal gross. Neu.\n\nKein Pleuraerguss rechts. Herz normal groß.');
    assert.equal(await page.locator('.ai-section').count(), 0, 'all suggestions handled');

    // "KI-Ergebnisse schließen" removes notes and suggestions without starting a new report.
    reply = () => ({ status: 200, body: completion({ sections: [{ id: 'impression', text: 'Unauffälliger Befund.' }], issues: [{ category: 'Hinweis', detail: 'Synthetisch.', section: 'impression' }], changes: [] }) });
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    assert.equal(await page.locator('.ai-section').count(), 1);
    assert(await page.locator('#aiClear').isVisible());
    await page.locator('#aiClear').click();
    assert.equal(await page.locator('.ai-section, .ai-inline-note').count(), 0);
    assert.equal(await page.locator('#aiNotes .ai-issue').count(), 0);
    assert(await page.locator('#aiClear').isHidden());
    assert.equal(await page.inputValue('#impression'), 'Unauffaellig.', 'report text untouched');
    assert.equal(await page.inputValue('#findings'), 'Kein Pleuraerguss rechts. Herz normal gross. Neu.\n\nKein Pleuraerguss rechts. Herz normal groß.');

    // Audit A01: applying one suggestion keeps the others current; an edit in another section makes them outdated.
    const findingsBefore = await page.inputValue('#findings');
    reply = () => ({ status: 200, body: completion({ sections: [{ id: 'impression', text: 'Unauffälliger Befund.' }, { id: 'findings', text: findingsBefore + ' Ergänzt.' }], issues: [{ category: 'Hinweis', detail: 'Synthetisch.', section: 'impression' }], changes: [] }) });
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    // Audit A08: the inline diff keeps paragraph breaks.
    const diffBody = page.locator('.ai-section[data-section=findings] .diff-body');
    assert.equal(await diffBody.evaluate(e => getComputedStyle(e).whiteSpace), 'pre-wrap');
    assert.match(await diffBody.evaluate(e => e.innerText), /Neu\.\n\nKein Pleuraerguss/);
    let confirmations = 0;
    const countDialog = d => { confirmations++; d.dismiss(); };
    page.on('dialog', countDialog);
    await page.locator('.ai-section[data-section=impression] [data-apply=replace]').click();
    assert.equal(await page.inputValue('#impression'), 'Unauffälliger Befund.');
    assert.equal(confirmations, 0, 'own result applied without a warning');
    const findingsState = page.locator('.ai-section[data-section=findings] .ai-section-state');
    assert.match(await findingsState.textContent(), /^Erstellt/, 'applying a suggestion from the same result keeps the others current');
    assert.match(await page.locator('#aiNotes .ai-provenance').textContent(), /^Erstellt/);
    await page.locator('#impression').press('End');
    await page.locator('#impression').type(' Anders.');
    assert.match(await findingsState.textContent(), /^Veraltet/, 'edit in another section makes the suggestion outdated');
    assert.match(await page.locator('#aiNotes .ai-provenance').textContent(), /^Veraltet/);
    await page.locator('.ai-section[data-section=findings] [data-apply=append]').click();
    assert.equal(confirmations, 1, 'outdated suggestion asks first');
    assert.equal(await page.inputValue('#findings'), findingsBefore, 'declined: report unchanged');
    page.off('dialog', countDialog);
    await page.locator('#aiClear').click();

    // Invalid output: rejected, raw text shown as text, previous result kept and marked.
    reply = () => ({ status: 200, body: completion({ sections: [{ id: 'impression', text: 'Unauffälliger Befund.' }, { id: 'findings', text: 'Synthetischer Befund.' }], issues: [], changes: [] }) });
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    reply = () => ({ status: 200, body: completion('Sure! Here is your report <b>bold</b>') });
    await page.locator('#aiRevise').click();
    await waitStatus('Das Modell hat keine gültige strukturierte Antwort');
    assert(await page.locator('#aiRawBox').isVisible());
    assert.equal(await page.locator('#aiRaw b').count(), 0);
    assert.equal(await page.locator('.ai-section').count(), 2, 'previous result kept');

    // Provider errors: hint and status only, never upstream text.
    reply = () => ({ status: 401, body: { error: { code: 'invalid_api_key', message: 'Synthetic upstream secret' } } });
    await page.locator('#aiReview').click();
    await waitStatus('API-Schlüssel prüfen.');
    assert.equal(await status(), 'API-Schlüssel prüfen. (HTTP 401) [invalid_api_key]');

    // Cancel a slow request.
    reply = () => ({ status: 200, body: completion({ issues: [], changes: [] }), delay: 5000 });
    await page.locator('#aiReview').click();
    assert(await page.locator('#aiCancel').isEnabled());
    await page.locator('#aiCancel').click();
    await waitStatus('Abgebrochen');
    assert(await page.locator('#aiReview').isEnabled());

    // RepDict's heading guard, per section: a free-text field whose headings were merged gets a
    // warning, and applying asks first. A Review answer that rewrites is rejected.
    if (await page.locator('#aiClear').isVisible()) await page.locator('#aiClear').click();
    await page.selectOption('#template', 'freestyle');
    const freeText = 'Befund:\nHerz normal gross.\n\nBeurteilung:\nUnauffaellig.';
    await page.locator('#freestyle').fill(freeText);
    reply = () => ({ status: 200, body: completion({ sections: [{ id: 'freestyle', text: 'Befund: Herz normal groß. Unauffällig.' }], issues: [], changes: [] }) });
    await page.locator('#aiRevise').click();
    await waitStatus('Überarbeitung abgeschlossen');
    const freeCard = page.locator('.ai-section[data-section=freestyle]');
    assert.equal(await freeCard.locator('.ai-heading-warning').textContent(), 'Die KI hat Überschriften in diesem Abschnitt entfernt, umgestellt oder zusammengelegt. Vor der Übernahme prüfen.');
    assert(await freeCard.locator('.ai-heading-warning').isVisible());
    page.once('dialog', d => d.dismiss());
    await freeCard.locator('[data-apply=replace]').click();
    assert.equal(await page.inputValue('#freestyle'), freeText, 'declined: unchanged');
    let question = '';
    page.once('dialog', d => { question = d.message(); d.accept(); });
    await freeCard.locator('[data-apply=replace]').click();
    assert.match(question, /Überschriften/);
    assert.equal(await page.inputValue('#freestyle'), 'Befund: Herz normal groß. Unauffällig.');
    reply = () => ({ status: 200, body: completion({ sections: [{ id: 'freestyle', text: 'Umgeschrieben.' }], issues: [], changes: [] }) });
    await page.locator('#aiReview').click();
    await waitStatus('Das Modell hat keine gültige strukturierte Antwort');
    await page.selectOption('#template', 'structured');

    // Changing the endpoint origin clears the key.
    const ui = require('../helpers/ui.cjs');
    await ui.openSettings(page, 'ai');
    await page.locator('#aiEndpoint').fill('https://gateway.example.test/v1/chat/completions');
    assert.equal(await page.inputValue('#aiKey'), '');
    assert.match(await status(), /API-Schlüssel wegen geänderter Endpunkt-Adresse entfernt/);
    await page.locator('#aiEndpoint').fill('https://api.openai.com/v1/chat/completions');
    await page.locator('#aiKey').fill(KEY);
    await ui.closeSettings(page);

    // D5: provider/model/endpoint survive a reload; the key never touches storage (no vault was created).
    assert(!await page.evaluate(k => JSON.stringify(Object.entries(localStorage)).includes(k), KEY));
    await page.reload();
    assert(await page.locator('#unlockDialog').evaluate(d => !d.open), 'no vault, no unlock prompt');
    assert.equal(await page.inputValue('#aiProvider'), 'openai');
    assert.equal(await page.inputValue('#aiModel'), 'synthetic-model');
    assert.equal(await page.inputValue('#aiReportLanguage'), 'German');
    assert.equal(await page.inputValue('#aiKey'), '');
    assert.equal(await page.locator('#aiChip').textContent(), 'KI: OpenAI · synthetic-model · Schlüssel fehlt');

    // English interface translates the AI controls.
    await ui.setSetting(page, '#language', 'en');
    assert.equal(await page.locator('#aiRevise').textContent(), 'Revise');
    assert.equal(await page.locator('#tabNotes').textContent(), 'AI notes ');

    // New report clears AI results, inline and in the side tab.
    await ui.setSetting(page, '#language', 'de');
    await ui.configureAi(page, { key: KEY });
    await page.locator('#findings').fill('Text.');
    reply = () => ({ status: 200, body: completion({ issues: [{ category: 'A', detail: 'B' }], changes: [] }) });
    await page.locator('#aiReview').click();
    await waitStatus('Prüfung abgeschlossen');
    page.once('dialog', d => d.accept());
    await page.locator('#new').click();
    assert.equal(await page.locator('#aiNotes .ai-issue').count(), 0);
    assert.equal(await page.locator('.ai-inline-note, .ai-section').count(), 0);
    assert(await page.locator('#notesCount').isHidden());

    assert.deepEqual(external, [], 'no unexpected network requests');
    assert.deepEqual(errors, []);
    console.log('KI-Panel: kein Netzverkehr ohne Anbieter, Prüfen, Überarbeiten je Abschnitt, Diff, Fixierungsschutz, Rückgängig, Veraltet-Bestätigung, ungültige Antworten, Fehlerhinweise, Abbruch, Schlüsselschutz, Sprachwechsel, neuer Befund bestanden.');
  } finally {
    await browser.close();
  }
})().catch(e => { console.error(e); process.exit(1); });
