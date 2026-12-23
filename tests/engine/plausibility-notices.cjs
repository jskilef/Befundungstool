'use strict';
// Notices about details that do not fit together (medical audit 2026-12-23, M05 to M14). They never block the
// transfer and never enter the report. Every rule has an example that triggers it and one that must not.
const assert = require('node:assert/strict');
const builders = '../../src/builders/';
const Registry = require(builders + 'registry');
const State = require(builders + 'state');
const Generator = require(builders + 'generator');
const Persistence = require(builders + 'persistence');
const ChestState = require('../../src/chest/state');
const ChestValidation = require('../../src/chest/validation');
const ChestGenerator = require('../../src/chest/generator');
const Anatomy = require('../../src/mra/anatomy');
const Vessels = require('../../src/mra/engine');

let passed = 0;
const test = (name, run) => { run(); passed++; console.log('✓ ' + name); };
const listed = (notices, pattern, what) => assert(notices.some(n => pattern.test(n)), what + '\n' + notices.join('\n'));
const silent = (notices, pattern, what) => assert(!notices.some(n => pattern.test(n)), what + '\n' + notices.join('\n'));

/** Report of a shared builder; `findings` = { category: values or list of items }. */
function report(id, findings, options = {}) {
  let state = State.empty(id);
  if (options.region) state = State.switchRegion(state, options.region);
  if (id === 'skeleton') state.context.side = options.side || 'right';
  if (options.mode) state.mode = options.mode;
  if (options.normal) state = State.preset(id, state, 'normal');
  for (const [key, values] of Object.entries(findings)) {
    const category = Registry.get(id).categories.find(c => c.id === key);
    const list = category.fields.find(f => f.type === 'list');
    state.findings[key] = {
      ...State.finding(category), status: 'abnormal',
      ...(Array.isArray(values) ? { items: values.map(v => ({ ...State.defaults(list.fields), ...v })) } : values)
    };
  }
  const result = Generator.generate(id, state);
  assert.deepEqual(result.errors, []);
  return { text: result.befund, notices: result.warnings, state };
}
const fieldOf = (id, category, key) => Registry.get(id).categories.find(c => c.id === category).fields.find(f => f.type === 'list').fields.find(f => f.key === key);
const offered = (id, category, key, item, state) => {
  const field = fieldOf(id, category, key), all = State.options(field, state);
  return (field.displayOptions ? field.displayOptions(item, state, all) : all).map(o => o[0]);
};

test('Ösophagus: jede Einengung kürzt den Passagesatz und behält die Motilität (M05)', () => {
  const free = report('esophagram', {}, { normal: true });
  assert.match(free.text, /ungehinderte Kontrastmittelpassage/);
  for (const degree of ['mild', 'moderate', 'severe']) {
    const narrow = report('esophagram', { stenosis: [{ degree, location: 'middle' }] }, { normal: true });
    assert(!/ungehinderte Kontrastmittelpassage/.test(narrow.text), degree);
    assert.match(narrow.text, /Regelrechte Ösophagusmotilität\./);
    listed(narrow.notices, /^Motilität und Passage: Normaltext gekürzt auf „Regelrechte Ösophagusmotilität\.“ \(Einengung\)\.$/, degree);
  }
  // The junction that was operated on: only a stenosis there contradicts its passage sentence.
  const junction = /Regelrechte Kontrastmittelpassage am gastroösophagealen Übergang/;
  assert(!junction.test(report('esophagram', { stenosis: [{ degree: 'moderate', location: 'gej' }] }, { normal: true, mode: 'poem' }).text));
  assert.match(report('esophagram', { stenosis: [{ degree: 'moderate', location: 'upper' }] }, { normal: true, mode: 'poem' }).text, junction);
});

