/* What an AI suggestion does to a section, by fixed rules (user request 2026-12-24). No AI, no network.

   tidy(original, revised, titles)   removes what the model added around the text: Markdown marks and the title of the
                                     section itself ("**Befund:**"). Only if the original has nothing like it.
   changes(original, revised)        lists changed facts: [{ kind, before, after }]
                                     number, side, negation, certainty, other ("distal" -> "proximal", "Zyste" ->
                                     "Metastase"), added / missing: words or statements that only one text has
                                     sides: 'right', 'left' or 'right+left'; swapped: true if the same sides or
                                     numbers stand with other words, before and after are the sentences then
   byModel(model, now)               the changes of now that go back to the model, after the user edited the suggestion

   The list decides whether the app asks before a suggestion is applied. It compares wording, it understands nothing:
   an empty list is no proof that a suggestion is right. Usual editing (typos, "re." -> "rechts", other endings,
   split or joined sentences) must stay out of the list, or the question would soon be clicked away unread. */
(function (root, factory) {
  const api = factory(root.ReportCheck || (typeof require === 'function' ? require('../core/report-check.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AiFacts = api;
})(globalThis, function (ReportCheck) {
  'use strict';

  /* ---- Added formatting ---- */

  // Titles models like to repeat at the start of a section, besides its name in the report.
  const TITLES = {
    indication: ['klinische angaben', 'klinische angabe', 'klinische indikation', 'klinische fragestellung', 'fragestellung', 'indikation', 'indication', 'clinical information'],
    technique: ['technik', 'untersuchungstechnik', 'technique'],
    comparison: ['vergleich', 'voruntersuchung', 'voruntersuchungen', 'comparison'],
    findings: ['befund', 'befunde', 'findings'],
    impression: ['beurteilung', 'impression'],
    combined: ['befund und beurteilung', 'findings and impression'],
    freestyle: ['befund', 'report']
  };
  const MARKS = [
    [/\*\*|__/, text => text.replace(/\*\*|__/g, '')],
    [/^[^\S\n]*#{1,6}\s/m, text => text.replace(/^[^\S\n]*#{1,6}[^\S\n]+/gm, '')],
    [/`/, text => text.replace(/^[^\S\n]*```[^\n]*(?:\n|$)/gm, '').replace(/`/g, '')],
    // "*Rundherd*" is emphasis, "5 * 3 mm" is not.
    [/\*/, text => text.replace(/(^|[\s(])\*(?=\S)([^*\n]*\S)\*(?=[\s.,;:)!?]|$)/gm, '$1$2').replace(/^([^\S\n]*)\*[^\S\n]+/gm, '$1- ')],
    [/^[^\S\n]*(?:-{3,}|_{3,})[^\S\n]*$/m, text => text.replace(/^[^\S\n]*(?:-{3,}|_{3,})[^\S\n]*(?:\n|$)/gm, '')]
  ];
  const leadingTitle = (text, titles) => {
    const line = /^\s*([^\n:]{1,60}?)\s*(?::[^\S\n]*|(?=\n))/.exec(text);
    return line && titles.has(line[1].toLowerCase()) ? line[0] : '';
  };

  // section: { id, label }. Returns the text without the added formatting (unchanged if nothing was added).
  function tidy(original, revised, { id = '', label = '' } = {}) {
    let text = revised;
    for (const [mark, remove] of MARKS) if (!mark.test(original)) text = remove(text);
    const titles = new Set([label.toLowerCase(), ...(TITLES[id] || [])]);
    titles.delete('');
    const title = leadingTitle(text, titles);
    if (title && !leadingTitle(original, titles)) text = text.slice(title.length).replace(/^\s+/, '');
    if (text === revised) return revised;
    text = text.replace(/[^\S\n]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
    return text || revised;
  }

  /* ---- Reading a text ---- */

  // Editing writes these out; both ways of writing count as the same.
  const ABBREVIATIONS = [
    [/(?<![\p{L}\d])re\.?(?!\p{L})/giu, 'rechts '], [/(?<![\p{L}\d])li\.?(?!\p{L})/giu, 'links '], [/(?<![\p{L}\d])(?:bds|beids)\.?(?!\p{L})/giu, 'beidseits '],
    [/(?<!\p{L})V\.?\s?a\.(?!\p{L})/gu, 'Verdacht auf '], [/(?<!\p{L})a\.\s?e\.(?!\p{L})/giu, 'am ehesten '], [/(?<!\p{L})D\.?D\.?(?!\p{L})/gu, 'Differentialdiagnose '],
    [/(?<!\p{L})Z(?:ust)?\.(?:\s?n\.)?(?!\p{L})/gu, 'Zustand nach '], [/(?<!\p{L})Pat\.(?!\p{L})/gu, 'Patient '], [/(?<!\p{L})o\.\s?B\.(?!\p{L})/giu, 'unauffällig '], [/(?<!\p{L})KM(?!\p{L})/gu, 'Kontrastmittel'],
    [/(?<!\p{L})i\.\s?v\.(?!\p{L})/giu, 'intravenös '], [/(?<!\p{L})LK(?!\p{L})/gu, 'Lymphknoten'], [/(?<!\p{L})RF(?!\p{L})/gu, 'Raumforderung'],
    [/(?<!\p{L})WS(?!\p{L})/gu, 'Wirbelsäule'], [/(?<!\p{L})z\.\s?B\.(?!\p{L})/giu, 'zum Beispiel '], [/(?<!\p{L})Röntgenaufnahmen?(?!\p{L})/giu, 'Röntgen'], [/(?<!\p{L})Vgl\.?(?!\p{L})/gu, 'Vergleich '],
    [/(?<!\p{L})VKB(?!\p{L})/gu, 'vorderes Kreuzband'], [/(?<!\p{L})HKB(?!\p{L})/gu, 'hinteres Kreuzband'], [/(?<!\p{L})LAE(?!\p{L})/gu, 'Lungenarterienembolie'], [/(?<!\p{L})NNH(?!\p{L})/gu, 'Nasennebenhöhlen'],
    [/(?<!\p{L})HWK(?!\p{L})/gu, 'Halswirbelkörper '], [/(?<!\p{L})BWK(?!\p{L})/gu, 'Brustwirbelkörper '], [/(?<!\p{L})LWK(?!\p{L})/gu, 'Lendenwirbelkörper '], [/%-?ige[nmrs]?(?!\p{L})/gu, '%'],
    [/(?<!\p{L})Millimetern?(?!\p{L})/giu, 'mm'], [/(?<!\p{L})Zentimetern?(?!\p{L})/giu, 'cm'], [/(?<!\p{L})Millilitern?(?!\p{L})/giu, 'ml'],
    // Longer ways to say "unauffällig" and "unverändert".
    [/(?<!\p{L})(?:keine|ohne)\s+(?:(?:pathologische[nr]?|weitere[nr]?|sonstige[nr]?)\s+)?(?:Auffälligkeit|Abweichung)(?:en)?(?!\p{L})/giu, 'unauffällig'],
    [/(?<!\p{L})(?:keine|ohne)\s+(?:(?:sichtbare|wesentliche|relevante|signifikante)[nr]?\s+)?(?:Ver)?änderung(?:en)?(?!\p{L})/giu, 'unverändert'],
    [/(?<!\p{L})HWS(?!\p{L})/gu, 'Halswirbelsäule'], [/(?<!\p{L})BWS(?!\p{L})/gu, 'Brustwirbelsäule'], [/(?<!\p{L})LWS(?!\p{L})/gu, 'Lendenwirbelsäule'],
    [/(?<!\p{L})OL(?!\p{L})/gu, 'Oberlappen'], [/(?<!\p{L})ML(?!\p{L})/gu, 'Mittellappen'], [/(?<!\p{L})UL(?!\p{L})/gu, 'Unterlappen']
  ];

  const W = (list, end = '\\p{L}*') => new RegExp('(?<!\\p{L})(?:' + list + ')' + end + '(?!\\p{L})', 'iu');
  const SIDES = { right: W('rechts|rechte[nmrs]?|right', ''), left: W('links|linke[nmrs]?|left', ''), both: W('beidseit|beidseits|beid|bilateral|both') };
  // "rechtsseitig", "Rechtsherzbelastung": a side inside a word.
  const SIDE_PARTS = { right: W('rechtsseit|rechtslateral|rechtskonvex|rechtsventrik|rechtsherz'), left: W('linksseit|linkslateral|linkskonvex|linksventrik|linksherz') };
  // "Lunge frei", but "freie Luft" is a finding.
  const LOOSE = '(?!\\s+(?:\\p{L}+\\s+)?(?:Luft|Fl(?:ü|ue)ssigkeit|Gas|(?:Gelenkk|K)(?:ö|oe)rper|air|fluid|gas|bod(?:y|ies)))';
  const NEGATED = W('kein(?:e[nmrs]?)?|nicht|ohne|weder|ausgeschlossen|ausschluss|(?:\\p{L}{3,})?frei(?:e[nmrs]?' + LOOSE + ')?|fehlend\\p{L}*|fehl(?:en|t)|negativ|no|not|without|absent|excluded|free' + LOOSE + '|neither|nor', '');
  const NORMAL = W('unauffällig|unauffaellig|regelrecht|regelhaft|regulär|normal|altersentsprech|altersgemäß|signalgerecht|intakt|erhalten|offen|durchgängig|mittelständig|orthotop|zeitgerecht|unremarkable|intact|patent|preserved');
  const CERTAINTY = {
    possible: W('möglich|moeglich|möglicherweise|fraglich|frage|denkbar|eventuell|evtl|unklar|unsicher|possibl|questionable|uncertain|equivocal|may|might|could'),
    likely: W('wahrscheinlich|vermutlich|ehesten|likely|probabl'),
    suspected: W('verdacht|verdächtig|\\p{L}*suspekt|\\p{L}*verdächtig|hinweis|vereinbar|differen[tz]ialdiagnos|suspicious|suspected|suspicion|consistent|suggest')
  };
  // Neither certain nor excluded: "nicht auszuschließen", "nicht sicher ausgeschlossen".
  const NOT_EXCLUDED = /(?<!\p{L})(?:nicht|kaum|not)\s+(?:(?:sicher|vollständig|eindeutig|mit\s+Sicherheit|be|entirely)\s+)*(?:auszuschlie(?:ß|ss)en|ausgeschlossen|excluded|ruled\s+out)/iu;

  const LIMITED = /(?<!\p{L})(?:kein(?:e[nmrs]?)?|ohne|no|without)\s+(?:Nachweis\s+(?:einer|eines|von)\s+)?(?:\p{Ll}+\s+){0,2}?(?:signifikant|akut|wesentlich|relevant|frisch|grob|gröber|eindeutig|sicher|acute|significant|relevant)\p{Ll}*(?!\p{L})/iu;
  const NO_SIGN = /(?<!\p{L})(kein(?:e[nr]?)?|ohne|no|without)\s+(?:(?:sicher|eindeutig)\p{L}*\s+)?(?:Hinweise?|Anhalt|Verdacht|suspicion|suggestion)\s+(?:auf|für|of)(?!\p{L})/giu;

  // Words that say the opposite: a suggestion may replace one with a synonym, never with its counterpart.
  const OPPOSITES = [
    ['(?:ober|obere)', '(?:unter|untere)', '(?:lappen|feld|pol|geschoss|schenkel|arm|bauch|kiefer|lid|[nmrs]?)'], ['proximal', 'distal'], ['medial', 'lateral'], ['[ck]rani[ao]', '[ck]auda'],
    ['ventral', 'dorsal'], ['anterior', 'posterior'], ['vordere?', 'hintere?'], ['superior', 'inferior'], ['intern', 'extern'], ['apikal', 'basal'], ['zentral', 'peripher'],
    ['(?:größer|vergrößer|vergroesser|größenzunahme|zunahme|zunehm|zugenommen|größenprogredien|progredien|progression|gewachsen|increas|larger|enlarg)', '(?:kleiner|verkleiner|größenabnahme|abnahme|abnehm|abgenommen|größenregredien|regredien|regression|rückläufig|geschrumpft|decreas|smaller)'],
    ['(?:unverändert|konstant|stabil|unchanged|stable)', '(?:verändert|instabil|changed|unstable)'], ['hyperdens', 'hypodens'], ['hyperintens', 'hypointens'], ['hyperechogen', 'hypoechogen'],
    ['(?:erweiter|dilat)', '(?:vereng|verschmäler|stenos)'], ['akut', 'chronisch'], ['offen', 'verschlossen'], ['disloziert', '(?:nicht\\s+disloziert|undisloziert)'], ['benigne|gutartig', 'maligne|bösartig'],
    ['(?:gering|diskret|minimal|leicht|klein|mild|slight|small)', '(?:hochgradig|höhergradig|ausgeprägt|deutlich|massiv|schwer|erheblich|(?<!(?:mm|cm|normal)\\s)groß|severe|marked|massive|(?<!(?:mm|cm)\\s)large)'], ['mittelgradig', '(?:geringgradig|hochgradig)'],
    ['frisch', 'alt', '(?:e[nmrs]?)?'], ['auffällig', 'unauffällig'], ['innen', 'außen'], ['median', 'paramedian'], ['komplett|vollständig', 'inkomplett|unvollständig'], ['einseitig', 'beidseitig']
  ].map(([a, b, end = '\\p{L}*']) => [W('(?:' + a + ')', end), W('(?:' + b + ')', end)]);

  // A model wrote "p.a." out as "anteroposterior (p.a.)": the counterpart counts here even if the right word stands beside it.
  const PROJECTIONS = [/(?<!\p{L})(?:p\.\s?a\.|PA(?!\p{L})|postero-?anterior|posterior-anterior)\p{L}*/iu, /(?<!\p{L})(?:a\.\s?p\.|AP(?!\p{L})|antero-?posterior|anterior-posterior)\p{L}*/iu];

  const NUMBER_WORDS = { zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, elf: 11, zwölf: 12, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
  const MONTHS = ['jan', 'feb', 'mär', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dez'];
  const UNIT = '(?:mm³|cm³|mm²|cm²|mm3|cm3|mm|cm|ccm|ml|dm|m|mg|µg|g|kg|%|Prozent|HE|HU|mSv|mGy|Gy|kV|mAs|°|Grad|s|min|T|cm/s|m/s|ms)';
  const NUMBER = new RegExp(`(?<![\\p{L}\\d.,])((?:[<>≤≥]\\s?)?)((?:(?<=^|[\\s(])[-−])?\\d+(?:[.,]\\d+)?)(?:\\s?(${UNIT})(?![\\p{L}\\d]))?`, 'gu');
  const CHAIN = /^\s*(?:x|×|\*|mal|bis|–|-|\/|und|zu)\s*$/i;

  /* Numbers as canonical strings with their position: "1,20 cm" = "1.2 cm", "3 x 4 cm" = "3 cm", "4 cm". */
  function numbers(text) {
    const list = [];
    const add = (start, end, value) => list.push({ start, end, value });
    let rest = text.replace(/(?<!\d)(\d{1,2})\.\s?(\d{1,2})\.\s?((?:19|20)?\d{2})?(?!\d)|(?<!\d)(\d{1,2})\.\s?(Jan|Feb|Mär|Apr|Mai|Jun|Jul|Aug|Sep|Okt|Nov|Dez)\p{L}*\.?\s?((?:19|20)\d{2})?/giu, (m, d, mo, y, d2, name, y2, at) => {
      const month = mo ? Number(mo) : MONTHS.indexOf(name.toLowerCase()) + 1, year = y || y2 || '';
      if (month > 12) return m;
      add(at, at + m.length, 'date ' + Number(d || d2) + '.' + month + '.' + year.slice(-2));
      return ' '.repeat(m.length);
    });
    rest = rest.replace(/(?<![\p{L}\d])(XII|XI|IX|VIII|VII|VI|IV|V|III|II|X|I)([a-c])?(?![\p{L}\d]|\.\d)/gu, (m, roman, letter = '', at) => {
      // A single "I", "V" or "X" is a number only after a word that is numbered.
      if (roman.length === 1 && !/(?:Grad|Typ|Stadium|Segment|Zone|Klasse|Garden|Zustand|Weber|type|grade|stage)\s$/i.test(rest.slice(Math.max(0, at - 9), at))) return m;
      add(at, at + m.length, ROMAN[roman] + letter);
      return ' '.repeat(m.length);
    });
    for (const m of rest.matchAll(/(?<!\p{L})\p{L}+(?!\p{L})/gu)) if (Object.hasOwn(NUMBER_WORDS, m[0].toLowerCase())) add(m.index, m.index + m[0].length, String(NUMBER_WORDS[m[0].toLowerCase()]));
    // "LWK4" and "L4" are written with and without a space.
    const found = [...rest.replace(/(?<!\p{L})(\p{L}{1,3})(?=\d)/gu, m => ' '.repeat(m.length)).matchAll(NUMBER)].map(m => ({
      start: m.index, end: m.index + m[0].length, sign: m[1].trim(), number: String(Number(m[2].replace(',', '.').replace('−', '-'))), unit: (m[3] || '').replace('³', '3').replace('²', '2').replace('Prozent', '%').replace('HE', 'HU').replace('Grad', '°')
    }));
    // The unit at the end counts for the whole chain "3 x 4 x 5 cm", "5 bis 8 mm".
    for (let i = found.length - 2; i >= 0; i--) if (!found[i].unit && found[i + 1].unit && CHAIN.test(rest.slice(found[i].end, found[i + 1].start)) && found[i + 1].unit !== '%') found[i].unit = found[i + 1].unit;
    for (const f of found) add(f.start, f.end, f.sign + f.number + (f.unit ? ' ' + f.unit : ''));
    return list.sort((a, b) => a.start - b.start);
  }

  /* ---- Words ---- */

  // Words without a clinical statement of their own: they come and go with every rephrasing.
  const NEUTRAL = new Set(('aber alle allem allen aller alles als also am an auch auf aus bei beim bereits bis bzw da dabei dabei damit dann daran das dass davon dazu dem den denen der deren des dessen die dies diese diesem diesen dieser dieses doch durch ein eine einem einen einer eines einmal entlang er erneut es etwa etwas für gegen gegenüber hat haben hier hierbei ihm ihr im in ins ist je jedoch jeweils kann können mit nach neben noch nun nur ob oder pro sehr sein seine seiner seit sich sie sind so sofern sowie sowohl teils über um und unter vom von vor war waren weiterhin weitere weiteren weiterer weiteres welche wenn werden wie wird wobei wurde wurden zeigen zeigt zu zudem zum zur zusätzlich zwischen ' +
    'and are as at been by for from has have in into is it its of on or that the their there these this to was were with which ' +
    'strahlengang projektion abgrenzbar abgrenzen aktuell aktuelle angaben anhalt art aspekt auffindbar aufweisen aufweist ausdehnung befund befunde befindet befinden bereich besteht bestehen bezug breite darstellbar darstellen dargestellt darstellung deutlich durchmesser durchgeführt durchführung ebenfalls entsprechend entspricht ergibt ergeben erfolgt erfolgte erkennbar erkennen erscheint erscheinen findet finden folgt gabe gelegen gemessen gesamt gering geringe gesehen grenzen groß große großer großes größe größer größenbestimmung handelt hinblick höhe innerhalb insgesamt läsion läsionen projektion klein kleine kleiner kleinen kleines lage länge liegen liegend liegende liegt lokalisation lokalisiert lokalisierte maximal maximale messen messend messende messender messendes misst nachgewiesen nachweis nachweisbar nachweisbare nachweisbaren nachweisen patient patienten patientin präsentiert region seite seitig sichtbar sichtbare soweit stellt stelle struktur strukturen typisch untersuchung untersucht verabreicht verabreichung verwendet vorliegen vorliegend vorhanden weist zustand sonstige übrige übrigen restliche restlichen ' +
    'demonstrated evidence identified image measures measuring noted patient seen shows size visible visualized').split(' '));

  // Only German marks its nouns with a capital letter; in an English text every word with content counts.
  const ENGLISH = /(?<!\p{L})(?:the|of|with|no|is|are|and)(?!\p{L})/iu;

  // "gross", "unauffaellig", but not "Pleuraerguss" and "Pleuraempyem"
  const plain = word => word.toLowerCase().replace(/ß/g, 'ss').replace(/ae(?!rg|mpy)/g, 'ä').replace(/oe/g, 'ö').replace(/ue/g, 'ü');
  const stem = word => { const p = plain(word), s = p.replace(/(?:ären|ärer|äres|äre|är|aris|ungen|ung|ischen|ischer|isches|ische|isch|igen|iger|iges|ige|en|er|es|em|n|e|s)$/, ''); return s.length >= 4 || (s.length === 3 && p.length <= 4) ? s : p; };
  const NEUTRAL_STEMS = new Set([...NEUTRAL].map(stem));
  function distance(a, b, max) {
    if (Math.abs(a.length - b.length) > max) return max + 1;
    let row = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const next = [i];
      for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      row = next;
    }
    return row[b.length];
  }
  // Words that look like a typo of each other and are none, and beginnings that change what a word means.
  const CONFUSABLE = [['hyper', 'hypo'], ['mikro', 'makro'], ['abdu', 'addu'], ['medial', 'median'], ['ileum', 'ilium'], ['ileus', 'ileum'], ['adenom', 'adenos'], ['fibrom', 'fibros'], ['karzinom', 'karzinoid'],
    ['intra', 'inter'], ['peritoneal', 'peroneal'], ['vergrössert', 'vergröbert'], ['lymphom', 'lymphöd'], ['skleros', 'stenos'], ['adenom', 'adenoid'], ['lipom', 'lipos'], ['myom', 'myos']];
  const PREFIX = new Set('un in a an sub retro para peri epi supra infra inter intra extra hyper hypo post prä anti ent mikro makro pseudo'.split(' '));
  const confusable = (a, b) => CONFUSABLE.some(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));
  const prefixed = (short, long) => long.endsWith(short) && PREFIX.has(long.slice(0, long.length - short.length));

  // The same word with another ending or a corrected typo, or about the same thing: part of a compound.
  function sameWord(a, b) {
    if (a.stem === b.stem || inflected(a, b)) return true;
    const [short, long] = a.stem.length <= b.stem.length ? [a.stem, b.stem] : [b.stem, a.stem];
    if (prefixed(short, long)) return false;
    if (short.length >= 4 && (long.startsWith(short) || long.endsWith(short))) return true;
    return typo(short, long);
  }
  // "Knie", "Knies": the stem alone does not tell for short words.
  function inflected(a, b) {
    const [short, long] = a.raw.length <= b.raw.length ? [a.raw, b.raw] : [b.raw, a.raw];
    return short.length >= 4 && long.startsWith(short) && /^(?:e?s|e?n|e|er|em)$/.test(long.slice(short.length));
  }
  function typo(short, long) {
    const max = short.length >= 8 ? 2 : short.length >= 5 ? 1 : 0;
    return max > 0 && short[0] === long[0] && distance(short, long, max) <= max && !confusable(short, long);
  }
  /* Does the other text say this word? "Erguss" and "Pleuraerguss", "Segment der Leber" and "Lebersegment" are the
     same, "Niere" does not cover "Nierenkarzinom": there the end of the word is something new. */
  function covered(word, others) {
    const s = word.stem;
    return others.some(other => {
      const o = other.stem;
      if (o === s || inflected(word, other)) return true;
      if (prefixed(s, o) || prefixed(o, s)) return false;
      if (s.length >= 4 && o.length > s.length && (o.startsWith(s) || o.endsWith(s))) return true;
      if (o.length < 4 || o.length >= s.length) return o.length >= s.length && typo(s, o);
      if (s.endsWith(o)) return true;
      if (!s.startsWith(o)) return typo(o, s);
      const rest = s.slice(o.length).replace(/^(?:en|er|n|s|e)(?=\p{L}{4})/u, '');
      return rest.length < 3 || NEUTRAL.has(rest) || NEUTRAL_STEMS.has(rest) || typo(o, s) || others.some(x => (x.stem.length >= 3 && (rest.endsWith(x.stem) || x.stem.endsWith(rest)))
        || (rest.length >= 6 && x.stem.startsWith(rest.slice(0, Math.max(6, rest.length - 2))) && !confusable(rest, x.stem))); // "Herz verbreitert", "Herzverbreiterung"
    });
  }
  /* "VCS" is "Vena cava superior", "LWK" is "Lendenwirbelkörper": abbreviations of one text that the other writes out,
     and the words they stand for. Returns the stems that need no further comparison. */
  function spelledOut(short, long) {
    const words = [...long.matchAll(/(?<!\p{L})\p{L}{2,}(?!\p{L})/gu)].map(m => m[0]), done = new Set();
    for (const [abbreviation] of short.matchAll(/(?<!\p{L})\p{Lu}{2,5}(?!\p{L})/gu)) {
      if (words.includes(abbreviation)) continue;
      const letters = [...abbreviation.toLowerCase()];
      let hit = null;
      for (let i = 0; i < words.length && !hit; i++) {
        const run = words.slice(i, i + letters.length);
        if (run.length === letters.length && run.every((w, k) => plain(w)[0] === letters[k])) hit = run;
        else if (words[i].length > 5 && new RegExp('^' + letters.join('\\p{Ll}+'), 'iu').test(words[i])) hit = [words[i]];
      }
      if (hit) for (const w of [abbreviation, ...hit]) done.add(stem(w));
    }
    return done;
  }
  /* The words above in a form the patterns know: a corrected typo ("unaufällig") or "ae" for "ä" changes no fact. */
  const SPELLING = new Map(('rechts links beidseits beidseitig unauffällig auffällig regelrecht regelhaft regulär altersentsprechend intakt erhalten durchgängig mittelständig zeitgerecht ausgeschlossen ' +
    'möglich möglicherweise fraglich wahrscheinlich vermutlich ehesten verdacht verdächtig malignomsuspekt vereinbar hinweis proximal distal medial lateral ventral dorsal anterior posterior superior inferior zentral peripher ' +
    'vergrößert vergröbert verkleinert größenzunahme größenabnahme progredient regredient größenprogredient größenregredient rückläufig unverändert verändert konstant hyperdens hypodens hyperintens hypointens ' +
    'erweitert verengt chronisch verschlossen disloziert undisloziert vollständig unvollständig komplett inkomplett oberlappen unterlappen mittellappen').split(' ').map(w => [stem(w), w]));
  const known = new Map();
  function spelled(word) {
    const s = stem(word);
    if (word.length < 6 || /ung(?:en)?$/.test(word)) return word; // "Veränderung" is no typo of "verändert"
    if (!known.has(s)) {
      const max = s.length >= 10 ? 2 : s.length >= 7 ? 1 : 0;
      const near = SPELLING.has(s) ? s : max ? [...SPELLING.keys()].find(k => k[0] === s[0] && distance(k, s, max) <= max && k !== 'un' + s && s !== 'un' + k) : null;
      if (known.size > 5000) known.clear();
      known.set(s, near ? SPELLING.get(near) : null);
    }
    const right = known.get(s);
    return right && !word.toLowerCase().startsWith(right) ? (/^\p{Lu}/u.test(word) ? right[0].toUpperCase() + right.slice(1) : right) : word;
  }
  const expand = text => ABBREVIATIONS.reduce((t, [pattern, full]) => t.replace(pattern, full), text).replace(/(?<!\p{L})\p{L}{6,}(?!\p{L})/gu, spelled);

  const isSide = word => Object.values(SIDES).some(s => s.test(word));
  const isCertainty = word => Object.values(CERTAINTY).some(s => s.test(word));
  const allWords = text => [...text.matchAll(/(?<!\p{L})\p{L}{3,}(?:-\p{L}+)*(?!\p{L})/gu)];
  function contentWords(text) {
    const taken = numbers(text); // months, "zwei", "III"
    return allWords(text)
      .filter(m => !taken.some(n => m.index >= n.start && m.index < n.end))
      .filter(([w]) => !NEUTRAL.has(w.toLowerCase()) && !NEUTRAL.has(plain(w)) && !isSide(w) && !NEGATED.test(w) && !NORMAL.test(w) && !isCertainty(w) && !Object.hasOwn(NUMBER_WORDS, w.toLowerCase()))
      .map(m => ({ text: m[0], stem: stem(m[0]), raw: plain(m[0]), start: m.index, noun: /^\p{Lu}/u.test(m[0]) }));
  }

  const sentences = text => (text.trim() ? ReportCheck.sentences(text).map(([start, end]) => text.slice(start, end)) : []);
  const share = (words, others) => (words.length ? words.filter(w => others.some(o => sameWord(w, o))).length / words.length : 0);
  const quote = text => text.replace(/\s+/g, ' ').trim();

  /* Sentences that say the same, whatever was split, joined or moved: [{ before: [text], after: [text] }]. */
  function groups(original, revised) {
    const read = text => ({ text, words: contentWords(expand(text)), all: allWords(expand(text)).map(m => ({ stem: stem(m[0]), raw: plain(m[0]) })), facts: numbers(text).map(n => n.value), group: null });
    const before = sentences(original).map(read), after = sentences(revised).map(read);
    const list = [];
    const join = (a, b) => {
      if (a.group && a.group === b.group) return;
      const target = a.group || b.group || { before: [], after: [] };
      if (!list.includes(target)) list.push(target);
      for (const [item, key] of [[a, 'before'], [b, 'after']]) {
        if (item.group === target) continue;
        if (item.group) { // both belong to a group already: one group
          const other = item.group;
          for (const k of ['before', 'after']) for (const x of other[k]) { x.group = target; target[k].push(x); }
          list.splice(list.indexOf(other), 1);
        } else { item.group = target; target[key].push(item); }
      }
    };
    const score = (a, b) => {
      // "Unauffälliger Befund." has no other words to compare.
      const [x, y] = a.words.length && b.words.length ? [a.words, b.words] : a.words.length || b.words.length ? [[], []] : [a.all, b.all];
      const base = Math.max(share(x, y), share(y, x));
      return base ? base + 0.1 * Math.min(share(x, y), share(y, x)) + 0.05 * a.facts.filter(f => b.facts.includes(f)).length : 0;
    };
    const best = (item, others, order) => others.reduce((top, o) => { const s = order(item, o); return s > top.s ? { s, o } : top; }, { s: 0.45, o: null }).o;
    for (const a of before) { const b = best(a, after, score); if (b) join(a, b); }
    for (const b of after) if (!b.group) { const a = best(b, before, (x, y) => score(y, x)); if (a) join(a, b); }
    for (const a of before) if (!a.group) list.push({ before: [a], after: [] });
    for (const b of after) if (!b.group) list.push({ before: [], after: [b] });
    return list.map(g => ({ before: before.filter(x => g.before.includes(x)).map(x => x.text), after: after.filter(x => g.after.includes(x)).map(x => x.text) }));
  }

  /* ---- Comparing ---- */

  const sidesIn = text => {
    const set = new Set();
    for (const [side, pattern] of [...Object.entries(SIDES), ...Object.entries(SIDE_PARTS)]) if (pattern.test(text)) for (const s of side === 'both' ? ['right', 'left'] : [side]) set.add(s);
    return set;
  };
  const clauses = text => text.split(/[,;:()\n]|\s(?:und|sowie|aber|jedoch|and|but)\s/i);
  const equal = (a, b) => a.size === b.size && [...a].every(x => b.has(x));

  // Which side (or number) stands with which word: finds "rechts 14 mm, links 12 mm" -> "rechts 12 mm, links 14 mm".
  function swapped(before, after, read) {
    const table = text => clauses(text).map(c => {
      const words = contentWords(c), denied = NEGATED.test(c) ? words.map(w => ({ stem: 'no ' + w.stem })) : []; // "links kein Erguss, rechts Erguss"
      return { words: [...words, ...denied, ...numbers(c).map(n => ({ stem: n.value }))], facts: read(c) };
    });
    const a = table(before), b = table(after);
    const of = (list, word) => { const hits = list.filter(c => c.words.some(w => w.stem === word)); return hits.length === 1 && hits[0].facts.size === 1 ? [...hits[0].facts][0] : null; };
    return a.some(c => c.words.some(w => { const x = of(a, w.stem), y = of(b, w.stem); return x && y && x !== y && w.stem !== x; }));
  }

  const shown = n => (n.startsWith('date ') ? n.slice(5) : n.replace(/(\d)\.(\d)/, '$1,$2')); // of a number
  function compareGroup(g, whole, add) {
    const before = g.before.join(' '), after = g.after.join(' ');
    if (quote(before) === quote(after)) return;
    // "Kein Hinweis auf Stauung" denies the finding, it is no suspicion.
    const full = [before, after].map(text => expand(text).replace(NO_SIGN, '$1 '));

    const [n1, n2] = full.map(t => [...new Set(numbers(t).map(n => n.value))]);
    const gone = n1.filter(n => !n2.includes(n)), fresh = n2.filter(n => !n1.includes(n));
    if (gone.length || fresh.length) add('number', gone.map(shown).join(', '), fresh.map(shown).join(', '));
    else if (n1.length > 1 && swapped(...full, c => new Set(numbers(c).map(n => n.value)))) add('number', quote(before), quote(after), true);

    const [s1, s2] = full.map(sidesIn);
    if (!equal(s1, s2)) add('side', [...s1].join('+'), [...s2].join('+'));
    else if (s1.size > 1 && swapped(...full, sidesIn)) add('side', quote(before), quote(after), true);

    const uncertain = t => NOT_EXCLUDED.test(t) || /\?/.test(t) || Object.values(CERTAINTY).some(c => c.test(t));
    const levels = t => (NOT_EXCLUDED.test(t) || /\?/.test(t) ? ['possible'] : []).concat(Object.keys(CERTAINTY).filter(k => CERTAINTY[k].test(t)));
    const [c1, c2] = full.map(levels);
    if (uncertain(full[0]) !== uncertain(full[1]) || (c1.length && c2.length && !c1.some(x => c2.includes(x)))) add('certainty', quote(before), quote(after));

    const [m1, m2] = full.map(t => t.replace(new RegExp(NOT_EXCLUDED, 'giu'), ' '));
    if (negationChanged(m1, m2)) add('negation', quote(before), quote(after));
    // "Keine Fraktur" and "keine akute Fraktur" exclude different things.
    if (NEGATED.test(m1) && NEGATED.test(m2) && LIMITED.test(m1) !== LIMITED.test(m2)) add('certainty', quote(before), quote(after));
    for (const [a, b] of OPPOSITES) {
      const has = [a.test(m1), b.test(m1), a.test(m2), b.test(m2)];
      if ((has[0] && !has[1] && !has[2] && has[3]) || (!has[0] && has[1] && has[2] && !has[3])) {
        const word = (t, p) => p.exec(t)[0];
        add('other', word(m1, has[0] ? a : b), word(m2, has[0] ? b : a));
      }
    }
    for (const [own, other] of [PROJECTIONS, [...PROJECTIONS].reverse()]) if (own.test(m1) && !other.test(m1) && other.test(m2)) add('other', own.exec(m1)[0], other.exec(m2)[0]);
    // One finding more, less or replaced inside a sentence that is otherwise the same.
    const [w1, w2] = full.map(contentWords), done = new Set([...spelledOut(before, whole.revised), ...spelledOut(after, whole.original)]);
    const only = (list, others, small = false) => list.filter((w, i) => (small || w.noun || whole.english) && !done.has(w.stem) && !covered(w, others) && list.findIndex(x => x.stem === w.stem) === i);
    const extra = only(w2, whole.before), lost = only(w1, whole.after);
    const names = words => words.map(w => w.text).join(', ');
    if (extra.length && lost.length) add('other', names(lost), names(extra));
    else if (extra.length) add('added', '', names(extra));
    else if (lost.length) add('missing', names(lost), '');
    else {
      // "verkalkt" -> "nekrotisch". One such word alone comes and goes with rephrasing, a replaced one does not.
      const [other, instead] = [only(w1, whole.after, true), only(w2, whole.before, true)];
      if (other.length && instead.length) add('other', names(other), names(instead));
    }
  }

  // "Kein Erguss" -> "Erguss"; "Erguss" -> "kein Erguss"; "Leber unauffällig" -> "Leber".
  function negationChanged(before, after) {
    const count = t => (t.match(new RegExp(NEGATED, 'giu')) || []).length, normal = t => NORMAL.test(t);
    const a = count(before), b = count(after);
    if ((a > 0 || normal(before)) !== (b > 0 || normal(after))) return true;
    const list = t => /(?:^|\s)(?:oder|noch|und|sowie|bzw\.?|or|nor|and)\s/i.test(t);
    if (a && b && a !== b && !list(a < b ? before : after)) return true;
    return a !== b && deniedOtherwise(before, after);
  }
  // A word that was denied in its own clause and no longer is, or the other way round.
  // "Lunge ohne Infiltrat" is one statement about an organ, "Divertikulose ohne Entzündung" names a finding first.
  const ORGAN = W('Lung(?:en?)?|Leber|Milz|Nieren?|Nebennieren?|Pankreas|Gallenblase|Gallenwege|Harnblase|Harnleiter|Magen|Dünndarm|Kolon|Darm|Schilddrüse|Prostata|Uterus|Herz|Mediastinum|Aorta|Arterien?|Venen?|Gefäße|Karotis|ACI|ACC|Hirnparenchym|Parenchym|Skelett|Weichteile|lungs?|liver|spleen|kidneys?|pancreas|gallbladder|heart|mediastinum|arter(?:y|ies)|veins?|bowel|thyroid|brain', '');
  const bareOrgan = c => /\p{L}/u.test(c) && !/\d/.test(c) && contentWords(c).every(w => ORGAN.test(w.text)) && ORGAN.test(c);
  const denialClauses = text => text.split(/[;:()\n.]|,|\s(?:aber|jedoch|but)\s|\s(?=(?:ohne|kein(?:e[nmrs]?)?|weder|no|without)\s)/i)
    .reduce((list, c) => { if (/^\s*(?:ohne|kein|weder|no|without)/i.test(c) && list.length && bareOrgan(list.at(-1))) list[list.length - 1] += ' ' + c; else list.push(c); return list; }, []);
  function deniedOtherwise(before, after) {
    const table = t => denialClauses(t).map(c => ({ words: contentWords(c), no: NEGATED.test(c), open: !NEGATED.test(c) && /(?:^|\s)(?:oder|noch|sowie|und|or|nor)\s/i.test(c) }));
    const x = table(before), y = table(after);
    const status = (rows, word) => { const hits = rows.filter(c => c.words.some(w => w.stem === word)); return hits.length === 1 && !hits[0].open ? hits[0].no : null; };
    return x.some(c => c.words.some(w => { const s = status(x, w.stem), u = status(y, w.stem); return s !== null && u !== null && s !== u; }));
  }

  function changes(original, revised) {
    if (quote(original) === quote(revised)) return [];
    const list = [], seen = new Set();
    const add = (kind, before, after, swapped = false) => {
      const key = [kind, before, after].join('|');
      if (!seen.has(key)) { seen.add(key); list.push({ kind, before, after, ...(swapped ? { swapped } : {}) }); }
    };
    const whole = { original, revised, before: contentWords(expand(original)), after: contentWords(expand(revised)), english: ENGLISH.test(original) };
    for (const g of groups(original, revised)) {
      if (g.before.length && g.after.length) compareGroup(g, whole, add);
      else {
        // A sentence without counterpart. Its words may still stand elsewhere (joined or moved text).
        const text = quote([...g.before, ...g.after].join(' ')), words = contentWords(expand(text));
        const known = share(words, g.before.length ? whole.after : whole.before);
        const silent = !words.length && !numbers(text).length && ![NEGATED, NORMAL, ...Object.values(SIDES), ...Object.values(CERTAINTY)].some(p => p.test(expand(text)));
        if (silent || !/[\p{L}\d]/u.test(text) || (/^[^.!?]{1,60}:$/.test(text) && !/\d/.test(text)) || (words.length && known === 1 && !numbers(text).length)) continue;
        add(g.before.length ? 'missing' : 'added', g.before.length ? text : '', g.before.length ? '' : text);
      }
    }
    return list;
  }

  /* ---- A line of a drafted impression against the sentences of the findings it rests on (draft.js) ---- */

  // "53 mm" may become "5,3 cm" or "5 cm", but not "54 mm".
  function sameAmount(source, line) {
    if (source === line) return true;
    const read = value => /^(\d+(?:\.(\d+))?) (mm|cm)$/.exec(value), a = read(source), b = read(line);
    if (!a || !b) return false;
    const value = Number(a[1]) * (a[3] === b[3] ? 1 : a[3] === 'cm' ? 10 : 0.1), decimals = (b[2] || '').length;
    return (a[3] !== b[3] || (a[2] || '').length > decimals) && Math.abs(value - Number(b[1])) <= 0.5 / 10 ** decimals + 1e-9;
  }

  /* What the line says and its sentences do not: [{ kind, before, after }], kinds as in `changes`; says: true if the line is
     the one that excludes something or is unsure about it. Shortening is wanted, so nothing is said about what is missing.
     elsewhere: the word stands in another sentence of the report ("ZVK 4 cm oberhalb der Carina" for the tube), added: nowhere.
     diagnosis: a new word that says what it is ("Karzinom" for a mass). What a line excludes may come from the question
     ("Kein Nachweis einer Pneumonie"). */
  const DIAGNOSIS = /karzinom|sarkom|lymphom|melanom|gliom|blastom|meningeom|schwannom|adenom|metasta|malign|tumor|neoplas|pneumoni|emboli|thrombos|infarkt|infarct|abszess|abscess|itis$|zirrho|cirrho|tuberkul|tubercul|ischämi|ischemi|carcinom|sarcom|lymphoma|perforation|ileus/i;
  function unsupported(line, sources, { report = '', question = '' } = {}) {
    const read = text => expand(text).replace(NO_SIGN, '$1 ').replace(new RegExp(NOT_EXCLUDED, 'giu'), ' fraglich ');
    const out = read(line), all = sources.map(read), source = all.join('\n'), list = [];
    const add = (kind, before, after, more = {}) => list.push({ kind, before, after, ...more });
    const words = contentWords(out);
    // Only sentences that speak of the same thing decide whether something is there, excluded or doubtful.
    const about = all.filter(s => share(contentWords(s), words) > 0), related = about.length ? about : all;
    const quoted = related.map(s => quote(sources[all.indexOf(s)])).join(' ');

    const values = numbers(source).map(n => n.value), fresh = [...new Set(numbers(out).map(n => n.value))].filter(n => !values.some(v => sameAmount(v, n)));
    if (fresh.length) add('number', '', fresh.map(shown).join(', '));
    else if (values.length > 1 && swapped(source, out, c => new Set(numbers(c).map(n => n.value)))) add('number', quoted, quote(line), { swapped: true });

    const [s1, s2] = [sidesIn(source), sidesIn(out)], single = SIDES.right.test(source) || SIDES.left.test(source);
    if ([...s2].some(s => !s1.has(s)) || (s2.size === 1 && s1.size === 2 && !single)) add('side', [...s1].join('+'), [...s2].join('+'));
    else if (!list.some(m => m.swapped) && s1.size > 1 && swapped(source, out, sidesIn)) add('side', quoted, quote(line), { swapped: true });

    // "Fraktur BWK 8 ohne Hinterkantenbeteiligung" describes a fracture; "Pankreas regelrecht" describes nothing there.
    const denies = t => NEGATED.test(t) || NORMAL.test(t), clauses = denialClauses(source).filter(c => contentWords(c).length || denies(c));
    const near = clauses.filter(c => share(contentWords(c), words) > 0);
    const absent = denies(out) ? !related.some(denies) : clauses.length > 0 && (near.length ? near : clauses).every(denies);
    if (absent || deniedOtherwise(source, out)) add('negation', quoted, quote(line), { says: denies(out) });

    const uncertain = t => /\?/.test(t) || Object.values(CERTAINTY).some(c => c.test(t));
    if (uncertain(out) ? !all.some(uncertain) : related.length && related.every(uncertain)) add('certainty', quoted, quote(line), { says: uncertain(out) });
    for (const [a, b] of OPPOSITES) {
      const pair = a.test(source) && !b.test(source) && b.test(out) && !a.test(out) ? [a, b] : b.test(source) && !a.test(source) && a.test(out) && !b.test(out) ? [b, a] : null;
      if (pair) add('other', pair[0].exec(source)[0], pair[1].exec(out)[0]);
    }
    const stands = known => { const others = contentWords(expand(known)), done = spelledOut(line, known); return w => done.has(w.stem) || covered(w, others); };
    const here = stands(sources.join('\n')), asked = stands(question), written = contentWords(expand(report)), anywhere = w => written.some(o => o.stem === w.stem || inflected(o, w));
    const excluded = new Set(denialClauses(out).filter(denies).flatMap(contentWords).map(w => w.stem));
    const news = words.filter((w, i) => !here(w) && !(excluded.has(w.stem) && asked(w)) && !list.some(m => m.kind === 'other' && m.after.includes(w.text)) && words.findIndex(x => x.stem === w.stem) === i);
    const kindOf = w => (DIAGNOSIS.test(w.text) && !excluded.has(w.stem) ? 'diagnosis' : anywhere(w) ? 'elsewhere' : 'added');
    for (const [kind, some] of ['diagnosis', 'elsewhere', 'added'].map(k => [k, news.filter(w => kindOf(w) === k)])) if (some.length) add(kind, '', some.map(w => w.text).join(', '));
    return list;
  }
  /* Does the text describe something abnormal that no line mentions? A line that only names the same structure ("AFS links
     mit Plaques" for "AFS rechts verschlossen") does not mention it. */
  function leftOut(sentence, lines) {
    // "Oberbauch: …" is a heading, "Leber, Milz und Pankreas regelrecht" one statement.
    const text = expand(sentence).replace(/^[^:.;,]{2,50}:\s+/, '').replace(/(?:\p{L}+,\s+)+(?=\p{L}+\s+(?:und|sowie|and)\s[^,;]*$)/u, list => (NORMAL.test(sentence) ? list.replace(/,/g, '') : list));
    const abnormal = denialClauses(text).filter(c => !NEGATED.test(c) && !NORMAL.test(c)).flatMap(contentWords);
    return (abnormal.some(w => w.noun) || abnormal.length > 1) && !lines.some(line => share(abnormal, contentWords(expand(line))) > 0.5);
  }

  /* The user may edit a suggestion before applying it. What they set themselves is their decision; what the model
     changed stays in the list even if they edited the same sentence. Returns the changes of now that go back to model. */
  function byModel(model, now) {
    const overlap = (a, b) => a === b || (a && b && (a.includes(b) || b.includes(a)));
    return now.filter(c => model.some(m => {
      if (c.kind !== m.kind) return false;
      if (['added', 'elsewhere', 'diagnosis'].includes(c.kind)) return overlap(c.after, m.after) || share(contentWords(m.after), contentWords(c.after)) > 0;
      if (!overlap(c.before, m.before)) return false;
      if (c.swapped || m.swapped || c.kind === 'negation' || c.kind === 'certainty' || c.kind === 'missing' || !m.after) return true;
      return c.after.split(', ').some(value => m.after.split(', ').includes(value));
    }));
  }

  return { tidy, changes, unsupported, leftOut, byModel, numbers, groups };
});
