/* Comparing measurements of the current report with the prior report (user request 2026-12-23). Plain rules, no AI, no
   network. It lists numbers, it does not judge them: no "progression", no thresholds, nothing enters the report by itself.

   A difference between two different lesions would be worse than none. So two measurements are only paired if both
   texts name the same kind of finding at the same place and side and nothing else in either report could be meant.
   Everything else stays in the list of measurements that were not compared.

   compare(current, prior) takes sentences in reading order: { text, start, lead, role, group, line } (lead: the headings
   above it, group: changes with every paragraph and section) and returns { pairs, open: { current, prior } }. */
(function (root, factory) {
  const api = factory(root.ReportCheck || (typeof require === 'function' ? require('./report-check.js') : null));
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Measurements = api;
})(globalThis, function (ReportCheck) {
  'use strict';

  /* ---- Numbers ---- */

  const NUMBER = '\\d+(?:[.,]\\d+)?', UNIT = 'mm³|cm³|mm3|cm3|mm|cm|ccm|ml';
  // "8 mm", "12 x 8 mm", "1,2 cm × 8 mm", "8-mm-Rundherd"; not "120 cm/s", "2 cm²", "80 mmHg".
  const SIZE = new RegExp(`(?<![\\p{L}\\d.,/])((?:ca\\.|circa|etwa|rund|approximately|about)\\s*)?(${NUMBER}(?:\\s?(?:${UNIT}))?(?:\\s*(?:x|×|\\*|mal|by)\\s*${NUMBER}(?:\\s?(?:${UNIT}))?){0,2})\\s?-?(${UNIT})(?![\\p{L}\\d²/]|\\s?\\/\\s?(?:s|min|h)(?!\\p{L})|\\s?Hg)`, 'giu');
  const SCALE = { mm: ['length', 1], cm: ['length', 10], ml: ['volume', 1], ccm: ['volume', 1], cm3: ['volume', 1], mm3: ['volume', 0.001] };
  const number = text => Number(text.replace(',', '.'));
  const decimals = text => (/[.,](\d+)/.exec(text)?.[1].length || 0);

  // Numbers in front that belong to it: "von 8 auf 10 mm", "8 und 5 mm", "8-10 mm"; not "Segment 2 und 8 mm".
  const LEADING = new RegExp(`(?<![\\p{L}\\d.,/])(${NUMBER})\\s*(auf|to|bis|-|–|und|sowie|bzw\\.?|oder|and|or|/)\\s*$`, 'iu');
  const NAMED_NUMBER = /(?:Seg(?:ment\p{L}*|\.)?|S|Bild|Ima|IMA|Serie|Se|Level|Station|[HBLS]WK|Th|L|C|Schicht|Nr\.)\s*(?:\d+\s*(?:,|\/|und)\s*)*$/u;

  function sizes(text) {
    const list = [];
    for (const m of text.matchAll(SIZE)) {
      const unit = m[3].toLowerCase().replace('³', '3'), [quantity] = SCALE[unit];
      // Every number has its own unit or the one at the end.
      const parts = [...(m[2] + m[3]).matchAll(new RegExp(`(${NUMBER})\\s?(${UNIT})?`, 'giu'))].map(p => ({ value: number(p[1]), digits: decimals(p[1]), unit: (p[2] || unit).toLowerCase().replace('³', '3') }));
      if (parts.some(p => SCALE[p.unit][0] !== quantity)) continue;
      const scaled = parts.map(p => ({ value: p.value * SCALE[p.unit][1], step: SCALE[p.unit][1] / 10 ** p.digits })).sort((a, b) => b.value - a.value);
      const size = { start: m.index, end: m.index + m[0].length, text: m[0], quantity, unit, count: parts.length, value: scaled[0].value, step: scaled[0].step };
      const before = text.slice(0, m.index), lead = LEADING.exec(before);
      if (lead && !NAMED_NUMBER.test(before.slice(0, lead.index))) {
        size.from = lead.index;
        if (/^(?:auf|to)$/i.test(lead[2])) size.stated = { text: `${lead[1]} ${m[3]}`, value: number(lead[1]) * SCALE[unit][1], step: SCALE[unit][1] / 10 ** decimals(lead[1]) };
        else size.several = true;
      }
      list.push(size);
    }
    return list;
  }
  // Equal within the rounding of the less exact number: "2 cm" and "2,1 x 1,8 cm" in the impression.
  const same = (a, b) => a.quantity === b.quantity && Math.abs(a.value - b.value) <= Math.max(a.step, b.step) / 2 + 1e-9;

  /* ---- Words ---- */

  const find = (text, pattern) => [...text.matchAll(pattern)];
  const word = list => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'iu');
  const all = list => new RegExp(`(?<!\\p{L})(?:${list})(?!\\p{L})`, 'giu');

  /* Kinds of findings, matched anywhere in a word ("Nierenzyste"). Unlike in the check of the sides these are narrow:
     a lymph node is not a nodule. "mass" are general words that may stand for any kind of "solid". */
  const LESIONS = [
    ['node', /lymphkn|lymphad|lymphom|^lymph$|^LK$/i],
    ['fluid', /lymphoz|lymphoc|serom|hygrom|biliom|urinom/i],
    ['cyst', /zyst(?!it|ekt|osk)|cyst(?!it|ect)|^IPMN$/i], ['ganglion', /^ganglion(?!eur)/i],
    ['effusion', /erg[uü]ss|effusion|aszites|ascites|^SPA?E?RR?GUSS$/i],
    ['stone', /konkrement|stein(?:e[ns]?)?$|lithiasis|calcul|stones?$/i],
    ['aneurysm', /aneurysm/i],
    ['blood', /hämatom|blutung|hematoma|haemorrh|hemorrh|^(?:SDH|EDH|ICB)$/i],
    ['shift', /mittellinien|^midline$/i], ['residual', /restharn/i], ['intima', /^IMT$|intima-?media/i],
    ['air', /pneumothora|^pneu$/i],
    ['abscess', /abs[zc]e[sß]|empyem|verhalt/i],
    ['hernia', /hernie|bruchpforte|bruchlücke|hernia$/i],
    ['disc', /vorfall|protrusion|prolaps|extrusion|sequest|^BSV$|herniation/i],
    ['slip', /listhes/i],
    ['tear', /ruptur|riss$|dehiszenz|tear$/i],
    ['fracture', /fraktur|sinterung|disloz|dislok|fractur|displac/i],
    ['clot', /thromb/i],
    ['polyp', /polyp/i],
    ['device', /stent|schraube|coil|^clip|prothes|implantat|marknagel|tubus|katheter|^ZVK$|drainage|sonde$|catheter/i],
    ['metastasis', /metasta|filia/i], ['carcinoma', /karzinom|carcinom|malignom|^(?:HCC|CCC|RCC|NSCLC|SCLC)$/i], ['adenoma', /adenom/i],
    ['hemangioma', /hämangiom|hemangiom/i], ['myoma', /myom(?!etri)|fibroid/i], ['lipoma', /lipom/i], ['meningioma', /meningi?eom|meningiom/i],
    ['fnh', /^FNH$/i], ['hyperplasia', /hyperplas/i], ['schwannoma', /schwannom|neurinom/i],
    ['opacity', /konsolid|consolid|infiltrat|verschatt|verdicht|milchglas|atelekt|atelect|opacit/i],
    ['mass', /rundherd|nodul|knoten|herd(?:e[ns]?|befund\p{L}*)?$|raumford|läsion|lesion|tumor|formation|^mass(?:es)?$/iu]
  ];
  const SOLID = ['metastasis', 'carcinoma', 'adenoma', 'hemangioma', 'myoma', 'lipoma', 'meningioma', 'fnh', 'hyperplasia', 'schwannoma', 'polyp', 'node', 'opacity'];
  // The only hyperplasia at home in the liver; that of the thymus or prostate is another finding.
  const FOCAL_NODULAR = /fo[kc]al\p{L}*[\s-]+nodul\p{L}*\s+$/iu;
  const NO_PLACE = ['shift', 'residual']; // there is only one
  const HOME = { myoma: 'uterus', fnh: 'liver' };
  const PLURAL = /(?:rundherde|herde|knoten(?=\s+bis)|noduli|zysten|läsionen|metastasen|filiae|konkremente|steine|tumoren|raumforderungen|hämangiome|adenome|myome|polypen|nodules|cysts|lesions|metastases|stones)[nrs]?(?!\p{L})/iu;
  const MANY = word('mehrere|multiple|zahlreiche|einige|beide|zwei|drei|vier|fünf|several|both|two|three|four');

  // Places without a side, in addition to the structures of the check of the sides. Order matters as there.
  const PLACES = [
    ['colonAscending', '[CK]olon\\s+as[zc]endens|ascending colon'],
    ['colonDescending', '[CK]olon\\s+des[zc]endens|descending colon'],
    ['colonTransverse', '[CK]olon\\s+transversum|Querkolon|transverse colon'],
    ['sigmoid', 'Sigma\\p{L}*|sigmoid\\p{L}*'],
    ['rectum', 'Rekt(?:um|al)\\p{L}*|rect(?:um|al)'],
    ['cecum', '(?:Zö|[CZ]oe|Cae|Ce)[kc]um\\p{L}*|Zökal\\p{L}*|Zökumpol'],
    ['ileum', 'Ileum\\p{L}*'], ['jejunum', 'Jejunum\\p{L}*'], ['duodenum', '[DZ]uoden\\p{L}*'],
    ['aortaRoot', 'Aortenwurzel|Sinus\\s+valsalvae|Aortensinus|aortic root'],
    ['aortaAscending', '(?:Aorta\\s+)?as[zc]endens|ascending aorta'],
    ['aortaArch', 'Aortenbogen\\p{L}*|Arcus\\s+aortae|aortic arch'],
    ['aortaDescending', '(?:Aorta\\s+)?des[zc]endens|(?:Aorta\\s+)?thora[ck]alis|thorakale\\p{L}*\\s+Aorta|descending (?:thoracic )?aorta'],
    ['aortaAbdominal', 'Aorta\\s+abdominalis|Bauchaort\\p{L}*|BAA|(?:abdominelle\\p{L}*|(?:infra|supra|juxta|pararen)\\p{L}*)\\s+(?:Bauch)?Aort\\p{L}*|abdominal aort\\p{L}*'],
    ['aorta', 'Aort(?!enklapp)\\p{L}*|aortic'],
    ['pulmonaryTrunk', 'Truncus\\s+pulmonalis|Pulmonalisstamm|main pulmonary artery|pulmonary trunk'],
    ['celiacTrunk', 'Truncus\\s+[ck]oeliacus|[ck]eliac (?:trunk|artery)'],
    ['portalVein', '(?:Vena|V\\.)\\s+portae|Pfortader\\p{L}*|portal vein'],
    ['pancreasHead', 'Pankreaskopf\\p{L}*|pancreatic head|Pro[zc]essus\\s+uncinatus|uncinate'],
    ['pancreasTail', 'Pankreasschwan[zsz]\\p{L}*|pancreatic tail'],
    ['pancreasBody', 'Pankreas[ck]orpus\\p{L}*|pancreatic body'],
    ['pancreaticDuct', 'Pankreasgang\\p{L}*|Ductus\\s+(?:pancreaticus|wirsungianus)|pancreatic duct'],
    ['pancreas', 'Pan[ck]rea\\p{L}*'],
    ['bileDuct', 'DHC|Duktus\\s+\\p{L}+|Ductus\\s+(?:hepato)?choledochus|Gallengang\\p{L}*|common bile duct|CBD'],
    ['gallbladder', 'Gallenblase\\p{L}*|gallbladder'],
    ['liver', 'Leber(?!lappen)\\p{L}*|Hepatomegal\\p{L}*|hepati[sc]\\p{L}*|liver'],
    ['spleen', 'Milz\\p{L}*|Splenomegal\\p{L}*|spleen|splenic'],
    ['bladder', 'Harnblase\\p{L}*|Blase\\p{L}*|bladder'],
    ['prostate', 'Prostat\\p{L}*'],
    ['endometrium', 'Endometri\\p{L}*'],
    ['uterus', 'Uter(?:us|in)\\p{L}*'],
    ['stomach', 'Magen\\p{L}*|stomach|gastric'],
    ['appendix', 'Appendi[xz]\\p{L}*'],
    ['smallBowel', 'Dünndarm\\p{L}*|small bowel'], ['colon', 'Dickdarm\\p{L}*|[KC]olon\\p{L}*'], ['bowel', 'Darm\\p{L}*|bowel'],
    ['pericardium', 'Perikard\\p{L}*|pericardi\\p{L}*'],
    ['esophagus', 'Ösophag\\p{L}*|(?:o)?esophag\\p{L}*'],
    ['paratracheal', 'paratra[ck]h?eal\\p{L}*'],
    ['subcarinal', 'infra[ck]arinal\\p{L}*|sub[ck]arinal\\p{L}*'],
    ['prevascular', 'prävas[ck]ul\\p{L}*|prevascular|aortopulmonal\\p{L}*'],
    ['mediastinum', 'mediastin\\p{L}*'],
    ['supraclavicular', 'supra[ck]lavi[ck]ul\\p{L}*'],
    ['neck', '[zc]ervi[ck]al\\p{L}*'], ['nape', 'nu[ck]hal\\p{L}*'], ['submandibular', 'submandibul\\p{L}*'],
    ['interaortocaval', 'inter-?aorto-?[ck]aval\\p{L}*'], ['paracaval', 'para-?[ck]aval\\p{L}*'], ['paraaortic', 'para-?aort\\p{L}*'],
    ['retroperitoneum', 'retroperitone\\p{L}*'],
    ['mesentery', 'mesenteri\\p{L}*'],
    // The nodes are named after the vessel they lie at.
    ['externalIliac', '(?:para|)iliakal\\p{L}*[\\s-]+extern\\p{L}*|extern\\p{L}*[\\s-]+(?:para|)iliakal\\p{L}*'],
    ['internalIliac', '(?:para|)iliakal\\p{L}*[\\s-]+intern\\p{L}*|intern\\p{L}*[\\s-]+(?:para|)iliakal\\p{L}*'],
    ['commonIliac', '(?:para|)iliakal\\p{L}*[\\s-]+[ck]ommun\\p{L}*|[ck]ommun\\p{L}*[\\s-]+(?:para|)iliakal\\p{L}*'],
    ['iliacNodes', '(?:para|)iliakal\\p{L}*|iliac'],
    ['peritoneum', 'peritone\\p{L}*'],
    ['pituitary', 'Hypophys\\p{L}*|Sella|pituitary'],
    ['pons', 'Pons|pontin\\p{L}*'], ['midbrain', 'Mesen[cz]ephal\\p{L}*|Mittelhirn\\p{L}*|midbrain'], ['medulla', 'Medulla\\s+oblongata'], ['brainstem', 'Hirnstamm\\p{L}*|brainstem'],
    ['cerebellopontine', 'Kleinhirnbrückenwinkel\\p{L}*|KHBW'],
    ['ventricle', 'dritte\\p{L}*\\s+Ventrikel\\p{L}*|(?:III\\.|3\\.)\\s+Ventrikel\\p{L}*'],
    ['isthmus', 'Isthmus'],
    ['sternum', 'Sternum|Sternal\\p{L}*|Manubrium'],
    ['sacrum', 'Os\\s+sacrum|Sa[ck]r(?:um|al)\\p{L}*|Kreuzbein\\p{L}*'],
    ['spinalCanal', 'Spinalkanal\\p{L}*|spinal canal'],
    ['saphenaMagna', 'saphena\\s+magna|great saphenous(?: vein)?'], ['saphenaParva', 'saphena\\s+parva|small saphenous(?: vein)?'],
    ['tongue', 'Zunge\\p{L}*|tongue'],
    ['nasopharynx', '(?:Naso|Epi)pharyn[xg]\\p{L}*'], ['oropharynx', '(?:Oro|Meso)?pharyn[xg]\\p{L}*'], ['hypopharynx', 'Hypopharyn[xg]\\p{L}*'],
    ['tonsil', 'Tonsill\\p{L}*|tonsils?'], ['larynx', 'Laryn[xg]\\p{L}*|Kehlkopf\\p{L}*|Epiglotti\\p{L}*'],
    ['joint', 'Gelenk\\p{L}*'],
    ['umbilicus', 'Nabel\\p{L}*|umbili[ck]\\p{L}*'],
    ['hiatus', 'Hiatus\\p{L}*|hiatal'],
    ['knee', 'Baker\\p{L}*'],
    ['subcutis', 'sub[ck]utan\\p{L}*|Subkutis']
  ].map(([id, words]) => [id, all(words)]);
  // A part also means the whole. The whole alone may be any of its parts: no pair, but it could be the same lesion.
  const PARTS = {
    ...ReportCheck.PARTS,
    aorta: ['aortaRoot', 'aortaAscending', 'aortaArch', 'aortaDescending', 'aortaAbdominal'],
    pancreas: ['pancreasHead', 'pancreasBody', 'pancreasTail', 'pancreaticDuct'],
    liver: ['liverLobe', 'gallbladder', 'bileDuct'],
    mediastinum: ['paratracheal', 'subcarinal', 'prevascular', 'hilum'],
    retroperitoneum: ['paraaortic', 'interaortocaval', 'paracaval'],
    iliacNodes: ['commonIliac', 'externalIliac', 'internalIliac'],
    brainstem: ['pons', 'midbrain', 'medulla'],
    thyroid: ['isthmus'],
    smallBowel: ['duodenum', 'jejunum', 'ileum'],
    colon: ['cecum', 'colonAscending', 'colonTransverse', 'colonDescending', 'sigmoid', 'rectum'],
    bowel: ['smallBowel', 'colon', 'duodenum', 'jejunum', 'ileum', 'cecum', 'colonAscending', 'colonTransverse', 'colonDescending', 'sigmoid', 'rectum', 'appendix']
  };
  // Structures that are measured themselves ("Aorta ascendens 42 mm") when no finding is named.
  const ORGANS = new Set(['aortaRoot', 'aortaAscending', 'aortaArch', 'aortaDescending', 'aortaAbdominal', 'pulmonaryTrunk', 'pulmonaryArtery', 'celiacTrunk', 'portalVein', 'pancreaticDuct', 'bileDuct', 'spleen', 'liver', 'prostate', 'endometrium', 'uterus', 'appendix', 'thyroid', 'kidney', 'ovary', 'testis', 'lateralVentricle', 'ventricle', 'commonIliac', 'externalIliac', 'internalIliac', 'commonFemoral', 'popliteal', 'internalCarotid', 'commonCarotid', 'bladder', 'gallbladder', 'spinalCanal', 'saphenaMagna', 'saphenaParva', 'ileum', 'jejunum', 'duodenum', 'sigmoid', 'rectum', 'cecum', 'colonAscending', 'colonDescending', 'colonTransverse', 'esophagus', 'stomach']);

  const HOSTS = new Set(['thyroid', 'kidney', 'liver', 'liverLobe', 'spleen', 'prostate', 'uterus', 'ovary', 'testis', 'breast', 'parotid', 'pancreas', 'bladder', 'lung', ...PARTS.lung]);
  const SEGMENTED = new Set(['liver', 'liverLobe', 'lung', 'hilum', ...PARTS.lung]);

  // Where exactly. Two different numbers of the same series are two places.
  const SERIES = [
    ['segment', /(?<!\p{L})(?:(?:Leber|Lungen)?[Ss]egment(?:e[ns]?|s)?|Seg\.|S(?=\s?(?:\d|[IVX]+(?!\p{L}))))\s?((?:\d{1,2}|[IVX]+)[ab]?(?:\s?(?:\/|,|und|and|-|bis)\s?(?:\d{1,2}|[IVX]+)[ab]?(?!\s?(?:mm|cm|ml|x|[.,]\d)))*)/gu],
    ['vertebra', /(?<!\p{L})((?:HWK|BWK|LWK|SWK|Th|L|C)\s?\d{1,2})(?!\d|\s?\/)/gu],
    ['rib', /(?<!\d)(\d{1,2})\.\s*(?:Rippe|rib)/gu],
    ['clock', /(?<!\d)(\d{1,2})(?::\d\d)?\s*(?:Uhr|o'clock)/gu],
    ['ray', /(?<!\p{L})(?:MFK|MHK|Metatarsal\p{L}*|Metakarpal\p{L}*|Os\s+meta\p{L}+|Dig(?:itus|\.)|Strahl|PIP|DIP|MCP|MTP)\s?(\d|[IVX]+)(?!\p{L}|\d)/gu],
    ['station', /(?<!\p{L})(?:Station|Level)\s?(\d{1,2}[RL]?|[IVX]+[ab]?)(?!\p{L})/gu]
  ];
  // Parts that the word for the organ or bone would hide ("Nierenbecken" is also a kidney, "Femurkopf" also a femur).
  const BONE = '(?:Femur|Oberschenkel|Schenkel|Hüft|Humerus|Oberarm|Radius|Speichen|Ulna|Ellen|Tibia|Schienbein|Fibula|Wadenbein|Talus|Mittelfuß|Mittelhand|Metatarsal\\p{Ll}*|Metakarpal\\p{Ll}*|MFK|MHK)-?';
  const ORGAN_PARTS = [
    ['pelvis', 'Nierenbecken\\p{L}*|pyelo\\p{L}*|renal pelvis'], ['calyx', '\\p{L}*kelch\\p{L}*|caly[xc]\\p{L}*'],
    ['inner', 'Innenknöchel\\p{L}*|Malleolus\\s+(?:medialis|tibialis)|medial malleolus'], ['outer', 'Außenknöchel\\p{L}*|Malleolus\\s+(?:lateralis|fibularis)|lateral malleolus'],
    ['head', `${BONE}(?:kopf|köpfchen)\\p{L}*|Caput\\s+(?:femoris|humeri|radii|fibulae|tali|ulnae)|(?:femoral|humeral|radial|fibular) head`],
    ['neck', `(?:${BONE}|Gallenblasen|Blasen)hals\\p{L}*|Collum\\s+(?:femoris|humeri|radii|tali)|(?:femoral|humeral|radial) neck`],
    ['shaft', `${BONE}(?:schaft|diaphyse)\\p{L}*|Schaft\\p{L}*|Diaphys\\p{L}*|(?:femoral |humeral |tibial )?shaft`],
    ['metaphysis', '\\p{L}*metaphys\\p{L}*'], ['epiphysis', '\\p{L}*epiphys\\p{L}*'],
    ['epicondyle', '\\p{L}*epi[kc]ond[yi]l\\p{L}*'], ['condyle', '(?!\\p{L}*epi[kc])\\p{L}*[kc]ond[yi]l\\p{L}*'],
    ['trochanter', '\\p{L}*trochanter\\p{L}*'], ['tubercle', 'Tubercul\\p{L}*|Tuberkul\\p{L}*|greater tuberosity|lesser tuberosity'], ['pilon', 'Pilon(?:\\s+tibiale)?'], ['olecranon', 'Ole[kc]ranon\\p{L}*'],
    ['fundus', '\\p{L}*fundus\\p{L}*'], ['cervix', '(?:Uterus)?[zc]ervix\\p{L}*|Portio'], ['corpus', '(?:Uterus|Magen|Gallenblasen)?[kc]orpus(?!\\s+(?:callosum|luteum|pan[ck]reatis|vertebrae))'], ['antrum', '\\p{L}*antrum\\p{L}*'], ['cardia', '(?:Magen)?[kc]ardia'],
    ['anteriorWall', '\\p{L}*vorderwand\\p{L}*|anterior wall'], ['posteriorWall', '\\p{L}*hinterwand\\p{L}*|posterior wall'], ['sideWall', '\\p{L}*seitenwand\\p{L}*|lateral wall'], ['roof', '\\p{L}*blasendach\\p{L}*'], ['floor', '\\p{L}*blasenboden\\p{L}*'],
    ['peripheralZone', 'periphere\\p{L}*\\s+Zone|PZ|peripheral zone'], ['transitionZone', '(?:Transitions|Übergangs)zone\\p{L}*|TZ|transition(?:al)? zone'], ['centralZone', 'zentrale\\p{L}*\\s+Zone|central zone'],
    ['caudate', '(?:Nucleus\\s+)?caudatus|Caudatum|Kaudatum|Kaudatuskopf|caudate'], ['putamen', 'Putamen'], ['pallidum', '(?:Globus\\s+)?Pallidu[ms]'],
    ['baker', 'Baker\\p{L}*'], ['meniscus', '\\p{L}*menis[ck]\\p{L}*']
  ].map(([id, words]) => [id, all(words)]);
  const ROMAN = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  const seriesValues = text => (text.match(/\d+[RLab]?|[IVX]+[ab]?|(?:HWK|BWK|LWK|SWK|Th|L|C)\s?\d+/gu) || []).map(v => {
    const [, roman, letter] = /^([IVX]+)([ab]?)$/.exec(v) || [];
    return ROMAN[roman] ? ROMAN[roman] + letter : v.replace(/\s/g, '').replace('LWK', 'L').replace('BWK', 'Th').replace('HWK', 'C').replace('SWK', 'S');
  });
  const OPPOSITES = [
    ['api[kc]al\\p{L}*|apex|spit?ze\\p{L}*', 'basal\\p{L}*'], ['ventral\\p{L}*|anterior\\p{L}*|vordere\\p{L}*', 'dorsal\\p{L}*|posterior\\p{L}*|hintere\\p{L}*'],
    ['medial\\p{L}*', 'lateral\\p{L}*'], ['zentral\\p{L}*|perihil\\p{L}*|central', 'peripher\\p{L}*|subpleural\\p{L}*'], ['[kc]rani?al\\p{L}*', '[kc]audal\\p{L}*'],
    [`proximal\\p{L}*|(?:${BONE}(?:kopf|köpfchen|hals)|Pertrochanter|Ole[kc]ranon)\\p{L}*`, `distal\\p{L}*|(?:Femur|Humerus|Oberschenkel)-?[kc]ond[yi]l\\p{L}*|Epi[kc]ond[yi]l\\p{L}*|Pilon`], ['\\p{L}*oberpol\\p{L}*|obere\\p{L}*|oben|upper', '\\p{L}*unterpol\\p{L}*|untere\\p{L}*|unten|lower|interpolar\\p{L}*'], ['äußere\\p{L}*|außen|outer', 'innere\\p{L}*|innen|inner'], ['tiefe\\p{L}*|profund\\p{L}*|deep', 'oberflächlich\\p{L}*|superfi[zc]ial\\p{L}*'], ['major|majus|greater', 'minor|minus|lesser'], ['mittlere\\p{L}*|mid(?:dle)?', '(?:ober|unter)e\\p{L}*|\\p{L}*(?:ober|unter)pol\\p{L}*|upper|lower'],
    ['infraren\\p{L}*', 'supraren\\p{L}*|juxtaren\\p{L}*|pararen\\p{L}*']
  ].map(pair => pair.map(word));

  // What was measured; two different ones are not comparable.
  const AXES = [
    ['short', word('Kurzachs\\p{L}*|kurze\\p{L}*\\s+Achse|Kurzachsendurchmesser|SAD|KAD|short[- ]axis')], ['long', word('Langachs\\p{L}*|lange\\p{L}*\\s+Achse|LAD|long[- ]axis')],
    ['wall', word('(?!Vorder|Hinter|Seiten|Thorax|Bauch|Brust|Becken)\\p{L}*wand(?:dicke|stärke|verdick\\p{L}*|breite)?|wall(?: thickness)?')], ['solid', word('solide\\p{L}*\\s+(?:Anteil\\p{L}*|Komponente\\p{L}*)|solid (?:component|part)|vital\\p{L}*|Septum|Sept(?:en|ierung\\p{L}*)')],
    ['sagittal', word('sagittal\\p{L}*|a\\.?p\\.?|anteroposterior\\p{L}*|AP')], ['craniocaudal', word('[kc]ranio-?[kc]audal\\p{L}*|CC|Längsdurchmesser|Länge|Längsausdehnung|Pollänge|Poldistanz|length|MCL')],
    ['transverse', word('transversal\\p{L}*|quer|Querdurchmesser|Breite|width')], ['thickness', word('Dicke|Saumbreite|Lamellendicke|Schichtdicke|Saum|thickness|depth|Tiefe')]
  ];
  const TO = word('bis|bis zu|maximal\\p{L}*|größte[nrsm]?|up to|largest');
  // "bis 9 mm" and "der größte 9 mm" describe a group; "maximaler Durchmesser" is only the largest diameter of one.
  const UP_TO = /(?<!\p{L})(?:(?:bis(?:\s+zu)?|up to)\s+(?:max\.?\s+|maximal\s+)?|(?:der|die|das)\s+größte[nrsm]?(?!\s+Durchmesser)[^,;]*|(?<!\p{L})(?:größte[nrsm]?|largest)\s+(?!Durchmesser|Ausdehnung|diameter)[^,;]*)$/iu;
  const BOUND = /(?:[<>≤≥]|(?<!\p{L})(?:unter|über|kleiner(?:\s+als)?|größer(?:\s+als)?|weniger\s+als|mehr\s+als|mindestens|less than|more than|under|over|at least))\s*$/iu;
  const CHANGE = /(?:[+±]|(?<!\p{L})(?:um|by|(?:Größen)?(?:zunahme|abnahme|wachstum|differenz)(?:\s+(?:von|um))?))\s*(?:ca\.\s*)?$/iu;
  const DISTANCE_AFTER = /^\s*(?:(?:weit\s+)?(?:oberhalb|unterhalb|entfernt|above|below|from|Abstand)|(?:distal|proximal|kranial|kaudal|cranial|caudal|lateral|medial|ventral|dorsal)\s+(?:de[rsm]|vo[nm]|zu[rm]?|of|to)|vo[nm]\s+(?:de[rm]\s+)?(?!Vor|vor|VU|zuvor|ehemals|\d)\p{Lu})(?!\p{L})/u;
  const DISTANCE_BEFORE = /(?<!\p{L})(?:Abstand|Distanz|Entfernung|distance)(?!\p{L})[^,;]{0,40}$/iu;
  const TECHNIQUE = /Schicht(?:dicke|führung)|Inkrement|Kollimation|Rekonstruktion|Kontrastmittel(?!auf|an)|Bolus|Matrix|slice|increment|contrast (?:medium|agent)|ml\s*\/\s*s/i;

  const OLD = '(?:vormals|zuvor|vorher(?:ig\\p{L}*)?|früher|ehemals|ehedem|damals|bisher|initial|anfangs|ursprünglich|(?:19|20)\\d\\d(?!\\s?(?:mm|cm|ml))|Vor(?:wert|messung|maß|befund|untersuchung|aufnahme|-?CT|-?MRT)\\p{L}*|VU|VB|previous(?:ly)?|formerly|prior|vor\\s+(?:\\d+|einem|einer|zwei|drei|sechs)\\s+(?:Tag|Woche|Monat|Jahr)\\p{L}*|(?:am|vom)\\s+\\d{1,2}\\.\\d{1,2}\\.(?:\\d{2,4})?)';
  const OLD_BEFORE = new RegExp(`(?<!\\p{L})${OLD}(?!\\p{L})[^,;]{0,30}$`, 'iu');
  const OLD_AFTER = new RegExp(`^\\s*(?:(?:in|im|bei|zum|zur|der|den|dem|on|in the)\\s+){0,2}${OLD}(?!\\p{L})`, 'iu');
  const NOW = word('jetzt|aktuell\\p{L}*|heute|heutig\\p{L}*|nun|nunmehr|derzeit\\p{L}*|now|current(?:ly)?|today');
  // "Unverändert zur Voruntersuchung 8 mm", "gegenüber der VU progredient 10 mm": the number is the current one.
  const STILL = word('unveränder\\p{L}*|\\p{L}*konstant\\p{L}*|gleich\\p{L}*|wie|idem|identisch\\p{L}*|stabil\\p{L}*|\\p{L}*progredien\\p{L}*|\\p{L}*regredien\\p{L}*|größer|kleiner|gewachsen\\p{L}*|zugenommen|abgenommen|\\p{L}*zunahme|\\p{L}*abnahme|\\p{L}*wachstum|unchanged|stable|increased|decreased|larger|smaller');
  const VERSUS = /(?<!\p{L})(?:Vergleich|gegenüber|verglichen|seit|compared|since)(?!\p{L})/iu;
  const NEW = word('neu(?:e[rsnm]?)?|neu\\s*aufgetreten\\p{L}*|erstmals|erstmalig\\p{L}*|new|newly');
  const OTHER = word('weitere[rsnm]?|zweite[rsnm]?|andere[rsnm]?|zusätzliche?[rsnm]?|dritte[rsnm]?(?!\\s+Ventrikel)|another|second|further|additional');
  // "kein Erguss", ", links kein Harnstau", ", links unauffällig" say nothing about what was measured.
  // How a sentence goes on about the one before: "Er misst 10 mm.", "Größe 10 mm.", "Aktuell 10 mm."
  const REFERS = /^\s*(?:(?:Er|Sie|Es|Diese[rs]?|Dabei|Hier|Größ|Maß|Maxim|Max\.|Ausdehn|Aktuell|Jetzt|Derzeit|Heute|Misst|Gemessen|Unverändert|It|This|Size|Measur|Now|Current)\p{L}*|(?:De[rm]|Die)?\s*\p{L}*(?:[Dd]urchmesser|[Bb]reite|[Ll]änge|[Dd]icke|[Vv]olumen|[Kk]aliber|[Dd]iameter)|\p{P}*\d)(?!\p{L})/u;
  const DENIED = /(?:(?<=[,;])[^,;\d]*)?(?<!\p{L})(?:kein\p{L}*|ohne|no|without)\s(?:(?!\s(?:und|sowie|aber|and|but)\s)[^,;.])*|(?<=[,;])[^,;\d]*(?<!\p{L})(?:unauffällig|regelrecht|frei|normal|unremarkable)(?!\p{L})[^,;\d]*$/giu;

  // Nouns the lists do not know ("Bulla", "Divertikel") must be the same in both reports.
  const COMMON = word('(?:(?:Ober|Unter)pol|Kelch|Zone|Zentimeter|Millimeter|Durchmesser|Größe|Ausdehnung|Ausmaß|Maß|Maße|Kaliber|Weite|Volumen|Anteil|Bereich|Projektion|Höhe|Seite|Ebene|Lage|Nähe|Bild|Serie|Ima|Schicht|Verlauf|Kontrolle|Vergleich|Verdacht|Zustand|Uhr|Messung|Achse|Pol|Drittel|Abschnitt|Lappen|Quadrant|Segment|Station|Level|Monat|Jahr|Woche|Tag|Dichte|Rand|Kontur|Kontakt|Zeichen|Ausläufer|Aufnahme|Anreicherung|MRT|Tumor|Diameter|Size)\\p{L}*|DD|HE|HU|CT|KM|\\p{L}*[Ww]and(?:dicke|stärke|verdickung|ung)?|[HBLS]WK|IMA|MCL|SAD|KAD|LAD|FKDS|PET|ADC|DWI|ECS');
  // The first word of a sentence is only taken for a noun if it does not look like an adjective or adverb.
  const NOUN = /(?:sehne|zele|cele|itis|ose|ung|keit|tion|ismus|spalte?|drüse|muskel|kapsel|scheibe|platte)$/i;
  const OPENING = /(?:e|er|es|en|em|et|ert|ant|ig|ich|ell|al|hin|dem|zu|ch|zt|rt|it)$/;
  function nouns(text) {
    const first = text.search(/[\p{L}·]/u); // ·: a word that was recognised
    return [...new Set(find(text, /(?<!\p{L})(?:\p{Lu}\p{Ll}{3,}|\p{Lu}{3,6}(?!\p{L}))/gu).filter(m => !COMMON.test(m[0]) && !(m.index === first && OPENING.test(m[0]) && !NOUN.test(m[0]))).map(m => m[0].toLowerCase().replace(/(?:en|e|s|n)$/, '')))].sort();
  }

  /* Places the lists do not know ("im Os lunatum", "der Subscapularissehne", "subserös"). They are not understood, only
     compared: one report without them is less exact, two different ones are no pair (medical audit 2026-12-23, M04). */
  const LATIN = /(?<!\p{L})(?:Os|Ossa|Mm?\.|Musculus|Nn?\.|Nervus|Aa?\.|Arteria|Vv?\.|Vena|Lig\.|Ligamentum|Gyrus|Sulcus|Nucleus|Pro[zc]essus|Proc\.|Tuber(?:ositas)?|Corpus|Crus|Fossa|Foramen|Canalis|Sinus|Plexus|Ductus|Fissura|Fascia|Bursa|Recessus|Septum|Truncus|Pars|Facies|Fornix|Lobulus)\s+(?:\p{L}{3,})(?:\s+(?:maximus|medius|minimus|longus|brevis|lateralis|medialis|superior|inferior|intermedium|laterale|mediale))?/gu;
  const TOPOGRAPHIC = /(?<!\p{L})(?:para|peri|retro|sub|supra|infra|inter|intra|prä|epi|endo|extra|juxta|trans)-?\p{Ll}{3,}(?:al|är|ar|ös|isch)(?:e[rsnm]?)?(?!\p{L})|(?<!\p{L})(?:glute|femor|tibi|perone|radi|lumb|sakr|thorak|stern|kost|trache|bronchi|nas|or|ankt|buk|lingu|kortik|sept|atri|ventrikul|trochle|patell|plant|palm|vol|uln|fibul|medull|mandibul|maxill|alveol|valvul)(?:al|är|ar)(?:e[rsnm]?)?(?!\p{L})/giu;
  // "of the right talus": English nouns are not capitalised.
  const ENGLISH = /(?<!\p{L})(?:of|in|at|along|within)\s+the\s+((?:(?!(?:of|in|on|at|and|with|to|is|has|measuring|which)\s)[\p{Ll}·-]+(?:\s+|(?=[.,;]|$))){1,4})/gu;
  const NO_ENGLISH = word('right|left|both|region|aspects?|level|portion|area|side|part|lateral|medial|current|previous|prior|interval|study|examination|comparison|same|known|size|bilateral|third|largest|lesions?|mass|measured|tendon');
  const NO_TOPOGRAPHY = /^(?:perifo[kc]al|periläsion|perinodul|intraläsion|subsolid|subakut|subtotal|subtil|inter(?:mitt|medi|vall|stiti)|intra(?:ven|vasal|vital|zellul)|trans(?:versal|ient)|para(?:llel|klin)|epithel|endothel|endoskop|prä(?:operativ|therap|exist|liminar))/iu;
  const NO_SPOT = word('zwei|drei|vier|fünf|Retraktion|\\p{L}*RADS|\\p{L}*therapie|Radiatio|Beurteilung|Befund|Sehne|Muskel|Knochen|Weichteile|Parenchym|Gewebe|Enlarged|Unchanged|Stable|There');
  // "mit Spikulae", "ohne Ödem", "nach Radiatio", "DD Hämangiom": a remark, no place.
  const REMARK = /(?<!\p{L})(?:mit|ohne|durch|nach|DD|Verdacht\s+auf|V\.\s?a\.|Zeichen|with|without)\s+(?:(?!(?:i[mn]|a[mn]|auf|de[sr]|vo[mn]|bei|zu[mr]|of|at)\s)\p{Ll}[\p{L}-]*\s+){0,3}(?:·+|\p{Lu}[\p{L}-]+)(?:(?:,|\s+und|\s+sowie|\s+and)\s+(?:\p{Ll}[\p{L}-]*\s+){0,2}\p{Lu}[\p{L}-]+)*/gu;
  function spots(text) {
    let left = text.replace(REMARK, m => ' '.repeat(m.length));
    const list = [];
    left = left.replace(LATIN, m => { list.push(m.toLowerCase().replace(/[^\p{L}]+/gu, ' ')); return ' '.repeat(m.length); });
    for (const [word] of find(left, TOPOGRAPHIC)) if (!NO_TOPOGRAPHY.test(word) && !OPPOSITES.some(pair => pair.some(p => p.test(word)))) list.push(word.toLowerCase().replace(/e[rsnm]?$/, ''));
    left = left.replace(/[\p{L}-]+/gu, w => (NO_SPOT.test(w) || AXES.some(([, p]) => p.test(w)) ? ' '.repeat(w.length) : w));
    for (const [, words] of find(left, ENGLISH)) for (const [w] of find(words, /\p{L}{4,}/gu)) if (!NO_ENGLISH.test(w) && !OPPOSITES.some(pair => pair.some(p => p.test(w)))) list.push(w);
    return [...new Set([...list, ...nouns(left)])];
  }

  /* ---- One piece of text: which finding, where ---- */

  function describe(source, excluded = false) {
    // What is excluded is not measured; blanked, so that positions stay the same (excluded: keep it).
    const text = excluded ? source : source.replace(DENIED, m => ' '.repeat(m.length));
    const tokens = ReportCheck.marks(text).map(m => (m.type === 'side' ? { side: m.side, start: m.start, end: m.end } : { places: m.ids, start: m.start, end: m.end }));
    let open = text;
    for (const [id, pattern] of PLACES) {
      // "Truncus pulmonalis" is more exact than "pulmonalis" alone.
      open = open.replace(pattern, (m, ...args) => { const at = args.at(-2); tokens.push({ places: [id], start: at, end: at + m.length }); return ' '.repeat(m.length); });
    }
    const own = tokens.filter(t => t.places && t.places.some(id => PLACES.some(([x]) => x === id)));
    const kept = tokens.filter(t => own.includes(t) || !t.places || !own.some(o => o.start <= t.start && o.end >= t.end));
    for (const m of find(text, /[\p{L}\p{N}-]+/gu)) {
      const kinds = LESIONS.filter(([, pattern]) => pattern.test(m[0])).map(([id]) => (id === 'hyperplasia' && FOCAL_NODULAR.test(text.slice(0, m.index)) ? 'fnh' : id));
      if (kinds.length) kept.push({ lesion: kinds.includes('node') ? ['node'] : kinds, start: m.index, end: m.index + m[0].length });
    }
    for (const [value, pattern] of ORGAN_PARTS) for (const m of find(text, pattern)) kept.push({ series: 'part', values: [value], start: m.index, end: m.index + m[0].length });
    for (const [series, pattern] of SERIES) for (const m of find(text, pattern)) kept.push({ series, values: seriesValues(m[1]), start: m.index, end: m.index + m[0].length });
    // other: the text without everything that was recognised
    const other = kept.reduce((t, m) => t.slice(0, m.start) + '·'.repeat(m.end - m.start) + t.slice(m.end), text);
    return { text, other, tokens: kept.sort((a, b) => a.start - b.start) };
  }

  const union = lists => [...new Set(lists.flat())];
  // tokens and words of a stretch of text -> { lesion, places, sides, series, words }
  function summary({ text, other, tokens }, start, end) {
    const inside = tokens.filter(t => t.start >= start && t.end <= end), plain = text.slice(start, end);
    let lesion = union(inside.filter(t => t.lesion).map(t => t.lesion)), places = union(inside.filter(t => t.places).map(t => t.places));
    // "Erguss" alone is read as pleural effusion; "Erguss im Sprunggelenk" is none.
    if (places.some(id => id !== 'pleuralEffusion' && !HOSTS.has(id))) places = places.filter(id => id !== 'pleuralEffusion');
    // "ektatische Aorta" and "Aortenaneurysma" are both the width of the aorta.
    if (lesion.includes('aneurysm') && places.some(id => id.startsWith('aorta'))) lesion = lesion.filter(x => x !== 'aneurysm');
    if (lesion.length > 1) lesion = lesion.filter(x => x !== 'mass');
    if (lesion.length > 1) lesion = lesion.filter(x => x !== 'device'); // "Abszess nach Drainage"
    if (lesion.length === 1 && HOME[lesion[0]] && !places.length) places.push(HOME[lesion[0]]);
    const sides = union(inside.filter(t => t.side).map(t => t.side));
    const series = {};
    for (const t of inside) if (t.series) series[t.series] = union([series[t.series] || [], t.values]);
    const words = OPPOSITES.map(([a, b]) => (a.test(plain) ? 1 : 0) + (b.test(plain) ? 2 : 0));
    return { lesion, places, sides: sides.length > 1 ? sides.filter(s => s !== 'both' && s !== 'any') : sides, series, words, nouns: nouns(other.slice(start, end)), spots: spots(other.slice(start, end)), plain };
  }
  /* Several findings in one stretch: "Pleuraerguss 4 cm mit Atelektase" measures the one before, "Zyste mit 5 mm großem
     Konkrement" the one right after. */
  function nearest(info, about, from, size, to) {
    if (info.lesion.length < 2) return info;
    const list = about.tokens.filter(t => t.lesion && t.start >= from && t.end <= to && t.lesion.some(x => info.lesion.includes(x)));
    const after = list.find(t => t.start >= size.end), before = list.filter(t => t.end <= size.start).at(-1);
    const close = after && /^[\s-]*(?:(?:groß|messend|haltig|durchmessend|breit|lang)\p{L}*\s+)?(?:\p{Ll}+\s+)?$/u.test(about.text.slice(size.end, after.start));
    return { ...info, lesion: ((close ? after : before) || after).lesion.filter(x => info.lesion.includes(x)) };
  }
  // "Tumor am linken Hilus, 45 mm, mit Ummauerung des Oberlappenbronchus": what follows after a comma is a remark.
  function place(about, from, size, to) {
    const info = summary(about, from, to), before = summary(about, from, size.start), stop = about.text.slice(size.end, to).search(/[,;]/);
    return before.places.length && stop >= 0 ? { ...info, places: summary(about, from, size.end + stop).places } : info;
  }
  const placed = info => info.places.length || info.sides.length;
  const parts = info => [...(info.series.part || []), ...info.spots];
  const merge = (a, b) => ({
    lesion: a.lesion.length ? a.lesion : b.lesion, places: union([a.places, b.places]), sides: a.sides.length ? a.sides : b.sides,
    series: { ...b.series, ...a.series, part: (parts(a).length ? a : b).series.part }, words: a.words.map((w, i) => w || b.words[i]), nouns: a.lesion.length || b.lesion.length ? [] : union([a.nouns, b.nouns]), spots: (parts(a).length ? a : b).spots, plain: a.plain
  });

  // "Leber: Zyste 9 mm. Milz 12 cm.": the heading adds its place unless the text names another one; "L4/5:" always counts.
  function under(info, heading) {
    const fits = id => id.startsWith('level ') || info.places.includes(id) || info.places.some(x => (PARTS[id] || []).includes(x));
    const both = merge(info, info.places.length ? { ...heading, places: heading.places.filter(fits) } : heading);
    return { ...both, series: { ...both.series, part: info.series.part || heading.series.part }, spots: union([info.spots, heading.spots]) };
  }

  /* Which words between two measurements belong to which: "8 mm Rundherd rechts und 5 mm Rundherd links",
     "Rundherd rechts 8 mm, links 5 mm". null: cannot be told. */
  function border(about, first, next, complete) {
    const gap = about.text.slice(first.end, next.start), between = about.tokens.filter(t => t.start >= first.end && t.end <= next.start);
    const strong = find(gap, /;|\s(?:und|sowie|and)\s/giu), cuts = (strong.length ? strong : find(gap, /[,()]/g)).map(m => first.end + m.index)
      // "im Ober- und Unterlappen", "Leber und Milz" do not separate measurements.
      .filter(at => !(about.text[at - 1] === '-'));
    if (!cuts.length) return between.length ? null : first.end;
    const left = at => between.filter(t => t.end <= at).length;
    if (cuts.every(at => left(at) === left(cuts[0]))) return cuts[0];
    return complete ? cuts[0] : cuts.at(-1);
  }

  /* ---- All measurements of a report ---- */

  function when(text, size, from, to) {
    const before = text.slice(from, size.from ?? size.start), after = text.slice(size.end, to), old = OLD_BEFORE.exec(before);
    if (OLD_AFTER.test(after) && !new RegExp(`^[^,;]*${NUMBER}\\s?(?:${UNIT})`, 'iu').test(text.slice(size.end, size.end + 40))) return 'old';
    if (!old) return 'now';
    if (NOW.test(old[0]) || STILL.test(old[0]) || STILL.test(before.slice(0, old.index))) return 'now';
    return VERSUS.test(before.slice(Math.max(0, old.index - 20), old.index)) ? 'unsure' : 'old';
  }

  /* sentences -> measurements with what they describe. Words that are missing come from the same sentence, the heading
     or the sentence before ("Rundherd im rechten Oberlappen. Er misst 10 mm."). */
  function measurements(sentences) {
    const list = [];
    let last = null; // { info, group, text } of the sentence before
    for (const sentence of sentences) {
      const { text, lead = '' } = sentence, about = describe(text), whole = summary(about, 0, text.length);
      const heading = lead ? summary(describe(lead), 0, lead.length) : null;
      const context = last && last.group === sentence.group && last.lead === lead ? last : null;
      const found = TECHNIQUE.test(text) ? [] : sizes(text).filter(size => {
        const before = text.slice(0, size.from ?? size.start), after = text.slice(size.end);
        if (DISTANCE_BEFORE.test(before) || DISTANCE_AFTER.test(after)) return false;
        return !CHANGE.test(before) || whole.lesion.some(x => ['shift', 'fracture', 'slip'].includes(x));
      });
      const single = found.filter((size, i) => when(text, size, i ? found[i - 1].end : 0, text.length) !== 'old').length === 1;
      let from = 0, earlier = null, done = 0; // done: end of the measurement before
      for (const [i, size] of found.entries()) {
        const next = found[i + 1], complete = placed(summary(about, from, size.start));
        let to = next ? border(about, size, next, complete) : text.length;
        const unclear = to === null;
        if (unclear) to = next.from ?? next.start;
        const region = nearest(place(about, from, size, to), about, from, size, to), time = when(text, size, done, to);
        let info = region, unsure = unclear || time === 'unsure', quote = text;
        let many = false, fresh = false, assumed = false;
        if (earlier && !region.lesion.length && !region.nouns.length) {
          // "Oberlappen rechts 8 mm, links 5 mm": the second one need not be in the upper lobe.
          const part = !region.places.length && region.sides.length && !Object.keys(region.series).length;
          if (part && (earlier.info.places.some(id => PARTS.lung.includes(id)) || Object.keys(earlier.info.series).length)) unsure = true;
          info = !placed(region) ? merge(region, earlier.info) : { ...region, places: part ? earlier.info.places : region.places, lesion: earlier.info.lesion, nouns: earlier.info.nouns };
          if (organ({ info: region })) info = region;
          else ({ many, isNew: fresh } = earlier);
        } else if (earlier && !placed(region)) {
          // "Im rechten Oberlappen Rundherd 8 mm und Rundherd 5 mm": probably, but not certainly the same place.
          if (String(region.lesion) === String(earlier.info.lesion)) info = merge(region, earlier.info);
          unsure = true;
        }
        if (heading) info = under(info, heading);
        // Only the first measurement of a sentence can continue the sentence before.
        if (!earlier && context && (!info.lesion.length || !placed(info))) {
          const refers = REFERS.test(text) && !whole.lesion.length && !whole.nouns.length && !placed(whole);
          const again = String(info.lesion) === String(context.info.lesion) && info.lesion.length && /^\s*(?:De[rnms]|Die|Das|Diese\p{L}*|The|This)\s/u.test(text);
          // "Schilddrüse rechts 12 ml. Knoten 9 mm.", "Lymphknoten zervikal bis 1 cm. Axillär bis 2 cm."
          const inside = info.lesion.length && !placed(info) && !context.info.lesion.length && context.line === sentence.line
            && context.info.places.some(id => HOSTS.has(id) && (!info.series.segment || SEGMENTED.has(id)));
          const next = !info.lesion.length && !whole.lesion.length && !whole.nouns.length && placed(info) && !organ({ info }) && context.info.lesion.length === 1;
          if (refers || again || inside) info = merge(info, context.info);
          if (next) info = { ...info, lesion: context.info.lesion };
          if (refers || again || inside || next) { unsure ||= context.unsure && !next; assumed = inside || next; quote = context.text + ' ' + text; }
        }
        const before = text.slice(done, size.from ?? size.start), near = text.slice(from, Math.min(to, size.end + 40));
        const item = {
          ...size, time, quote: (lead ? lead + ' ' : '') + quote, start: sentence.start + size.start, end: sentence.start + size.end, sentence,
          info, unsure: unsure || size.several, assumed, bound: BOUND.test(before), many: many || UP_TO.test(before) || single && (PLURAL.test(region.plain) || MANY.test(region.plain)),
          axis: AXES.filter(([, pattern]) => pattern.test(near)).map(([id]) => id).join(), isNew: fresh || NEW.test(region.plain), other: OTHER.test(region.plain), several: size.several || OTHER.test(region.plain) && about.tokens.filter(t => t.lesion && t.start >= from && t.end <= to).length > 1,
          direction: /(?:nach|to the)\s+(rechts|links|right|left)/i.exec(text)?.[1].toLowerCase().replace('right', 'rechts').replace('left', 'links')
        };
        if (time === 'old') { const target = list.at(-1); if (target?.sentence === sentence && !target.stated) target.stated = item; } else list.push(item);
        earlier = item;
        from = to;
        done = size.end;
      }
      if (!found.length && whole.lesion.length) list.push({ bare: true, info: heading ? under(whole, heading) : whole, sentence });
      last = { info: context && !whole.lesion.length && !placed(whole) ? context.info : heading ? under(whole, heading) : whole, unsure: whole.sides.length > 1 || whole.lesion.length > 1, group: sentence.group, line: sentence.line, lead, text };
    }
    return list.filter(item => !item.info.lesion.includes('device'));
  }

  /* ---- Pairs ---- */

  // The same thing? 3: named alike, 2: one report is less exact, 1: cannot be excluded, 0: something else.
  function alike(a, b) {
    return Math.min(a.unsure || b.unsure ? 1 : a.assumed || b.assumed ? 2 : 3, sameFinding(a, b), samePlace(a.info, b.info, a), sameSide(a, b), sameDetail(a.info, b.info, organ(a)), samePart(a.info, b.info, organ(a)), a.direction === b.direction ? 3 : a.direction && b.direction ? 0 : 1);
  }
  const organ = item => !item.info.lesion.length && !item.info.nouns.length && item.info.places.some(id => ORGANS.has(id));
  function sameFinding(a, b) {
    const [x, y] = [a.info.lesion, b.info.lesion];
    if (x.length && y.length) {
      if (String([...x].sort()) === String([...y].sort())) return x.length === 1 ? 3 : 2;
      const general = [x, y].find(l => String(l) === 'mass'), other = general === x ? y : x;
      if (general) return other.every(id => SOLID.includes(id) && id !== 'node' && id !== 'opacity') ? 2 : 1;
      return x.some(id => y.includes(id)) ? 1 : 0;
    }
    if (organ(a) && organ(b)) return 3;
    const [n, m] = [a.info.nouns, b.info.nouns];
    // A noun the lists do not know ("Knorpeldefekt") may be a general "mass", but no cyst.
    if (x.length || y.length) return organ(a) || organ(b) || (n.length || m.length) && ![...x, ...y].some(id => id === 'mass' || id === 'opacity') ? 0 : 1;
    if (organ(a) && m.length || organ(b) && n.length) return 0;
    return n.length && String(n) === String(m) ? 3 : 1;
  }
  const shared = (a, b) => Object.keys(a.series).some(id => a.series[id] && b.series[id]);
  const exact = ids => ids.filter(id => !(PARTS[id] || []).some(part => ids.includes(part)));
  function samePlace(a, b, item) {
    if (a.lesion.some(id => NO_PLACE.includes(id))) return 3;
    const [x, y] = [exact(a.places), exact(b.places)];
    if (!x.length && !y.length) {
      // "Lymphknoten Level II links", "Knoten rechts kaudal": described alike, just without the organ.
      // "Rundherd rechts" and "Läsion rechts basal" may be in two organs.
      const sides = a.sides.length && b.sides.length && String(a.words) === String(b.words) && String(Object.keys(a.series)) === String(Object.keys(b.series));
      if (shared(a, b) || sides && a.words.some(Boolean)) return 3;
      return sides || a.nouns.length && String(a.nouns) === String(b.nouns) ? 2 : 1;
    }
    // "Hämangiom in Segment 7" and "Leber: Hämangiom Segment VII"; "Zyste in Segment 7" is not in the pancreas.
    if (!x.length || !y.length) {
      if (shared(a, b)) return 2;
      return (a.series.segment || b.series.segment) && ![...x, ...y].some(id => SEGMENTED.has(id)) ? 0 : 1;
    }
    const within = (p, q) => p.every(id => q.includes(id));
    if (within(x, y) && within(y, x)) return 3;
    // "Aorta ascendens" and "Truncus pulmonalis" are two measurements even if one sentence names both.
    if (within(x, y) || within(y, x)) return organ(item) ? 1 : 2;
    const part = (p, q) => p.some(id => (PARTS[id] || []).some(x => q.includes(x)));
    return x.some(id => y.includes(id)) || part(x, y) || part(y, x) ? 1 : 0;
  }
  const IMPLIED = { middleLobe: 'right', lingula: 'left' };
  const sideOf = info => (info.sides.length ? info.sides : union(info.places.map(id => IMPLIED[id] || [])));
  function sameSide(a, b) {
    const [x, y] = [sideOf(a.info), sideOf(b.info)];
    if (x.length > 1 || y.length > 1 || x[0] === 'any' || y[0] === 'any') return 1;
    if (x.length && y.length) return x[0] === y[0] ? 3 : x[0] === 'both' || y[0] === 'both' ? 1 : 0;
    if (x.length || y.length) return 1;
    // "Nierenzyste" without a side in both reports may be two different kidneys.
    return a.info.places.some(id => (ReportCheck.sided(id) || id.startsWith('saphena')) && !(id === 'thyroid' && organ(a))) ? 1 : 3;
  }
  function sameDetail(a, b, organ) {
    let level = 3;
    for (const id of new Set([...Object.keys(a.series), ...Object.keys(b.series)])) {
      const [x, y] = [a.series[id], b.series[id]];
      if (id === 'part') continue;
      if (!x || !y) level = Math.min(level, organ ? 1 : 2);
      else if (!x.some(v => y.some(w => v === w || parseInt(v) === parseInt(w) && (v.length !== w.length)))) return 0;
      else if (String([...x].sort()) !== String([...y].sort())) level = Math.min(level, 2);
    }
    for (const [i, w] of a.words.entries()) {
      const v = b.words[i];
      if (w === v) continue;
      if (w && v && w !== 3 && v !== 3) return 0;
      level = Math.min(level, 2);
    }
    return level;
  }

  // Named parts ("Femurkopf", "Femurschaft") and places the lists do not know ("Os lunatum").
  function samePart(a, b, organ) {
    const [x, y] = [a.series.part || [], b.series.part || []], overlap = (p, q) => p.some(id => q.includes(id));
    // "Niere 11 cm" and "Nierenbecken 9 mm" are two measurements, "Zyste der Niere" and "Zyste am Kelch" may be one.
    if (organ) return String([...x].sort()) === String([...y].sort()) ? 3 : x.length && y.length ? 0 : 1;
    if (x.length && y.length && !overlap(x, y)) return 0;
    // What only one of them names: "Vorderhorn" and "Hinterhorn" of the same meniscus are two places.
    const [p, q] = [[...parts(a), ...exact(a.places)], [...parts(b), ...exact(b.places)]], only = (list, other) => list.some(id => !other.includes(id));
    return only(p, q) && only(q, p) ? 1 : only(p, q) || only(q, p) ? 2 : 3;
  }

  const comparable = (a, b) => a.quantity === b.quantity && a.axis === b.axis;
  // The impression repeats measurements of the findings, often rounded.
  const withoutRepeats = list => list.filter(item => item.sentence.role !== 'impression' || !list.some(x => x.sentence.role !== 'impression' && same(x, item) && alike(x, item) >= 1));

  function change(now, before) {
    const difference = now.value - before.value, unit = now.quantity === 'volume' ? 'ml' : [now.unit, before.unit].includes('mm') ? 'mm' : 'cm';
    const scale = unit === 'cm' ? 10 : 1;
    return { difference: Math.round(difference / scale * 100) / 100, unit, percent: before.value ? Math.sign(difference) * Math.round(Math.abs(difference) / before.value * 100) : null, largest: now.count > 1 || before.count > 1 };
  }

  function compare(currentSentences, priorSentences) {
    const relevant = s => s.role === 'findings' || s.role === 'impression';
    const read = sentences => {
      const list = measurements(sentences.filter(relevant)), bare = list.filter(item => item.bare), sized = withoutRepeats(list.filter(item => !item.bare));
      // "Weiterer Rundherd 5 mm" is clear unless another one is mentioned at the same place without a size.
      for (const item of sized) item.blocked = item.bound || item.several || item.unsure || item.other && bare.some(x => x.sentence.role === item.sentence.role && alike(x, item) >= 2);
      return sized;
    };
    const prior = read(priorSentences), current = prior.length ? read(currentSentences) : [];
    const levels = current.map(a => prior.map(b => (comparable(a, b) ? alike(a, b) : 0)));
    const pairs = [], taken = { current: new Set(), prior: new Set() };
    // First what is named alike; those two then are no alternatives for the less exact descriptions.
    for (const wanted of [3, 2]) {
      const rival = wanted === 3 ? 2 : 1, found = [];
      current.forEach((a, i) => prior.forEach((b, j) => {
        if (levels[i][j] !== wanted || taken.current.has(i) || taken.prior.has(j)) return;
        // More than fourfold with a less exact description: probably two different things.
        const factor = Math.max(a.value, b.value) / Math.min(a.value, b.value);
        if (factor > 4 && (wanted === 2 || organ(a)) || a.blocked || b.blocked || a.isNew || a.many !== b.many) return;
        if (levels[i].some((l, k) => k !== j && !taken.prior.has(k) && l >= rival) || levels.some((row, k) => k !== i && !taken.current.has(k) && !current[k].isNew && row[j] >= rival)) return;
        found.push([i, j]);
        pairs.push({ current: a, prior: b, change: change(a, b), exact: wanted === 3, stated: a.stated && !same({ ...a.stated, quantity: a.quantity }, b) ? a.stated.text : null });
      }));
      for (const [i, j] of found) { taken.current.add(i); taken.prior.add(j); }
    }
    pairs.sort((p, q) => current.indexOf(p.current) - current.indexOf(q.current));
    return { pairs, open: { current: current.filter(a => !pairs.some(p => p.current === a)), prior: prior.filter(b => !pairs.some(p => p.prior === b)) } };
  }

  return { compare, measurements, sizes, same, alike, describe, summary, under };
});
