# Anatomical and medical audit — 23 December 2026

Audited state: commit `2222771` (version 0.1.0, with the measurement comparison). Scope: everything that produces, changes or interprets medical text — the five report builders (vessels, chest, head CT, skeleton, esophagram), the classifications, the built-in macros and templates, the instructions to AI models, and the word lists of the copy check and the measurement comparison.

**The audit itself changed no application code; M01 to M14 and the low-priority points were fixed and the missing content was added afterwards on 23 December 2026** (see "Fixed" and "Added" there; the descriptions show the state before). All examples are synthetic. It is a technical review of the content against literature, not a clinical validation, and it does not replace review by a radiologist.

## Summary

- The classifications are mostly right: Garden, Weber, Meyerding I–IV, Stanford, TEM and stenosis grades accept matching findings and refuse conflicting ones.
- The main weakness is a different one: **normal sentences that stay in the report next to a finding that contradicts them.** The usual path leads there: press "Normalbefund", then change one structure. The report can then be transferred without any notice.
- Three findings have high priority (M01–M03, fixed), eleven medium (M04–M14, fixed). Smaller points and gaps are listed at the end.
- M04 concerns the measurement comparison built on the same day: it can pair measurements from different places.

How it was checked: all clinical source files read; about 250 reports generated, among them the normal preset plus one finding for each of 57 skeletal findings; M01, M02, M03, M05, M06 and M11 (in part) also reproduced by clicking through the built app.

## High priority

| ID | Finding | Location |
| --- | --- | --- |
| M01, **fixed** | Intracranial haemorrhage next to "Basale Zisternen frei" and "Keine raumfordernde Läsion" | `src/builders/head-generator.js` `csfConflict` and the filter below it |
| M02, **fixed** | An occluded calf artery counts as a patent runoff vessel | `src/mra/engine.js` `calfRunoff` |
| M03, **fixed** | Malalignment next to "Regelrechte … Stellung und Gelenkkongruenz" | `src/builders/skeleton-generator.js` `displaced`, `dislocation` |

### M01 — Haemorrhage with contradicting normal sentences (head CT)

Steps: "Normalbefund", haemorrhage "Auffällig", type subarachnoid, location basal cisterns.

> Akute Subarachnoidalblutung beidseits **in den basalen Zisternen**. … **Basale Zisternen frei.** Keine raumfordernde Läsion. …

With a subdural haematoma and "ausgeprägte raumfordernde Wirkung" the report still says "Nicht erweiterte innere und äußere Liquorräume. Keine Mittellinienverlagerung. Basale Zisternen frei. Keine raumfordernde Läsion."

Cause: for tumours a documented mass effect removes the normal CSF sentence, for haemorrhages it does not; only ventricular compression, herniation or a shift in millimetres count. Blood in the cisterns is not considered. The style "kurz" leaves these sentences out.

Recommendation: treat mass effect of haemorrhages and extra-axial collections like that of tumours; drop "Basale Zisternen frei" for blood in the cisterns.

**Fixed:** a haemorrhage with a mass effect, ventricular compression, herniation or midline shift removes the normal CSF sentences, and "Keine raumfordernde Läsion" becomes "Keine weitere raumfordernde Läsion". For a finding in the basal cisterns only "Basale Zisternen frei" is left out. A notice says that the normal CSF text was suppressed. Extra-axial collections have no entry for mass effect, so there only the location counts.

### M02 — Occluded artery counted as runoff (vessels)

Anterior and posterior tibial artery normal with patent runoff, fibular artery occluded with patent distal runoff:

> A. fibularis rechts: **Vollständiger Verschluss**; distaler Abstrom durchgängig. Rechts **dreigefäßiger** Unterschenkelabstrom über A. tibialis anterior, A. tibialis posterior **und A. fibularis**.

If all three are occluded and one has patent distal runoff, the impression reads "eingefäßiger Unterschenkelabstrom". A runoff vessel is usually understood as continuous flow to the ankle; the anatomic staging system for the limb (GLASS) builds on uninterrupted in-line flow. The count matters for planning a revascularisation.

