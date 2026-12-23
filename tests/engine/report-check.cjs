'use strict';
// Check when copying (user request 2026-12-23): open placeholders and conflicting sides. All reports are synthetic.
const assert = require('node:assert/strict');
const Check = require('../../src/core/report-check.js');
const Anatomy = require('../../src/mra/anatomy.js');
const Vascular = require('../../src/mra/engine.js');
const Registry = require('../../src/builders/registry.js');
const State = require('../../src/builders/state.js');
const Generator = require('../../src/builders/generator.js');
const FULL_REPORTS = require('../helpers/check-reports.cjs');

const LABELS = { indication: 'Klinische Angaben', technique: 'Technik', comparison: 'Vergleich', findings: 'Befund', impression: 'Beurteilung', combined: 'Befund und Beurteilung', freestyle: 'Freier Befund' };
const sections = texts => Object.entries(texts).map(([id, text]) => ({ id, label: LABELS[id] || id, text }));
const run = texts => Check.run(sections(texts));
const sides = texts => run(texts).filter(n => n.type === 'side');
const quotes = notices => notices.map(n => [n.first.text, n.second.text]);

// Placeholders: every open one, with its position; the same pattern as F2.
{
  const text = 'Ein [[Größe]] mm messender [[Befund]].\nKein Erguss [links] [[]].';
  const found = run({ findings: text, impression: 'Kontrolle in [[Zeitraum]].' });
  assert.deepEqual(found.map(n => [n.type, n.first.sectionId, n.first.text]), [['placeholder', 'findings', '[[Größe]]'], ['placeholder', 'findings', '[[Befund]]'], ['placeholder', 'impression', '[[Zeitraum]]']]);
  for (const n of found.slice(0, 2)) assert.equal(text.slice(n.first.start, n.first.end), n.first.text);
  assert.deepEqual(run({ findings: '', impression: '' }), []);
}

