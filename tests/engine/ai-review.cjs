'use strict';
// "Prüfen" in small steps (src/ai/review.js): the fixed rules that check every answer, the questions with their enforced
// formats, and the course of a check with a stand-in for the model. New words or rules need a pair that is confirmed and
// one that is not. Synthetic data only.
const assert = require('node:assert/strict');
const Review = require('../../src/ai/review.js');
const { reviewAnswer } = require('../helpers/review-model.cjs');
const { confirm, looksLikeTypo, QUESTIONS, TEXT } = Review;

// ---- Contradictions the rules confirm: [claim, quote a, quote b, sentence A, sentence B, confirmed kind]
const PAIRS = [
  // Sides
  ['side', 'rechten Oberlappen', 'links', 'Rundherd im rechten Oberlappen.', 'Rundherd links.', 'side'],
  ['side', 'Rundherd', 'Rundherd', 'Rundherd im rechten Oberlappen.', 'Rundherd rechts.', ''],
  ['side', 'beidseits', 'links', 'Erguss beidseits.', 'Erguss links.', ''],
  ['side', 'right knee', 'Left', 'Meniscal tear in the right knee.', 'Left meniscal tear.', 'side'],
  ['side', 'Innenmeniskus', 'Außenmeniskus', 'Riss im Innenmeniskus.', 'Riss im Außenmeniskus.', 'position'],
  ['side', 'Rundherd', 'Herd', 'Rundherd im Oberlappen.', 'Herd im Oberlappen.', ''],
  // Measurements: sizes in one unit, rounding allowed, one number of several is enough
  ['number', '23 mm', '32 mm', 'Zyste 23 mm.', 'Zyste 32 mm.', 'number'],
  ['number', '23 mm', '2,3 cm', 'Zyste 23 mm.', 'Zyste 2,3 cm.', ''],
  ['number', '41 mm', '4 cm', 'Aneurysma 41 mm.', 'Aneurysma 4 cm.', ''],
  ['number', '18 x 12 mm', '18 mm', 'Herd 18 x 12 mm.', 'Herd 18 mm.', ''],
  ['number', 'Milz', 'groß', 'Milz 14 cm.', 'Milz groß.', ''],
  ['number', 'Herd', 'Herd', 'Herd 8 mm.', 'Herd 18 mm.', 'number'],
  ['number', '9 mm, vormals 15 mm', '38 mm', 'Metastase in Segment IVa 9 mm, vormals 15 mm.', 'Metastasen (Segment VII 38 mm, Segment IVa 9 mm).', ''],
  ['number', '22 mm, vormals 31 mm', '38 mm', 'Metastase in Segment VII 22 mm, vormals 31 mm.', 'Metastasen (Segment VII 38 mm, Segment IVa 9 mm).', 'number'],
  ['number', '18 x 12 mm', '18 x 21 mm', 'Herd 18 x 12 mm.', 'Herd 18 x 21 mm.', 'number'],
  ['number', '71 mm', 'LWK 3', 'Größenzunahme des Aneurysmasacks auf 71 mm.', 'Kontrastmitteldepot Höhe LWK 3.', ''],
  ['number', 'LWK 1', 'LWK 3', 'Fraktur LWK 1.', 'Fraktur LWK 3.', 'number'],
  ['number', '40 %', '60 %', 'Stenose von 40 %.', 'Stenose von 60 %.', 'number'],
  ['side', 'Erguss von 2 cm', 'Erguss rechts', 'Links neu aufgetretener Erguss von 2 cm.', 'Rückläufiger Erguss rechts, neuer kleiner Erguss links.', ''],
  ['normal', 'signalgerecht', 'Keine Myelopathie', 'Myelon signalgerecht.', 'Keine Myelopathie.', ''],
  ['negation', 'No free fluid', 'Free fluid', 'No free fluid.', 'Free fluid.', 'negation'],
  // Present and excluded: one excludes, the other excludes nothing, both speak of the same thing
  ['negation', 'Pleuraerguss links', 'Kein Pleuraerguss', 'Pleuraerguss links.', 'Kein Pleuraerguss.', 'negation'],
  ['negation', 'Kein Erguss', 'Kein Infiltrat', 'Kein Pleuraerguss.', 'Kein Infiltrat.', ''],
  ['negation', 'Pfortader offen', 'portaler Hypertension', 'Pfortader offen.', 'Zirrhose mit Hypertension.', ''],
  ['negation', 'Fraktur', 'ohne Dislokation', 'Fraktur ohne Dislokation.', 'Fraktur.', ''],
  ['normal', 'Pankreas regelrecht', 'Raumforderung im Pankreaskopf', 'Pankreas regelrecht.', 'Raumforderung im Pankreaskopf.', 'normal'],
  ['normal', 'Höhenminderung ohne Ödem', 'Alte Sinterungsfrakturen', 'BWK 7 mit Höhenminderung der Wirbelkörper ohne Ödem.', 'Alte Sinterungsfraktur, Wirbelkörper BWK 7.', ''],
  ['negation', 'Lunge ohne Infiltrat', 'Infiltrat im Unterlappen', 'Lunge ohne Infiltrat.', 'Infiltrat im Unterlappen.', 'negation'],
  ['normal', 'Pancreas unremarkable', 'Mass', 'Pancreas unremarkable.', 'Mass in the pancreatic head.', 'normal'],
  // Course, also from two measurements
  ['course', '7 mm, zuvor 11 mm', 'Größenzunahme', 'Rundherd 7 mm, zuvor 11 mm.', 'Größenzunahme des Rundherds.', 'course'],
  ['course', '11 mm', 'Größenzunahme', 'Rundherd 11 mm, zuvor 7 mm.', 'Größenzunahme des Rundherds.', ''],
  ['course', 'mit zunehmendem Perifokalödem', 'leicht rückläufige', 'Blutung 38 mm, zuvor 41 mm, mit zunehmendem Perifokalödem.', 'Leicht rückläufige Blutung.', ''],
  ['course', 'zuvor 41 mm', 'Zunehmendes Ödem', 'Blutung 38 mm, zuvor 41 mm, mit zunehmendem Perifokalödem.', 'Zunehmendes Ödem.', ''],
  ['course', 'VU', 'progredient', 'Rundherd 7 mm, VU vor 6 Monaten 7 mm.', 'Rundherd progredient.', 'course'],
  ['course', 'Rundherd', 'stabil', 'Rundherd 7 mm.', 'Rundherd stabil.', ''],
  ['course', 'schmaler als am Vortag', 'zunehmende Ventrikelweite', 'Seitenventrikel schmaler als am Vortag.', 'Zunehmende Ventrikelweite.', 'course'],
  ['course', 'Kleiner Pleuraerguss', 'Zunehmend', 'Kleiner Pleuraerguss.', 'Zunehmender Pleuraerguss.', ''],
  // Degree: opposite words about the same thing, whatever the model calls it
  ['course', 'Geringe freie Flüssigkeit', 'Ausgeprägte freie Flüssigkeit', 'Geringe freie Flüssigkeit im Douglas.', 'Ausgeprägte freie Flüssigkeit.', 'degree'],
  ['number', 'Kleiner Erguss', 'große Raumforderung', 'Kleiner Erguss.', 'Eine große Raumforderung.', ''],
  // Places: only if the model says so and the words differ
  ['position', 'Mittellappen', 'Unterlappen', 'Konsolidierung im Mittellappen.', 'Pneumonie im Unterlappen.', 'position'],
  ['position', 'Segment VI', 'Segment V', 'Herd in Segment VI.', 'Herd in Segment V.', 'position'],
  ['number', 'distalen Drittel über 7 cm', 'proximalen AFS (7 cm)', 'AFS im distalen Drittel über 7 cm verschlossen.', 'Verschluss der proximalen AFS (7 cm).', 'position'],
  ['number', 'distalen Drittel', 'proximal', 'AFS im distalen Drittel verschlossen.', 'AFS proximal offen, distal verschlossen.', ''],
  ['side', 'nach rechts', 'links', 'Mittellinienverlagerung nach rechts um 4 mm.', 'Subduralhämatom links, Mittellinienverlagerung 4 mm.', ''],
  ['position', 'A. subclavia dextra', 'A. lusoria', 'Aberrierende A. subclavia dextra.', 'A. lusoria.', ''],
  ['position', 'Colon ascendens', 'Colon descendens', 'Blutung im Colon ascendens.', 'Blutung im Colon descendens.', 'position'],
  ['position', 'Oberlappen', 'Oberlappenpneumonie', 'Infiltrat im Oberlappen.', 'Oberlappenpneumonie.', ''],
  ['position', 'LWK 3', 'BWK 5', 'LWK 3 mit Einbruch der Grundplatte.', 'Pathologische Frakturen BWK 5 und LWK 3.', ''],
  ['position', 'rechts', 'links', 'Pleuraerguss rechts.', 'Rückläufiger Erguss rechts, neuer Erguss links.', ''],
  ['position', 'Knorpel femorotibial medial', 'Mediale Chondropathie', 'Knorpel femorotibial medial verschmälert.', 'Mediale Chondropathie.', ''],
  ['position', 'Lig. fibulocalcaneare', 'LFTA', 'Lig. fibulocalcaneare teilrupturiert.', 'Ruptur des LFTA und Teilruptur des LFC.', ''],
  ['position', 'Oberlappen', 'rechten Oberlappen', 'Herd im Oberlappen.', 'Herd im rechten Oberlappen.', ''],
  // The model sees a difference and names the wrong kind: the rules decide.
  ['normal', 'rechts', 'links', 'Kniegelenkserguss rechts.', 'Kniegelenkserguss links.', 'side'],
  ['negation', '8 mm', '14 mm', 'Knoten 8 mm.', 'Knoten 14 mm.', 'number'],
  // Invented quotes prove nothing: the sentences count.
  ['negation', 'Kein Aszites', 'Aszites', 'Leber normal groß.', 'Leber normal groß.', ''],
  ['side', 'links', 'rechts', 'Erguss rechts.', 'Erguss rechts.', ''],
  ['', 'rechts', 'links', 'Erguss rechts.', 'Erguss links.', '']
];
for (const [claim, a, b, A, B, kind] of PAIRS) assert.equal(confirm(claim, a, b, A, B), kind, `${claim}: ${A} | ${B}`);

