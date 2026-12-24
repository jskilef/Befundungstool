/* Check when a report is copied or exported (user request 2026-12-23): open [[placeholders]] and conflicting
   sides. Plain rules, no AI, no network. It only points at text; it never changes or blocks the report.

   Sides: a notice appears in two cases.
   1. A section names a structure on one side ("im linken Oberlappen"), the findings have it on the other side only.
   2. The impression names a finding at a structure ("Zyste der linken Niere"), and the findings have this kind of
      finding there on the other side only, even though they mention the structure on both sides.
   Whatever could also mean the named side ("links unauffällig", "Gegenseite", "beidseits", a finding without a
   side) counts as no conflict: a missed conflict is better than false alarms that teach users to ignore the
   notice. Unknown structures are never compared. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.ReportCheck = api;
})(globalThis, function () {
  'use strict';

  const PLACEHOLDER = /\[\[[^\]]+\]\]/g; // the same pattern as F2 "next placeholder"
  const LETTER = /[\p{L}\p{N}]/u;
  const OPPOSITE = { right: 'left', left: 'right' };

  /* ---- Vocabulary ---- */

  const LOBES = ['frontal', 'temporal', 'parietal', 'occipital'];
  const lobeIds = text => LOBES.filter((id, i) => [/front/i, /tempor/i, /pariet/i, /o[kc][zc]ipit/i][i].test(text));

  // Area of the body each structure belongs to: AREA.kidney === 'abdomen'.
  const AREA = {};
  let area = '';
  /* [id, words, abbreviations]; a plain string starts a new area. Order matters: the first entry that matches a piece
     of text claims it ("Nierenarterie" before "Niere"). */
  const STRUCTURES = [
    'vessels',
    ['internalCarotid', '[ck]arotis\\s+int(?:erna(?:,\\s+(?:intra|extra)kranieller\\s+Abschnitt)?|\\.)|internal carotid(?: arter(?:y|ies))?', 'ACI'],
    ['externalCarotid', '[ck]arotis\\s+ext(?:erna|\\.)|external carotid(?: arter(?:y|ies))?', 'ACE'],
    ['commonCarotid', '[ck]arotis\\s+comm(?:unis|\\.)|common carotid(?: arter(?:y|ies))?', 'ACC'],
    ['carotidBulb', '[ck]arotis(?:bulbus|gabel|bifurkation)|Bulbus\\s+[ck]aroti[ck]us|carotid (?:bulb|bifurcation)'],
    ['carotid', '[ck]arotis\\p{L}*|[ck]arotiden|carotid(?: arter(?:y|ies))?'],
    ['vertebralArtery', 'vertebralis|vertebral arter(?:y|ies)'],
    ['mcaTerritory', 'Media(?:strom|infarkt|territori|gebiet|versorgung)\\p{L}*|(?:MCA|middle cerebral artery) (?:territory|infarct\\p{L}*)'],
    ['middleCerebral', 'cerebri\\s+med(?:ia|\\.)|middle cerebral arter(?:y|ies)', 'ACM|MCA|M[12]'],
    ['anteriorCerebral', 'cerebri\\s+ant(?:erior|\\.)|anterior cerebral arter(?:y|ies)'],
    ['posteriorCerebral', 'cerebri\\s+post(?:erior|\\.)|posterior cerebral arter(?:y|ies)'],
    ['posteriorCommunicating', 'communicans\\s+post(?:erior|\\.)|posterior communicating arter(?:y|ies)'],
    ['ophthalmicArtery', 'ophthalmica|ophthalmic arter(?:y|ies)'],
    ['pica', 'cerebelli\\s+inferior\\s+posterior(?:\\s+\\(PICA\\))?', 'PICA'],
    ['aica', 'cerebelli\\s+inferior\\s+anterior(?:\\s+\\(AICA\\))?', 'AICA'],
    ['superiorCerebellar', 'cerebelli\\s+superior|superior cerebellar arter(?:y|ies)'],
    ['subclavian', 'subclavia\\p{L}*|subclavian(?: (?:artery|vein))?'],
    ['jugular', 'jugular\\p{L}*'],
    ['axillaryVessel', 'axillaris'],
    ['brachialVessel', 'brachialis'],
    ['radialVessel', 'radialis'],
    ['ulnarVessel', 'ulnaris'],
    ['commonIliac', 'iliaca\\s+comm(?:unis|\\.)|common iliac(?: arter(?:y|ies))?', 'AIC'],
    ['externalIliac', 'iliaca\\s+ext(?:erna|\\.)|external iliac(?: arter(?:y|ies))?', 'AIE'],
    ['internalIliac', 'iliaca\\s+int(?:erna|\\.)|internal iliac(?: arter(?:y|ies))?', 'AII'],
    ['deepFemoral', 'profunda\\s+femoris|femoralis\\s+profunda|(?:deep|profunda) femoral arter(?:y|ies)', 'APF|AFP'],
    ['commonFemoral', 'femoralis\\s+comm(?:unis|\\.)|common femoral(?: arter(?:y|ies))?', 'AFC'],
    ['superficialFemoral', 'femoralis\\s+superf(?:icialis|\\.)|superficial femoral(?: arter(?:y|ies))?', 'AFS'],
    ['femoralVessel', 'femoralis|femoral (?:artery|vein)'],
    ['popliteal', 'poplitea\\p{L}*|popliteal (?:artery|vein)'],
    ['anteriorTibial', 'tibialis\\s+ant(?:erior|\\.)|anterior tibial(?: arter(?:y|ies))?', 'ATA'],
    ['posteriorTibial', 'tibialis\\s+post(?:erior|\\.)|posterior tibial(?: arter(?:y|ies))?', 'ATP'],
    ['fibularArtery', 'fibularis|peronaea|peronea|peroneal arter(?:y|ies)'],
    ['tibiofibularTrunk', 'Truncus\\s+tibiofibularis|tibio(?:fibular|peroneal) trunk'],
    ['dorsalisPedis', 'dorsalis\\s+pedis'],
    ['medialPlantar', 'plantaris\\s+medialis'],
    ['lateralPlantar', 'plantaris\\s+lateralis'],
    ['plantarArch', 'Arcus\\s+plantaris'],
    ['palmarArch', 'Arcus\\s+palmaris'],
    ['renalArtery', 'renalis|Nierenarterie\\p{L}*|renal arter(?:y|ies)'],
    'head',
    ['maxillarySinus', 'Sinus(?:itis)?\\s+maxillaris|Kieferhöhle\\p{L}*|maxillary sinus\\p{L}*'],
    ['frontalSinus', 'Sinus(?:itis)?\\s+frontalis|Stirnhöhle\\p{L}*|frontal sinus\\p{L}*'],
    ['sphenoidSinus', 'Sinus(?:itis)?\\s+sphenoidalis|Keilbeinhöhle\\p{L}*|sphenoid sinus\\p{L}*'],
    ['mastoid', 'mastoid\\p{L}*'],
    ['orbit', 'orbita\\p{L}*|orbit'],
    ['intracerebral', 'intra[zc]erebral\\p{L}*', 'ICB'],
    ['subdural', 'subdural\\p{L}*', 'SDH'],
    ['epidural', 'epidural\\p{L}*', 'EDH'],
    ['subarachnoid', 'subarachnoid\\p{L}*', 'SAB'],
    ['calvarium', '(?:Schädel)?kalotte\\p{L}*|calvari\\p{L}*'],
    ['craniotomy', '[kc]rani(?:e[kc]|o)tom\\p{L}*'],
    ['lobes', '\\p{L}*(?:fronto|temporo|parieto|o[kc]zipito|occipito|frontal|temporal|parietal|o[kc][zc]ipital)\\p{L}*', '', lobeIds],
    ['insula', 'insula|insulär\\p{L}*|insular|Inselrinde'],
    ['basalGanglia', '(?:Basal|Stamm)ganglien\\p{L}*|basal ganglia|Putamen|Pallidum|Nucleus\\s+(?:caudatus|lentiformis)|Linsenkern\\p{L}*'],
    ['thalamus', 'thalam\\p{L}*'],
    ['internalCapsule', '[ck]apsula\\s+interna|internal capsule'],
    ['cerebellum', 'Kleinhirn\\p{L}*|[zc]erebell\\p{L}*'],
    ['lateralVentricle', 'Seitenventrikel\\p{L}*|lateral ventricle\\p{L}*'],
    ['hemisphere', '(?:Großhirn)?hemisph\\p{L}*'],
    ['parotid', 'parotis|Ohrspeicheldrüse\\p{L}*|parotid\\p{L}*'],
    ['thyroid', 'Schilddrüse\\p{L}*|thyroid'],
    'chest',
    ['pulmonaryArtery', 'pulmonalis|(?:Pulmonal|Lungen)arteri\\p{L}*|Lungenembolie\\p{L}*|pulmonary (?:arter(?:y|ies)|embol\\p{L}*)'],
    ['upperLobe', '(?:Lungen)?oberlappen\\p{L}*|Ober-(?=[^.;\\n]{0,40}lappen)|Lobus\\s+superior|upper lobe\\p{L}*', 'OL'],
    ['middleLobe', 'mittellappen\\p{L}*|Mittel-(?=[^.;\\n]{0,40}lappen)|middle lobe\\p{L}*', 'ML'],
    ['lowerLobe', '(?:Lungen)?unterlappen\\p{L}*|Unter-(?=[^.;\\n]{0,40}lappen)|Lobus\\s+inferior|lower lobe\\p{L}*', 'UL'],
    ['lingula', 'lingula\\p{L}*'],
    ['lung', 'lunge\\p{L}*|lungs?|hemithora\\p{L}*'],
    ['pleuralEffusion', '(?:pleura)?erg[uü]ss\\p{L}*|pleural effusion\\p{L}*'],
    ['pneumothorax', '\\p{L}*pneumothora\\p{L}*|Pneu'],
    ['hilum', 'hilus\\p{L}*|hili|hilär\\p{L}*|hilum|hilar'],
    ['diaphragm', 'Zwerchfell\\p{L}*|(?:hemi)?diaphragm\\p{L}*'],
    ['rib', 'rippe\\p{L}*|ribs?'],
    ['clavicle', '[kc]lavi[kc]ul\\p{L}*|clavicle|Schlüsselbein\\p{L}*'],
    ['scapula', 's[kc]apul\\p{L}*|Schulterblatt\\p{L}*'],
    ['axilla', 'axilla|axillär\\p{L}*|axillary|Achsel\\p{L}*'],
    ['breast', 'mamma\\p{L}*|brust|Brustdrüse\\p{L}*|breasts?'],
    'abdomen',
    ['adrenal', 'Nebenniere\\p{L}*|adrenal\\p{L}*'],
    ['kidney', 'niere\\p{L}*|nephr\\p{L}*|kidneys?|renal'],
    ['ureter', 'ureter\\p{L}*|Harnleiter\\p{L}*'],
    ['liverLobe', 'Leberlappen\\p{L}*|(?:hepatic|liver) lobe'],
    ['ovary', 'ovar\\p{L}*|adnex\\p{L}*'],
    ['testis', 'hoden\\p{L}*|testis|testes|testic\\p{L}*'],
    ['groin', 'leiste\\p{L}*|inguinal\\p{L}*|groin'],
    'limbs',
    ['shoulder', 'schulter\\p{L}*|omarthros\\p{L}*|shoulder'],
    ['humerus', 'humerus\\p{L}*|humeral'],
    ['elbow', 'ellenbogen\\p{L}*|elbow'],
    ['radius', 'radius\\p{L}*'],
    ['ulna', 'ulna(?!r)\\p{L}*'],
    ['scaphoid', 'S[kc]aphoid\\p{L}*|Kahnbein\\p{L}*'],
    ['wrist', 'handgelenk\\p{L}*|wrist'],
    ['hand', 'hand|(?:Mittel)?hand(?:rücken|knochen|wurzel)\\p{L}*'],
    ['hip', 'hüft\\p{L}*|[ck]oxarthros\\p{L}*|hip'],
    ['acetabulum', 'a[zc]etabul\\p{L}*'],
    ['femur', 'femur\\p{L}*|Oberschenkel\\p{L}*|Schenkelhals\\p{L}*|femoral (?:neck|head|shaft)'],
    ['patella', 'patella\\p{L}*|Kniescheibe\\p{L}*'],
    ['medialMeniscus', 'Innenmenis[ck]\\p{L}*|medial menisc\\p{L}*'],
    ['lateralMeniscus', 'Außenmenis[ck]\\p{L}*|lateral menisc\\p{L}*'],
    ['knee', 'knie\\p{L}*|gonarthros\\p{L}*|knee'],
    ['tibialPlateau', 'tibia(?:kopf|plateau)\\p{L}*|tibial plateau'],
    ['tibia', 'tibia\\p{L}*|Schienbein\\p{L}*'],
    ['fibula', 'fibula\\p{L}*|Wadenbein\\p{L}*'],
    ['ankle', '(?:sprunggelenk|innenknöchel|außenknöchel|malleol)\\p{L}*|ankle', 'OSG'],
    ['calcaneus', '[ck]al[ck]ane\\p{L}*|Fersenbein\\p{L}*'],
    ['foot', 'fuß|(?:Mittel)?fuß(?:knochen|wurzel|rücken)\\p{L}*|foot'],
    ['sacroiliac', '(?:ilio|ileo)sa[ck]ralgelenk\\p{L}*|sacroiliac joints?', 'ISG'],
    'spine',
    ['neuralForamen', 'neuroforam\\p{L}*|neural foram\\p{L}*']
  ].flatMap(entry => {
    if (typeof entry === 'string') { area = entry; return []; } // the entries that follow belong to this area
    const [id, words, abbreviations, ids = () => [id]] = entry;
    for (const x of id === 'lobes' ? LOBES : [id]) AREA[x] = area;
    const list = [{ ids, pattern: new RegExp(`(?:${words})(?![\\p{L}\\p{N}])`, 'giu') }];
    // Case matters for abbreviations: "ML" is the middle lobe, "ml" is millilitres.
    if (abbreviations) list.push({ ids, pattern: new RegExp(`(?:${abbreviations})(?![\\p{L}\\p{N}])`, 'gu') });
    return list;
  });

  /* Naming a part also names the whole ("im rechten Oberlappen" describes the right lung), not the other way round.
     A territory infarct may be described by its lobes. */
  const PARTS = {
    lung: ['upperLobe', 'middleLobe', 'lowerLobe', 'lingula'],
    hemisphere: [...LOBES, 'insula', 'basalGanglia', 'thalamus', 'internalCapsule', 'mcaTerritory'],
    mcaTerritory: [...LOBES, 'insula', 'basalGanglia', 'internalCapsule', 'middleCerebral', 'hemisphere'],
    carotid: ['internalCarotid', 'externalCarotid', 'commonCarotid', 'carotidBulb'],
    femoralVessel: ['commonFemoral', 'superficialFemoral', 'deepFemoral'],
    knee: ['patella', 'medialMeniscus', 'lateralMeniscus', 'tibialPlateau']
  };
  // Words that support a side without contradicting the other: an embolism may be described by the lobe it is in.
  const RELATED = { pulmonaryArtery: ['lung', 'upperLobe', 'middleLobe', 'lowerLobe', 'lingula'] };
  const withParts = id => [id, ...(PARTS[id] || [])];

  /* Kinds of findings, matched anywhere in a word ("Ovarialzyste"). Wide on purpose: words that may describe the
     same thing share a kind ("Stenose" and "80 % NASCET"), so a different wording is not taken for a conflict. */
  const KINDS = [
    ['cyst', /zyst|cyst/i],
    ['mass', /rundherd|nodul|knoten|herd|raumford|läsion|lesion|tumor|verdicht|metasta|filia|karzinom|malign|adenom|hämangiom|mass$|opacit/i],
    ['opacity', /infiltrat|pneumon|konsolid|consolid|verschatt|milchglas|atelekt|atelect|belüft|verdicht|sinusit|opacit/i],
    ['narrowing', /stenos|^enge?$|^eng[ea]|einengung|engstell|verschl|okklu|occlu|lumen|nascet|^psv$|plaque|kompr|%/i],
    ['fracture', /fraktur|fissur|infraktion|bruch|fractur/i],
    ['stone', /konkrement|stein|lithia|calcul|stone/i],
    ['dilatation', /harnstau|stauung|hydroneph|erweiter|dilat|ektas|aneurysm/i],
    ['contusion', /kontusion|contusion/i],
    ['subdural', /subdural|^sdh$|^hämatom|^hematoma|^blutung|konvexit/i],
    ['epidural', /epidural|^edh$|^hämatom|^hematoma|^blutung/i],
    ['bleeding', /^blutung|einblutung|intra[zc]erebral|^icb$|hemorrhag/i],
    ['infarct', /infarkt|infarct|ischäm|ischem|demark|frühzeichen|defekt|gliose/i],
    ['implant', /tep$|^tep|prothe|prosthe|implant|osteosynth|platte|schraub|nagel/i],
    ['degeneration', /arthros|arthrot|gelenkspalt|osteophyt|degener|kellgren|randausz|randanbau|chondropath|spondyl/i],
    ['disc', /bandscheibe|^bsv$|prolaps|protrusion|vorfall|extrusion|sequest|disku|disc|herniat/i],
    ['tear', /ruptur|riss|läsion|lesion|tear|teilriss/i],
    ['scar', /narb|scar|fibros/i],
    ['nodes', /lymph|^lk$/i],
    ['clot', /thromb|embol/i],
    ['calcification', /kalk|kalzi|calci/i],
    ['emphysema', /emphys|überbläh/i],
    ['effusion', /erg[uü]ss|effusion/i]
  ];
  function kinds(text, offset) {
    return [...text.matchAll(/[\p{L}\p{N}%]+/gu)].flatMap(m => {
      const names = KINDS.filter(([, pattern]) => pattern.test(m[0])).map(([name]) => name);
      return names.length ? [{ names, start: offset + m.index, end: offset + m.index + m[0].length }] : [];
    });
  }

  // Spinal levels: "L4/5", "LWK 4/5", "HWK 5/HWK 6", "C7/Th1". Neighbours only, so dates and "T1/T2" do not count.
  const LEVEL = /(LWK|BWK|HWK|Th|L|C)\s?(\d{1,2})\s?\/\s?(?:(LWK|BWK|HWK|SWK|Th|L|C|S)\s?)?(\d{1,2})(?!\p{L}|\d|[./]\d)/gu;
  const REGION = { LWK: 'L', BWK: 'Th', HWK: 'C', SWK: 'S' };
  function levelId([, region, upper, nextRegion, lower]) {
    const from = REGION[region] || region, to = nextRegion ? REGION[nextRegion] || nextRegion : from;
    const a = Number(upper), b = Number(lower);
    const next = to === from ? b === a + 1 : b === 1 && ['C7Th', 'Th12L', 'L5S'].includes(from + a + to);
    // "L5/1" and "LWK 5/1" are common short forms of L5/S1.
    return next || (from === 'L' && a === 5 && b === 1) ? `level ${from}${a}` : null;
  }

  /* Side words. kind: how the word attaches to a structure.
     before = adjective ("rechte Niere"), after = adverb ("Niere rechts", also "rechts basaler Erguss"),
     short = "re." / "li." (either). side "any" means it may well be the other side. */
  const COMPOUND = '(?=\\p{L})(?!ventri|konvex|herz|atri|typ|schenkel|händ|läuf|dreh|lage|gericht|versch|verlag|betont|führend|seitig)';
  const SIDES = [
    { side: 'both', kind: 'after', pattern: /(?:rechts|links|re\.?|li\.?)\s*(?:und|sowie|oder|wie|(?:stärker|mehr|größer|deutlicher|weniger|geringer)\s+als|[>/<=+])\s*(?:rechts|links|re\.?|li\.?)(?!\p{L})/giu },
    { side: 'both', kind: 'before', pattern: /(?:rechte|linke)[nrsm]?\s+(?:und|sowie|wie|oder)\s+(?:(?:de[rnms]|die|das|im|am)\s+)?(?:rechte|linke)[nrsm]?(?!\p{L})/giu },
    { side: 'both', kind: 'before', pattern: /(?:rechts|links)-\s*(?:und|sowie|oder)\s+(?:rechts|links)seitig\p{L}*/giu },
    { side: 'both', kind: 'before', pattern: /(?:right|left)\s+(?:and|or)\s+(?:right|left)(?!\p{L})/giu },
    { side: 'both', kind: 'after', pattern: /(?:beidseits|beiderseits|bds\.?|bilaterally)(?!\p{L})/giu },
    { side: 'both', kind: 'before', pattern: /(?:beidseitig|bilateral)\p{L}*/giu },
    { side: 'both', kind: 'beside', pattern: /(?:beide[nrms]?|both)(?!\p{L})/giu },
    { side: 'any', kind: 'after', pattern: /(?:Gegenseite|gegenseitig\p{L}*|kontralateral\p{L}*|contralateral|ipsilateral\p{L}*|homolateral\p{L}*|seitengleich\p{L}*|symmetrisch\p{L}*|andere[nr]?\s+Seite|(?:rechts|links)(?:betont|führend)\p{L}*)(?!\p{L})/giu },
    { side: null, pattern: /(?:rechts|links)-(?:rechts|links)[\p{L}-]*/giu }, // "Rechts-Links-Shunt"
    { side: 'both', kind: 'before', pattern: /bi(?=hil|front|pariet|tempor|o[kc][zc]ip)/giu },
    { side: 'any', kind: 'after', pattern: /[rl]\.(?!\p{L})/gu },
    { side: 'right', kind: 'before', pattern: /(?:rechte[nrsm]?|rechtsseitig\p{L}*)(?!\p{L})/giu },
    { side: 'left', kind: 'before', pattern: /(?:linke[nrsm]?|linksseitig\p{L}*)(?!\p{L})/giu },
    { side: 'right', kind: 'after', pattern: /(?:rechts|dext(?:er|r[aio]\p{L}*))(?!\p{L})/giu },
    { side: 'left', kind: 'after', pattern: /(?:links|sinist(?:er|r[aio]\p{L}*))(?!\p{L})/giu },
    // "rechtsfrontal", "linkshilär"; the rest of the word is then read as the structure.
    { side: 'right', kind: 'before', pattern: new RegExp('rechts' + COMPOUND, 'giu') },
    { side: 'left', kind: 'before', pattern: new RegExp('links' + COMPOUND, 'giu') },
    { side: 'right', kind: 'short', pattern: /(?:re|Re|RE)(?:\.|(?!\p{L}))/gu },
    { side: 'left', kind: 'short', pattern: /(?:li|Li|LI)(?:\.|(?!\p{L}))/gu },
    { side: 'right', kind: 'either', pattern: /right(?!\p{L})/giu },
    { side: 'left', kind: 'either', pattern: /left(?!\p{L})/giu }
  ];
  // A direction is no location: "Mittellinienverlagerung nach links", "shift to the left".
  const DIRECTION = /(?:nach|von|to the|towards the|from the)\s+$/i;

  /* ---- Reading one text ---- */

  // Finds whole words only and blanks what was found, so a later pattern cannot claim it again.
  function collect(work, pattern, found) {
    pattern.lastIndex = 0;
    let text = work.text, m;
    while ((m = pattern.exec(text))) {
      const start = m.index, end = start + m[0].length;
      if (!m[0] || (start && LETTER.test(text[start - 1]))) { pattern.lastIndex = start + 1; continue; }
      if (found(m, start, end) !== false) text = text.slice(0, start) + '\u0002'.repeat(end - start) + text.slice(end);
    }
    work.text = text;
  }

  function marks(text) {
    const work = { text }, list = [];
    for (const { side, kind, pattern } of SIDES) {
      collect(work, pattern, (m, start, end) => {
        if (!side) return;
        if (kind !== 'before' && DIRECTION.test(text.slice(Math.max(0, start - 14), start))) return;
        list.push({ type: 'side', side, kind, start, end });
      });
    }
    collect(work, LEVEL, (m, start, end) => {
      const id = levelId(m);
      if (!id) return false;
      list.push({ type: 'structure', ids: [id], start, end });
    });
    for (const { ids, pattern } of STRUCTURES) {
      collect(work, pattern, (m, start, end) => {
        const vessel = /(?:^|[^\p{L}])((?:Aa?|Vv?|N)\.\s*|(?:Arteria|Vena|Nervus)\s+)$/u.exec(text.slice(Math.max(0, start - 9), start));
        list.push({ type: 'structure', ids: ids(m[0]), start: start - (vessel ? vessel[1].length : 0), end });
      });
    }
    return list.sort((a, b) => a.start - b.start);
  }

  // Sentences as [start, end]. A full stop after an abbreviation, an initial or an ordinal number does not end one
  // ("Mm." are muscles, "8 mm." are millimetres; "Segment 8." is the end, "8. Rippe" is not).
  const ABBREVIATION = /(?:^|[^\p{L}\p{N}])(?:\p{L}|(?<!(?:Segment|RADS|Grad|Stadium|Typ|[HBLS]WK|Bild|Serie|Kellgren|Station|Level|\/)\s?)\d{1,2}|re|li|bds|aa|vv|nn|(?<!\d\s?)mm|lig|ca|max|min|ggf|bzw|vgl|evtl|inkl|ant|post|sup|inf|int|ext|comm|superf|lat|med|prox|dist|dr|nr|dig|proc|sog|st|zn|zw|usw)$/iu;
  function sentences(text) {
    const list = [];
    let start = 0;
    const push = end => { if (text.slice(start, end).trim()) list.push([start, end]); start = end; };
    for (let i = 0; i < text.length; i++) {
      if (text[i] === '\n') push(i + 1);
      else if ('.!?'.includes(text[i]) && /\s/.test(text[i + 1] || ' ') && !(text[i] === '.' && ABBREVIATION.test(text.slice(Math.max(start, i - 16), i)) && !/^\s+(?:Kein|Links|Rechts|Die|Der|Das|Im|In)/.test(text.slice(i + 1, i + 9)))) push(i + 1);
    }
    push(text.length);
    return list;
  }

  const JOIN = /(?:^|\s)(?:und|sowie|oder|bzw\.?|and|or)(?:\s|$)/i;
  const BREAK = /[,;:()\u0001]|(?:^|\s)(?:und|sowie|oder|bzw|mit|ohne|bei|ist|sind|kein|keine|aber|and|or|with|without|is|are|no|but)(?:\s|$)/i;
  // "Rechtes Knie:" or a line that is only a side; "Pleuraerguss rechts" on its own line is a finding, no heading.
  const HEADING = /^[^:.\n]{1,60}:|^[^\S\n]*(?:rechts|links|(?:rechte|linke) Seite|right(?: side)?|left(?: side)?)[^\S\n]*(?=\n|$)/i;
  const words = text => (text.match(/[\p{L}\p{N}]+/gu) || []).length;

  /* What a text says about sides:
     pairs    – clear statements "structure on this side", with position and the kinds of findings named with it
     unclear  – like mentions, for a side described in words the rules do not know ("linker Hoden inhomogen")
     mentions – every structure that may be on a side: Map id -> Set(sides); '*' stands for a side without any structure
     findings – every kind of finding with its structures and possible sides (null: no side given) */
  function read(source) {
    // Contents of placeholders say nothing yet; brackets with image numbers or segments do not separate words.
    const text = source.replace(PLACEHOLDER, m => '\u0001'.repeat(m.length));
    const all = marks(text), pairs = [], mentions = new Map(), unclear = new Map(), findings = [];
    const spans = sentences(text);
    const named = spans.map(([from, to]) => all.filter(m => m.type === 'structure' && m.start >= from && m.end <= to).flatMap(m => m.ids));
    const note = (map, ids, side) => {
      for (const id of ids) {
        if (!map.has(id)) map.set(id, new Set());
        for (const s of side === 'both' || side === 'any' ? ['right', 'left'] : [side]) map.get(id).add(s);
      }
    };
    const mention = (ids, side) => note(mentions, ids, side);
    let context = { side: null, ids: [], text: '' }, recent = [], lastSide = null;

    for (const [index, [from, to]] of spans.entries()) {
      const inside = all.filter(m => m.start >= from && m.end <= to);
      const gap = (a, b) => text.slice(a.end, b.start).replace(/\([^()]*\)/g, ' ');
      const near = (a, b, max) => { const g = gap(a, b); return !BREAK.test(g) && words(g) <= max; };
      const sides = inside.filter(m => m.type === 'side'), structures = inside.filter(m => m.type === 'structure');

      // "Rechts:", "Rechtes Knie:" or "L4/5:" at the start of a line applies to what follows, until the next one.
      const heading = (!from || source[from - 1] === '\n') && HEADING.exec(text.slice(from, to));
      const headingEnd = heading ? from + heading[0].length : from;
      if (heading) {
        const head = inside.filter(m => m.end <= headingEnd), headSides = new Set(head.filter(m => m.type === 'side').map(m => m.side));
        context = { side: headSides.size === 1 ? [...headSides][0] : null, ids: head.filter(m => m.type === 'structure').flatMap(m => m.ids), text: heading[0].trim() };
        // "Links:" continues with the same organ, "Obere Extremitäten:" starts something new.
        const rest = head.reduceRight((t, m) => t.slice(0, m.start - from) + t.slice(m.end - from), heading[0]);
        if (/\p{L}/u.test(rest.replace(/Seite|side/i, ''))) recent = [];
      }

      const claimed = new Set(), found = kinds(text.slice(from, to), from).filter(f => !DENIED.test(text.slice(from, f.start)));
      const bound = sides.map(side => {
        const next = structures.find(s => s.start >= side.end), previous = structures.filter(s => s.end <= side.start).at(-1);
        const between = (a, b) => sides.some(s => s !== side && s.start >= a.end && s.end <= b.start);
        const forward = max => next && !between(side, next) && near(side, next, max) ? next : null;
        const backward = max => previous && !claimed.has(previous) && !between(previous, side) && near(previous, side, max) ? previous : null;
        let target = null;
        if (side.kind === 'before') target = forward(3);
        else if (side.kind === 'beside') target = forward(0);
        else if (side.kind === 'after') target = backward(2) || forward(2);
        else if (side.kind === 'short') target = forward(0) || backward(2) || forward(2);
        else target = forward(3) || backward(3);
        if (target) claimed.add(target);
        // "linke Niere und Nebenniere", "Thalamus und Capsula interna links": joined structures share the side.
        const joined = [];
        if (target) {
          const step = target.start >= side.end ? 1 : -1;
          for (let i = structures.indexOf(target) + step, last = target; structures[i]; last = structures[i], i += step) {
            const [a, b] = step > 0 ? [last, structures[i]] : [structures[i], last];
            const g = gap(a, b);
            if (sides.some(s => s.start >= a.end && s.end <= b.start) || !(JOIN.test(g) || /^\s*[,/]\s*$/.test(g)) || words(g) > 2) break;
            joined.push(structures[i]);
          }
          joined.forEach(s => claimed.add(s));
        }
        return { side, target, joined };
      });

      bound.forEach(({ side, target, joined }, i) => {
        const end = sides[i + 1]?.start ?? to, begin = sides[i - 1]?.end ?? from;
        const reach = structures.filter(s => s.start >= side.end && s.start < end);
        if (!target && side.kind !== 'before') reach.push(...structures.filter(s => s.start >= begin && s.end <= side.start && !claimed.has(s)));
        const own = [target, ...joined, ...reach].filter(Boolean).flatMap(s => s.ids);
        mention(own, side.side);
        const [clauseStart, clauseEnd] = clause(text, from, to, side);
        const kindsHere = found.filter(f => f.start >= Math.max(begin, clauseStart) && f.end <= Math.min(end, clauseEnd)).flatMap(f => f.names);
        if (!kindsHere.length && !['both', 'any'].includes(side.side) && !NORMAL.test(text.slice(side.start, end))) note(unclear, own.length ? own : recent.flat(), side.side);
        const add = (ids, start, stop, heading) => pairs.push({ ids, side: side.side, start, end: stop, heading, kinds: kindsHere, negated: NEGATION.test(text.slice(clauseStart, clauseEnd)) });
        if (target) add(target.ids, Math.min(side.start, target.start), Math.max(side.end, target.end));
        // "Rechte Niere mit Zyste. Links unauffällig.": the side refers to what was named before.
        if (!own.length) {
          const before = structures.filter(s => s.end <= side.start).flatMap(s => s.ids);
          // "Emphysem beidseits" has its own subject; "Zysten beidseits" may continue with the kidney.
          const subject = found.filter(f => f.start >= begin && f.end <= side.start).flatMap(f => f.names);
          const other = ['both', 'any'].includes(side.side) && subject.length && !findings.slice(-6).some(f => f.names.some(n => subject.includes(n)));
          const around = before.length ? before : [...recent.flat(), ...(named[index + 1] || []), ...(named[index + 2] || [])];
          if (!other) mention(around.length ? around : ['*'], side.side);
        }
        // "L4/5: Vorfall mediolateral rechts": the side belongs to the heading unless something else is named.
        if (context.ids.length && side.start >= headingEnd) {
          mention(context.ids, side.side);
          if (sides.every(s => s.side === side.side || s.end <= headingEnd) && own.every(id => context.ids.includes(id))) add(context.ids, side.start, side.end, context.text);
        }
      });

      if (context.side) {
        mention(structures.filter(s => !claimed.has(s)).flatMap(s => s.ids), context.side);
        if (!sides.some(s => s.start >= headingEnd)) {
          for (const s of structures) if (s.start >= headingEnd) pairs.push({ ids: s.ids, side: context.side, start: s.start, end: s.end, heading: context.text, kinds: [], negated: NEGATION.test(text.slice(...clause(text, from, to, s))) });
        }
      }

      // Which side a finding is on: its own clause, else the last side before it, else the heading or the sentence before.
      for (const f of found) {
        const [start, end] = clause(text, from, to, f), at = m => m.start >= start && m.end <= end;
        const before = sides.filter(s => s.end <= f.start).slice(-1), nearby = sides.filter(at);
        const own = (nearby.length ? nearby : before).map(s => s.side);
        const side = own.length ? own : context.side ? [context.side] : !structures.length && lastSide ? [lastSide] : [];
        const ids = structures.some(at) ? structures.filter(at) : structures;
        findings.push({
          names: f.names, sides: side.length ? new Set(side.flatMap(x => (x === 'both' || x === 'any' ? ['right', 'left'] : [x]))) : null,
          ids: [...context.ids, ...(ids.length ? ids.flatMap(s => s.ids) : recent.at(-1) || [])],
          ...span(f, nearby.length ? nearby : before), heading: own.length ? undefined : context.text || undefined
        });
      }
      if (sides.length || structures.length) lastSide = new Set(sides.map(s => s.side)).size === 1 ? sides[0].side : null;
      if (structures.length) recent = [...recent.slice(-1), structures.flatMap(s => s.ids)];
    }
    return { pairs, mentions, unclear, findings };
  }

  const wholeWord = list => new RegExp(`(?:^|[^\\p{L}])(?:${list})(?!\\p{L})`, 'iu');
  const EXCLUDED = 'kein\\p{L}*|nicht|ohne|frei|ausgeschlossen|Ausschluss|unauffällig\\p{L}*|regelrecht\\p{L}*|no|not|without|normal|unremarkable';
  const NEGATION = wholeWord(EXCLUDED);
  const NORMAL = wholeWord(EXCLUDED + '|intakt|offen|schlank|reizlos|erhalten|homogen|o\\.\\s?B|intact|patent|clear');
  // "keine hochgradige Stenose" excludes the finding, "keine Größenzunahme der bekannten Zyste" does not.
  const DENIED = /(?:^|[^\p{L}])(?:kein\p{L}*|ohne|no|without)\s+(?:[\p{L}-]+\s+){0,2}[\p{L}-]*$/iu;
  function clause(text, from, to, { start, end }) {
    return [
      Math.max(from, ...[',', ';'].map(c => text.lastIndexOf(c, start - 1) + 1)),
      Math.min(to, ...[',', ';'].map(c => text.indexOf(c, end)).filter(i => i >= 0))
    ];
  }
  const span = (a, list) => ({ start: Math.min(a.start, ...list.map(m => m.start)), end: Math.max(a.end, ...list.map(m => m.end)) });

  /* ---- Comparing sections ---- */

  const ROLES = [
    ['impression', /^(?:beurteilung|impression|zusammenfassung|fazit|conclusion|summary)/i],
    ['request', /^(?:indikation|klinische|klinik|fragestellung|anamnese|indication|clinical|history)/i],
    ['technique', /^(?:technik|technique|untersuchungstechnik|untersuchung|examination)/i],
    ['prior', /^(?:vergleich|voruntersuchung|voraufnahme|vorbefund|comparison|prior)/i],
    ['findings', /^(?:befund|findings)/i]
  ];
  const BUILTIN_ROLES = { indication: 'request', technique: 'technique', comparison: 'prior', findings: 'findings', impression: 'impression', combined: 'findings', freestyle: 'findings' };
  const roleOf = name => ROLES.find(([, pattern]) => pattern.test(name.trim()))?.[0];

  // Free-text sections may contain "Befund:" and "Beurteilung:" themselves; each part gets its own role.
  function parts({ id, label, text }) {
    const own = role({ id, label }), list = [{ role: own, start: 0 }];
    for (const m of text.matchAll(/^[^\S\n]*(\p{L}+(?:[^\S\n]\p{L}+)?)[^\S\n]*(?::|$)/gmu)) {
      const role = roleOf(m[1]);
      // Only the plain heading, not "Befund rechts:" or a sentence that starts with the word.
      if (role && /^(?:\p{L}+|klinische \p{L}+|clinical \p{L}+)$/iu.test(m[1])) list.push({ role, start: m.index });
    }
    return list.map((part, i) => ({ role: part.role, sectionId: id, offset: part.start, text: text.slice(part.start, list[i + 1]?.start ?? text.length) }))
      .filter(part => part.text.trim());
  }

  function conflicts(sections) {
    const texts = sections.flatMap(parts).map(part => ({ ...part, ...read(part.text) }));
    const of = (...roles) => texts.filter(part => roles.includes(part.role));
    const quote = (part, { start, end, heading }) => (heading ? heading + ' … ' : '') + part.text.slice(start, end).replace(/\s+/g, ' ');
    const place = (part, pair) => ({ sectionId: part.sectionId, start: part.offset + pair.start, end: part.offset + pair.end, text: quote(part, pair) });
    const list = [];
    const report = (first, second) => {
      // One notice per spot, also when a word names two lobes ("frontoparietal").
      if (!list.some(n => n.first.sectionId === first.sectionId && n.first.start === first.start)) list.push({ type: 'side', first, second });
    };
    const compare = (claims, evidence, withFindings = false) => {
      const has = (map, ids, side) => evidence.some(part => ids.some(id => part[map].get(id)?.has(side)));
      const mentioned = (ids, side) => has('mentions', [...ids, ...ids.flatMap(id => RELATED[id] || []), '*'], side);
      const inArea = (ids, side) => evidence.some(part => [...part.mentions].some(([id, sides]) => sides.has(side) && ids.some(x => (AREA[x] || x) === (AREA[id] || id))));
      for (const part of claims) {
        const seen = new Set();
        for (const claim of part.pairs) {
          if (claim.side === 'any') continue;
          for (const id of claim.ids) {
            const ids = withParts(id);
            const says = side => part.pairs.some(p => !p.negated && p.side === side && p.ids.some(x => ids.includes(x)));
            // "Erguss rechts, links kein Erguss" repeats the finding and excludes the other side.
            if (claim.negated && (claim.side === 'both' || says(OPPOSITE[claim.side]))) continue;
            if (seen.has(id)) continue;
            const missing = (claim.side === 'both' ? ['right', 'left'] : [claim.side]).filter(side => !mentioned(ids, side));
            // "Beidseitige Lungenembolie" sums up: nothing at all may be described on the missing side of this area.
            const first = missing.length === 1 && !(claim.side === 'both' && inArea(ids, missing[0]));
            const source = (first && onlyOther(OPPOSITE[missing[0]], ids, evidence)) ||
              (withFindings && !claim.negated && claim.side !== 'both' && !has('unclear', ids, claim.side) && findingOnlyOther(claim, ids, evidence));
            if (!source) continue;
            seen.add(id);
            report(place(part, claim), source);
          }
        }
      }
    };
    // Case 1: a clear statement about the other side.
    const onlyOther = (other, ids, evidence) => {
      for (const part of evidence) {
        const pair = part.pairs.find(p => p.side === other && p.ids.some(id => ids.includes(id)));
        if (pair) return place(part, pair);
      }
      return null;
    };
    // Case 2: the claimed kinds of findings exist at this structure, but only on the other side.
    const findingOnlyOther = (claim, ids, evidence) => {
      const other = OPPOSITE[claim.side], areas = new Set(ids.map(id => AREA[id] || id));
      let source = null;
      for (const part of evidence) for (const f of part.findings) {
        if (!f.names.some(name => claim.kinds.includes(name))) continue;
        const here = f.ids.some(id => ids.includes(id));
        // The same kind without a side, or on the named side in the same area, leaves the question open.
        if ((!f.sides || f.sides.has(claim.side)) && (here || !f.ids.length || f.ids.some(id => areas.has(AREA[id] || id)))) return null;
        if (here && f.sides?.has(other)) source ||= place(part, f);
      }
      return source;
    };
    const findings = of('findings'), impression = of('impression'), technique = of('technique');
    compare(impression, findings, true);
    compare(technique, [...findings, ...impression]);
    compare(of('request'), [...findings, ...impression, ...technique]);
    return list;
  }

  function placeholders(sections) {
    return sections.flatMap(({ id, text }) => [...text.matchAll(PLACEHOLDER)].map(m => ({ type: 'placeholder', first: { sectionId: id, start: m.index, end: m.index + m[0].length, text: m[0] } })));
  }

  /* sections: [{ id, label, text }] in display order. Returns notices; positions refer to the section's text. */
  function run(sections) {
    return [...placeholders(sections), ...conflicts(sections)];
  }

  // Role of a section ("Beurteilung" -> impression); without a known name it holds findings.
  const role = ({ id, label = '' }) => BUILTIN_ROLES[id] || roleOf(label) || 'findings';
  return { run, read, sentences, marks, role, PARTS, sided: id => id in AREA };
});