test('Ösophagus: Stenosemaße und Divertikel gegen ihre eigenen Angaben (M05, M11)', () => {
  const stenosis = values => report('esophagram', { stenosis: [{ degree: 'severe', location: 'lower', ...values }] }).notices;
  listed(stenosis({ diameter: '25' }), /Hochgradige Stenose bei einem minimalen Lumendurchmesser von 25 mm/, '25 mm');
  assert.deepEqual(stenosis({ diameter: '6' }), []);
  listed(stenosis({ length: '150', morphology: ['short'] }), /kurzstreckig/, 'kurz 150');
  listed(stenosis({ length: '10', morphology: ['long'] }), /langstreckig/, 'lang 10');
  assert.deepEqual(stenosis({ length: '15', morphology: ['short'] }), []);
  assert.deepEqual(stenosis({ length: '60', morphology: ['long'] }), []);
  const diverticulum = values => report('esophagram', { diverticula: [values] }).notices;
  listed(diverticulum({ type: 'zenker', location: 'lower' }), /Zenker-Divertikel: Lokalisation „Unteres Drittel“/, 'Zenker');
  assert.deepEqual(diverticulum({ type: 'zenker', location: 'pharynx' }), []);
  assert.deepEqual(diverticulum({ type: 'epiphrenic', location: 'lower' }), []);
  assert.deepEqual(diverticulum({ type: 'traction', location: 'middle' }), []);
  listed(diverticulum({ type: 'zenker', location: 'pharynx', retention: 'severe', emptying: 'normal' }), /widersprechen sich/, 'Retention');
  assert.deepEqual(diverticulum({ type: 'zenker', location: 'pharynx', retention: 'severe', emptying: 'delayed' }), []);
});

test('Skelett: Gelenkersatz, Erosionen und Kalktendinopathie verdrängen unpassende Normalsätze (M06)', () => {
  const cases = [
    ['hip', { specific: [{ type: 'hipProsthesis' }] }, /Erhaltene Gelenkspalten|Keine degenerativen/, /Keine Fraktur/],
    ['knee', { implants: [{ material: ['prosthesis'], position: 'normal' }] }, /Erhaltene Gelenkspalten|Keine degenerativen/, /Unauffällige Weichteile/],
    ['hand', { specific: [{ type: 'erosion', location: 'MCP II' }] }, /Regelrechte Knochenstruktur/, /Erhaltene Gelenkspalten/],
    ['shoulder', { specific: [{ type: 'calcificTendinitis' }] }, /Unauffällige Weichteile/, /Regelrechte Knochenstruktur/],
    ['wrist', { fractures: [{ type: 'fresh', kind: 'radius', shortening: '6' }] }, /Regelrechte knöcherne Stellung/, /Erhaltene Gelenkspalten/]
  ];
  for (const [region, findings, gone, kept] of cases) {
    const { text } = report('skeleton', findings, { region, normal: true });
    assert(!gone.test(text), region + ': ' + text);
    assert.match(text, kept);
  }
  // Severity decides about the joint space.
  const knee = severity => report('skeleton', { specific: [{ type: 'medialArthrosis', severity }] }, { region: 'knee', normal: true }).text;
  assert.match(knee('mild'), /Erhaltene Gelenkspalten/);
  assert(!/Erhaltene Gelenkspalten/.test(knee('severe')));
  // "Keine Luxation." is only left where the normal sentence contains it.
  const plate = region => report('skeleton', { implants: [{ material: ['prosthesis'], position: 'abnormal' }] }, { region, normal: true }).text;
  assert.match(plate('knee'), /Keine Luxation\./);
  assert(!/Luxation/.test(plate('femur')));
});

test('Skelett: Seite, Gelenkersatz mit Arthrose und Atlas (M06, M11)', () => {
  const wrist = side => report('skeleton', { fractures: [{ type: 'fresh', kind: 'radius', side }] }, { region: 'wrist' }).notices;
  listed(wrist('left'), /Seite des Befundes \(links\) weicht von der untersuchten Seite \(rechts\) ab/, 'Seite');
  assert.deepEqual(wrist('right'), []);
  assert.deepEqual(wrist(''), []);
  const hip = side => report('skeleton', { specific: [{ type: 'hipProsthesis', side: 'right' }, { type: 'coxarthrosis', side }] }, { region: 'hip', side: 'bilateral' }).notices;
  listed(hip('right'), /Hüft-TEP und Coxarthrose auf derselben Seite/, 'TEP');
  silent(hip('left'), /auf derselben Seite/, 'Gegenseite');
  const cervical = values => report('skeleton', { fractures: [{ type: 'fresh', ...values }] }, { region: 'cervical' });
  listed(cervical({ kind: 'vertebra', segment: 'C1' }).notices, /Der Atlas \(C1\) hat keinen Wirbelkörper/, 'C1');
  assert.deepEqual(cervical({ kind: 'vertebra', segment: 'C2' }).notices, []);
  assert.match(cervical({ kind: 'other', bone: 'Atlas' }).text, /des Atlas/);
});