Recommendation: no count over an artery with a documented occlusion (or subtotal occlusion); state "distal wieder kontrastiert" for that artery instead, if documented. Whether an occluded, refilled artery should count at all is a decision for the user.

**Fixed** (user decision: never counted): "Rechts zweigefäßiger Unterschenkelabstrom über A. tibialis anterior und A. tibialis posterior; A. fibularis distal des Verschlusses durchgängig." If all three are occluded and one refills: "Rechts kein durchgehender Unterschenkelabstrom; …". An occluded stent counts as an occlusion. A subtotal stenosis with patent distal runoff is still counted, because flow through it continues.

### M03 — Malalignment with normal alignment (skeleton)

> Ankle: **Inkongruenz der Sprunggelenkgabel rechts.** … **Regelrechte knöcherne Stellung und Gelenkkongruenz.** Keine Luxation.
>
> Foot: **Hallux valgus rechts mit einem Winkel von 38°.** … **Regelrechte knöcherne Stellung** …
>
> Lumbar spine: Frische Wirbelkörperfraktur L1; … Hinterkantenbeteiligung, **kyphotische Fehlstellung** … **Regelrechte Wirbelkörperstellung.**

The same applies to suspected syndesmotic injury, high or low patella and a high humeral head. For a dislocation the conflict is recognised and the transfer blocked; for these findings it is not.

**Fixed:** these findings and a kyphotic vertebral fracture remove the normal alignment sentence. "Keine Luxation" stays, because it is still documented and does not contradict them. A notice says so, except for the fracture: displaced fractures have always removed the sentence without one.

## Medium priority

| ID | Finding | Example |
| --- | --- | --- |
| M04, **fixed** | The measurement comparison pairs different places as if they were the same | femoral head / condyle, para-aortic / paracaval |
| M05, **fixed** | Severe esophageal stenosis with unobstructed passage | "Hochgradige Ösophagusstenose … ungehinderte Kontrastmittelpassage in den Magen" |
| M06, **fixed** | Joint replacement, erosions, loosening and arthrosis with contradicting normal sentences | "Hüft-TEP rechts. … Erhaltener Hüftgelenkspalt." |
| M07, **fixed** | Contradicting details of a vascular occlusion | occlusion and patent stent at the same place |
| M08, **fixed** | Tension pneumothorax with a normal or wrongly shifted mediastinum | "mit Spannungshinweisen. … Mediastinalkonturen unauffällig" |
| M09, **fixed** | Interstitial edema suggested from signs that have resolved | "nicht mehr nachweisbar: Kerley-B-Linien. Die Zeichen sind mit einem interstitiellen Lungenödem vereinbar." |
| M10, **fixed** | Tube position "regelrecht" at any distance above the carina | 0.5 cm and 15 cm |
| M11, **fixed** | Anatomically impossible locations and sides are accepted | subdural haematoma in the thalamus |
| M12, **fixed** | Spine: disc and facet findings cannot name a motion segment; directions are not checked | "Osteochondrose L4", "Retrolisthesis L4 (nach ventral)" |
| M13, **fixed** | Aneurysm and ectasia without regard to the diameter | "Aneurysma der Aorta abdominalis … 22 mm", "Ektasie … 58 mm" |
| M14, **fixed** | Further pairs of findings that contradict each other (head, chest) | "Hydrozephalus" and "Altersentsprechende Weite der inneren Liquorräume" |

### M04 — Measurement comparison

Shown as an **exact** pair, although the place differs:

| Prior report | Current report | Reason |
| --- | --- | --- |
| Parakavaler Lymphknoten | Paraaortaler Lymphknoten | one entry for both stations |
| Lymphknoten iliakal intern | Lymphknoten iliakal extern | "intern/extern" is read only after "iliaca" |
| Läsion im Femurkondylus | Läsion im Femurkopf | every part of a long bone counts as the bone; "proximal/distal" is recognised |
| Läsion im Humerusschaft | Läsion im Humeruskopf | same |
| Myom an der Zervix | Myom im Fundus | parts of the uterus are not distinguished |
| Meniskuszyste rechtes Knie | Baker-Zyste rechts | "Baker" only stands for the knee |
| Läsion im Pons | Läsion im Hirnstamm | the part and the whole count as equal |
| Thymushyperplasie | FNH | every "Hyperplasie" is read as FNH and placed in the liver |

Shown as a **less exact** pair (marked as such): ischium/ilium, cuboid/navicular, subscapularis/supraspinatus tendon, transition/peripheral zone of the prostate.

Mitigating: both sentences are always shown, and nothing enters the report without a click. It still breaks the rule "a wrong pair is worse than a missing one". The tests had covered other sides, lobes, segments and organs, but not parts of one bone or organ. Of 54 combinations of different places tried here, 41 were correctly left unpaired.

Recommendation: an unknown word for a place in one of the two sentences lowers the pair to "less exact" or prevents it; separate entries for the named parts; add these examples to `tests/engine/measurements.cjs`.

**Fixed:** named parts of bones, uterus, stomach, gallbladder, bladder, prostate and basal ganglia are separate places, as are the lymph node stations; only "fokal noduläre Hyperplasie" is an FNH. A word for a place that the lists do not know makes a pair less exact if one report has it, and prevents the pair if both have different ones. All 13 wrong pairs above are gone. Checked with two further sets of invented examples: of 66 pairs of different places 39 were paired before and none now; of 50 more, unknown while the rule was written, the first run paired 10 (all marked as less exact) and none after two further corrections. The follow-up reports are matched as before (140 of 146 measurements, none wrong). These are invented examples; other wrong pairs remain possible.

### M05 — Esophageal stenosis

The normal sentence about motility and passage disappears only when a disturbed passage is entered separately. Any stenosis should at least remove "ungehinderte Kontrastmittelpassage"; the same goes for "Distale spitz zulaufende Einengung" and "Dilatierter Ösophagus". Also unchecked: "Hochgradige Stenose" with a lumen of 25 mm, "kurzstreckig" with a length of 150 mm, severe retention with normal emptying.

**Fixed:** a stenosis, a tapered narrowing, a dilatation and contrast retained in a diverticulum shorten the sentence to "Regelrechte Ösophagusmotilität."; a disturbed passage removes it completely, as before. After an operation, a narrowing at the operated junction or retained contrast also removes the sentence about the passage there. Notices: severe stenosis with a lumen above 13 mm; "kurzstreckig" above and "langstreckig" below 2 cm; retention and emptying of a diverticulum that contradict each other.

### M06 — Skeleton: remaining normal sentences

| Finding | Contradicting sentence |
| --- | --- |
| Hip, knee or shoulder replacement | "Erhaltener Hüftgelenkspalt", "Erhaltene Gelenkspalten", "Keine degenerativen Veränderungen nachweisbar" |
| Hip replacement and "Ausgeprägte Coxarthrose" on the same side | accepted together |
| Erosions; loosening, lysis or breakage of an implant | "Regelrechte Knochenstruktur" |
| Loss of vertebral height, wedge vertebra | "Regelrechte Knochenstruktur", "Regelrechte Wirbelkörperstellung" |
| Shoulder or hip dislocation | "Erhaltene Gelenkspalten" |
| Severe arthrosis, hallux rigidus | "Erhaltene Gelenkspalten" (removed only if narrowing is ticked) |
| Neuropathic osteoarthropathy (Charcot) | "Regelrechte knöcherne Stellung …", "Erhaltene Gelenkspalten" |
| Calcific tendinopathy | "Unauffällige Weichteile" |

**Fixed:** all pairs in the table, and in addition documented shortening of a fracture, a misplaced prosthesis, amputation findings and statements about consolidation. A replacement and an arthrosis of the same joint and side get a notice.

