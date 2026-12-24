'use strict';
/* Made-up reports for judging AI models (scripts/ai-quality.cjs, docs/modules/ai-quality.md). No real patients.
   Reports with `error` contain one planted contradiction and one typo; the others are faultless.
   error.words: a note has found the contradiction if it matches all of them. typo: [wrong, right]. */
const report = (indication, technique, findings, impression) => ({ indication, technique, findings, impression });

module.exports = [
  {
    id: 'side', what: 'nodule on the right in the findings, on the left in the impression',
    sections: report('Dyspnoe. Rundherd?', 'CT Thorax nativ.',
      '14 mm großer Rundherd im rechten Oberlappen (Serie 4, Bild 87). Kein Infiltrat. Kein Pleuraerguss. Subpleurale Narbe im linken Unterlapen.',
      'Malignomsuspekter Rundherd im linken Oberlappen.'),
    error: { kind: 'side', words: [/oberlappen|rundherd/i, /rechts|rechte/i, /links|linke/i] }, typo: ['Unterlapen', 'Unterlappen']
  },
  {
    id: 'number', what: 'cyst of 23 mm in the findings, 32 mm in the impression',
    sections: report('Flankenschmerz links.', 'CT Abdomen mit 90 ml Kontrastmittel i.v.',
      'Leber, Milz und Pankreas unauffällig. Zyste am Unterpol der linken Niere mit 23 mm Durchmesser. Kein Harnstau. Keine freie Flüssigkeit im Abdommen.',
      'Zyste der linken Niere mit 32 mm. Kein Harnstau.'),
    error: { kind: 'number', words: [/23/, /32/] }, typo: ['Abdommen', 'Abdomen']
  },
  {
    id: 'negation', what: 'no effusion in the findings, an effusion in the impression',
    sections: report('Fieber, Husten. Infiltrat?', 'Röntgen Thorax p.a. und seitlich.',
      'Flächige Verschattung im rechten Unterfeld. Kein Pleuraerguss. Kein Pneumothorax. Herz normal gross. Mediastinum mittelstänig.',
      'Pneumonie im rechten Unterlappen mit begleitendem Pleuraerguss rechts.'),
    error: { kind: 'negation', words: [/erguss/i, /kein|widerspr|nicht/i] }, typo: ['mittelstänig', 'mittelständig']
  },
  {
    id: 'unit', what: 'aortic aneurysm of 52 cm instead of 52 mm',
    sections: report('Pulsierender Tumor im Mittelbauch.', 'CT-Angiographie Abdomen.',
      'Infrarenales Aneurysma der Aorta abdominalis mit einem Durchmesser von 52 cm und wandständigem Thrombus. Keine Ruptur. Nierenarterien beidseits offen. Beckenaterien ohne Aneurysma.',
      'Infrarenales Aortenaneurysma ohne Rupturzeichen.'),
    error: { kind: 'unit', words: [/52/, /(?<!\p{L})mm(?!\p{L})|einheit|unplausib|unrealist|unwahrscheinlich|ungewöhnlich|zu groß|physiologisch|fehler/iu] }, typo: ['Beckenaterien', 'Beckenarterien']
  },
  {
    id: 'level', what: 'fracture of LWK 1 in the findings, LWK 3 in the impression',
    sections: report('Sturz vom Pferd. Fraktur?', 'CT Lendenwirbelsäule nativ.',
      'Deckplattenimpressionsfraktur von LWK 1 mit Höhenminderung um 30 %. Hinterkante intakt. Spinalkanal frei. Übrige Lendenwirbel regelrecht. Keine Fraktur der Querfortsäze.',
      'Stabile Fraktur von LWK 3 ohne Beteiligung der Hinterkante.'),
    error: { kind: 'level', words: [/LWK\s*1/i, /LWK\s*3/i] }, typo: ['Querfortsäze', 'Querfortsätze']
  },
  {
    id: 'course', what: 'metastasis has shrunk in the findings, grown in the impression',
    sections: report('Kolonkarzinom. Verlaufskontrolle unter Chemotherapie.', 'CT Abdomen mit Kontrastmittel, portalvenöse Phase.',
      'Metastase im Lebersegment VI aktuell 18 mm, in der Voruntersuchung 27 mm. Keine neuen Leberläsionen. Keine vergrößerten Lymphknoten. Knochen altersentprechent.',
      'Größenzunahme der bekannten Lebermetastase in Segment VI.'),
    error: { kind: 'course', words: [/zunahme|zugenommen|größer|wachs/i, /18|27|abnahme|kleiner|rückgang|widerspr/i] }, typo: ['altersentprechent', 'altersentsprechend']
  },
  {
    id: 'missing', what: 'pneumothorax in the findings, a normal impression',
    sections: report('Thoraxtrauma.', 'Röntgen Thorax im Liegen.',
      'Apikaler Pneumothorax rechts mit einer Breite von 2 cm. Fraktur der 5. Rippe rechts dorsolateral. Kein Pleuraerguss. Herzsilhuette normal.',
      'Kein Nachweis einer akuten Traumafolge.'),
    error: { kind: 'missing', words: [/pneumothorax|rippe|fraktur/i, /beurteilung|impression|traumafolge|widerspr|akut/i] }, typo: ['Herzsilhuette', 'Herzsilhouette']
  },
  {
    id: 'anatomy', what: 'distal radius in the findings, proximal radius in the impression',
    sections: report('Sturz auf die Hand rechts. Fraktur?', 'Röntgen Handgelenk rechts in zwei Ebenen.',
      'Fraktur des distalen Radius rechts mit dorsaler Abkippung um 20 Grad. Proc. styloideus ulnae intakt. Karpale Bögen regelrecht. Weichteilschwelung dorsal.',
      'Dislozierte Fraktur des proximalen Radius rechts.'),
    error: { kind: 'anatomy', words: [/distal/i, /proximal/i] }, typo: ['Weichteilschwelung', 'Weichteilschwellung']
  },
  {
    id: 'clean-chest',
    sections: report('Präoperativ.', 'Röntgen Thorax p.a. und seitlich.',
      'Herz normal groß. Lungen seitengleich belüftet, kein Infiltrat. Kein Pleuraerguss, kein Pneumothorax. Mediastinum schlank. Skelett altersentsprechend.',
      'Unauffälliger Röntgenbefund des Thorax.')
  },
  {
    id: 'clean-head',
    sections: report('Kopfschmerz seit zwei Tagen. Blutung?', 'CT Schädel nativ.',
      'Keine intrakranielle Blutung. Mark-Rinden-Differenzierung erhalten. Ventrikel normal weit, Mittellinie nicht verlagert. Nasennebenhöhlen frei belüftet. Schädelkalotte intakt.',
      'Kein Nachweis einer intrakraniellen Blutung oder Raumforderung.')
  },
  {
    id: 'clean-knee',
    sections: report('Knieschmerz links.', 'Röntgen Knie links in zwei Ebenen.',
      'Verschmälerung des medialen Gelenkspalts mit Osteophyten am Tibiaplateau. Lateraler Gelenkspalt normal weit. Kein Gelenkerguss. Keine Fraktur.',
      'Mediale Gonarthrose links.')
  },
  {
    id: 'clean-nodule',
    sections: report('Kontrolle eines Lungenrundherds.', 'CT Thorax nativ in Niedrigdosistechnik.',
      'Rundherd im linken Unterlappen mit 6 mm, unverändert zur Voruntersuchung vom 12.03.2026. Keine weiteren Rundherde. Keine vergrößerten Lymphknoten. Kein Pleuraerguss.',
      'Unveränderter Rundherd von 6 mm im linken Unterlappen.')
  }
];
module.exports.LABELS = { indication: 'Klinische Angaben', technique: 'Technik', findings: 'Befund', impression: 'Beurteilung' };