test('Wirbelsäule: Bewegungssegmente, Richtung und Cobb-Winkel (M12)', () => {
  const spine = (values, region = 'lumbar') => report('skeleton', { spine: [values] }, { region });
  const lumbar = spine({ type: 'disc', segment: 'L4/5' }).state, cervical = spine({ type: 'disc', segment: 'C5/6' }, 'cervical').state;
  assert(offered('skeleton', 'spine', 'segment', { type: 'disc' }, lumbar).every(s => s.includes('/')));
  assert(offered('skeleton', 'spine', 'segment', { type: 'disc' }, lumbar).includes('L5/S1'));
  assert(!offered('skeleton', 'spine', 'segment', { type: 'disc' }, cervical).includes('C1/2'), 'keine Bandscheibe C1/2');
  assert(offered('skeleton', 'spine', 'segment', { type: 'facet' }, cervical).includes('C1/2'));
  assert(offered('skeleton', 'spine', 'segment', { type: 'height' }, lumbar).every(s => !s.includes('/')));
  assert(!offered('skeleton', 'spine', 'segment', { type: 'height' }, cervical).includes('C1'));
  assert.deepEqual(offered('skeleton', 'spine', 'direction', { type: 'scoliosis' }, lumbar), ['right', 'left']);
  assert.deepEqual(offered('skeleton', 'spine', 'direction', { type: 'listhesis' }, lumbar), ['anterior']);
  assert.deepEqual(offered('skeleton', 'spine', 'direction', { type: 'retro' }, lumbar), ['posterior']);

  const segment = spine({ type: 'disc', segment: 'L4/5' });
  assert.match(segment.text, /Osteochondrose L4\/5/);
  assert.deepEqual(segment.notices, []);
  // A level stored before the segments existed stays in the text and is only pointed out.
  const old = spine({ type: 'disc', segment: 'L4' });
  assert.match(old.text, /Osteochondrose L4\./);
  listed(old.notices, /Osteochondrose L4: bitte ein Bewegungssegment/, 'L4');

  const curve = spine({ type: 'scoliosis', segment: 'L3', direction: 'left', cobb: '24' });
  assert.match(curve.text, /Skoliose L3 \(linkskonvex\) mit einem Cobb-Winkel von 24°\./);
  assert.deepEqual(curve.notices, []);
  listed(spine({ type: 'scoliosis', segment: 'L3', cobb: '6' }).notices, /10°/, 'Cobb 6');
  listed(spine({ type: 'scoliosis', segment: 'L3', extent: '25' }).notices, /Cobb-Winkel in Grad/, 'mm');
  assert.match(spine({ type: 'scoliosis', segment: 'L3', extent: '25' }).text, /25 mm/);
  listed(spine({ type: 'retro', segment: 'L4/5', direction: 'anterior' }).notices, /Richtung „Nach ventral“/, 'Retrolisthesis');
  assert.deepEqual(spine({ type: 'listhesis', segment: 'L4/5', direction: 'anterior', extent: '6' }).notices, []);
});

test('Gespeicherte Befunde ohne das neue Feld „Cobb-Winkel“ bleiben gültig, fremde Felder nicht', () => {
  const { state } = report('skeleton', { spine: [{ type: 'scoliosis', segment: 'L3' }] }, { region: 'lumbar' });
  const favorites = change => {
    const stored = State.snapshot('skeleton', state), item = stored.findings.spine.items[0];
    delete item.cobb;
    change(item);
    return { ...Persistence.empty(), skeleton: [{ id: 'a', name: 'Skoliose', snapshot: stored }] };
  };
  assert(Persistence.valid(favorites(() => {})), 'alter Stand');
  assert(!Persistence.valid(favorites(item => { item.unknown = 'x'; })), 'unbekanntes Feld');
  assert(!Persistence.valid(favorites(item => { item.type = 'x'; })), 'unbekannter Wert');
});

test('Kopf-CT: Lokalisationen, die ein Befundtyp nicht haben kann (M11)', () => {
  const head = (category, values) => report('head', { [category]: [{ side: 'right', ...values }] });
  const cases = [
    ['hemorrhage', 'subdural', 'thalamus', 'tentorial'],
    ['hemorrhage', 'epidural', 'cisterns', 'temporal'],
    ['hemorrhage', 'subarachnoid', 'thalamus', 'sulci'],
    ['hemorrhage', 'intracerebral', 'sulci', 'basalganglia'],
    ['mass', 'extra', 'thalamus', 'frontal'],
    ['extraaxial', 'hygroma', 'basalganglia', 'frontal']
  ];
  for (const [category, type, wrong, right] of cases) {
    listed(head(category, { type, location: wrong }).notices, /Lokalisation „.+“ passt nicht zum Befundtyp/, type + ' ' + wrong);
    assert.deepEqual(head(category, { type, location: right }).notices, [], type + ' ' + right);
    const { state } = head(category, { type, location: right });
    const places = offered('head', category, 'location', { type }, state);
    assert(!places.includes(wrong) && places.includes(right), type);
  }
});