// Findings and impression agree, however the sides are written: no notice.
const AGREE = [
  ['8 mm Rundherd im rechten Oberlappen.', 'Rundherd im rechten Oberlappen.'],
  ['Rechte Niere mit 3 cm Zyste. Links unauffällig.', 'Kleine Zyste der linken Niere ausgeschlossen, Zyste rechts.'],
  ['Pleuraerguss rechts.', 'Pleuraerguss rechts, kein Erguss links.'],
  ['Pleuraerguss rechts mehr als links.', 'Beidseitige Pleuraergüsse.'],
  ['Pleuraerguss rechts 4 cm und links 2 cm.', 'Pleuraergüsse beidseits.'],
  ['Im rechten Ober- und Mittellappen Infiltrate. Im linken Oberlappen Narbe.', 'Pneumonie im rechten Oberlappen.'],
  ['Kleiner linksseitiger Pleuraerguss mit Dystelektase im Unterlappen. Rundherd im rechten Unterlappen.', 'Dystelektase im linken Unterlappen.'],
  ['Rechts:\nACC frei. ACI 50 % Stenose.\nLinks:\nACC frei. ACI frei.', 'Kein Nachweis einer Stenose der ACI links.'],
  ['Rechtes Knie: Gonarthrose Grad II.\nLinkes Knie: Gonarthrose Grad III.', 'Gonarthrose beidseits, links führend. Linkes Knie Grad III.'],
  ['L4/5: Mediolateraler Bandscheibenvorfall links.\nL5/S1: Protrusion rechts.', 'Bandscheibenvorfall L4/5 links. Protrusion LWK 5/SWK 1 rechts.'],
  ['Mittellinienverlagerung nach links um 5 mm. Subduralhämatom rechts frontoparietal.', 'Subduralhämatom rechts mit Mittellinienverlagerung nach links.'],
  ['Rechte Lunge: Rundherd im Oberlappen.\nLinke Lunge: frei.', 'Rundherd im rechten Oberlappen. Linke Lunge frei.'],
  ['Zwei Rundherde im rechten Oberlappen.', 'Beide Rundherde im Oberlappen größenkonstant.'],
  ['Rundherd im rechten Oberlappen. Weiterer Rundherd im Oberlappen der Gegenseite.', 'Rundherd im linken Oberlappen neu.'],
  ['Infarkt links frontoparietal. A. cerebri media rechts frei durchgängig.', 'Mediainfarkt links.'],
  ['Re. Niere 11 cm, li. Niere 10 cm. Zyste li. am Oberpol.', 'Zyste der linken Niere.'],
  ['Z.n. Nephrektomie links. Rechte Niere kompensatorisch vergrößert.', 'Z.n. Nephrektomie links.'],
  ['Fraktur der 7. Rippe links. Rippen rechts intakt.', 'Rippenfraktur links.'],
  ['Rechte und linke Niere unauffällig.', 'Linke Niere ohne Harnstau.'],
  ['Hochgradige Stenose der A. carotis interna (C1, bulbär) rechts. A. carotis interna links frei.', 'Hochgradige ACI-Stenose rechts.'],
  ['Linkskonvexe Skoliose. Linksventrikuläre Hypertrophie. Rechter Leberlappen mit Zyste.', 'Leberzyste. Linkskonvexe Skoliose.'],
  ['8 mm nodule in the right upper lobe. The left lung is clear.', 'Right upper lobe nodule. No nodule in the left lung.'],
  ['Small effusion on the right. Shift to the left.', 'Right pleural effusion.'],
  ['Im linken Unter- und Oberlappen Infiltrate. Rechter Oberlappen frei.', 'Infiltrat linker Oberlappen.'],
  ['Pleuraerguss rechts, links nur diskret.', 'Pleuraerguss beidseits.'],
  ['Hüft-TEP rechts. Links Coxarthrose.', 'Coxarthrose links.'],
  ['Verdichtung im [[Seite]] Oberlappen. Narbe im rechten Oberlappen.', 'Verdichtung im rechten Oberlappen.'],
  ['Rechtsbetonte Pleuraergüsse.', 'Pleuraerguss links geringer als rechts.'],
  ['Pleuraerguss rechts\nRundherd im Oberlappen\nRundherd im Unterlappen links', 'Rundherd linker Oberlappen und linker Unterlappen.'],
];
for (const [findings, impression] of AGREE) assert.deepEqual(quotes(sides({ findings, impression })), [], `false alarm: ${findings} / ${impression}`);

// The impression names the other side: exactly one notice, first the impression, then the findings.
const CONFLICT = [
  ['Ein 8 mm messender Rundherd im rechten Oberlappen.', 'Rundherd im linken Oberlappen.'],
  ['Rundherd im rechten Oberlappen. Narbe im linken Unterlappen.', 'Rundherd im linken Oberlappen.'],
  ['Im rechten Oberlappen 8 mm Rundherd, im linken Unterlappen Narbe.', 'Rundherd linker Oberlappen.'],
  ['Pleuraerguss rechts.', 'Pleuraerguss links.'],
  ['Kleiner rechtsseitiger Pleuraerguss.', 'Linksseitiger Pleuraerguss.'],
  ['Pleuraerguss rechts.', 'Pleuraergüsse beidseits.'],
  ['Subduralhämatom rechts frontoparietal, 8 mm.', 'Akutes Subduralhämatom links.'],
  ['L4/5: Mediolateraler Bandscheibenvorfall rechts mit Kontakt zur Wurzel.', 'Bandscheibenvorfall L4/5 links.'],
  ['L4/5: Breitbasige Protrusion mit deutlicher Betonung rechts.', 'Protrusion L4/5 links.'],
  ['L5/S1: BSV rechts.', 'BSV LWK 5/SWK 1 links.'],
  ['Hochgradige Stenose der A. carotis interna rechts.', 'Hochgradige ACI-Stenose links.'],
  ['Rechtes Knie: Innenmeniskusriss.', 'Innenmeniskusriss links.'],
  ['Rundherd im rechten Oberlappen.', 'Rundherd der linken Lunge.'],
  ['Zyste re. Niere.', 'Zyste li. Niere.'],
  ['Zyste der Niere re.', 'Zyste der linken Niere.'],
  ['Fraktur des distalen Radius links.', 'Distale Radiusfraktur rechts.'],
  ['Pneumothorax links apikal, 2 cm.', 'Pneumothorax rechts.'],
  ['8 mm nodule in the right upper lobe.', 'Left upper lobe nodule.'],
  ['Infarkt im Mediastromgebiet links.', 'Mediainfarkt rechts.'],
  ['Rechts:\nACI 50 % Stenose.', 'ACI-Stenose links.'],
  ['Rechts: ACI 50 % Stenose.', 'ACI-Stenose links.'],
];
for (const [findings, impression] of CONFLICT) {
  const found = sides({ findings, impression });
  assert.equal(found.length, 1, `missed: ${findings} / ${impression}`);
  assert.deepEqual([found[0].first.sectionId, found[0].second.sectionId], ['impression', 'findings']);
}

