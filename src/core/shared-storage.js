/* Templates, favourites and preferences shared by several open tabs (audit C06). Browser storage holds each of them
   as one value, so a tab that saves an old copy would undo what another tab changed.
   - Lists: a tab adopts what another tab saved (watch, mergeTemplates).
   - Preferences: a tab saves only what it changed itself (mergeChanges); its own view stays as it is. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.SharedStorage = api;
})(globalThis, function () {
  'use strict';

  const clone = value => JSON.parse(JSON.stringify(value));
  const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

  /* One stored value. changed(): the text another tab has saved since the last call, otherwise null.
     written(ok): call after every own save; after a failed one this tab's copy exists only in memory and must not
     be replaced, so nothing is adopted until a save succeeds. */
  function watch(storage, key) {
    const read = () => { try { return storage.getItem(key); } catch { return null; } };
    let seen = read(), unsaved = false;
    return {
      changed() {
        const raw = unsaved ? null : read();
        if (raw === null || raw === seen) return null;
        seen = raw;
        return raw;
      },
      written(ok) {
        unsaved = !ok;
        if (ok) seen = read();
      }
    };
  }

  // Applies the difference between base and mine to stored; plain objects are merged key by key.
  function mergeChanges(base, mine, stored) {
    const result = {};
    for (const key of Object.keys(mine)) {
      if (stored[key] === undefined) { if (base[key] === undefined || !same(base[key], mine[key])) result[key] = clone(mine[key]); }
      else if (plain(mine[key]) && plain(stored[key])) result[key] = mergeChanges(plain(base[key]) ? base[key] : {}, mine[key], stored[key]);
      else result[key] = clone(same(base[key], mine[key]) ? stored[key] : mine[key]);
    }
    // Added by another tab; a key this tab removed itself (it was in base) stays removed.
    for (const key of Object.keys(stored)) if (mine[key] === undefined && base[key] === undefined) result[key] = clone(stored[key]);
    return result;
  }

  /* Templates as another tab saved them. Fields deleted there stay here while they hold report text
     (keepField(field) → boolean); kept lists the names of those templates. */
  function mergeTemplates(own, saved, keepField) {
    const templates = clone(saved), kept = [];
    const known = new Set(templates.flatMap(t => t.fields.map(f => f.id)));
    for (const template of own) {
      const fields = template.fields.filter(f => !known.has(f.id) && keepField(f));
      if (!fields.length) continue;
      const current = templates.find(t => t.id === template.id);
      if (current) current.fields.push(...clone(fields));
      else templates.push(clone(template));
      kept.push(template.name);
    }
    return { templates, kept };
  }

  return { watch, mergeChanges, mergeTemplates };
});