test('Kopf-CT: Mittellinie, Hirnödem, Hydrozephalus und ASPECTS (M11, M14)', () => {
  const shift = shiftDirection => report('head', {
    hemorrhage: [{ type: 'subdural', side: 'right', location: 'parietal', massEffect: 'severe' }], csf: { shiftDirection, shiftMm: '9' }
  }).notices;
  listed(shift('right'), /Mittellinienverlagerung nach rechts/, 'zur Blutung');
  assert.deepEqual(shift('left'), []);

  const edema = values => report('head', { parenchyma: { features: ['edema'], ...values } }, { normal: true }).text;
  assert(!/Nicht erweiterte innere und äußere Liquorräume/.test(edema({})), 'generalisiert');
  assert.match(edema({ side: 'left', location: ['subcortical'] }), /Nicht erweiterte innere und äußere Liquorräume/);

  const csf = values => report('head', { csf: values }).notices;
  listed(csf({ inner: 'compressed', features: ['hydrocephalus'] }), /Hydrozephalus passt nicht zu „Komprimiert“/, 'komprimiert');
  listed(csf({ inner: 'age', features: ['hydrocephalus', 'transependymal'] }), /passen nicht zu „Altersentsprechend“/, 'altersentsprechend');
  assert.deepEqual(csf({ inner: 'wide', features: ['hydrocephalus'] }), []);

  const age = features => report('head', { parenchyma: { features } }).notices;
  listed(age(['age', 'edema']), /Hirnparenchym „Altersentsprechend“/, 'Ödem');
  assert.deepEqual(age(['age', 'microangiopathy']), []);

  const aspects = (side, territory) => {
    const { state } = report('head', { ischemia: [{ type: 'hypodensity', side: 'right', territory }] });
    state.findings.aspects.status = 'abnormal';
    for (const region of Object.keys(state.findings.aspects[side])) state.findings.aspects[side][region] = 'normal';
    return Generator.generate('head', state).warnings;
  };
  listed(aspects('right', 'mca'), /ASPECTS/, 'gleiche Seite');
  silent(aspects('left', 'mca'), /ASPECTS.*10/, 'Gegenseite');
  silent(aspects('right', 'pca'), /ASPECTS.*10/, 'anderes Stromgebiet');
});

/** Notices and text of the chest builder. */
function chest(change, normal = false) {
  let state = ChestState.empty();
  if (normal) state = ChestState.preset(state, 'normal');
  change(state.findings, state);
  const result = ChestValidation.validate(state);
  return { notices: result.warnings, errors: result.errors, text: ChestGenerator.generate(state).text };
}

test('Thorax: Spannungszeichen gegen Mediastinum und Zwerchfell (M08)', () => {
  const tension = (side, change = () => {}) => chest(f => {
    f.pleura.status = 'abnormal';
    f.pleura.pneumothoraces[side] = { ...f.pleura.pneumothoraces[side], extent: 'extensive', tension: 'yes' };
    change(f);
  });
  const shifted = width => f => { f.mediastinum.status = 'abnormal'; f.mediastinum.width = width; };
  const flagged = tension('right', shifted('right'));
  listed(flagged.notices, /Pneumothorax rechts mit Spannungshinweisen.*Mediastinum nach rechts verlagert/, 'gleiche Seite');
  assert.deepEqual(flagged.errors, []);
  assert(!/zu erwarten/.test(flagged.text));
  silent(tension('right', shifted('left')).notices, /Spannungshinweisen/, 'Gegenseite');
  silent(tension('left', shifted('right')).notices, /Spannungshinweisen/, 'links');
  silent(tension('right').notices, /Spannungshinweisen/, 'Mediastinum nicht beurteilt');
  const flat = f => { f.diaphragm.status = 'normal'; f.diaphragm.position = 'normal'; };
  listed(tension('right', flat).notices, /Zwerchfellstellung regelrecht/, 'Zwerchfell');
  const quiet = chest(f => { f.pleura.status = 'abnormal'; f.pleura.pneumothoraces.right.extent = 'small'; shifted('right')(f); });
  silent(quiet.notices, /Spannungshinweisen/, 'ohne Spannung');
});

