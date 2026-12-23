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

// Low-priority points of the same audit.
test('Kopf: Schädelbasisfraktur für sich, alter Infarkt mit „Im Übrigen“, A. basilaris ohne Seite', () => {
  const base = values => report('head', { skull: [{ type: 'baseFracture', side: 'right', ...values }] }, { normal: true });
  assert.match(base({ baseSite: 'petrous', displacement: 'none' }).text, /Schädelbasisfraktur im Bereich des Felsenbeins rechts, nicht disloziert\./);
  assert(!/Kalottenfraktur/.test(base({ baseSite: 'middle' }).text));
  // Values from before the type was changed do not reach the sentence.
  assert.match(base({ location: 'thalamus', base: true }).text, /Schädelbasisfraktur rechts\./);
  assert.match(report('head', { skull: [{ type: 'fracture', side: 'left', location: 'temporal', base: true }] }).text, /Kalottenfraktur temporal links mit Beteiligung der Schädelbasis\./);

  const infarct = type => report('head', { ischemia: [{ type, side: 'right', territory: 'mca' }] }, { normal: true }).text;
  assert.match(infarct('old'), /Chronischer postischämischer Defekt.*Im Übrigen regelrechte Mark-Rinden-Differenzierung\./);
  assert(!/Mark-Rinden-Differenzierung/.test(infarct('infarct')));
  assert.match(report('head', {}, { normal: true }).text, /(^|\. )Regelrechte Mark-Rinden-Differenzierung\./);

  const calcified = (vessels, side) => report('head', { calcifications: { vessels, side } });
  assert.equal(calcified(['basilar'], 'bilateral').text, 'Verkalkungen der A. basilaris.');
  listed(calcified(['basilar'], 'bilateral').notices, /A\. basilaris ist unpaarig/, 'nur A. basilaris');
  assert.deepEqual(calcified(['basilar'], '').notices, []);
  assert.equal(calcified(['ica', 'basilar'], 'bilateral').text, 'Verkalkungen der intrakraniellen A. carotis interna beidseits sowie der A. basilaris.');
  silent(calcified(['ica', 'basilar'], 'bilateral').notices, /unpaarig/, 'mit ICA');
  assert.equal(calcified(['vertebral'], 'left').text, 'Verkalkungen der A. vertebralis links.');
  assert.equal(calcified(['ica', 'vertebral', 'basilar'], '').text, 'Verkalkungen der intrakraniellen A. carotis interna, der Aa. vertebrales und der A. basilaris.');
});

test('Skelett: palmar an Unterarm und Hand, plantar am Fuß; alte Angaben bleiben im Text', () => {
  const surface = { ankle: 'plantar', foot: 'plantar', toes: 'plantar', forearm: 'palmar', wrist: 'palmar', hand: 'palmar', fingers: 'palmar' };
  for (const { id: region } of Registry.get('skeleton').regions) {
    for (const key of ['direction', 'tilt']) {
      const options = offered('skeleton', 'fractures', key, {}, { context: { region } });
      assert.deepEqual(options.filter(o => ['palmar', 'plantar'].includes(o)), surface[region] ? [surface[region]] : [], region + ' ' + key);
      assert(options.includes('dorsal') && options.includes('ventral'), region + ' ' + key);
    }
  }
  const fracture = (region, values) => report('skeleton', { fractures: [{ type: 'fresh', kind: 'other', ...values }] }, { region });
  const foot = fracture('foot', { bone: 'Calcaneus', direction: 'plantar', displacementMm: '3' });
  assert.match(foot.text, /Fraktur des Calcaneus rechts; Dislokation um 3 mm nach plantar\./);
  assert.deepEqual(foot.notices, []);
  const old = fracture('ankle', { bone: 'Tibia', direction: 'palmar' });
  assert.match(old.text, /nach palmar disloziert/);
  listed(old.notices, /Dislokationsrichtung „Palmar“ passt nicht/, 'Sprunggelenk');
  assert.deepEqual(fracture('wrist', { bone: 'Radius', direction: 'palmar' }).notices, []);
});

test('Skelett: jeder angebotene Knochen steht im Genitiv; Garden II nicht mit Varusstellung', () => {
  for (const region of Registry.get('skeleton').regions) {
    const field = fieldOf('skeleton', 'fractures', 'bone'), context = { context: { region: region.id } };
    for (const [bone] of State.options(field, context)) {
      const { text } = report('skeleton', { fractures: [{ type: 'fresh', kind: 'other', bone }] }, { region: region.id });
      assert.match(text, /Fraktur (des|der|eines|einer) /, region.id + ' ' + bone);
    }
  }
  const garden = (grade, tilt) => {
    const state = State.switchRegion(State.empty('skeleton'), 'hip');
    const category = Registry.get('skeleton').categories.find(c => c.id === 'fractures');
    state.context.side = 'left';
    state.findings.fractures = { ...State.finding(category), status: 'abnormal', items: [{ ...State.defaults(category.fields.find(f => f.type === 'list').fields), type: 'fresh', kind: 'neck', classificationReliable: true, completion: 'complete', displacement: 'none', garden: grade, tilt }] };
    return Generator.generate('skeleton', state).errors;
  };
  assert.equal(garden('II', 'varus').length, 1);
  assert.deepEqual(garden('II', ''), []);
  assert.deepEqual(garden('', 'varus'), []);
});

