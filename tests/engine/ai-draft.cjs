'use strict';
// A draft of the impression (src/ai/draft.js): the question with its enforced format, the fixed rules that compare each
// line with the sentences it names, and the same after the user has edited the draft. New words or rules need a line that
// stays unmarked and one that is marked. Synthetic data only.
const assert = require('node:assert/strict');
const Facts = require('../../src/ai/facts.js');
const Draft = require('../../src/ai/draft.js');

const kinds = (line, sources, known) => Facts.unsupported(line, [].concat(sources), known).map(m => m.kind);

/* Shortening and rephrasing: no mark. */
for (const [line, ...sources] of [
  ['Rundherd im rechten Oberlappen, 14 mm.', '14 mm messender spikulierter Rundherd im posterioren Oberlappensegment rechts (Serie 4, Bild 87).'],
  ['Rundherd im rechten Oberlappen.', 'Lunge: 14 mm messender Rundherd im rechten Oberlappen.'],
  ['Aneurysma der Aorta, 5,3 cm.', 'Aneurysma der Aorta 53 mm.'],
  ['Aneurysma der Aorta, 5 cm.', 'Aneurysma der Aorta 53 mm.'],
  ['Zyste der linken Niere, 23 mm.', 'Linke Niere: Zyste 2,3 cm.'],
  ['Pathologische Fraktur BWK 8.', 'Pathologische Fraktur BWK 8 ohne Hinterkantenbeteiligung.'],
  ['Kein Pleuraerguss, kein Pneumothorax.', 'Pleura: Kein Erguss, kein Pneumothorax.'],
  ['Pleuraerguss links, kein Infiltrat.', 'Kleiner Pleuraerguss links.', 'Kein Infiltrat.'],
  ['Verdacht auf Fraktur des Kahnbeins.', 'V. a. Fraktur des Kahnbeins.'],
  ['Metastase nicht auszuschließen.', 'Eine Metastase ist nicht sicher auszuschließen.'],
  ['Unauffälliges Pankreas.', 'Pankreas regelrecht.'],
  ['Pleuraerguss beidseits, rechts mehr als links.', 'Beidseitiger Pleuraerguss, rechts mehr als links.'],
  ['Pleural effusion on the left.', 'Small left pleural effusion.']
]) assert.deepEqual(kinds(line, sources), [], line);