// Whole reports: clinical details and technique are compared too, prior examinations never.
const REPORTS_AGREE = [
  { indication: 'Schmerzen rechtes Knie nach Sturz.', technique: 'Röntgen rechtes Knie in 2 Ebenen.', findings: 'Regelrechte Artikulation. Kein Erguss.', impression: 'Keine Fraktur.' },
  { indication: 'Hemiparese links, Blickwendung nach rechts.', findings: 'Demarkierter Infarkt im Mediastromgebiet rechts.', impression: 'Mediainfarkt rechts.' },
  { indication: 'Sturz auf die linke Hand, Schmerzen am rechten Handgelenk.', findings: 'Distale Radiusfraktur rechts.', impression: 'Distale Radiusfraktur rechts.' },
  { indication: 'Z.n. Mammakarzinom links.', findings: 'Rechte Mamma unauffällig. Links Z.n. Ablatio mammae.', impression: 'Kein Rezidiv.' },
  { findings: 'Axilläre Lymphknoten rechts bis 8 mm. Mamma links unauffällig.', impression: 'Keine suspekten axillären Lymphknoten beidseits.' },
  { findings: 'Rechte Niere 11 cm. Linke Niere 10 cm.', impression: 'Unauffällige Darstellung beider Nieren.' },
  { comparison: 'CT vom 02.03.2026: Rundherd linker Oberlappen.', findings: 'Rundherd rechter Oberlappen.', impression: 'Rundherd rechter Oberlappen.' },
  { findings: 'BSV rechts L4/5 links L5/S1.', impression: 'BSV L4/5 rechts und L5/S1 links.' },
  { findings: 'L4/5: Protrusion rechts.\nL5/S1: Protrusion links.', impression: 'Protrusionen L4/5 rechts, L5/S1 links.' },
  { findings: 'Rechts- und linksseitige Pleuraergüsse.', impression: 'Pleuraerguss links.' },
  { findings: 'Verdichtungen des rechten sowie des linken Oberlappens.', impression: 'Pneumonie linker Oberlappen.' },
  { findings: 'Rundherde im Oberlappen rechts und im Unterlappen links.', impression: 'Rundherde rechter Oberlappen und linker Unterlappen.' },
  { findings: 'Niere links: Zyste. Rechts: unauffällig.', impression: 'Zyste linke Niere, rechte Niere frei.' },
  { findings: 'Gonarthrose beidseits, rechts > links.', impression: 'Rechtsführende Gonarthrose. Gonarthrose links geringgradig.' },
  { findings: 'Neu aufgetretener Pleuraerguss links; der vormalige Erguss rechts ist regredient.', impression: 'Pleuraerguss links neu, rechts regredient.' },
  { findings: 'ZVK über die V. jugularis interna rechts. Kein Pneumothorax.', impression: 'ZVK rechts jugulär. Kein Pneumothorax beidseits.' },
  { indication: 'Coxarthrose beidseits?', technique: 'Beckenübersicht, Hüfte rechts axial.', findings: 'Hüftgelenk rechts: Coxarthrose Grad II. Hüftgelenk links: Coxarthrose Grad I.', impression: 'Coxarthrose beidseits.' },
  { findings: 'Rundherd im posterioren Segment des rechten Oberlappens, Serie 3, Bild 45. Kalzifiziertes Granulom des linken Unterlappens.', impression: 'Suspekter Rundherd rechter OL. Granulom linker UL.' },
  { findings: 'Leber, Milz und Pankreas unauffällig. Nieren bds. ohne Harnstau. Nebenniere re. schlank, li. 2 cm messendes Adenom.', impression: 'Adenom der linken Nebenniere.' },
  { findings: 'Die rechte Niere ist unauffällig. Die linke zeigt eine Zyste.', impression: 'Zyste der linken Niere.' },
  { findings: 'Humeruskopffraktur rechts. Die Gegenseite wurde nicht untersucht.', impression: 'Humeruskopffraktur rechts.' },
  { indication: 'Kontrolle nach Nephrektomie rechts.', findings: 'Leere Nierenloge rechts. Linke Niere kompensatorisch vergrößert.', impression: 'Z.n. Nephrektomie rechts.' },
  { technique: '100 ml Kontrastmittel links kubital.', findings: 'Atelektase im Mittellappen rechts.' },
  { indication: 'Schmerzen im rechten Ober- und Unterbauch.', findings: 'Granulom im linken Oberlappen.' },
  { indication: 'Schwellung am rechten Ober- und Unterschenkel.', findings: 'Kleines Granulom im linken Unterlappen.' },
  { findings: 'Re. Niere mit Zyste. Linke Niere unauffällig.', impression: 'Zyste der rechten Niere.' },
  { findings: 'Niere r. mit Zyste. Linke Niere unauffällig.', impression: 'Zyste der rechten Niere.' },
  { findings: 'Rechtsfrontaler Infarkt. Links frontal Gliose.', impression: 'Infarkt rechts frontal.' },
  { findings: 'Linkshiläre Lymphknoten. Rechter Hilus unauffällig.', impression: 'Lymphknoten im linken Hilus.' },
  { findings: 'Bihiläre Lymphadenopathie, rechter Hilus betont.', impression: 'Lymphadenopathie auch am linken Hilus.' },
  { findings: 'A. renalis dextra unauffällig. A. renalis sinistra mit Stenose. A. renalis rechts akzessorisch.', impression: 'Nierenarterienstenose links.' },
  { findings: 'Rechts-Links-Shunt. Rechtsventrikuläre Belastung. Lungenembolie im rechten Unterlappen, Lungenarterien links frei.', impression: 'Lungenembolie rechts.' },
  { findings: 'Right-sided pleural effusion. Left-sided pleural effusion resolved.', impression: 'Pleural effusion on the left resolved.' },
  { findings: '', impression: 'Rundherd linker Oberlappen.' }, { findings: 'Rundherd rechter Oberlappen.', impression: '' },
];
for (const report of REPORTS_AGREE) assert.deepEqual(quotes(sides(report)), [], `false alarm: ${JSON.stringify(report)}`);
const REPORTS_CONFLICT = [
  { indication: 'Schmerzen linkes Knie.', findings: 'Rechtes Knie: Gonarthrose.', impression: '' },
  { indication: 'Schmerzen linkes Knie.', technique: 'Röntgen rechtes Knie in 2 Ebenen.', findings: 'Regelrechte Artikulation.', impression: 'Keine Fraktur.' },
  { technique: 'MRT der linken Schulter.', findings: 'Ruptur der Supraspinatussehne. Rechtes Schultergelenk mit Erguss.' },
  { freestyle: 'Befund:\nRundherd im rechten Oberlappen.\n\nBeurteilung:\nRundherd im linken Oberlappen.' },
  { combined: 'Pneumothorax rechts.\nBeurteilung: Pneumothorax links.' },
  { 'custom-1': 'Pneumothorax rechts.', Beurteilung: 'Pneumothorax links.' },
  { findings: 'Nieren: rechts 4 cm Raumforderung.', impression: 'Raumforderung der linken Niere.' },
  { findings: 'Distale Fibulafraktur links Typ Weber B.', impression: 'Fibulafraktur rechts Weber B.' },
  { findings: 'BSV L4/5 rechts und L5/S1 links.', impression: 'BSV L4/5 links und L5/S1 links.' },
  { findings: 'Rechtsfrontaler Infarkt.', impression: 'Infarkt links frontal.' },
  { findings: 'Rechts-apikaler Pneumothorax.', impression: 'Linksapikaler Pneumothorax.' },
  { findings: 'Re. Niere mit Zyste.', impression: 'Zyste der linken Niere.' },
  { findings: 'Im rechten Ober- und Mittellappen Infiltrate.', impression: 'Infiltrat im linken Oberlappen.' },
  { findings: 'Mittelgradige Stenose der A. renalis dextra.', impression: 'Stenose der A. renalis sinistra.' },
];
for (const report of REPORTS_CONFLICT) assert.equal(sides(report).length, 1, `missed: ${JSON.stringify(report)}`);

