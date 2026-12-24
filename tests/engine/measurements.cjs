'use strict';
// Comparing measurements with the prior report: which numbers belong together, and above all which do not. All text is synthetic.
const assert = require('node:assert/strict');
const Prior = { ...require('../../src/core/prior-report.js'), ...require('../../src/core/report-text.js') };
const Measurements = require('../../src/core/measurements.js');
const FOLLOW_UPS = require('../helpers/follow-ups.cjs');
const FULL_REPORTS = require('../helpers/check-reports.cjs');
const builderReports = require('../helpers/builder-reports.cjs');

const sections = (findings, impression = '') => [{ id: 'findings', label: 'Befund', text: findings }, { id: 'impression', label: 'Beurteilung', text: impression }];
const compare = (current, prior) => Prior.compare(typeof current === 'string' ? sections(current) : current, Prior.read(prior));
const shown = ({ pairs }) => pairs.map(p => `${p.prior.text}>${p.current.text}`).join(';');

/* ---- Reading sizes ---- */

const sizes = text => Measurements.sizes(text).map(s => `${s.text}=${s.value}${s.quantity === 'volume' ? ' ml' : ''}`).join('|');
assert.equal(sizes('8 mm, 0,8cm, 1.5 cm, 12 x 8 mm, 1,2 cm × 8 mm, 3 x 4 x 5 cm, 8-mm-Rundherd, ca. 9 mm.'), '8 mm=8|0,8cm=8|1.5 cm=15|12 x 8 mm=12|1,2 cm × 8 mm=12|3 x 4 x 5 cm=50|8-mm=8|ca. 9 mm=9');
assert.equal(sizes('Volumen 45 ml, 120 mm³, 2 cm³, 30 ccm.'), '45 ml=45 ml|120 mm³=0.12 ml|2 cm³=2 ml|30 ccm=30 ml');
assert.equal(sizes('PSV 120 cm/s, Fläche 2 cm², 80 mmHg, 3 ml/s, L4/5, 12.03.2025, 50 %, 35 HE, Grad 2'), '');

/* ---- Pairs that would be wrong: another side, place or kind, a new or second finding, changes, distances, limits ---- */

