# Prüfung beim Kopieren

„Befund kopieren“, „Feld kopieren“ und der Export als .txt prüfen den Text auf offene `[[Platzhalter]]`, widersprüchliche Seitenangaben, andere Widersprüche zwischen Befund und Beurteilung und unmögliche Größen. Die Prüfung arbeitet mit festen Regeln, ohne KI und ohne Netzwerk.

- `src/core/report-check.js`: Platzhalter und Seiten, reine Funktionen (`ReportCheck.run(sections)`), in Node testbar.
- `src/core/consistency.js`: Befund gegen Beurteilung und Größen (`Consistency.run(sections)`), ebenso. Es liest den Text mit `src/core/report-text.js` und die Maße mit `src/core/measurements.js`.
- `src/core/check-panel.js`: Hinweis in der Werkzeugleiste mit Schaltflächen zur jeweiligen Stelle.

**Grundsätze:** Der Text wird immer sofort und unverändert kopiert. Der Hinweis erscheint erst beim Kopieren oder Exportieren, nie beim Schreiben. Solange er offen ist, folgt er den Korrekturen nach einer kurzen Schreibpause und erinnert daran, erneut zu kopieren. Unter *Einstellungen → Allgemein → Funktionen* lässt er sich abschalten (`settings.features.check`). *Prüfen* und *Überarbeiten* zeigen dieselben Widersprüche (ohne Platzhalter) neben den KI-Hinweisen, als „Feste Regel, keine KI“.

## Seitenangaben

Ein Hinweis erscheint in zwei Fällen:

1. **Struktur nur auf der anderen Seite:** Ein Abschnitt nennt eine Struktur auf einer Seite, an der Vergleichsstelle kommt sie nur auf der anderen vor. Beispiel: „Rundherd im linken Oberlappen“ in der Beurteilung, „im rechten Oberlappen“ im Befund.
2. **Veränderung nur auf der anderen Seite:** Der Befund beschreibt beide Seiten, die in der Beurteilung genannte Veränderung aber nur auf der anderen. Beispiel: „Zyste der linken Niere“ in der Beurteilung, „Rechte Niere mit Zyste. Linke Niere unauffällig.“ im Befund. Dieser Vergleich gilt nur für Beurteilung und Befund und für bekannte Arten von Veränderungen (Liste `KINDS`: Zyste, Raumforderung, Fraktur, Stenose und andere).

| Geprüft | Verglichen mit |
| --- | --- |
| Beurteilung | Befund |
| Technik | Befund, Beurteilung |
| Klinische Angaben | Befund, Beurteilung, Technik |

Der Abschnitt „Vergleich“ wird nie herangezogen, weil Vorbefunde andere Seiten nennen dürfen. In Freitextvorlagen gelten die Überschriften im Text („Befund:“, „Beurteilung:“), bei eigenen Vorlagen die Feldnamen; ein unbekannter Feldname zählt als Befund.

Mehrdeutiges gilt nicht als Widerspruch, damit Fehlalarme selten bleiben:

- „Gegenseite“, „beidseits“, „rechts > links“ und „rechtsbetont“ nennen auch die andere Seite.
- Steht dieselbe Art von Veränderung im Befund ohne Seite oder auf beiden Seiten, bleibt die Frage offen. Das gilt auch, wenn die genannte Seite mit unbekannten Worten beschrieben ist („linke Niere inhomogen“).
- „nach links“ ist eine Richtung („Mittellinienverlagerung nach links“).
- Überschriften gelten für das Folgende („Rechts:“, „Rechtes Knie:“, „L4/5:“).
- Teile zählen für das Ganze („rechter Oberlappen“ für die rechte Lunge), nicht umgekehrt.

## Befund und Beurteilung

Jeder Hinweis nennt zwei Stellen. Welche stimmt, weiß die Prüfung nicht.

| Hinweis | Beispiel Befund | Beispiel Beurteilung |
| --- | --- | --- |
| Messwerte verschieden | „Zyste der linken Niere 23 mm“ | „Zyste der linken Niere, 32 mm“ |
| Höhe oder Segment verschieden | „Fraktur von LWK 1“ | „Fraktur von LWK 3“ |
| Lage verschieden | „Fraktur des distalen Radius“ | „Fraktur des proximalen Radius“ |
| Vorhanden und ausgeschlossen | „Kein Pleuraerguss“ | „Pneumonie mit begleitendem Pleuraerguss“ |
| Verlauf verschieden | „18 mm, vormals 27 mm“ | „Größenzunahme der Metastase“ |

Auch hier gilt: Was zusammenpassen könnte, löst keinen Hinweis aus. Dazu gehören:

