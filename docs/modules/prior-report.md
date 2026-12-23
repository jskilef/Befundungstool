# Vorbefund

Der Reiter „Vorbefund“ in der Seitenleiste zeigt einen eingefügten Vorbefund neben dem aktuellen Befund (`src/core/prior-report.js`).

**Ablauf:** Vorbefund mit Strg+V einfügen. Er erscheint sofort in der Leseansicht. Ein Klick auf einen Satz (oder Pfeiltasten und Enter) übernimmt ihn in den unter „Einfügen in“ gewählten Abschnitt. Übernommene Sätze sind markiert. Für einen Teil eines Satzes den Text mit der Maus markieren und kopieren. *Bearbeiten* und *Entfernen* ändern den Vorbefund selbst.

## Daten

- Der Vorbefund wird nie an die KI gesendet und ist nicht Teil von „Befund kopieren“, Export, Druck und Konfigurationsdatei. Übernommene Sätze gehören dagegen zum Befund und werden wie jeder andere Text behandelt.
- Gespeichert wird er nur, wenn *Entwurf auf diesem Gerät speichern* eingeschaltet ist, zusammen mit dem Entwurf.
- „Neuer Befund“ entfernt ihn, damit er nicht beim nächsten Patienten stehen bleibt. *Rückgängig* holt ihn mit dem alten Befund zurück. Andere Schritte von *Rückgängig* ändern den Vorbefund nicht.

## Übernehmen

- Ziel ist „Vergleich“, sonst ein Feld mit ähnlichem Namen, sonst der Befund. Die Auswahl gilt bis zum nächsten Befund.
- Der Satz kommt an die Schreibmarke, wenn der Abschnitt zuletzt benutzt wurde, sonst an sein Ende. Markierter Text wird nicht ersetzt, fixierter Text bleibt geschützt.
- Ein Satz unter einer Überschrift wie „Rechtes Knie:“ oder „L4/5:“ wird mit ihr übernommen, sonst ginge die Seite verloren. Die Meldung zeigt dann den ganzen eingefügten Text. Die Überschrift gilt bis zur nächsten, bis zum nächsten Absatz oder Abschnitt. Nennt ein späterer Satz selbst eine Seite, entfällt die Seite aus der Überschrift.
- Fehlt am Satzende ein Punkt, wird er ergänzt.

## Maße vergleichen

Über dem Text steht, welche Maße beide Befunde haben (`src/core/measurements.js`), zum Beispiel „8 mm → 10 mm, +2 mm (+25 %)“, immer mit beiden Sätzen. Ein Klick auf einen Satz zeigt die Stelle. Die Liste folgt beim Tippen. Alles läuft mit festen Regeln auf dem Gerät, ohne KI.

- **Nichts kommt von selbst in den Befund.** *Ergänzen: (vormals 8 mm)* fügt das frühere Maß genau hinter dem aktuellen ein. Fixierter Text bleibt geschützt, *Rückgängig* geht.
- **Der Unterschied ist gerechnet, nicht bewertet.** Es gibt keine Grenzwerte und keine Wörter wie „progredient“. Messungenauigkeit, andere Schichtdicke oder andere Messebene muss der Befunder beurteilen. Bei zwei oder drei Maßen zählt das größte.
- **Verglichen wird nur, was eindeutig ist:** gleiche Art von Befund, gleicher Ort, gleiche Seite, und in keinem der beiden Befunde kommt etwas anderes dafür infrage. Ist eine Beschreibung ungenauer als die andere („Läsion“ und „Metastase“, Segment nur einmal genannt), steht „Nicht ganz gleich beschrieben, bitte prüfen“ dabei.
- **Unbekannte Ortsangaben** („im Os lunatum“, „der Subscapularissehne“, „subserös“) versteht das Werkzeug nicht, vergleicht sie aber: Steht eine nur in einem Befund, gilt die Beschreibung als ungenauer; stehen in beiden verschiedene, wird nicht verglichen. Angaben nach „mit“, „ohne“ oder „nach“ zählen nicht als Ort.
- **Nicht verglichen** werden unter anderem: zwei Herde im selben Lappen ohne weitere Angabe, neue Herde, „< 5 mm“, „8 und 5 mm“, Kurz- gegen Langachse, Abstände („4 cm oberhalb der Karina“), Zunahmen („um 2 mm größer“), Paarorgane ohne Seitenangabe, verschiedene Teile desselben Knochens oder Organs (Femurkopf und Femurschaft, Fundus und Zervix). Diese Maße bleiben unter „Nicht verglichen“ sichtbar.
- Steht im aktuellen Befund ein früheres Maß, das nicht zum Vorbefund passt („vormals 7 mm“ statt 8 mm), weist die Liste darauf hin. Es kann auch aus einer noch älteren Untersuchung stammen.
- Berücksichtigt werden Befund und Beurteilung, nicht „Vergleich“, Technik und klinische Angaben. Einheiten: mm, cm, ml, cm³. Winkel, Prozente, HE, SUV und Geschwindigkeiten werden nicht verglichen.

**Wie zuverlässig?** Geprüft nur mit erfundenen Befunden. In 38 Verlaufsbefunden, die beim Schreiben der Regeln nicht bekannt waren, fand der erste Durchlauf 42 von 63 zusammengehörigen Maßen (67 %) und ordnete keines falsch zu. Die Lücken daraus sind zum Teil geschlossen. Außerdem wurden in 889 Befunden alle Zahlen geändert: Jedes der 1.291 verglichenen Maße gehörte zu seinem Ursprung. Ein Audit am 23.12.2026 fand dennoch 13 von 54 verschiedenen Orten falsch verglichen, meist Teile desselben Knochens oder Organs; seither gilt die Regel für unbekannte Ortsangaben. Danach blieb von 66 Paaren verschiedener Orte keines falsch verglichen (vorher 39); von 50 weiteren, die beim Schreiben der Regel nicht bekannt waren, waren es im ersten Durchlauf 10, alle als ungenau gekennzeichnet, nach der Nachbesserung keines. Falsche Zuordnungen bleiben möglich, deshalb stehen immer beide Sätze dabei.

Neue Wörter brauchen in `tests/engine/measurements.cjs` ein Beispiel, das zugeordnet wird, und eines, das nicht zugeordnet werden darf.

## Grenzen

- Zeilenumbrüche aus PDF-Dateien werden zusammengefügt, wenn die Zeile klein weitergeht oder die Zeilen erkennbar auf eine feste Breite umbrochen sind. Tabellen bleiben einzelne Zeilen.
- Satzenden nach Abkürzungen und manchen Zahlen sind mehrdeutig; dann bleiben zwei Sätze zusammen.
- Auf Bildschirmen unter 900 px Breite steht der Vorbefund unter dem Befund statt daneben.
- Übernommene Sätze beschreiben die Voruntersuchung. Ob sie für die aktuelle Untersuchung gelten, muss geprüft werden.