const NEVER = [
  ['Rundherd im linken Oberlappen 10 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Unterlappen 10 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen 10 mm.', 'Rundherde im rechten Oberlappen mit 8 und 5 mm.', ''],
  ['Rundherd im rechten Oberlappen 10 mm.', 'Rundherd im rechten Oberlappen 8 mm. Zweiter Rundherd im rechten Oberlappen 5 mm.', ''],
  ['Rundherd im rechten Oberlappen Segment 2, 10 mm.', 'Rundherd im rechten Oberlappen Segment 3, 8 mm.', ''],
  ['Lymphknoten rechts hilär 12 mm.', 'Rundherd rechts hilär 11 mm.', ''],
  ['Zyste am Oberpol der linken Niere 3 cm.', 'Zyste am Unterpol der linken Niere 2 cm.', ''],
  ['Metastase in Segment 7, 3 cm.', 'Hämangiom in Segment 7, 2 cm.', ''],
  ['Pleuraerguss links 2 cm.', 'Perikarderguss 1 cm.', ''],
  ['Pleuraerguss beidseits, rechts 2 cm.', 'Pleuraerguss links 1 cm.', ''],
  ['Tubusspitze 4 cm oberhalb der Karina. Rundherd rechter Oberlappen.', 'Tubusspitze 2 cm oberhalb der Karina. Rundherd rechter Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen, um 2 mm größer.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen, Größenzunahme von 2 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen < 5 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Kein Rundherd über 5 mm im rechten Oberlappen.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Lymphknoten mediastinal, Kurzachse 12 mm.', 'Lymphknoten mediastinal, Langachse 18 mm.', ''],
  ['Leberzyste 3 cm.', 'Pankreaszyste 2 cm.', ''],
  ['Aorta ascendens 42 mm.', 'Aorta descendens 30 mm.', ''],
  ['Aorta 42 mm.', 'Aorta ascendens 40 mm.', ''],
  ['A. carotis interna rechts, PSV 120 cm/s.', 'A. carotis interna rechts, PSV 90 cm/s.', ''],
  ['Technik: Schichtdicke 1 mm. 80 ml Kontrastmittel.', 'Technik: Schichtdicke 5 mm. 100 ml Kontrastmittel.', ''],
  ['Im Vergleich zur Voruntersuchung 8 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen, solider Anteil 6 mm.', 'Rundherd im rechten Oberlappen, 14 mm.', ''],
  ['Metastase LWK 3, 2 cm.', 'Metastase LWK 2, 1,5 cm.', ''],
  ['Fraktur der 8. Rippe links, 3 mm disloziert.', 'Fraktur der 7. Rippe links, 5 mm disloziert.', ''],
  ['Mittellinienverlagerung um 5 mm nach links.', 'Mittellinienverlagerung um 5 mm nach rechts.', ''],
  ['Stent in der A. iliaca communis rechts 8 mm.', 'Stent in der A. iliaca communis rechts 8 mm.', ''],
  ['Nierenzyste 3 cm.', 'Nierenzyste 2 cm.', ''],
  ['Rundherd 10 mm.', 'Rundherd im rechten Oberlappen 8 mm.', ''],
  ['Rundherd im rechten Oberlappen 10 mm. Kleiner Erguss.', 'Rundherd im rechten Oberlappen, Volumen 120 mm³.', ''],
  ['Knoten rechter Schilddrüsenlappen 12 mm.', 'Knoten linker Schilddrüsenlappen 14 mm.', ''],
  ['Herdbefund linke Mamma, 2 Uhr, 12 mm.', 'Herdbefund linke Mamma, 10 Uhr, 9 mm.', ''],
  ['Rundherd im rechten Oberlappen 10 mm, Erguss links 2 cm.', 'Erguss rechts 3 cm. Rundherd im linken Oberlappen 8 mm.', ''],
  ['Polyp im Sigma 12 mm.', 'Polyp im Rektum 8 mm.', ''], ['Polyp im Colon ascendens 12 mm.', 'Polyp im Colon descendens 8 mm.', ''],
  ['Tumor im Colon ascendens 4 cm.', 'Aorta ascendens 38 mm.', ''], ['Lymphozele rechts iliakal 3 cm.', 'Lymphknoten rechts iliakal 2 cm.', ''],
  ['Fraktur Außenknöchel rechts, 2 mm disloziert.', 'Fraktur Innenknöchel rechts, 3 mm disloziert.', ''], ['Rechte Niere 11 cm.', 'Nierenbecken rechts 9 mm.', ''],
  ['Fraktur MFK 5 links, 2 mm disloziert.', 'Fraktur MFK 4 links, 3 mm disloziert.', ''], ['V. saphena parva links 5 mm.', 'V. saphena magna links 9 mm.', ''],
  ['Erguss im rechten Sprunggelenk 4 mm.', 'Erguss rechts 3 cm.', ''], ['Splenomegalie, 16 cm.', 'Pfortader 14 mm. Hepatomegalie.', ''],
  ['Konkrement im Nierenbecken rechts 9 mm.', 'Konkrement im Kelch der rechten Niere 4 mm.', ''], ['A. iliaca communis 14 mm.', 'A. iliaca communis 12 mm.', ''],
  ['Zyste am rechten Ovar 3 cm. Zyste der rechten Niere 2 cm.', 'Zyste rechts 4 cm.', ''], ['Thrombus der V. femoralis rechts 3 cm.', 'Thrombus der V. poplitea rechts 2 cm.', ''],
  ['Raumforderung im Os ilium rechts 4 cm.', 'Raumforderung im Os sacrum rechts 3 cm.', ''], ['Herd im rechten Femur 2 cm.', 'Herd im rechten Humerus 2 cm.', ''],
  ['Bursitis rechts 2 cm. Hämatom rechts 3 cm.', 'Hämatom links 3 cm. Bursitis links 2 cm.', ''], ['Rundherd rechts 9 mm.', 'Knoten im rechten Schilddrüsenlappen 8 mm.', ''],
  ['Rundherd rechts 9 mm.', 'PI-RADS-4-Läsion in der peripheren Zone rechts basal, 9 mm.', ''],
  ['Knoten links 11 mm.', 'Rundherd links Segment 6, 4 mm.', ''],
  ['Tumor am linken Hilus, 45 mm, mit Ummauerung des Oberlappenbronchus.', 'Rundherd im linken Oberlappen, 12 mm.', ''],
  ['Neue Metastase im rechten Oberlappen, 5 mm, sowie im linken Unterlappen, 7 mm.', 'Metastase im linken Unterlappen 6 mm.', ''],
  ['Leber: Homogen. Zyste der rechten Niere 3 cm.', 'Leberzyste 2 cm.', ''],
  // Medical audit 2026-12-23, M04: parts of one bone or organ, and neighbours with a shared name
  ['Läsion im Femurkopf rechts 15 mm.', 'Läsion im Femurkondylus rechts 14 mm.', ''], ['Läsion im Humeruskopf links 15 mm.', 'Läsion im Humerusschaft links 14 mm.', ''],
  ['Läsion im Femurkopf rechts 15 mm.', 'Läsion im distalen Femur rechts 14 mm.', ''], ['Läsion im Trochanter major rechts 15 mm.', 'Läsion im Trochanter minor rechts 14 mm.', ''],
  ['Läsion im Innenknöchel links 15 mm.', 'Läsion im Malleolus lateralis links 14 mm.', ''], ['Femurkopf rechts: Läsion 15 mm.', 'Femurschaft rechts: Läsion 14 mm.', ''],
  ['Läsion im Os ilium rechts 15 mm.', 'Läsion im Os ischii rechts 14 mm.', ''], ['Läsion im Os naviculare rechts 15 mm.', 'Läsion im Os cuboideum rechts 14 mm.', ''],
  ['Läsion Grundphalanx Dig. 3 links 15 mm.', 'Läsion Mittelphalanx Dig. 4 links 14 mm.', ''], ['Metastase im Wirbelkörper LWK 3, 15 mm.', 'Metastase im Processus spinosus LWK 3, 14 mm.', ''],
  ['Myom im Fundus 15 mm.', 'Myom an der Zervix 14 mm.', ''], ['Myom an der Vorderwand 15 mm.', 'Myom an der Hinterwand 14 mm.', ''], ['Myom intramural im Uterus 15 mm.', 'Myom subserös im Uterus 14 mm.', ''],
  ['Herd in der Prostata, periphere Zone rechts 15 mm.', 'Herd in der Prostata, Transitionszone rechts 14 mm.', ''], ['Raumforderung im Magenfundus 15 mm.', 'Raumforderung im Antrum des Magens 14 mm.', ''],
  ['Tumor im mittleren Ösophagusdrittel 15 mm.', 'Tumor im unteren Ösophagusdrittel 14 mm.', ''], ['Konkrement im Gallenblasenhals 15 mm.', 'Konkrement im Gallenblasenfundus 14 mm.', ''],
  ['Paraaortaler Lymphknoten 14 mm.', 'Parakavaler Lymphknoten 12 mm.', ''], ['Lymphknoten iliakal extern rechts 14 mm.', 'Lymphknoten iliakal intern rechts 12 mm.', ''],
  ['Lymphknoten mediastinal paraösophageal 14 mm.', 'Lymphknoten mediastinal epikardial 12 mm.', ''], ['Läsion im Hirnstamm 9 mm.', 'Läsion im Pons 7 mm.', ''], ['Läsion im Nucleus caudatus links 9 mm.', 'Läsion im Putamen links 7 mm.', ''],
  ['FNH 22 mm.', 'Thymushyperplasie 20 mm.', ''], ['Fokal noduläre Hyperplasie 22 mm.', 'Hyperplasie 20 mm.', ''],
  ['Baker-Zyste rechts 40 mm.', 'Meniskuszyste rechtes Knie 14 mm.', ''], ['Ganglionzyste am rechten Knie 14 mm.', 'Baker-Zyste rechts 40 mm.', ''], ['Riss im Vorderhorn des Innenmeniskus links 9 mm.', 'Riss im Hinterhorn des Innenmeniskus links 8 mm.', ''],
  ['Riss der Supraspinatussehne rechts 15 mm.', 'Riss der Subscapularissehne rechts 14 mm.', ''], ['Hämatom im M. iliopsoas links 5 cm.', 'Hämatom im M. quadriceps links 4 cm.', ''], ['Hämatom subfaszial am rechten Oberschenkel 5 cm.', 'Hämatom subkutan am rechten Oberschenkel 4 cm.', ''],
  ['Thrombus im Vorhofohr links 15 mm.', 'Thrombus an der Herzspitze links 14 mm.', ''], ['Raumforderung im tiefen Parotisblatt rechts 15 mm.', 'Raumforderung im oberflächlichen Parotisblatt rechts 14 mm.', ''],
  ['Lesion of the right talus 15 mm.', 'Lesion of the right navicular 14 mm.', ''], ['Lesion in the right femoral head 15 mm.', 'Lesion in the right femoral shaft 14 mm.', '']
];
for (const [current, prior] of NEVER) assert.equal(shown(compare(current, prior)), '', `must not be compared: ${current} / ${prior}`);

