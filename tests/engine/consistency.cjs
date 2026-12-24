'use strict';
// Comparison of findings and impression (src/core/consistency.js): what has to be found and, more often, what has to stay silent.
const assert = require('node:assert/strict');
const Consistency = require('../../src/core/consistency.js');
const plants = require('../helpers/planted-errors.cjs');

const sections = report => Object.entries(report).map(([id, text]) => ({ id, label: id, text }));
const run = (findings, impression) => Consistency.run(sections({ findings, impression }));
const say = list => list.map(n => `${n.type}: ${n.first.text} | ${n.second?.text}`).join('\n');

/* ---- Pairs: a new word or rule needs one that fits and one that does not ---- */

const AGREE = {
  number: [
    ['Rundherd im rechten Oberlappen 14 mm.', 'Rundherd rechter Oberlappen, 1,4 cm.'],
    ['Solider Rundherd im rechten Oberlappen 8 x 6 mm.', 'Rundherd im rechten Oberlappen, 7 mm.'], // the mean
    ['Rundherd im rechten Oberlappen 14 mm.', 'Rundherd im rechten Oberlappen, ca. 1,6 cm.'],
    ['Metastase im Lebersegment VI 18 mm, vormals 27 mm.', 'Lebermetastase, 27 mm auf 18 mm rückläufig.'],
    ['Glatt begrenzter Rundherd im Mittellappen. Rundherd im rechten Unterlappen 9 mm.', 'Rundherd Mittellappen, 6 mm.'], // measured in the impression only
    ['Rundherd im Oberlappen rechts 6 mm.', 'Rundherd im Oberlappen rechts. Bei Rundherden über 8 mm PET-CT.'],
    ['Abstand zur mesorektalen Faszie 3 mm. Tumor im Rektum 4,5 cm.', 'Rektumkarzinom, Faszie frei (3 mm).'], // a distance
    ['Lymphknoten axillär 15 mm und 17 mm.', 'Axilläre Lymphknoten bis 2 cm.'],
    ['Zyste rechte Niere 12 mm. Zyste linke Niere 23 mm.', 'Zyste der linken Niere, 23 mm.']
  ],
  level: [
    ['Fraktur LWK 1. BSV L4/5.', 'Fraktur LWK 1. BSV LWK 4/5.'], ['Fraktur des 12. Brustwirbelkörpers.', 'Fraktur BWK 12.'], ['Kompressionsfraktur Th12.', 'Fraktur BWK 12.'],
    ['Frakturen der Wirbelkörper LWK 1-3.', 'Fraktur LWK 2.'], ['Rippenfrakturen 4-8 links.', 'Fraktur der 5. und 6. Rippe links.'],
    ['BSV L4/5 mit Kontakt zur Wurzel L5.', 'BSV L4/5 mit Kompression der Nervenwurzel S1.'],
    ['Kompressionsfraktur in der unteren BWS. Hämangiom LWK 1.', 'Fraktur BWK 11.'], // a level given in the impression only
    ['Fraktur LWK 1. T2-hyperintenses Ödem.', 'Fraktur LWK 1, Ödem T1-hypointens. Tumorstadium T3.'],
    ['Metastase Segment II und IVa.', 'Metastasen in Segment II und IV.']
  ],
  position: [
    ['Distale Radiusfraktur, Fraktur des Processus styloideus ulnae.', 'Distale Unterarmfraktur.'], ['Fraktur des Radiuskopfes.', 'Proximale Radiusfraktur.'],
    ['Rundherd linker Oberlappen. Atelektase im linken Unterlappen.', 'Rundherd links. Dystelektase im linken Unterlappen.'],
    ['Rundherd im rechten Oberlappen und im rechten Unterlappen.', 'Rundherd im rechten Unterlappen.'],
    ['Streifige Verdichtung im rechten Unterlappen. Rundherd im rechten Oberlappen.', 'Raumforderung im rechten Unterlappen.'],
    ['Innenmeniskus: Riss im Hinterhorn. Außenmeniskus: Riss im Vorderhorn.', 'Riss des Außenmeniskus.'], ['Karzinom des Sigmas. Colon ascendens unauffällig.', 'Sigmakarzinom.']
  ],
  negation: [
    ['Kein Pleuraerguss.', 'Kein Erguss.'], ['Pleuraerguss rechts. Links kein Erguss.', 'Kein Pleuraerguss links.'], ['Kein Gelenkerguss.', 'Kleiner Pleuraerguss.'],
    ['Kein Pleuraerguss. Randwinkel links verschattet.', 'Kleiner Pleuraerguss links.'], ['Keine Fraktur der Querfortsätze. Deckplattenimpression LWK 1.', 'Fraktur LWK 1.'],
    ['Verheilte Klavikulafraktur links.', 'Keine Fraktur.'], ['Zustand nach Osteosynthese einer Radiusfraktur.', 'Keine Fraktur.'], ['Rippenfraktur links.', 'Rippenfraktur links. Keine weitere Fraktur.'],
    ['Kein Infiltrat rechts. Verschattung links basal.', 'Pneumonie links.'], ['Kein Pneumothorax.', 'Kein Pneumothorax nach Punktion eines Pleuraergusses.'],
    ['Keine Füllungsdefekte in den Pulmonalarterien.', 'Keine Lungenembolie.'], ['Wandständiger Thrombus im Aneurysma, Beckenvenen frei.', 'Keine Beinvenenthrombose.'],
    ['Kein Pneumothorax.', 'Pneumothorax möglich.'], ['Kein sicherer Bandscheibenvorfall.', 'V. a. Bandscheibenvorfall.'], ['Konsolidierte Rippenfraktur.', 'Keine akute Traumafolge.'],
    ['Deutlich rückläufiger Pleuraerguss rechts, nicht mehr abgrenzbar.', 'Kein Pleuraerguss.']
  ],
  course: [
    ['Metastase Segment II 12 mm (VU 15 mm). Metastase Segment VI 22 mm (VU 18 mm).', 'Progrediente Lebermetastasen.'],
    ['Metastase Segment II 12 mm (VU 15 mm). Weitere Metastasen im rechten Lappen.', 'Progrediente Lebermetastasen.'], ['Milz 13 cm, vormals 12 cm.', 'Milz unverändert.'],
    ['Rundherd im rechten Oberlappen 14 mm, vormals 13 mm.', 'Rundherd rechter Oberlappen weitgehend unverändert.'], ['Erguss rechts zunehmend. ZVK unverändert.', 'Zunehmender Erguss rechts, sonst unverändert.']
  ],
  size: [
    ['Nebenmilz 12 mm. Milz 11 cm.', ''], ['Niere rechts: Parenchymbreite 15 mm. Nierenbecken 12 mm.', ''], ['Milzvene 9 mm. Leber: DHC 6 mm. Pfortader 12 mm.', ''], ['Leber: Zyste 8 mm.', ''],
    ['Aortenaneurysma 52 mm. Prothese 65 cm lang.', ''], ['Thrombus langstreckig 25 cm in der V. femoralis.', ''], ['Aortenwand 3 mm. Aorta abdominalis 19 mm.', ''], ['Milz 24 cm. Leber 21 cm.', '']
  ]
};
const CONFLICT = {
  number: [
    ['Zyste am Unterpol der linken Niere mit 23 mm Durchmesser.', 'Zyste der linken Niere mit 32 mm.', '32 mm', '23 mm'],
    ['Infrarenales Aortenaneurysma 48 x 46 mm (VU 44 mm).', 'Infrarenales Aortenaneurysma, aktuell 8,4 cm.', '8,4 cm', '48 x 46 mm'],
    ['Raumforderung im linken Kleinhirnbrückenwinkel, 23 x 18 mm.', 'Vestibularisschwannom links, 40 mm.', '40 mm', '23 x 18 mm'], // another name for it
    ['Aneurysmasack 58 mm, in der VU 64 mm.', 'Aneurysmasack 58 mm, zuvor 110 mm.', '110 mm', '64 mm'],
    ['Lymphknoten Level II rechts 18 mm, links 21 mm.', 'Lymphknoten beidseits bis 37 mm.', '37 mm', '18 mm']
  ],
  level: [
    ['Deckplattenimpressionsfraktur von LWK 1.', 'Fraktur von LWK 3.', 'Fraktur von LWK 3', 'Deckplattenimpressionsfraktur von LWK 1'],
    ['Fraktur des 12. Brustwirbelkörpers.', 'Fraktur BWK 11.', 'Fraktur BWK 11', 'Fraktur des 12. Brustwirbelkörpers'],
    ['L3/4: regelrecht.\nL4/5: Bandscheibenvorfall links.', 'BSV L3/4 links.', 'BSV L3/4', 'L4/5: Bandscheibenvorfall links'],
    ['Metastase Segment VII 22 mm.', 'Metastase Segment III.', 'Metastase Segment III', 'Metastase Segment VII'], ['Fraktur der 5. Rippe links.', 'Fraktur der 8. Rippe links.', 'Fraktur der 8. Rippe', 'Fraktur der 5. Rippe'],
    ['Frische Fraktur MFK 5.', 'Fraktur MFK 3.', 'Fraktur MFK 3', 'Fraktur MFK 5'], ['Osteolyse BWK 9.', 'Ossäre Metastase BWK 7.', 'Metastase BWK 7', 'Osteolyse BWK 9'],
    ['Fraktur LWK 1. Fraktur des distalen Radius.', 'Fraktur LWK 3. Fraktur des distalen Radius.', 'Fraktur LWK 3', 'Fraktur LWK 1']
  ],
  position: [
    ['Fraktur des distalen Radius rechts.', 'Fraktur des proximalen Radius rechts.', 'Fraktur des proximalen Radius rechts', 'Fraktur des distalen Radius rechts'],
    ['Fraktur LWK 1. Fraktur des distalen Radius.', 'Fraktur LWK 1. Fraktur des proximalen Radius.', 'Fraktur des proximalen Radius', 'Fraktur des distalen Radius'],
    ['Rundherd im rechten Unterlappen. Oberlappen beidseits frei.', 'Rundherd im rechten Oberlappen.', 'Rundherd im rechten Oberlappen', 'Rundherd im rechten Unterlappen'],
    ['Innenmeniskus mit Riss im Hinterhorn. Außenmeniskus regelrecht.', 'Außenmeniskusriss.', 'Außenmeniskusriss', 'Innenmeniskus mit Riss im Hinterhorn'],
    ['Stenose der ACI links 80 %. ACE frei.', 'Hochgradige Stenose der ACE links.', 'Hochgradige Stenose der ACE links', 'Stenose der ACI links 80 %'],
    ['Raumforderung am Oberpol der rechten Niere.', 'Raumforderung am Unterpol der rechten Niere.', 'Raumforderung am Unterpol der rechten Niere', 'Raumforderung am Oberpol der rechten Niere']
  ],
  negation: [
    ['Flächige Verschattung im rechten Unterfeld. Kein Pleuraerguss.', 'Pneumonie mit begleitendem Pleuraerguss rechts.', 'Pleuraerguss', 'Kein Pleuraerguss'],
    ['Pleuraerguss rechts 3 cm.', 'Kein Pleuraerguss.', 'Kein Pleuraerguss', 'Pleuraerguss rechts 3 cm'], ['Fraktur LWK 1. Sakrum ohne Fraktur.', 'Keine Fraktur.', 'Keine Fraktur', 'Fraktur LWK 1'],
    ['Thromben in der rechten Pulmonalarterie.', 'Keine Lungenembolie.', 'Keine Lungenembolie', 'Thromben in der rechten Pulmonalarterie'], ['V. poplitea thrombosiert.', 'Keine tiefe Beinvenenthrombose.', 'Keine tiefe Beinvenenthrombose', 'V. poplitea thrombosiert'],
    ['Apikaler Pneumothorax rechts.', 'Kein Nachweis einer akuten Traumafolge.', 'Kein Nachweis einer akuten Traumafolge', 'Apikaler Pneumothorax rechts'], ['Rippenfraktur links.', 'Unauffälliger Befund.', 'Unauffälliger Befund', 'Rippenfraktur links'],
    ['Kein Bandscheibenvorfall.', 'Bandscheibenvorfall L4/5.', 'Bandscheibenvorfall', 'Kein Bandscheibenvorfall']
  ],
  course: [
    ['Metastase im Lebersegment VI aktuell 18 mm, vormals 27 mm.', 'Größenzunahme der Lebermetastase.', 'Größenzunahme der Lebermetastase', 'Metastase im Lebersegment VI aktuell 18 mm, vormals 27 mm'],
    ['Pleuraerguss rechts rückläufig.', 'Zunehmender Pleuraerguss rechts.', 'Zunehmender Pleuraerguss', 'Pleuraerguss rechts rückläufig'],
    ['Zervikal 9 mm (VU 24 mm), axillär 8 mm (VU 17 mm).', 'Progredienz aller Lymphommanifestationen.', 'Progredienz aller Lymphommanifestationen', 'Zervikal 9 mm (VU 24 mm), axillär 8 mm (VU 17 mm)']
  ],
  size: [
    ['Infrarenales Aneurysma der Aorta abdominalis mit einem Durchmesser von 52 cm.', '', 'Infrarenales Aneurysma der Aorta abdominalis mit einem Durchmesser von 52 cm'], ['Milz 12 mm.', '', 'Milz 12 mm'],
    ['Rundherd im linken Oberlappen 80 cm.', '', 'Rundherd im linken Oberlappen 80 cm'], ['Nierenstein rechts 60 cm.', '', 'Nierenstein rechts 60 cm']
  ]
};
let agree = 0, conflict = 0;
for (const pairs of Object.values(AGREE)) for (const [findings, impression] of pairs) { agree++; assert.equal(say(run(findings, impression)), '', findings + ' | ' + impression); }
for (const [type, pairs] of Object.entries(CONFLICT)) for (const [findings, impression, first, second] of pairs) {
  conflict++;
  const found = run(findings, impression);
  assert.deepEqual(found.map(n => [n.type, n.first.text, n.second?.text]), [[type, first, second]], findings + ' | ' + impression);
  // The places are exact, so that a click selects the text.
  for (const p of [found[0].first, found[0].second].filter(Boolean)) {
    const quote = { findings, impression }[p.sectionId].slice(p.start, p.end).replace(/\s+/g, ' ');
    assert.ok(p.text.endsWith(quote) || p.text.includes(quote), quote + ' in ' + p.text);
  }
}

