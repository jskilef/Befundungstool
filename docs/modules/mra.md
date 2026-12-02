# Arterielles MR-/CT-Angiographie-Modul

Ein Baukasten für beide Modalitäten. `state.modality` (`mra` Standard, `cta`) wählt Titel, die Untersuchungsbezeichnung bei der Übernahme („MR angiography“ / „CT angiography“) und modalitätsspezifische Optionen. Anatomie, Regeln und Formulierungen sind modalitätsneutral; ohne modalitätsspezifische Angaben sind die Texte identisch. Entwürfe ohne Modalität laden als MRA. Zurücksetzen und „Neuer Befund“ behalten die gewählte Modalität. Intern bleibt die Kennung `mra` (Zustand, Entwürfe, Funktionsschalter).

CT-spezifisch pro Läsion: Plaque (verkalkt, gemischt, nicht verkalkt) und „Stenosegrad durch Verkalkung eingeschränkt (Blooming)“. Die Plaque steht als eigener Satz im Befund („Gemischte Plaque im Bereich der …“), ohne Ursachenzuschreibung zur Stenose. Die Einschränkung steht in der Klammer des Stenosesatzes und der Beurteilung („geschätzte Lumeneinengung 75 %, Graduierung durch Verkalkung eingeschränkt“); ohne Grad lautet sie „Stenosegrad der … wegen Verkalkung nicht sicher bestimmbar.“ Eine Plaque ohne Stenose erscheint in der Beurteilung kurz („Verkalkte Plaque der … ohne Stenose.“). Bei MRA werden diese Felder nur angezeigt, solange ein Wert gesetzt ist; solche Werte bleiben erhalten und sperren die Übernahme, bis sie entfernt oder die Modalität geändert wird.

## Architektur

- `anatomy.js`: unabhängige Definitionen der 12 Regionen und 101 Gefäßabschnitte. Jeder Abschnitt hat eine stabile ID, eine Basis-ID, Seite, Regionszuordnungen und eine explizite Genitivform. `selectedVessels` arbeitet ausschließlich mit den ausgewählten Regionen; `groups` verhindert doppelte Zeilen und stellt bei beidseitiger Auswahl die oberen Extremitäten gemeinsam dar.
- `engine.js`: untersuchungsspezifische Konfiguration (`arterial-mra`), versioniertes Zustandsmodell, Validierung und reine deutsche Textgenerierung. Kein DOM, keine Speicherung und keine Netzwerkanfragen. Die Anatomiedaten sind für spätere CTA-/Venographie-Module wiederverwendbar; Befundoptionen und Textregeln müssen dafür gesondert konfiguriert werden.
- `ui.js`: Regionsauswahl, Gefäßmatrix, Status, Läsionsdetails und bearbeitbare Vorschau. Der Adapter erhält vom Editor Funktionen für Zustandszugriff, Aktualisierung, Kopieren und Textübernahme.
- `styles.css`: kompakte Oberfläche mit Rechts-links-Matrix und responsiven Detailfeldern.
- `theme.css`: gemeinsame Variablen für Hell/Dunkel/System, einschließlich des bestehenden Editors.
- `src/core/editor.js`: Editor mit schmaler MRA-Integration. `reportState`, lokale Entwürfe und Rückgängig enthalten auch `mraState`.
- `scripts/build.cjs`: bettet die Module in `dist/befundungstool.html` ein. Die veröffentlichte Datei bleibt vollständig eigenständig und ohne Laufzeitabhängigkeiten.

Änderungen in `src/` vornehmen und mit `npm run build` erzeugen; die generierte Datei nie direkt bearbeiten.

## Dokumentationsregeln

Die Auswahl einer Region bietet ihre Gefäße an und setzt keine Normalbefunde. Jeder Gefäßabschnitt beginnt mit `pending`. `normal`, `variant`, `abnormal` und `unassessable` werden nur ausdrücklich gesetzt. Der Textgenerator filtert immer erneut nach der aktuellen Regionsauswahl; abgewählte Gefäße bleiben zum späteren Wiederaufnehmen im Entwurf, erscheinen aber nicht im Text.

Unauffällige Abschnitte werden zusammengefasst, wenn jeder abgedeckte Abschnitt ausdrücklich beurteilt wurde: „Regelrechte Darstellung der Beckenarterien.“ Abgedeckt ist die ganze Region, intrakraniell ersatzweise nur die nicht optionalen Abschnitte („der großen intrakraniellen Arterien“, beurteilte optionale Äste folgen mit „sowie“), oder bei Regionen ohne unpaarige Abschnitte eine einzelne Seite („der Oberschenkelarterien rechts“). Enthält der abgedeckte Bereich Befunde, Normvarianten oder nicht beurteilbare Abschnitte, lautet die Aussage „Im Übrigen regelrechte Darstellung …“ und steht am Ende des Regionsabsatzes. Ist auch nur ein abgedeckter Abschnitt offen oder widersprüchlich (unauffällig mit reduziertem/fehlendem Abstrom), werden die unauffälligen Abschnitte wie bisher einzeln genannt. Die Sammelbezeichnungen stehen in `anatomy.js` (`genitive`, `majorGenitive`).

