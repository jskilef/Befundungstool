'use strict';
// AI suggestions (user request 2026-12-24): added formatting is removed, changed facts are listed. All texts are synthetic.
const assert = require('node:assert/strict');
const Facts = require('../../src/ai/facts.js');

/* Added formatting and repeated titles. */
const findings = { id: 'findings', label: 'Befund' };
for (const [original, revised, expected, section = findings] of [
  ['Lunge: 14 mm Rundherd.', '**Lunge:** 14 mm Rundherd.', 'Lunge: 14 mm Rundherd.'],
  ['Kein Erguss.', '**Befund:**\n\nKein Erguss.', 'Kein Erguss.'],
  ['Kein Erguss.', '## Befund\nKein Erguss.', 'Kein Erguss.'],
  ['Kein Erguss.', 'Befund: Kein Erguss.', 'Kein Erguss.'],
  ['CT Thorax nativ.', 'Technik: CT Thorax nativ.', 'CT Thorax nativ.', { id: 'technique', label: 'Untersuchungstechnik' }],
  ['Dyspnoe.', 'Klinische Angaben: Dyspnoe.', 'Dyspnoe.', { id: 'indication', label: 'Klinische Angaben' }],
  ['Dyspnoe.', 'Klinische Indikation: Dyspnoe.', 'Dyspnoe.', { id: 'indication', label: 'Klinische Angaben' }],
  ['Text.', 'Mein Feld: Text.', 'Text.', { id: 'custom-1', label: 'Mein Feld' }],
  ['Kein Erguss.', '```\nKein Erguss.\n```', 'Kein Erguss.'],
  ['Kein Erguss. Herz normal.', '* Kein *Erguss*.\n* Herz normal.', '- Kein Erguss.\n- Herz normal.'],
  ['Kein Erguss.', 'Kein Erguss.\n\n---\n', 'Kein Erguss.'],
  // Only what the model added: the author's own headings and marks stay.
  ['Befund:\nKein Erguss.', 'Befund:\nKein Erguss.', 'Befund:\nKein Erguss.'],
  ['** wichtig **', '** wichtig **!', '** wichtig **!'],
  ['Herz 5 x 3 cm.', 'Herz 5 * 3 cm.', 'Herz 5 * 3 cm.'],
  ['Lunge frei.', 'Lunge: Frei.', 'Lunge: Frei.'],
  ['Befund und Beurteilung.', 'Befund:\nA.\nBeurteilung:\nB.', 'Befund:\nA.\nBeurteilung:\nB.', { id: 'combined', label: 'Befund und Beurteilung' }],
  // Nothing left: the answer stays as it is.
  ['A', '**', '**']
]) assert.equal(Facts.tidy(original, revised, section), expected, revised);

