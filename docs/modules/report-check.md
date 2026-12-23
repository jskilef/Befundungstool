# Prüfung beim Kopieren

„Befund kopieren“, „Feld kopieren“ und der Export als .txt prüfen den Text auf zwei Dinge: offene `[[Platzhalter]]` und widersprüchliche Seitenangaben. Die Prüfung arbeitet mit festen Regeln, ohne KI und ohne Netzwerk.

- `src/core/report-check.js`: Regeln, reine Funktionen (`ReportCheck.run(sections)`), in Node testbar.
- `src/core/check-panel.js`: Hinweis in der Werkzeugleiste mit Schaltflächen zur jeweiligen Stelle.

**Grundsätze:** Der Text wird immer sofort und unverändert kopiert. Der Hinweis erscheint erst beim Kopieren oder Exportieren, nie beim Schreiben. Solange er offen ist, folgt er den Korrekturen und erinnert daran, erneut zu kopieren. Unter *Einstellungen → Allgemein → Funktionen* lässt er sich abschalten (`settings.features.check`).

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

## Grenzen

- Verglichen werden nur bekannte Strukturen (Liste `STRUCTURES`): Lungenlappen, Pleura, Nieren, Gefäße, Hirnlappen, Gelenke, Wirbelsäulensegmente und andere, deutsch und englisch. Allgemeine Wörter wie „Raumforderung“ oder „Infarkt“ ohne Struktur bleiben unverglichen.
- Haben beide Seiten dieselbe Art von Veränderung (Stenose beider ACI, Zysten beider Nieren), gibt es keinen Hinweis, auch wenn Größe oder Grad vertauscht sind.
- Widersprüche innerhalb desselben Abschnitts werden nicht gesucht.
- Kein Hinweis bedeutet nicht, dass der Befund stimmt.

## Gemessen (23.12.2026, nur erfundene Texte)

| Texte | Fehlalarme | Vertauschte Seite erkannt |
| --- | --- | --- |
| 20 freie Befunde, die beim Festlegen der Regeln nicht bekannt waren | 0 | 13 von 34 (38 %) |
| 34 weitere freie Befunde, an denen die Regeln verbessert wurden | 0 | 42 von 69 (61 %) |
| Baukasten Gefäße, eine einzelne Läsion | 0 | über 95 % |
| Baukasten Kopf-CT und Ösophagogramm | 0 | unter der Hälfte, Ösophagogramm keine |

Erkannt heißt: Ein einzelnes Seitenwort der Beurteilung wurde vertauscht und löste einen Hinweis aus. Bei echten Befunden mit anderem Stil können Fehlalarme vorkommen; die Zahlen sind keine klinische Prüfung.

`tests/engine/report-check.cjs` enthält stimmige und widersprüchliche Beispiele und prüft, dass weder zufällig erzeugte Baukasten-Befunde noch die freien Befunde in `tests/helpers/check-reports.cjs` einen Hinweis auslösen. Neue Wörter dort mit einem Beispiel für beide Fälle ergänzen.