Optionale Abschnitte (z. B. Aortenwurzel und akzessorische Nierenarterien) müssen zunächst einzeln beurteilt werden und werden bei einer pauschalen Normalmarkierung nicht automatisch eingeschlossen.

Normvarianten haben einen eigenen Status (`variant`, Schaltfläche „~“) mit Art (Hypoplasie, Aplasie, Fenestrierung, Doppelung, Abgangs-, Verlaufs- oder sonstige Normvariante), optionaler Beschreibung und optionalem Durchmesser. Sie werden nie automatisch aus Pathologien abgeleitet: „Hypoplasie“ in der Läsionsliste bleibt für pathologische Fälle (z. B. hypoplastische Aorta) und wird weiterhin als Pathologie berichtet. Im Befund steht die Variante mit „(Normvariante)“; gleiche Varianten beider Seiten werden mit „beidseits“ zusammengefasst. In der Beurteilung folgt sie der pathologischen bzw. negativen Aussage und ersetzt diese nie („Kein pathologischer Gefäßbefund … Hypoplasie … (Normvariante).“). „Alle unauffällig“ und „Region unauffällig“ behalten dokumentierte Normvarianten. Eine Normvariante ohne Art und Beschreibung sowie eine sonstige Normvariante ohne Freitext sperren die Übernahme. Für die Abstromzahl zählt eine Normvariante nicht als Abstromangabe.

Die Lage einer Läsion wird als Adjektiv in den Gefäßnamen eingefügt („Hochgradige Stenose der proximalen extrakraniellen A. carotis interna links“, „des distalen M1-Segments“), nicht als verschachtelter Abschnitt. Abgänge und Karotisbifurkation (`sectionPosition`) haben keinen eigenen proximalen/distalen Verlauf und behalten „des proximalen Abschnitts des Abgangs …“.

Stents und Stentgrafts werden am behandelten Gefäß unter „Pathologisch“ dokumentiert (bis zu 10 pro Abschnitt, beide Modalitäten): Art, Lage, Durchgängigkeit (regelrecht durchgängig, Restenose mit optionalem Grad, verschlossen, Lumen nicht beurteilbar) und Zusatz. Befund: „Hochgradige In-Stent-Restenose im Bereich der distalen A. femoralis superficialis links: Intimahyperplasie.“; die Beurteilung lässt den Zusatz weg. Sortierung: Verschluss vor Restenose nach Grad; ein durchgängiger Stent folgt den pathologischen Befunden, verhindert aber die Aussage „Kein pathologischer Gefäßbefund“. Ohne angegebene Durchgängigkeit ist die Übernahme gesperrt. Die beim Wechsel auf „Pathologisch“ angelegte leere Läsion wird neben einem Stent ignoriert; jede ausgefüllte Läsion erscheint weiterhin.

Bypässe verbinden zwei Gefäßabschnitte und werden pro Untersuchung gespeichert (`state.bypasses`, bis zu 10): von, nach (aus den ausgewählten Regionen), Material (autologe Vene, Kunststoffprothese), Durchgängigkeit (regelrecht durchgängig, Stenose mit optionalem Grad und Lokalisation an proximaler/distaler Anastomose oder im Verlauf, verschlossen, nicht beurteilbar) und Zusatz. Die Endpunkte stehen im Nominativ, damit jede Kombination grammatisch stimmt: „Venenbypass A. femoralis communis rechts – A. poplitea rechts: hochgradige Stenose an der distalen Anastomose.“ Der Bypass steht im Absatz der Region seines Ursprungsgefäßes. Solange die Region eines Endpunkts abgewählt ist, erscheint er nicht im Text (und wird nicht geprüft), bleibt aber gespeichert und im Editor mit Hinweis sichtbar. Fehlende Endpunkte, gleiche Endpunkte oder fehlende Durchgängigkeit sperren die Übernahme. Zurücksetzen und „Neuer Befund“ leeren die Liste.

Läsionen werden als Liste pro Gefäß gespeichert. Stenosegrade, pathologische Morphologie, Lokalisation, Maße, Ausdehnung, Kollateralen, Rekonstitution und Abstrom sind voneinander unabhängige, ausdrücklich dokumentierte Angaben. Eine nicht gewählte Zusatzangabe wird nicht ergänzt. Folgende Eingaben sperren die Übernahme, bis sie korrigiert sind (gespeicherte Werte bleiben erhalten und werden nicht verworfen):

