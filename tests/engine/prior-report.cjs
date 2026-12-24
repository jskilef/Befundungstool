'use strict';
// Reading a pasted prior report: sections, headings that name a side, broken lines, sentences. All text is synthetic.
const assert = require('node:assert/strict');
const Prior = { ...require('../../src/core/prior-report.js'), ...require('../../src/core/report-text.js') };

const inserts = text => Prior.read(text).flatMap(b => (b.sentences || []).map(s => s.insert));
const outline = text => Prior.read(text).map(b => (b.section ? '# ' + b.section : [b.label, ...b.sentences.map(s => s.text)].filter(Boolean).join(' ')));

// Section headings are no sentences, with or without a colon, on their own line or in front of the text.
assert.deepEqual(outline('CT Thorax vom 12.03.2025\n\nBEFUND\nHerz normal groß. Kein Erguss.\nBeurteilung: Kein Rundherd.\nFindings:\nNormal heart.'),
  ['CT Thorax vom 12.03.2025', '# BEFUND', 'Herz normal groß. Kein Erguss.', '# Beurteilung', 'Kein Rundherd.', '# Findings', 'Normal heart.']);
assert.deepEqual(Prior.read(''), []);
assert.deepEqual(Prior.read(' \n\n'), []);

// Abbreviations, dates and decimal numbers do not end a sentence. Without a full stop one is added for running text.
assert.deepEqual(inserts('Rundherd ca. 8 mm, vgl. CT vom 12.03.2025. Zyste re. 1.5 cm\nHerz o.B.'), ['Rundherd ca. 8 mm, vgl. CT vom 12.03.2025.', 'Zyste re. 1.5 cm.', 'Herz o.B.']);
assert.deepEqual(inserts('Rundherd, 8 mm. Kleiner Erguss, 2 cm. Mm. psoas unauffällig.'), ['Rundherd, 8 mm.', 'Kleiner Erguss, 2 cm.', 'Mm. psoas unauffällig.']);
assert.deepEqual(inserts('Zyste in Segment 8. Hämangiom in Segment 6. TI-RADS 3. Fraktur der 8. Rippe.'), ['Zyste in Segment 8.', 'Hämangiom in Segment 6.', 'TI-RADS 3.', 'Fraktur der 8. Rippe.']);
assert.deepEqual(inserts('- Pleuraerguss rechts\n• Rundherd links\n1. Fraktur'), ['Pleuraerguss rechts.', 'Rundherd links.', 'Fraktur.']);

// A sentence keeps the heading it stands under, or its side would be lost.
assert.deepEqual(inserts('Rechtes Knie: Gonarthrose Grad II. Kein Erguss.\nLinkes Knie:\nZ.n. TEP. Regelrechte Lage.'),
  ['Rechtes Knie: Gonarthrose Grad II.', 'Rechtes Knie: Kein Erguss.', 'Linkes Knie: Z.n. TEP.', 'Linkes Knie: Regelrechte Lage.']);
assert.deepEqual(inserts('Rechts\nACC: frei.\nACI: 50 % Stenose.\nLinks\nACC frei.'), ['Rechts: ACC: frei.', 'Rechts: ACI: 50 % Stenose.', 'Links: ACC frei.']);
assert.deepEqual(inserts('L4/5:\nVorfall links.\nL5/S1:\nKein Vorfall.'), ['L4/5: Vorfall links.', 'L5/S1: Kein Vorfall.']);
// Two headings in one line: the second one replaces the first.
assert.deepEqual(inserts('HWK 5/6: Protrusion 3 mm. HWK 6/7: Vorfall links. Kein Erguss.'), ['HWK 5/6: Protrusion 3 mm.', 'HWK 6/7: Vorfall links.', 'HWK 6/7: Kein Erguss.']);
assert.deepEqual(inserts('Rechtes Knie: Erguss. Linkes Knie: Kein Erguss. VKB intakt.'), ['Rechtes Knie: Erguss.', 'Linkes Knie: Kein Erguss.', 'Linkes Knie: VKB intakt.']);
// It ends with the next paragraph or section; a sentence with its own side does not get a second one.
assert.deepEqual(inserts('Linkes Knie:\n\nKein Erguss.\n\nWeichteile unauffällig.'), ['Linkes Knie: Kein Erguss.', 'Weichteile unauffällig.']);
assert.deepEqual(inserts('Linkes Knie:\nKein Erguss.\nBeurteilung:\nKeine Fraktur.'), ['Linkes Knie: Kein Erguss.', 'Keine Fraktur.']);
assert.deepEqual(inserts('Linkes Knie:\nVKB intakt.\nKein Erguss beidseits.'), ['Linkes Knie: VKB intakt.', 'Kein Erguss beidseits.']);
// With a blank line after every line, blank lines say nothing about paragraphs.
assert.deepEqual(inserts('Rechts:\n\nACC frei.\n\nACI 50 % Stenose.\n\nLinks:\n\nACC frei.'), ['Rechts: ACC frei.', 'Rechts: ACI 50 % Stenose.', 'Links: ACC frei.']);
// A heading without a side in front of a text applies to this line only; times are no headings.
assert.deepEqual(inserts('Herz: normal groß.\nMilz unauffällig.\nUntersuchung um 12:30 Uhr.'), ['Herz: normal groß.', 'Milz unauffällig.', 'Untersuchung um 12:30 Uhr.']);

