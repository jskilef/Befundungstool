/* Prior report next to the current one (user request 2026-12-23): paste it into the side panel, read it there, click a
   sentence to take it over into "Vergleich" or another section. The prior report itself is never copied, exported or
   sent to an AI; the editor keeps it in the optional draft like the report and clears it with "Neuer Befund".

   Above the text it lists the measurements both reports have (src/core/measurements.js); "vormals 8 mm" is only added on a click.

   compare(sections, blocks) -> pairs of measurements (blocks: ReportText.read(prior report))
   mount(host, { translate, getText(), setText(text), sections() -> [{ id, label, text }], insert(id, text, at?) -> { ok, message? },
                 show({ sectionId, start, end }), notify }) */
(function (root, factory) {
  const load = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const api = factory(load('ReportText', './report-text.js'), load('Measurements', './measurements.js'));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PriorReport = api;
})(globalThis, function (ReportText, Measurements) {
  'use strict';

  const DE = {
    'Prior report': 'Vorbefund',
    'Paste the prior report here': 'Vorbefund hier einfügen',
    'For reading and comparing only: it is not sent to the AI and is not part of the copied or exported report. "New report" removes it.':
      'Nur zum Lesen und Vergleichen: wird nicht an die KI gesendet und nicht mit dem Befund kopiert oder exportiert. „Neuer Befund“ entfernt ihn.',
    'Show for reading': 'Zum Lesen anzeigen', 'Edit': 'Bearbeiten', 'Remove': 'Entfernen',
    'Remove the prior report?': 'Vorbefund entfernen?',
    'Insert into': 'Einfügen in',
    'Click a sentence to insert it.': 'Satz anklicken, um ihn einzufügen.',
    'Insert: ': 'Einfügen: ', 'Already in this section: ': 'Steht schon in diesem Abschnitt: ',
    'Inserted into: ': 'Eingefügt in: ',
    'Measurements compared: ': 'Maße verglichen: ', ' of ': ' von ',
    'Calculated from the numbers, without judgement. Only measurements that both reports describe clearly alike are compared.':
      'Aus den Zahlen berechnet, ohne Wertung. Verglichen werden nur Maße, die beide Befunde eindeutig gleich beschreiben.',
    'largest diameter': 'größter Durchmesser',
    'Not described quite alike, please check.': 'Nicht ganz gleich beschrieben, bitte prüfen.',
    'The report gives a different earlier size: ': 'Im Befund steht ein anderes früheres Maß: ',
    'Not compared: ': 'Nicht verglichen: ',
    'Prior': 'Vorbefund', 'Current': 'Aktuell', 'Show in the prior report': 'Im Vorbefund zeigen', 'Show in the report': 'Im Befund zeigen',
    'Add: ': 'Ergänzen: '
  };

  /* sections: [{ id, label, text }] of the current report, blocks: read(prior report) */
  function compare(sections, blocks) {
    return Measurements.compare(ReportText.current(sections), ReportText.sentencesOf(blocks, 'findings'));
  }

  // Where a sentence goes unless the user chooses another section.
  const COMPARISON = /vergleich|vorbefund|voruntersuchung|voraufnahme|comparison|prior/i;
  function defaultTarget(sections) {
    return (sections.find(s => s.id === 'comparison') || sections.find(s => COMPARISON.test(s.label)) || sections.find(s => ['findings', 'combined', 'freestyle'].includes(s.id)) || sections[0])?.id;
  }

  /* ---- Measurements ---- */

  const plainSize = text => text.replace(/(\d)\s?-?\s?(?=(?:mm|cm|ml|ccm))/gi, '$1 ');
  const GERMAN = /(?<!\p{L})(?:der|die|das|im|mit|und|kein\p{L}*|rechts|links|rechte\p{L}*|linke\p{L}*)(?!\p{L})/iu;
  /* "Ein 10 mm (vormals 8 mm) großer Rundherd", "(10 mm, vormals 8 mm)". null: the sentence already names an earlier
     size, nothing has changed, or the number is part of a word ("10-mm-Rundherd"). */
  function formerSize({ current, prior }, text) {
    const size = plainSize(prior.text), before = text.slice(current.sentence.start, current.start), after = text.slice(current.end, current.sentence.start + current.sentence.text.length);
    if (current.stated || size === plainSize(current.text) || after.startsWith('-')) return null;
    const words = (GERMAN.test(text) ? 'vormals ' : /(?<!\p{L})(?:the|of|in|no|right|left)(?!\p{L})/iu.test(text) ? 'previously ' : 'vormals ') + size;
    return before.lastIndexOf('(') > before.lastIndexOf(')') && after.includes(')') ? `, ${words}` : ` (${words})`;
  }

  /* ---- Panel ---- */

  function node(tag, props = {}, ...children) {
    const e = document.createElement(tag);
    Object.assign(e, props);
    e.append(...children);
    return e;
  }

  function mount(host, bridge) {
    const t = bridge.translate;
    let editing = !bridge.getText().trim(), chosen = null, spots = [], shown = '';
    // Measurements: the text read once, the list as shown, a timer while typing, which lists are unfolded
    let blocks = [], sizes = '', timer = 0;
    const unfolded = { all: true, rest: false };

    const target = () => {
      const sections = bridge.sections();
      return sections.find(s => s.id === chosen) || sections.find(s => s.id === defaultTarget(sections));
    };
    function take(spot) {
      const section = target(), result = bridge.insert(section.id, spot.insert);
      // A heading that was added in front is shown: the user has not seen it in the sentence.
      bridge.notify(result.ok ? t('Inserted into: ') + section.label + (spot.insert.startsWith(spot.text) ? '' : ' · ' + spot.insert) : result.message);
    }
    // One tab stop for all sentences, arrow keys move between them.
    function focusSpot(i) {
      const next = spots[Math.max(0, Math.min(spots.length - 1, i))];
      for (const spot of spots) spot.element.tabIndex = spot === next ? 0 : -1;
      next.element.focus();
    }
    function onKey(event, i) {
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const move = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: spots.length - 1 }[event.key];
      if (move !== undefined) focusSpot(move);
      else if (event.key === 'Enter' || event.key === ' ') { if (!event.repeat) take(spots[i]); } else return;
      event.preventDefault();
    }
    function sentence({ text, insert, start }) {
      const i = spots.length, spot = { text: text.replace(ReportText.BULLET, ''), insert, start };
      spot.element = node('span', { className: 'prior-sentence', textContent: text, tabIndex: i ? -1 : 0, onkeydown: event => onKey(event, i), onclick: event => {
        // Marking text with the mouse is no click, the second click of a double click no second insertion.
        if (event.detail > 1 || !getSelection().isCollapsed) return;
        focusSpot(i);
        take(spot);
      } });
      spot.element.setAttribute('role', 'button');
      spots.push(spot);
      return spot.element;
    }
    function paragraph({ section, label, sentences, gap }) {
      if (section) return node('h3', { textContent: section });
      const p = node('p', { className: gap ? 'prior-gap' : '' });
      if (label) p.append(node('strong', { textContent: label }), ' ');
      for (const s of sentences) p.append(sentence(s), ' ');
      return p;
    }

    /* ---- Measurements ---- */

    const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '±') + Math.abs(value).toLocaleString(document.documentElement.lang || 'de', { useGrouping: false });
    const difference = ({ difference: d, unit, percent, largest }) =>
      `${signed(d)}\u00a0${unit}` + (d && percent ? ` (${signed(percent)}\u00a0%)` : '') + (largest ? ', ' + t('largest diameter') : '');
    // The size within its sentence; long sentences are shortened around it.
    function quote({ text, quote: whole, start, sentence }) {
      const at = whole.length - sentence.text.length + start - sentence.start, from = whole.length > 130 ? Math.max(0, at - 70) : 0, to = whole.length > 130 ? Math.min(whole.length, at + text.length + 50) : whole.length;
      return [(from ? '…' : '') + whole.slice(from, at), node('b', { textContent: text }), whole.slice(at + text.length, to) + (to < whole.length ? '…' : '')];
    }
    function sizeButton(item, name) {
      const prior = !item.sentence.sectionId;
      return node('button', { type: 'button', className: 'size-quote', title: t(prior ? 'Show in the prior report' : 'Show in the report'), onclick: () => (prior ? showSentence(item) : bridge.show({ sectionId: item.sentence.sectionId, start: item.start, end: item.end })) },
        ...(name ? [node('span', { className: 'size-from', textContent: t(name) + ': ' })] : []), ...quote(item));
    }
    function showSentence({ sentence }) {
      const i = spots.findIndex(spot => spot.start === sentence.start);
      if (i < 0) return;
      focusSpot(i);
      spots[i].element.scrollIntoView({ block: 'nearest' });
      for (const spot of spots) spot.element.classList.toggle('prior-found', spot === spots[i]);
    }
    function addFormer(pair) {
      const { sectionId } = pair.current.sentence, section = bridge.sections().find(s => s.id === sectionId);
      // The list follows with a short delay while typing: only add if the size is still where it was.
      if (section?.text.slice(pair.current.start, pair.current.end) !== pair.current.text) return compareSizes();
      const words = formerSize(pair, section.text), result = words && bridge.insert(sectionId, words, pair.current.end);
      if (!result) return;
      bridge.notify(result.ok ? t('Inserted into: ') + section.label + ' · ' + words.replace(/^,?\s*/, '') : result.message);
      compareSizes();
      host.querySelector('.prior-sizes > summary')?.focus({ preventScroll: true });
    }
    function pairRow(pair, sections) {
      const { current, prior, change, exact, stated } = pair, words = formerSize(pair, sections.find(s => s.id === current.sentence.sectionId).text);
      const row = node('li', {}, node('p', { className: 'size-change' }, node('strong', { textContent: `${plainSize(prior.text)} → ${plainSize(current.text)}` }), ' ', node('span', { textContent: difference(change) })), sizeButton(prior, 'Prior'), sizeButton(current, 'Current'));
      if (!exact) row.append(node('p', { className: 'size-note', textContent: t('Not described quite alike, please check.') }));
      if (stated) row.append(node('p', { className: 'size-note', textContent: t('The report gives a different earlier size: ') + stated }));
      if (words) row.append(node('button', { type: 'button', className: 'size-add', textContent: t('Add: ') + words.replace(/^,?\s*/, ''), onclick: () => addFormer(pair) }));
      return row;
    }
    function fold(name, className, title, ...children) {
      const e = node('details', { className, open: unfolded[name] }, node('summary', { textContent: title }), ...children);
      e.ontoggle = () => { unfolded[name] = e.open; };
      return e;
    }
    function compareSizes() {
      clearTimeout(timer);
      timer = 0;
      const place = host.querySelector('#priorSizes');
      if (!place) return;
      const sections = bridge.sections(), { pairs, open } = compare(sections, blocks), count = pairs.length + open.prior.length;
      const id = item => [item.start, item.text, item.sentence.sectionId, item.quote];
      const state = JSON.stringify([pairs.map(p => [id(p.prior), id(p.current), p.exact, p.stated, formerSize(p, sections.find(s => s.id === p.current.sentence.sectionId).text)]), open.prior.map(id), open.current.map(id)]);
      if (state === sizes) return;
      sizes = state;
      place.hidden = !count;
      if (!count) return place.replaceChildren();
      const rest = open.prior.length + open.current.length;
      place.replaceChildren(fold('all', 'card prior-sizes', t('Measurements compared: ') + pairs.length + t(' of ') + count,
        ...(pairs.length ? [node('ul', {}, ...pairs.map(pair => pairRow(pair, sections)))] : []),
        ...(rest ? [fold('rest', 'size-rest', t('Not compared: ') + rest, node('ul', {}, ...open.prior.map(item => node('li', {}, sizeButton(item, 'Prior'))), ...open.current.map(item => node('li', {}, sizeButton(item, 'Current')))))] : []),
        node('p', { className: 'hint', textContent: t('Calculated from the numbers, without judgement. Only measurements that both reports describe clearly alike are compared.') })));
    }

    function renderEditor() {
      const field = node('textarea', { id: 'priorText', value: bridge.getText(), placeholder: t('Paste the prior report here'), spellcheck: false });
      field.setAttribute('aria-label', t('Prior report'));
      const done = node('button', { type: 'button', id: 'priorDone', textContent: t('Show for reading'), disabled: !field.value.trim(), onclick: () => { editing = false; draw(); spots[0]?.element.focus({ preventScroll: true }); } });
      field.oninput = () => { done.disabled = !field.value.trim(); bridge.setText(field.value); };
      // A pasted report is meant for reading; corrections stay possible with "Bearbeiten".
      field.onpaste = () => { if (!field.value.trim()) setTimeout(() => { if (field.isConnected && field.value.trim()) done.click(); }); };
      host.replaceChildren(node('div', { className: 'card prior-card' }, field, node('div', { className: 'prior-actions' }, done),
        node('p', { className: 'hint', textContent: t('For reading and comparing only: it is not sent to the AI and is not part of the copied or exported report. "New report" removes it.') })));
    }
    function renderReader() {
      blocks = ReportText.read(bridge.getText());
      const select = node('select', { id: 'priorTarget', onchange: () => { chosen = select.value; refresh(); } });
      const edit = node('button', { type: 'button', id: 'priorEdit', textContent: t('Edit'), onclick: () => { editing = true; draw(); host.querySelector('#priorText').focus(); } });
      const remove = node('button', { type: 'button', id: 'priorRemove', textContent: t('Remove'), onclick: () => { if (confirm(t('Remove the prior report?'))) { bridge.setText(''); clear(); host.querySelector('#priorText').focus(); } } });
      const view = node('div', { className: 'prior-view' }, ...blocks.map(paragraph));
      view.setAttribute('role', 'group');
      view.setAttribute('aria-label', t('Prior report'));
      host.replaceChildren(node('label', { className: 'prior-bar' }, node('span', { textContent: t('Insert into') }), select), node('div', { id: 'priorSizes', hidden: true }),
        node('div', { className: 'card prior-card' }, node('div', { className: 'prior-actions' }, edit, remove), node('p', { className: 'hint', textContent: t('Click a sentence to insert it.') }), view));
    }
    function draw() {
      spots = [];
      shown = sizes = '';
      if (editing) renderEditor(); else renderReader();
      refresh();
      compareSizes();
    }

    // Follows the report: which sections exist and which sentences the chosen one already has.
    function refresh() {
      const language = t('Prior report');
      if (host.dataset.language !== language) { host.dataset.language = language; return draw(); }
      if (editing) return;
      const sections = bridge.sections(), current = target(), select = host.querySelector('#priorTarget');
      const state = JSON.stringify(sections.map(s => [s.id, s.label]));
      if (state !== shown) {
        shown = state;
        select.replaceChildren(...sections.map(s => node('option', { value: s.id, textContent: s.label })));
      }
      select.value = current.id;
      for (const { element, insert } of spots) {
        const used = current.text.includes(insert);
        element.classList.toggle('prior-used', used);
        element.title = t(used ? 'Already in this section: ' : 'Insert: ') + insert;
      }
      clearTimeout(timer);
      timer = setTimeout(compareSizes, 300);
    }
    // The text was replaced from outside (new report, undo): show what is there now.
    function clear() {
      editing = !bridge.getText().trim();
      chosen = null;
      draw();
    }
    draw();
    return { refresh, reload: clear };
  }

  return { compare, formerSize, defaultTarget, mount, DE };
});