// Positions and quotes: the button must select exactly this text; a heading is part of the quote.
{
  const findings = 'Rechts:\nACI 50 % Stenose.', impression = 'Hochgradige\nStenose der A. carotis interna links.';
  const [{ first, second }] = sides({ findings, impression });
  assert.equal(impression.slice(first.start, first.end), 'A. carotis interna links');
  assert.equal(findings.slice(second.start, second.end), 'ACI');
  assert.equal(second.text, 'Rechts: … ACI');
  // Positions count from the start of the section, also behind headings inside free text.
  const freestyle = 'Befund:\nPneumothorax rechts.\nBeurteilung:\nPneumothorax links.';
  const [inside] = sides({ freestyle });
  assert.equal(freestyle.slice(inside.first.start, inside.first.end), 'Pneumothorax links');
}

// Both sides are described, but the finding named in the impression only exists on the other one.
for (const [findings, impression] of [
  ['Rechte Niere mit Raumforderung. Linke Niere unauffällig.', 'Raumforderung der linken Niere.'],
  ['Rechte Niere mit Zyste. Linke Niere mit 4 mm Konkrement.', 'Zyste der linken Niere.'],
  ['ACI rechts mit 70 % Stenose. ACI links frei.', 'Stenose der ACI links.'],
]) assert.equal(sides({ findings, impression }).length, 1, `missed: ${findings} / ${impression}`);
// Known limits, on purpose: the same finding on both sides, a finding without a side, an unclear description.
for (const [findings, impression] of [
  ['Rechte Niere mit 3 cm Zyste. Linke Niere mit 5 mm Zyste.', 'Große Zyste der linken Niere.'],
  ['Rechte Niere mit Zyste. Linke Niere 10 cm. Weitere Zyste am Unterpol.', 'Zyste der linken Niere.'],
  ['Rechte Niere mit Raumforderung. Linke Niere inhomogen.', 'Raumforderung der linken Niere.'],
]) assert.deepEqual(quotes(sides({ findings, impression })), [], `ambiguous: ${findings} / ${impression}`);

