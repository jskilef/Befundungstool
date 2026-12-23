# CT Schädel, Röntgen-Skelett und Breischluck

Die drei Untersuchungen sind in Radnotes vorhandenes **Baukasten-Dropdown** integriert. Sie verwenden die bestehenden `ExamComponents`, Theme-Variablen, Formularstile, Editorfelder, Makros, Kopierfunktionen, Fixierungen und die gemeinsame Entwurfsspeicherung. Es gibt keine zweite Anwendung, neue Laufzeitabhängigkeit oder externe KI-Anfrage.

## Dateien und gemeinsame Komponenten

| Datei | Verantwortung |
| --- | --- |
| `schema.js` | Auswahl-, Seiten-, Schweregrad-, Lokalisation-, Messwert-, Verlaufs- und wiederholbare Eingabedefinitionen |
| `registry.js` | Gemeinsame Auswahl aller fünf Baukästen sowie Definitionen und Ausgabeformen der drei neuen Untersuchungen |
| `preview.js` | Gemeinsame Vorschau-Synchronisierung für Thorax, MR-Angiographie und die drei neuen Module |
| `head-definition.js` | CCT-Kategorien, Modi, ASPECTS-Regionen, Parameter und Schnellwahlen |
| `skeleton-definition.js` | 22 Regionen, regionsabhängige Projektionen/Knochen/Befunde, Frakturmasken und Segmente |
| `esophagram-definition.js` | Routine, Schluckakt, Achalasie und fünf postoperative Modi, einschließlich Operationsanatomie |
| `state.js` | Schema-basierte Wiederherstellung, Status, Regionswechsel, strukturierte Schnellwahlen und Favoritenauswahl |
| `validation.js` | Gemeinsame und untersuchungsspezifische medizinische Plausibilität, Messwerte und ASPECTS |
| `contradictions.js` | Eine Tabelle je Untersuchung: welcher Befund welchen Normalsatz verdrängt oder kürzt |
| `text.js` | Gemeinsame Sprachhelfer, Seiten, Ausprägung, Aufzählungen und Verlauf |
| `head-generator.js` | Deterministische CCT-Formulierungen und Prioritäten |
| `skeleton-generator.js` | Deterministische regionale Skelettformulierungen und Klassifikationen |
| `esophagram-generator.js` | Deterministische Passage-, Morphologie- und postoperative Formulierungen |
| `generator.js` | Ausgabeform, Stil, Qualitäts-/Vergleichsangaben, Gruppierung, Vorschau und Versionsschutz |
| `ui.js` | Gemeinsame Befundauswahl links, bearbeitbare Vorschau rechts, Favoriten und Übernahmedialog |
| `persistence.js` | Validierte persönliche Favoriten, Konfigurationsimport und Konfliktkopien |
| `types.d.ts` | Typverträge für Status, Messwerte, Vorschau und Untersuchungszustände |
| `styles.css` | Kleine Ergänzungen zu den wiederverwendeten Thorax-Stilen |

`chest/generator.js` und `mra/engine.js` verwenden ebenfalls die gemeinsame Vorschau-Synchronisierung; die bestehenden klinischen Generatoren bleiben erhalten. `src/editor.html` enthält die Adapter für Dropdown, Rückgängig, Entwurf, Einstellungen und die geschützte Übernahme. `writeReportFields` wird gemeinsam von Thorax, MR-Angiographie und den neuen Modulen verwendet. `scripts/build.cjs` bettet sämtliche Quellen in die eigenständig nutzbare `index.html` ein. `settings/config.js` erweitert den bisherigen Konfigurationsexport um Favoriten und Einstellungen aller drei Untersuchungen.

## Datenmodell

Ein Untersuchungszustand enthält `version`, `examinationId`, `mode`, `reportStructure`, `style`, `context`, `findings`, `comparison`, `regionCache`, `preview` und `lastTransfer`.

