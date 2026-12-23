'use strict';
// Every normal sentence of a builder against every selectable finding of the other categories (audit M05, M06).
// `expected` names what a finding removes ("csf") or shortens ("csf*"). Every other combination is accepted as
// compatible, so a new finding or option fails here until somebody has decided about it.
const assert = require('node:assert/strict');
const builders = '../../src/builders/';
const Registry = require(builders + 'registry');
const State = require(builders + 'state');
const Generator = require(builders + 'generator');
const Contradictions = require(builders + 'contradictions');

let passed = 0;
const test = (name, run) => { run(); passed++; console.log('✓ ' + name); };

// Smallest complete finding per list, so that a single option can be varied.
const complete = {
  head: {
    hemorrhage: { type: 'subdural', side: 'right', location: 'frontal' },
    ischemia: { type: 'hyperdense', side: 'right', territory: 'mca' },
    mass: { type: 'extra', side: 'right', location: 'frontal' },
    enhancement: { type: 'parenchymal', side: 'right', location: 'frontal' },
    skull: { type: 'fracture', side: 'right', location: 'frontal' },
    sinuses: { site: 'maxillary', side: 'right', type: 'mucosa' },
    extraaxial: { type: 'collection', side: 'right', location: 'frontal' }
  },
  skeleton: {
    fractures: { type: 'fresh', kind: 'other' },
    specific: { type: 'chondrocalcinosis' },
    spine: { type: 'spondylosis' },
    implants: { material: ['screws'] }
  },
  esophagram: {
    aspiration: { type: 'penetration' },
    stenosis: { degree: 'mild', location: 'middle' },
    diverticula: { type: 'other', location: 'middle' }
  }
};
// Course and side never decide about a normal sentence of another category.
const skipped = ['course', 'side', 'followup', 'segment'];

function choices(field, state) {
  if (field.type === 'select') return State.options(field, state).map(o => [field.key + ':' + o[0], o[0]]);
  if (field.type === 'multi') return State.options(field, state).map(o => [field.key + ':' + o[0], [o[0]]]);
  if (field.type === 'bool') return [[field.key, true]];
  if (field.type === 'number') return [[field.key, '20']];
  return [];
}

function normalState(id, setting) {
  let state = State.empty(id);
  if (id === 'skeleton') { state = State.switchRegion(state, setting); state.context.side = 'right'; }
  else if (id === 'head') state.context.examination = setting;
  else state.mode = setting;
  return State.preset(id, state, 'normal');
}
const normalTexts = (id, state) => new Map(Generator.generate(id, state).records.filter(r => r.normal).map(r => [r.category, r.text]));

/** All variants of one category as [name, state]. */
function variants(id, category, base) {
  const list = category.fields.find(f => f.type === 'list');
  const make = values => {
    const state = State.clone(base);
    state.findings[category.id] = { ...State.finding(category), status: 'abnormal', ...values };
    return state;
  };
  if (!list) {
    return category.fields.filter(f => !skipped.includes(f.key)).flatMap(f => choices(f, base).map(([name, value]) =>
      [category.id + '.' + name, make({ ...(category.id === 'hernia' && f.key !== 'type' ? { type: 'axial' } : {}), [f.key]: value })]));
  }
  const start = { ...State.defaults(list.fields), ...complete[id][category.id] };
  if (category.id === 'fractures') start.bone = State.options(list.fields.find(f => f.key === 'bone'), base)[0][0];
  const typeField = list.fields.find(f => f.key === 'type'), kindField = list.fields.find(f => f.key === 'kind');
  return list.fields.filter(f => !skipped.includes(f.key)).flatMap(f => choices(f, base).map(([name, value]) => {
    const item = { ...start };
    // A detail belongs to a finding that offers it.
    if (f.when && !f.when(item, base)) {
      const owner = kindField || typeField;
      const fit = State.options(owner, base).find(o => f.when({ ...item, [owner.key]: o[0] }, base));
      if (!fit) return null;
      item[owner.key] = fit[0];
    }
    item[f.key] = value;
    return [category.id + '.' + name, make({ items: [item] })];
  }).filter(Boolean));
}

