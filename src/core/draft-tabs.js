/* One stored draft, several open tabs (audit C06). Only one tab, the owner, saves its report as the draft; every
   other tab is a guest and says so, instead of overwriting the owner's report. A guest becomes the owner only
   when the user chooses it, or when it is reloaded after the owner was closed.
   The owner's id is kept in browser storage and removed when its tab closes. After a crash it stays behind, so a
   new tab first asks whether that owner still answers. Tabs talk through `storage` events, which also work for
   file:// pages. No report text is part of these messages. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DraftTabs = api;
})(globalThis, function () {
  'use strict';

  const OWNER = 'befundungstool-draft-owner', ASK = 'befundungstool-draft-ask', ANSWER = 'befundungstool-draft-answer';
  const WAIT_MS = 1000;

  /* storage: localStorage or null; id: unique per page load; changed(state): called when the state changes later
     on (answer, timeout, another tab took over), not for the result of start(), stop() and claim(). */
  function create({ storage, id, changed, wait = WAIT_MS, setTimer = setTimeout, clearTimer = clearTimeout }) {
    let state = 'off'; // off | checking | owner | guest
    let question = '', timer = null, count = 0;
    // Without storage nothing is shared, so this tab can act as the owner.
    const read = key => { try { return storage.getItem(key); } catch { return null; } };
    const write = (key, value) => { try { storage.setItem(key, value); } catch { /* storage unavailable or full */ } };
    const remove = key => { try { storage.removeItem(key); } catch { /* storage unavailable */ } };

    function endQuestion() {
      if (!question) return;
      clearTimer(timer);
      question = '';
      remove(ASK);
      remove(ANSWER);
    }

    function own() {
      endQuestion();
      write(OWNER, id);
      state = 'owner';
    }

    return {
      get state() { return state; },

      // Draft saving is on. Owner at once unless another tab is registered; then that tab is asked first.
      start() {
        if (state !== 'off') return;
        const owner = read(OWNER);
        if (!owner || owner === id) { own(); return; }
        state = 'checking';
        question = [owner, id, ++count].join('|');
        timer = setTimer(() => { if (state === 'checking') { own(); changed(state); } }, wait);
        write(ASK, question);
      },

      // Draft saving is off, or the page is closing.
      stop() {
        endQuestion();
        if (state === 'owner' && read(OWNER) === id) remove(OWNER);
        state = 'off';
      },

      // The user wants this tab's report to be the draft.
      claim() { own(); },

      // Checked before every write: a tab that was suspended may have missed that another one took over.
      mayWrite() {
        if (state !== 'owner') return false;
        const owner = read(OWNER);
        if (owner && owner !== id) state = 'guest';
        else if (!owner) write(OWNER, id);
        return state === 'owner';
      },

      // `storage` event of another tab.
      handle(key, value) {
        if (key === ASK && value && state === 'owner' && value.split('|')[0] === id) write(ANSWER, value);
        else if (key === ANSWER && state === 'checking' && value === question) { endQuestion(); state = 'guest'; changed(state); }
        else if (key === OWNER && state === 'owner') {
          const owner = read(OWNER);
          if (owner && owner !== id) { state = 'guest'; changed(state); }
        }
      }
    };
  }

  return { create, OWNER, ASK, ANSWER, WAIT_MS };
});