test('Skelett: Hallux valgus nennt die Art des Winkels, ein früherer Winkel bleibt mit Hinweis', () => {
  const hallux = values => report('skeleton', { specific: [{ type: 'halluxValgus', ...values }] }, { region: 'foot' });
  assert.match(hallux({ hvAngle: '32', imAngle: '14,5' }).text, /Hallux valgus rechts mit einem Hallux-valgus-Winkel von 32° und einem Intermetatarsalwinkel I\/II von 14,5°\./);
  assert.deepEqual(hallux({ hvAngle: '32' }).notices, []);
  const old = hallux({ angle: '30' });
  assert.match(old.text, /mit einem Winkel von 30°/);
  listed(old.notices, /Art des Winkels \(30°\) nicht angegeben/, 'früherer Winkel');
  const field = fieldOf('skeleton', 'specific', 'angle');
  assert.deepEqual([field.when({ type: 'halluxValgus', angle: '30' }), field.when({ type: 'halluxValgus', angle: '' })], [true, false]);
});

test('Gefäße: Messmethode der Karotisstenose im Text, Grenzen für ECST, Hinweis ohne Methode', () => {
  const carotid = (lesion, id = 'ica-extra-r') => vessels(['neck'], s => segment(s, id, [lesion]));
  assert.match(carotid({ stenosis: 'severe', percent: '80', percentMethod: 'nascet' }).befund, /\(geschätzte Lumeneinengung 80 % nach NASCET\)/);
  assert.deepEqual(carotid({ stenosis: 'severe', percent: '80', percentMethod: 'nascet' }).notices, []);
  const open = carotid({ stenosis: 'severe', percent: '80' });
  assert.match(open.befund, /\(geschätzte Lumeneinengung 80 %\)/);
  listed(open.notices, /Messmethode ergänzen \(vorzugsweise NASCET\)/, 'ohne Methode');
  listed(carotid({ stenosis: 'severe', percent: '80' }, 'bifurcation-l').notices, /Messmethode ergänzen/, 'Bifurkation');
  for (const lesion of [{ stenosis: 'severe' }, { stenosis: 'occlusion', percent: '100' }]) assert.deepEqual(carotid(lesion).notices, []);
  assert.deepEqual(carotid({ stenosis: 'severe', percent: '80' }, 'va-v1-l').notices, []);
  listed(carotid({ stenosis: 'severe', percentMethod: 'ecst' }).notices, /ohne Prozentangabe/, 'ohne Prozent');
  // NASCET 50 % is about ECST 70 %, NASCET 70 % about ECST 80 %.
  for (const [stenosis, percent, method, conflict] of [
    ['mild', '60', 'nascet', true], ['mild', '60', '', true], ['mild', '60', 'ecst', false], ['mild', '80', 'ecst', true],
    ['moderate', '75', 'nascet', true], ['moderate', '75', 'ecst', false], ['moderate', '90', 'ecst', true], ['moderate', '40', 'ecst', true]
  ]) {
    const { issues } = carotid({ stenosis, percent, percentMethod: method });
    assert.equal(issues.some(x => /widersprechen/.test(x)), conflict, [stenosis, percent, method].join(' '));
  }
});

test('Gefäße: A. poplitea steht im Sammelsatz, nur mit der unauffälligen Seite', () => {
  const thigh = (id, status) => vessels(['thigh'], s => status === 'abnormal' ? segment(s, id, [{ stenosis: 'severe' }]) : status ? Vessels.setStatus(s, id, status) : s, true).befund;
  assert.equal(thigh(), 'Oberschenkelarterien: Regelrechte Darstellung der Oberschenkelarterien einschließlich der A. poplitea.');
  assert.match(thigh('popliteal-r', 'abnormal'), /Im Übrigen regelrechte Darstellung der Oberschenkelarterien einschließlich der A\. poplitea links\.$/);
  assert.match(thigh('popliteal-l', 'unassessable'), /einschließlich der A\. poplitea rechts\.$/);
  assert.match(thigh('profunda-l', 'abnormal'), /einschließlich der A\. poplitea\.$/);
  const both = vessels(['thigh'], s => segment(segment(s, 'popliteal-r', [{ stenosis: 'severe' }]), 'popliteal-l', [{ stenosis: 'mild' }]), true).befund;
  assert.match(both, /Im Übrigen regelrechte Darstellung der Oberschenkelarterien\.$/);
  // Not assessed is never named as normal.
  assert.equal(thigh('popliteal-r', 'pending'), 'Oberschenkelarterien: Regelrechte Darstellung der Oberschenkelarterien links einschließlich der A. poplitea sowie der A. femoralis communis rechts, der A. profunda femoris rechts und der A. femoralis superficialis rechts.');
});

console.log(passed + ' Prüfungen der Hinweise bestanden.');