/* ---- Pairs that must be found, in different wording ---- */

const FOUND = [
  ['Pfortader 14 mm. Splenomegalie, 16 cm.', 'Pfortader 13 mm. Milz 15 cm.', '13 mm>14 mm;15 cm>16 cm'],
  ['10 x 8 mm großer Rundherd im rechten Oberlappen (Bild 45, Serie 3).', 'Rundherd rechter Oberlappen, 9 × 7 mm (Bild 12).', '9 × 7 mm>10 x 8 mm'],
  ['Rundherd im rechten Oberlappen, Segment 2, 10 mm.', 'Rundherd S2 im rechten Oberlappen, 8mm.', '8mm>10 mm'],
  ['Rundherd re. OL 10 mm.', '8-mm-Rundherd im rechten Oberlappen.', '8-mm>10 mm'],
  ['Bekannte Metastase im Lebersegment 7 mit aktuell 3,2 x 2,8 cm (vormals 2,5 x 2,1 cm).', 'Leber: Metastase in Segment 7, 2,5 x 2,1 cm.', '2,5 x 2,1 cm>3,2 x 2,8 cm'],
  ['Pleuraerguss rechts 3 cm, links 1 cm.', 'Pleuraerguss beidseits, rechts 2 cm, links 2 cm.', '2 cm>3 cm;2 cm>1 cm'],
  ['Infrarenales Bauchaortenaneurysma, max. 52 mm.', 'Aneurysma der infrarenalen Bauchaorta mit einem Durchmesser von 48 mm.', '48 mm>52 mm'],
  ['Knoten im rechten Schilddrüsenlappen 14 x 10 mm. Prostatavolumen 45 ml.', 'Echoarmer Knoten rechter Schilddrüsenlappen 12 x 10 mm. Prostata 40 ml.', '12 x 10 mm>14 x 10 mm;40 ml>45 ml'],
  ['Subduralhämatom links frontal, 6 mm.', 'Linkes Subduralhämatom, Breite bis 11 mm.', ''],
  ['Subduralhämatom links, bis 6 mm.', 'Linkes Subduralhämatom, bis 11 mm.', '11 mm>6 mm'],
  ['Bandscheibenvorfall L4/5 rechts, 6 mm.', 'L4/5: Vorfall rechts mediolateral, 8 mm.', '8 mm>6 mm'],
  ['DHC 9 mm. Pankreasgang 4 mm.', 'DHC mit 7 mm normal weit. Ductus pancreaticus 3 mm.', '7 mm>9 mm;3 mm>4 mm'],
  ['Der bekannte Rundherd im rechten Oberlappen misst 9 mm (VU 8 mm).', 'Rundherd im rechten Oberlappen 8 mm.', '8 mm>9 mm'],
  ['Rundherd im rechten Oberlappen, 10 mm (am 12.03.2025 8 mm).', 'Rundherd im rechten Oberlappen 8 mm.', '8 mm>10 mm'],
  ['Rundherd im rechten Oberlappen, gegenüber der Voruntersuchung größenprogredient, 10 mm.', 'Rundherd im rechten Oberlappen 8 mm.', '8 mm>10 mm'],
  ['Zyste am Oberpol der linken Niere 2,5 cm und am Unterpol 1 cm.', 'Linke Niere: Zyste am Oberpol 2 cm. Zyste am Unterpol 1 cm.', '2 cm>2,5 cm;1 cm>1 cm'],
  ['Nodule in the right upper lobe, 10 mm. Left renal cyst 3 cm.', 'There is an 8 mm nodule in the right upper lobe. Cyst of the left kidney, 2.5 cm.', '8 mm>10 mm;2.5 cm>3 cm'],
  ['Lymphknoten rechts axillär bis 14 mm.', 'Axilläre Lymphknoten rechts bis 11 mm.', '11 mm>14 mm'],
  ['Konkrement im unteren Kelch der rechten Niere, 5 mm.', 'Konkrement rechte Niere, untere Kelchgruppe, 4 mm.', '4 mm>5 mm'],
  ['Ovarialzyste rechts 4 cm.', 'Zyste im rechten Ovar, 35 mm.', '35 mm>4 cm'],
  ['Adenom der linken Nebenniere, 2,2 cm.', 'Raumforderung der linken Nebenniere 2 cm.', '2 cm>2,2 cm'],
  // the earlier size in the current report is not a current one
  ['Rundherd im rechten Oberlappen 10 mm, vormals 8 mm.', 'Rundherd im rechten Oberlappen 8 mm.', '8 mm>10 mm'],
  ['Der Rundherd im rechten Oberlappen hat von 8 auf 10 mm zugenommen.', 'Rundherd rechter Oberlappen, 0,8 cm.', '0,8 cm>10 mm'],
  ['Unverändert zur Voruntersuchung 8 mm großer Rundherd im rechten Mittellappen.', 'Rundherd im Mittellappen 8 mm.', '8 mm>8 mm'],
  // headings and the sentence before say where
  ['Rechte Niere:\nZyste 2,5 cm.\nLinke Niere:\nKonkrement 4 mm.', 'Kortikale Zyste der rechten Niere, 2 cm. Konkrement der linken Niere 3 mm.', '2 cm>2,5 cm;3 mm>4 mm'],
  ['Rundherd im rechten Oberlappen. Dieser misst aktuell 10 x 8 mm.', 'Rundherd rechter Oberlappen 8 x 6 mm.', '8 x 6 mm>10 x 8 mm'],
  ['Milz 12 cm.\nLäsion in Segment 7, 18 mm.', 'Leber: Metastase in Segment 7, 24 mm. Milz 11 cm.', '11 cm>12 cm;24 mm>18 mm'],
  ['Bulla im rechten Oberlappen, 3 cm.', 'Im rechten Oberlappen eine Bulla von 2,5 cm.', '2,5 cm>3 cm'],
  // the same part, named differently
  ['Läsion im Femurkopf rechts 15 mm.', 'Läsion des rechten Femurkopfes 14 mm.', '14 mm>15 mm'], ['Läsion im Schenkelhals rechts 15 mm.', 'Läsion im rechten Femurhals 14 mm.', '14 mm>15 mm'],
  ['Läsion im Femurschaft rechts 15 mm.', 'Läsion der rechten Femurdiaphyse 14 mm.', '14 mm>15 mm'], ['Läsion im Os ilium rechts 15 mm.', 'Läsion des rechten Os ilium 14 mm.', '14 mm>15 mm'],
  ['Myom im Fundus 15 mm.', 'Myom im Fundus uteri 14 mm.', '14 mm>15 mm'], ['Raumforderung im Magenfundus 20 mm.', 'Raumforderung im Fundus des Magens 18 mm.', '18 mm>20 mm'],
  ['Läsion der Prostata in der peripheren Zone rechts basal, 9 mm.', 'Läsion der Prostata rechts, periphere Zone basal, 8 mm.', '8 mm>9 mm'], ['Zyste im Processus uncinatus 15 mm.', 'Zyste im Pankreaskopf 14 mm.', '14 mm>15 mm'],
  ['Paraaortaler Lymphknoten 14 mm.', 'Lymphknoten paraaortal 12 mm.', '12 mm>14 mm'], ['Lymphknoten iliakal extern rechts 14 mm.', 'Lymphknoten iliaca externa rechts 12 mm.', '12 mm>14 mm'],
  ['FNH 22 mm.', 'Fokale noduläre Hyperplasie der Leber 20 mm.', '20 mm>22 mm'], ['Baker-Zyste rechts 40 mm.', 'Bakerzyste rechts 38 mm.', '38 mm>40 mm'], ['Läsion im Pons 9 mm.', 'Pontine Läsion 8 mm.', '8 mm>9 mm'],
  ['Riss der Supraspinatussehne rechts 15 mm.', 'Ruptur der rechten Supraspinatussehne 14 mm.', '14 mm>15 mm'], ['Metastase im Wirbelkörper LWK 3, 14 mm.', 'Metastase LWK 3, 12 mm.', '12 mm>14 mm'],
  ['Rundherd im rechten Oberlappen mit Kontakt zur Pleura 10 mm.', 'Rundherd im rechten Oberlappen mit Randspikulae 8 mm.', '8 mm>10 mm'], ['Lesion of the right talus 15 mm.', 'Lesion in the right talus 14 mm.', '14 mm>15 mm']
];
for (const [current, prior, expected] of FOUND) assert.equal(shown(compare(current, prior)), expected, `${current} / ${prior}`);