test('Thorax: nicht mehr nachweisbare Zeichen stützen kein interstitielles Ödem (M09)', () => {
  const suggestions = courses => {
    const state = ChestState.empty(), v = state.findings.vessels;
    state.comparison.available = true;
    Object.assign(v, { status: 'abnormal', congestion: 'mild', signs: ['kerley', 'interstitial'], featureCourses: courses });
    return JSON.stringify(ChestValidation.suggestions(state));
  };
  assert.match(suggestions({}), /interstitialEdema/);
  assert(!/interstitialEdema/.test(suggestions({ 'signs:kerley': 'resolved' })));
  assert(!/interstitialEdema/.test(suggestions({ 'signs:interstitial': 'resolved' })));
  assert.match(suggestions({ 'signs:kerley': 'improved' }), /interstitialEdema/);
});

test('Thorax: Tubusabstand, PICC-Zugang und Kerley-B-Linien (M10, M11, M14)', () => {
  const device = (type, values) => chest(f => { f.devices.status = 'abnormal'; f.devices.items = [{ ...ChestState.device(type), ...values }]; });
  for (const [distance, position, expected] of [['1', 'normal', true], ['1,5', 'normal', true], ['7.5', 'normal', true], ['2', 'normal', false], ['4', 'normal', false], ['7', 'normal', false], ['', 'normal', false], ['1', 'high', false]]) {
    const result = device('ett', { distance, position, carinaRelation: 'above' });
    assert.equal(result.notices.some(n => /Tubusspitze/.test(n)), expected, distance + ' ' + position);
    if (expected) assert.deepEqual(result.errors, []);
  }
  for (const [route, expected] of [['jugular', true], ['subclavian', true], ['', false]]) {
    assert.equal(device('picc', { route, tip: 'svc' }).notices.some(n => /^PICC: /.test(n)), expected, route);
  }
  silent(device('cvc', { route: 'jugular', tip: 'svc' }).notices, /PICC/, 'ZVK');

  const kerley = values => chest(f => Object.assign(f.vessels, { status: 'abnormal', signs: ['kerley'], ...values }), true);
  const alone = kerley({ congestion: '' });
  listed(alone.notices, /^Kerley-B-Linien ohne Angabe/, 'ohne Stauung');
  assert(!/Regelrechte pulmonale Gefäßzeichnung/.test(alone.text));
  silent(kerley({ congestion: 'mild' }).notices, /^Kerley-B-Linien/, 'mit Stauung');
});

const segment = (state, id, lesions, devices = []) => {
  const next = Vessels.setStatus(state, id, 'abnormal');
  next.findings[id].lesions = lesions.map(l => ({ ...Vessels.newLesion(), ...l }));
  next.findings[id].devices = devices.map(d => ({ ...Vessels.newDevice(), ...d }));
  return next;
};
const vessels = (regions, change, normal = false) => {
  let state = Vessels.setRegions(Vessels.emptyState(), regions);
  if (normal) state = Vessels.markNormal(state);
  return Vessels.generate(change(state));
};

test('Gefäße: Verschluss, Stent und Rekonstitution (M07)', () => {
  const sfa = 'femoral-superficial-r';
  const stent = (lesion, device) => vessels(['thigh'], s => segment(s, sfa, [{ stenosis: 'occlusion', ...lesion }], [{ kind: 'stent', patency: 'patent', ...device }]));
  const same = stent({}, {});
  listed(same.notices, /Verschluss und regelrecht durchgängiger Stent/, 'ohne Abschnitt');
  assert.deepEqual(same.issues, []);
  assert(!/bitte/.test(same.befund + same.beurteilung));
  listed(stent({ position: 'proximal' }, { position: 'proximal' }).notices, /Stent/, 'gleicher Abschnitt');
  assert.deepEqual(stent({ position: 'proximal' }, { position: 'distal' }).notices, []);
  assert.deepEqual(vessels(['thigh'], s => segment(s, sfa, [{ stenosis: 'moderate' }], [{ kind: 'stent', patency: 'patent' }])).notices, []);

  const distal = lesion => vessels(['thigh'], s => segment(s, sfa, [{ reconstitution: true, ...lesion }])).notices;
  listed(distal({ stenosis: 'mild' }), /distale Rekonstitution bei „Geringgradig/, 'geringgradig');
  listed(distal({ stenosis: 'none' }), /distale Rekonstitution bei „Keine Stenose“/, 'keine');
  for (const stenosis of ['severe', 'near-occlusion', 'occlusion']) assert.deepEqual(distal({ stenosis }), [], stenosis);
  listed(distal({ stenosis: 'occlusion', runoff: 'absent' }), /kein nachweisbarer Abstrom/, 'Abstrom');
});