- `examinationId`: `ct_head_native`, `xray_skeleton` oder `esophagram`. Beim CCT wird eine kontrastmittelgestützte Untersuchung bzw. Verlaufskontrolle zusätzlich in `context.examination` dokumentiert.
- `reportStructure`: CCT und Breischluck `separate`, Skelett `combined`.
- Jede Kategorie beginnt mit `status: "pending"`. Weitere Status sind `normal`, `abnormal` und `limited`. Nicht beurteilte Kategorien erzeugen keine Normalformulierungen.
- Klinische Felder sind über ein gemeinsames Schema definiert. Wiederholbare Blutungen, Infarkte, Frakturen, Läsionen, Implantate, Stenosen und Divertikel liegen in `items`. Für sie sind unabhängige Verlaufsangaben möglich.
- Messwerte bleiben Eingabezeichenketten, bis Zahlenformat und Wertebereich geprüft wurden. Eine leere Zeichenkette bedeutet „nicht dokumentiert“; fehlende Maße werden nicht ergänzt.
- `comparison` enthält Verfügbarkeit und optionales Datum. Verlaufsangaben ohne Voruntersuchung werden blockiert. Beim Deaktivieren des Vergleichs werden die zugehörigen Verläufe entfernt.
- Skelettbefunde werden je Region in `regionCache` getrennt erhalten. Nur die aktuell ausgewählte Region wird generiert und übernommen.
- `preview` hält manuelle Texte, letzte Generierung, Änderungsstatus, automatische Aktualisierung und die vorherige Fassung getrennt.

Die JavaScript-Implementierung validiert den Zustand zur Laufzeit anhand der Definitionen und übernimmt ausschließlich bekannte Felder und Auswahlwerte. Die Typverträge ergänzen diese Prüfungen ohne einen neuen Build-Schritt oder eine TypeScript-Laufzeit einzuführen.

## CT Schädel

**Modi:** Routine, Trauma, Stroke, Verlauf. Die klinischen Fragestellungen Trauma, Ischämie und Verlauf setzen den passenden Schwerpunkt. Der Modus ordnet Kategorien, öffnet relevante Bereiche und bietet passende Schnellzugriffe. Ein Wechsel entfernt keine Befunde. Im Verlaufsmodus stehen bereits erfasste Pathologien vorn.

**Kategorien:** Hirnparenchym; Blutungen; Ischämie/Infarkte; ASPECTS; Liquorräume/Masseneffekt; Raumforderungen; Kontrastmittelaufnahme; Kalotte/Schädelbasis; Nasennebenhöhlen/Mastoide; extraaxiale Flüssigkeitsansammlungen; Gefäßverkalkungen.

Blutungen können unabhängig mit Typ, Seite, Lokalisation, frei eingebbarer Ausdehnung, Alter/Dichte, Masseneffekt, Ventrikelkompression, Verlagerung und Herniationszeichen beschrieben werden. Bei intrazerebralen Blutungen stehen Ödem und Ventrikeleinbruch zur Verfügung. Eine Dichteangabe ohne Blutungstyp erzeugt keine Blutungsdiagnose.

ASPECTS erfasst C, L, IC, I und M1–M6 getrennt rechts und links. Erst zehn als unauffällig oder frühischämisch bewertete Regionen einer Hemisphäre erlauben einen Zahlenwert. Nicht beurteilte oder eingeschränkt beurteilbare Regionen verhindern die numerische Ausgabe. Frühe Veränderungen und ihre Regionen werden benannt; der Wert ist `10 − betroffene Regionen`. Frühischämische Angaben verdrängen widersprechende Normalformulierungen. Ein natives CT wird nicht als sicherer Ausschluss einer Frühischämie formuliert.

Die Kategorie „Kontrastmittelaufnahme“ gibt es nur bei „CT Schädel mit Kontrastmittel“: parenchymal (ringförmig, nodulär, gyral, fleckig), leptomeningeal, pachymeningeal oder ependymal, mit Seite und Lokalisation. Der Normalbefund ergänzt dann „Keine pathologische Kontrastmittelaufnahme.“; die Aussage „Kein Nachweis einer akuten intrakraniellen Pathologie im kontrastmittelgestützten CT“ setzt diese Beurteilung voraus. Eine ringförmige oder noduläre Aufnahme verdrängt „Keine raumfordernde Läsion“, weil der Herd dort gesondert zu dokumentieren ist. Raumforderungen haben ein eigenes Feld (keine, homogen, inhomogen, randständig); nimmt eine Raumforderung Kontrastmittel auf, lautet der Normalsatz „Im Übrigen keine pathologische Kontrastmittelaufnahme.“ Wird die Untersuchung nachträglich auf nativ gestellt, entfällt der Normalsatz, ein dokumentierter Befund bleibt mit Hinweis stehen. Eine Verlaufskontrolle mit Kontrastmittel wird als „CT Schädel mit Kontrastmittel“ mit Voruntersuchung erfasst.

