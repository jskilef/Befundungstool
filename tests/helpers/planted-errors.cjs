'use strict';
/* Changes one word or number of an impression, so that it no longer fits the findings. kind -> report -> [[position, old, new]].
   Used on the consistent free reports by tests/engine/consistency.cjs. */
const each = (text, pattern, change) => [...text.matchAll(pattern)].map(m => [m.index, m[0], change(m)]);
const LIVER = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
const PLACES = [
  ['distale', 'proximale'], ['proximale', 'distale'], ['Oberlappen', 'Unterlappen'], ['Unterlappen', 'Oberlappen'], ['Mittellappen', 'Oberlappen'],
  ['Innenmeniskus', 'Außenmeniskus'], ['Außenmeniskus', 'Innenmeniskus'], ['ascendens', 'descendens'], ['A. cerebri media', 'A. cerebri posterior'],
  ['temporal', 'frontal'], ['frontal', 'okzipital'], ['parietal', 'okzipital'], ['Oberpol', 'Unterpol'], ['Unterpol', 'Oberpol'], ['Radius', 'Ulna'],
  ['Sigma', 'Zökum'], ['AIE', 'AIC']
];
const COURSES = [
  [/[Gg]rößenprogredient/g, 'größenregredient'], [/(?<!\p{L})[Pp]rogredient/gu, 'regredient'], [/(?<!\p{L})[Rr]egredient/gu, 'progredient'],
  [/Größenzunahme/g, 'Größenabnahme'], [/[Rr]ückläufig/g, 'zunehmend'], [/zunehmend/g, 'rückläufig'], [/Regredienz/g, 'Progredienz']
];
// What the impression names, then the sentence that excludes it.
const EXCLUDED = [
  [/Pleuraerg[uü]ss/, /erg[uü]ss/i, 'Kein Pleuraerguss.'], [/fraktur/i, /fraktur/i, 'Keine Fraktur.'], [/Pneumothorax/, /pneumothorax/i, 'Kein Pneumothorax.'],
  [/embolie/, /embolie/i, 'Keine Lungenembolie.'], [/Pneumonie/, /pneumonie|infiltrat/i, 'Keine Pneumonie.'], [/Bandscheibenvorfall|BSV/, /Bandscheibenvorfall|BSV/, 'Kein Bandscheibenvorfall.'], [/Aszites/, /aszites/i, 'Kein Aszites.']
];

module.exports = {
  number: r => each(r.impression, /(\d+(?:[.,]\d+)?)(\s?(?:mm|cm))/g, ([, n, unit]) => (n.includes(',') ? (Number(n.replace(',', '.')) * 1.7).toFixed(1).replace('.', ',') : Math.round(Number(n) * 1.7 + 1)) + unit),
  level: r => [
    ...each(r.impression, /\b(HWK|BWK|LWK) (\d{1,2})(?![\d/])/g, ([, region, n]) => `${region} ${Number(n) > 2 ? n - 2 : Number(n) + 2}`),
    ...each(r.impression, /\bSegment (VIII|VII|VI|V|IV|III|II|I)\b/g, ([, n]) => 'Segment ' + LIVER[(LIVER.indexOf(n) + 3) % 8]),
    ...each(r.impression, /\bL([1-5])\/[1-5]\b/g, ([, n]) => (n > 1 ? `L${n - 1}/${n}` : 'L2/3'))
  ],
  position: r => PLACES.flatMap(([a, b]) => each(r.impression, new RegExp(a, 'g'), () => b)),
  course: r => COURSES.flatMap(([a, b]) => each(r.impression, a, () => b)),
  negation: r => {
    const sentences = [...r.impression.matchAll(/(?<=^|\. |\n)[^.\n]*\w[^.\n]*\./g)], list = [];
    for (const [named, word, excluded] of EXCLUDED) {
      const said = sentences.filter(([s]) => named.test(s) && !/^Kein/.test(s));
      // Only if nothing else in the impression still says it.
      if (said.length === 1 && !word.test(r.impression.replace(said[0][0], ''))) list.push([said[0].index, said[0][0], excluded]);
      const no = new RegExp(`Keine? (${named.source})\\.`).exec(r.findings);
      if (no && !word.test(r.impression)) list.push([r.impression.length, '', ' ' + no[1] + '.']);
    }
    return list;
  }
};