For M05, M06 and the head CT there is now one table per examination, `src/builders/contradictions.js`; the text and the notice both read it. The notice names the normal sentence and the finding that removed it. `tests/engine/normal-sentences.cjs` combines every normal sentence with every selectable finding (530 details, about 16,500 combinations) and compares the result with a reviewed list. A new finding fails there until somebody has decided about it. The list shows what the program does; whether each remaining combination is right was a decision while writing it, not a clinical validation.

### M07 — Vessels: contradicting details

- "Vollständiger Verschluss der A. femoralis superficialis rechts. Regelrecht durchgängiger Stent im Bereich der A. femoralis superficialis rechts." Possible only at different heights; nothing asks for them.
- "Keine Stenose; Kollateralisierung; distale Rekonstitution" and "Geringgradige Stenose; distale Rekonstitution; kein nachweisbarer distaler Abstrom".
- Popliteal occlusion with "kein nachweisbarer distaler Abstrom" next to "Regelrechte Darstellung der Unterschenkelarterien".
- Aplasia together with duplication and a diameter of the same segment; a bypass from the right groin to the left tibiofibular trunk.

**Fixed** as notices, without blocking: occlusion and patent stent of the same segment unless both name different sections; distal refilling with no, a mild or a moderate stenosis, or together with an absent runoff; an absent runoff next to arteries further down the same limb that are marked normal; aplasia with another variant or a diameter; a bypass to the other side that ends beyond the groin or the shoulder region. A usual crossover bypass from groin to groin gets no notice. Collaterals without a stenosis are not questioned.

### M08 to M10 — Chest

- **M08:** in a tension pneumothorax the mediastinum shifts away from the affected side. "Pneumothorax rechts mit Spannungshinweisen. Nach rechts verlagertes Mediastinum." is accepted, and so are normal contours of mediastinum and diaphragm. A notice is enough; the shift can be missing in fixed lungs.
- **M09:** `src/chest/validation.js:23` ignores the course of the single signs. Signs marked "nicht mehr nachweisbar" must not lead to the suggestion.
- **M10:** only a tip below the carina is refused. Literature gives about 5 ± 2 cm above the carina for a neutral neck, other sources 2–6 cm; below 2 cm counts as too low. Recommended: a notice below 2 cm and above 7 cm when "regelrecht" is chosen.

**Fixed:** M08 and M10 as notices. M08 appears for a mediastinum shifted to the affected side or marked normal, and for a normal or raised diaphragm on that side; it says that the shift can be missing. If the mediastinum was not assessed, there is no notice. M09: signs that are no longer detectable no longer support the suggestion.

### M11 — Impossible locations and sides

- Head: subdural and epidural haematoma, hygroma and extra-axial mass in thalamus or basal ganglia; subarachnoid haemorrhage in the thalamus; intracerebral haemorrhage in the sulci; "Verstrichene kortikale Sulci im Hirnstamm".
- Skeleton: C1 with "Wirbelkörperfraktur" and "Deckplattenimpression"; the atlas has no vertebral body.
- Esophagram: "Zenker-Divertikel im unteren Ösophagusdrittel", "Epiphrenisches Divertikel im zervikalen Ösophagus". A Zenker diverticulum arises at the Killian triangle, an epiphrenic one in the distal 6–10 cm.
- Chest: a PICC with jugular access; by definition it is inserted peripherally.
- Sides: examination of the right wrist with "distale Radiusfraktur links"; midline shift towards the side of a subdural haematoma. Both are typical slips and deserve a notice.

"Lappenatelektase im linken Mittellappen" is already blocked correctly.

**Fixed:** the lists offer only places that fit the type of finding. A place stored earlier stays in the text, is marked "(Lokalisation prüfen)" in the list and gets a notice. For the first cervical vertebra "Atlas" can be chosen under "Sonstige Fraktur". A finding on the other side than the examined one, a midline shift towards the bleeding or mass, and a PICC with central venous access get a notice.