Eine Schädelbasisfraktur ist ein eigener Befundtyp mit Abschnitt (Schädelgruben, Felsenbein, Keilbein, Clivus); „Kalottenfraktur … mit Beteiligung der Schädelbasis“ bleibt für Frakturen der Kalotte. Bei einem alten Infarkt lautet der Normalsatz „Im Übrigen regelrechte Mark-Rinden-Differenzierung“. Die Seite der Gefäßverkalkungen gilt für die paarigen Gefäße; die A. basilaris steht immer ohne Seite.

Raumfordernde Blutungen (raumfordernde Wirkung, Ventrikelkompression, Herniation oder Mittellinienverlagerung) verdrängen den normalen Liquorbefund wie Tumoren; statt „Keine raumfordernde Läsion“ steht dann „Keine weitere raumfordernde Läsion“, und ein Hinweis bittet, Mittellinie und Zisternen bei Bedarf gesondert zu dokumentieren. Bei einem Befund in den basalen Zisternen entfällt nur „Basale Zisternen frei“. Weitere Regeln verhindern widersprechende Verlagerungsrichtungen, fehlende Richtungs-/Größenangaben und Kombinationen aus fehlendem Masseneffekt mit Shift, Kompression oder Herniation. Drei Größen einer Raumforderung werden nur gemeinsam ausgegeben; aus Dichte/Verkalkungen wird keine Ätiologie abgeleitet. Ein dokumentierter altersentsprechender Volumenverlust ist eine ausdrückliche Auswahl.

Lokalisationen werden nur angeboten, wenn der Befundtyp dort liegen kann (`placeFits`), z. B. kein Subduralhämatom im Thalamus. Hinweise ohne Sperre gibt es für früher gespeicherte unpassende Lokalisationen, eine Mittellinienverlagerung zur Seite der Blutung oder Raumforderung, einen Hydrozephalus bei altersentsprechenden oder komprimierten inneren Liquorräumen, „Altersentsprechend“ neben Ödem oder Schwellung sowie ASPECTS 10/10 neben einem Infarktzeichen im gleichseitigen Mediastromgebiet. Ein generalisiertes Hirnödem (ohne Seite und Lokalisation, beidseits oder diffus) und eine diffuse Hirnschwellung verdrängen den normalen Liquorbefund.

## Röntgen-Skelett

**Regionen:** Schädel, HWS, BWS, LWS, Becken, Hüfte, Femur, Knie, Unterschenkel, Sprunggelenk, Fuß, Zehen, Schulter, Klavikula, Humerus, Ellenbogen, Unterarm, Handgelenk, Hand, Finger, Rippen und Sternum. Das sind 22 Auswahlmöglichkeiten einschließlich der drei getrennten Wirbelsäulenregionen.

**Grundkategorien:** Knochenstruktur, Frakturen, Stellung, Gelenkspalt, Degeneration, Weichteile, regionale Besonderheiten, Wirbelsäulensegmente sowie Implantate. Gelenkspaltformulierungen werden auf passende Regionen begrenzt; die normale Hüftartikulation und Wirbelkörperstellung haben eigene Formulierungen.

**Regionale Masken:** distaler Radius mit Abkippung, Verkürzung, Gelenkbeteiligung und Ulnastyloid; proximaler Humerus mit betroffenen Anteilen; Schenkelhals; pertrochantäre Fraktur; Patella/Tibiakopf/distales Femur; Knöchelfrakturen; Wirbelkörper mit Plattenimpression, Keilform, Höhe und Hinterkante. Mehrere Frakturen und Implantate sind möglich. Unter „Sonstige Fraktur“ stehen alle Handwurzelknochen (Handgelenk, Hand), die Ossa cuneiformia (Fuß), Acetabulum und Os coccygis (Becken) sowie Manubrium, Corpus und Processus xiphoideus (Sternum). Schädel, Wirbelsäule, Becken und Sternum haben keine Untersuchungsseite; bei einer Fraktur eines paarigen Beckenknochens ohne Seite erscheint ein Hinweis.