// ---- Typos: letters inside a word, nothing else
const TYPOS = ['Unterlapen Unterlappen', 'Pleuraergus Pleuraerguss', 'Mediastium Mediastinum', 'retrokradial retrokardial', 'Verschatung Verschattung', 'Abszes Abszess', 'Knochen-Oedemm Knochenödem', 'ligamnet ligament'];
const STYLE = ['Arrosion Erosion', 'kalkanearen Kalkanealen', 'terminalis terminales', 'rechten rechts', 'Befundes Befunds', 'grosser großer', 'Kontrastmittel-Aufnahme Kontrastmittelaufnahme', 'Rundherd Knoten', 'Hypodens hypodens', 'Coxarthrose Hüftgelenksarthrose', 'Coxarthrose Koxarthrose', 'Acetabulum Azetabulum', 'Haematom Hämatom', 'Frakturen Fraktur', 'degenerativ degenerative'];
for (const pair of TYPOS) assert(looksLikeTypo(...pair.split(' ')), pair);
for (const pair of STYLE) assert(!looksLikeTypo(...pair.split(' ')), pair);
assert(!looksLikeTypo('Unterlapen', 'Unterlappen (rechts)'), 'no explanations');

// ---- The report as numbered sentences; words worth asking about
const sections = [
  { id: 'indication', label: 'Klinische Angaben', text: 'Rundherdabklärung.' },
  { id: 'findings', label: 'Befund', text: 'Rundherd im rechten Oberlappen, 14 mm.\nKein Pleuraergus. HRCT-Technik.\nRechtes Knie:\nErguss.' },
  { id: 'impression', label: 'Beurteilung', text: 'Rundherd im linken Oberlappen. Kein Erguss.' }
];
const list = Review.sentences(sections);
assert.deepEqual(list.map(s => s.id + ' ' + s.said), [
  'F1 Rundherd im rechten Oberlappen, 14 mm.', 'F2 Kein Pleuraergus.', 'F3 HRCT-Technik.', 'F4 Rechtes Knie: Erguss.',
  'B1 Rundherd im linken Oberlappen.', 'B2 Kein Erguss.'
]);
for (const s of list) assert.equal(sections.find(x => x.id === s.sectionId).text.slice(s.start, s.start + s.text.length), s.text, 'place of the sentence');
assert.deepEqual(Review.words(sections), ['Rundherdabklärung', 'rechten', 'Pleuraergus', 'Rechtes', 'linken'], 'longer words that occur once, no abbreviations');

