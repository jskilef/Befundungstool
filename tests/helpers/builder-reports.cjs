'use strict';
/* About 1,600 random reports of the builders, the same in every run: vascular reports with single or several lesions,
   head CT and esophagram. Yields { befund, beurteilung, oneSided } (oneSided: exactly one lesion of a vessel with a side). */
const Anatomy = require('../../src/mra/anatomy.js');
const Vascular = require('../../src/mra/engine.js');
const Registry = require('../../src/builders/registry.js');
const State = require('../../src/builders/state.js');
const Generator = require('../../src/builders/generator.js');

module.exports = function* builderReports() {
  let seed = 20261223;
  const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = list => list[Math.floor(random() * list.length)];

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
    if (befund && beurteilung) yield { befund, beurteilung, oneSided: vessels.length === 1 && !!vessels[0].side };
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
      const { befund, beurteilung } = Generator.generate(id, State.sanitize(id, state));
      if (befund && beurteilung) yield { befund, beurteilung, oneSided: false };
    }
  }
};