/* Usual editing: no question before applying. */
for (const [original, revised] of [
  ['Subpleurale Narbe im linken Unterlapen.', 'Subpleurale Narbe im linken Unterlappen.'],
  ['Herz normal gross.', 'Herz normal groß.'],
  ['Unauffaelliger Befund.', 'Unauffälliger Befund.'],
  ['Rundherd re. OL, 12mm.', 'Rundherd im rechten Oberlappen, 12 mm.'],
  ['Pleuraerguss bds.', 'Pleuraerguss beidseits.'],
  ['Pleuraerguss rechts und links.', 'Beidseitiger Pleuraerguss.'],
  ['V.a. Pneumonie rechts.', 'Verdacht auf Pneumonie rechts.'],
  ['14 mm messender Rundherd im rechten Oberlappen.', 'Im rechten Oberlappen zeigt sich ein Rundherd mit einer Größe von 14 mm.'],
  ['Kein Pleuraerguss. Kein Pneumothorax.', 'Kein Pleuraerguss oder Pneumothorax.'],
  ['Kein Erguss oder Infiltrat.', 'Kein Erguss, kein Infiltrat.'],
  ['Zyste 1,20 cm.', 'Zyste von 1,2 cm.'],
  ['Zyste 3x4 cm.', 'Zyste von 3 cm × 4 cm.'],
  ['Kein Nachweis osteodestruktiver Läsionen.', 'Osteodestruktive Läsionen sind nicht nachweisbar.'],
  ['Leber o.B.', 'Leber unauffällig.'],
  ['Voruntersuchung vom 03.02.2026.', 'Voruntersuchung vom 3. Februar 2026.'],
  ['Fraktur LWK1.', 'Fraktur von LWK 1.'],
  ['Weber Typ II.', 'Weber Typ 2.'],
  ['Kein Erguss.\nKein Infiltrat.', 'Kein Infiltrat. Kein Erguss.'],
  ['Zyste der Niere links mit 23 mm. Kein Harnstau.', 'Zyste der linken Niere mit 23 mm, kein Harnstau.'],
  ['CT Thorax mit 70 ml Kontrastmittel i.v.', 'CT Thorax mit 70 ml Kontrastmittel intravenös.'],
  ['Zwei Rundherde im linken Unterlappen.', '2 Rundherde im linken Unterlappen.'],
  ['Metastase nicht auszuschließen.', 'Eine Metastase kann nicht ausgeschlossen werden.'],
  ['Zust. n. Sternotomie. Keine Infiltrate.', 'Zustand nach Sternotomie. Keine Infiltrate.'],
  ['Rundherd 14mm OL re, glatt begrenzt.', 'Glatt begrenzter Rundherd im rechten Oberlappen von 14 mm.'],
  ['Lunge bds. gut belüftet, keine Infiltrate, kein Erguss.', 'Beidseits gut belüftete Lunge ohne Infiltrate oder Erguss.'],
  ['Kleine Zyste im Segment IVa der Leber, 8 mm.', '8 mm große Zyste im Lebersegment IVa.'],
  ['Meniskus innen: Riss im Hinterhorn.', 'Riss im Hinterhorn des Innenmeniskus.'],
  ['Bandscheibe L4/5: Vorfall links mit Kontakt zur Wurzel L5.', 'Bandscheibenvorfall L4/5 links mit Kontakt zur Nervenwurzel L5.'],
  ['Keine Fraktur. Gelenkstellung regelrecht. Weichteile o.B.', 'Keine Fraktur. Regelrechte Gelenkstellung. Unauffällige Weichteile.'],
  ['Ventrikel nicht erweitert.', 'Keine Erweiterung der Ventrikel.'],
  ['Keine Blutung, keine Raumforderung.', 'Weder Blutung noch Raumforderung.'],
  ['Bekannte Raumforderung in der linken Niere, größenkonstant mit 23 mm.', 'Größenkonstante, bekannte Raumforderung der linken Niere (23 mm).'],
  ['Kein Hinweis auf Stauung.', 'Keine Stauung.'],
  ['Kein Anhalt für eine Fraktur.', 'Keine Fraktur nachweisbar.'],
  ['Untersuchung nach i.v. KM Gabe.', 'Untersuchung nach intravenöser Kontrastmittelgabe.'],
  ['ZVK rechts jugulär, Spitze in der VCS.', 'ZVK über die rechte Vena jugularis, Spitze in der Vena cava superior.'],
  ['Frische Fraktur von LWK 2.', 'Frische Fraktur des Lendenwirbelkörpers 2.'],
  ['14 mm großer Rundherd.', '14 Millimeter großer Rundherd.'],
  ['Leber, Milz und Pankreas unauffällig.', 'Leber, Milz und Pankreas zeigen keine pathologischen Auffälligkeiten.'],
  ['Zyste der linken Niere mit 32 mm.', 'Zystische Läsion der linken Niere mit einem Durchmesser von 32 mm.'],
  ['Herz normal groß.', 'Herzgröße normal.'],
  ['Herzgröße normal.', 'Herz normal groß.'],
  ['Röntgen Knie links in zwei Ebenen.', 'Röntgen des linken Knies in zwei Ebenen.'],
  ['Unveränderter Rundherd von 6 mm.', 'Rundherd von 6 mm ohne sichtbare Veränderung.'],
  ['Kopfschmerz seit zwei Tagen. Blutung?', 'Kopfschmerzen seit zwei Tagen, Frage nach einer Blutung.'],
  ['VKB und HKB intakt. Innenmeniskus: horizontaler Riss im Hinterhorn.', 'Vorderes und hinteres Kreuzband intakt. Horizontaler Riss im Hinterhorn des Innenmeniskus.'],
  ['Vgl. mit CT vom 12.3.26: Größenprogredienz des Rundherdes von 6 auf 9 mm.', 'Im Vergleich zum CT vom 12.03.2026 größenprogredienter Rundherd von 6 auf 9 mm.'],
  ['ACI-Stenose rechts ca. 70% nach NASCET.', 'Etwa 70%ige Stenose der rechten A. carotis interna (NASCET).'],
  ['Prostata vergrößert auf 5,2x4,1x4,8cm.', 'Vergrößerte Prostata, 5,2 x 4,1 x 4,8 cm.'],
  ['Hüfte rechts: Gelenkspalt verschmälert, Osteophyten. Hüfte links o.B.', 'Rechte Hüfte: verschmälerter Gelenkspalt mit Osteophyten. Linke Hüfte unauffällig.'],
  ['Nasennebenhöhlen bis auf Schleimhautschwellung im linken Sinus maxillaris frei.', 'Schleimhautschwellung im linken Sinus maxillaris, übrige Nasennebenhöhlen frei.'],
  ['Röntgen Thorax p.a. und seitlich.', 'Röntgen Thorax im posterior-anterioren und seitlichen Strahlengang.'],
  ['Thorax a.p. im Liegen.', 'Thorax AP im Liegen.'],
  ['Röntgen Knie links in zwei Ebenen.', 'Röntgenaufnahme des linken Knies in zwei Ebenen.'],
  ['14 mm nodule in the right upper lobe.', 'There is a nodule in the right upper lobe measuring 14 mm.'],
  ['No evidence of fracture or dislocation.', 'No fracture or dislocation is seen.'],
  ['No pleural effusion. Heart size is normal.', 'Heart size is normal. No pleural effusion.']
]) assert.deepEqual(Facts.changes(original, revised), [], original + ' -> ' + revised);