/* Something the sentences do not say. */
for (const [expected, line, ...sources] of [
  [['number'], 'Rundherd rechts, 15 mm.', 'Rundherd rechts 14 mm.'],
  [['number'], 'Aneurysma der Aorta, 5,4 cm.', 'Aneurysma der Aorta 53 mm.'],
  [['number'], 'Aneurysma der Aorta, 6 cm.', 'Aneurysma der Aorta 53 mm.'],
  [['number'], 'Fraktur BWK 11.', 'Fraktur BWK 12.'],
  [['number'], 'Rundherd rechts 5 mm, links 8 mm.', 'Rundherd rechts 8 mm, links 5 mm.'],
  [['side'], 'Rundherd links.', 'Rundherd rechts.'],
  [['side'], 'Rundherd links.', 'Rundherd im Oberlappen.'],
  [['side'], 'Pleuraerguss rechts.', 'Pleuraerguss beidseits.'],
  [['negation'], 'Pleuraerguss.', 'Kein Pleuraerguss.'],
  [['negation'], 'Kein Pleuraerguss.', 'Pleuraerguss.'],
  [['negation'], 'Fraktur links ohne Dislokation.', 'Fraktur links.', 'Dislokation um 4 mm.'],
  [['negation', 'added'], 'Raumforderung im Pankreas.', 'Pankreas regelrecht.'],
  [['certainty'], 'Fraktur des Kahnbeins.', 'Verdacht auf Fraktur des Kahnbeins.'],
  [['certainty', 'diagnosis'], 'Osteolyse der 6. Rippe, vereinbar mit Metastase.', 'Osteolyse der 6. Rippe.'],
  [['diagnosis'], 'Mammakarzinom links, 28 mm.', 'Raumforderung linke Mamma 28 mm.'],
  [['other'], 'Alte Fraktur BWK 12.', 'Frische Fraktur BWK 12.'],
  [['added'], 'Rundherd rechts, bronchoskopische Abklärung.', 'Rundherd rechts.'],
  [['side'], 'Pleural effusion on the right.', 'Small left pleural effusion.']
]) assert.deepEqual(kinds(line, sources), expected, line);
// Words, but not facts, may come from elsewhere in the report.
assert.deepEqual(kinds('Kein Nachweis einer Pneumonie.', 'Keine Infiltrate.', { question: 'Husten. Pneumonie?' }), []);
assert.deepEqual(kinds('Pneumonie.', 'Keine Infiltrate.', { question: 'Husten. Pneumonie?' }), ['negation', 'diagnosis'], 'the question proves nothing');
// Two lines a real model wrote: the tube became a central line, the iliac artery a bypass.
assert.deepEqual(kinds('ZVK liegt oberhalb der Carina, ca. 4 cm.', 'Tubus ca. 4 cm oberhalb der Carina.', { report: 'ZVK von links jugulär.' }), ['elsewhere']);
assert.deepEqual(kinds('Aorten-Iliakal-Bypass links mit 60 % Stenose, AFS ohne höhergradige Stenose.', 'Links AIE mit 60 % Stenose, AFS ohne höhergradige Stenose.', { question: 'Z.n. Bypass.' }), ['added'], 'the question only covers what is excluded');
assert.deepEqual(kinds('Herzverbreiterung, Randwinkelverschattung beidseits.', ['Herz verbreitert.', 'Randwinkel beidseits verschattet.']), []);
// Several sentences: only those that speak of the same thing decide.
assert.deepEqual(kinds('Rundherd rechts.', ['Rundherd rechts.', 'Kein Pleuraerguss.']), []);
const [mark] = Facts.unsupported('Kein Erguss.', ['Erguss.']);
assert.deepEqual([mark.says, mark.before, mark.after], [true, 'Erguss.', 'Kein Erguss.']);

/* The question */
const sections = [
  { id: 'indication', label: 'Klinische Angaben', text: 'Husten.\nPneumonie?' },
  { id: 'comparison', label: 'Vergleich', text: 'CT vom 3.2.2026.' },
  { id: 'findings', label: 'Befund', text: 'Rundherd im rechten Oberlappen, 14 mm.\nKein Infiltrat.\nOberbauch:\nCholezystolithiasis. Leber regelrecht.' }
];
const question = Draft.question(sections, { style: 'Kurze Sätze.\n' });
assert.equal(question.input, 'Stil: Kurze Sätze.\nFragestellung: Husten. Pneumonie?\nVergleich: CT vom 3.2.2026.\nBefund:\nF1 Rundherd im rechten Oberlappen, 14 mm.\nF2 Kein Infiltrat.\nF3 Oberbauch: Cholezystolithiasis.\nF4 Oberbauch: Leber regelrecht.');
assert.equal(question.system, Draft.instructions('de'));
assert.match(Draft.question(sections, { language: 'en' }).input, /^Question: Husten\. Pneumonie\?\nComparison: /);
assert.match(Draft.question(sections.slice(2)).input, /^Fragestellung: keine Angabe\nBefund:/);
assert.equal(Draft.question(sections.slice(0, 2)), null, 'no findings, no draft');
assert.deepEqual(question.schema.properties.lines.items.properties.from.items.enum, ['F1', 'F2', 'F3', 'F4']);
assert.match(question.grammar, /^id ::= "\\"F1\\"" \| "\\"F2\\"" \| "\\"F3\\"" \| "\\"F4\\""$/m);

