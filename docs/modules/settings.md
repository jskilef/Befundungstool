# Persönliche Konfiguration

In der Seitenleiste unter **Konfiguration** eine JSON-Datei speichern oder laden. Das Format ist unabhängig von der App-Version versioniert (`format: "radnote-settings"`, `version: 2`). `appVersion` dokumentiert die exportierende Version.

Version 1 bleibt lesbar; der Export schreibt Version 2. Die Datei enthält:

- `macros`: Tab- und Wortmakros, Kürzel, Texte, Kategorien und Favoritenmarkierung.
- `templates`: alle eigenen Vorlagendefinitionen samt IDs, Feldreihenfolge, Beschriftungen und Standardtexten. Die eingebauten Vorlagen gehören zur Anwendung und stehen auf jedem Gerät bereit.
- `chestFavorites`: wiederverwendbare strukturierte Befundauswahlen und Makroverweise, im bestehenden Format von `ChestPersistence`.
- `builderFavorites`: strukturierte Favoriten für CT Schädel, Röntgen-Skelett und Breischluck.
- `settings`: Sprache, Theme, ausgewählter Baukasten, ausgewählte Vorlage, Entwurfsspeicherung, Öffnungszustand von Textbausteinen/Tastenkürzeln/Konfiguration, Thorax-Befundstil und automatische Vorschau sowie `builderPreferences` mit Stil/Automatik pro neuem Modul.

Aktuelle Befundtexte, Referenz/Patient, Untersuchungsdatum, Fixierungen und strukturierte Untersuchungsergebnisse sind keine Konfiguration. Sie bleiben in der separaten optionalen lokalen Entwurfsspeicherung. Ein Import verändert vorhandene Editorwerte und Fixierungen nicht. Der Import einer Vorlage kann neue Felder mit den importierten Standardtexten anlegen. Änderungen am Befundstil können die generierte Vorschau aktualisieren; manuelle Vorschauen bleiben durch die vorhandenen Regeln geschützt.

## Importregeln

`config.js` validiert und berechnet den gesamten Import vor Änderungen an der Anwendung. Makros werden nach Kürzel zusammengeführt; importierte Einträge ersetzen dieselben Kürzel. Identische Vorlagen werden wiederverwendet. Abweichende Definitionen mit überlappenden IDs erhalten neue IDs und bei Namenskonflikten einen Importzusatz. Bestehende Vorlagen und eingegebene Texte bleiben erhalten. Die importierte Vorlagenauswahl wird gegebenenfalls auf die neue ID abgebildet. Favoriten werden nach ID zusammengeführt; bei Abweichungen entsteht eine zusätzliche Kopie. Danach werden die importierten Einstellungen angewandt.

„Nicht an KI“ wird durch einen Import nie aufgehoben: Ausgeschaltete Abschnitte der Standardvorlagen (`settings.templateAi`, auch die ältere Form `settings.aiExcluded`) werden mit denen der Datei zusammengeführt, und ein eigenes Vorlagenfeld mit `ai: false` bleibt auch in der importierten Fassung derselben Vorlage ausgeschaltet. Wieder einschalten lässt sich ein Abschnitt nur im Vorlagendialog. Die KI-Stilhinweise der Standardvorlagen kommen wie die übrigen Einstellungen aus der Datei.

Bisherige reine Makrodateien (Array oder Objekt mit `macros`, v1/v2) importieren ausschließlich Makros und ändern keine Vorlagen oder Einstellungen. Unbekannte Konfigurationsversionen, ungültige IDs, doppelte Kürzel, ungültige Felddefinitionen oder Einstellungen werden abgewiesen. Maximale Dateigröße: 50 MB; maximal 1.000 Makros, 100 eigene Vorlagen mit jeweils 30 Feldern und 100 Favoriten je Baukasten nach dem Zusammenführen.

Die Konfiguration wird über die vorhandenen Bibliotheksschlüssel und `radnote-preferences-v1` lokal gespeichert. Bibliotheken und Favoriten bleiben bei gesperrtem Browserspeicher in der laufenden Sitzung nutzbar und exportierbar; der Import weist dann auf die Sitzungsspeicherung hin. Einstellungen benötigen keinen gespeicherten Befundentwurf.

## Browserspeicher und mehrere Tabs

- **Unlesbare Textbausteine:** Lesbare Einträge bleiben nutzbar. Die vollständige ursprüngliche Bibliothek bleibt unter `befundungstool-macros-v1-unreadable` erhalten (weitere Kopien mit `-2`, `-3` …), wie bei den Vorlagen. Lässt sich die Kopie nicht speichern, wird die gespeicherte Bibliothek nicht überschrieben. Textbausteine und Entwurf werden getrennt gelesen.
- **Textbausteine:** Jeder Tab übernimmt, was ein anderer Tab gespeichert hat, sofort und nochmals vor jeder eigenen Änderung. Ein geöffneter Bearbeitungsdialog findet seinen Eintrag über das Kürzel wieder.
- **Entwurf:** Es gibt einen gespeicherten Entwurf, und nur ein Tab speichert ihn (`src/core/draft-tabs.js`). Jeder weitere Tab zeigt in der Werkzeugleiste, dass sein Befund nicht gespeichert wird; „Stattdessen hier speichern“ übernimmt nach Rückfrage. Wird der speichernde Tab geschlossen, geht die Aufgabe nicht von selbst über, sondern erst mit dieser Schaltfläche oder beim Neuladen. Nach einem Absturz fragt ein neuer Tab zuerst, ob der eingetragene Tab noch antwortet (1 s). Die Hilfsschlüssel `befundungstool-draft-owner`, `-ask` und `-answer` enthalten keinen Befundtext.
- **Entwurfsspeicherung und „Nicht an KI“** (Standardvorlagen) gelten sofort in allen Tabs. Alle anderen Einstellungen sowie Vorlagen und Favoriten folgen weiterhin dem Tab, der zuletzt speichert.

## Gespeicherte API-Schlüssel

Eine gesperrte verschlüsselte Kopie wird nie ersetzt. Beim Speichern und Laden einer Konfigurationsdatei entfällt dann die Auswahl „Verschlüsselte Kopie in diesem Browser behalten“, und der Dialog weist darauf hin, dass die Schlüssel gesperrt sind; eine gespeicherte Datei enthält sie nicht.

## Baukastenauswahl

`#builder` steuert ausschließlich die Sichtbarkeit der bestehenden Module. Beide bleiben montiert und behalten ihren Zustand. Standard ist `none`; `chest`, `mra`, `head`, `skeleton` und `esophagram` öffnen nur das jeweilige Modul. Die aufklappbaren anatomischen Detailbereiche bleiben erhalten. Die Auswahl wird unabhängig von Patiententexten gespeichert.

## Prüfung

`tests/config.cjs` prüft Format, Altdaten, Zusammenführung, Konfliktkopien, ID-Kollisionen und Grenzen. `tests/config-ui.cjs` prüft vollständigen Datei-Rundlauf in einem frischen Browser, Vorlagen und Favoriten, Einstellungen, Erhalt vorhandener Texte, fehlerhafte Dateien ohne Teiländerungen, Neuladen, Sichtbarkeit und Zustand der Baukästen, Sprachwechsel sowie die mobile Darstellung.