- unvollständige Läsionen und sonstige Pathologie ohne Freitext;
- Maße außerhalb der Plausibilitätsgrenzen (`MRAEngine.limits`): Länge > 0 bis 1000 mm, Durchmesser > 0 bis 200 mm, Stenose > 0 bis 100 %;
- Grad-/Prozentkonflikte: keine Stenose mit Prozentangabe, geringgradig ≥ 50 %, mittelgradig außerhalb 50–69 %, hochgradig außerhalb 70–99 %, subtotaler Verschluss außerhalb 90–99 %, vollständiger Verschluss ≠ 100 %;
- Ausdehnung und Länge im Widerspruch: „kurzstreckig“ über 100 mm, „langstreckig“ unter 5 mm;
- ein als unauffällig markiertes Gefäß mit reduziertem oder fehlendem distalem Abstrom. Bis zur Korrektur wird für dieses Gefäß keine „Regelrechte Darstellung“ ausgegeben (klinische Invariante 4).

Eine Abstromzahl wird nur ausgegeben, wenn für A. tibialis anterior, A. tibialis posterior und A. fibularis derselben Seite jeweils explizit ein durchgängiger oder fehlender distaler Abstrom dokumentiert wurde. Eine Normalmarkierung oder ein Verschluss allein wird nicht zu einer Abstromzahl umgedeutet. Bei dokumentiertem distalem Abstrom trotz proximalem Verschluss zählt die explizite distale Durchgängigkeit. Widersprüchliche Abstromangaben desselben Gefäßes sperren die Übernahme bis zum Abgleich; aus reduzierten oder nicht beurteilbaren Abstromangaben wird keine Gefäßzahl abgeleitet.

Die Beurteilung ist eine Zusammenfassung, keine Kopie des Befundtexts. Pro Läsion nennt sie Stenosegrad (mit Ausdehnung) und benannte Pathologien in einem Satz mit Lage, dazu nur das entscheidende Maß: die geschätzte Lumeneinengung bei Stenosen und den maximalen Durchmesser bei Aneurysma/Ektasie. Länge, Kollateralen, Rekonstitution, Abstrom und Freitext stehen nur im Befund; eine sonstige Pathologie behält ihren Freitext. „Keine Stenose“ entfällt neben einer Pathologie. Läsionen ohne Grad und ohne benannte Pathologie (z. B. nur Freitext) behalten ihre vollständige Beschreibung ohne Länge, damit kein Inhalt verloren geht. Gleichlautende Sätze erscheinen einmal. Nicht beurteilbare Gefäße werden ohne Begründung genannt; die Begründung steht im Befund.

Die Beurteilung priorisiert Dissektion, vollständigen/subtotalen Verschluss, Thrombose, Aneurysma und höhergradige Stenosen. Diese feste Reihenfolge ist eine Sortierregel; sie nimmt keine undokumentierte Akuität an.

## Manuelle Texte und Übernahme

Die Live-Vorschau aktualisiert sich automatisch, solange sie nicht manuell verändert wurde. Nach manueller Bearbeitung bleiben die Texte erhalten. Weitere Strukturänderungen zeigen einen Hinweis; die Übernahme ist bis zur bestätigten Neugenerierung gesperrt. Dies verhindert, dass ein veralteter Vorschautext unbemerkt als aktueller strukturierter Befund übernommen wird.

Der Übernahmedialog bietet Anhängen (Standard) oder Ersetzen in den bestehenden Feldern Befund und Beurteilung an. Leere Vorschautexte löschen keine bestehenden Texte. Ersetzen bei vorhandenen Fixierungen wird vor jeglicher Änderung abgelehnt. Nach der Übernahme bleiben die Editor-Texte frei bearbeitbar und werden durch Strukturänderungen nicht berührt.

Die vorhandene optionale Entwurfsspeicherung speichert Regionen, Gefäßbefunde, Vorschautexte und die übrigen Editorfelder gemeinsam im Browser. Ein neuer Bericht setzt die MRA-Untersuchung zurück. Rückgängig stellt sowohl Editorwerte als auch die strukturierte Untersuchung wieder her. Es gibt keine serverseitige Patientendatenspeicherung.

## Tests

`tests/engine/mra-engine.cjs` prüft Anatomie, Regionsgrenzen, Deduplication, Seiten, Normalbefunde, optionale Abschnitte, Mehrfachläsionen, Verschlüsse, Einschränkungen, nicht untersuchte Abschnitte, Grammatik, Maße, Priorisierung, Abstromregeln, Modalität und Verkalkung, Stents, Bypässe, Sammelaussagen, Normvarianten, die zusammenfassende Beurteilung, Plausibilitätsgrenzen, Validierung und Zustandssicherung.

`tests/ui/mra-ui.cjs` prüft Regionsauswahl, Detailerfassung, Entwurf/Wiederherstellung, manuelle Texte, Übernahme, Fixierungen, Rückgängig, Reset, Sperre bei widersprüchlichem Abstrom, Normvarianten, Modalitätswechsel, Verkalkungsfelder, Stents, Bypässe, Dark Mode und mobile Darstellung.