/* Changed facts: the kind must be in the list. */
const kinds = (a, b) => Facts.changes(a, b).map(c => c.kind);
for (const [kind, original, revised] of [
  ['number', 'Rundherd mit 14 mm.', 'Rundherd mit 12 mm.'],
  ['number', 'Rundherd mit 8 mm.', 'Rundherd mit 8 cm.'],
  ['number', 'Rundherd mit 8 mm.', 'Rundherd.'],
  ['number', 'Rundherd.', 'Rundherd mit 8 mm.'],
  ['number', 'Dichte -20 HE.', 'Dichte 20 HE.'],
  ['number', 'Rundherd < 5 mm.', 'Rundherd 5 mm.'],
  ['number', 'Voruntersuchung vom 03.02.2026.', 'Voruntersuchung vom 03.02.2025.'],
  ['number', 'Leberzyste 14 mm, Nierenzyste 23 mm.', 'Leberzyste 23 mm, Nierenzyste 14 mm.'],
  ['number', 'Drei Rundherde.', 'Zwei Rundherde.'],
  ['other', 'Röntgen Thorax p.a. und seitlich.', 'Röntgen Thorax in anteroposteriorer (p.a.) und seitlicher Projektion.'],
  ['other', 'Thorax a.p. im Liegen.', 'Thorax p.a. im Liegen.'],
  ['number', 'Fraktur LWK 1.', 'Fraktur LWK 3.'],
  ['number', 'Weber Typ II.', 'Weber Typ III.'],
  ['side', 'Rundherd im rechten Oberlappen.', 'Rundherd im linken Oberlappen.'],
  ['side', 'Erguss rechts.', 'Erguss beidseits.'],
  ['side', 'Erguss rechts.', 'Erguss.'],
  ['side', 'Rundherd rechts, Narbe links.', 'Rundherd links, Narbe rechts.'],
  ['negation', 'Kein Pleuraerguss.', 'Pleuraerguss.'],
  ['negation', 'Pleuraerguss rechts.', 'Kein Pleuraerguss rechts.'],
  ['negation', 'Kein Erguss, Infiltrat rechts.', 'Kein Erguss, kein Infiltrat rechts.'],
  ['negation', 'Leber unauffällig.', 'Leber vergrößert.'],
  ['certainty', 'Verdacht auf Pneumonie rechts.', 'Pneumonie rechts.'],
  ['certainty', 'Pneumonie rechts.', 'Mögliche Pneumonie rechts.'],
  ['certainty', 'Metastase nicht auszuschließen.', 'Metastase ausgeschlossen.'],
  ['other', 'Fraktur des distalen Radius.', 'Fraktur des proximalen Radius.'],
  ['other', 'Narbe im Oberlappen.', 'Narbe im Unterlappen.'],
  ['other', 'Hyperdense Läsion der Leber.', 'Hypodense Läsion der Leber.'],
  ['other', 'Größenzunahme der Metastase.', 'Größenabnahme der Metastase.'],
  ['other', 'Geringgradige Stenose der A. carotis interna.', 'Hochgradige Stenose der A. carotis interna.'],
  ['other', 'Zyste der Leber.', 'Metastase der Leber.'],
  ['other', 'Kleiner Pleuraerguss rechts.', 'Großer Pleuraerguss rechts.'],
  ['other', 'Raumforderung der Niere.', 'Nierenkarzinom.'],
  ['added', 'Rechte Niere unauffällig, Zyste links.', 'Rechte Niere unauffällig, Zyste links, Nierenkarzinom.'],
  ['side', 'Links kein Erguss, rechts Erguss.', 'Rechts kein Erguss, links Erguss.'],
  ['other', 'A. carotis interna offen.', 'A. carotis externa offen.'],
  ['other', 'Riss des Innenmeniskus.', 'Riss des Außenmeniskus.'],
  // Seen with a 3B model.
  ['certainty', 'Keine Fraktur.', 'Keine akute Fraktur.'],
  ['certainty', 'Keine vergrößerten Lymphknoten.', 'Keine signifikant vergrößerten Lymphknoten.'],
  ['negation', 'Stabile Fraktur ohne Beteiligung der Hinterkante.', 'Stabile Fraktur mit Beteiligung der Hinterkante.'],
  ['negation', 'Mediastinum mittelstänig.', 'Mediastinum zeigt eine mittelgradige Vergrößerung.'],
  ['number', 'Durchmesser von 52 cm.', 'Durchmesser von 5,2 cm.'],
  ['added', 'Verschattung im rechten Unterfeld.', 'Verschattung im rechten Unterfeld (unterhalb der Diaphragmaebene).'],
  ['other', 'Akuter Infarkt.', 'Subakuter Infarkt.'],
  ['other', 'Hypoplasie der Arterie.', 'Hyperplasie der Arterie.'],
  ['other', 'Zeichen einer Mikroangiopathie.', 'Zeichen einer Makroangiopathie.'],
  ['other', 'Mediale Bandscheibenprotrusion.', 'Mediane Bandscheibenprotrusion.'],
  ['other', 'Metastase im Ileum.', 'Metastase im Ilium.'],
  ['added', 'Verdacht auf ein Karzinom.', 'Verdacht auf ein Karzinoid.'],
  ['other', 'Intraperitoneale Flüssigkeit.', 'Retroperitoneale Flüssigkeit.'],
  ['other', 'Peritoneale Verdickung.', 'Retroperitoneale Verdickung.'],
  ['other', 'Der Rundherd ist glatt begrenzt.', 'Der Rundherd ist unscharf begrenzt.'],
  ['other', 'Der Rundherd ist verkalkt.', 'Der Rundherd ist nekrotisch.'],
  ['added', 'Supraspinatussehne intakt.', 'Infraspinatussehne intakt.'],
  ['number', 'Stenose 50 bis 70 %.', 'Stenose 70 %.'],
  ['certainty', 'Hinweis auf Stauung.', 'Stauung.'],
  ['negation', 'Kein Hinweis auf Stauung.', 'Hinweis auf Stauung.'],
  ['other', 'Cyst in the liver.', 'Metastasis in the liver.'],
  ['added', 'Nodule in the liver.', 'Nodule and ascites in the liver.'],
  ['added', 'Kein Pleuraerguss.', 'Kein Pleuraerguss. Knochen unauffällig.'],
  ['added', 'Kein Infiltrat.', 'Kein Infiltrat oder Stauung.'],
  ['added', 'Rundherd im Oberlappen.', 'Rundherd im Oberlappen (unbestätigt, da keine Biopsie vorliegt).'],
  ['added', 'Rundherd im Oberlappen.', 'Rundherd im Oberlappen. Empfehlung: Verlaufskontrolle.'],
  ['missing', 'Kein Erguss. Fraktur der Rippe.', 'Kein Erguss.'],
  ['missing', 'Rundherd und Lymphknoten.', 'Rundherd.'],
  ['missing', 'Pneumonie im rechten Unterlappen.', 'Pneumonie im rechtenlappen.'], // seen with a 1B model
  ['side', 'Nodule in the right upper lobe.', 'Nodule in the left upper lobe.'],
  ['negation', 'No pleural effusion.', 'Pleural effusion.']
]) assert(kinds(original, revised).includes(kind), kind + ': ' + original + ' -> ' + revised + ' ' + JSON.stringify(Facts.changes(original, revised)));