Anatomiespezifische Befunde umfassen die geforderten Arthrosen, Luxationen, Patellastellungen, Chondrokalzinose, Fußdeformitäten, Erosionen, Amputationen und degenerativen Wirbelsäulenveränderungen. Bei Amputation sind Strahl und Höhe erforderlich. HWS-, BWS- und LWS-Segmente werden regionsabhängig angeboten: Bewegungssegmente (z. B. L4/5) für Osteochondrose und Spondylarthrose, einzelne Wirbel für Höhenminderung und Keilwirbel; L5/S1 gehört zur LWS, S1 auch als einzelner Wirbel. Übergangswirbel (BWS, LWS) werden als Sakralisation von L5, Lumbalisation von S1, lumbosakral ohne nähere Zuordnung oder thorakolumbal erfasst, optional mit dem Querfortsatz nach Castellvi I–IV; die Seite ergibt den Zusatz a oder b. Der Text beschreibt die Morphologie und nennt die Klasse danach. L6, L5/6, L6/S1 und S1/2 sind für diese Fälle wählbar; ohne dokumentierten Übergangswirbel erscheint ein Hinweis. Angeboten werden nur passende Richtungen (Spondylolisthesis nach ventral, Retrolisthesis nach dorsal, Skoliose rechts- oder linkskonvex). Skoliose und Kyphose haben ein Feld für den Cobb-Winkel; unter 10° erscheint bei der Skoliose ein Hinweis. Früher gespeicherte Angaben bleiben im Text und in den Favoriten erhalten und werden in der Liste mit „(Lokalisation prüfen)“ bzw. „(Angabe prüfen)“ gekennzeichnet.

Dislokationsrichtung und Abkippung richten sich nach der Region: palmar an Unterarm, Handgelenk, Hand und Fingern, plantar an Sprunggelenk, Fuß und Zehen, sonst dorsal und ventral. Beim Hallux valgus werden Hallux-valgus-Winkel und Intermetatarsalwinkel I/II getrennt erfasst; ein früher gespeicherter Winkel ohne Art bleibt mit Hinweis im Text.

**Klassifikationen:** Garden II setzt eine Fraktur ohne Dislokation und ohne Varusstellung voraus. Garden wird nur bei sicher beurteilbarer Schenkelhalsfraktur und passender Vollständigkeit, Impaktion/Stellung bzw. Dislokation/Fragmentkontakt ausgegeben. Weber verlangt eine passende Fibulafrakturhöhe relativ zur Syndesmose und bestätigte Beurteilbarkeit. Meyerding verlangt sicher beurteiltes ventrales Gleiten und die passende dokumentierte prozentuale Gleitstrecke; Grad V (Spondyloptose) steht für mehr als 100 % und ist auch ohne Messwert möglich. Eine Gleitstrecke über 100 % ohne Grad ergibt einen Hinweis. Keine Klasse wird allein aus Region oder Frakturvorhandensein errechnet.

Frakturausschluss und periprothetische Fraktur werden als Konflikt erkannt. Pathologische Stellung, Fraktur, Gelenkspaltverschmälerung oder Degeneration verdrängen die entsprechenden Normaltexte. Zur pathologischen Stellung zählen auch Inkongruenz der Sprunggelenkgabel, Verdacht auf Syndesmosenverletzung, Hallux valgus, Patellahoch- und -tiefstand, Humeruskopfhochstand und eine kyphotische Fehlstellung bei Wirbelkörperfraktur; „Keine Luxation“ bleibt dabei stehen. Gelenkersatz, ausgeprägte Arthrose und Luxation verdrängen den normalen Gelenkspalt, Erosionen, Implantatkomplikationen und Wirbelkörperdeformierungen die normale Knochenstruktur, eine Kalktendinopathie die unauffälligen Weichteile. Hinweise ohne Sperre: Befund auf der nicht untersuchten Seite, Gelenkersatz und Arthrose desselben Gelenks auf derselben Seite, Wirbelkörperfraktur C1 (dafür gibt es den Knochen „Atlas“). Materiallage behauptet keine mechanische Stabilität; Konsolidierung wird nur im dokumentierten Umfang beschrieben. Osteomyelitisverdächtige Merkmale ergeben keine gesicherte infektiöse Diagnose.

## Breischluck / Ösophaguspassage

**Modi:** Routine, Schluckakt mit pharyngealer Phase, Achalasie, POEM, Z-POEM, Fundoplikatio, Ösophagektomie und sonstige postoperative Kontrolle. Die Moduswahl setzt keine Pathologien voraus; sie ordnet Kategorien und zeigt passende postoperative Felder. Die Merkmale anderer Modi bleiben gespeichert.

