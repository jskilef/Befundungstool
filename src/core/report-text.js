/* Reads a report into paragraphs and sentences, each with the heading above it ("Rechtes Knie:", "L4/5:"). Used by the
   prior report (prior-report.js) and by the comparison of findings and impression (consistency.js). No DOM.

   read(text, lines?)         -> blocks in reading order
   sentencesOf(blocks, role)  -> the same as a plain list
   current(sections)          -> the sentences of the current report, start is the position in the section's text */
(function (root, factory) {
  const api = factory(root.ReportCheck || (typeof require === 'function' ? require('./report-check.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ReportText = api;
})(globalThis, function (ReportCheck) {
  'use strict';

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

  /* Blocks in reading order: { section } is a heading, { label, sentences: [{ text, insert, lead, start }] } a paragraph.
     insert is what a click takes over: a sentence below "Rechtes Knie:" keeps that heading (lead), or its side would be
     lost. A blank line ends the heading, unless the text has one after nearly every line.
     lines: a pasted text is joined first; for the current report they are its own lines, so start is the position there. */
  function read(text, lines = unwrap(text)) {
    const blocks = [];
    let offset = 0;
    const content = lines.map(line => line.trim()).map((line, i) => (line && !/:$/.test(line) && !SECTION_LINE.test(line) ? i : -1)).filter(i => i >= 0);
    const paragraphs = content.filter(i => lines[i + 1]?.trim() === '').length <= content.length / 2;
    // open: the label stands alone and applies to the lines below; used: something has followed the heading
    let side = '', label = '', open = false, used = false;
    for (const raw of lines) {
      const line = raw.trim(), end = offset + raw.trimEnd().length;
      offset += raw.length + 1;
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
      const sentences = ReportCheck.sentences(rest).map(([from, to]) => {
        const sentence = rest.slice(from, to).trim(), start = end - rest.length + from + rest.slice(from).search(/\S/);
        const plain = sentence.replace(BULLET, '');
        // "HWK 5/6: Protrusion. HWK 6/7: Vorfall links." has two headings in one line.
        const second = from && LABEL_LINE.exec(plain), named = second && second[1] + ':';
        if (named) { if (SIDE.test(named)) side = ''; label = ''; }
        // "Kein Erguss beidseits." further below names its own side.
        const lead = [!found && SIDE.test(plain) ? '' : side, label].filter(Boolean).join(' ');
        const result = { text: sentence, start, lead, insert: (lead ? lead + ' ' : '') + plain + (ENDS.test(plain) ? '' : '.') };
        if (named) { if (SIDE.test(named)) side = named; else label = named; }
        return result;
      });
      blocks.push({ ...(found ? { label: (found[1] || found[2]).trim() + ':' } : {}), sentences });
    }
    return blocks;
  }

  // The same as a plain list for the comparison of measurements. group changes with every section and paragraph.
  function sentencesOf(blocks, role, more = {}) {
    const list = [];
    let group = 0, own = role;
    for (const [line, block] of blocks.entries()) {
      if (block.section) { group++; own = ReportCheck.role({ label: block.section }); continue; }
      for (const s of block.sentences) list.push({ ...s, ...more, role: own, group, line });
      if (block.gap) group++;
    }
    return list;
  }
  // sections: [{ id, label, text }] of the current report
  function current(sections) {
    return sections.flatMap(s => sentencesOf(read(s.text, s.text.split('\n')), ReportCheck.role(s), { sectionId: s.id }).map(x => ({ ...x, group: s.id + x.group })));
  }

  return { read, sentencesOf, current, BULLET };
});