- gerundete Maße, das andere Maß oder der Mittelwert („8 x 6 mm“ und „7 mm“), eine Zahl, die der Befund für etwas anderes nennt, und Schwellen in Empfehlungen („ab 8 mm“);
- ein zweiter Herd derselben Art, auf den die Beurteilung passt, und „weitere“, „andere“, „sonst“;
- Vermutungen („möglich“, „V. a.“, „nicht sicher“), Altes („Zustand nach“, „verheilt“) und „nicht mehr abgrenzbar“;
- Nervenwurzeln, Sequenznamen (T1, T2) und Tumorstadien neben Wirbelhöhen;
- eine Angabe, die nur in einem der beiden Abschnitte steht.

## Unmögliche Größen

„Größe unplausibel: Einheit prüfen“ erscheint bei Maßen wie „Aortenaneurysma 52 cm“ oder „Milz 12 mm“, auch ohne Beurteilung. Die Grenzen (`LIMITS`) liegen weit außerhalb dessen, was vorkommt, und finden nur verwechselte Einheiten. Sie sind **keine medizinischen Grenzwerte**: Kein Hinweis heißt nicht, dass eine Größe normal ist. Längen und Abstände („Prothese 65 cm lang“) werden nicht geprüft.

## Grenzen

- Bei den Seiten werden nur bekannte Strukturen verglichen (Liste `STRUCTURES`): Lungenlappen, Pleura, Nieren, Gefäße, Hirnlappen, Gelenke, Wirbelsäulensegmente und andere, deutsch und englisch. Allgemeine Wörter wie „Raumforderung“ oder „Infarkt“ ohne Struktur bleiben unverglichen.
- Haben beide Seiten dieselbe Art von Veränderung (Stenose beider ACI, Zysten beider Nieren), gibt es keinen Hinweis, auch wenn Größe oder Grad vertauscht sind.
- Stenosegrade, Winkel, Volumina, Klassifikationen, Diagnosen und Empfehlungen werden nicht verglichen. Fehlt in der Beurteilung etwas, sagt die Prüfung nichts.
- Der Skelett- und der Thorax-Baukasten schreiben einen gemeinsamen Text ohne Beurteilung. Dort greift nur die Größenprüfung.
- Widersprüche innerhalb desselben Abschnitts werden nicht gesucht.
- Kein Hinweis bedeutet nicht, dass der Befund stimmt.

## Gemessen (nur erfundene Texte)

**Seitenangaben (23.12.2026)**

| Texte | Fehlalarme | Vertauschte Seite erkannt |
| --- | --- | --- |
| 20 freie Befunde, die beim Festlegen der Regeln nicht bekannt waren | 0 | 13 von 34 (38 %) |
| 34 weitere freie Befunde, an denen die Regeln verbessert wurden | 0 | 43 von 69 (62 %) |
| Baukasten Gefäße, eine einzelne Läsion | 0 | über 95 % |
| Baukasten Kopf-CT und Ösophagogramm | 0 | unter der Hälfte, Ösophagogramm keine |

Erkannt heißt: Ein einzelnes Seitenwort der Beurteilung wurde vertauscht und löste einen Hinweis aus.

**Befund und Beurteilung (24.12.2026)**

Vier Gruppen stimmiger Befunde wurden geschrieben und beim ersten Lauf gemessen, bevor sie zur Verbesserung der Regeln dienten. Danach wurde in jeder Beurteilung einzeln ein Wort oder eine Zahl geändert.

| Texte | Fehlalarme | Eingebaute Fehler erkannt |
| --- | --- | --- |
| 50 Befunde, erster Lauf | 0 | 37 von 86 (43 %) |
| 40 längere Befunde mit mehreren ähnlichen Veränderungen, erster Lauf | 0 | 27 von 72 (38 %) |
| 40 Befunde, erster Lauf | 1 (behoben) | 25 von 48 (52 %) |
| 20 Befunde mit Verletzungen und Herden an mehreren Stellen, erster Lauf | 0 | 18 von 32 (56 %) |
| Alle 204 freien Befunde, jetziger Stand | 0 | 178 von 255 (70 %) |
| Baukasten-Befunde (alle Untersuchungen) | 0 | nicht gemessen |

Der jetzige Stand kennt die meisten dieser Texte schon; für neue Befunde ist eher mit der Hälfte zu rechnen. Erkannt werden zurzeit 49 von 53 geänderten Verneinungen, 60 von 79 Maßen, 16 von 24 Verläufen, 23 von 37 Höhen und 30 von 62 Lagen.

Bei echten Befunden mit anderem Stil können Fehlalarme vorkommen; die Zahlen sind keine klinische Prüfung.

`tests/engine/report-check.cjs` enthält stimmige und widersprüchliche Beispiele und prüft, dass weder zufällig erzeugte Baukasten-Befunde noch die freien Befunde in `tests/helpers/check-reports.cjs` einen Hinweis auslösen. Neue Wörter dort mit einem Beispiel für beide Fälle ergänzen. `tests/engine/consistency.cjs` macht dasselbe für Befund und Beurteilung, mit den Befunden aus `tests/helpers/consistency-reports.cjs` und den eingebauten Fehlern aus `tests/helpers/planted-errors.cjs`.
