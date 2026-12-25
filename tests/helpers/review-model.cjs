'use strict';
// Stands in for a model that answers the questions of "Prüfen" (src/ai/review.js). It recognises each question by its
// instructions; `answers` gives the content, everything else is answered with "nothing found".
const { TEXT } = require('../../src/ai/review.js');

/* answers: match { B1: ['F2'] }, compare(input, language) -> { kind, a, b }, typos [{ wrong, right }],
   spelling(input) -> 'A' | 'B'. Returns [name of the question, text of the answer]; null for any other request. */
function reviewAnswer({ system, input }, answers = {}) {
  for (const [language, t] of Object.entries(TEXT)) {
    const name = ['match', 'compare', 'words', 'spelling'].find(q => t[q] === system);
    if (!name) continue;
    const reply = {
      match() {
        const ids = [...input.matchAll(/^(B\d+) /gm)].map(m => m[1]);
        return Object.fromEntries(ids.map(id => [id, answers.match?.[id] || []]));
      },
      compare() {
        const { kind = 'fits', a, b } = answers.compare?.(input, language) || {};
        return { [t.relation]: t.kinds[kind], ...(a ? { a, b } : {}) };
      },
      words: () => ({ typos: (answers.typos || []).filter(x => input.split('\n').includes(x.wrong)) }),
      spelling: () => ({ right: answers.spelling?.(input) || 'A' })
    }[name]();
    return [name, JSON.stringify(reply)];
  }
  return null;
}
module.exports = { reviewAnswer };