/* ---- What is shown with a pair ---- */

const only = (current, prior) => { const { pairs } = compare(current, prior); assert.equal(pairs.length, 1); return pairs[0]; };
assert.deepEqual(only('Rundherd rechter Oberlappen 10 mm.', 'Rundherd rechter Oberlappen 0,8 cm.').change, { difference: 2, unit: 'mm', percent: 25, largest: false });
assert.deepEqual(only('Zyste rechte Niere 1,8 x 1,5 cm.', 'Zyste rechte Niere 2,4 cm.').change, { difference: -0.6, unit: 'cm', percent: -25, largest: true });
assert.equal(only('Rundherd rechter Oberlappen 5 mm.', 'Rundherd rechter Oberlappen 8 mm.').change.percent, -38);
assert.deepEqual(only('Prostata 60 ml.', 'Prostata 55 ml.').change, { difference: 5, unit: 'ml', percent: 9, largest: false });
// A less exact description is compared, but marked; an earlier size that does not fit the prior report is shown.
assert.equal(only('Rundherd rechter Oberlappen 10 mm.', 'Rundherd rechter Oberlappen 8 mm.').exact, true);
assert.equal(only('Rundherd rechter Oberlappen Segment 3, 10 mm.', 'Rundherd rechter Oberlappen 8 mm.').exact, false);
assert.equal(only('Rundherd rechter Oberlappen 10 mm, vormals 7 mm.', 'Rundherd rechter Oberlappen 8 mm.').stated, '7 mm');
assert.equal(only('Rundherd rechter Oberlappen 10 mm, vormals 0,8 cm.', 'Rundherd rechter Oberlappen 8 mm.').stated, null);

