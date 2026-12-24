/* Do the findings and the impression say the same? (user request 2026-12-24) Part of the check when copying, in addition to
   the sides (report-check.js). Plain rules, no AI, no network. It points at two spots, it does not know which one is right.

   number    the same finding has another size             "23 mm" / "32 mm"
   level     another vertebra, segment, rib or ray        "LWK 1" / "LWK 3"
   position  another part or place                        "distaler Radius" / "proximaler Radius", "Oberlappen" / "Unterlappen"
   negation  excluded in one section, there in the other  "Kein Pleuraerguss" / "mit begleitendem Pleuraerguss"
   course    opposite course                              "18 mm, vormals 27 mm" / "Größenzunahme"
   size      a size that cannot be: probably the unit     "Aorta 52 cm" (one spot only)

   As with the sides a missed conflict is better than a false alarm: whatever could also fit the other section stays
   silent (another lesion of the same kind, "weitere", "möglich", a word the lists do not know).

   run(sections) -> [{ type, first, second? }], places as in report-check.js; first is the spot in the impression. */
(function (root, factory) {
  const load = (name, file) => root[name] || (typeof require === 'function' ? require(file) : null);
  const api = factory(load('ReportCheck', './report-check.js'), load('ReportText', './report-text.js'), load('Measurements', './measurements.js'));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Consistency = api;
})(globalThis, function (ReportCheck, ReportText, Measurements) {
  'use strict';

  const word = (list, flags = 'iu') => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, flags);
  const overlap = (a, b) => a.some(x => b.includes(x));

  /* ---- Vocabulary ---- */

  // Kinds of findings, matched anywhere in a word; the first match counts.
  const KINDS = [
    ['fracture', /fraktur(?!nachweis|ausschluss|system)|sinterung|infraktion|berstung|keilwirbel|fractur/i],
    ['disc', /bandscheibenvorf|prolaps|extrusion|sequest|^(?:BSV|NPP)$|diskushern|herniation/i], ['protrusion', /protrusion|vorwölbung/i],
    ['slip', /listhes/i], ['shift', /^mittellinien|^midline/i], ['osteochondrosis', /osteochondros/i], ['discitis', /dis[zc]itis/i], ['osteolysis', /osteoly/i],
    ['arthrosis', /arthros(?!kop)|arthrot|arthropath/i], ['tear', /riss(?:e[ns]?|es)?$|ruptur|(?<!s)tear$/i],
    ['bulk', /lymphom|bulk/i], ['nodes', /lymphkn|lymphad|^LK$/i],
    ['subdural', /^SDH$|subdural/i], ['epidural', /^EDH$|epiduralhäm/i], ['subarachnoid', /^SAB$|subarachnoid/i], ['scalp', /galea/i], ['contusion', /kontusion|contusion/i],
    ['bleeding', /blutung|hämatom|hematoma|hemorrhag|^ICB$/i], ['aneurysm', /aneurysm/i],
    ['metastasis', /metasta|filia/i], ['carcinoma', /karzinom|carcinom|^(?:HCC|CCC|RCC)$/i], ['polyp', /polyp(?!ö)/i],
    ['collection', /hygrom|serom|lymphozele|verhalt$/i], ['abscess', /abs[zc]e[sß]/i], ['necrosis', /nekrose|necrosis/i],
    ['cyst', /zyst(?!it|ekt|osk|isch)|cyst(?!it|ect|ic)/i],
    // Adenom, Meningeom, Schwannom, Kavernom …: each name is a kind of its own.
    ['tumor', /(?:aden|granul|lip|menin?gi|menin?ge|schwann|neurin|kavern|cavern|angi|my|fibr|gli|sark|sarc|hamart|osteo|enchondr|melan|teratom|blast|thym|insulin|papill)om(?:e[nsa]?|s|as?)?$/i],
    ['whiteMatter', /marklager|mikroangiopath|leu[kc]oaraios|leukenzephalop/i],
    ['mass', /rundherd|nodul(?!är)|knoten(?!mark)|herd(?:e[ns]?)?$|raumforderung|läsion|lesion|tumor(?!nachs)|^mass$|areal$|^primarius|^IPMN$|^FNH$/i],
    ['stone', /konkrement|stein(?:e[ns]?)?$|lithiasis|calcul|stones?$/i],
    ['dissection', /dissektion|dissection/i], ['stenosis', /stenos|^enge$|engstelle|einengung/i], ['occlusion', /verschluss|verschlüss|okklusion|verschlossen|occlu/i], ['thrombosis', /thrombos|thrombus|thromben/i], ['embolism', /embol/i],
    ['opacity', /infiltrat|pneumoni|konsolid|consolid|milchglas|ground-glass/i], ['atelectasis', /atelekt|atelect|dystelekt/i],
    ['infarct', /infarkt|infarct/i], ['gliosis', /gliose/i], ['hernia', /hernie|hernia$/i], ['effusion', /erg[uü]ss|effusion/i], ['pneumothorax', /pneumothora/i], ['scar', /narbe|scar$/i]
  ];
  const ANY_BLEEDING = ['subdural', 'epidural', 'subarachnoid', 'contusion', 'scalp'], TUMORS = ['metastasis', 'carcinoma', 'polyp', 'tumor', 'bulk', 'necrosis', 'osteolysis'];
  const wide = (a, b) => (a === 'mass' && TUMORS.includes(b)) || (a === 'bleeding' && ANY_BLEEDING.includes(b)) || (a === 'nodes' && b === 'bulk');
  // The same finding, or a general word for it ("Herd" for "Hämangiom").
  const sameKind = (a, b) => (a.kind === b.kind ? a.kind !== 'tumor' || a.name === b.name : wide(a.kind, b.kind) || wide(b.kind, a.kind));
  // Words that may describe the same change. They never prove a conflict, they only keep the check silent.
  const RELATED = [
    ['disc', 'protrusion', 'stenosis', 'osteochondrosis'], ['opacity', 'atelectasis', 'mass', 'scar', 'contusion'], ['thrombosis', 'embolism', 'occlusion', 'stenosis', 'dissection', 'aneurysm'],
    ['mass', 'cyst', 'abscess', 'collection', 'necrosis', 'aneurysm', 'fracture', 'nodes', 'bulk', 'infarct', 'gliosis', 'bleeding', 'stone'], ['fracture', 'osteolysis', 'metastasis', 'slip'],
    ['bleeding', 'contusion', 'infarct', 'collection', 'subdural', 'epidural', 'subarachnoid'], ['abscess', 'collection', 'cyst', 'necrosis'], ['effusion', 'collection'], ['infarct', 'gliosis', 'whiteMatter'], ['metastasis', 'nodes', 'bulk'], ['aneurysm', 'thrombosis'], ['tear', 'bleeding']
  ];
  const related = (a, b) => a.kind && b.kind && (sameKind(a, b) || a.kind === 'tumor' && b.kind === 'tumor' || RELATED.some(l => l.includes(a.kind) && l.includes(b.kind)));

  // Structures that are easily confused. A finding at one of them, named at another one of the same line, is a conflict.
  const SIBLINGS = [
    ['upperLobe', 'middleLobe', 'lowerLobe'], ['frontal', 'temporal', 'parietal', 'occipital', 'cerebellum'], ['medialMeniscus', 'lateralMeniscus'],
    ['internalCarotid', 'externalCarotid', 'commonCarotid', 'vertebralArtery'], ['middleCerebral', 'anteriorCerebral', 'posteriorCerebral'],
    ['commonIliac', 'externalIliac', 'internalIliac', 'commonFemoral', 'superficialFemoral', 'deepFemoral', 'popliteal', 'anteriorTibial', 'posteriorTibial', 'fibularArtery'],
    ['aortaAscending', 'aortaArch', 'aortaDescending', 'aortaAbdominal'],
    ['cecum', 'colonAscending', 'colonTransverse', 'colonDescending', 'sigmoid', 'rectum'],
    ['pancreasHead', 'pancreasBody', 'pancreasTail'], ['radius', 'ulna', 'humerus', 'scaphoid'], ['tibia', 'fibula', 'femur', 'patella', 'calcaneus'],
    ['liver', 'spleen', 'kidney', 'adrenal', 'pancreas'], ['maxillarySinus', 'frontalSinus', 'sphenoidSinus']
  ];

  const GROW = word('(?:größen)?progredien\\p{L}*|progress(?:ion|ive\\p{L}*)?|(?:größen|volumen)?zunahme|zunehmend\\p{L}*|zugenommen|(?:größen)?wachstum|wachsend\\p{L}*|gewachsen\\p{L}*|größer\\s+(?:als|geworden)|jetzt\\s+größer|enlarging|increas\\p{L}*|grown|growth|larger\\s+than');
  const SHRINK = word('(?:größen)?regredien\\p{L}*|regression|(?:größen|volumen)?abnahme|abnehmend\\p{L}*|abgenommen|rückläufig\\p{L}*|rückgang|rückbildung|verkleinerung|schrumpf\\p{L}*|geschrumpft|kleiner\\s+(?:als|geworden)|jetzt\\s+kleiner|decreas\\p{L}*|shrunk\\p{L}*|shrinking|smaller\\s+than');
  const STABLE = word('(?:größen)?konstant\\p{L}*|unverändert\\p{L}*|größenstabil\\p{L}*|stationär\\p{L}*|unchanged|stable');
  const NEW = word('neu(?:e[rsnm]?)?|neu\\s*aufgetreten\\p{L}*|new');

  // Said with reservation, about earlier times or about another finding: neither there nor excluded.
  const HEDGED = word('möglich\\p{L}*|fraglich\\p{L}*|DD|V\\.\\s?a\\.|Verdacht\\p{L}*|verdächtig\\p{L}*|\\p{L}*suspekt\\p{L}*|auszuschließen|wahrscheinlich\\p{L}*|bekannt\\p{L}*|Z\\.\\s?n\\.|Zustand|nach|alt(?:e[rnsm]?)?|ältere?\\p{L}*|konsolidiert\\p{L}*|(?:ver|aus|ge)heilt\\p{L}*|durchbaut\\p{L}*|posttraumatisch\\p{L}*|healed|healing|(?:vollständig\\p{L}*|komplett\\p{L}*)\\s+(?:rückläufig|regredient|resorbiert)\\p{L}*|ehemalig\\p{L}*|vormalig\\p{L}*|vormals|zuvor|früher\\p{L}*|chronisch\\p{L}*|resorbiert\\p{L}*|resorption|rückbildung|nicht\\s+mehr|Rest|Risiko|Prophylaxe|Therapie|possible|possibly|suspected|suspicious|known|old|prior|previous|resolved|versus|vs|oder');
  const NORMAL = word('unauffällig\\p{L}*|regelrecht\\p{L}*|regelhaft\\p{L}*|altersentsprechend\\p{L}*|altersgemäß\\p{L}*|normal\\p{L}*|intakt\\p{L}*|frei|offen|reizlos\\p{L}*|zart\\p{L}*|kein\\p{L}*|ohne|o\\.\\s?B\\.?|unremarkable|patent|intact|clear|no');

  /* Findings that one section excludes and the other one names. is: the word itself; like: other words that may describe
     it, then nothing is concluded from "kein"; shows: [words, place] that prove it without naming it; not: what looks
     like it and is something else. */
  const entire = pattern => new RegExp(`(?<!\\p{L})(?:${pattern.source})(?!\\p{L})`, 'giu');
  const CONCEPTS = [
    { id: 'effusion', is: /(?:pleura|begleit|perikard|(?:knie|sprung|hüft|schulter)?gelenk(?:s)?)?erg[uü]ss(?:e[sn]?|es)?|(?:pleural|pericardial|joint) effusions?/, like: /randwinkel|flüssigkeit|hämatothorax|empyem|verhalt|hydrops|hygrom|serom|fluid|blunt/i, nouns: { pleural: /pleura|begleit/i, pericardial: /peri[ck]ard/i, joint: /gelenk|joint/i } },
    { id: 'pneumothorax', is: /(?:spannungs|spitzen|rest|mantel|hämato|seropneumo)?pneumothora(?:x|ces)/, like: /pneu(?!mon)|luftsichel|lungenmantel/i },
    { id: 'fracture', is: /\p{L}*fraktur(?:e?n?|linien?|spalten?)|fractures?/u, like: /fissur|infraktion|sinterung|impression|deckplatte|keilwirbel|unterbrechung|stufe|absprengung|abriss|avuls|ausriss|höhenminder|osteolyse|kontinuität|disloz|weber|galeazzi|bruch|(?:trans|per)trochant|displac|broken|cortical/i, not: /frakturnachweis|frakturausschluss/i },
    { id: 'bleeding', is: /(?:hirn|kontusions|subarachnoidal|ventrikelein|(?:intra|epi|sub)(?:[cz]erebral|[ck]ranielle?n?r?s?|duralen?)?\s?)blutung(?:en)?|(?:intra(?:cerebral|zerebral)es?|subdural(?:es)?|epidural(?:es)?|subduralen?|epiduralen?)\s?hämatome?s?|(?:subdural|epidural)hämatome?s?|SDH|EDH|ICB|SAB|(?:intracranial|subdural|epidural|subarachnoid) (?:hemorrhage|hematoma)/, like: /blut|hämatom|hyperdens|hygrom|hämosiderin|bleed|hemorr|hemato|kontusion/i, head: true },
    { id: 'embolism', is: /lungen(?:arterien)?embolien?|LAE|pulmonary embol(?:ism|us|i)/, like: /embol|thromb|füllungsdefekt|aussparung|filling defect|clot/i, shows: [/füllungsdefekte?n?|(?:kontrastmittel|KM-?)?aussparung(?:en)?|thromb(?:us|en)|embol(?:us|i|en)|filling defects?/, /pulmonal|lungenarter|(?:lappen|segment)-?arter|pulmonary/i] },
    { id: 'dvt', is: /TVT|(?:tiefe\s+)?(?:bein|becken|unterschenkel|femoral)?venenthrombosen?|phlebothrombosen?/, like: /thromb|komprimier|füllungsdefekt/i, shows: [/thromb(?:us|en|osiert\p{L}*)/u, /(?<!\p{L})Vv?\.\s?(?:femoralis|poplitea|iliaca|tibialis|fibularis)|(?:bein|becken|unterschenkel|femoral|muskel)venen?/iu], not: /milzvene|pfortader|sinusvene|nierenvene|mesenterial/i },
    { id: 'hydronephrosis', is: /harn(?:auf)?stau(?:ung)?s?|hydronephrosen?|hydronephrosis/, like: /stau|erweiter|ektat|ampullär|NBKS|kelch|gestaut|dilat/i, not: /stauungszeichen/i },
    { id: 'ascites', is: /aszites|ascites/, like: /flüssigkeit|fluid/i },
    { id: 'pneumonia', is: /infiltrate?n?s?|pneumonien?|(?:lobär|broncho|unterlappen|oberlappen|mittellappen)pneumonien?|pneumonia/, like: /verschatt|konsolid|verdicht|milchglas|atelekt|transparenz|pneumonisch|opaci|consolid|infiltr/i },
    { id: 'disc', is: /bandscheibenvorf[aä]lle?|BSV|NPP|(?:bandscheiben)?prolaps|dis[kc] herniation/, like: /protrusion|vorwölbung|bulging|sequest|extrusion|vorfall|herniat/i },
    { id: 'endoleak', is: /endoleaks?/, like: /kontrastmittelübertritt|KM-?Austritt|persistierend|leak/i },
    { id: 'abscess', is: /\p{L}*abs[zc]e(?:ss|ß)(?:e[sn]?|es)?/u, like: /verhalt|empyem|einschmelz|flüssigkeit|collection/i },
    { id: 'appendicitis', is: /appendi[zc]itis/, like: /appendi/i },
    { id: 'splenomegaly', is: /splenomegalie|splenomegaly/, like: /milz|spleen/i },
    { id: 'nodes', is: /lymphadenopathien?|(?:pathologisch\s+)?vergrößerten?\s+lymphknoten|lymphadenopathy|enlarged lymph nodes/, like: /lymph|\bLK\b|nodal|bulk/i }
  ].map(c => ({ ...c, is: entire(c.is), shows: c.shows && [entire(c.shows[0]), c.shows[1]] }));
  // Between "kein" and the finding. Anything else limits what is excluded ("keine weitere", "kein relevanter").
  const PLAIN = word('Nachweis|Hinweise?|Anhalt|Zeichen|auf|für|eine[rsn]?|ein|von|oder|noch|und|bzw|sowie|evidence|of|signs?|or|and|sicher\\p{L}*|eindeutig\\p{L}*|akute[nrs]?|frische[nrs]?|acute|intrakranielle[nrs]?', 'giu');
  const NOT = 'kein(?:e[nrsm]?)?|ohne|nicht|weder|no|without|Ausschluss|fehlend\\p{L}*', DENIAL = word(NOT, 'giu'), DENIES = word(NOT);
  const DENIED_AFTER = /^\s*(?:ist |sind |war |is |was )?(?:beidseits |links |rechts |sicher |weiterhin )?(?:nicht (?:nachweisbar|abgrenzbar|erkennbar|sichtbar|vorhanden|nachzuweisen|nachgewiesen)|ausgeschlossen|not seen|excluded)(?!\p{L})/iu;
  // "Kein Nachweis einer akuten Traumafolge", "Unauffälliger Röntgenbefund": nothing of this can be in the findings.
  const TRAUMA = /(?<!\p{L})(?:keine?r?|ohne|no)\s+(?:(?:Nachweis|Hinweis|Anhalt|evidence)\s+(?:einer|eines|auf|auf eine|für|für eine|of)\s+)?(?:(?:akuten?|frischen?|eindeutigen?|sicheren?|acute)\s+)?(?:Traumafolgen?|traumatisch\p{L}*\s+(?:Verletzung|Läsion|Veränderung)\p{L}*|(?:knöchern|ossär)\p{L}*\s+(?:Verletzung|Traumafolge)\p{L}*|(?:traumatic|bony|osseous) injur(?:y|ies))(?=\s*[.!;]|\s*$)/iu;
  const ALL_NORMAL = /^\s*(?:Insgesamt\s+)?(?:Unauffällig|Regelrecht|Altersentsprechend|Normal|Unremarkable)\p{L}*\s+(?:\p{L}*[Bb]efund|Darstellung|Untersuchung|(?:CT|MRT|Röntgen)\p{L}*|study|examination|radiograph)\p{L}*(?:\s+(?:de[rs]|vo[nm]|of the)\s+[\p{L}\s-]{3,40})?\s*[.!]?\s*$/iu;
  const RULED_OUT = { trauma: ['fracture', 'pneumothorax', 'bleeding'], normal: ['fracture', 'pneumothorax', 'bleeding', 'embolism', 'dvt', 'pneumonia', 'abscess'] };

  /* Sizes nobody would measure, in mm: they are far beyond anything reported and only find a wrong unit ("52 cm" for
     "52 mm"). They are no medical limits. fits(info, text) decides what the measurement belongs to. */
  const at = (...ids) => info => info.places.some(id => ids.includes(id));
  const only = (info, ...kinds) => info.lesion.every(id => kinds.includes(id)) && !info.nouns.length;
  const AORTA = at('aorta', 'aortaRoot', 'aortaAscending', 'aortaArch', 'aortaDescending', 'aortaAbdominal');
  const ORGAN = word('Milz|Nieren?|Leber|spleen|kidneys?|liver'), ORGAN_PART = /parenchym|rinde|cortex|kortex|saum|becken|kelch|vene|vein|arterie|artery|gang|duct|hilus|hilum|akzessor|accessory|lappen|lobe|wand|wall|breite|dicke/i;
  const LIMITS = [
    [info => AORTA(info) && only(info, 'aneurysm'), 4, 200],
    [info => at('pulmonaryTrunk')(info) && only(info), 4, 120],
    [info => at('internalCarotid', 'commonCarotid', 'commonIliac', 'externalIliac', 'internalIliac', 'commonFemoral', 'popliteal', 'renalArtery')(info) && only(info, 'aneurysm'), 0, 150],
    [(info, text) => /rundherd|mikronodul|pulmonary nodule|lung nodule/i.test(text) && only(info, 'mass'), 0, 100],
    [info => info.lesion.includes('node'), 0, 250], [info => info.lesion.includes('stone'), 0, 150],
    [info => info.lesion.includes('shift'), 0, 40], [info => info.lesion.includes('slip') || info.lesion.includes('disc'), 0, 60],
    [info => at('pancreaticDuct')(info) && only(info), 0, 50], [info => at('bileDuct', 'portalVein')(info) && only(info), 0, 80],
    [(info, text) => at('kidney', 'spleen', 'liver')(info) && only(info) && ORGAN.test(text) && !ORGAN_PART.test(text), 20, 400],
    [info => info.lesion.includes('effusion') || info.lesion.includes('air'), 0, 250], [info => info.lesion.includes('intima'), 0, 10],
    [() => true, 0, 500]
  ];
  const LENGTH = /\p{L}*läng\p{L}*|\p{L}*lang(?:e[rnsm]?|streckig\p{L}*)?(?!\p{L})|strecke|(?:kranio|cranio)-?[kc]audal|reichend|length|long(?!\p{L})|Abstand|Distanz|entfernt|oberhalb|unterhalb|proximal\s+de|distal\s+de|ab\s+ano/iu;

  /* ---- Vertebrae, segments, ribs, rays ---- */

  const SPINE = { HWK: 'C', C: 'C', BWK: 'T', Th: 'T', T: 'T', LWK: 'L', L: 'L', SWK: 'S', S: 'S' }, HEIGHT = { C: 0, T: 7, L: 19, S: 24 };
  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  const COUNT = '(?:\\d{1,2}(?!\\d|[.,]\\d|\\s?(?:mm|cm|ml|x\\s?\\d))|[IVX]+)[ab]?(?!\\p{L})', LIST = `(${COUNT}(?:\\s?(?:,|/|-|–|und|bis|and|to)\\s?${COUNT})*)`;
  const SERIES = [
    ['segment', new RegExp(`(?<!\\p{L})\\p{L}*[Ss]egment(?:e[ns]?|s|es)?\\s?${LIST}`, 'gu')],
    ['rib', new RegExp(`(?<!\\p{L})\\p{L}*[Rr]ippen\\p{L}*\\s+${LIST}`, 'gu')], ['rib', /(?<![\d.])((?:\d{1,2}\.\s?(?:,|-|–|bis|und)\s?)*\d{1,2}\.)\s*(?:Rippe|rib)/gu],
    ['ray', new RegExp(`(?<!\\p{L})(?:MFK|MHK|Metatarsal\\p{L}*|Metakarpal\\p{L}*|Os\\s+meta\\p{L}+|Digitus|Dig\\.|Strahl)\\s?${LIST}`, 'gu')],
    ['ray', /(?<![\d.])(\d)\.\s*(?:Mittelfuß|Mittelhand|Finger|Zeh|Strahl)/gu]
  ];
  const VERTEBRA = /(?<![\p{L}\d][.-]?|wurzeln?\s|Wurzelkompression\s|Radix\s|Radikulopathie\s|roots?\s)(HWK|BWK|LWK|SWK|Th|[CTLS])\s?(\d{1,2})(?:\s?(\/|,|-|–|bis|und|to|and)\s?(?:(HWK|BWK|LWK|SWK|Th|[CTLS])\s?)?(\d{1,2}))?(?![\d\p{L}]|[.,]\d|\s?(?:mm|cm|ml|\/))/gu;
  const ORDINAL = /(?<![\p{L}\d])(\d{1,2})\.\s?(Hals|Brust|Lenden|Lumbal|Thorakal|Zervikal)wirbel\p{L}*/giu, ORDINAL_REGION = { hals: 'C', zervikal: 'C', brust: 'T', thorakal: 'T', lenden: 'L', lumbal: 'L' };
  const count = v => ROMAN[v.replace(/[ab]$/, '')] || parseInt(v, 10);
  /* [{ series, values, start, end }]. Vertebrae count from C1 = 1 on; a disc "L4/5" is its own series and also names
     both vertebrae. */
  function levels(text) {
    const list = [];
    for (const [series, pattern] of SERIES) for (const m of text.matchAll(pattern)) {
      const values = [], parts = [...m[1].matchAll(/(\d{1,2}|[IVX]+)[ab]?|-|–|bis|to/gu)].map(p => p[0]);
      parts.forEach((p, i) => {
        if (/^(?:-|–|bis|to)$/.test(p)) for (let v = values.at(-1) + 1; v < count(parts[i + 1] || ''); v++) values.push(v);
        else values.push(count(p));
      });
      list.push({ series, values, start: m.index, end: m.index + m[0].length });
    }
    for (const m of text.matchAll(ORDINAL)) list.push({ series: 'vertebra', values: [HEIGHT[ORDINAL_REGION[m[2].toLowerCase()]] + Number(m[1])], start: m.index, end: m.index + m[0].length });
    for (const m of text.matchAll(VERTEBRA)) {
      const [, region, first, join, second = region, last] = m, from = HEIGHT[SPINE[region]] + Number(first), place = { start: m.index, end: m.index + m[0].length };
      // "T2-hyperintens", "pT2", "T1": a sequence or a stage; "S6" a segment of the lung.
      if (!last && (region === 'T' && Number(first) < 5 || region === 'S')) continue;
      const to = last ? HEIGHT[SPINE[second]] + Number(last) + (last === '1' && first === '5' && region === second ? 4 : 0) : from; // "L5/1"
      if (join === '/' && to === from + 1) list.push({ series: 'disc', values: [from], ...place }, { series: 'vertebra', values: [from, to], ...place, disc: true });
      else if (/^(?:-|–|bis|to)$/.test(join) && to > from) list.push({ series: 'vertebra', values: Array.from({ length: to - from + 1 }, (_, i) => from + i), ...place, range: true });
      else list.push({ series: 'vertebra', values: last ? [from, to] : [from], ...place });
    }
    return list;
  }

  /* ---- Reading ---- */

  // What stands before "nach dorsal" is no place, and "Dorsalkippung" no position.
  const blank = m => ' '.repeat(m.length);
  const placesOnly = text => text.replace(/(?<!\p{L})(?:nach|to)\s+\p{L}+(?:\s+(?:und|and)\s+\p{Ll}+(?:al|or))?/giu, blank).replace(/(?<!\p{L})(?!Mittellinien)\p{L}+(?:kippung|dislokation|verlagerung|subluxation|projektion|abweichung)\p{L}*/giu, blank);

  /* One finding of a sentence with the words that belong to it: { kind, info, levels, text, start, end } (positions in the
     sentence). Excluded findings ("kein Erguss") are left out by Measurements.describe. */
  function pieces(sentence) {
    const about = Measurements.describe(placesOnly(sentence.text)), text = about.text, hits = [];
    for (const m of text.matchAll(/(?<!\p{L})\p{L}+/gu)) {
      const kind = KINDS.find(([, pattern]) => pattern.test(m[0]));
      // "Karzinomverdächtige Raumforderung" is a "Raumforderung".
      if (kind && !/verdächtig|suspekt/i.test(text.slice(m.index).match(/^[\p{L}-]+/u)[0])) hits.push({ kind: kind[0], name: m[0].toLowerCase().replace(/(om)(?:e[nsa]?|s|as?)?$/, '$1'), start: m.index, end: m.index + m[0].length });
    }
    const heading = sentence.lead ? Measurements.summary(Measurements.describe(sentence.lead), 0, sentence.lead.length) : null, above = levels(sentence.lead || '');
    let from = 0;
    return hits.map((hit, i) => {
      const next = hits[i + 1];
      let to = text.length;
      if (next) {
        const cuts = [...text.slice(hit.end, next.start).matchAll(/[;,]|\s(?:und|sowie|mit|bei|and|with)(?=\s)/giu)];
        to = cuts.length ? hit.end + cuts.at(-1).index : next.start;
      }
      const info = Measurements.summary(about, from, to), here = text.slice(from, to);
      const piece = { ...hit, from, to, text: here, info: heading ? Measurements.under(info, heading) : info, levels: [...above, ...levels(here)], above: above.length, sentence };
      from = to;
      return piece;
    });
  }

  const PARTS = ReportCheck.PARTS;
  const inside = (a, b) => (PARTS[a] || []).includes(b);
  // Could both be the same place, side and organ? Missing words fit everything.
  function samePlace(a, b) {
    return !a.places.length || !b.places.length || a.places.some(x => b.places.some(y => x === y || inside(x, y) || inside(y, x)));
  }
  function sameSide(a, b) {
    const one = list => list.filter(s => s === 'right' || s === 'left');
    const [x, y] = [one(a.sides), one(b.sides)];
    return !x.length || !y.length || a.sides.length !== x.length || b.sides.length !== y.length || overlap(x, y);
  }
  const ORGANS = [['liver', 'liverLobe'], ['lung', 'upperLobe', 'middleLobe', 'lowerLobe', 'lingula', 'pulmonaryArtery', 'hilum'], ['kidney'], ['spleen'], ['prostate']];
  const organs = info => ORGANS.map((ids, i) => (overlap(ids, info.places) ? i : -1)).filter(i => i >= 0);
  const sameOrgan = (a, b) => { const [x, y] = [organs(a), organs(b)]; return !x.length || !y.length || overlap(x, y); };

  const spot = (sentence, start, end) => ({ sectionId: sentence.sectionId, start: sentence.start + start, end: sentence.start + end, text: sentence.text.slice(start, end).replace(/\s+/g, ' ').trim() });
  const whole = sentence => spot(sentence, 0, sentence.text.replace(/[\s.;,]+$/, '').length);
  // A finding with the word that conflicts, without the rest of a long sentence.
  const around = (piece, start, end) => spot(piece.sentence, Math.min(piece.start, start), Math.max(piece.end, end));

  /* ---- The rules ---- */

  // Every number of a measurement in mm or ml: "12 x 8 mm".
  const MM = { mm: 1, cm: 10, ml: 1, ccm: 1, cm3: 1, mm3: 0.001 };
  function dimensions(item) {
    const list = [...item.text.replace(/³/g, '3').matchAll(/(\d+(?:[.,]\d+)?)\s?(mm3|cm3|mm|cm|ccm|ml)?/giu)];
    return list.map(m => { const scale = MM[(m[2] || item.unit).toLowerCase()]; return { value: Number(m[1].replace(',', '.')) * scale, step: scale / 10 ** (/[.,](\d+)/.exec(m[1])?.[1].length || 0) }; });
  }
  // "8 x 6 mm" may be given as its mean, 7 mm.
  const withMean = list => (list.length > 1 ? [...list, { value: list.reduce((sum, d) => sum + d.value, 0) / list.length, step: list[0].step }] : list);
  const equal = (a, b) => withMean(dimensions(a)).some(x => withMean(dimensions(b)).some(y => Math.abs(x.value - y.value) <= Math.max(x.step, y.step) / 2 + 1e-9));
  const VAGUE = /(?:ca\.|circa|etwa|rund|gut|knapp|fast|nahezu|zirka|gesamt|insgesamt|total|summe|approximately|about|almost|nearly)\s*$/iu;

  // What sits at a vertebra or a rib is not in the lung.
  const skeletal = p => p.levels.some(l => l.series !== 'segment'), SKELETON = ['sacrum', 'spinalCanal', 'neuralForamen', 'rib', 'foot', 'hand'];
  const apart = (a, b) => skeletal(a) && !skeletal(b) && b.info.places.length > 0 && !overlap(b.info.places, SKELETON);
  // Place, side, organ and level: could both be the same finding?
  const fits = (a, b) => !apart(a, b) && !apart(b, a) && samePlace(a.info, b.info) && sameSide(a.info, b.info) && sameOrgan(a.info, b.info) && sameLevel(a, b);
  const valuesOf = (piece, series) => piece.levels.filter(l => l.series === series).flatMap(l => l.values);
  const sameLevel = (a, b) => ['segment', 'rib', 'ray', 'disc', 'vertebra'].every(s => { const [x, y] = [valuesOf(a, s), valuesOf(b, s)]; return !x.length || !y.length || overlap(x, y); });
  const pieceOf = (item, list) => list.find(p => p.sentence === item.sentence && item.start - item.sentence.start >= p.from && item.end - item.sentence.start <= p.to);

  function numbers({ findings, found, claimed, claims, all }) {
    const sized = all.filter(x => !x.bare);
    const vague = item => VAGUE.test(item.sentence.text.slice(0, item.start - item.sentence.start)) || VAGUE.test(item.text.replace(/\d.*$/s, ''));
    // Every number of the findings, also distances and lengths; without its own unit ("7 und 9 mm") it may be mm or cm.
    const known = findings.flatMap(s => [...((s.lead || '') + ' ' + s.text).matchAll(/\d+(?:[.,]\d+)?(?:\s?(?:mm|cm)(?!\p{L}))?/gu)].flatMap(([n]) => (/m$/.test(n) ? [n] : [n + ' mm', n + ' cm']))).map(text => ({ text, unit: 'mm' }));
    const place = item => spot(item.sentence, item.start - item.sentence.start, item.end - item.sentence.start);
    const elsewhere = sentence => word('weitere\\p{L}*|zweite\\p{L}*|andere\\p{L}*|another|second').test(sentence.text);
    return claims.flatMap(claim => {
      if (claim.bare || claim.time !== 'now' || claim.bound || claim.unsure || claim.other || vague(claim)) return [];
      const usable = x => x.time === 'now' && !x.bound && !x.unsure && !vague(x);
      // Exactly one measurement in the findings can be this one, and it is another number.
      const others = sized.filter(x => x.quantity === claim.quantity && Measurements.alike(claim, x) >= 1), [x] = others;
      // If the number stands for something else in the findings, both descriptions must be the same.
      const absent = !known.some(k => equal(claim, k));
      const pair = others.length === 1 && Measurements.alike(claim, x) >= (absent ? 2 : 3) && usable(x) && !x.several && !claim.several
        && x.many === claim.many && (!claim.isNew || x.isNew) && (x.axis === claim.axis || !x.axis || !claim.axis);
      const another = pair && all.some(b => b.bare && Measurements.alike(claim, b) >= 1 && elsewhere(b.sentence));
      if (pair && !another && !equal(claim, x) && !(x.stated && equal(claim, x.stated))) return [{ type: 'number', first: place(claim), second: place(x) }];
      // "58 mm, zuvor 110 mm": the same measurement with another earlier size.
      if (others.length === 1 && claim.stated && x.stated && equal(claim, x) && !equal(claim.stated, x.stated)) return [{ type: 'number', first: place({ ...claim, ...claim.stated }), second: place({ ...x, ...x.stated }) }];
      // The number is nowhere in the findings although something was measured there that can be meant.
      if (claim.quantity !== 'length' || !absent || sized.some(k => k.quantity === 'length' && equal(claim, k))) return [];
      const piece = pieceOf(claim, claimed) || unnamed(claim);
      const near = p => fits(p, piece) && (related(p, piece) || overlap(p.info.places, piece.info.places) || p.levels.some(l => overlap(l.values, valuesOf(piece, l.series))));
      const candidates = sized.filter(x => x.quantity === 'length' && usable(x)).map(x => ({ x, p: pieceOf(x, found) || unnamed(x) })).filter(({ p }) => near(p));
      if (!candidates.length || candidates.some(({ x }) => (x.many || x.several) && x.value > claim.value)) return [];
      // "Lymphknoten bis 2 cm" may round up 17 mm.
      if (claim.many && claim.value < 1.35 * Math.max(...candidates.map(({ x }) => x.value))) return [];
      // It may be one that was not measured.
      const exact = candidates.some(c => sameKind(c.p, piece));
      if (found.some(p => near(p) && (!exact || sameKind(p, piece)) && !sized.some(x => pieceOf(x, [p])) && !candidates.some(c => again(c.p, p)))) return [];
      candidates.sort((a, b) => sameKind(b.p, piece) - sameKind(a.p, piece));
      return [{ type: 'number', first: place(claim), second: place(candidates[0].x) }];
    });
  }
  // A measurement without a known kind of finding: "Restgewebe mediastinal 21 mm".
  const unnamed = item => ({ kind: null, info: item.info, levels: [...levels(item.sentence.lead || ''), ...levels(item.info.plain)], sentence: item.sentence, from: item.start - item.sentence.start, to: item.end - item.sentence.start });
  // The same finding goes on in the next words: "Impressionsfraktur mit 8 mm Fragment, Fraktur bis zur Hinterkante".
  const again = (a, b) => a.sentence === b.sentence && (sameKind(a, b) || !a.kind);

  // The part of a sentence between commas.
  function clause(text, start, end) {
    const before = Math.max(text.lastIndexOf(',', start - 1), text.lastIndexOf(';', start - 1)), after = text.slice(end).search(/[,;]/);
    return { from: before + 1, to: after < 0 ? text.length : end + after };
  }
  /* The findings mention the place or level of a finding from the impression, at start..end of the sentence (null: in its
     heading). Could that be the finding? Not if the place is normal there or has a finding of another kind. */
  function explains(claim, sentence, start, end, here) {
    const part = start === null ? { from: 0, to: sentence.text.length } : clause(sentence.text, start, end);
    const others = here.filter(p => p.sentence === sentence && (p.start < part.to && p.to > part.from));
    if (others.some(p => related(p, claim) && sameSide(p.info, claim.info))) return true;
    const text = sentence.text.slice(part.from, part.to);
    return !others.length && !NORMAL.test(text) && !(claim.kind === 'tear' && /degenerati|mukoid|mucoid/i.test(text));
  }
  function levelsIn(sentences) {
    return sentences.flatMap(sentence => [...levels(sentence.lead || '').map(l => ({ ...l, start: null, end: null })), ...levels(sentence.text)].map(l => ({ ...l, sentence })));
  }
  function otherLevel({ findings, found, claimed }) {
    const named = levelsIn(findings), list = [];
    for (const claim of claimed) {
      if (HEDGED_CLAIM.test(claim.text)) continue;
      // What the impression names itself is not the one that is missing.
      const taken = new Set(claimed.filter(c => sameKind(c, claim)).flatMap(c => c.levels.flatMap(l => l.values.map(v => l.series + v))));
      for (const [i, level] of claim.levels.entries()) {
        if (level.disc || level.range) continue;
        const value = level.values.find(v => {
          const same = l => l.values.includes(v) && l.series === level.series;
          // A disc may be named by one of its vertebrae.
          const near = l => level.series === 'disc' && l.series === 'vertebra' && !l.disc && l.values.some(x => x === v || x === v + 1);
          return !named.some(l => (same(l) || near(l)) && explains(claim, l.sentence, l.start, l.end, found.filter(p => p.levels.some(x => same(x) || near(x)))));
        });
        if (value === undefined) continue;
        // The same finding without a level may be this one.
        const spine = s => (s === 'disc' ? 'vertebra' : s), elsewhere = p => level.series === 'segment' && p.info.places.length > 0 && !organs(p.info).some(o => o < 2);
        if (found.some(p => related(p, claim) && !apart(claim, p) && samePlace(p.info, claim.info) && sameOrgan(p.info, claim.info) && sameSide(p.info, claim.info) && !p.levels.some(l => spine(l.series) === spine(level.series)) && !elsewhere(p))) continue;
        const open = l => l.series === level.series && !l.disc && !l.values.some(v => taken.has(level.series + v));
        const options = found.filter(p => sameOrgan(p.info, claim.info) && sameSide(p.info, claim.info));
        // A level that the findings do not name at all is enough, even if the finding has another name there.
        const absent = !named.some(l => l.series === level.series && l.values.includes(value));
        const other = options.find(p => sameKind(p, claim) && p.levels.some(open)) || absent && options.find(p => related(p, claim) && p.levels.some(l => l.series === level.series));
        if (!other) continue;
        const at = (piece, l) => (piece.levels.indexOf(l) >= piece.above ? around(piece, piece.from + l.start, piece.from + l.end) : { ...whole(piece.sentence), text: piece.sentence.lead + ' ' + whole(piece.sentence).text });
        list.push({ type: 'level', first: at(claim, claim.levels[i]), second: at(other, other.levels.find(open) || other.levels.find(l => l.series === level.series)) });
      }
    }
    return list;
  }
  const HEDGED_CLAIM = word('Z\\.\\s?n\\.|Zustand\\s+nach|DD|oder|bekannt\\p{L}*|known|or');

  function otherPosition(report) {
    return report.claimed.flatMap(claim => {
      if (HEDGED_CLAIM.test(claim.text) || claim.levels.length) return [];
      const same = report.found.filter(p => sameKind(p, claim) && sameSide(p.info, claim.info));
      const conflict = sibling(claim, same, report) || opposite(claim, same, report);
      const from = claim.from + claim.text.search(/[\p{L}\d]/u), to = claim.from + claim.text.trimEnd().replace(/[.;,(]+$/, '').length;
      return conflict ? [{ type: 'position', first: spot(claim.sentence, from, to), second: whole(conflict.sentence) }] : [];
    });
  }
  // "Rundherd im Oberlappen": the findings have it in the lower lobe only, the upper lobe is normal or not mentioned.
  function sibling(claim, same, { found, places }) {
    const lines = SIBLINGS.map(line => claim.info.places.filter(id => line.includes(id))).filter(ids => ids.length);
    if (lines.length !== 1 || lines[0].length !== 1) return null;
    const [id] = lines[0], line = SIBLINGS.find(l => l.includes(id)), here = x => x === id || inside(id, x) || inside(x, id);
    const at = found.filter(p => p.info.places.some(here));
    if (places.some(p => p.ids.some(here) && (!p.sides.length || sameSide(p, claim.info)) && explains(claim, p.sentence, p.start, p.end, at))) return null;
    // Without a place it may be this one.
    if (found.some(p => related(p, claim) && fits(p, claim))) return null;
    return same.find(p => p.info.places.some(x => line.includes(x)) && !p.info.places.some(here));
  }
  // "distal" and "proximal" about the same finding at the same place.
  function opposite(claim, same, { found }) {
    const placed = claim.info.places.length > 0;
    for (const [axis, value] of claim.info.words.entries()) {
      if (value !== 1 && value !== 2) continue;
      const about = same.filter(p => fits(p, claim));
      if (!about.length || about.some(p => p.info.words[axis] !== 3 - value) || !placed && about.length > 1) continue;
      if (found.some(p => related(p, claim) && p.info.words[axis] !== 3 - value && fits(p, claim))) continue;
      return about[0];
    }
    return null;
  }

  // Is the finding at start..end of the sentence there ("yes"), excluded ("no") or neither for sure (null)?
  function polarity(sentence, start, end) {
    const text = sentence.text, from = Math.max(...[';', ':', ',', '('].map(c => text.lastIndexOf(c, start - 1) + 1));
    const stop = [';', ',', ')', '.'].map(c => text.indexOf(c, end)).filter(i => i >= 0), to = Math.min(text.length, ...stop);
    const before = text.slice(from, start), after = text.slice(end, to);
    const denial = [...text.slice(0, start).matchAll(DENIAL)].at(-1);
    if (DENIED_AFTER.test(after)) return denial && denial.index >= from ? null : { value: 'no', from, to: end };
    if (denial) {
      const between = text.slice(denial.index + denial[0].length, start);
      // "Kein Infiltrat, Erguss oder Pneumothorax" is a list, "ohne Fraktur, jedoch mit Erguss" is none.
      const rest = CONCEPTS.reduce((t, c) => t.replace(c.is, blank), between).replace(PLAIN, blank);
      if (!/[\p{L}\d;:]/u.test(rest)) return denial[0].toLowerCase() === 'nicht' ? null : { value: 'no', from: denial.index, to: end };
      if (denial.index >= from || !/,/.test(between)) {
        // "ohne Erguss mit Pneumothorax": a new start after "mit".
        const last = between.split(/\s(?:mit|bei|with|aber|jedoch|but)\s/i);
        if (last.length < 2 || word('kein\\p{L}*|ohne').test(last.at(-1))) return null;
      }
    }
    const said = placesOnly(before.split(DENIAL).at(-1) + text.slice(start, end) + after);
    if (/nicht\s+mehr|no\s+longer/i.test(text.slice(end))) return null; // "rückläufig, nicht mehr abgrenzbar"
    if (HEDGED.test(said) || /\?/.test(after + text.slice(to, to + 1)) || /^\s*(?:nicht|kein|not)/i.test(after)) return null;
    return { value: 'yes', from: start, to: end };
  }

  function type(concept, sentence, start, end) {
    if (!concept.nouns) return concept.id;
    const own = Object.entries(concept.nouns).find(([, p]) => p.test(sentence.text.slice(start, end)));
    if (own) return own[0];
    const near = Object.entries({ pleural: /pleura|lunge|thorax|basal|randwinkel|lappen/i, pericardial: /perikard|herz/i, joint: /knie|gelenk|hüft|schulter|bursa|rezess/i }).filter(([, p]) => p.test((sentence.lead || '') + ' ' + sentence.text));
    return near.length === 1 ? near[0][0] : 'any';
  }
  /* What a list of sentences says about one concept: [{ value, type, sides, bare, sentence, from, to }]; value: see
     polarity, bare: nothing limits what is excluded. */
  function said(concept, sentences) {
    const list = [];
    for (const sentence of sentences) for (const m of sentence.text.matchAll(concept.is)) {
      const start = m.index, end = start + m[0].length;
      if (concept.not?.test(sentence.text.slice(start, end + 1)) || concept.not?.test(sentence.text)) { list.push({ value: null, sentence }); continue; }
      const found = polarity(sentence, start, end);
      if (!found) { list.push({ value: null, sentence }); continue; }
      const clauseEnd = Math.min(...[';', ',', '.'].map(c => sentence.text.indexOf(c, end)).map(i => (i < 0 ? sentence.text.length : i)));
      const near = Measurements.summary(Measurements.describe(sentence.text, true), found.value === 'no' ? found.from : 0, clauseEnd);
      const sides = [...near.sides, ...(sentence.lead ? Measurements.summary(Measurements.describe(sentence.lead), 0, sentence.lead.length).sides : [])];
      // "Keine Fraktur der Querfortsätze" and "keine Beckenfraktur" exclude only a part.
      const rest = sentence.text.slice(end, clauseEnd).replace(DENIED_AFTER, '').replace(word('rechts|links|beidseits|mehr|erkennbar|nachweisbar|abgrenzbar|sichtbar|oder|und|sowie|or|and|seen', 'giu'), ' ');
      const compound = concept.id === 'fracture' && !/^(?:frakture?n?|fractures?)$/i.test(m[0]);
      const others = CONCEPTS.reduce((t, c) => t.replace(c.is, ' '), rest);
      // "HWS: keine Fraktur"
      const region = concept.id === 'fracture' && sentence.lead && !/^(?:Thorax|Skelett|Knochen|Befund)/i.test(sentence.lead);
      list.push({ value: found.value, type: type(concept, sentence, start, end), sides, bare: !compound && !region && !/\p{L}{3,}/u.test(others), sentence, from: found.from, to: found.to });
    }
    return list;
  }
  // "Thromben in der rechten Pulmonalarterie" against "Keine Lungenembolie".
  function shown({ shows, not }, sentences) {
    if (!shows) return [];
    return sentences.flatMap(sentence => [...sentence.text.matchAll(shows[0])].filter(m => {
      const end = m.index + m[0].length, { from, to } = clause(sentence.text, m.index, end);
      return shows[1].test(sentence.text.slice(from, to)) && !not?.test(sentence.text) && polarity(sentence, m.index, end)?.value === 'yes';
    }).map(() => ({ value: 'yes', type: null, sides: [], sentence })));
  }
  const HEAD = word('\\p{L}*(?:schädel|hirn|kranial|kraniell|cerebr|zerebr|ventrikel|kalotte)\\p{L}*|CCT|SDH|EDH|ICB|SAB|brain|head|skull');

  function denied({ impression, findings }) {
    const list = [], text = findings.map(s => (s.lead || '') + ' ' + s.text).join('\n');
    const one = list => { const sides = [...new Set(list)]; return sides.length === 1 && sides[0] !== 'both' && sides[0] !== 'any' ? sides[0] : null; };
    for (const concept of CONCEPTS) {
      const claims = said(concept, impression), named = said(concept, findings), evidence = [...named];
      if (claims.length && claims.every(c => c.value === 'no')) evidence.push(...shown(concept, findings).map(x => ({ ...x, type: concept.id })));
      if (!claims.length || !evidence.length) continue;
      if (concept.head && !HEAD.test(text)) continue;
      const known = [...new Set([...claims, ...evidence].map(x => x.type).filter(t => t && t !== 'any'))];
      const sameType = (a, b) => a.type === b.type || known.length < 2 && (a.type === 'any' || b.type === 'any');
      const covers = (no, yes) => !one(no.sides) || one(no.sides) === one(yes.sides);
      for (const claim of claims) {
        if (!claim.value) continue;
        const others = evidence.filter(x => x.value === null || sameType(x, claim));
        const hits = others.filter(x => x.value && x.value !== claim.value);
        // "Keine Fraktur" is wrong with one fracture, "Fraktur" only if the findings exclude all of them.
        if (!hits.length || claim.value === 'yes' && hits.length !== others.length) continue;
        const no = claim.value === 'no' ? claim : hits.find(x => x.bare && covers(x, claim)), yes = claim.value === 'yes' ? claim : hits.find(x => covers(claim, x));
        if (!no || !yes || !no.bare) continue;
        // The findings may describe it in other words: "Kein Erguss. Verschatteter Randwinkel."
        if (claim.value === 'yes' && concept.like.test(text.replace(concept.is, ' '))) continue;
        // The impression says both: "Erguss rechts, links kein Erguss".
        if (claims.some(x => x.value !== claim.value)) continue;
        const place = x => spot(x.sentence, x.from, x.to), other = claim === no ? yes : no;
        list.push({ type: 'negation', first: place(claim), second: other.value === 'yes' ? whole(other.sentence) : place(other) });
        break;
      }
    }
    list.push(...impression.flatMap(sentence => {
      const m = TRAUMA.exec(sentence.text), kind = m ? 'trauma' : impression.length === 1 && ALL_NORMAL.test(sentence.text) ? 'normal' : null;
      // The impression names an injury itself: "Fraktur BWK 5. Sonst keine Traumafolge."
      if (!kind || kind === 'trauma' && impression.some(s => s !== sentence && /fraktur|verletzung|ruptur|fractur/i.test(s.text) && !DENIES.test(s.text))) return [];
      const hit = CONCEPTS.filter(c => RULED_OUT[kind].includes(c.id)).flatMap(c => said(c, findings)).find(x => x.value === 'yes');
      return hit ? [{ type: 'negation', first: m ? spot(sentence, m.index, m.index + m[0].length) : whole(sentence), second: whole(hit.sentence) }] : [];
    }));
    return list;
  }

  // 1 larger, -1 smaller, 0 unchanged, 'mixed', null: nothing said. "Progress mit …" is about the whole disease.
  function direction(piece) {
    const text = piece.replace(/(?<!\p{L})progress(?:ion)?\s+(?:mit|bei|with)(?=\s)/giu, blank);
    const list = [[GROW, 1], [SHRINK, -1], [STABLE, 0]].filter(([p]) => p.test(text)).map(([, d]) => d);
    return list.length === 1 ? list[0] : list.length ? 'mixed' : null;
  }
  function says(sentence, wanted) {
    const { text } = Measurements.describe(sentence.text); // without what is excluded
    return (wanted > 0 ? GROW : SHRINK).test(text) || wanted > 0 && NEW.test(text);
  }
  const WHOLE = ['metastasis', 'bulk', 'nodes', 'mass', 'tumor', 'carcinoma'];
  function otherCourse({ findings, found, claimed, all }) {
    const sized = all.filter(x => x.stated), list = [];
    const course = piece => {
      const own = direction(piece.text), item = sized.find(x => x.sentence === piece.sentence && x.start - x.sentence.start >= piece.from && x.end - x.sentence.start <= piece.to);
      if (NEW.test(piece.text)) return 1;
      if (own !== null || !item) return own;
      const change = item.value - item.stated.value;
      return Math.abs(change) <= Math.max(item.step, item.stated.step) / 2 ? 0 : Math.sign(change);
    };
    for (const claim of claimed) {
      const wanted = direction(claim.text);
      if (wanted === null || wanted === 'mixed' || NEW.test(claim.text)) continue;
      const about = found.filter(p => sameKind(p, claim) && fits(p, claim));
      const known = about.map(p => ({ p, course: course(p) })).filter(x => x.course !== null);
      // "Progredienz aller Lymphommanifestationen", but everything that was compared got smaller.
      if (!about.length && wanted && WHOLE.includes(claim.kind) && sized.length > 1 && sized.every(x => Math.sign(x.value - x.stated.value) === -wanted) && !findings.some(s => says(s, wanted))) {
        list.push({ type: 'course', first: whole(claim.sentence), second: whole(sized[0].sentence) });
        continue;
      }
      if (!known.length || known.length !== about.length || known.some(x => x.course === 'mixed' || x.course === wanted)) continue;
      // "Weitgehend unverändert" next to 13 and 14 mm is a judgement, no conflict.
      if (wanted === 0 && known.every(x => direction(x.p.text) === null)) continue;
      if ((wanted === 0 || known.every(x => x.course === 0)) && !claim.info.places.length) continue;
      const m = [GROW, SHRINK, STABLE].map(p => p.exec(claim.text)).find(Boolean);
      list.push({ type: 'course', first: around(claim, claim.from + m.index, claim.from + m.index + m[0].length), second: whole(known[0].p.sentence) });
    }
    return list;
  }

  function impossible(measured) {
    return measured.filter(x => !x.bare && x.quantity === 'length').flatMap(item => {
      const { text } = item.sentence, start = item.start - item.sentence.start, end = start + item.text.length;
      const near = text.slice(Math.max(0, start - 45), start).split(/[,;.]\s/).at(-1) + ' ' + text.slice(end, end + 25).split(/[,;.]/)[0];
      if (LENGTH.test(near) || /craniocaudal/.test(item.axis)) return [];
      const thin = /wall|thickness|short/.test(item.axis), [, min, max] = LIMITS.find(([fits]) => fits(item.info, item.info.plain + ' ' + near));
      const largest = Math.max(...dimensions(item).map(d => d.value));
      return largest > max || !thin && largest < min ? [{ type: 'size', first: { ...spot(item.sentence, start, end), text: whole(item.sentence).text } }] : [];
    });
  }

  function run(sections) {
    const sentences = ReportText.current(sections.map(s => ({ ...s, text: s.text.replace(/\[\[[^\]]+\]\]/g, m => '·'.repeat(m.length)) })));
    const impression = sentences.filter(s => s.role === 'impression'), findings = sentences.filter(s => s.role === 'findings');
    const claims = Measurements.measurements(impression), all = Measurements.measurements(findings), list = [];
    if (impression.length && findings.length) {
      // Every place the findings name, also what is normal or excluded there.
      const places = findings.flatMap(sentence => {
        const heading = Measurements.describe(sentence.lead || '', true).tokens.map(x => ({ ...x, start: null, end: null }));
        const tokens = [...heading, ...Measurements.describe(placesOnly(sentence.text), true).tokens];
        const sides = [...new Set(tokens.flatMap(x => (x.side ? [x.side] : [])))];
        return tokens.filter(x => x.places).map(x => ({ ids: x.places, start: x.start, end: x.end, sides, sentence }));
      });
      const report = { impression, findings, claims, all, places, found: findings.flatMap(pieces), claimed: impression.flatMap(pieces) };
      list.push(...numbers(report), ...otherLevel(report), ...otherPosition(report), ...denied(report), ...otherCourse(report));
    }
    list.push(...impossible([...all, ...claims]));
    // One notice of a kind per spot.
    const sameSpot = (a, b) => a.type === b.type && a.first.sectionId === b.first.sectionId && a.first.start < b.first.end && b.first.start < a.first.end;
    return list.filter((n, i) => list.findIndex(x => sameSpot(x, n)) === i);
  }

  return { run };
});
