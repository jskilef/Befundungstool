/* Which documented finding removes or shortens which normal sentence: one table per examination
   (medical audit 2026-12-23, M01, M03, M05, M06, M14). Generators and notices read the same table;
   tests/engine/normal-sentences.cjs combines every normal sentence with every selectable finding. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(node ? require('./skeleton-definition.js') : root.SkeletonDefinition);
  if (node) module.exports = api;
  else root.BuilderContradictions = api;
})(globalThis, function (Skeleton) {
  'use strict';

  const active = f => !!f && ['abnormal', 'limited'].includes(f.status);
  const has = (array, value) => Array.isArray(array) && array.includes(value);
  const any = (array, values) => Array.isArray(array) && values.some(v => array.includes(v));
  const amount = value => value !== '' && Number.isFinite(Number(String(value).replace(',', '.'))) ? Number(String(value).replace(',', '.')) : null;

  // Findings of today's examination; what is no longer detectable contradicts nothing.
  const current = f => active(f) && f.course !== 'resolved';
  const items = f => active(f) ? f.items.filter(item => (item.course || f.course) !== 'resolved') : [];
  const features = f => current(f) ? f.features : [];

  // Mass effect of a haemorrhage or tumour, stated as such or by its consequences.
  const spaceOccupying = item => !!item.massEffect && item.massEffect !== 'none' || item.ventricularCompression === true || item.herniation === true || amount(item.shiftMm) > 0;
  const disturbed = passage => ['mild', 'severe', 'stop', 'residual'].includes(passage);

  const arthrosisTypes = ['medialArthrosis', 'lateralArthrosis', 'patellofemoral', 'coxarthrosis', 'omarthrosis', 'acArthrosis', 'radiocarpal', 'rhizarthrosis', 'dip', 'pip', 'arthrosis', 'halluxRigidus'];
  const malalignedTypes = ['mortise', 'syndesmosis', 'halluxValgus', 'patellaHigh', 'patellaLow', 'headHigh'];
  const prosthesisTypes = ['hipProsthesis', 'kneeProsthesis', 'shoulderProsthesis', 'loosening', 'periprosthetic'];

  // What the rules ask about; every finding is read here, once.
  const facts = {
    head(s) {
      const f = s.findings, brain = features(f.parenchyma);
      const bleeding = items(f.hemorrhage), masses = items(f.mass), ischemia = items(f.ischemia), enhancement = items(f.enhancement);
      const aspects = f.aspects.status !== 'pending' && ['right', 'left'].some(side => Object.values(f.aspects[side] || {}).includes('early'));
      return {
        brain, bleeding, masses, ischemia, enhancement, aspects,
        native: s.context.examination === 'native',
        bleedingMass: bleeding.some(spaceOccupying),
        spaceOccupying: [...bleeding, ...masses].some(spaceOccupying),
        cisternsFilled: [...bleeding, ...masses, ...enhancement.filter(item => item.type !== 'ependymal'), ...items(f.extraaxial)].some(item => item.location === 'cisterns'),
        // An oedema without a side or place is described as "Hirnödem": the whole brain.
        generalEdema: has(brain, 'edema') && (!f.parenchyma.side && !f.parenchyma.detail || f.parenchyma.side === 'bilateral' || has(f.parenchyma.location, 'diffuse'))
      };
    },
    skeleton(s) {
      const f = s.findings, specific = items(f.specific), implants = items(f.implants), fractures = items(f.fractures), spine = items(f.spine);
      const degeneration = current(f.degeneration) ? f.degeneration : { severity: '', signs: [] };
      const is = types => specific.some(item => types.includes(item.type));
      const spinal = types => spine.some(item => types.includes(item.type));
      const signs = [degeneration, ...specific.filter(item => arthrosisTypes.includes(item.type))].flatMap(item => item.signs || []);
      return {
        is, spinal, signs, specific, implants, fractures, degeneration,
        joint: Skeleton.jointRegions.includes(s.context.region),
        misplacedProsthesis: implants.some(item => has(item.material, 'prosthesis') && item.position === 'abnormal'),
        alignment: current(f.alignment) ? f.alignment.type : '',
        replaced: is(prosthesisTypes) || implants.some(item => has(item.material, 'prosthesis')) || fractures.some(item => item.kind === 'periprosthetic'),
        severeArthrosis: degeneration.severity === 'severe' || specific.some(item => arthrosisTypes.includes(item.type) && item.severity === 'severe'),
        displaced: fractures.some(item => item.displacement && item.displacement !== 'none' || amount(item.displacementMm) > 0 || amount(item.angulation) > 0 || amount(item.shortening) > 0 || item.tilt),
        deformedVertebra: fractures.some(item => item.kind === 'vertebra' && (any(item.vertebraFeatures, ['kyphosis', 'wedge']) || amount(item.heightLoss) > 0))
      };
    },
    esophagram(s) {
      const f = s.findings, stenoses = items(f.stenosis), diverticula = items(f.diverticula);
      const achalasia = features(f.achalasia), shape = features(f.morphology), pharynx = features(f.pharynx), motility = current(f.motility) ? f.motility : { passage: '', features: [] };
      const postop = current(f.postop) ? f.postop : {}, hernia = current(f.hernia) ? f.hernia : {};
      const junction = { poem: ['gej'], fundoplication: ['gej'], z_poem: ['pharynx'], esophagectomy: ['anastomosis'] }[s.mode] || ['gej', 'pharynx', 'anastomosis'];
      return {
        mode: s.mode, stenoses, diverticula, achalasia, shape, motility, postop,
        inhaled: items(f.aspiration).length > 0,
        heldUp: stenoses.some(item => item.location === 'pharynx' && disturbed(item.passage)) || disturbed(postop.passage) && (postop.transition || s.mode === 'z_poem' && 'pharynx') === 'pharynx',
        sphincter: any(pharynx, ['opening', 'bar']),
        delayed: stenoses.some(item => disturbed(item.passage)) || disturbed(postop.passage) || postop.retention === true ||
          any(achalasia, ['delayed', 'column', 'retention']) || hernia.delayed === true || hernia.retention === true,
        pooling: diverticula.some(item => item.retention && item.retention !== 'none' || ['delayed', 'incomplete'].includes(item.emptying)),
        junctionNarrow: stenoses.some(item => junction.includes(item.location || (item.kind === 'schatzki' ? 'gej' : ''))) || has(achalasia, 'taper') && junction.includes('gej') ||
          any(pharynx, ['opening', 'bar']) && junction.includes('pharynx')
      };
    }
  };

  /* A rule names the category of the normal sentence and its test. The test returns the finding as a text,
     which the notice names, or true where the finding itself makes the omission obvious.
     `keep`: what is left of the sentence; without it the whole sentence is omitted. */
  const rules = {
    head: [
      { category: 'parenchyma', when: x => x.aspects || x.ischemia.some(item => ['graywhite', 'hypodensity', 'sulci', 'infarct', 'hemorrhagic'].includes(item.type)) || [...x.masses, ...x.bleeding].some(item => item.edema) },
      // Normal elsewhere: the old defect itself has no intact differentiation.
      { category: 'parenchyma', when: x => x.ischemia.some(item => item.type === 'old'), keep: 'Im Übrigen regelrechte Mark-Rinden-Differenzierung.' },
      { category: 'hemorrhage', when: x => x.ischemia.some(item => item.type === 'hemorrhagic') },
      { category: 'ischemia', when: x => x.aspects || any(x.brain, ['graywhite', 'sulci']) },
      { category: 'csf', when: x => x.spaceOccupying && 'raumfordernde Wirkung; Mittellinie und Zisternen bei Bedarf gesondert dokumentieren' },
      { category: 'csf', when: x => any(x.brain, ['swelling', 'localMass']) },
      { category: 'csf', when: x => x.generalEdema && 'Hirnödem' },
      { category: 'csf', when: x => x.cisternsFilled, keep: 'Nicht erweiterte innere und äußere Liquorräume. Keine Mittellinienverlagerung.' },
      { category: 'mass', when: x => has(x.brain, 'mass') },
      { category: 'mass', when: x => x.bleedingMass, keep: 'Keine weitere raumfordernde Läsion.' },
      // A ring or nodule is a focal lesion; whether it takes up space is documented under the masses.
      { category: 'mass', when: x => x.enhancement.some(item => item.type === 'parenchymal' && ['ring', 'nodular'].includes(item.pattern)) && 'herdförmige Kontrastmittelaufnahme' },
      { category: 'enhancement', when: x => x.native && 'natives CT' },
      { category: 'enhancement', when: x => x.masses.some(item => item.enhancement && item.enhancement !== 'none'), keep: 'Im Übrigen keine pathologische Kontrastmittelaufnahme.' }
    ],
    skeleton: [
      { category: 'bone', when: x => x.fractures.length > 0 || x.is(['osteolysis', 'osteomyelitis', 'charcot', 'amputation', 'periprosthetic']) },
      { category: 'bone', when: x => x.is(['erosion']) && 'Erosionen' },
      { category: 'bone', when: x => (x.is(['loosening']) || x.implants.some(item => any(item.features, ['break', 'loosening', 'lysis', 'fracture']) || has(item.followup, 'newLoosening'))) && 'Implantatkomplikation' },
      { category: 'bone', when: x => x.implants.some(item => item.consolidation) && 'Angabe zur Konsolidierung' },
      { category: 'bone', when: x => x.spinal(['height', 'wedge']) && 'Wirbelkörperdeformierung' },
      { category: 'bone', when: x => any(x.signs, ['sclerosis', 'cysts']) && 'subchondrale Sklerosierung oder Zysten' },
      { category: 'fractures', when: x => x.is(['periprosthetic']) || x.implants.some(item => has(item.features, 'fracture')) },
      { category: 'fractures', when: x => x.implants.some(item => ['progress', 'none'].includes(item.consolidation)) && 'Angabe zur Konsolidierung' },
      { category: 'alignment', when: x => x.is(['hipDislocation', 'shoulderDislocation']) || x.displaced || x.spinal(['listhesis', 'retro', 'scoliosis', 'kyphosis']) },
      { category: 'alignment', when: x => x.deformedVertebra || x.spinal(['height', 'wedge']) ? 'Wirbelkörperdeformierung' : '' },
      { category: 'alignment', when: x => x.is(['charcot']) && 'Charcot-Arthropathie' },
      { category: 'alignment', when: x => x.is(malalignedTypes) && 'Fehlstellung', keep: 'Keine Luxation.' },
      { category: 'alignment', when: x => x.joint && x.misplacedProsthesis && 'auffällige Prothesenlage', keep: 'Keine Luxation.' },
      { category: 'alignment', when: x => !x.joint && x.misplacedProsthesis && 'auffällige Prothesenlage' },
      { category: 'space', when: x => x.spinal(['disc']) },
      { category: 'space', when: x => has(x.signs, 'narrow') && 'Verschmälerung' },
      { category: 'space', when: x => x.replaced && 'Gelenkersatz' },
      { category: 'space', when: x => (x.is(['hipDislocation', 'shoulderDislocation']) || ['dislocation', 'subluxation'].includes(x.alignment)) && 'Luxation oder Subluxation' },
      { category: 'space', when: x => (x.severeArthrosis || x.is(['halluxRigidus'])) && 'ausgeprägte Arthrose' },
      { category: 'space', when: x => x.is(['charcot']) && 'Charcot-Arthropathie' },
      { category: 'degeneration', when: x => x.spinal(['spondylosis', 'disc', 'facet']) || x.is(arthrosisTypes) },
      { category: 'degeneration', when: x => x.replaced && 'Gelenkersatz' },
      { category: 'degeneration', when: x => x.is(['charcot']) && 'Charcot-Arthropathie' },
      { category: 'soft', when: x => x.is(['effusion']) },
      { category: 'soft', when: x => x.is(['calcificTendinitis']) && 'Kalktendinopathie' },
      { category: 'soft', when: x => x.specific.some(item => item.type === 'amputation' && any(item.amputationSigns, ['postop', 'exposed'])) && 'Amputationsbefund' }
    ],
    esophagram: [
      { category: 'pharynx', when: x => x.inhaled && 'laryngeale Penetration oder Aspiration' },
      { category: 'pharynx', when: x => x.heldUp && 'Passagestörung am pharyngoösophagealen Übergang' },
      { category: 'morphology', when: x => x.mode === 'esophagectomy' || x.stenoses.length > 0 || x.diverticula.length > 0 || any(x.achalasia, ['dilated', 'taper']) || x.postop.residualNarrow === true },
      { category: 'motility', when: x => x.mode === 'esophagectomy' },
      { category: 'motility', when: x => x.delayed && 'Passagestörung' },
      { category: 'motility', when: x => x.postop.dysmotility === true && 'Motilitätsstörung' },
      { category: 'motility', keep: 'Regelrechte Ösophagusmotilität.', when: x => (x.stenoses.length > 0 || has(x.shape, 'narrow') || has(x.achalasia, 'taper') || x.postop.residualNarrow === true) && 'Einengung' },
      { category: 'motility', keep: 'Regelrechte Ösophagusmotilität.', when: x => (has(x.shape, 'dilated') || has(x.achalasia, 'dilated')) && 'Dilatation' },
      { category: 'motility', keep: 'Regelrechte Ösophagusmotilität.', when: x => x.sphincter && 'Einengung am oberen Ösophagussphinkter' },
      { category: 'motility', keep: 'Regelrechte Ösophagusmotilität.', when: x => x.pooling && 'Kontrastmittelretention im Divertikel' },
      { category: 'stenosis', when: x => has(x.shape, 'narrow') || x.postop.residualNarrow === true || has(x.achalasia, 'taper') },
      { category: 'diverticula', when: x => has(x.shape, 'pouch') },
      { category: 'postop', when: x => x.delayed || disturbed(x.motility.passage) },
      { category: 'postop', when: x => has(x.motility.features, 'retention') && 'Kontrastmittelretention' },
      { category: 'postop', when: x => x.junctionNarrow && 'Einengung am operierten Übergang' }
    ]
  };

  /** Categories whose normal sentence is omitted (`keep` empty) or shortened, with the findings to name. */
  function removed(id, state) {
    const x = facts[id](state), result = {};
    for (const rule of rules[id]) {
      const hit = rule.when(x);
      if (!hit) continue;
      const entry = result[rule.category] || (result[rule.category] = { keep: rule.keep || '', findings: [] });
      if (!rule.keep) entry.keep = '';
      if (typeof hit === 'string') entry.findings.push(hit);
    }
    return result;
  }

  return { removed, rules, active, has, amount, spaceOccupying, arthrosisTypes, malalignedTypes };
});