const answer = lines => question.read(JSON.stringify({ lines }));
assert.equal(question.read('Beurteilung: Rundherd.'), null);
assert.equal(answer([]), null);
assert.equal(answer([{ from: ['F1'], text: ' ' }]), null);
assert.deepEqual(answer([{ from: ['F1', 'F9'], text: '- **Rundherd**\n rechts.' }, { text: 'Ohne Beleg.' }]).map(l => [l.text, l.sources.map(s => s.id)]), [['Rundherd rechts.', ['F1']], ['Ohne Beleg.', []]]);

/* The draft next to the findings, also while the user edits it */
const lines = answer([{ from: ['F1'], text: 'Malignomsuspekter Rundherd im linken Oberlappen, 14 mm.' }, { from: ['F2'], text: 'Keine Pneumonie.' }]);
const check = text => { const { rows, left } = Draft.check(text, lines, sections); return [rows.map(r => r.marks.map(m => m.kind).join('+')), rows.map(r => r.sources.map(s => s.id).join()), left.map(s => s.id)]; };
assert.deepEqual(check(lines.map(l => l.text).join('\n')), [['side+certainty', ''], ['F1', 'F2'], ['F3']]);
assert.deepEqual(check('Rundherd im linken Oberlappen, 14 mm.\n\nKeine Pneumonie.'), [['side', ''], ['F1', 'F2'], ['F3']], 'what the model wrote stays marked');
assert.deepEqual(check('Rundherd im rechten Oberlappen, 16 mm.'), [[''], ['F1'], ['F3']], 'the number is the user\'s own');
assert.deepEqual(check('Keine Pneumonie.\nCholezystolithiasis, elektive Vorstellung in 4 Wochen.'), [['', ''], ['F2', ''], ['F1']], 'own rows need no evidence');
// Left out: what is abnormal in a part of the sentence counts, headings, normal organs and free organs do not.
const left = (sentence, ...rows) => Facts.leftOut(sentence, rows);
for (const abnormal of ['Pathologische Fraktur BWK 8 ohne Hinterkantenbeteiligung.', 'Freie Luft perihepatisch.', 'Herz normal groß, Pleuraerguss links.', 'Sigmadivertikulose ohne Entzündung.', 'Aorta 56 mm, ohne Dissektion.', 'Free fluid in the pelvis.']) {
  assert(left(abnormal), abnormal);
  assert(!left(abnormal, abnormal), abnormal);
}
for (const normal of ['Keine freie Luft.', 'Oberbauch: Leber, Milz und Pankreas regelrecht.', 'Skelett altersgemäß.', 'Lunge ohne Infiltrat.', 'Lungen: frei.', 'Liver, spleen and pancreas unremarkable.', 'Lungs without consolidation.']) assert(!left(normal), normal);
assert(left('AFS rechts nativ verschlossen.', 'Links AIE mit 60 % Stenose, AFS mit multiplen Plaques.'), 'the same vessel is not the same finding');
assert(!left('Kleine axiale Hiatushernie von 3 cm.', 'Axiale Hiatushernie.'));
// "Freie Luft" is a finding, "Lunge frei" is none.
assert.deepEqual(kinds('Freie Luft.', 'Keine freie Luft.'), ['negation']);
assert.deepEqual(kinds('Keine freie Flüssigkeit.', 'Wenig freie Flüssigkeit im Becken.'), ['negation']);
assert.deepEqual(kinds('Lunge ohne Infiltrat.', 'Lunge frei.').includes('negation'), false);

// A line without named sentences is compared with all findings.
const loose = [{ text: 'Rundherd links.', sources: [] }];
assert.deepEqual(Draft.check('Rundherd links.', loose, sections).rows[0].marks.map(m => m.kind), ['side']);

console.log('Entwurf der Beurteilung: Frage und Antwortformat, belegte und nicht belegte Angaben, eigene Änderungen, nicht erwähnte Befunde bestanden.');
