'use strict';
/* Made-up German reports for judging what a model does in "Prüfen" and "Beurteilung entwerfen" (scripts/ai-quality.cjs).
   Built from the reports of consistency-reports.cjs: about half stay faultless, the others get one planted contradiction
   in the impression and one typo in the findings. "dev" was used to improve questions and rules, "test" only to measure.

   { dev, test }: { clean: [report], bad: [report] }; report: { id, sections, plant?: { kind, at, length, change }, typo?: [wrong, right] } */
const reports = require('./consistency-reports.cjs');
const planted = require('./planted-errors.cjs');

// Degrees and kinds that the fixed rules of the copy check do not compare
const DEGREES = [['ochgradige', 'eringgradige'], ['eringgradige', 'ochgradige'], ['Geringe', 'Ausgeprägte'], ['Kleiner', 'Großer'], ['kleiner', 'großer'], ['Akute ', 'Alte '],
  ['Stabile', 'Instabile'], ['Instabile', 'Stabile'], ['benigne', 'maligne'], ['Multiple', 'Einzelne'], ['ausgeprägte', 'geringe']];
const errors = { ...planted, degree: r => DEGREES.flatMap(([a, b]) => { const at = r.impression.indexOf(a); return at < 0 ? [] : [[at, a, b]]; }) };

// A missing, doubled or swapped letter inside a longer word; the same one for the same report.
function typo(findings, seed) {
  const words = [...findings.matchAll(/[A-Za-zÄÖÜäöüß]+/g)].filter(m => /^[A-ZÄÖÜ]?[a-zäöüß]{8,}$/.test(m[0]));
  if (!words.length) return null;
  const word = words[(seed * 7) % words.length], right = word[0], k = 3 + (seed % (right.length - 5));
  const wrong = [right.slice(0, k) + right.slice(k + 1), right.slice(0, k) + right[k] + right.slice(k), right.slice(0, k) + right[k + 1] + right[k] + right.slice(k + 2)][seed % 3];
  return wrong === right ? null : { at: word.index, wrong, right };
}

function build(half) {
  const clean = [], bad = [], kinds = Object.keys(errors);
  let turn = 0;
  reports.forEach((r, i) => {
    if (i % 2 !== half || /\b(the|with|of)\b/.test(r.findings)) return;
    if (((i - half) / 2) % 2 === 0) { clean.push({ id: 'c' + i, sections: { ...r } }); return; }
    for (let n = 0; n < kinds.length; n++) { // the next kind of error that fits this report
      const kind = kinds[(turn + n) % kinds.length], places = errors[kind](r).filter(([, a, b]) => a !== b);
      if (!places.length) continue;
      const [at, before, after] = places[i % places.length], t = typo(r.findings, i);
      bad.push({
        id: kind.slice(0, 2) + i,
        sections: { ...r, findings: t ? r.findings.slice(0, t.at) + t.wrong + r.findings.slice(t.at + t.right.length) : r.findings, impression: r.impression.slice(0, at) + after + r.impression.slice(at + before.length) },
        plant: { kind, at, length: after.length, change: before.trim() + ' -> ' + after.trim() },
        ...(t ? { typo: [t.wrong, t.right] } : {})
      });
      turn = (turn + n + 1) % kinds.length;
      break;
    }
  });
  return { clean, bad };
}
module.exports = { dev: build(0), test: build(1) };