// A statement the model assigned to no sentence is compared with the closest one.
const near = (statement, ...findings) => Review.nearest({ said: statement }, findings.map(said => ({ said })))?.said;
assert.equal(near('Komplette Nekrose Segment III.', 'TACE-Areal Segment VIII ohne vitale Anteile.', 'Neuer Herd Segment III.'), 'Neuer Herd Segment III.');
assert.equal(near('Kein Pleuraerguss.', 'Kein Infiltrat.', 'Schmaler Erguss rechts, Pleuraverdickung.'), 'Schmaler Erguss rechts, Pleuraverdickung.');
assert.equal(near('Adenom der rechten Nebenniere, 4,9 cm.', 'Zyste der rechten Niere.', 'Nebenniere rechts: 29 mm Raumforderung.'), 'Nebenniere rechts: 29 mm Raumforderung.');
assert.equal(near('Keine Lungenembolie.', 'Aszites rechts.', 'Kein Harnstau.'), undefined);

// ---- The questions: enforced formats accept what is read, and nothing else is read
for (const [language, t] of Object.entries(TEXT)) {
  assert(!/undefined/.test(JSON.stringify(t)), language);
  const [a, , , , b, c] = list;
  const match = QUESTIONS.match(t, list.slice(0, 4), [b, c]);
  assert(match.input.includes('F4 Rechtes Knie: Erguss.') && match.input.endsWith('B2 Kein Erguss.'));
  assert.deepEqual(match.schema.required, ['B1', 'B2']);
  assert.deepEqual(match.read('```json\n{"B1":["F1","F9","F1"],"B2":[]}\n```').map(p => [p.a.id, p.b.id]), [['F1', 'B1']], 'known sentences once each');
  assert.equal(match.read('I am sorry.'), null);
  assert.equal(match.read('{"answer":1}'), null);
  const compare = QUESTIONS.compare(t, a, b);
  assert.equal(compare.input, 'A: ' + a.text + '\nB: ' + b.text);
  const say = (kind, x, y) => JSON.stringify({ [t.relation]: t.kinds[kind], a: x, b: y });
  assert.deepEqual(compare.read(say('side', 'rechten Oberlappen', 'linken Oberlappen')), { kind: 'side' });
  assert.deepEqual(compare.read(say('number', '14 mm', '')), { kind: 'side' }, 'wrong kind, confirmed by the rules');
  for (const kind of ['fits', 'other']) assert.deepEqual(compare.read(say(kind)), { kind: '' });
  assert.equal(compare.read(`{"${t.relation}":"sonstiges"}`), null);
  const words = QUESTIONS.words(t, ['Pleuraergus', 'rechten']);
  const typo = (wrong, right) => ({ wrong, right });
  assert.deepEqual(words.read(JSON.stringify({ typos: [typo('Pleuraergus', ' Pleuraerguss '), typo('Pleuraergus', 'Pleuraergüsse'), typo('rechten', 'rechts'), typo('Lunge', 'Lungen'), null] })), [typo('Pleuraergus', 'Pleuraerguss')]);
  assert.equal(words.read('{"typos":"none"}'), null);
  assert.deepEqual(words.schema.properties.typos.items.properties.wrong.enum, ['Pleuraergus', 'rechten'], 'only words of the report');
  // The right spelling stands first for some words and second for others.
  const pick = (q, word) => q.input.split('\n').find(l => l.endsWith(' ' + word))[0];
  assert.deepEqual(new Set(TYPOS.map(p => p.split(' ')).map(([wrong, right]) => pick(QUESTIONS.spelling(t, typo(wrong, right)), right))), new Set(['A', 'B']));
  const first = QUESTIONS.spelling(t, typo('Pleuraergus', 'Pleuraerguss'));
  assert.deepEqual(first.read(`{"right":"${pick(first, 'Pleuraerguss')}"}`), { confirmed: true });
  assert.deepEqual(first.read(`{"right":"${pick(first, 'Pleuraergus')}"}`), { confirmed: false });
  for (const q of [match, compare, words, first]) {
    assert(q.maxTokens > 0 && q.system.length > 100);
    const rules = q.grammar.split('\n').map(line => line.split(' ::= ')[0]);
    assert.equal(rules[0], 'root');
    assert.equal(new Set(rules).size, rules.length);
    assert(q.grammar.split('\n').every(line => line.includes(' ::= ')));
  }
}
assert.deepEqual(Review.instructions('de'), ['match', 'compare', 'words', 'spelling'].map(q => TEXT.de[q]), 'read ahead in the order of use');