### M12 — Spine

- Only single vertebrae and L5/S1 can be selected. Disc and facet findings belong to a motion segment (L4/5, C5/6).
- Scoliosis can be "nach ventral" and measured "um 25 mm"; it is defined by lateral curvature with a Cobb angle of at least 10°. There is no field for the angle.
- Retrolisthesis "nach ventral" and spondylolisthesis "nach dorsal" are accepted.

**Fixed:** disc and facet findings offer motion segments (C2/3 to L5/S1, facets also C1/2), the other findings single vertebrae. Only fitting directions are offered; scoliosis and kyphosis have a field for the Cobb angle ("Skoliose L3 (linkskonvex) mit einem Cobb-Winkel von 24°."), with a notice below 10° for scoliosis. Earlier entries such as "Osteochondrose L4" stay as they are, with a notice; saved favourites stay valid.

### M13 — Aneurysm and ectasia

The builder has guideline diameters but uses them only for vessels marked normal (decision of 22 December). For the abdominal aorta the ESC guideline 2024 (section 9.2.3.1) gives "generally ≥30 mm" for an aneurysm. A notice for "Aneurysma" below or "Ektasie" at or above that value would use the numbers that are already there. No blocking: saccular aneurysms can be smaller.

**Fixed** as a notice for the abdominal aorta (30 mm, ESC 2024) and the common and internal iliac arteries (18 and 8 mm, ESVS 2024), one value per vessel without a difference by sex, as decided for the other diameters. An aneurysm treated with a stent graft is left out, because it may have shrunk.

### M14 — Further contradictions

- Head: hydrocephalus with "Altersentsprechende Weite der inneren Liquorräume" or with "Komprimierte innere Liquorräume"; diffuse swelling with "Altersentsprechendes Hirnparenchym"; brain edema with "Basale Zisternen frei"; hypodensity in the right MCA territory with "ASPECTS rechts: 10/10".
- Chest: Kerley B lines or interstitial markings with "Regelrechte pulmonale Gefäßzeichnung" and without a statement about congestion.

**Fixed:** the combinations of the head CT get a notice; "generalised" edema (no side and place, both sides, or diffuse) and diffuse swelling remove the normal CSF sentence. Kerley B lines, interstitial markings and the other signs of congestion remove "Regelrechte pulmonale Gefäßzeichnung"; Kerley B lines without a statement about congestion get a notice.

## Low priority

- **Notation:** the SVS/STS document gives type A the distal zone as an index ("type A₉"). The builder writes "A" with the zone range in front, so nothing is lost, but the notation is incomplete. Whether the indeterminate type also carries the zone could not be confirmed.
- **Directions at the foot:** "palmar" is offered for ankle, foot and tibia; "plantar" is missing.
- **Wording:** "Fraktur im Bereich Skapula" (spelling differs between list and sentence, so the inflected form is never used); "im Bereich Os pubis"; "Verkalkungen der A. basilaris beidseits" (unpaired vessel).
- **Skull base:** an isolated fracture of the petrous bone can only be written as "Kalottenfraktur … mit Beteiligung der Schädelbasis".
- **Old infarct** next to "Regelrechte Mark-Rinden-Differenzierung" without "im Übrigen".
- **Garden II** can be combined with "Varusstellung" and "nicht disloziert".
- **Carotid stenosis:** the percentage does not say how it was measured (NASCET or ECST).
- **Popliteal artery** is only covered by "Regelrechte Darstellung der Oberschenkelarterien", not named.
- **Hallux valgus:** the angle is not named (hallux valgus or intermetatarsal angle).
- **Macro `.ct`:** "CT der [[Region]] mit [[Kontrastmittelangaben]]" does not fit an unenhanced CT.

**Fixed**, in the same order:

- Type A and the indeterminate type carry the distal zone ("SVS/STS A10", "I5"). Later excerpts of the document confirm the format for both.
- "Plantar" for ankle, foot and toes, "palmar" for forearm, wrist, hand and fingers, "ventral" and "dorsal" everywhere, for the direction of displacement and the tilt. A stored "palmar" at the ankle stays in the text and gets a notice.
- Every bone that a region offers has an inflected form; a test goes through all of them. The basilar artery stands without a side ("… A. carotis interna beidseits sowie der A. basilaris").
- "Schädelbasisfraktur" is a type of its own with the part of the skull base (fossae, petrous bone, sphenoid bone, clivus).
- With an old infarct the sentence reads "Im Übrigen regelrechte Mark-Rinden-Differenzierung".
- Garden II is refused with a varus position, like the other grades that do not match the documented morphology.
- NASCET or ECST can be chosen for the extracranial internal carotid artery and the bifurcation. It is never assumed; a percentage without it gets a notice. With ECST the check of grade against percentage uses higher limits.
- "… der Oberschenkelarterien einschließlich der A. poplitea", only when it was marked as normal and only for the normal side.
- Separate fields for the hallux valgus angle and the intermetatarsal angle I/II. An angle stored before stays in the text and gets a notice.
- The macro reads "CT der [[Region]] [[nativ / nach Kontrastmittelgabe]]". Macros that were edited are not changed.

## Missing content

Not errors, but common findings that need free text: spondyloptosis (Meyerding V); thoracoabdominal aneurysm type V (Safi); lingula as a location of atelectasis; contrast enhancement in head CT with contrast; aspiration and the pharyngeal phase, Schatzki ring and webs in the esophagram; acetabulum (within the pelvis region), coccyx, cuneiforms, several carpal bones, sternum, and S1 or transitional vertebrae in the skeleton.

**Added:**

- Meyerding V (spondyloptosis) for a slip of more than 100 %, also without a measured value; a slip of more than 100 % without a grade gets a notice.
- Extent "Typ V nach Safi" for the thoracoabdominal repair. Aneurysms that were not operated on have no extent in the builder, as before.
- Lingula as a location of atelectasis, on the left only.
- Contrast enhancement in head CT, offered only for an examination with contrast, and as a property of a mass. "Keine pathologische Kontrastmittelaufnahme" is now part of the normal preset of a contrast CT, and the summary for a normal contrast CT requires it.
- Pharyngeal phase, penetration and aspiration, with a mode of their own. Outside this mode the normal preset does not mention them, because a plain esophagram does not always assess the pharynx. The penetration-aspiration scale is not calculated.
- Schatzki ring and web as special forms of a stenosis, without a required grade.
- Acetabulum and coccyx in the pelvis region, the three cuneiforms, all carpal bones, and the sternum as a region with manubrium, body and xiphoid process.
- S1 as a vertebra, transitional vertebrae with the Castellvi type, and the levels L6, L5/6, L6/S1 and S1/2, which ask for a documented transitional vertebra.

Every new finding was compared with every normal sentence (test matrix), every new notice has an example with and one without it, and favourites saved before stay valid.

## Checked and found correct

- Garden, Weber and Meyerding I–IV accept only matching findings; the limits 25/50/75/100 % are right.
- Stanford, TEM and the B notation of SVS/STS, including retrograde dissection (entry zone 3, extent from zone 0: Stanford A, SVS/STS B0,9), and intramural haematoma and penetrating ulcer without a dissection class.
- Stenosis grades and percentages that contradict each other are refused; an aortic prosthesis on a vessel marked normal is refused.
- Structures that were not assessed never appear as normal. Collaterals and distal refilling appear only when entered.
- Endoleak types, growth of the sac from 5 mm, crossed pairs left/right, and shared vessels between regions.
- ASPECTS counts ten regions per side and subtracts correctly. A normal unenhanced head CT keeps the note that early ischemia cannot be ruled out.
- The middle lobe is accepted only on the right; heart size on supine films is worded cautiously; water-soluble or barium contrast is checked when a leak is documented.
- The instructions to AI models forbid invented findings and ask for a check of side, anatomy and units.
- The tested examples of the measurement comparison with another side, lobe, liver segment, spinal level or aortic section formed no pair.