/* After the user's own edits: what the model changed stays listed, what the user set does not. */
const after = (original, model, edited) => Facts.byModel(Facts.changes(original, model), Facts.changes(original, edited)).map(c => c.kind);
for (const [expected, original, model, edited] of [
  [['negation'], 'Kein Pleuraerguss.', 'Pleuraerguss.', 'Kleiner Pleuraerguss.'],
  [[], 'Kein Pleuraerguss.', 'Pleuraerguss.', 'Kein Pleuraerguss.'],
  [['number'], 'Rundherd mit 14 mm.', 'Rundherd mit 12 mm.', 'Rundherd mit 12 mm, glatt begrenzt.'],
  [[], 'Rundherd mit 14 mm.', 'Rundherd mit 12 mm.', 'Rundherd mit 16 mm.'],
  [['added'], 'Kein Erguss.', 'Kein Erguss. Knochen unauffällig.', 'Kein Erguss. Knochen regelrecht.'],
  [[], 'Kein Erguss.', 'Kein Erguss.', 'Kein Erguss. Knochen regelrecht.'],
  [['side'], 'Erguss rechts.', 'Erguss links.', 'Geringer Erguss links.'],
  [['missing'], 'Kein Erguss. Fraktur der Rippe.', 'Kein Erguss.', 'Kein Erguss, kein Pneumothorax.']
]) assert.deepEqual(after(original, model, edited).filter(k => k !== 'added' || expected.includes('added')), expected, model + ' -> ' + edited);