/* ---- Other sections and forms ---- */

assert.deepEqual(Consistency.run([]), []);
assert.deepEqual(run('', 'Fraktur LWK 1.'), []);
assert.deepEqual(run('Fraktur [[Höhe]].', 'Fraktur LWK 1.'), []);
// Indication and prior report are not compared.
assert.deepEqual(Consistency.run(sections({ indication: 'Fraktur LWK 3?', findings: 'Fraktur LWK 1.', impression: 'Fraktur LWK 1.', comparison: 'Pleuraerguss rechts.' })), []);
// One text field with headings.
assert.equal(say(Consistency.run([{ id: 'freestyle', label: 'Freitext', text: 'Befund:\nFraktur von LWK 1.\n\nBeurteilung:\nFraktur von LWK 3.' }])), 'level: Fraktur von LWK 3 | Fraktur von LWK 1');
// English
assert.equal(say(run('Fracture of the distal radius. No pleural effusion.', 'Pleural effusion.')), 'negation: Pleural effusion | No pleural effusion');

/* ---- Whole reports without a contradiction ---- */

const free = [...require('../helpers/check-reports.cjs'), ...require('../helpers/consistency-reports.cjs')];
for (const report of free) assert.equal(say(Consistency.run(sections(report))), '', report.impression);
let built = 0;
for (const { befund, beurteilung } of require('../helpers/builder-reports.cjs')()) { built++; assert.equal(say(run(befund, beurteilung)), '', befund + ' | ' + beurteilung); }
// The skeleton and chest builders write one text without an impression: only the sizes can be checked.
const State = require('../../src/builders/state.js'), Registry = require('../../src/builders/registry.js'), Generator = require('../../src/builders/generator.js');
let single = 0;
for (const region of Registry.get('skeleton').regions) for (const category of Registry.get('skeleton').categories) for (const list of category.fields.filter(f => f.type === 'list')) for (const size of ['1', '45']) {
  const state = State.switchRegion(State.empty('skeleton'), region.id);
  state.context.side = 'right';
  for (const field of list.fields.filter(f => f.type === 'select')) for (const [option] of State.options(field, state)) {
    const item = { ...State.defaults(list.fields), [field.key]: option, ...Object.fromEntries(list.fields.filter(f => f.type === 'number').map(f => [f.key, size])) };
    state.findings[category.id] = { ...State.finding(category), status: 'abnormal', [list.key]: [item] };
    const { befund } = Generator.generate('skeleton', State.sanitize('skeleton', state));
    single++;
    assert.equal(say(run(befund, '')), '', befund);
  }
}
const Chest = require('../../src/chest/state.js'), ChestText = require('../../src/chest/generator.js'), { deviceTypes, presets } = require('../../src/chest/definition.js');
const chest = [...presets.map(([id]) => Chest.preset(Chest.empty(), id)), ...deviceTypes.flatMap(([type]) => ['1', '4', '12'].map(distance => {
  const state = Chest.empty();
  state.findings.devices.items.push({ ...Chest.device(type), distance, side: 'right' });
  state.findings.devices.status = 'abnormal';
  return state;
}))];
for (const state of chest) { const { text } = ChestText.generate(state, {}); single++; assert.equal(say(run(text, '')), '', text); }