**Kategorien:** Pharyngeale Phase, Penetration/Aspiration, Morphologie, Motilität/Passage, Stenosen mit Ringen und Membranen, Divertikel, Hernien, Reflux, Achalasie-Merkmale, postoperative Anatomie und Extravasation. Kontrastmittel, Position und Aufnahmetechnik können optional beschrieben werden.

Pharyngeale Phase (Schluckreflex, Leaking, Larynxelevation, Pharynxkontraktion, oberer Ösophagussphinkter, Residuen) und Penetration/Aspiration (Zeitpunkt, Konsistenz, Hustenreaktion; ohne Husten „stille Aspiration“) sind in jedem Modus wählbar. Zum Normalbefund gehören sie nur im Modus „Schluckakt mit pharyngealer Phase“: Ein Breischluck ohne Beurteilung des Pharynx sagt darüber nichts aus. Eine Penetration oder Aspiration und eine Passagestörung am pharyngoösophagealen Übergang verdrängen den Normalsatz zur pharyngealen Phase; eine unvollständige Öffnung des oberen Sphinkters oder ein prominenter M. cricopharyngeus kürzt den Passagesatz wie jede Einengung. Eine Penetrations-Aspirations-Skala wird nicht berechnet.

Schatzki-Ring und Membran (Web) sind besondere Formen im Eintrag „Stenose“; der Grad ist dabei freiwillig. Der Schatzki-Ring steht ohne weitere Angabe am gastroösophagealen Übergang. Hinweise ohne Sperre: unpassende Lokalisation, „langstreckig“ oder mehr als 5 mm Länge.

POEM betont den gastroösophagealen, Z-POEM den pharyngoösophagealen Übergang und residuelle Divertikel. Nach Fundoplikatio ist die Manschettenkonfiguration verfügbar. Nach Ösophagektomie stehen Anastomose, Konduit, Pyloruspassage und Entleerung zur Verfügung. Ein Magenhochzug wird nur nach ausdrücklicher Dokumentation beschrieben.

Eine Achalasieinterpretation wird erst nach Bestätigung und dokumentierter Kombination aus Dilatation, distaler spitzer Einengung und verzögertem Übertritt ausgegeben. Eine isolierte Passagestörung genügt nicht. Fehlender beobachteter Reflux gilt ausschließlich für die durchgeführte Untersuchung. Extravasation ist nachweisbar, fraglich, nicht sicher beurteilbar oder ausdrücklich nicht nachweisbar; fehlender Nachweis wird nicht aus einem Operationsmodus abgeleitet. Gegensätzliche Passageangaben oder Stenoseformen werden blockiert bzw. Normalformulierungen angepasst.

Jede Einengung, eine Dilatation und eine Kontrastmittelretention im Divertikel kürzen „Regelrechte Ösophagusmotilität und ungehinderte Kontrastmittelpassage in den Magen“ auf „Regelrechte Ösophagusmotilität“; bei einer dokumentierten Passagestörung entfällt der Satz ganz. Nach einer Operation entfällt bei einer Einengung am operierten Übergang auch der Satz zur dortigen Passage. Hinweise ohne Sperre: hochgradige Stenose mit einem Lumen über 13 mm, „kurzstreckig“ über bzw. „langstreckig“ unter 2 cm, unpassende Divertikellokalisation, widersprüchliche Angaben zu Retention und Entleerung.

## Normalsätze und widersprechende Befunde

`contradictions.js` enthält je Untersuchung eine Tabelle: Kategorie des Normalsatzes, Bedingung und gegebenenfalls der Rest des Satzes (`keep`). Generator und Hinweis lesen dieselbe Tabelle. Gibt die Bedingung einen Text zurück, nennt ein Hinweis den entfallenen oder gekürzten Satz und den Befund, z. B. „Knochenstruktur: Normaltext entfällt (Erosionen).“ Nicht mehr nachweisbare Befunde verdrängen nichts.

Favoriten aus älteren Versionen kennen später ergänzte Felder und Kategorien nicht; `persistence.js` liest ein fehlendes Feld als leer und eine fehlende Kategorie als „nicht beurteilt“.

Neue Befunde oder Auswahlmöglichkeiten brauchen einen Eintrag in `tests/engine/normal-sentences.cjs`. Der Test kombiniert jeden Normalsatz mit jedem auswählbaren Befund und schlägt fehl, bis entschieden ist, ob beide zusammenpassen.

## Vorschau, Favoriten und Übernahme