(async () => {
  const answers = {
    match: { B1: ['F1'], B2: ['F4', 'F2'] },
    compare: input => (input.includes('linken') ? { kind: 'side', a: 'rechten Oberlappen', b: 'linken Oberlappen' } : input.includes('Knie') ? { kind: 'negation', a: 'Erguss', b: 'Kein Erguss' } : {}),
    typos: [{ wrong: 'Pleuraergus', right: 'Pleuraerguss' }, { wrong: 'rechten', right: 'rechtem' }],
    spelling: input => input.split('\n').find(l => l.endsWith('Pleuraerguss'))?.[0]
  };
  const check = async (report, options = {}) => {
    const asked = [], steps = [];
    const result = await Review.run(report, {
      onStep: s => steps.push(`${s.step} ${s.index}/${s.count}`),
      ask: async question => { const [name, text] = reviewAnswer(question, answers); asked.push(name); return text; }, ...options
    });
    return { ...result, asked, steps };
  };
  const text = place => sections.find(s => s.id === place.sectionId).text.slice(place.start, place.end);

  // The whole course: sentences, pairs, words, spelling
  const result = await check(sections);
  assert.deepEqual(result.asked, ['match', 'compare', 'compare', 'compare', 'words', 'spelling']);
  assert.deepEqual(result.steps, ['match 1/1', 'compare 1/3', 'compare 2/3', 'compare 3/3', 'words 1/1', 'spelling 1/1']);
  assert.deepEqual(result.conflicts.map(c => [c.kind, text(c.first), text(c.second)]), [
    ['side', 'Rundherd im linken Oberlappen.', 'Rundherd im rechten Oberlappen, 14 mm.'], ['negation', 'Kein Erguss.', 'Erguss.']
  ]);
  assert.deepEqual(result.typos.map(x => [text(x.first), x.right]), [['Pleuraergus', 'Pleuraerguss']]);
  assert.deepEqual([result.statements, result.compared, result.unusable], [2, 3, 0]);
  assert.deepEqual((await check(sections, { parallel: 4 })).conflicts, result.conflicts, 'the same with several questions at once');
  assert.deepEqual((await check(sections, { language: 'en' })).conflicts, result.conflicts, 'the same with English questions');

  // The second question about the spelling can take a typo back.
  answers.spelling = input => input.split('\n').find(l => l.endsWith('Pleuraergus'))?.[0];
  assert.deepEqual((await check(sections)).typos, []);

  // Without an impression only the spelling is checked; without words nothing is asked.
  assert.deepEqual((await check(sections.slice(0, 2))).asked, ['words', 'spelling']);
  assert.equal((await check(sections.slice(0, 2))).statements, 0);
  assert.equal((await check(sections.slice(1).reverse())).statements, 2, 'order of the sections does not matter');
  assert.deepEqual((await check([{ id: 'findings', label: 'Befund', text: '14 mm.' }])).asked, []);

  // Unusable answers: one is counted, the first one or all of them reject the result with the model's text.
  const garble = names => ({ ask: async question => { const [name, reply] = reviewAnswer(question, answers); return names.includes(name) ? 'Sure! ' + name : reply; } });
  assert.equal((await check(sections, garble(['compare']))).unusable, 3);
  await assert.rejects(check(sections, garble(['match'])), error => /valid structured output/.test(error.message) && error.answer === 'Sure! match');
  await assert.rejects(check(sections.slice(0, 2), garble(['words'])), error => error.answer === 'Sure! words');

  // An error or a cancelled request ends the check: nothing more is asked.
  for (const parallel of [1, 2]) {
    let count = 0;
    await assert.rejects(check(sections, { parallel, ask: async question => { if (++count === 2) throw new Error('stop'); return reviewAnswer(question, answers)[1]; } }), /stop/);
    assert(count <= 1 + parallel, 'nothing new after an error');
  }
  console.log('Prüfen in Schritten: Regeln für Widersprüche und Tippfehler, Fragen und Antwortformate, Ablauf, unbrauchbare Antworten und Abbruch bestanden.');
})().catch(error => { console.error(error); process.exitCode = 1; });