test('Gefäße: kein Abstrom neben unauffälligen Arterien dahinter (M07)', () => {
  const popliteal = lesion => vessels(['thigh', 'calf'], s => segment(s, 'popliteal-r', [{ stenosis: 'occlusion', ...lesion }]), true).notices;
  listed(popliteal({ runoff: 'absent' }), /als unauffällig markiert: Truncus tibiofibularis, A\. tibialis anterior/, 'Unterschenkel');
  assert.deepEqual(popliteal({ runoff: 'patent' }), []);
  assert.deepEqual(popliteal({}), []);
  // The other leg and the arteries before the occlusion say nothing about its runoff.
  const other = vessels(['thigh', 'calf'], s => {
    let next = segment(s, 'popliteal-r', [{ stenosis: 'occlusion', runoff: 'absent' }]);
    for (const id of Object.keys(next.findings).filter(id => /-r$/.test(id) && id !== 'popliteal-r' && !/femoral|profunda/.test(id))) next = Vessels.setStatus(next, id, 'pending');
    return next;
  }, true);
  assert.deepEqual(other.notices, []);
});

test('Gefäße: Aplasie, Bypass-Seiten sowie Aneurysma und Ektasie gegen den Durchmesser (M07, M13)', () => {
  const variant = (variants, diameter = '') => vessels(['neck'], s => {
    const next = Vessels.setStatus(s, 'va-v1-l', 'variant');
    Object.assign(next.findings['va-v1-l'], { variants, diameter });
    return next;
  }).notices;
  listed(variant(['aplasia', 'duplication'], '4'), /Aplasie zusammen mit Doppelung und Durchmesser/, 'Aplasie');
  assert.deepEqual(variant(['aplasia']), []);
  assert.deepEqual(variant(['hypoplasia'], '2'), []);

  const bypass = (from, to) => vessels(['pelvis', 'thigh', 'calf'], s => ({ ...segment(s, 'femoral-superficial-r', [{ stenosis: 'occlusion' }]), bypasses: [{ ...Vessels.newBypass(), from, to, material: 'vein', patency: 'patent' }] })).notices;
  listed(bypass('femoral-common-r', 'tibioperoneal-l'), /bitte die Seiten prüfen/, 'gekreuzt');
  assert.deepEqual(bypass('femoral-common-r', 'femoral-common-l'), []);
  assert.deepEqual(bypass('femoral-common-r', 'tibioperoneal-r'), []);

  const wide = (id, pathology, diameter, extra = s => s) => vessels(['abdomen', 'pelvis'], s => extra(segment(s, id, [{ pathologies: [pathology], diameter }])));
  for (const [id, pathology, diameter, expected] of [
    ['aorta-abdominal-mid', 'aneurysm', '22', true], ['aorta-abdominal-mid', 'aneurysm', '30', false], ['aorta-abdominal-mid', 'aneurysm', '', false],
    ['aorta-abdominal-mid', 'ectasia', '58', true], ['aorta-abdominal-mid', 'ectasia', '27', false],
    ['iliac-common-r', 'aneurysm', '15', true], ['iliac-common-r', 'aneurysm', '18', false], ['iliac-internal-r', 'ectasia', '9', true],
    ['iliac-external-r', 'aneurysm', '12', false]
  ]) {
    const result = wide(id, pathology, diameter);
    assert.equal(result.notices.length, expected ? 1 : 0, [id, pathology, diameter].join(' '));
    assert.deepEqual(result.issues, []);
    assert(!/ESC|ESVS/.test(result.befund + result.beurteilung));
  }
  // A treated aneurysm may have shrunk below the value.
  const treated = wide('aorta-abdominal-mid', 'aneurysm', '24', s => ({ ...s, endografts: [{ ...Vessels.newEndograft(), type: 'evar' }] }));
  assert.deepEqual(treated.notices, []);
  assert(Anatomy.byId['aorta-abdominal-mid']);
});

console.log(passed + ' Prüfungen der Hinweise bestanden.');
