'use strict';
// Answer grammar for GGUF models in the browser: it must allow exactly what the contract accepts, in compact form.
const assert = require('node:assert/strict');
const Contract = require('../../src/ai/contract.js');

// The grammar has no recursion, so it can be checked as a regular expression without a model.
function toRegExp(grammar) {
  const rules = new Map(grammar.split('\n').map(line => { const at = line.indexOf(' ::= '); return [line.slice(0, at), line.slice(at + 5)]; }));
  const convert = (name, path = []) => {
    assert(rules.has(name), 'rule exists: ' + name);
    assert(!path.includes(name), 'no recursion: ' + name);
    return '(?:' + rules.get(name).replace(/"((?:\\.|[^"\\])*)"|\[(?:\\.|[^\]\\])*\]|([a-z]+\d*)|\s+/g, (token, literal, rule) => {
      if (literal !== undefined) return '(?:' + literal.replace(/\\(["\\])/g, '$1').replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')';
      if (rule) return convert(rule, [...path, name]);
      return token.trim() ? token : '';
    }) + ')';
  };
  return new RegExp('^' + convert('root') + '$');
}

const sections = [{ id: 'findings', text: 'Herz normal gross.' }, { id: 'impression', text: 'Kein Infiltrat.' }, { id: 'feld-"1"\\', text: 'x' }];
const ids = sections.map(s => s.id);
const note = { category: 'Klarheit', detail: 'Seite „rechts“ prüfen: "links"?\n2. Zeile', section: 'findings' };
const revise = toRegExp(Contract.responseGrammar('revise', { sections }));
const review = toRegExp(Contract.responseGrammar('review', { sections }));
const answer = (sectionIds, issues = [], changes = []) => ({ sections: sectionIds.map(id => ({ id, text: 'Herz normal groß.\n„Text“ "x" \\ ' })), issues, changes });

// Every choice of sections in the given order, including none, is possible and passes the strict check.
for (let mask = 0; mask < 8; mask++) {
  const text = JSON.stringify(answer(ids.filter((_, i) => mask & (1 << i)), [note, { category: 'c', detail: 'd' }], ['Rechtschreibung']));
  assert.match(text, revise);
  assert.doesNotThrow(() => Contract.parse(text, 'revise', ids));
}
assert.match('{"sections": [{"id": "findings", "text": "x"}], "issues": [], "changes": []}', revise, 'single spaces, as many models write JSON');
const refused = (value, why, grammar = revise) => assert.doesNotMatch(typeof value === 'string' ? value : JSON.stringify(value), grammar, why);
refused(JSON.stringify(answer(['findings']), null, 2), 'no indentation');
refused(answer(['findings', 'findings']), 'each section once');
refused(answer(['impression', 'findings']), 'order of the report');
refused(answer(['other']), 'known sections only');
refused(answer([], [{ ...note, section: 'other' }]), 'notes name known sections only');
refused({ ...answer([]), sections: [{ id: 'findings', text: '' }] }, 'no empty revision');
refused(answer([], Array(7).fill(note)), 'at most 6 notes');
refused(answer([], [], Array(7).fill('x')), 'at most 6 changes');
refused(answer([], [{ category: 'c', detail: 'd'.repeat(301) }]), 'length of a note');
refused({ ...answer([]), sections: [{ id: 'impression', text: 'x'.repeat(15 * 2 + 201) }] }, 'about twice the original text');
refused('{"sections":[],"issues":[],"changes":["a\nb"]}', 'line breaks must be escaped');

// Review: notes only.
assert.match(JSON.stringify({ issues: [note], changes: [] }), review);
assert.match('{"issues": [], "changes": []}', review);
refused(answer(['findings']), 'no rewritten sections', review);
refused({ issues: [], changes: ['x'] }, 'no changes', review);

// llama.cpp refuses counted repetitions above 2,000: a long section is bounded by the output budget instead.
const counts = [...Contract.responseGrammar('revise', { sections: [{ id: 'findings', text: 'x'.repeat(5000) }, { id: 'impression', text: 'x'.repeat(900) }] }).matchAll(/\{\d+,(\d+)\}/g)].map(m => Number(m[1]));
assert.equal(Math.max(...counts), 2000);

console.log('Antwortgrammatik: jede Auswahl von Abschnitten, kompaktes JSON, Grenzen und Ablehnungen wie im Antwortformat bestanden.');
