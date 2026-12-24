/* Notice after "Befund kopieren", "Feld kopieren" or the .txt export: open placeholders, conflicting sides
   (src/core/report-check.js) and other contradictions between findings and impression (src/core/consistency.js), each with
   buttons that jump to the spot. Copying always works and the text stays as written. While the notice is open it follows
   the corrections; what was copied before does not, so it asks to copy again.
   bridge: { translate, sections() -> [{ id, label, text }], field(id) -> textarea } */
(function (root, factory) {
  const api = factory(root.ReportCheck, root.Consistency);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.CheckPanel = api;
})(globalThis, function (ReportCheck, Consistency) {
  'use strict';

  const DE = {
    'Check when copying': 'Prüfung beim Kopieren',
    'Report copied. Please check the notices.': 'Befund kopiert. Bitte Hinweise prüfen.',
    'Field copied. Please check the notices.': 'Feld kopiert. Bitte Hinweise prüfen.',
    'Copied unchanged. Please check:': 'Unverändert kopiert. Bitte prüfen:',
    'Exported unchanged. Please check:': 'Unverändert exportiert. Bitte prüfen:',
    'After a correction, copy again.': 'Nach einer Korrektur bitte erneut kopieren.',
    'After a correction, export again.': 'Nach einer Korrektur bitte erneut exportieren.',
    'Nothing left to check. Please copy again.': 'Keine Hinweise mehr. Bitte erneut kopieren.',
    'Nothing left to check. Please export again.': 'Keine Hinweise mehr. Bitte erneut exportieren.',
    'Open placeholders': 'Offene Platzhalter', 'Different sides': 'Seitenangaben verschieden',
    'Different measurements': 'Messwerte verschieden', 'Different level or segment': 'Höhe oder Segment verschieden',
    'Different location': 'Lage verschieden', 'Present and excluded': 'Vorhanden und ausgeschlossen',
    'Different course': 'Verlauf verschieden', 'Implausible size: check the unit': 'Größe unplausibel: Einheit prüfen',
    'Check of the report': 'Prüfung des Befunds', 'Hide notices': 'Hinweise ausblenden'
  };
  const MAX_QUOTE = 60, PAUSE = 150; // ms without typing before the open notice is brought up to date
  const TITLES = {
    side: 'Different sides', number: 'Different measurements', level: 'Different level or segment', position: 'Different location',
    negation: 'Present and excluded', course: 'Different course', size: 'Implausible size: check the unit'
  };
  const run = sections => [...ReportCheck.run(sections), ...Consistency.run(sections)];
  // Everything but open placeholders, for the AI notes: [{ title, first, second? }]
  const contradictions = sections => run(sections).filter(n => n.type !== 'placeholder').map(n => ({ ...n, title: TITLES[n.type] }));

  function node(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    Object.assign(e, props);
    e.append(...children);
    return e;
  }

  // Selects the spot and brings its line to the middle of the window, also inside a long, scrolled text field.
  function reveal(field, start, end) {
    field.focus({ preventScroll: true });
    field.setSelectionRange(start, end);
    const style = getComputedStyle(field), mirror = node('div');
    for (const key of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'paddingTop', 'paddingLeft', 'paddingRight']) mirror.style[key] = style[key];
    Object.assign(mirror.style, { position: 'absolute', visibility: 'hidden', boxSizing: 'border-box', width: field.clientWidth + 'px', whiteSpace: 'pre-wrap', overflowWrap: 'break-word' });
    const spot = node('span', { textContent: field.value.slice(start, end) || ' ' });
    mirror.append(field.value.slice(0, start), spot);
    document.body.append(mirror);
    const top = spot.offsetTop;
    mirror.remove();
    field.scrollTop = Math.max(0, top - field.clientHeight / 2);
    window.scrollBy(0, field.getBoundingClientRect().top + top - field.scrollTop - window.innerHeight / 2);
  }

  function mount(host, bridge) {
    const t = bridge.translate;
    // kind: 'copy' | 'export' while the notice is open; only: id of the copied section, null for the whole report
    let kind = null, only = null, count = 0, shown = '', timer = 0;
    const check = (sections, id) => run(sections).filter(n => !id || n.first.sectionId === id || n.second?.sectionId === id);

    function jump({ sectionId, start, end }) {
      const field = bridge.field(sectionId);
      if (field) reveal(field, start, end);
    }
    function spot(place, label) {
      const quote = place.text.length > MAX_QUOTE ? place.text.slice(0, MAX_QUOTE - 1) + '…' : place.text;
      return node('button', { type: 'button', onclick: () => jump(place) }, node('span', { className: 'check-section', textContent: label(place.sectionId) + ': ' }), quote);
    }
    const row = (title, ...spots) => node('li', {}, node('span', { className: 'check-kind', textContent: t(title) }), ...spots);

    function render(notices, sections) {
      // Unchanged notices stay as they are: a screen reader must not repeat them with every key.
      const state = JSON.stringify([kind, t('Different sides'), sections.map(s => s.label), notices]);
      if (state === shown) return;
      shown = state;
      count = notices.length;
      const label = id => sections.find(s => s.id === id)?.label || id;
      const open = notices.filter(n => n.type === 'placeholder'), exported = kind === 'export';
      const list = node('ul');
      for (const n of notices) if (n.type !== 'placeholder') list.append(row(TITLES[n.type], ...[n.first, n.second].filter(Boolean).map(p => spot(p, label))));
      if (open.length) list.append(row('Open placeholders', ...open.map(n => spot(n.first, label))));
      const title = notices.length
        ? (exported ? 'Exported unchanged. Please check:' : 'Copied unchanged. Please check:')
        : (exported ? 'Nothing left to check. Please export again.' : 'Nothing left to check. Please copy again.');
      const text = node('div', { className: 'check-text' }, node('p', { className: 'check-title', textContent: t(title) }));
      if (notices.length) text.append(list, node('p', { className: 'check-hint', textContent: t(exported ? 'After a correction, export again.' : 'After a correction, copy again.') }));
      const hide = node('button', { type: 'button', id: 'checkClose', className: 'check-close', textContent: '×', title: t('Hide notices'), onclick: close });
      hide.setAttribute('aria-label', t('Hide notices'));
      host.setAttribute('aria-label', t('Check of the report'));
      host.classList.toggle('check-done', !notices.length);
      host.replaceChildren(text, hide);
      host.hidden = false;
    }

    // After copying or exporting, for one section or the whole report. Returns the number of notices.
    function show(next, id = null) {
      clearTimeout(timer);
      const sections = bridge.sections(), notices = check(sections, id);
      if (!notices.length) {
        // Copying another, faultless section does not settle what is still open.
        if (!id || !count) close();
        return 0;
      }
      kind = next;
      only = id;
      render(notices, sections);
      return notices.length;
    }
    function refresh() {
      clearTimeout(timer);
      if (kind) timer = setTimeout(() => {
        const sections = bridge.sections();
        render(check(sections, only), sections);
      }, PAUSE);
    }
    function close() {
      clearTimeout(timer);
      kind = only = null;
      count = 0;
      shown = '';
      host.hidden = true;
      host.replaceChildren();
    }
    return { show, refresh, close };
  }

  return { mount, reveal, contradictions, DE };
});