// Lines broken by a PDF file are joined, also inside a word; lists and short lines stay as they are.
const broken = 'Im rechten Oberlappen findet sich ein 8 mm messender Rundherd, der im\r\nVergleich zur Voruntersuchung vom 12.03.2025 größenkonstant ist. Kein Pleura-\r\nerguss. Herz normal groß. Im Ober-\r\nund Unterlappen beidseits keine weiteren Rundherde abgrenzbar, auch kein\r\nInfiltrat.';
assert.deepEqual(inserts(broken), ['Im rechten Oberlappen findet sich ein 8 mm messender Rundherd, der im Vergleich zur Voruntersuchung vom 12.03.2025 größenkonstant ist.', 'Kein Pleuraerguss.', 'Herz normal groß.', 'Im Ober- und Unterlappen beidseits keine weiteren Rundherde abgrenzbar, auch kein Infiltrat.']);
assert.deepEqual(inserts('Beurteilung: Rundherd im\nrechten Oberlappen.\nRechts: Stenose der A. carotis\ninterna.\nLinks\nohne Stenose.'), ['Rundherd im rechten Oberlappen.', 'Rechts: Stenose der A. carotis interna.', 'Links: ohne Stenose.']);
assert.deepEqual(inserts('Pleuraerguss rechts\nRundherd im Oberlappen\nKeine Fraktur'), ['Pleuraerguss rechts.', 'Rundherd im Oberlappen.', 'Keine Fraktur.']);
assert.deepEqual(inserts('Unveränderter Rundherd im rechten Oberlappen, Segment 2, 8 mm\nPleuraerguss links'), ['Unveränderter Rundherd im rechten Oberlappen, Segment 2, 8 mm.', 'Pleuraerguss links.']);

// Nothing gets lost: apart from line breaks and hyphens the view shows every character of the text.
const all = `CT vom 01.02.2025\nTechnik: Nativ.\n\nRechte Niere:\nZyste.\n${broken}\n<b>x</b> [[Größe]]`;
const plain = text => text.replace(/[\s:-]/g, '');
assert.equal(plain(Prior.read(all).map(b => b.section || (b.label || '') + b.sentences.map(s => s.text).join('')).join('')), plain(all));

// Default target: "Vergleich", a field of that kind, else the findings.
const target = (...sections) => Prior.defaultTarget(sections.map(([id, label]) => ({ id, label })));
assert.equal(target(['indication', 'Klinische Angaben'], ['comparison', 'Vergleich'], ['findings', 'Befund']), 'comparison');
assert.equal(target(['custom-1', 'Befund'], ['custom-2', 'Voruntersuchungen']), 'custom-2');
assert.equal(target(['indication', 'Klinische Angaben'], ['combined', 'Befund und Beurteilung']), 'combined');
assert.equal(target(['custom-1', 'Text']), 'custom-1');

const start = Date.now();
Prior.read('Rundherd im rechten Oberlappen, Serie 3. Pleuraerguss links 2 cm.\n'.repeat(1500));
assert(Date.now() - start < 1500, 'time for 100,000 characters');

console.log('Vorbefund lesen: Abschnitte, Seitenüberschriften, Zeilenumbrüche, Sätze und Zielabschnitt bestanden.');