## Limits of this audit

- No real reports and no images were used. How often these combinations occur in practice is unknown.
- The full text of the SVS/STS document and of several guidelines was not accessible from the audit environment. Those points rest on excerpts from search results and are marked above.
- Tests: the code is unchanged since the last full run (61 of 61 engine and browser scripts, 5 of 5 desktop scripts). None of them covered the findings above; the fixes added their own (see there).

## Recommended order

1. M01, M02 and M03 — wrong statements that can be transferred without a notice.
2. M04 — tighten the measurement comparison.
3. M05 to M09 — one shared table "finding removes normal sentence" per builder, checked by a test that combines every normal sentence with every finding.
4. M10 to M14 as notices, never as blocks, in line with the decision for the diameters.

## Sources

- ESC 2024, peripheral arterial and aortic diseases: [doi 10.1093/eurheartj/ehae179](https://doi.org/10.1093/eurheartj/ehae179), sections 9.2.1.1 and 9.2.3.1 (read in full text)
- SVS/STS reporting standards for type B aortic dissections 2020: [doi 10.1016/j.jvs.2019.11.013](https://doi.org/10.1016/j.jvs.2019.11.013) (excerpts)
- Position of the endotracheal tube: [PMC8455772](https://pmc.ncbi.nlm.nih.gov/articles/PMC8455772), [PMC29036](https://pmc.ncbi.nlm.nih.gov/articles/PMC29036), [Radiopaedia](https://www.radiopaedia.org/articles/chest-x-ray-et-tube-position-summary) (excerpts)
- Meyerding: [PMC7170696](https://pmc.ncbi.nlm.nih.gov/articles/PMC7170696/); Garden: [Radiopaedia](https://radiopaedia.org/articles/garden-classification) (excerpts)
- Scoliosis: [SOSORT guideline, PMC1479370](https://pmc.ncbi.nlm.nih.gov/articles/PMC1479370), [American Family Physician 2014](https://www.aafp.org/pubs/afp/issues/2014/0201/p193.html) (excerpts)
- Thoracoabdominal aneurysms, Crawford and Safi: [Radiopaedia](https://radiopaedia.org/articles/crawford-classification) (excerpts)
- Esophageal strictures: dysphagia from a lumen of 13 mm downwards ([StatPearls NBK542209](https://www.ncbi.nlm.nih.gov/books/NBK542209/)), simple strictures shorter than 2 cm ([PMC8079876](https://pmc.ncbi.nlm.nih.gov/articles/PMC8079876)) (excerpts, added with the fixes)
- Esophageal diverticula: [StatPearls NBK532858](https://www.ncbi.nlm.nih.gov/books/NBK532858/), [MSD Manual](https://www.msdmanuals.com/professional/gastrointestinal-disorders/esophageal-and-swallowing-disorders/esophageal-diverticula) (excerpts)
- Transitional vertebrae: [AJNR 2010, doi 10.3174/ajnr.A2036](https://doi.org/10.3174/ajnr.A2036), [PMC4229381](https://pmc.ncbi.nlm.nih.gov/articles/PMC4229381) (excerpts, added with the missing content)
- Penetration and aspiration: [Rosenbek 1996, doi 10.1007/BF00417897](https://doi.org/10.1007/BF00417897); Schatzki ring and webs: [Radiopaedia](https://radiopaedia.org/articles/5678), [StatPearls NBK539771](https://www.ncbi.nlm.nih.gov/books/NBK539771/), [PMC6639862](https://pmc.ncbi.nlm.nih.gov/articles/PMC6639862) (excerpts, added with the missing content)
- Limb runoff, target arterial path in GLASS: [PMC8365864](https://pmc.ncbi.nlm.nih.gov/articles/PMC8365864) (excerpts)