Kurz, Standard und Ausführlich verwenden denselben strukturierten Zustand. Kurz lässt bei Pathologien entbehrliche Normaltexte weg und erhält relevante Negativa. Standard liefert kompakte vollständige Sätze. Ausführlich ordnet alle tatsächlich beurteilten Inhalte ihren anatomischen Kategorien zu. Kein Stil ergänzt nicht erfasste Befunde.

Unveränderte automatische Vorschauen folgen den Eingaben. Sobald der Anwender einen Vorschautext bearbeitet, bleibt er bei Strukturänderungen bestehen; eine Änderungsanzeige sperrt die Übernahme bis zum Abgleich. **Neu generieren** sichert die bisherige Fassung, die anschließend wiederherstellbar ist. Bereits übernommene Editor-Texte werden nie live überschrieben.

**In RadNote übernehmen** verwendet bei vorhandenen Zieltexten einen Dialog mit Anhängen, Ersetzen und Abbrechen. Fixierungen werden vor Änderungen sämtlicher Zielfelder geprüft. CCT und Breischluck befüllen Befund und Beurteilung; Skelett befüllt nur Befund und wählt die Ein-Textfeld-Vorlage. Eine bestehende separate Beurteilung bleibt dabei erhalten und wird in der Skelettvorlage ausgeblendet.

Persönliche Favoriten speichern strukturierte Merkmale, Region und Modus. Sie enthalten keine Editor-Patientenzuordnung, keine manuelle Vorschau und keine Vergleichsdaten oder Verläufe. Erfasste strukturierte Freitexte sind Bestandteil der Merkmalsauswahl. Favoriten werden lokal unter `radnote-builder-favorites-v1` und gemeinsam mit den übrigen Bibliotheken im Konfigurationsformat v2 gesichert. Bestehende v1-Konfigurationsdateien und reine Makrodateien bleiben ladbar. Befundstil und automatische Vorschau werden pro Modul auch ohne Befundentwurf gespeichert.

## Tests

`tests/builders-engine.cjs` prüft 48 Regel- und Modellkonstellationen: Normalbefunde, Blutungen, Mikroangiopathie, Infarkte, Hydrozephalus, Raumforderungen, Shift, ASPECTS, alle regionalen Frakturmasken, Arthrosen, Klassifikationen, Implantate, Osteomyelitisverdacht, Wirbelsäule, Reflux, Achalasie, postoperative Modi, Divertikel, Extravasation, Vergleich, Stile, manuelle Vorschau, Favoriten und Konfigurationsvalidierung.

`tests/engine/normal-sentences.cjs` prüft jeden Normalsatz gegen jeden auswählbaren Befund der anderen Kategorien (gut 600 Angaben). `tests/engine/plausibility-notices.cjs` prüft die Hinweise aller fünf Baukästen, jeweils mit einem Beispiel mit und einem ohne Hinweis.

`tests/builders-ui.cjs` prüft die tatsächliche Bedienung aller drei Module: Dropdown, Modi/Schnellzugriffe, ASPECTS, kontextabhängige Masken, manuelle Vorschau und Wiederherstellung, geschützte Übernahme/Abbruch, regionalen Zustand, Vergleich, Undo, neue Berichte, Entwürfe nach Neuladen, Favoritenübertragung in einen frischen Browser sowie mobile Dunkeldarstellung. `npm test` enthält zusätzlich sämtliche bisherigen Thorax-, MRA-, Konfigurations- und Editor-Regressionen.

## Grenzen und Erweiterung

- ASPECTS unterstützt die zehn supratentoriellen Standardregionen; pc-ASPECTS und automatische Bildauswertung sind nicht enthalten.
- Es wird jeweils eine aktive Skelettregion generiert. Andere erfasste Regionen bleiben erhalten und können getrennt angehängt werden.
- Garden, Weber und Meyerding sind dokumentierte, bedingte Ausgaben; eine automatische Frakturklassifikation oder Bildmessung findet nicht statt.
- Die regelbasierte Formulierung ersetzt keine fachliche Prüfung. Die Tests prüfen Softwareverhalten und dokumentierte Textregeln; eine klinische Validierung wird damit nicht behauptet.
- Neue Untersuchungen können Definition, Generator und Registry-Eintrag ergänzen. Felddefinitionen und regionale Erweiterungen sind von Textlogik und UI getrennt. Zusätzliche Frakturklassifikationen benötigen explizite Kriterien und entsprechende Tests.