const answers = require('../helpers/ai-reports.cjs').map(r => [r.id, Consistency.run(sections(r.sections)).map(n => n.type).join()]);
assert.deepEqual(answers, [['side', ''], ['number', 'number'], ['negation', 'negation'], ['unit', 'size'], ['level', 'level'], ['course', 'course'], ['missing', 'negation'], ['anatomy', 'position'],
  ['clean-chest', ''], ['clean-head', ''], ['clean-knee', ''], ['clean-nodule', '']]);

/* ---- One planted error per copy of a free report. Not all can be found; fewer than before means a rule got lost. ---- */

const least = { number: 60, level: 23, position: 30, negation: 49, course: 16 }, result = {};
for (const [kind, plant] of Object.entries(plants)) {
  let found = 0, all = 0;
  for (const report of free) for (const [at, old, text] of plant(report)) {
    all++;
    const impression = report.impression.slice(0, at) + text + report.impression.slice(at + old.length);
    if (Consistency.run(sections({ ...report, impression })).some(n => n.type === kind)) found++;
  }
  result[kind] = `${found} von ${all}`;
  assert.ok(found >= least[kind], `${kind}: ${result[kind]}`);
}

/* ---- Speed: the notice follows every key while it is open ---- */

const long = free.slice(0, 54).map(r => r.findings).join(' ').repeat(3).slice(0, 36000), started = Date.now();
run(long, free.slice(0, 20).map(r => r.impression).join(' ').slice(0, 4000));
assert.ok(Date.now() - started < 4000, `40,000 characters took ${Date.now() - started} ms`);

console.log(`Befund und Beurteilung: ${agree} stimmige und ${conflict} widersprüchliche Beispiele, ${free.length} freie und ${built + single} Baukasten-Befunde ohne Fehlalarm; eingebaute Fehler gefunden: Maße ${result.number}, Höhe ${result.level}, Lage ${result.position}, Verneinung ${result.negation}, Verlauf ${result.course}.`);
