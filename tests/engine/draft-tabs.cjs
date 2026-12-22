'use strict';
// One stored draft, several tabs (audit C06): exactly one owner; guests never write; crash and late events are handled.
const assert = require('node:assert/strict');
const DraftTabs = require('../../src/core/draft-tabs.js');

// Shared storage that delivers events to every other tab, like a browser; `paused` tabs get theirs later.
function browser() {
  const data = new Map(), tabs = [];
  const send = (from, key, value) => tabs.filter(t => t !== from && !t.closed).forEach(t => (t.paused ? t.queue.push([key, value]) : t.api.handle(key, value)));
  function open(id) {
    const tab = { id, queue: [], paused: false, closed: false, changes: [], timers: [] };
    const storage = {
      getItem: key => (data.has(key) ? data.get(key) : null),
      setItem: (key, value) => { data.set(key, String(value)); send(tab, key, String(value)); },
      removeItem: key => { if (data.delete(key)) send(tab, key, null); }
    };
    tab.api = DraftTabs.create({
      storage, id, changed: state => tab.changes.push(state),
      setTimer: fn => tab.timers.push(fn), clearTimer: n => { tab.timers[n - 1] = null; }
    });
    tab.elapse = () => tab.timers.splice(0).forEach(fn => fn?.());
    tab.resume = () => { tab.paused = false; tab.queue.splice(0).forEach(([k, v]) => tab.api.handle(k, v)); };
    tab.close = () => { tab.api.stop(); tab.closed = true; };
    tab.crash = () => { tab.closed = true; };
    tabs.push(tab);
    return tab;
  }
  return { data, open };
}
let count = 0;
const test = (name, fn) => { fn(); count++; console.log('✓ ' + name); };

test('single tab: owner immediately, nothing left behind when draft saving stops', () => {
  const b = browser(), a = b.open('a');
  assert.equal(a.api.mayWrite(), false);
  a.api.start();
  assert.equal(a.api.state, 'owner');
  assert(a.api.mayWrite());
  a.api.stop();
  assert.equal(b.data.size, 0);
});

test('a second tab becomes a guest and never writes; the owner is not disturbed', () => {
  const b = browser(), a = b.open('a'), c = b.open('c');
  a.api.start();
  c.api.start();
  assert.equal(c.api.state, 'guest');
  assert.deepEqual(c.changes, ['guest']);
  assert(!c.api.mayWrite() && a.api.mayWrite());
  assert.deepEqual(a.changes, []);
  c.elapse();
  assert.equal(c.api.state, 'guest', 'the timeout no longer counts after the answer');
  assert.deepEqual([...b.data.keys()], [DraftTabs.OWNER], 'question and answer are removed');
});

test('a guest stays a guest when the owner closes; taking over is explicit', () => {
  const b = browser(), a = b.open('a'), c = b.open('c');
  a.api.start(); c.api.start(); a.close();
  assert.equal(c.api.state, 'guest');
  c.api.claim();
  assert(c.api.mayWrite());
  const d = b.open('d');
  d.api.start();
  assert.equal(d.api.state, 'guest');
  d.api.claim();
  assert.equal(c.api.state, 'guest');
  assert.deepEqual(c.changes, ['guest', 'guest']);
  assert(d.api.mayWrite() && !c.api.mayWrite());
});

test('after a crash the next tab waits for an answer, then takes over', () => {
  const b = browser(), a = b.open('a'), c = b.open('c');
  a.api.start(); a.crash(); c.api.start();
  assert.equal(c.api.state, 'checking');
  assert(!c.api.mayWrite());
  c.elapse();
  assert(c.api.mayWrite());
  assert.deepEqual(c.changes, ['owner']);
});

test('a suspended owner that missed the takeover does not overwrite the new draft', () => {
  const b = browser(), a = b.open('a'), c = b.open('c');
  a.api.start(); a.paused = true;
  c.api.start(); c.elapse();
  assert.equal(c.api.state, 'owner');
  assert(!a.api.mayWrite(), 'checked before writing, even without the event');
  a.resume();
  assert.equal(a.api.state, 'guest');
  assert(c.api.mayWrite());
});

test('stopping while asking withdraws the question; a guest that stops leaves the owner registered', () => {
  const b = browser(), a = b.open('a'), c = b.open('c');
  a.api.start(); a.paused = true;
  c.api.start(); c.api.stop(); c.elapse();
  assert.equal(c.api.state, 'off');
  a.resume();
  c.api.start();
  assert.equal(c.api.state, 'guest');
  c.api.stop();
  assert.equal(b.data.get(DraftTabs.OWNER), 'a');
});

test('blocked storage: the tab works alone', () => {
  for (const storage of [null, { getItem() { throw Error('blocked'); }, setItem() { throw Error('blocked'); }, removeItem() { throw Error('blocked'); } }]) {
    const api = DraftTabs.create({ storage, id: 'x', changed: () => {} });
    api.start();
    assert(api.mayWrite());
    api.stop();
  }
});
console.log(count + ' Prüfungen zur Entwurfsspeicherung in mehreren Tabs bestanden.');