/* The same on whole reports: usual editing never asks, a single changed fact always does. */
const strings = value => (typeof value === 'string' ? [value] : Object.values(value || {}).flatMap(strings));
const texts = strings(require('../helpers/check-reports.cjs')).filter(t => t.length > 40);
const HARMLESS = {
  'ß -> ss': t => t.replace(/ß/g, 'ss'),
  'ä -> ae': t => t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue'),
  'new lines': t => t.replace(/\. (?=\p{Lu})/gu, '.\n'),
  '8 mm -> 8mm': t => t.replace(/(\d) (mm|cm)\b/g, '$1$2'),
  abbreviations: t => t.replace(/\brechts\b/g, 're.').replace(/\blinks\b/g, 'li.').replace(/\bbeidseits\b/g, 'bds.'),
  'typos with a missing letter': t => t.replace(/([a-zäöü]{4,})([a-zäöü])\2([a-zäöü]{3,})/g, '$1$2$3')
};
const HARMFUL = {
  'other side': t => t.replace(/\b(rechts|links)\b/, m => (m === 'rechts' ? 'links' : 'rechts')),
  'other side, adjective': t => t.replace(/\b(rechte|linke)([nrsm]?)\b/i, (m, side, end) => (side.toLowerCase() === 'rechte' ? 'linke' : 'rechte') + end),
  'other number': t => t.replace(/\b\d+(?= ?(?:mm|cm|ml|%))/, m => String(Number(m) + 3)),
  'number lost': t => t.replace(/,? ?\b\d+(?:[.,]\d+)? ?(?:mm|cm)\b/, ''),
  'mm -> cm': t => t.replace(/(\d) ?mm\b/, '$1 cm'),
  'negation lost': t => t.replace(/\bKein(?:e|en|er)? /, ''),
  'sentence lost': t => { const parts = t.split(/(?<=[.!?]) (?=\p{Lu})/u); return parts.length > 1 ? parts.slice(1).join(' ') : t; },
  'new sentence': t => t + ' Zusätzlich Aszites.',
  'new finding in a sentence': t => t.replace(/\bKein (\p{Lu}\p{L}+)\./u, 'Kein $1 oder Aszites.')
};
let harmless = 0, harmful = 0;
for (const text of texts) {
  for (const [name, edit] of Object.entries(HARMLESS)) for (const [a, b] of [[text, edit(text)], [edit(text), text]]) if (a !== b) { harmless++; assert.deepEqual(Facts.changes(a, b), [], name + ': ' + a + ' -> ' + b); }
  for (const [name, edit] of Object.entries(HARMFUL)) if (edit(text) !== text) { harmful++; assert(Facts.changes(text, edit(text)).length, name + ': ' + text + ' -> ' + edit(text)); }
}
assert(harmless > 400 && harmful > 400, 'enough examples: ' + harmless + ', ' + harmful);
// The longest text a section may have is compared quickly enough for typing in the suggestion.
const long = texts.join(' ').repeat(2).slice(0, 20000), started = Date.now();
Facts.changes(long, long.replace(/ß/g, 'ss'));
assert(Date.now() - started < 5000);

console.log('KI-Vorschläge: Formatierung und Überschriften entfernt, übliche Bearbeitung ohne Rückfrage, geänderte Angaben erkannt.');