// Full reports in different styles: no false alarm. Swapping one side word of the impression is often found, by far
// not always; the share only guards against a rule that silently stops working (measured: docs/modules/report-check.md).
const OTHER = { rechts: 'links', links: 'rechts', rechte: 'linke', linke: 'rechte', right: 'left', left: 'right' };
const swapWord = word => word.replace(/^(rechts|links|rechte|linke|right|left)/i, m => {
  const other = OTHER[m.toLowerCase()];
  return /^\p{Lu}/u.test(m) ? other[0].toUpperCase() + other.slice(1) : other;
});
let words = 0, noticed = 0;
for (const report of FULL_REPORTS) {
  assert.deepEqual(quotes(sides(report)), [], `false alarm: ${JSON.stringify(report)}`);
  for (const m of report.impression.matchAll(/(?<!\p{L})(?:rechts|links|rechte[nrsm]?|linke[nrsm]?|right|left)(?!\p{L})/giu)) {
    const impression = report.impression.slice(0, m.index) + swapWord(m[0]) + report.impression.slice(m.index + m[0].length);
    words++;
    if (sides({ ...report, impression }).length) noticed++;
  }
}
assert(noticed / words > 0.45, `swapped side words in full reports: ${noticed} of ${words}`);

/* Reports of the builders are consistent by construction, so every notice would be a false alarm. With the sides
   of the impression swapped, most single vascular lesions must be found. */