function matrix(id, settings) {
  const table = {};
  let combinations = 0;
  for (const setting of settings) {
    const base = normalState(id, setting), full = normalTexts(id, base);
    for (const category of Registry.get(id).categories) {
      if (category.special === 'aspects' || category.when && !category.when(base)) continue;
      for (const [name, state] of variants(id, category, base)) {
        const left = normalTexts(id, state), changed = table[name] || (table[name] = new Set());
        for (const [other, text] of full) {
          if (other === category.id) continue;
          combinations++;
          if (!left.has(other)) changed.add(other);
          else if (left.get(other) !== text) changed.add(other + '*');
        }
      }
    }
  }
  return { table: Object.fromEntries(Object.entries(table).map(([k, v]) => [k, [...v].sort().join(' ')])), combinations };
}

/** The lists below, read into the same shape as the matrix. */
function expand(lines) {
  const out = {};
  for (const line of lines.trim().split('\n')) {
    const [names, effect] = line.split(' → ');
    const [field, options] = names.split(': ');
    for (const name of options ? options.split(', ').map(v => field + ':' + v) : [field]) {
      assert(!(name in out), 'Doppelt: ' + name);
      out[name] = effect === 'none' ? '' : effect;
    }
  }
  return out;
}

// Name of the detail: options → normal sentences of other categories that it omits or shortens (*).
const expected = {
  head: `
parenchyma.features: age, microangiopathy, encephalomalacia, gliosis, calcification → none
parenchyma.features: edema, localMass, swelling → csf
parenchyma.features: mass → mass
parenchyma.features: graywhite, sulci → ischemia
parenchyma.severity: mild, moderate, severe → none
parenchyma.location: periventricular, subcortical, deep, diffuse → none
hemorrhage.type: epidural, subdural, subarachnoid, intracerebral, intraventricular → none
hemorrhage.location: frontal, parietal, temporal, occipital, frontoparietal, temporoparietal, basalganglia, thalamus, brainstem, cerebellum, interhemispheric, tentorial, sulci → none
hemorrhage.location: cisterns → csf*
hemorrhage.size → none
hemorrhage.age: acute, subacute, chronic, mixed → none
hemorrhage.massEffect: none → none
hemorrhage.massEffect: mild, moderate, severe → csf mass*
hemorrhage.shiftDirection: right, left → none
hemorrhage.shiftMm → csf mass*
hemorrhage.ventricularCompression → csf mass*
hemorrhage.herniation → csf mass*
hemorrhage.edema → parenchyma
hemorrhage.ventricularExtension → none
ischemia.type: graywhite, hypodensity, sulci, infarct → parenchyma
ischemia.type: hyperdense → none
ischemia.type: old → parenchyma*
ischemia.type: hemorrhagic → hemorrhage parenchyma
ischemia.territory: mca, aca, pca, basalganglia, thalamus, brainstem, cerebellum, other → none
csf.ageAtrophy → none
csf.inner: age, wide, compressed, asymmetric → none
csf.outer: age, wide, narrow → none
csf.features: hydrocephalus, ventriculomegaly, transependymal, cisternNarrow, cisternAbsent → none
csf.shiftDirection: right, left → none
csf.shiftMm → none
mass.type: intra, extra, uncertain → none
mass.location: frontal, parietal, temporal, occipital, frontoparietal, temporoparietal, basalganglia, thalamus, brainstem, cerebellum, interhemispheric, tentorial, sulci → none
mass.location: cisterns → csf*
mass.sizeA → none
mass.sizeB → none
mass.sizeC → none
mass.density: hypodense, isodense, hyperdense, mixed → none
mass.calcification → none
mass.enhancement: none → none
mass.enhancement: homogeneous, inhomogeneous, ring → enhancement*
mass.edema → parenchyma
mass.massEffect: none → none
mass.massEffect: mild, moderate, severe → csf
enhancement.type: parenchymal, leptomeningeal, pachymeningeal, ependymal → none
enhancement.pattern: ring, nodular → mass
enhancement.pattern: gyral, patchy → none
enhancement.location: frontal, parietal, temporal, occipital, frontoparietal, temporoparietal, basalganglia, thalamus, brainstem, cerebellum, interhemispheric, tentorial, sulci → none
enhancement.location: cisterns → csf*
enhancement.size → none
skull.type: fracture, baseFracture, lytic, sclerotic, postop, craniotomy, craniectomy → none
skull.location: frontal, parietal, temporal, occipital, frontoparietal, temporoparietal, basalganglia, thalamus, brainstem, cerebellum, interhemispheric, tentorial, cisterns, sulci → none
skull.baseSite: anterior, middle, posterior, petrous, sphenoid, clivus → none
skull.displacement: none, mild, marked → none
skull.base → none
sinuses.site: maxillary, frontal, sphenoid, ethmoid, mastoid → none
sinuses.type: mucosa, fluid, opacity, partial, cyst, sclerosis → none
extraaxial.type: collection, hygroma → none
extraaxial.location: frontal, parietal, temporal, occipital, frontoparietal, temporoparietal, basalganglia, thalamus, brainstem, cerebellum, interhemispheric, tentorial, sulci → none
extraaxial.location: cisterns → csf*
extraaxial.size → none
calcifications.vessels: ica, vertebral, basilar → none
calcifications.severity: mild, moderate, severe → none`,
  skeleton: `
bone.features: osteopenia, osteoporosis, sclerosis, lysis, periosteal, cortical, cyst, suspicious → none
fractures.type: suspected, fresh, old, healing → bone
fractures.kind: other, vertebra, neck, pertrochanteric, subtrochanteric, distalFemur, patella, tibialPlateau, medialMalleolus, lateralMalleolus, posteriorMalleolus, metatarsal, phalanx, proximalHumerus, clavicle, distalHumerus, radius, ulna, scaphoid, metacarpal → bone
fractures.bone: Kalotte, Wirbelkörper, Atlas, Os ilium, Os pubis, Os ischii, Os sacrum, Femur, Acetabulum, Tibia, Patella, Fibula, Talus, Metatarsale, Phalanx, Calcaneus, Os naviculare, Os cuboideum, Humerus, Klavikula, Skapula, Radius, Ulna, Os scaphoideum, Metakarpale, Rippe, Os coccygis, Os cuneiforme mediale, Os cuneiforme intermedium, Os cuneiforme laterale, Os lunatum, Os triquetrum, Os pisiforme, Os trapezium, Os trapezoideum, Os capitatum, Os hamatum, Sternum, Manubrium sterni, Corpus sterni, Processus xiphoideus → bone
fractures.pattern: transverse, oblique, spiral, multi, avulsion, impression, compression → bone
fractures.displacement: none → bone
fractures.displacement: mild, marked → alignment bone
fractures.displacementMm → alignment bone
fractures.direction: dorsal, palmar, plantar, ventral, medial, lateral, cranial, caudal → bone
fractures.angulation → alignment bone
fractures.tilt: dorsal, palmar, plantar, ventral, varus, valgus → alignment bone
fractures.shortening → alignment bone
fractures.articular: extra, intra → bone
fractures.comminution → bone
fractures.callus → bone
alignment.type: subluxation, dislocation → space
alignment.type: axis → none
degeneration.severity: mild, moderate → none
degeneration.severity: severe → space
degeneration.signs: osteophytes, chondro → none
degeneration.signs: sclerosis, cysts → bone
degeneration.signs: narrow → space
soft.features: swelling, gas, calcification, effusion, foreign → none
implants.material: screws, plate, nail, cerclage, fixator, spine → none
implants.material: prosthesis → degeneration space
implants.position: normal, abnormal → none
implants.features: break, loosening, lysis → bone
implants.features: fracture → bone fractures
implants.features: postop → none
implants.consolidation: progress, none → bone fractures
implants.consolidation: notAssessable → bone
fractures.vertebraFeatures: upper, lower, posterior → bone
fractures.vertebraFeatures: wedge, kyphosis → alignment bone
fractures.heightLoss → alignment bone
space.degree: mild, moderate, severe, absent → none
spine.type: spondylosis, facet → degeneration
spine.type: disc → degeneration space
spine.type: listhesis, retro, scoliosis, kyphosis → alignment
spine.type: height, wedge → alignment bone
spine.type: transitional → none
spine.variant: sacralization, lumbarization, lumbosacral, thoracolumbar → none
spine.castellvi: I, II, III, IV → none
spine.severity: mild, moderate, severe → degeneration
spine.direction: anterior, posterior, right, left → alignment
spine.extent → degeneration
spine.cobb → alignment
spine.meyerding: I, II, III, IV, V → alignment
spine.slipPercent → alignment
spine.reliable → alignment
fractures.kind: periprosthetic → bone degeneration space
fractures.neckLocation: subcapital, transcervical, basicervical → bone
fractures.impacted → bone
fractures.completion: incomplete, complete → bone
fractures.contact: partial, none → bone
fractures.garden: I, II, III, IV → bone
fractures.minorFragment → bone
fractures.subtrochantericExtension → bone
fractures.classificationReliable → bone
specific.type: coxarthrosis, medialArthrosis, lateralArthrosis, patellofemoral, arthrosis, omarthrosis, acArthrosis, radiocarpal, rhizarthrosis, dip, pip → degeneration
specific.type: hipDislocation, shoulderDislocation → alignment space
specific.type: hipProsthesis, kneeProsthesis, halluxRigidus, shoulderProsthesis → degeneration space
specific.type: loosening → bone degeneration space
specific.type: periprosthetic → bone degeneration fractures space
specific.severity: mild, moderate, severe → none
specific.signs: osteophytes, chondro → degeneration
specific.signs: sclerosis, cysts → bone degeneration
specific.signs: narrow → degeneration space
specific.type: effusion, calcificTendinitis → soft
specific.type: chondrocalcinosis → none
specific.type: patellaHigh, patellaLow, mortise, syndesmosis, halluxValgus, headHigh → alignment*
fractures.fibulaLevel: below, at, above → bone
fractures.weber: A, B, C → bone
specific.type: osteolysis, osteomyelitis, amputation, erosion → bone
specific.type: charcot → alignment bone degeneration space
specific.hvAngle → alignment*
specific.imAngle → alignment*
specific.amputationSigns: postop, exposed → bone soft
specific.amputationSigns: lytic → bone
fractures.humerusParts: major, minor, surgical, anatomic, head → bone
fractures.ulnaAssociated → bone`,
  esophagram: `
pharynx.features: delayed, leaking, elevation, contraction, nasal → none
pharynx.features: opening, bar → motility* postop
pharynx.residue: valleculae, piriform, wall → none
pharynx.amount: mild, moderate, severe → none
aspiration.type: penetration, aspiration → pharynx
aspiration.severity: mild, moderate, severe → pharynx
aspiration.phase: before, during, after → pharynx
aspiration.consistency: liquid, puree, solid → pharynx
aspiration.cough: yes, none → pharynx
morphology.features: dilated → motility*
morphology.features: tortuous, short, irregular → none
morphology.features: narrow → motility* stenosis
morphology.features: pouch → diverticula
morphology.location: cervical, upper, middle, lower, gej, pharynx, anastomosis → none
motility.passage: normal → none
motility.passage: mild, severe, stop, residual → postop
motility.features: ineffective, tertiary, dysmotility, absent → none
motility.features: retention → postop
motility.severity: mild, moderate, severe → none
stenosis.kind: schatzki, web → morphology motility*
stenosis.degree: mild, moderate, severe → morphology motility*
stenosis.location: cervical, upper, middle, lower → morphology motility*
stenosis.location: gej, pharynx, anastomosis → morphology motility* postop
stenosis.morphology: short, long, smooth, irregular, concentric, eccentric → morphology motility*
stenosis.length → morphology motility*
stenosis.diameter → morphology motility*
stenosis.prestenotic → morphology motility*
stenosis.passage: normal → morphology motility*
stenosis.passage: mild, severe, stop, residual → morphology motility postop
diverticula.type: zenker, epiphrenic, traction, other, residual → morphology
diverticula.location: cervical, upper, middle, lower, gej, pharynx, anastomosis → morphology
diverticula.sizeClass: small, medium, large → morphology
diverticula.size → morphology
diverticula.neck → morphology
diverticula.retention: none → morphology
diverticula.retention: mild, moderate, severe → morphology motility*
diverticula.emptying: normal → morphology
diverticula.emptying: delayed, incomplete → morphology motility*
diverticula.postop → morphology
hernia.type: axial, para, mixed, intrathoracic → none
hernia.size: small, medium, large → none
hernia.delayed → motility postop
hernia.retention → motility postop
hernia.recurrent → none
reflux.severity: mild, moderate, severe → none
reflux.extent: distal, middle, proximal → none
achalasia.features: dilated → morphology motility*
achalasia.features: taper → morphology motility* postop stenosis
achalasia.features: delayed, column, retention → motility postop
achalasia.interpretation → none
postop.passage: normal → none
postop.passage: mild, severe, stop, residual → motility
postop.transition: gej, pharynx, anastomosis → none
postop.residualNarrow → morphology motility* stenosis
postop.retention → motility
postop.dysmotility → motility
postop.cuff → none
postop.gastricPullup → none
postop.conduit: normal, dilated, tortuous → none
postop.pylorus: normal, delayed, stop → none
postop.delayedEmptying → none
extravasation.certainty: yes, questionable, uncertain → none
extravasation.location: cervical, upper, middle, lower, gej, pharynx, anastomosis → none
extravasation.extent: small, moderate, large → none
extravasation.distribution: free, contained → none`
};
const settings = {
  head: ['native', 'contrast'],
  skeleton: Registry.get('skeleton').regions.map(r => r.id),
  esophagram: Registry.get('esophagram').modes.map(m => m[0])
};


