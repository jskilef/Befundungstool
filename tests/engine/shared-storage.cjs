'use strict';
// Templates, favourites and preferences shared by several tabs (audit C06, rest).
const assert = require('node:assert/strict');
const S = require('../../src/core/shared-storage.js');

// watch: only what another tab saved, once; own saves are no news; a failed save keeps this tab's copy.
const data = new Map([['k', 'start']]);
const storage = { getItem: k => data.get(k) ?? null };
const value = S.watch(storage, 'k');
assert.equal(value.changed(), null);
data.set('k', 'other tab');
assert.equal(value.changed(), 'other tab');
assert.equal(value.changed(), null);
data.set('k', 'own');
value.written(true);
assert.equal(value.changed(), null);
value.written(false);
data.set('k', 'other tab again');
assert.equal(value.changed(), null, 'the unsaved copy of this tab is not replaced');
value.written(true);
data.delete('k');
assert.equal(value.changed(), null, 'cleared storage is no change');
assert.equal(S.watch(null, 'k').changed(), null, 'storage unavailable');

// mergeChanges: only own changes are saved, also inside groups.
const base = { theme: 'auto', language: 'de', features: { ai: true, speech: true }, ai: { a: { excluded: ['x'] } } };
const merge = (mine, stored) => S.mergeChanges(base, { ...base, ...mine }, { ...base, ...stored });
assert.deepEqual(merge({}, { theme: 'dark' }), { ...base, theme: 'dark' }, 'the old value of this tab is not written back');
assert.deepEqual(merge({ language: 'en' }, { theme: 'dark' }), { ...base, theme: 'dark', language: 'en' });
assert.deepEqual(merge({ theme: 'midnight' }, { theme: 'dark' }).theme, 'midnight', 'same preference: the last change counts');
assert.deepEqual(merge({ features: { ai: false, speech: true } }, { features: { ai: true, speech: false } }).features, { ai: false, speech: false });
assert.deepEqual(merge({ ai: {} }, {}).ai, {}, 'removed here');
assert.deepEqual(merge({}, { ai: {} }).ai, {}, 'removed in the other tab');
assert.deepEqual(merge({ ai: { ...base.ai, b: { excluded: ['y'] } } }, { ai: { ...base.ai, c: { excluded: ['z'] } } }).ai,
  { ...base.ai, b: { excluded: ['y'] }, c: { excluded: ['z'] } });

// mergeTemplates: the saved list counts, but fields with report text stay.
const template = (id, ...fields) => ({ id, name: 'Name ' + id, fields: fields.map(f => ({ id: f, label: f, defaultText: '' })) });
const own = [template('t1', 'a', 'b'), template('t2', 'c')];
const none = () => false, ids = r => r.templates.map(t => t.id + ':' + t.fields.map(f => f.id));
assert.deepEqual(ids(S.mergeTemplates(own, [template('t1', 'a'), template('t3', 'd')], none)), ['t1:a', 't3:d']);
const kept = S.mergeTemplates(own, [template('t1', 'a')], f => ['a', 'b', 'c'].includes(f.id));
assert.deepEqual(ids(kept), ['t1:a,b', 't2:c']);
assert.deepEqual(kept.kept, ['Name t1', 'Name t2']);
assert.deepEqual(ids(S.mergeTemplates(own, [], f => f.id === 'c')), ['t2:c']);
console.log('Gemeinsamer Speicher: fremde Änderungen, eigene Änderungen je Einstellung, Vorlagenfelder mit Befundtext bestanden.');