// So is a part or a place that only one report names, known to the lists or not; "mit …" is a remark, no place.
for (const [current, prior, exact] of [['Läsion im Femurkopf rechts 15 mm.', 'Läsion im rechten Femur 14 mm.', false], ['Myom im Uterusfundus 15 mm.', 'Myom 14 mm.', false], ['Zyste der linken Niere 15 mm.', 'Subkapsuläre Zyste der linken Niere 14 mm.', false],
  ['Knoten im rechten Schilddrüsenlappen kranial 15 mm.', 'Knoten im rechten Schilddrüsenlappen 14 mm.', false], ['Metastase im Wirbelkörper LWK 3, 14 mm.', 'Metastase LWK 3, 12 mm.', false],
  ['Läsion im Femurkopf rechts 15 mm.', 'Läsion des rechten Femurkopfes 14 mm.', true], ['Rundherd rechter Oberlappen mit Spikulae 10 mm.', 'Rundherd rechter Oberlappen 8 mm.', true]]) assert.equal(only(current, prior).exact, exact, current + ' / ' + prior);

// Only findings and impression count; "Vergleich" holds what was taken over from the prior report.
assert.equal(shown(compare([{ id: 'comparison', label: 'Vergleich', text: 'Rundherd rechter Oberlappen 8 mm.' }, ...sections('Rundherd rechter Oberlappen 10 mm.')], 'Vergleich: Rundherd rechter Oberlappen 6 mm.\nBefund: Rundherd rechter Oberlappen 8 mm.')), '8 mm>10 mm');
// The impression repeats the findings; a different number there leaves open which one counts.
assert.equal(shown(compare(sections('Zyste rechte Niere 2,1 x 1,8 cm.', 'Zyste rechte Niere, 2 cm.'), 'Zyste rechte Niere 15 mm.')), '15 mm>2,1 x 1,8 cm');
assert.equal(shown(compare(sections('Zyste rechte Niere 21 mm.', 'Zyste rechte Niere 12 mm.'), 'Zyste rechte Niere 15 mm.')), '');
// Everything that was not compared stays visible, on both sides.
{
  const { pairs, open } = compare('Rundherd rechter Oberlappen 10 mm. Neuer Rundherd linker Unterlappen 5 mm.', 'Rundherd rechter Oberlappen 8 mm. Milz 12 cm.');
  assert.deepEqual([pairs.length, open.current.map(m => m.text), open.prior.map(m => m.text)], [1, ['5 mm'], ['12 cm']]);
}
assert.deepEqual(compare('Rundherd 8 mm.', ''), { pairs: [], open: { current: [], prior: [] } });