for (const id of Registry.ids) {
  test('Matrix ' + id + ': jeder Normalsatz gegen jeden auswählbaren Befund', () => {
    const { table, combinations } = matrix(id, settings[id]);
    assert.deepEqual(table, expand(expected[id]));
    console.log('  ' + Object.keys(table).length + ' Angaben, ' + combinations + ' Kombinationen');
  });
}

test('Gekürzte Sätze sind Teil des Normalsatzes', () => {
  // Worded for the finding: another lesion is documented as the haemorrhage, or the old infarct is the exception.
  const worded = ['Keine weitere raumfordernde Läsion.', 'Im Übrigen regelrechte Mark-Rinden-Differenzierung.', 'Im Übrigen keine pathologische Kontrastmittelaufnahme.'];
  for (const id of Registry.ids) {
    const full = {};
    for (const setting of settings[id]) for (const [category, text] of normalTexts(id, normalState(id, setting))) (full[category] || (full[category] = [])).push(text);
    for (const rule of Contradictions.rules[id]) {
      assert(full[rule.category], id + ': unbekannte Kategorie ' + rule.category);
      if (rule.keep && !worded.includes(rule.keep)) assert(full[rule.category].some(text => text.includes(rule.keep.replace(/\.$/, ''))), id + ' ' + rule.category + ': ' + rule.keep);
    }
  }
});

test('Nicht mehr nachweisbare Befunde verdrängen keinen Normalsatz', () => {
  for (const id of Registry.ids) for (const setting of settings[id]) {
    const base = normalState(id, setting), full = normalTexts(id, base);
    base.context.comparison = true;
    for (const category of Registry.get(id).categories) {
      if (category.special === 'aspects' || category.when && !category.when(base) || !category.fields.some(f => f.key === 'course' || f.type === 'list')) continue;
      for (const [name, state] of variants(id, category, base)) {
        const finding = state.findings[category.id];
        if ('course' in finding) finding.course = 'resolved';
        if (finding.items) finding.items.forEach(item => { item.course = 'resolved'; });
        assert.deepEqual(Object.keys(Contradictions.removed(id, state)).filter(c => c !== category.id && full.has(c) && !(id === 'esophagram' && setting === 'esophagectomy')), [], id + ' ' + name);
      }
    }
  }
});

console.log(passed + ' Prüfungen der Normalsätze bestanden.');