let seed = 20261223;
const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
const pick = list => list[Math.floor(random() * list.length)];
const swap = text => text.replace(/(?<!\p{L})(rechts|links)(?!\p{L})/gu, m => (m === 'rechts' ? 'links' : 'rechts'));
let reports = 0, swapped = 0, found = 0;
for (let i = 0; i < 700; i++) {
  const regions = Anatomy.regions.map(r => r.id).filter(() => random() < 0.25);
  if (!regions.length) continue;
  let state = Vascular.setRegions(Vascular.emptyState(), regions);
  if (random() < 0.5) state = Vascular.markNormal(state);
  let vessels = Anatomy.selectedVessels(regions).filter(() => random() < 0.12);
  if (random() < 0.5) vessels = vessels.slice(0, 1);
  for (const { id } of vessels) {
    state = Vascular.setStatus(state, id, 'abnormal');
    Object.assign(state.findings[id].lesions[0], { stenosis: pick(['mild', 'moderate', 'severe', 'occlusion']), position: pick(['', 'proximal', 'distal']), length: pick(['', '12']) });
  }
  const { befund, beurteilung } = Vascular.generate(state);
  if (!befund || !beurteilung) continue;
  reports++;
  assert.deepEqual(quotes(sides({ findings: befund, impression: beurteilung })), [], `false alarm: ${befund} / ${beurteilung}`);
  if (vessels.length === 1 && vessels[0].side && swap(beurteilung) !== beurteilung) {
    swapped++;
    if (sides({ findings: befund, impression: swap(beurteilung) }).length) found++;
  }
}
const value = (field, state) => {
  const options = (typeof field.options === 'function' ? field.options(state) : field.options) || [];
  if (field.type === 'select') return random() < 0.7 && options.length ? pick(options)[0] : '';
  if (field.type === 'multi') return options.filter(() => random() < 0.25).map(o => o[0]);
  if (field.type === 'number') return random() < 0.4 ? String(1 + Math.floor(random() * 20)) : '';
  if (field.type === 'bool') return random() < 0.3;
  if (field.type === 'list') return Array.from({ length: 1 + Math.floor(random() * 2) }, () => Object.fromEntries(field.fields.map(f => [f.key, value(f, state)])));
  return '';
};
for (const id of ['head', 'esophagram']) {
  for (let i = 0; i < 500; i++) {
    let state = State.empty(id);
    if (random() < 0.4) state = State.preset(id, state, 'normal');
    for (const category of Registry.get(id).categories) {
      if (random() > 0.25) continue;
      state.findings[category.id].status = 'abnormal';
      for (const field of category.fields) state.findings[category.id][field.key] = value(field, state);
    }
    state = State.sanitize(id, state);
    const { befund, beurteilung } = Generator.generate(id, state);
    if (!befund || !beurteilung) continue;
    reports++;
    assert.deepEqual(quotes(sides({ findings: befund, impression: beurteilung })), [], `false alarm: ${befund} / ${beurteilung}`);
  }
}
assert(reports > 1300, `enough reports: ${reports}`);
assert(swapped > 150 && found / swapped > 0.9, `swapped sides found: ${found} of ${swapped}`);

// Long texts stay fast enough to follow the corrections while typing.
{
  const text = 'Rundherd im rechten Oberlappen, Serie 3. Pleuraerguss links 2 cm. L4/5: Protrusion rechts.\n'.repeat(220);
  const start = Date.now();
  sides({ findings: text, impression: text });
  assert(Date.now() - start < 2000, 'time for 40,000 characters');
}

console.log(`Prüfung beim Kopieren: ${AGREE.length + REPORTS_AGREE.length} stimmige und ${CONFLICT.length + REPORTS_CONFLICT.length} widersprüchliche Beispiele, ${reports} Baukasten-Befunde und ${FULL_REPORTS.length} freie Befunde ohne Fehlalarm; vertauschte Seiten gefunden: Gefäße ${found} von ${swapped}, freie Befunde ${noticed} von ${words}`);
