/* Pure examination configuration, state handling and German report generation. No DOM. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const api = factory(
    node ? require('./anatomy.js') : root.MRAAnatomy,
    node ? require('../builders/preview.js') : root.ExamPreview
  );
  if (node) module.exports = api;
  else root.MRAEngine = api;
})(globalThis, function (A, P) {
  'use strict';

  const config = {
    id: 'arterial-mra',
    label: 'Arterielle MR-Angiographie',
    // The anatomy, rules and wording are modality-neutral; the modality selects the study
    // name and the modality-specific options (CT: calcification).
    modalities: [
      ['mra', 'MR-Angiographie'],
      ['cta', 'CT-Angiographie']
    ],
    // Findings order within a region: by vessel (right and left together) or side by side.
    layouts: [
      ['vessel', 'Nach Gefäßen (rechts und links zusammen)'],
      ['side', 'Region, dann Seite (je Region Rechts/Links)'],
      ['sideRegion', 'Seite, darin Regionen (erst rechts, dann links)'],
      ['sideOnly', 'Seite ohne Regionen (erst rechts, dann links)']
    ],
    statuses: [
      ['pending', 'Noch nicht beurteilt'],
      ['normal', 'Unauffällig'],
      ['variant', 'Normvariante'],
      ['abnormal', 'Pathologisch'],
      ['unassessable', 'Nicht beurteilbar']
    ],
    stenoses: [
      ['unspecified', 'Nicht angegeben'],
      ['none', 'Keine Stenose'],
      ['mild', 'Geringgradig (<50 %)'],
      ['moderate', 'Mittelgradig (50–69 %)'],
      ['severe', 'Hochgradig (≥70 %)'],
      ['subtotal', 'Subtotaler Verschluss'],
      ['occlusion', 'Vollständiger Verschluss']
    ],
    pathologies: [
      ['aneurysm', 'Aneurysma'],
      ['ectasia', 'Ektasie'],
      ['dissection', 'Dissektion'],
      ['thrombosis', 'Thrombose'],
      ['irregularity', 'Lumenkonturunregelmäßigkeiten'],
      ['hypoplasia', 'Hypoplasie'],
      ['anomaly', 'Gefäßanomalie'],
      ['other', 'Sonstige Pathologie']
    ],
    // Documented explicitly as a normal variant; "Hypoplasie" under pathologies stays for pathological cases.
    variants: [
      ['hypoplasia', 'Hypoplasie'],
      ['aplasia', 'Aplasie'],
      ['fenestration', 'Fenestrierung'],
      ['duplication', 'Doppelung'],
      ['origin', 'Abgangsvariante'],
      ['course', 'Verlaufsvariante'],
      ['other', 'Sonstige Normvariante']
    ],
    // Stents and stent grafts documented on the treated segment (status "abnormal").
    devices: [
      ['stent', 'Stent'],
      ['stentgraft', 'Stentgraft']
    ],
    devicePatency: [
      ['', 'Nicht angegeben'],
      ['patent', 'Regelrecht durchgängig'],
      ['restenosis', 'Restenose'],
      ['occluded', 'Verschlossen'],
      ['unassessable', 'Lumen nicht beurteilbar']
    ],
    restenosisGrades: [
      ['', 'Nicht angegeben'],
      ['mild', 'Geringgradig (<50 %)'],
      ['moderate', 'Mittelgradig (50–69 %)'],
      ['severe', 'Hochgradig (≥70 %)']
    ],
    // Bypasses connect two segments and are stored per examination.
    bypassMaterials: [
      ['', 'Nicht angegeben'],
      ['vein', 'Autologe Vene'],
      ['prosthetic', 'Kunststoffprothese']
    ],
    bypassPatency: [
      ['', 'Nicht angegeben'],
      ['patent', 'Regelrecht durchgängig'],
      ['stenosis', 'Stenose'],
      ['occluded', 'Verschlossen'],
      ['unassessable', 'Nicht beurteilbar']
    ],
    bypassSites: [
      ['', 'Nicht angegeben'],
      ['proximal', 'Proximale Anastomose'],
      ['graft', 'Bypassverlauf'],
      ['distal', 'Distale Anastomose']
    ],
    // Aortic prostheses: [id, label, region, aortic segment, kind, report name, short name].
    // The region decides visibility and paragraph. Endovascular ones report endoleaks;
    // open ones report patency, anastomoses and perigraft findings.
    endografts: [
      ['evar', 'EVAR (infrarenal)', 'abdomen', 'aorta-abdominal-mid', 'endo', 'EVAR', 'EVAR'],
      ['fevar', 'FEVAR/BEVAR (fenestriert/gebrancht)', 'abdomen', 'aorta-abdominal-mid', 'endo', 'FEVAR/BEVAR', 'FEVAR/BEVAR'],
      ['tevar', 'TEVAR (thorakal)', 'thorax', 'aorta-descending-mid', 'endo', 'TEVAR', 'TEVAR'],
      ['tube', 'Rohrprothese (offen, abdominal)', 'abdomen', 'aorta-abdominal-mid', 'open', 'Implantation einer aortalen Rohrprothese', 'Rohrprothese'],
      ['bifurcated', 'Y-Prothese (offen, aortobiiliakal/-bifemoral)', 'abdomen', 'aorta-abdominal-mid', 'open', 'Implantation einer aortalen Y-Prothese', 'Y-Prothese'],
      ['ascending', 'Aorta-ascendens-Ersatz (offen)', 'thorax', 'aorta-ascending-mid', 'open', 'Ersatz der Aorta ascendens', 'Aorta-ascendens-Ersatz'],
      ['arch', 'Aortenbogenersatz (offen)', 'thorax', 'aortic-arch-mid', 'open', 'Aortenbogenersatz', 'Aortenbogenersatz'],
      // Covers the descending and/or abdominal aorta by Crawford extent; shown with either region.
      ['taaa', 'Thorakoabdomineller Aortenersatz (offen)', 'abdomen', 'aorta-abdominal-mid', 'open', 'thorakoabdominellem Aortenersatz', 'Thorakoabdomineller Aortenersatz'],
      // Hybrid: open arch replacement with a stent graft in the descending aorta.
      ['fet', 'Frozen Elephant Trunk (Hybrid: Bogen + Aorta descendens)', 'thorax', 'aortic-arch-mid', 'hybrid', 'Frozen-Elephant-Trunk-Operation', 'Frozen Elephant Trunk']
    ],
    // Distal stent-graft-induced new entry at the distal end of a frozen elephant trunk.
    dsine: [
      ['', 'Nicht angegeben'],
      ['none', 'Kein dSINE'],
      ['present', 'dSINE am distalen Stentende']
    ],
    fetLandingZones: ['3', '4', '5', '6'],
    // Extent of a thoracoabdominal repair (Crawford I to IV, Safi V): [id, label, covered aortic segments].
    crawford: [
      ['', 'Nicht angegeben', []],
      ['I', 'Crawford I (A. subclavia links bis suprarenal)', ['aorta-descending-mid', 'aorta-abdominal-mid']],
      ['II', 'Crawford II (A. subclavia links bis Bifurkation)', ['aorta-descending-mid', 'aorta-abdominal-mid']],
      ['III', 'Crawford III (ab Th6 bis Bifurkation)', ['aorta-descending-mid', 'aorta-abdominal-mid']],
      ['IV', 'Crawford IV (ab Zwerchfell, abdominell)', ['aorta-abdominal-mid']],
      // Added to Crawford's four types by Safi.
      ['V', 'Typ V nach Safi (ab Th6 bis oberhalb der Nierenarterien)', ['aorta-descending-mid', 'aorta-abdominal-mid']]
    ],
    visceralRepairs: [
      ['', 'Nicht angegeben'],
      ['patch', 'Viszeralpatch (Inselpatch)'],
      ['branched', 'Seitenarmprothese / Einzelanschlüsse']
    ],
    patchAneurysm: [
      ['', 'Nicht angegeben'],
      ['none', 'Kein Patchaneurysma'],
      ['present', 'Aneurysma des Viszeralpatches']
    ],
    // Reconstructed visceral and renal arteries of a thoracoabdominal repair.
    reconstructedBranches: ['coeliac-mid', 'sma-mid', 'renal-r', 'renal-l'],
    // Course of the aneurysm sac after endovascular repair, as documented by the reader and checked
    // against the SVS/ESVS definition (change of at least 5 mm against the post-EVAR nadir).
    sacTrends: [
      ['', 'Nicht angegeben'],
      ['regression', 'Größenregredient'],
      ['stable', 'Größenkonstant'],
      ['growth', 'Größenprogredient']
    ],
    anastomoses: [
      ['', 'Nicht angegeben'],
      ['none', 'Kein Anastomosenaneurysma'],
      ['proximal', 'Anastomosenaneurysma proximal'],
      ['distal', 'Anastomosenaneurysma distal'],
      ['both', 'Anastomosenaneurysmen proximal und distal']
    ],
    // A Y graft has two distal anastomoses; the side is required for a distal aneurysm there.
    anastomosisSides: [
      ['', 'Bitte wählen'],
      ['r', 'rechts'],
      ['l', 'links'],
      ['both', 'beidseits']
    ],
    // Described, never interpreted: early postoperative fluid or gas can be expected.
    perigraft: [
      ['', 'Nicht angegeben'],
      ['none', 'Keine periprothetische Flüssigkeit oder Luft'],
      ['fluid', 'Periprothetische Flüssigkeit'],
      ['gas', 'Periprothetische Luft'],
      ['fluid-gas', 'Periprothetische Flüssigkeit und Luft']
    ],
    // Descriptors that separate expected seroma from suspicious collections; still no diagnosis.
    perigraftEnhancement: [
      ['', 'Nicht angegeben'],
      ['none', 'Ohne Kontrastmittelanreicherung'],
      ['rim', 'Mit randständiger Kontrastmittelanreicherung']
    ],
    perigraftCourse: [
      ['', 'Nicht angegeben'],
      ['new', 'Neu aufgetreten'],
      ['increasing', 'Zunehmend'],
      ['stable', 'Unverändert'],
      ['decreasing', 'Abnehmend']
    ],
    endoleaks: [
      ['none', 'Kein Endoleak'],
      ['1a', 'Typ Ia (proximale Verankerung)'],
      ['1b', 'Typ Ib (distale Verankerung)'],
      ['2', 'Typ II (Seitenäste)'],
      ['3', 'Typ III (Modulverbindung/Materialdefekt)'],
      ['4', 'Typ IV (Porosität)'],
      ['unclear', 'Unklarer Typ'],
      ['unassessable', 'Nicht beurteilbar']
    ],
    // Acute aortic syndromes span several aortic segments and are stored per examination.
    aorticSyndromes: [
      ['dissection', 'Aortendissektion'],
      ['imh', 'Intramurales Hämatom'],
      ['pau', 'Penetrierendes Aortenulkus']
    ],
    // SVS/STS aortic zones 0–11. Zones 0–9 are aortic; 10 and 11 (iliac) only end an extent and
    // need a side. [zone, label, segment]
    aorticZones: [
      ['0', 'Zone 0 – Aorta ascendens', 'ascending'],
      ['1', 'Zone 1 – Aortenbogen bis A. carotis communis links', 'arch'],
      ['2', 'Zone 2 – Aortenbogen bis A. subclavia links', 'arch'],
      ['3', 'Zone 3 – proximale Aorta descendens (bis Th4)', 'descending'],
      ['4', 'Zone 4 – mittlere Aorta descendens (bis Th6)', 'descending'],
      ['5', 'Zone 5 – distale Aorta descendens bis Truncus coeliacus', 'descending'],
      ['6', 'Zone 6 – Truncus coeliacus bis A. mesenterica superior', 'abdominal'],
      ['7', 'Zone 7 – A. mesenterica superior bis Nierenarterien', 'abdominal'],
      ['8', 'Zone 8 – Nierenarterienabgänge', 'abdominal'],
      ['9', 'Zone 9 – infrarenale Aorta bis Bifurkation', 'abdominal'],
      ['10', 'Zone 10 – A. iliaca communis', 'iliacCommon'],
      ['11', 'Zone 11 – A. iliaca externa', 'iliacExternal']
    ],
    zoneSides: [
      ['', 'Bitte wählen'],
      ['r', 'rechts'],
      ['l', 'links'],
      ['both', 'beidseits']
    ],
    // The entry is a zone, "not identifiable" (TEM E0) or not documented.
    entries: [
      ['', 'Nicht angegeben'],
      ['unclear', 'Nicht sicher abgrenzbar']
    ],
    falseLumens: [
      ['', 'Nicht angegeben'],
      ['patent', 'Perfundiert'],
      ['partial', 'Teilthrombosiert'],
      ['thrombosed', 'Vollständig thrombosiert']
    ],
    // Aortic branches whose origin can be described in a dissection.
    dissectionBranches: ['brachiocephalic-mid', 'origin-cca-left-mid', 'origin-subclavian-left-mid', 'coeliac-mid', 'sma-mid', 'ima-mid', 'renal-r', 'renal-l', 'renal-accessory-r', 'renal-accessory-l', 'iliac-common-r', 'iliac-common-l'],
    branchSupply: [
      ['', 'Nicht angegeben'],
      ['true', 'Aus dem wahren Lumen'],
      ['false', 'Aus dem falschen Lumen'],
      ['both', 'Aus beiden Lumina'],
      ['dissected', 'Dissektion reicht in den Abgang']
    ],
    // CT angiography only: plaque composition is visible, and calcium blooming can limit grading.
    plaques: [
      ['', 'Nicht angegeben'],
      ['calcified', 'verkalkt'],
      ['mixed', 'gemischt'],
      ['noncalcified', 'nicht verkalkt']
    ],
    positions: [
      ['', 'Nicht angegeben'],
      ['proximal', 'proximal'],
      ['middle', 'mittig'],
      ['distal', 'distal']
    ],
    // How the percentage of a carotid stenosis was measured.
    percentMethods: [
      ['', 'Nicht angegeben'],
      ['nascet', 'NASCET'],
      ['ecst', 'ECST']
    ],
    extents: [
      ['', 'Nicht angegeben'],
      ['short', 'kurzstreckig'],
      ['long', 'langstreckig']
    ],
    runoffs: [
      ['', 'Nicht angegeben'],
      ['patent', 'durchgängig'],
      ['reduced', 'reduziert'],
      ['absent', 'kein nachweisbarer Abstrom'],
      ['unassessable', 'nicht beurteilbar']
    ]
  };

  // Plausibility bounds (mm / %). Values outside block the transfer; nothing is discarded.
  const limits = {
    length: 1000, // longest plausible lesion, e.g. a dissection from the arch to the groin
    diameter: 200, // above the largest reported aortic aneurysms
    percent: 100,
    shortMaxLength: 100, // "kurzstreckig" over more than 10 cm contradicts itself
    longMinLength: 5, // "langstreckig" under 5 mm contradicts itself, even intracranially
    subtotalMinPercent: 90,
    devices: 10, // stents per segment
    bypasses: 10,
    endografts: 5,
    aorticSyndromes: 5,
    branches: 12,
    wall: 50, // intramural haematoma thickness and ulcer depth
    sacChange: 5 // mm against the smallest prior post-EVAR diameter (SVS 2018, ESVS 2024)
  };

  // Diameters (mm) that do not fit a vessel marked normal; by baseId. One value per vessel, no difference by
  // sex (user decision 2026-12-22): where a guideline gives two, the higher one, so a notice holds for both.
  // ESC 2024 (doi 10.1093/eurheartj/ehae179): Figure 5 (upper normal values), 9.2.1.1, 9.2.3.
  // ESVS 2024 (doi 10.1016/j.ejvs.2023.11.002): chapter 9. Vessels without a value in mm there have no limit.
  // aneurysm: diameter from which the guideline speaks of an aneurysm; only where it names one.
  const diameterLimits = {
    'aortic-root': { above: 40, basis: 'oberer Normwert 40 mm (ESC 2024)' },
    'aorta-ascending': { above: 40, basis: 'oberer Normwert 40 mm (ESC 2024)' },
    'aortic-arch': { above: 37, basis: 'oberer Normwert 37 mm (ESC 2024)' },
    'aorta-descending': { above: 29, basis: 'oberer Normwert 29 mm (ESC 2024)' },
    'aorta-abdominal': { from: 25, aneurysm: 30, basis: 'ab 25 mm Kontrolle, ab 30 mm Aneurysma (ESC 2024)' },
    'iliac-common': { from: 18, aneurysm: 18, basis: 'ab 18 mm Aneurysma (ESVS 2024)' },
    'iliac-internal': { from: 8, aneurysm: 8, basis: 'ab 8 mm Aneurysma (ESVS 2024)' }
  };

  // Limb segments whose only inflow is the named one. Calf and forearm arteries are left out: the foot and
  // the hand are fed by more than one of them.
  const fedBy = {
    popliteal: ['tibioperoneal', 'tibial-anterior', 'tibial-posterior', 'fibular', 'dorsalis-pedis', 'plantar-medial', 'plantar-lateral', 'plantar-arch'],
    tibioperoneal: ['tibial-posterior', 'fibular'],
    brachial: ['radial', 'ulnar', 'palmar-arch']
  };
  fedBy['femoral-superficial'] = ['popliteal', ...fedBy.popliteal];
  fedBy['femoral-common'] = ['femoral-superficial', 'profunda', ...fedBy['femoral-superficial']];
  fedBy['iliac-external'] = ['femoral-common', ...fedBy['femoral-common']];
  fedBy['iliac-common'] = ['iliac-external', 'iliac-internal', ...fedBy['iliac-external']];
  fedBy['aorta-abdominal'] = ['iliac-common', ...fedBy['iliac-common']];
  fedBy.axillary = ['brachial', ...fedBy.brachial];
  fedBy.subclavian = ['axillary', ...fedBy.axillary];
  // Crossover bypasses end at the groin or the shoulder; one that ends further down on the other side needs a look.
  const beyondCrossover = ['popliteal', ...fedBy.popliteal, 'brachial', ...fedBy.brachial];

  const clone = x => JSON.parse(JSON.stringify(x));

  function emptyState() {
    return {
      version: 1,
      examType: config.id,
      modality: 'mra',
      layout: 'vessel',
      reportStructure: 'separate',
      regions: [],
      findings: {},
      bypasses: [],
      endografts: [],
      aorticSyndromes: [],
      preview: { befund: '', beurteilung: '', lastBefund: '', lastBeurteilung: '', pending: false },
      lastTransfer: null
    };
  }

  function newLesion() {
    return {
      stenosis: 'unspecified',
      pathologies: [],
      position: '',
      length: '',
      diameter: '',
      percent: '',
      percentMethod: '',
      extent: '',
      multifocal: false,
      collaterals: false,
      reconstitution: false,
      runoff: '',
      note: '',
      plaque: '',
      plaqueSingle: false,
      calcificationLimited: false
    };
  }

  function newDevice() {
    return { kind: 'stent', position: '', patency: '', grade: '', note: '' };
  }

  function newBypass() {
    return { from: '', to: '', material: '', patency: '', grade: '', site: '', note: '' };
  }

  function newEndograft() {
    return {
      type: 'evar', endoleaks: [], sac: '', sacPrior: '', sacTrend: '', patency: '', grade: '', anastomosis: '', anastomosisSide: '', anastomosisDiameter: '',
      perigraft: '', perigraftEnhancement: '', perigraftCourse: '',
      landing: '', dsine: '', falseLumen: '', crawford: '', visceral: '', patchAneurysm: '', patchDiameter: '', branches: [], note: ''
    };
  }

  function newAorticSyndrome() {
    return { type: 'dissection', proximal: '', root: false, distal: '', distalSide: '', entry: '', falseLumen: '', diameter: '', thickness: '', depth: '', branches: [], note: '', legacy: '' };
  }

  function emptyFinding() {
    return { status: 'pending', lesions: [], note: '', runoff: '', diameter: '', variants: [], variantNote: '', devices: [] };
  }

  function finding(s, id) {
    return s.findings[id] || emptyFinding();
  }

  const enumValue = (v, list, fallback = '') => (list.some(x => x[0] === v) ? v : fallback);
  const str = (v, max = 3000) => (typeof v === 'string' ? v.slice(0, max) : '');
  // Stored measurements may be numbers (older drafts) or strings (form input).
  const measure = v => str(typeof v === 'number' ? String(v) : v, 30);

  function number(v, max = limits.diameter) {
    if (v === '' || v == null) return '';
    const n = Number(String(v).replace(',', '.'));
    return Number.isFinite(n) && n > 0 && n <= max ? String(n) : '';
  }

  function sanitizeLesion(l) {
    l = l && typeof l === 'object' ? l : {};
    return {
      stenosis: enumValue(l.stenosis, config.stenoses, 'unspecified'),
      pathologies: config.pathologies
        .filter(p => Array.isArray(l.pathologies) && l.pathologies.includes(p[0]))
        .map(p => p[0]),
      position: enumValue(l.position, config.positions),
      extent: enumValue(l.extent, config.extents),
      runoff: enumValue(l.runoff, config.runoffs),
      length: measure(l.length),
      diameter: measure(l.diameter),
      percent: measure(l.percent),
      percentMethod: enumValue(l.percentMethod, config.percentMethods),
      multifocal: l.multifocal === true,
      collaterals: l.collaterals === true,
      reconstitution: l.reconstitution === true,
      note: str(l.note),
      plaque: enumValue(l.plaque, config.plaques),
      plaqueSingle: l.plaqueSingle === true,
      calcificationLimited: l.calcificationLimited === true
    };
  }

  function sanitizeDevice(d) {
    d = d && typeof d === 'object' ? d : {};
    return {
      kind: enumValue(d.kind, config.devices, 'stent'),
      position: enumValue(d.position, config.positions),
      patency: enumValue(d.patency, config.devicePatency),
      grade: enumValue(d.grade, config.restenosisGrades),
      note: str(d.note)
    };
  }

  function sanitizeBypass(b) {
    b = b && typeof b === 'object' ? b : {};
    const vessel = id => (typeof id === 'string' && A.byId[id] ? id : '');
    return {
      from: vessel(b.from),
      to: vessel(b.to),
      material: enumValue(b.material, config.bypassMaterials),
      patency: enumValue(b.patency, config.bypassPatency),
      grade: enumValue(b.grade, config.restenosisGrades),
      site: enumValue(b.site, config.bypassSites),
      note: str(b.note)
    };
  }

  function sanitizeEndograft(e) {
    e = e && typeof e === 'object' ? e : {};
    return {
      type: enumValue(e.type, config.endografts, 'evar'),
      endoleaks: config.endoleaks.filter(x => Array.isArray(e.endoleaks) && e.endoleaks.includes(x[0])).map(x => x[0]),
      sac: measure(e.sac),
      sacPrior: measure(e.sacPrior),
      sacTrend: enumValue(e.sacTrend, config.sacTrends),
      patency: enumValue(e.patency, config.bypassPatency),
      grade: enumValue(e.grade, config.restenosisGrades),
      anastomosis: enumValue(e.anastomosis, config.anastomoses),
      anastomosisDiameter: measure(e.anastomosisDiameter),
      anastomosisSide: enumValue(e.anastomosisSide, config.anastomosisSides),
      perigraft: enumValue(e.perigraft, config.perigraft),
      perigraftEnhancement: enumValue(e.perigraftEnhancement, config.perigraftEnhancement),
      perigraftCourse: enumValue(e.perigraftCourse, config.perigraftCourse),
      landing: config.fetLandingZones.includes(e.landing) ? e.landing : '',
      dsine: enumValue(e.dsine, config.dsine),
      falseLumen: enumValue(e.falseLumen, config.falseLumens),
      crawford: enumValue(e.crawford, config.crawford),
      visceral: enumValue(e.visceral, config.visceralRepairs),
      patchAneurysm: enumValue(e.patchAneurysm, config.patchAneurysm),
      patchDiameter: measure(e.patchDiameter),
      branches: (Array.isArray(e.branches) ? e.branches : []).slice(0, limits.branches).map(b => (b && typeof b === 'object' ? b : {})).map(b => ({
        vessel: config.reconstructedBranches.includes(b.vessel) ? b.vessel : '',
        patency: enumValue(b.patency, config.bypassPatency)
      })),
      note: str(e.note)
    };
  }

  const zoneIds = config.aorticZones.map(z => z[0]);
  const zoneValue = (v, max) => (typeof v === 'string' && zoneIds.includes(v) && Number(v) <= max ? v : '');

  // Drafts from the first version stored coarse levels. Only unambiguous ones become zones; the
  // rest stays visible as text for review until the zones are entered (clinical invariant 7).
  const legacyLabels = { root: 'Aortenwurzel', ascending: 'Aorta ascendens', arch: 'Aortenbogen', descending: 'Aorta descendens', abdominal: 'Aorta abdominalis', 'iliac-r': 'A. iliaca communis rechts', 'iliac-l': 'A. iliaca communis links', 'iliac-both': 'Aa. iliacae communes beidseits' };

  function migrateLevels(x, out) {
    const legacy = [];
    if (legacyLabels[x.from]) {
      if (['root', 'ascending'].includes(x.from)) Object.assign(out, { proximal: '0', root: x.from === 'root' });
      else legacy.push((x.type === 'pau' ? 'Lokalisation ' : 'von ') + legacyLabels[x.from]);
    }
    if (legacyLabels[x.to] && x.type !== 'pau') {
      const iliac = { 'iliac-r': 'r', 'iliac-l': 'l', 'iliac-both': 'both' }[x.to];
      if (iliac) Object.assign(out, { distal: '10', distalSide: iliac });
      else if (x.to === 'root' || (x.to === 'ascending' && out.proximal === '0')) out.distal = '0';
      else legacy.push('bis ' + legacyLabels[x.to]);
    }
    if (legacyLabels[x.entry]) {
      if (['root', 'ascending'].includes(x.entry)) out.entry = '0';
      else legacy.push('Entry ' + legacyLabels[x.entry]);
    }
    out.legacy = legacy.length ? 'Ältere Angabe: ' + legacy.join(', ') : '';
  }

  function sanitizeAorticSyndrome(x) {
    x = x && typeof x === 'object' ? x : {};
    const branch = b => (b && typeof b === 'object' ? b : {});
    const out = {
      type: enumValue(x.type, config.aorticSyndromes, 'dissection'),
      proximal: zoneValue(x.proximal, 9),
      root: x.root === true,
      distal: zoneValue(x.distal, 11),
      distalSide: enumValue(x.distalSide, config.zoneSides),
      entry: x.entry === 'unclear' ? 'unclear' : zoneValue(x.entry, 11),
      falseLumen: enumValue(x.falseLumen, config.falseLumens),
      diameter: measure(x.diameter),
      thickness: measure(x.thickness),
      depth: measure(x.depth),
      branches: (Array.isArray(x.branches) ? x.branches : []).slice(0, limits.branches).map(branch).map(b => ({
        vessel: config.dissectionBranches.includes(b.vessel) ? b.vessel : '',
        supply: enumValue(b.supply, config.branchSupply)
      })),
      note: str(x.note),
      legacy: str(x.legacy, 300)
    };
    if (!('proximal' in x) && ('from' in x || 'to' in x)) migrateLevels(x, out);
    return out;
  }

  function sanitize(raw) {
    const s = emptyState();
    if (!raw || typeof raw !== 'object') return s;
    // Drafts from before the modality switch are MR angiographies.
    s.modality = enumValue(raw.modality, config.modalities, 'mra');
    s.layout = enumValue(raw.layout, config.layouts, 'vessel');
    s.regions = A.regions
      .filter(r => Array.isArray(raw.regions) && raw.regions.includes(r.id))
      .map(r => r.id);
    for (const v of A.vessels) {
      const f = raw.findings?.[v.id];
      if (!f || typeof f !== 'object') continue;
      s.findings[v.id] = {
        status: enumValue(f.status, config.statuses, 'pending'),
        note: str(f.note),
        diameter: measure(f.diameter),
        runoff: enumValue(f.runoff, config.runoffs),
        lesions: (Array.isArray(f.lesions) ? f.lesions : []).slice(0, 30).map(sanitizeLesion),
        variants: config.variants.filter(x => Array.isArray(f.variants) && f.variants.includes(x[0])).map(x => x[0]),
        variantNote: str(f.variantNote),
        devices: (Array.isArray(f.devices) ? f.devices : []).slice(0, limits.devices).map(sanitizeDevice)
      };
    }
    s.aorticSyndromes = (Array.isArray(raw.aorticSyndromes) ? raw.aorticSyndromes : []).slice(0, limits.aorticSyndromes).map(sanitizeAorticSyndrome);
    s.endografts = (Array.isArray(raw.endografts) ? raw.endografts : []).slice(0, limits.endografts).map(sanitizeEndograft);
    s.bypasses = (Array.isArray(raw.bypasses) ? raw.bypasses : []).slice(0, limits.bypasses).map(sanitizeBypass);
    const p = raw.preview || {};
    for (const key of ['befund', 'beurteilung', 'lastBefund', 'lastBeurteilung']) s.preview[key] = str(p[key], 100000);
    s.preview.pending = p.pending === true;
    if (raw.lastTransfer && typeof raw.lastTransfer === 'object') {
      s.lastTransfer = {
        befund: str(raw.lastTransfer.befund, 100000),
        beurteilung: str(raw.lastTransfer.beurteilung, 100000)
      };
    }
    return s;
  }

  function modalityLabel(state) {
    return config.modalities.find(m => m[0] === (state && state.modality))?.[1] || config.modalities[0][1];
  }

  // A reset or new report starts a new examination of the same modality and layout.
  function resetState(state) {
    const { modality, layout } = sanitize(state);
    return { ...emptyState(), modality, layout };
  }

  function setRegions(state, regions) {
    const s = clone(state);
    s.regions = A.regions.filter(r => regions.includes(r.id)).map(r => r.id);
    return s;
  }

  function setStatus(state, id, status) {
    const s = clone(state);
    if (!A.selectedVessels(s.regions).some(v => v.id === id)) return s;
    const old = finding(s, id);
    s.findings[id] = {
      ...old,
      status,
      runoff: ['normal', 'abnormal'].includes(status) ? old.runoff || '' : '',
      lesions: status === 'abnormal' ? (old.lesions.length ? old.lesions : [newLesion()]) : [],
      note: status === 'unassessable' ? old.note : '',
      variants: status === 'variant' ? old.variants || [] : [],
      variantNote: status === 'variant' ? old.variantNote || '' : '',
      devices: status === 'abnormal' ? old.devices || [] : []
    };
    return s;
  }

  function markNormal(state, region = null) {
    let s = clone(state);
    const scope = Array.isArray(region) ? region : [region];
    const recorded = aorticRecordVessels(sanitize(s));
    for (const v of A.selectedVessels(s.regions)) {
      if (region && !v.regions.some(id => scope.includes(id))) continue;
      // Optional segments must be assessed individually before a bulk normal includes them.
      if (v.optional && finding(s, v.id).status === 'pending') continue;
      // A documented normal variant is not a pathology; "all normal" keeps it.
      if (finding(s, v.id).status === 'variant') continue;
      if (recorded.has(v.id)) continue;
      s = setStatus(s, v.id, 'normal');
    }
    return s;
  }

  function resetVessel(state, id) {
    const s = clone(state);
    delete s.findings[id];
    return s;
  }

  function join(xs) {
    return xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' und ' + xs.at(-1);
  }

  const dec = v => String(v).replace('.', ',');
  const positionAdjectives = { proximal: 'proximalen', middle: 'mittleren', distal: 'distalen' };

  // The position adjective goes into the vessel name ("der proximalen A. femoralis superficialis"),
  // which avoids nesting like "des proximalen Abschnitts des extrakraniellen Abschnitts".
  // Origins and the bifurcation have no proximal/distal part of their own and keep "Abschnitt".
  function target(v, l) {
    const pos = positionAdjectives[l.position];
    if (!pos) return A.genitive(v);
    if (v.sectionPosition) return 'des ' + pos + ' Abschnitts ' + A.genitive(v);
    const [article, ...rest] = A.genitive(v).split(' ');
    return article + ' ' + pos + ' ' + rest.join(' ');
  }

  function locative(v, l) {
    const pos = positionAdjectives[l.position];
    if (pos && v.sectionPosition) return 'im ' + pos + ' Abschnitt ' + A.genitive(v);
    return 'im Bereich ' + target(v, l);
  }

  function cap(s) {
    return s ? s[0].toUpperCase() + s.slice(1) : s;
  }

  const gradeLabels = {
    none: 'Keine Stenose',
    mild: 'Geringgradige Stenose',
    moderate: 'Mittelgradige Stenose',
    severe: 'Hochgradige Stenose',
    subtotal: 'Subtotaler Verschluss',
    occlusion: 'Vollständiger Verschluss'
  };

  const runoffLabel = value => config.runoffs.find(x => x[0] === value)[1];
  const lowerFirst = s => s[0].toLowerCase() + s.slice(1);
  const withoutEndPunctuation = text => text.trim().replace(/[.!?]+$/, '');

  const percentText = l => dec(l.percent) + ' %' + (l.percentMethod ? ' nach ' + config.percentMethods.find(x => x[0] === l.percentMethod)[1] : '');
  const hasStenosis = l => !['unspecified', 'none'].includes(l.stenosis);
  const namedPathologies = l => l.pathologies.filter(p => p !== 'other');

  function stenosisDetails(l) {
    let text = '';
    const details = [];
    if (l.percent && l.stenosis !== 'occlusion') details.push('geschätzte Lumeneinengung ' + percentText(l));
    if (l.calcificationLimited) details.push('Graduierung durch Verkalkung eingeschränkt');
    if (details.length) text += ' (' + details.join(', ') + ')';
    if (!hasStenosis(l)) return text;
    if (l.length) text += ' über eine Länge von ' + dec(l.length) + ' mm';
    if (l.multifocal) text += ' mit multifokalem Befall';
    return text;
  }

  // Length, extent and multifocality of a lesion without a stenosis (which would carry them itself):
  // never "Keine Stenose mit multifokalem Befall" (audit C07).
  function lesionSpread(l) {
    let text = '';
    if (l.length) text += ' über eine Länge von ' + dec(l.length) + ' mm';
    if (l.extent) text += ' (' + (l.extent === 'short' ? 'kurzstreckig' : 'langstreckig') + ')';
    if (l.multifocal) text += ' mit multifokalem Befall';
    return text;
  }

  function pathologyDetails(l, p) {
    let text = '';
    if (l.diameter && ['aneurysm', 'ectasia'].includes(p)) text += ' mit einem maximalen Durchmesser von ' + dec(l.diameter) + ' mm';
    if (!hasStenosis(l)) return text + lesionSpread(l);
    if (l.length) text += ' über eine Länge von ' + dec(l.length) + ' mm';
    return text;
  }

  const plaqueAdjectives = { calcified: 'Verkalkte', mixed: 'Gemischte', noncalcified: 'Nicht verkalkte' };
  // Plural by default; "Einzelne Plaque" in the editor switches to the singular.
  const plaqueText = l => plaqueAdjectives[l.plaque] + (l.plaqueSingle ? ' Plaque' : ' Plaques');

  // Dative after "mit": "mit kurzstreckiger geringgradiger Stenose", "mit vollständigem Verschluss".
  function stenosisDative(l) {
    const closed = ['occlusion', 'subtotal'].includes(l.stenosis);
    const extent = { short: 'kurzstreckig', long: 'langstreckig' }[l.extent];
    const grade = { mild: 'geringgradig', moderate: 'mittelgradig', severe: 'hochgradig', subtotal: 'subtotal', occlusion: 'vollständig' }[l.stenosis];
    const ending = closed ? 'em ' : 'er ';
    return (extent ? extent + ending : '') + grade + ending + (closed ? 'Verschluss' : 'Stenose');
  }

  // Nominative vessel name for the heading form ("Proximale A. femoralis superficialis rechts").
  // Feminine names derive from their genitive; others keep the label with the section named.
  function vesselHeading(v, l) {
    const side = v.sideText ? ' ' + v.sideText : '';
    if (v.genitive.startsWith('der ') && !v.sectionPosition) {
      const name = v.genitive.slice(4).replace(/^([a-zäöü]\S*)en /, '$1e ') + side;
      const pos = { proximal: 'proximale', middle: 'mittlere', distal: 'distale' }[l.position];
      return cap((pos ? pos + ' ' : '') + name);
    }
    const section = { proximal: 'proximaler', middle: 'mittlerer', distal: 'distaler' }[l.position];
    return A.label(v) + (section ? ', ' + section + ' Abschnitt' : '');
  }

  // Each statement exists twice: as a sentence naming the vessel, and as a fragment for the
  // heading form. A lesion that would name its vessel more than once names it once, up front:
  // "A. femoralis communis rechts: Gemischte Plaques mit kurzstreckiger geringgradiger Stenose."
  function lesionStatements(v, l) {
    const out = [];
    const add = (sentence, fragment, mentions = 1) => out.push({ sentence, fragment, mentions });
    const targetText = target(v, l), place = locative(v, l);
    const unspecified = l.stenosis === 'unspecified';
    const plaque = l.plaque && plaqueText(l);
    // A plaque without stenosis carries the spread, unless a named pathology does.
    const plaqueSpread = plaque && l.stenosis === 'none' && !namedPathologies(l).length;
    const spreadAlone = !hasStenosis(l) && !namedPathologies(l).length && !plaqueSpread;
    if (!unspecified && plaque) {
      const fragment = lowerFirst(plaque) + (l.stenosis === 'none' ? ' ohne Stenose' : ' mit ' + stenosisDative(l)) + stenosisDetails(l) + (plaqueSpread ? lesionSpread(l) : '');
      add('', fragment, 2);
    } else if (!unspecified) {
      add(stenosisTerm(l) + ' ' + targetText + stenosisDetails(l) + '.', lowerFirst(stenosisTerm(l)) + stenosisDetails(l));
    }
    for (const p of l.pathologies) {
      if (p === 'other') {
        const note = withoutEndPunctuation(l.note);
        add(note ? 'Sonstige Pathologie ' + place + ': ' + note + '.' : 'Nicht näher spezifizierte sonstige Pathologie ' + place + '.',
          note || 'nicht näher spezifizierte sonstige Pathologie');
        continue;
      }
      const name = config.pathologies.find(x => x[0] === p)[1];
      add(name + ' ' + targetText + pathologyDetails(l, p) + '.', name + pathologyDetails(l, p));
    }
    if (unspecified && plaque) add(plaque + ' ' + place + '.', lowerFirst(plaque));
    // With a grade, the limitation is part of the stenosis statement.
    if (l.calcificationLimited && unspecified) {
      add('Stenosegrad ' + targetText + ' wegen Verkalkung nicht sicher bestimmbar.', 'Stenosegrad wegen Verkalkung nicht sicher bestimmbar');
    }
    if (l.percent && unspecified) add('Geschätzte Lumeneinengung ' + targetText + ' von ' + percentText(l) + '.', 'geschätzte Lumeneinengung ' + percentText(l));
    if (l.diameter && !l.pathologies.some(p => ['aneurysm', 'ectasia'].includes(p))) {
      add('Maximaler Gefäßdurchmesser ' + place + ': ' + dec(l.diameter) + ' mm.', 'maximaler Gefäßdurchmesser ' + dec(l.diameter) + ' mm');
    }
    if (spreadAlone && (l.extent || l.multifocal)) {
      const spread = { short: 'kurzstreckige ', long: 'langstreckige ' }[l.extent] || '';
      const what = l.multifocal
        ? 'Multifokale ' + spread + 'pathologische Veränderungen'
        : l.extent === 'short' ? 'Kurzstreckige pathologische Veränderung' : 'Langstreckige pathologische Veränderung';
      add(what + ' ' + place + '.', lowerFirst(what));
    }
    if (l.length && spreadAlone) add('Läsionslänge ' + place + ': ' + dec(l.length) + ' mm.', 'Läsionslänge ' + dec(l.length) + ' mm');
    if (l.collaterals) add('Kollateralisierung ' + place + '.', 'Kollateralisierung');
    if (l.reconstitution) add('Distale Rekonstitution ' + A.genitive(v) + '.', 'distale Rekonstitution');
    if (l.runoff) add('Distaler Abstrom ' + place + ': ' + runoffLabel(l.runoff) + '.', l.runoff === 'absent' ? 'kein nachweisbarer distaler Abstrom' : 'distaler Abstrom ' + runoffLabel(l.runoff));
    if (l.note.trim() && !l.pathologies.includes('other')) {
      add('Zusatzbefund ' + place + ': ' + withoutEndPunctuation(l.note) + '.', withoutEndPunctuation(l.note));
    }
    return out;
  }

  function lesionText(v, l) {
    const statements = lesionStatements(v, l);
    if (!statements.length) return 'Nicht näher charakterisierte Gefäßveränderung ' + locative(v, l) + '.';
    if (statements.reduce((n, x) => n + x.mentions, 0) < 2) return statements[0].sentence;
    return vesselHeading(v, l) + ': ' + cap(statements.map(x => x.fragment).join('; ')) + '.';
  }

  const positionAdverbs = { proximal: 'proximal', middle: 'im mittleren Abschnitt', distal: 'distal' };

  // Several lesions of one vessel share one heading; the position moves in front of each lesion.
  // Lesions are separated by semicolons, the statements of one lesion by commas:
  // "A. femoralis superficialis rechts: Proximal hochgradige Stenose, Kollateralisierung; distal …"
  function lesionGroupText(v, lesions) {
    // Anatomical order; lesions without a position (the whole vessel) first. The sort is stable.
    const rank = l => ['', 'proximal', 'middle', 'distal'].indexOf(l.position);
    const parts = [...lesions].sort((a, b) => rank(a) - rank(b)).map(l => {
      const statements = lesionStatements(v, l);
      const body = statements.length ? statements.map(x => x.fragment).join(', ') : 'nicht näher charakterisierte Gefäßveränderung';
      return (positionAdverbs[l.position] ? positionAdverbs[l.position] + ' ' : '') + body;
    });
    return vesselHeading(v, {}) + ': ' + cap(parts.join('; ')) + '.';
  }

  function stenosisTerm(l) {
    const term = gradeLabels[l.stenosis];
    if (l.extent === 'short' && ['occlusion', 'subtotal'].includes(l.stenosis)) return 'Kurzstreckiger ' + lowerFirst(term);
    if (l.extent === 'long' && ['occlusion', 'subtotal'].includes(l.stenosis)) return 'Langstreckiger ' + lowerFirst(term);
    if (l.extent && ['mild', 'moderate', 'severe'].includes(l.stenosis)) {
      return (l.extent === 'short' ? 'Kurzstreckige ' : 'Langstreckige ') + lowerFirst(term);
    }
    return term;
  }

  // Short impression form: grade and named pathologies with location and the decisive measure.
  // Length, collaterals, reconstitution, runoff and notes stay in the findings text.
  // Lesions without a positive grade or named pathology keep their full description, so that
  // a free-text or "no stenosis" lesion never loses its only content.
  function impressionText(v, l) {
    const named = namedPathologies(l);
    const graded = hasStenosis(l);
    if (!graded && !named.length) {
      // A non-stenotic plaque stays one short sentence.
      if (l.stenosis === 'none' && l.plaque && !l.note.trim() && !l.calcificationLimited) {
        return plaqueText(l) + ' ' + target(v, l) + ' ohne Stenose.';
      }
      return lesionText(v, { ...l, length: '' });
    }
    const terms = [];
    if (graded) terms.push(stenosisTerm(l));
    for (const p of named) terms.push(config.pathologies.find(x => x[0] === p)[1]);
    const details = [];
    if (l.percent && graded && l.stenosis !== 'occlusion') details.push('geschätzte Lumeneinengung ' + percentText(l));
    if (l.calcificationLimited && graded) details.push('Graduierung durch Verkalkung eingeschränkt');
    if (l.diameter && named.some(p => ['aneurysm', 'ectasia'].includes(p))) details.push('maximaler Durchmesser ' + dec(l.diameter) + ' mm');
    const sentences = [join(terms) + ' ' + target(v, l) + (details.length ? ' (' + details.join(', ') + ')' : '') + '.'];
    if (l.pathologies.includes('other')) sentences.push(lesionStatements(v, { ...l, pathologies: ['other'], stenosis: 'unspecified' })[0].sentence);
    return sentences.join(' ');
  }

  function variantText(v, f, genitive) {
    const labels = f.variants.filter(x => x !== 'other').map(x => config.variants.find(y => y[0] === x)[1]);
    const head = labels.length ? join(labels) + ' ' + genitive : 'Normvariante im Bereich ' + genitive;
    const details = labels.length ? ['Normvariante'] : [];
    if (f.diameter) details.push('maximaler Durchmesser ' + dec(f.diameter) + ' mm');
    const note = withoutEndPunctuation(f.variantNote);
    return head + (details.length ? ' (' + details.join(', ') + ')' : '') + (note ? ': ' + note : '') + '.';
  }

  // Identical variants on both sides are reported once with "beidseits".
  function variantTexts(vessels, s) {
    const texts = [], used = new Set();
    const key = v => { const f = finding(s, v.id); return JSON.stringify([f.variants, f.variantNote.trim(), f.diameter]); };
    for (const v of vessels) {
      if (used.has(v.id)) continue;
      used.add(v.id);
      const pair = vessels.find(n => n.baseId === v.baseId && n.side !== v.side && v.side !== 'mid' && !used.has(n.id) && key(n) === key(v));
      if (pair) used.add(pair.id);
      texts.push(variantText(v, finding(s, v.id), pair ? v.genitive + ' beidseits' : A.genitive(v)));
    }
    return texts;
  }

  const restenosisAdjectives = { mild: 'Geringgradige', moderate: 'Mittelgradige', severe: 'Hochgradige' };

  // Impression form without the free-text note; the findings text appends it.
  function deviceSentence(v, d) {
    const place = locative(v, d);
    const noun = d.kind === 'stentgraft' ? 'Stentgraft' : 'Stent';
    if (d.patency === 'patent') return 'Regelrecht durchgängiger ' + noun + ' ' + place;
    if (d.patency === 'occluded') return 'Verschlossener ' + noun + ' ' + place;
    if (d.patency === 'unassessable') return noun + ' ' + place + ', Lumen nicht beurteilbar';
    if (d.patency === 'restenosis') {
      const term = d.kind === 'stentgraft' ? 'Restenose im Stentgraft' : 'In-Stent-Restenose';
      return (restenosisAdjectives[d.grade] ? restenosisAdjectives[d.grade] + ' ' : '') + term + ' ' + place;
    }
    return noun + ' ' + place;
  }

  function deviceText(v, d) {
    const note = withoutEndPunctuation(d.note);
    return deviceSentence(v, d) + (note ? ': ' + note : '') + '.';
  }

  function deviceSeverity(d) {
    if (d.patency === 'occluded') return 95;
    if (d.patency === 'restenosis') return { severe: 80, moderate: 60, mild: 40 }[d.grade] || 50;
    if (d.patency === 'unassessable') return 15;
    return 7; // a patent stent is reported after pathological findings
  }

  const bypassNouns = { vein: 'Venenbypass', prosthetic: 'Kunststoffbypass' };
  const bypassSiteTexts = { proximal: 'an der proximalen Anastomose', graft: 'im Bypassverlauf', distal: 'an der distalen Anastomose' };

  // Endpoints by name (nominative), which avoids case agreement for any segment pair.
  function bypassSentence(b) {
    const head = (bypassNouns[b.material] || 'Bypass') + ' ' + A.label(A.byId[b.from]) + ' – ' + A.label(A.byId[b.to]);
    if (b.patency === 'patent') return head + ': regelrecht durchgängig';
    if (b.patency === 'occluded') return head + ': verschlossen';
    if (b.patency === 'unassessable') return head + ': nicht beurteilbar';
    if (b.patency === 'stenosis') {
      const grade = restenosisAdjectives[b.grade] ? lowerFirst(restenosisAdjectives[b.grade]) + ' ' : '';
      return head + ': ' + grade + 'Stenose' + (bypassSiteTexts[b.site] ? ' ' + bypassSiteTexts[b.site] : '');
    }
    return head;
  }

  function bypassText(b) {
    const note = withoutEndPunctuation(b.note);
    return bypassSentence(b) + (note ? '; ' + note : '') + '.';
  }

  function bypassSeverity(b) {
    if (b.patency === 'occluded') return 95;
    if (b.patency === 'stenosis') return { severe: 80, moderate: 60, mild: 40 }[b.grade] || 50;
    if (b.patency === 'unassessable') return 15;
    return 7;
  }

  // Like deselected segments, a bypass leaves the text while an endpoint's region is deselected.
  function bypassVisible(b, selected) {
    return !!b.from && !!b.to && selected.some(v => v.id === b.from) && selected.some(v => v.id === b.to);
  }

  // Aortic segments a prosthesis covers; the first one carries a linked aneurysm.
  const endograftCoverage = { fet: ['aortic-arch-mid', 'aorta-descending-mid'] };
  function endograftVessels(e) {
    if (e.type === 'taaa') {
      const extent = config.crawford.find(x => x[0] === e.crawford)[2];
      return extent.length ? extent : ['aorta-abdominal-mid'];
    }
    return endograftInfo(e.type).vessels;
  }
  // Regions of the covered segments, proximal first.
  function endograftRegions(e) {
    const ids = new Set(endograftVessels(e).map(id => A.byId[id].regions[0]));
    return A.regions.filter(r => ids.has(r.id)).map(r => r.id);
  }
  const endograftInfo = type => {
    const [, , region, vessel, kind, name, short] = config.endografts.find(x => x[0] === type);
    return {
      region, vessel, vessels: endograftCoverage[type] || [vessel], name, short,
      open: kind === 'open', hybrid: kind === 'hybrid',
      endo: kind !== 'open', // reports endoleaks and the aneurysm sac
      surgical: kind !== 'endo' // reports patency, anastomoses and perigraft findings
    };
  };
  const endoleakTypes = { '1a': 'Typ Ia', '1b': 'Typ Ib', 2: 'Typ II', 3: 'Typ III', 4: 'Typ IV' };
  const exclusiveEndoleaks = ['none', 'unassessable'];

  const anastomosisTexts = {
    none: 'kein Anastomosenaneurysma',
    proximal: 'Anastomosenaneurysma an der proximalen Anastomose',
    distal: 'Anastomosenaneurysma an der distalen Anastomose',
    both: 'Anastomosenaneurysmen an der proximalen und distalen Anastomose'
  };
  const perigraftTexts = {
    none: 'keine periprothetische Flüssigkeit oder Luft',
    fluid: 'periprothetische Flüssigkeit',
    gas: 'periprothetische Luft',
    'fluid-gas': 'periprothetische Flüssigkeit und Luft'
  };

  const perigraftEnhancementTexts = { none: 'ohne Kontrastmittelanreicherung', rim: 'mit randständiger Kontrastmittelanreicherung' };
  const perigraftCourseTexts = {
    new: 'im Vergleich zur Voruntersuchung neu aufgetreten',
    increasing: 'im Vergleich zur Voruntersuchung zunehmend',
    stable: 'im Vergleich zur Voruntersuchung unverändert',
    decreasing: 'im Vergleich zur Voruntersuchung abnehmend'
  };
  const sideWords = { r: 'rechts', l: 'links', both: 'beidseits' };

  // A Y graft names the side of its distal anastomoses.
  function anastomosisText(e) {
    const side = e.type === 'bifurcated' && ['distal', 'both'].includes(e.anastomosis) ? e.anastomosisSide : '';
    if (!side) return anastomosisTexts[e.anastomosis];
    const distal = side === 'both' ? 'den distalen Anastomosen beidseits' : 'der distalen Anastomose ' + sideWords[side];
    if (e.anastomosis === 'distal') return (side === 'both' ? 'Anastomosenaneurysmen an ' : 'Anastomosenaneurysma an ') + distal;
    return 'Anastomosenaneurysmen an der proximalen Anastomose und an ' + distal;
  }

  // Open repair: "Z. n. Ersatz der Aorta ascendens: Prothese regelrecht durchgängig, kein Anastomosenaneurysma".
  function openRepairParts(e) {
    const parts = [];
    if (e.patency === 'patent') parts.push('Prothese regelrecht durchgängig');
    else if (e.patency === 'occluded') parts.push('Prothese verschlossen');
    else if (e.patency === 'unassessable') parts.push('Prothesenlumen nicht beurteilbar');
    else if (e.patency === 'stenosis') {
      parts.push((restenosisAdjectives[e.grade] ? lowerFirst(restenosisAdjectives[e.grade]) + ' ' : '') + 'Stenose der Prothese');
    }
    if (e.anastomosis) {
      const aneurysm = e.anastomosis !== 'none' && e.anastomosisDiameter;
      parts.push(anastomosisText(e) + (aneurysm ? ' (maximaler Durchmesser ' + dec(e.anastomosisDiameter) + ' mm)' : ''));
    }
    if (e.perigraft) {
      const finding = ['fluid', 'gas', 'fluid-gas'].includes(e.perigraft);
      parts.push(perigraftTexts[e.perigraft] +
        (finding && e.perigraftEnhancement ? ' ' + perigraftEnhancementTexts[e.perigraftEnhancement] : '') +
        (finding && e.perigraftCourse ? ', ' + perigraftCourseTexts[e.perigraftCourse] : ''));
    }
    return parts;
  }

  function openRepairSentence(e) {
    const parts = openRepairParts(e);
    let text = 'Z. n. ' + endograftInfo(e.type).name;
    if (e.type === 'taaa') {
      if (e.crawford) text += e.crawford === 'V' ? ' (Typ V nach Safi)' : ' (Crawford ' + e.crawford + ')';
      if (e.visceral === 'patch') text += ' mit Viszeralpatch';
      if (e.visceral === 'branched') text += ' mit Seitenarmprothese';
      if (e.visceral === 'patch' && e.patchAneurysm) {
        parts.push(e.patchAneurysm === 'none' ? 'kein Aneurysma des Viszeralpatches'
          : 'Aneurysma des Viszeralpatches' + (e.patchDiameter ? ' (maximaler Durchmesser ' + dec(e.patchDiameter) + ' mm)' : ''));
      }
    }
    return parts.length ? text + ': ' + parts.join(', ') : text;
  }

  const branchPatencyTexts = { patent: 'regelrecht durchgängig', stenosis: 'mit Stenose', occluded: 'verschlossen', unassessable: 'nicht beurteilbar' };

  // Reconstructed branches by name (nominative); a deselected branch is left out. The impression
  // keeps only stenosed and occluded ones.
  function reconstructedBranches(e, selected, impression = false) {
    if (e.type !== 'taaa') return '';
    const list = e.branches.filter(b => b.vessel && b.patency && selected.some(v => v.id === b.vessel) &&
      (!impression || ['stenosis', 'occluded'].includes(b.patency)));
    return list.length ? ' Rekonstruierte Gefäßabgänge: ' + list.map(b => A.label(A.byId[b.vessel]) + ' ' + branchPatencyTexts[b.patency]).join('; ') + '.' : '';
  }

  function endoleakKinds(e) {
    const kinds = e.endoleaks.filter(x => endoleakTypes[x]).map(x => endoleakTypes[x]);
    if (e.endoleaks.includes('unclear')) kinds.push('unklaren Typs');
    return kinds;
  }

  const fetLumenTexts = { patent: 'perfundiert', partial: 'teilthrombosiert', thrombosed: 'vollständig thrombosiert' };

  // Frozen elephant trunk: open arch part, stent graft part, dSINE and the false lumen at the
  // stent graft, in one list after the landing zone.
  function hybridSentence(e, link) {
    let text = 'Z. n. ' + endograftInfo(e.type).name + (link ? ' bei Aneurysma ' + target(link.vessel, link.lesion) : '');
    if (e.landing) text += ' mit distaler Landezone in Zone ' + e.landing;
    const parts = openRepairParts(e);
    if (e.endoleaks.includes('none')) parts.push('kein nachweisbares Endoleak');
    else if (e.endoleaks.includes('unassessable')) parts.push('Endoleak nicht beurteilbar');
    else if (e.endoleaks.length) parts.push('Endoleak ' + join(endoleakKinds(e)));
    if (e.dsine === 'none') parts.push('kein distales stentgraftinduziertes neues Entry (dSINE)');
    if (e.dsine === 'present') parts.push('distales stentgraftinduziertes neues Entry (dSINE) am distalen Stentende');
    if (e.falseLumen) parts.push('falsches Lumen auf Höhe des Stentgrafts ' + fetLumenTexts[e.falseLumen]);
    if (parts.length) text += ': ' + parts.join(', ');
    const details = sacDetails(e, link);
    return text + (details.length ? ' (' + details.join(', ') + ')' : '');
  }

  // An aneurysm lesion on an endograft's aortic segment is the treated aneurysm when it carries
  // nothing but the aneurysm, its position and diameter, and it is the only such lesion there.
  // The endograft sentence then names it ("Z. n. EVAR bei Aneurysma der Aorta abdominalis …")
  // and the lesion is not reported twice. Anything more keeps both sentences.
  function isTreatedAneurysm(l) {
    return l.pathologies.length === 1 && l.pathologies[0] === 'aneurysm' && ['unspecified', 'none'].includes(l.stenosis) &&
      lesionDetailKeys.every(k => k === 'diameter' || !l[k]);
  }

  function endograftLinks(s) {
    const links = new Map(), used = new Set();
    s.endografts.forEach((e, i) => {
      const info = endograftInfo(e.type), f = finding(s, info.vessel);
      if (info.open || !endograftVisible(e, s.regions) || used.has(info.vessel) || f.status !== 'abnormal') return;
      const candidates = f.lesions.filter(isTreatedAneurysm);
      if (candidates.length !== 1) return;
      used.add(info.vessel);
      links.set(i, { vessel: A.byId[info.vessel], lesion: candidates[0] });
    });
    return links;
  }

  // Current minus smallest prior sac diameter (mm), or null; the current value may come from the
  // linked aneurysm lesion.
  function sacChange(s, index) {
    const e = s.endografts[index], link = endograftLinks(s).get(index);
    if (!e || endograftInfo(e.type).open) return null;
    const sac = number(e.sac) || (link && number(link.lesion.diameter)), prior = number(e.sacPrior);
    return sac && prior ? Math.round((Number(sac) - Number(prior)) * 10) / 10 : null;
  }

  const sacTrendTexts = { regression: 'größenregredient', stable: 'größenkonstant', growth: 'größenprogredient' };

  function sacDetails(e, link) {
    const sac = e.sac || (link && link.lesion.diameter), details = [];
    if (sac) details.push('maximaler Durchmesser des Aneurysmasacks ' + dec(sac) + ' mm');
    if (e.sacPrior) details.push('kleinster Vorwert nach Implantation ' + dec(e.sacPrior) + ' mm');
    if (e.sacTrend) details.push((details.length ? '' : 'Aneurysmasack ') + sacTrendTexts[e.sacTrend]);
    return details;
  }

  function endograftSentence(e, link = null) {
    if (endograftInfo(e.type).open) return openRepairSentence(e);
    if (endograftInfo(e.type).hybrid) return hybridSentence(e, link);
    let text = 'Z. n. ' + endograftInfo(e.type).name + (link ? ' bei Aneurysma ' + target(link.vessel, link.lesion) : '');
    if (e.endoleaks.includes('none')) text += ' ohne nachweisbares Endoleak';
    else if (e.endoleaks.includes('unassessable')) text += ', Endoleak nicht beurteilbar';
    else if (e.endoleaks.length) {
      text += ' mit Endoleak ' + join(endoleakKinds(e));
    }
    const details = sacDetails(e, link);
    if (details.length) text += ' (' + details.join(', ') + ')';
    return text;
  }

  function endograftText(e, link = null, selected = []) {
    const note = withoutEndPunctuation(e.note);
    return endograftSentence(e, link) + (note ? '; ' + note : '') + '.' + reconstructedBranches(e, selected);
  }

  // Type I and III need treatment, so they sort with occlusions; the order implies no acuity.
  function endograftSeverity(e, selected = []) {
    const info = endograftInfo(e.type), ranks = [7];
    if (e.type === 'taaa') {
      if (e.visceral === 'patch' && e.patchAneurysm === 'present') ranks.push(85);
      for (const b of e.branches.filter(x => selected.some(v => v.id === x.vessel))) ranks.push({ occluded: 95, stenosis: 50 }[b.patency] || 7);
    }
    if (info.surgical) {
      ranks.push(e.patency === 'occluded' ? 95 : e.patency === 'stenosis' ? { severe: 80, moderate: 60, mild: 40 }[e.grade] || 50 : e.patency === 'unassessable' ? 15 : 7);
      if (['proximal', 'distal', 'both'].includes(e.anastomosis)) ranks.push(85);
      // Gas, rim enhancement or growth sort before plain fluid; the order implies no diagnosis.
      if (['fluid', 'gas', 'fluid-gas'].includes(e.perigraft)) {
        ranks.push(e.perigraft !== 'fluid' || e.perigraftEnhancement === 'rim' || ['new', 'increasing'].includes(e.perigraftCourse) ? 70 : 50);
      }
    }
    if (info.endo) {
      // A growing sac sorts like an aneurysm; the label "endotension" is never derived.
      if (e.sacTrend === 'growth') ranks.push(85);
      const leaks = { '1a': 92, '1b': 92, 3: 92, unclear: 60, 2: 50, 4: 30, unassessable: 15, none: 7 };
      ranks.push(...e.endoleaks.map(x => leaks[x]));
    }
    if (info.hybrid && e.dsine === 'present') ranks.push(85);
    return Math.max(...ranks);
  }

  // Shown while any region of its covered segments is selected, in the first selected one.
  function endograftVisible(e, regions) {
    return endograftRegions(e).some(r => regions.includes(r));
  }

  // Wording per anatomical segment: [genitive, "von …", "bis in …", "in …"]; iliac ones take a side.
  const segments = {
    ascending: { region: 'thorax', vessels: () => ['aorta-ascending-mid'], words: ['der Aorta ascendens', 'von der Aorta ascendens', 'bis in die Aorta ascendens', 'in der Aorta ascendens'] },
    arch: { region: 'thorax', vessels: () => ['aortic-arch-mid'], words: ['des Aortenbogens', 'vom Aortenbogen', 'bis in den Aortenbogen', 'im Aortenbogen'] },
    descending: { region: 'thorax', vessels: () => ['aorta-descending-mid'], words: ['der Aorta descendens', 'von der Aorta descendens', 'bis in die Aorta descendens', 'in der Aorta descendens'] },
    abdominal: { region: 'abdomen', vessels: () => ['aorta-abdominal-mid'], words: ['der Aorta abdominalis', 'von der Aorta abdominalis', 'bis in die Aorta abdominalis', 'in der Aorta abdominalis'] },
    iliacCommon: { region: 'pelvis', vessels: sides => sides.map(x => 'iliac-common-' + x), iliac: ['A. iliaca communis', 'Aa. iliacae communes'] },
    iliacExternal: { region: 'pelvis', vessels: sides => sides.flatMap(x => ['iliac-common-' + x, 'iliac-external-' + x]), iliac: ['A. iliaca externa', 'Aa. iliacae externae'] }
  };
  const segmentOf = zone => segments[config.aorticZones[Number(zone)][2]];
  const sidesOf = side => (side === 'both' ? ['r', 'l'] : side ? [side] : []);

  // [genitive, from, to, at] for a zone; iliac zones name the documented side.
  function zoneWords(zone, side) {
    const seg = segmentOf(zone);
    if (seg.words) return seg.words;
    const name = side === 'both' ? seg.iliac[1] + ' beidseits' : seg.iliac[0] + (side === 'r' ? ' rechts' : side === 'l' ? ' links' : '');
    return ['der ' + name, 'von der ' + name, 'bis in die ' + name, (side === 'both' ? 'in den ' : 'in der ') + name];
  }

  const syndromeLabel = type => config.aorticSyndromes.find(x => x[0] === type)[1];

  // The documented zone range; a PAU has one location. Empty while incomplete or reversed.
  function syndromeZones(x) {
    if (!x.proximal) return [];
    const end = x.type === 'pau' ? x.proximal : x.distal;
    if (!end || Number(end) < Number(x.proximal)) return [];
    return zoneIds.slice(Number(x.proximal), Number(end) + 1);
  }

  function syndromeVessels(x) {
    const zones = syndromeZones(x), sides = sidesOf(x.distalSide);
    const ids = zones.flatMap(z => segmentOf(z).vessels(sides));
    if (x.root && x.proximal === '0' && x.type !== 'pau') ids.unshift('aortic-root-mid');
    return [...new Set(ids)];
  }

  function syndromeRegions(x) {
    return [...new Set(syndromeZones(x).map(z => segmentOf(z).region))];
  }

  // Shown while any region of its extent is selected; a partly deselected extent blocks the transfer.
  function syndromeVisible(x, regions) {
    return syndromeRegions(x).some(r => regions.includes(r));
  }

  // A dissection of a single segment, documented as its lesion instead of an aortic syndrome.
  const dissectedLesion = (s, id) => finding(s, id).status === 'abnormal' && finding(s, id).lesions.some(l => l.pathologies.includes('dissection'));
  // Segments covered by a dissection or intramural haematoma; both follow the Stanford types.
  const wallSyndromes = s => s.aorticSyndromes.filter(x => x.type !== 'pau' && syndromeVisible(x, s.regions));
  const inWallSyndrome = (s, id) => wallSyndromes(s).some(x => syndromeVessels(x).includes(id));

  // A segment counts as uninvolved only when it was explicitly assessed (invariant 1) and neither its
  // own finding nor another aortic syndrome documents a dissection there. The stated extent alone does
  // not settle this: a dissected ascending aorta outside it still rules out type B.
  const uninvolvedSegment = (s, id) => s.regions.includes('thorax') && ['normal', 'variant', 'abnormal'].includes(finding(s, id).status) &&
    !dissectedLesion(s, id) && !inWallSyndrome(s, id);
  // The optional aortic root is part of zone 0; it need not be assessed, but must not be dissected.
  const ascendingUninvolved = s => uninvolvedSegment(s, 'aorta-ascending-mid') && !dissectedLesion(s, 'aortic-root-mid');

  // Stanford: A with zone 0 involvement, B with an explicitly assessed, uninvolved ascending aorta.
  function stanford(x, s) {
    if (x.type === 'pau' || !syndromeZones(x).length) return '';
    if (x.proximal === '0') return 'A';
    return ascendingUninvolved(s) ? 'B' : '';
  }

  // SVS/STS (2020): the entry decides A (zone 0) or B (zone 1 or beyond) with proximal and distal
  // zones as B(p,d); an unidentifiable entry with zone 0 involvement beyond zone 0 is "I". A and I start
  // in zone 0 and carry only the distal zone: A9, I9.
  // Without zone 0 involvement the entry lies in zone 1 or beyond by definition.
  function svsSts(x, s) {
    const zones = syndromeZones(x);
    if (x.type !== 'dissection' || !zones.length) return '';
    const b = 'B' + x.proximal + ',' + x.distal;
    if (x.proximal !== '0') return ascendingUninvolved(s) ? b : '';
    if (x.entry === '0') return 'A' + x.distal;
    if (x.entry === 'unclear') return (x.distal === '0' ? 'A' : 'I') + x.distal;
    return x.entry ? b : '';
  }

  // TEM (type, entry): A with zone 0 involvement, non-A non-B with arch involvement (zone 1–2),
  // otherwise B; non-A non-B needs an explicitly assessed, uninvolved ascending aorta, B also such an
  // arch. Malperfusion is clinical and never derived.
  function tem(x, s) {
    if (x.type !== 'dissection' || !syndromeZones(x).length) return '';
    let type = '';
    if (x.proximal === '0') type = 'A';
    else if (ascendingUninvolved(s) && Number(x.proximal) <= 2) type = 'non-A non-B';
    else if (ascendingUninvolved(s) && uninvolvedSegment(s, 'aortic-arch-mid')) type = 'B';
    if (!type) return '';
    const entry = x.entry === 'unclear' ? 'E0' : x.entry === '' ? '' : x.entry === '0' ? 'E1' : Number(x.entry) <= 2 ? 'E2' : 'E3';
    return type + (entry ? ', ' + entry : '');
  }

  function extentText(x) {
    const zones = syndromeZones(x);
    if (!zones.length) return '';
    const end = x.type === 'pau' ? x.proximal : x.distal;
    const first = zoneWords(x.proximal, ''), last = zoneWords(end, x.distalSide);
    const from = x.root && x.proximal === '0' && x.type !== 'pau' ? 'von der Aortenwurzel' : first[1];
    if (first[0] === last[0] && !(x.root && x.proximal === '0' && x.type !== 'pau')) return first[0];
    if (zones.length === 1 && x.root) return 'der Aortenwurzel und der Aorta ascendens';
    return from + ' ' + last[2];
  }

  function zoneText(x) {
    const end = x.type === 'pau' ? x.proximal : x.distal;
    return 'Zone ' + x.proximal + (end !== x.proximal ? ' bis ' + end : '');
  }

  const falseLumenTexts = { patent: 'Perfundiertes falsches Lumen', partial: 'Teilthrombosiertes falsches Lumen', thrombosed: 'Vollständig thrombosiertes falsches Lumen' };
  const supplyTexts = { true: 'aus dem wahren Lumen', false: 'aus dem falschen Lumen', both: 'aus beiden Lumina', dissected: 'mit Dissektion des Abgangs' };

  // Impression form: type, classification, extent and the decisive measures.
  // Classifications are listed side by side because they disagree for arch and retrograde cases.
  function syndromeSentence(x, s) {
    const type = stanford(x, s);
    const text = syndromeLabel(x.type) + (type ? ' Stanford Typ ' + type : '') + ' ' + extentText(x);
    const details = [zoneText(x)];
    if (svsSts(x, s)) details.push('SVS/STS ' + svsSts(x, s));
    if (tem(x, s)) details.push('TEM ' + tem(x, s));
    if (x.type === 'imh' && x.thickness) details.push('maximale Wanddicke ' + dec(x.thickness) + ' mm');
    if (x.type === 'pau' && x.depth) details.push('Tiefe ' + dec(x.depth) + ' mm');
    if (x.diameter) details.push('maximaler Aortendurchmesser ' + dec(x.diameter) + ' mm');
    return text + ' (' + details.join('; ') + ')';
  }

  // Branches are named in the nominative, like bypass endpoints; a deselected branch is left out.
  function syndromeBranches(x, selected) {
    if (x.type !== 'dissection') return [];
    return x.branches.filter(b => b.vessel && b.supply && selected.some(v => v.id === b.vessel));
  }

  function syndromeText(x, s, selected) {
    const sentences = [syndromeSentence(x, s) + '.'];
    if (x.type === 'dissection') {
      if (x.entry === 'unclear') sentences.push('Entry nicht sicher abgrenzbar.');
      else if (x.entry) sentences.push('Entry ' + zoneWords(x.entry, '')[3] + ' (Zone ' + x.entry + ').');
      if (x.falseLumen) sentences.push(falseLumenTexts[x.falseLumen] + '.');
      const branches = syndromeBranches(x, selected);
      if (branches.length) sentences.push('Gefäßabgänge: ' + branches.map(b => A.label(A.byId[b.vessel]) + ' ' + supplyTexts[b.supply]).join('; ') + '.');
    }
    const note = withoutEndPunctuation(x.note);
    if (note) sentences.push(note + '.');
    return sentences.join(' ');
  }

  // Sorted with dissections of single segments; the order implies no acuity.
  function syndromeSeverity(x) {
    return x.type === 'pau' ? 93 : 100;
  }

  // Segments documented by a shown acute aortic syndrome (its extent and the branches a dissection
  // extends into) or as the aortic segments of a prosthesis. They need no lesion of their own and are
  // left out of a bulk "normal".
  function aorticRecordVessels(s) {
    const ids = new Set(s.endografts.filter(e => endograftVisible(e, s.regions)).flatMap(endograftVessels));
    for (const x of s.aorticSyndromes.filter(y => syndromeVisible(y, s.regions))) {
      syndromeVessels(x).forEach(id => ids.add(id));
      if (x.type === 'dissection') x.branches.filter(b => b.supply === 'dissected' && b.vessel).forEach(b => ids.add(b.vessel));
    }
    return ids;
  }

  // An untouched lesion next to a documented stent is the placeholder from setStatus, not a finding.
  function isEmptyLesion(l) {
    return l.stenosis === 'unspecified' && !l.pathologies.length && !lesionDetailKeys.some(k => l[k]);
  }

  function reportedLesions(f, recorded = false) {
    const lesions = f.devices.length || recorded ? f.lesions.filter(l => !isEmptyLesion(l)) : f.lesions;
    return lesions.length || f.devices.length || recorded ? lesions : [newLesion()];
  }

  // Fixed sort order for the impression; it does not imply undocumented acuity.
  function severity(l) {
    if (l.pathologies.includes('dissection')) return 100;
    if (l.stenosis === 'occlusion') return 95;
    if (l.stenosis === 'subtotal') return 90;
    if (l.pathologies.includes('thrombosis')) return 88;
    if (l.pathologies.includes('aneurysm')) return 85;
    return { severe: 80, moderate: 60, mild: 40, none: 10, unspecified: 20 }[l.stenosis];
  }

  function runoffObservations(f) {
    return [...new Set([f.runoff, ...f.lesions.map(l => l.runoff)].filter(Boolean))];
  }

  function runoffObservation(f) {
    const values = runoffObservations(f);
    return values.length === 1 ? values[0] : '';
  }

  // A normal vessel cannot have reduced or absent distal runoff (clinical invariant 4).
  function contradictsNormal(f) {
    return f.status === 'normal' && ['reduced', 'absent'].includes(f.runoff);
  }

  const lesionDetailKeys = ['length', 'diameter', 'percent', 'extent', 'multifocal', 'collaterals', 'reconstitution', 'runoff', 'note', 'plaque', 'calcificationLimited'];

  function lesionIssues(v, l, modality) {
    const issues = [];
    const name = A.label(v);
    // Kept visible for review instead of being dropped when the modality changes (clinical invariant 7).
    if (modality !== 'cta' && (l.plaque || l.calcificationLimited)) {
      issues.push(name + ': Verkalkungsangaben sind nur bei der CT-Angiographie vorgesehen; bitte entfernen oder die Modalität prüfen.');
    }
    if (l.stenosis === 'unspecified' && !l.pathologies?.length && !lesionDetailKeys.some(k => l[k])) {
      issues.push(name + ': Läsion noch nicht spezifiziert.');
    }
    if (l.pathologies?.includes('other') && !l.note?.trim()) {
      issues.push(name + ': Bitte die sonstige Pathologie im Freitext beschreiben.');
    }
    for (const [key, title, unit] of [['length', 'Länge', ' mm'], ['diameter', 'Durchmesser', ' mm'], ['percent', 'Stenose in %', '']]) {
      if (l[key] !== '' && l[key] != null && !number(l[key], limits[key])) {
        issues.push(name + ': ' + title + ' muss größer als 0 und höchstens ' + limits[key] + unit + ' sein.');
      }
    }
    if (l.percent && number(l.percent, limits.percent)) {
      const n = Number(number(l.percent, limits.percent));
      // The grades follow NASCET. ECST gives higher values for the same stenosis (NASCET 50 % is about
      // ECST 70 %, 70 % about 80 %), so there only a value clearly above the grade is a conflict.
      const ecst = l.percentMethod === 'ecst';
      const conflict = {
        none: true,
        mild: n >= (ecst ? 75 : 50),
        moderate: n < 50 || n >= (ecst ? 90 : 70),
        severe: n < 70 || n >= 100,
        subtotal: n < limits.subtotalMinPercent || n >= 100,
        occlusion: n !== 100
      }[l.stenosis];
      if (conflict) issues.push(name + ': Prozentangabe und Stenosegrad widersprechen sich.');
    }
    const length = number(l.length, limits.length);
    if (length && l.extent === 'short' && Number(length) > limits.shortMaxLength) {
      issues.push(name + ': „kurzstreckig“ und eine Länge über ' + limits.shortMaxLength + ' mm widersprechen sich.');
    }
    if (length && l.extent === 'long' && Number(length) < limits.longMinLength) {
      issues.push(name + ': „langstreckig“ und eine Länge unter ' + limits.longMinLength + ' mm widersprechen sich.');
    }
    if (l.pathologies?.includes('aneurysm') && l.pathologies?.includes('ectasia')) {
      issues.push(name + ': Aneurysma und Ektasie für dieselbe Läsion bitte differenzieren.');
    }
    return issues;
  }

  // Hints for the reader only: they neither block the transfer nor enter the report text.
  function notices(raw) {
    raw = sanitize(raw);
    const selected = A.selectedVessels(raw.regions), treated = aorticRecordVessels(raw);
    const found = selected.flatMap(v => {
      const f = finding(raw, v.id);
      return [...diameterNotices(v, f, treated.has(v.id)), ...flowNotices(v, f, raw, selected), ...variantNotices(v, f), ...methodNotices(v, f)];
    });
    raw.bypasses.forEach((b, i) => {
      const from = A.byId[b.from], to = A.byId[b.to];
      if (!from || !to || !bypassVisible(b, selected)) return;
      if ([from, to].some(v => v.side === 'mid') || from.side === to.side || ![from, to].some(v => beyondCrossover.includes(v.baseId))) return;
      found.push('Bypass ' + (i + 1) + ': verläuft von ' + A.label(from) + ' nach ' + A.label(to) + '; bitte die Seiten prüfen.');
    });
    return found;
  }

  // Official guideline values only (user decision 2026-12-22). A treated aneurysm may have shrunk below the value.
  function diameterNotices(v, f, treated) {
    const limit = diameterLimits[v.baseId];
    if (!limit) return [];
    if (f.status === 'normal') {
      const mm = Number(number(f.diameter));
      return mm > limit.above || mm >= limit.from ? [A.label(v) + ': als unauffällig markiert, aber ' + dec(mm) + ' mm; ' + limit.basis + '.'] : [];
    }
    if (f.status !== 'abnormal' || !limit.aneurysm || treated) return [];
    return f.lesions.flatMap(l => {
      const mm = Number(number(l.diameter) || number(f.diameter));
      if (!mm) return [];
      if (l.pathologies.includes('aneurysm') && mm < limit.aneurysm) return [A.label(v) + ': Aneurysma mit ' + dec(mm) + ' mm dokumentiert; ' + limit.basis + '. Sackförmige Aneurysmen können kleiner sein.'];
      if (l.pathologies.includes('ectasia') && mm >= limit.aneurysm) return [A.label(v) + ': Ektasie mit ' + dec(mm) + ' mm dokumentiert; ' + limit.basis + '.'];
      return [];
    });
  }

  // Statements about an occlusion and the flow beyond it that do not fit together (medical audit 2026-12-23, M07).
  function flowNotices(v, f, s, selected) {
    if (f.status !== 'abnormal') return [];
    const out = [], name = A.label(v), occluded = f.lesions.filter(l => l.stenosis === 'occlusion');
    for (const d of f.devices.filter(d => d.patency === 'patent')) {
      if (!occluded.some(l => !l.position || !d.position || l.position === d.position)) continue;
      out.push(name + ': Verschluss und regelrecht durchgängiger ' + (d.kind === 'stentgraft' ? 'Stentgraft' : 'Stent') + ' sind nur in verschiedenen Abschnitten möglich; bitte bei beiden den Abschnitt angeben.');
    }
    for (const l of f.lesions.filter(l => l.reconstitution)) {
      if (['none', 'mild', 'moderate'].includes(l.stenosis) && !occludedVessel(f)) {
        out.push(name + ': distale Rekonstitution bei „' + config.stenoses.find(x => x[0] === l.stenosis)[1] + '“; sie setzt einen Verschluss oder eine höchstgradige Stenose voraus. Bitte prüfen.');
      }
      if ((l.runoff || f.runoff) === 'absent') out.push(name + ': distale Rekonstitution und „kein nachweisbarer Abstrom“ bitte abgleichen.');
    }
    if (runoffObservation(f) === 'absent') {
      const beyond = selected.filter(x => [x.side, 'mid'].includes(v.side) && (fedBy[v.baseId] || []).includes(x.baseId) && finding(s, x.id).status === 'normal');
      const names = [...new Set(beyond.map(x => x.name))], listed = names.length > 4 ? names.slice(0, 3).join(', ') + ' und weitere' : join(names);
      if (beyond.length) out.push(name + ': kein nachweisbarer distaler Abstrom, aber als unauffällig markiert: ' + listed + '. Bitte abgleichen.');
    }
    return out;
  }

  const percentMethodVessel = v => ['bifurcation', 'ica-extra'].includes(v.baseId);

  // The German S3 guideline on carotid stenosis asks for the definition behind a degree of stenosis.
  function methodNotices(v, f) {
    if (!percentMethodVessel(v) || f.status !== 'abnormal') return [];
    const notices = [], measured = l => number(l.percent, limits.percent) && l.stenosis !== 'occlusion';
    if (f.lesions.some(l => measured(l) && !l.percentMethod)) notices.push(A.label(v) + ': Bei der Prozentangabe bitte die Messmethode ergänzen (vorzugsweise NASCET).');
    if (f.lesions.some(l => l.percentMethod && !measured(l))) notices.push(A.label(v) + ': Messmethode ohne Prozentangabe; sie steht nicht im Befund.');
    return notices;
  }

  // A segment that was never formed has neither a width nor a second variant.
  function variantNotices(v, f) {
    if (f.status !== 'variant' || !f.variants.includes('aplasia')) return [];
    const others = f.variants.filter(x => !['aplasia', 'other'].includes(x)).map(x => config.variants.find(y => y[0] === x)[1]);
    if (number(f.diameter)) others.push('Durchmesser');
    return others.length ? [A.label(v) + ': Aplasie zusammen mit ' + join(others) + ' dokumentiert; bitte prüfen.'] : [];
  }

  function validate(raw) {
    raw = sanitize(raw);
    const issues = [], recorded = aorticRecordVessels(raw);
    for (const v of A.selectedVessels(raw.regions || [])) {
      const f = finding(raw, v.id);
      if (['normal', 'abnormal'].includes(f.status) && runoffObservations(f).length > 1) {
        issues.push(A.label(v) + ': Abstromangaben widersprechen sich; bitte die dokumentierten Abschnitte abgleichen.');
      }
      if (contradictsNormal(f)) {
        issues.push(A.label(v) + ': Als unauffällig markiert, aber distaler Abstrom „' + runoffLabel(f.runoff) + '“ dokumentiert; bitte Status oder Abstrom anpassen.');
      }
      if (f.diameter && !number(f.diameter)) issues.push(A.label(v) + ': Durchmesser muss größer als 0 und höchstens ' + limits.diameter + ' mm sein.');
      if (f.status === 'variant') {
        if (!f.variants.length && !f.variantNote.trim()) issues.push(A.label(v) + ': Normvariante noch nicht spezifiziert.');
        if (f.variants.includes('other') && !f.variantNote.trim()) issues.push(A.label(v) + ': Bitte die sonstige Normvariante im Freitext beschreiben.');
      }
      if (f.status !== 'abnormal') continue;
      if (!f.lesions.length && !f.devices.length && !recorded.has(v.id)) issues.push(A.label(v) + ': Pathologie noch nicht spezifiziert.');
      for (const l of f.lesions) {
        if ((f.devices.length || recorded.has(v.id)) && isEmptyLesion(l)) continue;
        issues.push(...lesionIssues(v, l, raw.modality));
      }
      for (const d of f.devices) {
        if (!d.patency) issues.push(A.label(v) + ': ' + (d.kind === 'stentgraft' ? 'Stentgraft' : 'Stent') + ' – bitte die Durchgängigkeit angeben.');
      }
    }
    const selectedIds = A.selectedVessels(raw.regions);
    raw.aorticSyndromes.forEach((x, i) => {
      const name = 'Aortensyndrom ' + (i + 1) + ' (' + syndromeLabel(x.type) + ')';
      if (x.legacy) issues.push(name + ': ' + x.legacy + ' – bitte als Zonen angeben.');
      if (!x.proximal || (x.type !== 'pau' && !x.distal)) {
        if (!x.legacy) issues.push(name + ': bitte die Ausdehnung angeben.');
        return;
      }
      if (!syndromeZones(x).length) {
        issues.push(name + ': Die distale Zone liegt vor der proximalen; bitte die Ausdehnung korrigieren.');
        return;
      }
      if (x.type !== 'pau' && Number(x.distal) >= 10 && !x.distalSide) {
        issues.push(name + ': bitte die Seite der Beckenarterie angeben.');
        return;
      }
      if (!syndromeVisible(x, raw.regions)) return; // not in the text while its regions are deselected
      for (const r of syndromeRegions(x).filter(r => !raw.regions.includes(r))) {
        issues.push(name + ': Die Ausdehnung reicht in die nicht ausgewählte Region „' + A.regions.find(y => y.id === r).label + '“; bitte die Region auswählen oder die Ausdehnung anpassen.');
      }
      for (const id of syndromeVessels(x)) {
        if (finding(raw, id).status === 'normal') issues.push(name + ': ' + A.label(A.byId[id]) + ' ist als unauffällig markiert; bitte den Status anpassen.');
      }
      // Wall thickness belongs to an intramural haematoma, depth to an ulcer; other values stay stored.
      for (const key of ['diameter', ...{ imh: ['thickness'], pau: ['depth'] }[x.type] || []]) {
        const max = key === 'diameter' ? limits.diameter : limits.wall;
        const title = { diameter: 'Aortendurchmesser', thickness: 'Wanddicke', depth: 'Ulkustiefe' }[key];
        if (x[key] && !number(x[key], max)) issues.push(name + ': ' + title + ' muss größer als 0 und höchstens ' + max + ' mm sein.');
      }
      if (x.type !== 'dissection') return;
      if (x.entry && x.entry !== 'unclear' && !syndromeZones(x).includes(x.entry)) {
        issues.push(name + ': Das Entry liegt außerhalb der angegebenen Ausdehnung.');
      }
      const seen = new Set();
      x.branches.forEach((b, j) => {
        const label = name + ', Abgang ' + (j + 1);
        if (!b.vessel || !b.supply) issues.push(label + ': bitte Gefäß und Versorgung angeben.');
        else if (seen.has(b.vessel)) issues.push(label + ': ' + A.label(A.byId[b.vessel]) + ' ist mehrfach angegeben.');
        else if (b.supply === 'dissected' && selectedIds.some(v => v.id === b.vessel) && finding(raw, b.vessel).status === 'normal') {
          issues.push(label + ': ' + A.label(A.byId[b.vessel]) + ' ist als unauffällig markiert, die Dissektion reicht aber in den Abgang; bitte den Status anpassen.');
        }
        seen.add(b.vessel);
      });
    });
    // Extent and classification would contradict a dissection documented on another aortic segment.
    if (wallSyndromes(raw).length) {
      for (const id of ['aortic-root-mid', 'aorta-ascending-mid', 'aortic-arch-mid', 'aorta-descending-mid', 'aorta-abdominal-mid']) {
        if (!selectedIds.some(v => v.id === id) || !dissectedLesion(raw, id) || inWallSyndrome(raw, id)) continue;
        issues.push(A.label(A.byId[id]) + ': Dissektion dokumentiert, aber nicht in der Ausdehnung des Aortensyndroms enthalten; bitte die Ausdehnung anpassen oder ein weiteres Aortensyndrom angeben.');
      }
    }
    const links = endograftLinks(raw);
    raw.endografts.forEach((e, i) => {
      if (!endograftVisible(e, raw.regions)) return; // not in the text while its region is deselected
      const info = endograftInfo(e.type), name = 'Aortenprothese ' + (i + 1) + ' (' + info.short + ')';
      // Values of the other prosthesis kind stay stored but are neither checked nor reported.
      if (info.surgical) {
        if (!e.patency) issues.push(name + ': bitte die Durchgängigkeit angeben.');
        if (e.type === 'taaa') {
          if (!e.crawford) issues.push(name + ': bitte die Ausdehnung nach Crawford angeben.');
          if (e.visceral === 'patch' && e.patchAneurysm === 'present' && e.patchDiameter && !number(e.patchDiameter)) {
            issues.push(name + ': Durchmesser des Patchaneurysmas muss größer als 0 und höchstens ' + limits.diameter + ' mm sein.');
          }
          const seen = new Set();
          e.branches.forEach((b, j) => {
            const label = name + ', Gefäßabgang ' + (j + 1);
            if (!b.vessel || !b.patency) issues.push(label + ': bitte Gefäß und Durchgängigkeit angeben.');
            else if (seen.has(b.vessel)) issues.push(label + ': ' + A.label(A.byId[b.vessel]) + ' ist mehrfach angegeben.');
            else if (['stenosis', 'occluded'].includes(b.patency) && selectedIds.some(v => v.id === b.vessel) && finding(raw, b.vessel).status === 'normal') {
              issues.push(label + ': ' + A.label(A.byId[b.vessel]) + ' ist als unauffällig markiert, aber als ' + (b.patency === 'occluded' ? 'verschlossen' : 'stenosiert') + ' dokumentiert; bitte abgleichen.');
            }
            seen.add(b.vessel);
          });
        }
        if (e.type === 'bifurcated' && ['distal', 'both'].includes(e.anastomosis) && !e.anastomosisSide) {
          issues.push(name + ': bitte die Seite der distalen Anastomose angeben.');
        }
        if (e.anastomosis !== 'none' && e.anastomosis && e.anastomosisDiameter && !number(e.anastomosisDiameter)) {
          issues.push(name + ': Durchmesser des Anastomosenaneurysmas muss größer als 0 und höchstens ' + limits.diameter + ' mm sein.');
        }
      }
      if (info.endo) {
        if (!e.endoleaks.length) issues.push(name + ': bitte den Endoleak-Befund angeben.');
        if (e.endoleaks.length > 1 && e.endoleaks.some(x => exclusiveEndoleaks.includes(x))) {
          issues.push(name + ': „kein Endoleak“ bzw. „nicht beurteilbar“ widerspricht weiteren Endoleak-Angaben.');
        }
        for (const [key, title] of [['sac', 'Durchmesser des Aneurysmasacks'], ['sacPrior', 'Kleinster Vorwert']]) {
          if (e[key] && !number(e[key])) issues.push(name + ': ' + title + ' muss größer als 0 und höchstens ' + limits.diameter + ' mm sein.');
        }
        const link = links.get(i), aneurysm = link && number(link.lesion.diameter), sac = number(e.sac) || aneurysm;
        if (aneurysm && number(e.sac) && Number(aneurysm) !== Number(number(e.sac))) {
          issues.push(name + ': Durchmesser des behandelten Aneurysmas (' + dec(aneurysm) + ' mm) und des Aneurysmasacks (' + dec(number(e.sac)) + ' mm) widersprechen sich; bitte abgleichen.');
        }
        const prior = number(e.sacPrior);
        if (prior && !sac) issues.push(name + ': Zum Vorwert bitte den aktuellen Durchmesser des Aneurysmasacks angeben.');
        const change = prior && sac ? Number(sac) - Number(prior) : null, t = limits.sacChange;
        const conflict = change !== null && {
          growth: change < t,
          regression: change > -t,
          stable: Math.abs(change) >= t
        }[e.sacTrend];
        if (conflict) {
          issues.push(name + ': Verlauf „' + config.sacTrends.find(x => x[0] === e.sacTrend)[1] + '“ passt nicht zur Differenz von ' +
            (change > 0 ? '+' : '') + dec(Math.round(change * 10) / 10) + ' mm (Schwelle ' + t + ' mm gegenüber dem kleinsten Vorwert).');
        }
      }
      for (const id of endograftVessels(e).filter(id => selectedIds.some(v => v.id === id) && finding(raw, id).status === 'normal')) {
        issues.push(name + ': ' + A.label(A.byId[id]) + ' ist als unauffällig markiert; bitte den Status anpassen.');
      }
    });
    const selected = A.selectedVessels(raw.regions);
    raw.bypasses.forEach((b, i) => {
      const name = 'Bypass ' + (i + 1);
      if (!b.from || !b.to) issues.push(name + ': bitte Ursprungs- und Zielgefäß angeben.');
      else if (b.from === b.to) issues.push(name + ': Ursprungs- und Zielgefäß müssen sich unterscheiden.');
      else if (!bypassVisible(b, selected)) return; // not in the text while a region is deselected
      if (!b.patency) issues.push(name + ': bitte die Durchgängigkeit angeben.');
    });
    return issues;
  }

  function normalizeMeasurements(s) {
    for (const e of s.endografts) {
      e.sac = number(e.sac);
      e.patchDiameter = number(e.patchDiameter);
      e.anastomosisDiameter = number(e.anastomosisDiameter);
      e.sacPrior = number(e.sacPrior);
    }
    for (const x of s.aorticSyndromes) {
      x.diameter = number(x.diameter);
      x.thickness = number(x.thickness, limits.wall);
      x.depth = number(x.depth, limits.wall);
    }
    for (const f of Object.values(s.findings)) {
      f.diameter = number(f.diameter);
      for (const l of f.lesions) {
        for (const key of ['length', 'diameter', 'percent']) l[key] = number(l[key], limits[key]);
      }
    }
  }

  const occludedVessel = f => f.lesions.some(l => l.stenosis === 'occlusion') || f.devices.some(d => d.patency === 'occluded');

  // A runoff count requires explicit distal-runoff observations on all three named calf arteries.
  // Only arteries without an occlusion count: runoff is flow that continues through the calf. One that
  // refills beyond its occlusion is named, not counted (user decision 2026-12-23, medical audit M02).
  function calfRunoff(s, selected) {
    const texts = [], covered = new Set(), summary = [];
    for (const side of ['r', 'l']) {
      const ids = ['tibial-anterior', 'tibial-posterior', 'fibular'].map(id => id + '-' + side);
      if (!ids.every(id => selected.some(v => v.id === id))) continue;
      const known = ids.map(id => finding(s, id))
        .every(f => ['normal', 'abnormal'].includes(f.status) && ['patent', 'absent'].includes(runoffObservation(f)));
      if (!known) continue;
      const perfused = ids.filter(id => runoffObservation(finding(s, id)) === 'patent');
      const patentIds = perfused.filter(id => !occludedVessel(finding(s, id)));
      const refilled = perfused.filter(id => !patentIds.includes(id));
      const patent = patentIds.length;
      const beyond = refilled.length ? '; ' + join(refilled.map(id => A.byId[id].name)) + ' distal ' + (refilled.length > 1 ? 'der Verschlüsse' : 'des Verschlusses') + ' durchgängig' : '';
      const text = (side === 'r' ? 'Rechts' : 'Links') + ' ' + [
        refilled.length ? 'kein durchgehender Unterschenkelabstrom' : 'kein Unterschenkelabstrom nachweisbar',
        'eingefäßiger Unterschenkelabstrom',
        'zweigefäßiger Unterschenkelabstrom',
        'dreigefäßiger Unterschenkelabstrom'
      ][patent];
      const patentNames = patentIds.map(id => A.byId[id].name);
      const via = (patentNames.length ? ' über ' + join(patentNames) : '') + beyond + '.';
      texts.push({ side, text: text + via, bare: cap(text.replace(/^(Rechts|Links) /, '')) + via });
      ids.forEach(id => covered.add(id));
      summary.push({ text: text + beyond + '.', priority: patent < 3 ? 82 : 5 });
    }
    return { texts, covered, summary };
  }

  // Pairs left/right findings of the same segment into "beidseits".
  function normalNames(normal) {
    const names = [], used = new Set();
    for (const v of normal) {
      if (used.has(v.id)) continue;
      const pair = normal.find(n => n.baseId === v.baseId && n.side !== v.side);
      if (pair && v.side !== 'mid') {
        names.push(v.genitive + ' beidseits');
        used.add(pair.id);
      } else names.push(A.genitive(v));
      used.add(v.id);
    }
    return names;
  }

  // A summary phrase ("Regelrechte Darstellung der Beckenarterien") is used only when every
  // segment it covers was explicitly assessed (clinical invariant 1): the whole region, its
  // non-optional segments (majorGenitive), or one side of a region without unpaired segments.
  // Otherwise the normal segments are listed one by one.
  // shared: members of the region that are listed under an earlier region (Truncus brachiocephalicus,
  // A. subclavia). The phrase names them too, so each must be normal; their findings stand in the
  // other paragraph, where an "Im Übrigen" here would not refer to them.
  // Normal-marked segments whose normal statement would contradict other documentation:
  // reduced/absent runoff, the aortic segment of a reported endograft, a segment inside an acute
  // aortic syndrome, or a branch into which a dissection extends.
  function contradictedNormals(s) {
    const ids = aorticRecordVessels(s);
    for (const e of s.endografts.filter(x => x.type === 'taaa' && endograftVisible(x, s.regions))) {
      e.branches.filter(b => b.vessel && ['stenosis', 'occluded'].includes(b.patency)).forEach(b => ids.add(b.vessel));
    }
    for (const [id, f] of Object.entries(s.findings)) if (contradictsNormal(f)) ids.add(id);
    return new Set([...ids].filter(id => finding(s, id).status === 'normal'));
  }

  function normalStatement(region, vessels, shared, s, normal, contradicted) {
    const f = v => finding(s, v.id);
    const assessed = v => f(v).status !== 'pending' && !contradicted.has(v.id);
    const isNormal = v => f(v).status === 'normal' && !contradicted.has(v.id);
    const covers = (set, others) => set.length > 0 && set.every(assessed) && set.some(isNormal) && others.every(isNormal);
    let covered = [], phrase = '';
    const major = vessels.filter(v => !v.optional);
    if (covers(vessels, shared)) [covered, phrase] = [vessels, region.genitive + includingText(region, vessels, isNormal)];
    else if (region.majorGenitive && covers(major, shared.filter(v => !v.optional))) [covered, phrase] = [major, region.majorGenitive];
    else if (!vessels.some(v => v.side === 'mid')) {
      for (const side of ['r', 'l']) {
        const own = vessels.filter(v => v.side === side);
        if (!covers(own, shared.filter(v => v.side === side))) continue;
        covered = own;
        phrase = region.sideGenitive?.[side] || region.genitive + ' ' + (side === 'r' ? 'rechts' : 'links') + includingText(region, own, isNormal);
        break;
      }
    }
    const inCover = new Set(covered.map(v => v.id));
    const extras = normal.filter(v => !inCover.has(v.id));
    if (!phrase) return extras.length ? 'Regelrechte Darstellung ' + join(normalNames(extras)) + '.' : '';
    // "Im Übrigen" only when the covered segments include documented findings or limitations.
    const rest = covered.some(v => f(v).status !== 'normal');
    return (rest ? 'Im Übrigen regelrechte' : 'Regelrechte') + ' Darstellung ' + phrase +
      (extras.length ? ' sowie ' + join(normalNames(extras)) : '') + '.';
  }

  // Names a normal segment that the name of the region does not cover: the popliteal artery. With a finding on
  // one side the phrase names the other side only.
  function includingText(region, covered, isNormal) {
    const own = region.including ? covered.filter(v => v.baseId === region.including.baseId) : [], normals = own.filter(isNormal);
    if (!normals.length) return '';
    return region.including.text + (normals.length < own.length ? ' ' + normals[0].sideText : '');
  }

  // Region names without a side, for lines that already name the side.
  const sideFreeLabel = region => region.id.startsWith('arm') ? 'Obere Extremität' : region.label;
  const sideFreeGenitive = region => region.id.startsWith('arm') ? 'der Arterien der oberen Extremität' : region.genitive;

  // Normal statement for one side of a region. covered: every segment of that side was assessed;
  // the phrase then names the region, otherwise the major segments or the single normal segments.
  function sideNormalInfo(region, vessels, shared, s, normal, contradicted) {
    const f = v => finding(s, v.id);
    const assessed = v => f(v).status !== 'pending' && !contradicted.has(v.id);
    const isNormal = v => f(v).status === 'normal' && !contradicted.has(v.id);
    const covers = (set, others) => set.length > 0 && set.every(assessed) && set.some(v => normal.includes(v)) && others.every(isNormal);
    const rest = set => set.some(v => f(v).status !== 'normal');
    if (covers(vessels, shared)) {
      const including = includingText(region, vessels, isNormal);
      return { covered: true, rest: rest(vessels), phrase: sideFreeGenitive(region) + including, including };
    }
    const major = vessels.filter(v => !v.optional);
    if (region.majorGenitive && covers(major, shared.filter(v => !v.optional))) {
      const extras = normal.filter(v => v.optional);
      return { covered: true, major: true, rest: rest(major), phrase: region.majorGenitive + (extras.length ? ' sowie ' + join(normalNames(extras)) : '') };
    }
    return { covered: false, rest: false, phrase: normal.length ? join(normalNames(normal)) : '' };
  }

  // Inside a line that names side and region: "(Im Übrigen) regelrechte Darstellung."
  function sideNormalStatement(info) {
    const lead = info.rest ? 'Im Übrigen regelrechte' : 'Regelrechte';
    if (info.covered && !info.major) return lead + ' Darstellung' + info.including + '.';
    return info.phrase ? lead + ' Darstellung ' + info.phrase + '.' : '';
  }

  // One normal sentence for a whole side: covered regions first, then single segments.
  function sideOnlyNormalStatements(infos) {
    const covered = infos.filter(x => x.covered && x.phrase), partial = infos.filter(x => !x.covered && x.phrase);
    if (!covered.length && !partial.length) return [];
    const lead = covered.some(x => x.rest) ? 'Im Übrigen regelrechte' : 'Regelrechte';
    const names = covered.length ? join(covered.map(x => x.phrase)) + (partial.length ? ' sowie ' + join(partial.map(x => x.phrase)) : '') : join(partial.map(x => x.phrase));
    return [lead + ' Darstellung ' + names + '.'];
  }

  function generate(raw) {
    const s = sanitize(raw);
    normalizeMeasurements(s);
    const groups = A.groups(s.regions), selected = A.selectedVessels(s.regions);
    const paragraphs = [], issues = validate(raw);
    let assessed = 0;
    const runoff = calfRunoff(s, selected);
    const summary = [...runoff.summary], variantSummary = [];
    const contradicted = contradictedNormals(s), recorded = aorticRecordVessels(s);
    const links = endograftLinks(s), linkedLesions = new Set([...links.values()].map(x => x.lesion));
    const strict = ['sideRegion', 'sideOnly'].includes(s.layout);
    const sides = { r: [], l: [] };
    const reason = v => finding(s, v.id).note.trim();
    const limitedText = list => list.length ? 'Nicht beurteilbar: ' + join(list.map(v => A.label(v) + (reason(v) ? ' (' + reason(v) + ')' : ''))) + '.' : '';
    for (const { region, vessels, shared } of groups) {
      // "side": unpaired vessels and aortic records stay on the region line, then one line per
      // side; regions without both sides keep the plain paragraph. The strict layouts move every
      // sided segment into the side blocks; unpaired vessels keep their region paragraph.
      const split = strict ? vessels.some(v => v.side !== 'mid')
        : s.layout === 'side' && ['r', 'l'].every(side => vessels.some(v => v.side === side));
      const bucketOf = v => split ? v.side : 'all';
      const head = split ? 'mid' : 'all';
      const buckets = split ? ['mid', 'r', 'l'] : ['all'];
      // Within a side line the side is already named.
      const textVessel = v => split && v.side !== 'mid' ? { ...v, sideText: '' } : v;
      const normal = [], limited = [], abnormal = [], variants = [];
      for (const v of vessels) {
        const f = finding(s, v.id), tv = textVessel(v), bucket = bucketOf(v);
        if (f.status === 'pending') continue;
        assessed++;
        if (f.status === 'variant') {
          variants.push(v);
          continue;
        }
        if (f.diameter && f.status !== 'unassessable') abnormal.push({ bucket, text: 'Maximaler Gefäßdurchmesser ' + A.genitive(tv) + ': ' + dec(f.diameter) + ' mm.' });
        if (['normal', 'abnormal'].includes(f.status) && f.runoff && !runoff.covered.has(v.id)) {
          const text = 'Distaler Abstrom ' + locative(v, {}) + ': ' + runoffLabel(f.runoff) + '.';
          abnormal.push({ bucket, text: 'Distaler Abstrom ' + locative(tv, {}) + ': ' + runoffLabel(f.runoff) + '.' });
          if (f.runoff !== 'patent') summary.push({ text, priority: f.runoff === 'absent' ? 82 : f.runoff === 'reduced' ? 60 : 15 });
        }
        if (f.status === 'normal') {
          // The contradiction is reported by validate(); the normal statement is suppressed meanwhile.
          if (!runoff.covered.has(v.id) && !contradicted.has(v.id)) normal.push(v);
          continue;
        }
        if (f.status === 'unassessable') {
          limited.push(v);
          continue;
        }
        // Lesions named in an endograft sentence are not repeated.
        const lesions = reportedLesions(f, recorded.has(v.id)).filter(l => !linkedLesions.has(l));
        if (lesions.length > 1) abnormal.push({ bucket, text: lesionGroupText(tv, lesions) });
        else if (lesions.length) abnormal.push({ bucket, text: lesionText(tv, lesions[0]) });
        for (const l of lesions) summary.push({ text: impressionText(v, l), priority: severity(l) });
        for (const d of f.devices) {
          abnormal.push({ bucket, text: deviceText(tv, d) });
          summary.push({ text: deviceSentence(v, d) + '.', priority: deviceSeverity(d) });
        }
      }
      s.endografts.forEach((e, i) => {
        if (!endograftVisible(e, s.regions) || !region.scope.includes(endograftRegions(e).find(r => s.regions.includes(r)))) return;
        abnormal.unshift({ bucket: head, text: endograftText(e, links.get(i), selected) }); // the endograft frames the region's findings
        summary.push({ text: endograftSentence(e, links.get(i)) + '.' + reconstructedBranches(e, selected, true), priority: endograftSeverity(e, selected) });
      });
      // The syndrome opens the paragraph of the first selected region of its extent, before endografts.
      const syndromes = s.aorticSyndromes.filter(x => syndromeVisible(x, s.regions) &&
        region.scope.includes(syndromeRegions(x).find(r => s.regions.includes(r))));
      abnormal.unshift(...syndromes.map(x => ({ bucket: head, text: syndromeText(x, s, selected) })));
      for (const x of syndromes) summary.push({ text: syndromeSentence(x, s) + '.', priority: syndromeSeverity(x) });
      const bypasses = s.bypasses.filter(b => b.from !== b.to && bypassVisible(b, selected) && vessels.some(v => v.id === b.from));
      for (const b of bypasses) {
        abnormal.push({ bucket: bucketOf(A.byId[b.from]), text: bypassText(b) }); // both ends keep their side
        summary.push({ text: bypassSentence(b) + '.', priority: bypassSeverity(b) });
      }
      variantSummary.push(...variantTexts(variants, s));
      if (limited.length) {
        // The reason stays in the findings text.
        summary.push({ text: 'Nicht beurteilbar: ' + join(limited.map(A.label)) + '.', priority: 15 });
      }
      const content = {}, missing = {}, normals = {};
      for (const bucket of buckets) {
        const own = list => list.filter(v => bucketOf(v) === bucket);
        const parts = abnormal.filter(x => x.bucket === bucket).map(x => x.text);
        parts.push(...variantTexts(own(variants).map(textVessel), s));
        if (region.id === 'calf') parts.push(...runoff.texts.filter(x => bucket === 'all' || x.side === bucket).map(x => split ? x.bare : x.text));
        content[bucket] = parts;
        missing[bucket] = own(limited).map(textVessel);
        // Last, so that "Im Übrigen" follows every finding and limitation of the region or side.
        if (!split) normals[bucket] = normalStatement(region, vessels, shared, s, normal, contradicted);
        else if (bucket === 'mid') normals[bucket] = own(normal).length ? 'Regelrechte Darstellung ' + join(normalNames(own(normal))) + '.' : '';
        else {
          const side = own(vessels).map(textVessel);
          normals[bucket] = sideNormalInfo(region, side, own(shared), s, side.filter(v => normal.some(n => n.id === v.id)), contradicted);
        }
      }
      const line = b => [...content[b], ...(limitedText(missing[b]) ? [limitedText(missing[b])] : []),
        ...(typeof normals[b] === 'string' ? (normals[b] ? [normals[b]] : []) : (sideNormalStatement(normals[b]) ? [sideNormalStatement(normals[b])] : []))];
      if (!split) {
        if (line('all').length) paragraphs.push(region.label + ': ' + line('all').join(' '));
        continue;
      }
      if (strict) {
        if (line('mid').length) paragraphs.push(region.label + ': ' + line('mid').join(' '));
        for (const side of ['r', 'l']) {
          if (vessels.some(v => v.side === side)) sides[side].push({ region, content: content[side], missing: missing[side], normal: normals[side], line: line(side) });
        }
        continue;
      }
      // A region with nothing but normal statements stays one plain sentence.
      if (buckets.every(b => !content[b].length && !missing[b].length)) {
        const normalText = normalStatement(region, vessels, shared, s, normal, contradicted);
        if (normalText) paragraphs.push(region.label + ': ' + normalText);
        continue;
      }
      const [mid, right, left] = buckets.map(line);
      paragraphs.push([
        region.label.replace(/ rechts und links$/, '') + ':' + (mid.length ? ' ' + mid.join(' ') : ''),
        ...(right.length ? ['Rechts: ' + right.join(' ')] : []),
        ...(left.length ? ['Links: ' + left.join(' ')] : [])
      ].join('\n'));
    }
    // Strict layouts: the side blocks follow the paragraphs of the unpaired vessels.
    for (const side of ['r', 'l']) {
      const title = side === 'r' ? 'Rechts:' : 'Links:';
      const entries = sides[side].filter(x => x.line.length);
      if (!entries.length) continue;
      if (s.layout === 'sideRegion') {
        paragraphs.push([title, ...entries.map(x => sideFreeLabel(x.region) + ': ' + x.line.join(' '))].join('\n'));
        continue;
      }
      const limitedAll = limitedText(entries.flatMap(x => x.missing));
      paragraphs.push(title + ' ' + [
        ...entries.flatMap(x => x.content),
        ...(limitedAll ? [limitedAll] : []),
        ...sideOnlyNormalStatements(entries.map(x => x.normal))
      ].join(' '));
    }
    const pending = selected.filter(v => finding(s, v.id).status === 'pending').length;
    if (!summary.length && assessed) summary.push({ text: 'Kein pathologischer Gefäßbefund in den beurteilten Abschnitten.', priority: 0 });
    const relevant = summary.some(y => y.priority > 5);
    // Variants follow the pathological (or negative) statement; they never replace it.
    const beurteilung = [...new Set([...summary
      .filter(x => x.priority > 5 || !relevant)
      .sort((a, b) => b.priority - a.priority)
      .map(x => x.text), ...variantSummary])]
      .join(' ');
    return { befund: paragraphs.join('\n\n'), beurteilung, issues, notices: notices(s), assessed, pending, total: selected.length };
  }

  function syncPreview(state) {
    const s = clone(state), g = generate(s), p = s.preview;
    const next = P.sync(
      { befund: p.befund, beurteilung: p.beurteilung },
      { befund: p.lastBefund, beurteilung: p.lastBeurteilung },
      { befund: g.befund, beurteilung: g.beurteilung }
    );
    Object.assign(p, next.current, { lastBefund: next.baseline.befund, lastBeurteilung: next.baseline.beurteilung, pending: next.pending });
    return s;
  }

  return {
    config, limits, diameterLimits, emptyState, newDevice, newBypass, newEndograft, newAorticSyndrome, aorticSyndromeZones: syndromeZones, aorticSyndromeRegions: syndromeRegions, aorticSyndromeVessels: syndromeVessels, aorticSyndromeClassification: (x, state) => ({ stanford: stanford(x, sanitize(state)), svsSts: svsSts(x, sanitize(state)), tem: tem(x, sanitize(state)) }), endograftLinks: state => endograftLinks(sanitize(state)), endograftRegions, endograftSacChange: (state, index) => sacChange(sanitize(state), index), modalityLabel, resetState, newLesion, percentMethodVessel, emptyFinding, finding, sanitize, setRegions, setStatus, markNormal,
    resetVessel, generate, validate, syncPreview, lesionText, impressionText, severity
  };
});