// Positions refer to the text as typed, also with indented lines, headings and double spaces.
for (const text of ['  Rechte Niere:  Zyste  2,5 cm. \n\n Milz 12 cm.', 'Befund:\n\tLeber: Zyste Segment 2, 9 mm (vormals 7 mm). Milz 12 cm.\n']) {
  const { pairs, open } = compare(text, 'Zyste der rechten Niere 2 cm. Milz 11 cm. Leberzyste Segment 2, 7 mm.');
  assert(pairs.length >= 2);
  for (const m of [...pairs.map(p => p.current), ...open.current]) assert.equal(text.slice(m.start, m.end), m.text);
}

/* ---- "(vormals 8 mm)" ---- */

const former = (current, prior) => { const pair = only(current, prior), words = Prior.formerSize(pair, current); return words && current.slice(0, pair.current.end) + words + current.slice(pair.current.end); };
assert.equal(former('Rundherd rechter Oberlappen 10 mm.', 'Rundherd rechter Oberlappen 8mm.'), 'Rundherd rechter Oberlappen 10 mm (vormals 8 mm).');
assert.equal(former('Ein 10 x 9 mm großer Rundherd im rechten Oberlappen.', '8 x 6 mm großer Rundherd im rechten Oberlappen.'), 'Ein 10 x 9 mm (vormals 8 x 6 mm) großer Rundherd im rechten Oberlappen.');
assert.equal(former('Rundherd im rechten Oberlappen (10 mm).', '8-mm-Rundherd im rechten Oberlappen.'), 'Rundherd im rechten Oberlappen (10 mm, vormals 8 mm).');
assert.equal(former('Nodule in the right upper lobe, 10 mm.', 'Nodule in the right upper lobe, 8 mm.'), 'Nodule in the right upper lobe, 10 mm (previously 8 mm).');
// Not twice, not without a change, not inside a word.
assert.equal(former('Rundherd rechter Oberlappen 10 mm (vormals 8 mm).', 'Rundherd rechter Oberlappen 8 mm.'), null);
assert.equal(former('Rundherd rechter Oberlappen 8 mm.', 'Rundherd rechter Oberlappen 8 mm.'), null);
assert.equal(former('10-mm-Rundherd im rechten Oberlappen.', 'Rundherd rechter Oberlappen 8 mm.'), null);

