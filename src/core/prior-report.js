/* Prior report next to the current one (user request 2026-12-23): paste it into the side panel, read it there, click a
   sentence to take it over into "Vergleich" or another section. The prior report itself is never copied, exported or
   sent to an AI; the editor keeps it in the optional draft like the report and clears it with "Neuer Befund".

   read(text)   -> blocks for the reading view (no DOM, used by the engine tests)
   mount(host, { translate, getText(), setText(text), sections() -> [{ id, label, text }], insert(id, text) -> { ok, message? }, notify }) */
(function (root, factory) {
  const api = factory(root.ReportCheck || (typeof require === 'function' ? require('./report-check.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PriorReport = api;
})(globalThis, function (ReportCheck) {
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
    'Inserted into: ': 'Eingefügt in: '
  };

  /* ---- Reading the pasted text ---- */

  const SECTION = 'Klinische (?:Angaben|Fragestellung)|Indikation|Fragestellung|Anamnese|Klinik|(?:Untersuchungs)?technik|Vergleich|Voruntersuchung(?:en)?|Voraufnahmen?|Befund|Beurteilung|Zusammenfassung|Clinical (?:indication|history|information)|Indication|History|Technique|Comparison|Findings|Impression|Conclusion';
  const SECTION_LINE = new RegExp(`^(${SECTION})\\s*(?::\\s*|$)`, 'i');
  // "Rechtes Knie:", "L4/5:"; a line that is only a side counts as well. Not "12:30" and nothing with a full stop.
  const SIDE_LINE = '(?:rechts|links|(?:rechte|linke) Seite|right(?: side)?|left(?: side)?)';
  const LABEL_LINE = new RegExp(`^([^:.\\n]{1,60}):(?=\\s|$)\\s*|^(${SIDE_LINE})$`, 'i');
  const HEADING_ONLY = new RegExp(`^(?:${SECTION}|${SIDE_LINE})\\s*:?$`, 'i');
  const SIDE = /(?<!\p{L})(?:rechts|links|rechte[nrsm]?|linke[nrsm]?|beidseits|right|left|bilateral)(?!\p{L})/iu;
  const BULLET = /^(?:[-–•*]|\d{1,2}[.)])\s/;
  const ENDS = /[.!?:;]$/;

  /* PDF files and some RIS break lines in the middle of a sentence. A line continues the one before it if it starts
     with a small letter, or if its first word would not have fitted into the width the text was wrapped at. */
  function unwrap(text) {
    const lines = text.replace(/\r\n?/g, '\n').replace(/[\t\u00a0]/g, ' ').split('\n').map(line => line.trim().replace(/ {2,}/g, ' '));
    const width = Math.max(...lines.map(line => line.length));
    const wrapped = width >= 50 && lines.filter(line => line.length > width * 0.8).length >= 3;
    const list = [];
    let last = ''; // the line above as pasted
    for (const line of lines) {
      const starts = SECTION_LINE.test(line) || LABEL_LINE.test(line) || BULLET.test(line);
      const open = last && line && !ENDS.test(last) && !HEADING_ONLY.test(last) && !starts;
      if (open && (/^\p{Ll}/u.test(line) || (wrapped && last.length + 1 + line.split(' ')[0].length > width))) {
        // "Ober-" + "lappen" is one word, "Ober-" + "und Unterlappen" is not.
        const split = /\p{L}-$/u.test(last) && /^\p{Ll}/u.test(line) && !/^(?:und|oder|bzw|sowie|bis|and|or)(?!\p{L})/.test(line);
        list.push(split ? list.pop().slice(0, -1) + line : list.pop() + ' ' + line);
      } else list.push(line);
      last = line;
    }
    return list;
  }

  /* Blocks in reading order: { section } is a heading, { label, sentences: [{ text, insert }] } a paragraph.
     insert is what a click takes over: a sentence below "Rechtes Knie:" keeps that heading, or its side would be lost.
     A blank line ends the heading, unless the text has one after nearly every line. */
  function read(text) {
    const blocks = [], lines = unwrap(text);
    const content = lines.map((line, i) => (line && !/:$/.test(line) && !SECTION_LINE.test(line) ? i : -1)).filter(i => i >= 0);
    const paragraphs = content.filter(i => lines[i + 1] === '').length <= content.length / 2;
    // open: the label stands alone and applies to the lines below; used: something has followed the heading
    let side = '', label = '', open = false, used = false;
    for (const line of lines) {
      if (!line) {
        if (blocks.length) blocks.at(-1).gap = true;
        if (paragraphs && used) { side = label = ''; open = false; }
        continue;
      }
      let rest = line;
      const section = SECTION_LINE.exec(rest);
      if (section) {
        blocks.push({ section: section[1] });
        side = label = '';
        open = used = false;
        rest = rest.slice(section[0].length);
        if (!rest) continue;
      }
      const found = LABEL_LINE.exec(rest);
      if (found) {
        const name = (found[1] || found[2]).replace(BULLET, '').trim() + ':';
        rest = rest.slice(found[0].length).trim();
        if (SIDE.test(name)) { side = name; label = ''; } else label = name;
        open = !rest;
        used = false;
      } else if (!open) label = '';
      if (rest) used = true;
      const sentences = ReportCheck.sentences(rest).map(([start, end]) => rest.slice(start, end).trim()).filter(Boolean).map(sentence => {
        const plain = sentence.replace(BULLET, '');
        // "Kein Erguss beidseits." further below names its own side.
        const lead = [!found && SIDE.test(plain) ? '' : side, label].filter(Boolean).join(' ');
        return { text: sentence, insert: (lead ? lead + ' ' : '') + plain + (ENDS.test(plain) ? '' : '.') };
      });
      blocks.push({ ...(found ? { label: (found[1] || found[2]).trim() + ':' } : {}), sentences });
    }
    return blocks;
  }

  // Where a sentence goes unless the user chooses another section.
  const COMPARISON = /vergleich|vorbefund|voruntersuchung|voraufnahme|comparison|prior/i;
  function defaultTarget(sections) {
    return (sections.find(s => s.id === 'comparison') || sections.find(s => COMPARISON.test(s.label)) || sections.find(s => ['findings', 'combined', 'freestyle'].includes(s.id)) || sections[0])?.id;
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
    function sentence({ text, insert }) {
      const i = spots.length, spot = { text: text.replace(BULLET, ''), insert };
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
      const select = node('select', { id: 'priorTarget', onchange: () => { chosen = select.value; refresh(); } });
      const edit = node('button', { type: 'button', id: 'priorEdit', textContent: t('Edit'), onclick: () => { editing = true; draw(); host.querySelector('#priorText').focus(); } });
      const remove = node('button', { type: 'button', id: 'priorRemove', textContent: t('Remove'), onclick: () => { if (confirm(t('Remove the prior report?'))) { bridge.setText(''); clear(); host.querySelector('#priorText').focus(); } } });
      const view = node('div', { className: 'prior-view' }, ...read(bridge.getText()).map(paragraph));
      view.setAttribute('role', 'group');
      view.setAttribute('aria-label', t('Prior report'));
      host.replaceChildren(node('label', { className: 'prior-bar' }, node('span', { textContent: t('Insert into') }), select),
        node('div', { className: 'card prior-card' }, node('div', { className: 'prior-actions' }, edit, remove), node('p', { className: 'hint', textContent: t('Click a sentence to insert it.') }), view));
    }
    function draw() {
      spots = [];
      shown = '';
      if (editing) renderEditor(); else renderReader();
      refresh();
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

  return { read, defaultTarget, mount, DE };
});
