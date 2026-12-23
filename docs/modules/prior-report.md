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

## Grenzen

- Zeilenumbrüche aus PDF-Dateien werden zusammengefügt, wenn die Zeile klein weitergeht oder die Zeilen erkennbar auf eine feste Breite umbrochen sind. Tabellen bleiben einzelne Zeilen.
- Satzenden nach Abkürzungen und einstelligen oder zweistelligen Zahlen („TI-RADS 3. Knoten links“) sind mehrdeutig; dann bleiben zwei Sätze zusammen.
- Auf Bildschirmen unter 900 px Breite steht der Vorbefund unter dem Befund statt daneben.
- Maße werden noch nicht verglichen.
- Übernommene Sätze beschreiben die Voruntersuchung. Ob sie für die aktuelle Untersuchung gelten, muss geprüft werden.