/* ---- Whole follow-up reports: no wrong pair, most of the others ---- */

let right = 0, expected = 0;
for (const [name, prior, current, pairs] of FOLLOW_UPS) {
  const left = pairs.split(';').filter(Boolean);
  expected += left.length;
  for (const pair of shown(compare(current, prior)).split(';').filter(Boolean)) {
    const i = left.indexOf(pair);
    assert(i >= 0, `${name}: wrong pair ${pair}`);
    left.splice(i, 1);
    right++;
  }
}
assert(right / expected > 0.95, `pairs found: ${right} of ${expected}`);

/* Every report as its own follow-up with all numbers changed: a size may only be compared with the one it came from. */
const grow = text => {
  let result = '', at = 0;
  for (const size of Measurements.sizes(text)) {
    result += text.slice(at, size.start) + size.text.replace(/\d+(?:[.,]\d+)?/g, n => String(Math.round((Number(n.replace(',', '.')) * 1.5 + 1) * 10) / 10).replace('.', ','));
    at = size.end;
  }
  return result + text.slice(at);
};
let followed = 0, kept = 0;
for (const { findings, impression = '' } of [...FULL_REPORTS, ...[...builderReports()].map(r => ({ findings: r.befund, impression: r.beurteilung })), ...FOLLOW_UPS.flatMap(([, a, b]) => [{ findings: a }, { findings: b }])]) {
  if (!Measurements.sizes(findings + impression).length) continue;
  followed++;
  for (const { prior, current } of compare(sections(grow(findings), grow(impression)), `Befund:\n${findings}\n\nBeurteilung:\n${impression}`).pairs) {
    assert.equal(current.sentence.text, grow(prior.sentence.text), 'compared with another sentence');
    assert.equal(current.text, grow(prior.text), `compared with another size: ${prior.sentence.text}`);
    kept++;
  }
}
assert(followed > 800 && kept > 1100, `enough reports: ${followed}, ${kept}`);

// Long texts stay fast enough to follow while typing.
for (const line of ['Rundherd im rechten Oberlappen, Segment 2, 8 mm. Pleuraerguss links 2 cm.\n', 'Rundherd rechts und links mit 8 mm und 5 mm im Oberlappen ']) {
  const text = line.repeat(150), start = Date.now();
  compare(text, text);
  assert(Date.now() - start < 3000, 'time for 10,000 characters');
}

console.log(`Maße vergleichen: ${NEVER.length} Beispiele ohne Zuordnung, ${FOUND.length} mit; Verlaufsbefunde ${right} von ${expected} Maßen, keines falsch; ${followed} Befunde mit geänderten Zahlen, ${kept} Maße richtig zugeordnet.`);
