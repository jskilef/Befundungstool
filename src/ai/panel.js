/* "KI-Prüfung" panel: AI Review/Revise of the current report (decision D3).
   Review shows notes: many small questions whose answers are checked by fixed rules (review.js), or one request with the
   user's own instructions. Revise shows a per-section diff with an editable draft; nothing reaches the
   editor until the user applies a section (replace / append), through the editor's own transfer path
   so frozen text, undo and draft saving keep working. Results remember their inputs and are marked
   outdated when the report changes. Report text is only sent when the user clicks Review/Revise/Test.

   bridge: { translate, notify, uiLanguage(), getSections(), getTemplate(), getAi(), setAi(ai),
             apply(id, text, mode) -> { ok, message? }, confirm(text), show({ sectionId, start, end }),
             contradictions(sections) -> notices of the copy check without open placeholders, [{ title, first, second? }]
                                         (none if that check is switched off) } */
(function (root, factory) {
  const api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.AiPanel = api;
})(globalThis, function (root) {
  'use strict';

  const DE = {
    'AI review': 'KI-Prüfung',
    'Optional. Report text is sent only when you click Review or Revise. Test connection sends a short fixed test text.': 'Optional. Befundtext wird nur beim Klick auf Prüfen oder Überarbeiten gesendet. Verbindung testen sendet einen kurzen festen Testtext.',
    'Review': 'Prüfen', 'Revise': 'Überarbeiten', 'Cancel': 'Abbrechen',
    'Connection': 'Verbindung', 'Provider': 'Anbieter', 'No AI': 'Keine KI', 'OpenAI': 'OpenAI', 'Google Gemini': 'Google Gemini',
    'Other OpenAI-compatible API': 'Andere OpenAI-kompatible API', 'Endpoint': 'Endpunkt', 'API key': 'API-Schlüssel', 'Model ID': 'Modell-ID',
    'Report language': 'Befundsprache', 'Same as original': 'Wie Original', 'German': 'Deutsch', 'English': 'Englisch',
    'Test connection': 'Verbindung testen', 'Advanced settings': 'Erweiterte Einstellungen',
    'Revise prompt': 'Prompt für Überarbeiten', 'Reset': 'Zurücksetzen',
    'API keys are kept in memory only. Save an encrypted configuration file to keep them.': 'API-Schlüssel bleiben nur im Arbeitsspeicher. Zum Aufbewahren eine verschlüsselte Konfigurationsdatei speichern.',
    'No AI provider selected. Nothing is sent.': 'Keine KI ausgewählt. Es wird nichts gesendet.',
    'Report destination:': 'Befundziel:', 'Choose a valid endpoint.': 'Einen gültigen Endpunkt eingeben.',
    'Review notes': 'Prüfhinweise', 'Proposed revision': 'Vorgeschlagene Überarbeitung',
    'The model flagged no potential inconsistencies. This does not establish clinical correctness.': 'Das Modell hat keine möglichen Unstimmigkeiten gemeldet. Das belegt keine medizinische Richtigkeit.',
    'Language edits: ': 'Sprachliche Änderungen: ', 'No text changes.': 'Keine Textänderungen.',
    'Replace': 'Ersetzen', 'Append': 'Anhängen', 'Discard': 'Verwerfen', 'Applied': 'Übernommen', 'Discarded': 'Verworfen',
    'Draft (editable)': 'Entwurf (bearbeitbar)', 'Raw model response': 'Rohantwort des Modells',
    'Review every change. Amber outline: numbers, units, sides, negation or uncertainty. Highlighting can miss clinically important edits.': 'Jede Änderung prüfen. Gelber Rahmen: Zahlen, Einheiten, Seitenangaben, Verneinung oder Unsicherheit. Die Hervorhebung kann wichtige Änderungen übersehen.',
    'The AI changed frozen text in this section. Check it before applying.': 'Die KI hat fixierten Text in diesem Abschnitt verändert. Vor der Übernahme prüfen.',
    'Outdated: the report changed after this result was generated.': 'Veraltet: Der Befund wurde nach Erstellung dieses Ergebnisses geändert.',
    'Previous result: the latest request did not complete.': 'Früheres Ergebnis: Die letzte Anfrage wurde nicht abgeschlossen.',
    'This result is outdated or the latest request failed.': 'Dieses Ergebnis ist veraltet oder die letzte Anfrage ist fehlgeschlagen.',
    'The AI changed frozen text in this section.': 'Die KI hat fixierten Text in diesem Abschnitt verändert.',
    'The AI removed, reordered or merged headings in this section.': 'Die KI hat Überschriften in diesem Abschnitt entfernt, umgestellt oder zusammengelegt.',
    'The AI changed what the report says:': 'Die KI hat Angaben im Befund geändert:',
    'Apply anyway?': 'Trotzdem übernehmen?',
    'Formatting or a title added by the model was removed.': 'Vom Modell ergänzte Formatierung oder Überschrift wurde entfernt.',
    'Number': 'Zahl', 'Side': 'Seite', 'Negation': 'Verneinung', 'Certainty': 'Sicherheit', 'Other statement': 'Andere Angabe', 'New': 'Neu', 'Missing': 'Fehlt',
    'Numbers assigned differently': 'Zahlen anders zugeordnet', 'Sides assigned differently': 'Seiten anders zugeordnet',
    'right': 'rechts', 'left': 'links', 'right and left': 'rechts und links', 'none': 'keine', 'more': 'weitere',
    'Fixed rule, no AI': 'Feste Regel, keine KI',
    'The AI removed, reordered or merged headings in this section. Check it before applying.': 'Die KI hat Überschriften in diesem Abschnitt entfernt, umgestellt oder zusammengelegt. Vor der Übernahme prüfen.',
    'Generated': 'Erstellt', 'Applied to the report.': 'In den Befund übernommen.',
    'Enter a report first.': 'Zuerst einen Befund eingeben.', 'All sections with text are switched off for AI. Nothing was sent.': 'Alle Abschnitte mit Text sind für die KI ausgeschaltet. Es wurde nichts gesendet.',
    'section not sent': 'Abschnitt nicht gesendet', 'sections not sent': 'Abschnitte nicht gesendet', 'Choose an AI provider.': 'Einen KI-Anbieter wählen.',
    'Enter the model ID.': 'Modell-ID eingeben.', 'Enter your API key.': 'API-Schlüssel eingeben.',
    'Enter a valid endpoint URL.': 'Eine gültige Endpunkt-Adresse eingeben.',
    'Use an endpoint without credentials, query parameters, or fragments.': 'Endpunkt ohne Zugangsdaten, Abfrageparameter oder Fragmente verwenden.',
    'Use HTTPS, or HTTP on localhost.': 'HTTPS oder HTTP auf localhost verwenden.',
    'Invalid Gemini model ID.': 'Ungültige Gemini-Modell-ID.', 'Gemini endpoint must end with /models.': 'Gemini-Endpunkt muss mit /models enden.',
    'Reviewing…': 'Wird geprüft…', 'Revising…': 'Wird überarbeitet…', 'Testing connection (small billable request)…': 'Verbindung wird getestet (kleine, ggf. kostenpflichtige Anfrage)…',
    'Review complete. Check the notes.': 'Prüfung abgeschlossen. Hinweise kontrollieren.',
    'Revision complete. Check every change before applying it.': 'Überarbeitung abgeschlossen. Jede Änderung vor der Übernahme prüfen.',
    'Inputs changed during the request. Run the action again.': 'Eingaben während der Anfrage geändert. Aktion erneut ausführen.',
    'Draft changed during generation. Your edits were kept; run Revise again.': 'Entwurf während der Erstellung geändert. Ihre Änderungen bleiben erhalten; erneut überarbeiten.',
    'Connection successful.': 'Verbindung erfolgreich.', 'Cancelled or timed out.': 'Abgebrochen oder Zeitüberschreitung.',
    'The model did not return valid structured output. No result was accepted.': 'Das Modell hat keine gültige strukturierte Antwort geliefert. Es wurde kein Ergebnis übernommen.',
    'API key cleared because the endpoint origin changed. Enter the key for this endpoint.': 'API-Schlüssel wegen geänderter Endpunkt-Adresse entfernt. Schlüssel für diesen Endpunkt eingeben.',
    'Temporary provider failure. Retrying': 'Vorübergehender Anbieterfehler. Neuer Versuch',
    'Check the API format, endpoint and model.': 'API-Format, Endpunkt und Modell prüfen.', 'Check your API key.': 'API-Schlüssel prüfen.',
    'Check key restrictions and account permissions.': 'Schlüsselbeschränkungen und Kontoberechtigungen prüfen.',
    'Check the endpoint and model ID.': 'Endpunkt und Modell-ID prüfen.', 'Quota or rate limit reached.': 'Kontingent oder Ratenlimit erreicht.',
    'The provider encountered an internal error. Try again later.': 'Interner Fehler beim Anbieter. Später erneut versuchen.',
    'The local launcher could not reach the provider. Check the endpoint and network.': 'Der lokale Starter konnte den Anbieter nicht erreichen. Endpunkt und Netzwerk prüfen.',
    'The provider or gateway is temporarily unavailable or overloaded. Try again later or select another available model.': 'Anbieter oder Gateway vorübergehend nicht verfügbar oder überlastet. Später erneut versuchen oder ein anderes Modell wählen.',
    'The provider or gateway timed out. Try a shorter report or try again later.': 'Zeitüberschreitung bei Anbieter oder Gateway. Kürzeren Befund oder späteren Versuch wählen.',
    'Provider request failed.': 'Anfrage an den Anbieter fehlgeschlagen.',
    'The endpoint returned non-JSON data. Check its URL.': 'Der Endpunkt hat keine JSON-Daten geliefert. Adresse prüfen.',
    'Gemini returned no candidate. The response may be blocked.': 'Gemini hat keine Antwort geliefert. Sie wurde eventuell blockiert.',
    'The model did not finish normally.': 'Das Modell wurde nicht regulär beendet.',
    'The API returned no text. Check model compatibility.': 'Die API hat keinen Text geliefert. Modellkompatibilität prüfen.',
    'Direct browser connection failed (network, CORS, or browser restrictions). Check the endpoint (the provider’s base URL, e.g. https://api.mistral.ai/v1) or try the local launcher.': 'Direkte Browserverbindung fehlgeschlagen (Netzwerk, CORS oder Browserbeschränkungen). Endpunkt prüfen (Basis-URL des Anbieters, z. B. https://api.mistral.ai/v1) oder den lokalen Starter verwenden.',
    'Local connection failed. Check the terminal running the launcher and your network.': 'Lokale Verbindung fehlgeschlagen. Terminal des Starters und Netzwerk prüfen.',
    'Enter non-empty task instructions in Advanced settings (maximum 20,000 characters).': 'In den erweiterten Einstellungen nicht leere Anweisungen eingeben (maximal 20.000 Zeichen).',
    'Reset this prompt to its default?': 'Diesen Prompt auf den Standard zurücksetzen?',
    "The report is too long for this model's context. Shorten the report, use Review instead of Revise, or choose a model with a larger context.": 'Der Befund ist zu lang für den Kontext dieses Modells. Befund kürzen, Prüfen statt Überarbeiten verwenden oder ein Modell mit größerem Kontext wählen.',
    "The report is too long for this model's context. Shorten the report, use Review instead of Revise, or increase the model's context length in LM Studio.": 'Der Befund ist zu lang für den Kontext dieses Modells. Befund kürzen, Prüfen statt Überarbeiten verwenden oder die Kontextlänge des Modells in LM Studio erhöhen.',
    'about': 'etwa', 'tokens': 'Token'
  };

  Object.assign(DE, {
    'Browser local · GPU (WebGPU)': 'Lokal im Browser · GPU (WebGPU)', 'Browser local · CPU (WebAssembly)': 'Lokal im Browser · CPU (WebAssembly)',
    'Browser model': 'Browser-Modell', 'Qwen3 0.6B · smallest': 'Qwen3 0.6B · am kleinsten', 'Qwen3 1.7B · balanced': 'Qwen3 1.7B · ausgewogen',
    'Qwen3 4B · larger': 'Qwen3 4B · größer', 'Qwen3 0.6B · multilingual · larger download': 'Qwen3 0.6B · mehrsprachig · größerer Download',
    'SmolLM2 135M · tiny · English-focused': 'SmolLM2 135M · sehr klein · englischsprachig', 'MedGemma 4B · ONNX · experimental': 'MedGemma 4B · ONNX · experimentell',
    'MedGemma 1.5 4B · ONNX · experimental': 'MedGemma 1.5 4B · ONNX · experimentell', 'Custom local model…': 'Eigenes lokales Modell…',
    'WebGPU is required. First use downloads the runtime and model from jsDelivr, GitHub and Hugging Face. Model weights may be cached; report text stays in the browser worker. No API key is used.': 'WebGPU ist erforderlich. Beim ersten Start werden Laufzeit und Modell von jsDelivr, GitHub und Hugging Face geladen. Modellgewichte können zwischengespeichert werden; der Befundtext bleibt im Browser-Worker. Es wird kein API-Schlüssel verwendet.',
    'CPU mode needs no WebGPU. First use downloads runtime and model files; this can be large and slow. Reports stay in the local worker. Small models may struggle with German and structured reports.': 'Der CPU-Modus benötigt kein WebGPU. Beim ersten Start werden Laufzeit und Modelldateien geladen; das kann groß und langsam sein. Befunde bleiben im lokalen Worker. Kleine Modelle können mit Deutsch und strukturierten Befunden Probleme haben.',
    'Load any compatible text-generation model folder. ONNX models use Transformers.js on CPU or WebGPU; MLC models need WebGPU and a matching compiled library. GGUF, safetensors and PyTorch files are not supported.': 'Einen kompatiblen Textgenerierungs-Modellordner laden. ONNX-Modelle nutzen Transformers.js auf CPU oder WebGPU; MLC-Modelle benötigen WebGPU und eine passende kompilierte Bibliothek. GGUF-, safetensors- und PyTorch-Dateien werden nicht unterstützt.',
    'ONNX weight format': 'ONNX-Gewichtsformat', 'Load model folder': 'Modellordner laden', 'Use online downloads': 'Online-Downloads verwenden',
    'Choose a complete model folder. Model files stay on this device. Runtime assets still require jsDelivr access.': 'Einen vollständigen Modellordner wählen. Modelldateien bleiben auf diesem Gerät. Laufzeitdateien benötigen weiterhin Zugriff auf jsDelivr.',
    'Model files and download instructions': 'Modelldateien und Download-Hinweise', 'Unload browser model': 'Browser-Modell entladen',
    'Report processing: on this device': 'Befundverarbeitung: auf diesem Gerät', 'via local launcher': 'über lokalen Starter',
    'Browser model unloaded.': 'Browser-Modell entladen.', 'CPU worker started. Loading runtime…': 'CPU-Worker gestartet. Laufzeit wird geladen…',
    'Loading browser model:': 'Browser-Modell wird geladen:', 'Generating locally…': 'Lokale Erzeugung läuft…', 'Preparing browser model…': 'Browser-Modell wird vorbereitet…',
    'Reading the report': 'Befund wird gelesen', 'Writing the answer': 'Antwort wird geschrieben', 'Browser model ready.': 'Browser-Modell bereit.',
    'Local model files loaded:': 'Lokale Modelldateien geladen:', 'Online model downloads selected.': 'Online-Modelldownloads ausgewählt.',
    'Choose a custom model folder to continue.': 'Zum Fortfahren einen eigenen Modellordner wählen.',
    'Choose browser CPU or WebGPU mode first.': 'Zuerst den Browser-Modus CPU oder WebGPU wählen.',
    'Choose a supported browser model.': 'Ein unterstütztes Browser-Modell wählen.',
    'Loading browser model and testing local generation…': 'Browser-Modell wird geladen und lokale Erzeugung getestet…',
    'MLC models require WebGPU mode. Select an ONNX model for CPU mode.': 'MLC-Modelle benötigen den WebGPU-Modus. Für den CPU-Modus ein ONNX-Modell wählen.',
    'Loaded model files belong to another model. Load the matching folder or select online downloads.': 'Die geladenen Modelldateien gehören zu einem anderen Modell. Passenden Ordner laden oder Online-Downloads wählen.',
    'A browser model request is already running.': 'Eine Anfrage an das Browser-Modell läuft bereits.',
    'WebGPU is unavailable on this computer. Choose CPU mode or an API provider; WebLLM cannot run on CPU.': 'WebGPU ist auf diesem Computer nicht verfügbar. CPU-Modus oder einen API-Anbieter wählen; WebLLM läuft nicht auf der CPU.',
    'WebAssembly is unavailable in this browser.': 'WebAssembly ist in diesem Browser nicht verfügbar.',
    'Browser workers are unavailable. Try the local launcher in a current browser.': 'Browser-Worker sind nicht verfügbar. Lokalen Starter in einem aktuellen Browser verwenden.',
    'Browser worker could not start. Open the app through the local launcher; browser or workplace policy may block workers.': 'Browser-Worker konnte nicht starten. App über den lokalen Starter öffnen; Browser- oder Arbeitsplatzrichtlinien können Worker blockieren.',
    'CPU input is too long (maximum 2,048 tokens). Shorten the report, template or prompts.': 'Die CPU-Eingabe ist zu lang (maximal 2.048 Token). Befund, Vorlage oder Prompts kürzen.',
    'CPU model initialization ran out of memory. Close other tabs and apps, then retry; the download size is smaller than the RAM needed.': 'Beim Initialisieren des CPU-Modells reichte der Arbeitsspeicher nicht. Andere Tabs und Programme schließen und erneut versuchen; der Download ist kleiner als der benötigte RAM.',
    'CPU model loaded, but generation failed. Try a shorter report or the tiny model.': 'CPU-Modell geladen, aber die Erzeugung ist fehlgeschlagen. Kürzeren Befund oder das kleine Modell versuchen.',
    'CPU model failed to load or generate. Check free RAM, WebAssembly support and access to model downloads. Try the tiny model or the local launcher.': 'CPU-Modell konnte nicht laden oder erzeugen. Freien RAM, WebAssembly-Unterstützung und Zugriff auf Modelldownloads prüfen. Das kleine Modell oder den lokalen Starter versuchen.',
    'Browser model failed to load or generate. Check WebGPU, free GPU memory, and access to model downloads. Try a smaller model or the local launcher.': 'Browser-Modell konnte nicht laden oder erzeugen. WebGPU, freien GPU-Speicher und Zugriff auf Modelldownloads prüfen. Ein kleineres Modell oder den lokalen Starter versuchen.'
  });

  Object.assign(DE, {
  });
  Object.assign(DE, {
    'Browser local · GGUF model file (llama.cpp)': 'Lokal im Browser · GGUF-Modelldatei (llama.cpp)', 'GGUF model file': 'GGUF-Modelldatei',
    'Choose a .gguf model file, for example from the LM Studio models folder. The file stays on this device; only the llama.cpp runtime is loaded from jsDelivr. Uses WebGPU when available, otherwise the CPU (slower). Choose the file again after reopening the app.': 'Eine .gguf-Modelldatei wählen, zum Beispiel aus dem LM-Studio-Modellordner. Die Datei bleibt auf diesem Gerät; nur die llama.cpp-Laufzeit wird von jsDelivr geladen. Nutzt WebGPU, wenn verfügbar, sonst die CPU (langsamer). Nach erneutem Öffnen der App die Datei erneut wählen.',
    'GGUF model selected:': 'GGUF-Modell gewählt:', 'parts': 'Teile', 'model file missing': 'Modelldatei fehlt',
    'Choose a GGUF model file.': 'Eine GGUF-Modelldatei wählen.', 'Not a GGUF file': 'Keine GGUF-Datei', 'Invalid GGUF file': 'Ungültige GGUF-Datei',
    'Unsupported GGUF version': 'Nicht unterstützte GGUF-Version', 'Unsupported GGUF tensor order': 'Nicht unterstützte GGUF-Tensorreihenfolge',
    'This GGUF file is already split. Select the first part instead.': 'Diese GGUF-Datei ist bereits geteilt. Stattdessen den ersten Teil wählen.',
    'A program file from jsDelivr differs from the checked version and was not run. Try again later or use another connection; if it happens again, report it.': 'Eine Programmdatei von jsDelivr weicht von der geprüften Version ab und wurde nicht ausgeführt. Später oder über eine andere Verbindung erneut versuchen; bei Wiederholung bitte melden.',
    'The llama.cpp browser runtime could not load from jsDelivr. Check network access or workplace download restrictions.': 'Die llama.cpp-Browserlaufzeit konnte nicht von jsDelivr geladen werden. Netzwerkzugang oder Download-Beschränkungen am Arbeitsplatz prüfen.',
    'The model does not fit into browser memory. Close other tabs or choose a smaller model.': 'Das Modell passt nicht in den Browserspeicher. Andere Tabs schließen oder ein kleineres Modell wählen.',
    'Without a graphics card the model runs on a single processor core here and is slow. Opened through the launcher, the desktop app or the website (reload once), it uses several.': 'Ohne Grafikkarte rechnet das Modell hier nur auf einem Prozessorkern und ist langsam. Über den Starter, die Desktop-App oder die Website (einmal neu laden) geöffnet, nutzt es mehrere.',
    'This model is too large for a page that may use only one processor core. Open the app through the launcher, the desktop app or the website, or choose a smaller model.': 'Dieses Modell ist zu groß für eine Seite, die nur einen Prozessorkern nutzen darf. Die Anwendung über den Starter, die Desktop-App oder die Website öffnen oder ein kleineres Modell wählen.',
    'The browser runtime could not load this model. Its architecture may not be supported yet; LM Studio can still run it.': 'Die Browserlaufzeit konnte dieses Modell nicht laden. Die Architektur wird eventuell noch nicht unterstützt; LM Studio kann es weiterhin ausführen.',
    'The browser model was unloaded or changed while it was working. Run the action again.': 'Das Browser-Modell wurde während der Arbeit entladen oder gewechselt. Die Aktion erneut ausführen.'
  });
  Object.assign(DE, {
    'LM Studio (on this device)': 'LM Studio (auf diesem Gerät)', 'Load models': 'Modelle laden', 'Loading models…': 'Modelle werden geladen…',
    'Models found:': 'Modelle gefunden:', 'No models found.': 'Keine Modelle gefunden.',
    'Close AI results': 'KI-Ergebnisse schließen', 'AI results closed.': 'KI-Ergebnisse geschlossen.',
    'Start the server in LM Studio (Developer tab) and load a model. For use from the website or a local file, enable CORS in the server settings, or open the app through the local launcher.': 'In LM Studio den Server starten (Reiter „Developer“) und ein Modell laden. Für die Nutzung über die Website oder eine lokale Datei in den Server-Einstellungen CORS aktivieren oder die App über den lokalen Starter öffnen.',
    'LM Studio is not reachable from the browser. Start the LM Studio server and enable CORS (Developer → Server settings), or open the app through the local launcher.': 'LM Studio ist im Browser nicht erreichbar. LM-Studio-Server starten und CORS aktivieren (Developer → Server-Einstellungen) oder die App über den lokalen Starter öffnen.'
  });
  Object.assign(DE, {
    'Set up AI': 'KI einrichten', 'AI off': 'KI aus', 'AI locked': 'KI gesperrt', 'AI:': 'KI:', 'on this device': 'auf diesem Gerät',
    'key missing': 'Schlüssel fehlt', 'AI settings': 'KI-Einstellungen', 'Unlock saved configuration': 'Gespeicherte Konfiguration entsperren',
    'Run Review or Revise to see notes here.': 'Prüfen oder Überarbeiten ausführen, um hier Hinweise zu sehen.',
    'Apply': 'Übernehmen', 'Edit': 'Bearbeiten', 'Edit suggestion': 'Vorschlag bearbeiten', 'AI suggestion': 'KI-Vorschlag',
    'suggestion': 'Vorschlag', 'suggestions': 'Vorschläge',
    'Revision complete. No text changes proposed.': 'Überarbeitung abgeschlossen. Keine Textänderungen vorgeschlagen.'
  });

  Object.assign(DE, {
    'Own instructions for Review (optional)': 'Eigene Anweisungen für Prüfen (optional)',
    'Leave this empty for the built-in check: the model gets many small questions, and fixed rules check every answer. Your own instructions replace it by a single request, which usually gives more wrong notes.': 'Leer lassen für die eingebaute Prüfung: Das Modell bekommt viele kleine Fragen, und feste Regeln prüfen jede Antwort. Eigene Anweisungen ersetzen sie durch eine einzige Anfrage, dabei entstehen meist mehr falsche Hinweise.',
    'Remove your own instructions for Review?': 'Eigene Anweisungen für Prüfen entfernen?',
    'Assigning the sentences': 'Sätze werden zugeordnet', 'Comparing findings and impression': 'Befund und Beurteilung werden verglichen',
    'Looking for typos': 'Tippfehler werden gesucht', 'Checking the spelling': 'Schreibweise wird geprüft',
    'Spelling': 'Rechtschreibung', 'Normal and abnormal': 'Unauffällig und krankhaft', 'Different degree': 'Ausprägung verschieden',
    'Compared with the findings:': 'Mit dem Befund verglichen:', 'statement of the impression': 'Aussage der Beurteilung', 'statements of the impression': 'Aussagen der Beurteilung',
    'Only the spelling was checked: this needs findings and an impression.': 'Nur die Rechtschreibung wurde geprüft: Für den Vergleich braucht es Befund und Beurteilung.',
    'unusable answers of the model were left out.': 'unbrauchbare Antworten des Modells wurden ausgelassen.',
    'unusable answer of the model was left out.': 'unbrauchbare Antwort des Modells wurde ausgelassen.'
  });

  Object.assign(DE, {
    'Draft impression': 'Beurteilung entwerfen',
    'Draft of the impression': 'Entwurf der Beurteilung',
    'Drafting…': 'Wird entworfen…',
    'Enter findings first: the draft is written from them.': 'Zuerst einen Befund eingeben: Daraus entsteht der Entwurf.',
    'Draft complete. Compare it with the findings before applying it.': 'Entwurf fertig. Vor der Übernahme mit dem Befund vergleichen.',
    'Draft changed during generation. Your edits were kept; run the draft again.': 'Der Entwurf wurde während der Erzeugung bearbeitet. Ihre Änderungen bleiben erhalten; den Entwurf erneut starten.',
    'Written by the model from the findings. Fixed rules compared every line with the sentences below it.': 'Vom Modell aus dem Befund geschrieben. Feste Regeln haben jede Zeile mit den Sätzen darunter verglichen.',
    'Not covered by these sentences:': 'Nicht durch diese Sätze belegt:', 'findings:': 'Befund:', 'the word': 'das Wort', 'the words': 'die Wörter', 'in another sentence': 'aus einem anderen Satz', 'Diagnosis': 'Diagnose',
    'excluded or normal': 'als ausgeschlossen oder unauffällig beschrieben', 'present, but excluded or normal in the findings': 'als vorhanden beschrieben, im Befund ausgeschlossen oder unauffällig',
    'suspicion': 'Vermutung', 'certain, but only suspected in the findings': 'als sicher beschrieben, im Befund nur vermutet',
    'No sentence of the findings named': 'Kein Satz des Befunds angegeben', 'Changed by you': 'Von Ihnen geändert',
    'Not mentioned in the draft:': 'Im Entwurf nicht erwähnt:',
    'The draft says something that the findings do not say:': 'Der Entwurf enthält Angaben, die so nicht im Befund stehen:',
    'Replace': 'Ersetzen', 'Edit draft': 'Entwurf bearbeiten'
  });

  // Titles of the notes; the same words as in the notices of the copy check.
  const CONFLICT_TITLES = {
    side: 'Different sides', number: 'Different measurements', position: 'Different location',
    negation: 'Present and excluded', normal: 'Normal and abnormal', course: 'Different course', degree: 'Different degree'
  };
  const REVIEW_STEPS = { match: 'Assigning the sentences', compare: 'Comparing findings and impression', words: 'Looking for typos', spelling: 'Checking the spelling' };
  // Cloud services answer several small questions at once; a model on this computer takes them one by one.
  const PARALLEL = { openai: 4, gemini: 4 };

  const REQUEST_TIMEOUT_MS = 180000;
  const LOCAL_TIMEOUT_MS = 1200000;
  const TEST_TIMEOUT_MS = 30000;
  const RAW_LIMIT = 20000;
  const MAX_FACTS = 8, MAX_FACT = 120; // changed facts in a card and in the question before applying

  // hosts: { actions, banner, settings, notes, chip }. Inline suggestions go into bridge.sectionHost(id).
  function mount(hosts, bridge) {
    const t = key => bridge.translate(key);
    const Providers = root.AiProviders, Contract = root.AiContract, Review = root.AiReview, Draft = root.AiDraft, Diff = root.AiDiff, Facts = root.AiFacts, Local = root.AiLocal;
    const isLocal = provider => Local.LOCAL_PROVIDERS.includes(provider);
    // GGUF files run in the browser through llama.cpp (wllama); like the other browser modes, nothing leaves the device.
    const isOnDevice = provider => isLocal(provider) || provider === 'gguf';
    const Gguf = root.AiGguf;
    // Served by server/local-server.cjs: API calls go through its /api proxy with the session token.
    const launcher = !!root.BefundungstoolLocal?.token && root.location?.protocol === 'http:' && root.location.hostname === '127.0.0.1';

    // ---- DOM -------------------------------------------------------------
    const node = (tag, attrs = {}, children = []) => {
      const e = document.createElement(tag);
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'text') { e.dataset.aiText = v; e.textContent = t(v); } else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v);
      }
      e.append(...children);
      return e;
    };
    const option = (value, label) => node('option', { value, text: label });
    const field = (label, control) => node('label', {}, [node('span', { text: label }), control]);

    const ui = {
      provider: node('select', { id: 'aiProvider' }, [option('none', 'No AI'), option('openai', 'OpenAI'), option('gemini', 'Google Gemini'), option('compatible', 'Other OpenAI-compatible API'), option('lmstudio', 'LM Studio (on this device)'), option('webllm', 'Browser local · GPU (WebGPU)'), option('wasm', 'Browser local · CPU (WebAssembly)'), option('gguf', 'Browser local · GGUF model file (llama.cpp)')]),
      ggufFile: node('input', { id: 'aiGgufFile', type: 'file', accept: '.gguf' }),
      ggufStatus: node('p', { id: 'aiGgufStatus', class: 'hint' }),
      ggufProgress: node('p', { id: 'aiGgufProgress', class: 'hint', role: 'status' }),
      ggufUnload: node('button', { id: 'aiGgufUnload', type: 'button', text: 'Unload browser model' }),
      localModel: node('select', { id: 'aiLocalModel' }),
      dtype: node('select', { id: 'aiCustomDtype' }, Local.LOCAL_DTYPES.map(d => option(d, d))),
      folder: node('input', { id: 'aiModelFolder', type: 'file', webkitdirectory: true, multiple: true }),
      clearFolder: node('button', { id: 'aiClearFolder', type: 'button', text: 'Use online downloads' }),
      folderStatus: node('p', { id: 'aiFolderStatus', class: 'hint' }),
      unload: node('button', { id: 'aiUnload', type: 'button', text: 'Unload browser model' }),
      progress: node('p', { id: 'aiModelProgress', class: 'hint', role: 'status' }),
      download: node('a', { id: 'aiModelDownload', target: '_blank', rel: 'noopener noreferrer', text: 'Model files and download instructions' }),
      coresHint: node('p', { id: 'aiCoresHint', class: 'hint', text: 'Without a graphics card the model runs on a single processor core here and is slow. Opened through the launcher, the desktop app or the website (reload once), it uses several.' }),
      gpuHelp: node('p', { class: 'hint', text: 'WebGPU is required. First use downloads the runtime and model from jsDelivr, GitHub and Hugging Face. Model weights may be cached; report text stays in the browser worker. No API key is used.' }),
      cpuHelp: node('p', { class: 'hint', text: 'CPU mode needs no WebGPU. First use downloads runtime and model files; this can be large and slow. Reports stay in the local worker. Small models may struggle with German and structured reports.' }),
      endpoint: node('input', { id: 'aiEndpoint', type: 'url', autocomplete: 'off', spellcheck: 'false', placeholder: 'https://api.example.com/v1' }),
      key: node('input', { id: 'aiKey', type: 'password', autocomplete: 'off', spellcheck: 'false' }),
      model: node('input', { id: 'aiModel', autocomplete: 'off', spellcheck: 'false' }),
      language: node('select', { id: 'aiReportLanguage' }, [option('Same as original', 'Same as original'), option('German', 'German'), option('English', 'English')]),
      reviewPrompt: node('textarea', { id: 'aiReviewPrompt', rows: '6', maxlength: String(Contract.MAX_PROMPT) }),
      revisePrompt: node('textarea', { id: 'aiRevisePrompt', rows: '6', maxlength: String(Contract.MAX_PROMPT) }),
      review: node('button', { id: 'aiReview', type: 'button', text: 'Review' }),
      revise: node('button', { id: 'aiRevise', type: 'button', class: 'primary', text: 'Revise' }),
      draft: node('button', { id: 'aiDraft', type: 'button', text: 'Draft impression' }),
      cancel: node('button', { id: 'aiCancel', type: 'button', disabled: true, text: 'Cancel' }),
      test: node('button', { id: 'aiTest', type: 'button', text: 'Test connection' }),
      destination: node('p', { id: 'aiDestination', class: 'ai-destination' }),
      status: node('p', { id: 'aiStatus', role: 'status', 'aria-live': 'polite' }),
      // Changes several times a second, so screen readers are not told about it.
      step: node('p', { id: 'aiStep', class: 'hint', 'aria-hidden': 'true' }),
      notes: node('div', { id: 'aiNotes', class: 'ai-notes' }),
      results: node('div', { id: 'aiResults' }),
      raw: node('pre', { id: 'aiRaw' }),
      apiRows: null
    };
    ui.rawBox = node('details', { id: 'aiRawBox', hidden: true }, [node('summary', { text: 'Raw model response' }), ui.raw]);
    const resetButton = (question, prompt, standard) => {
      const b = node('button', { type: 'button', class: 'ai-reset', text: 'Reset' });
      b.onclick = () => { if (bridge.confirm(t(question))) { prompt.value = standard(); readForm(); } };
      return b;
    };
    ui.keyField = field('API key', ui.key);
    ui.keyHint = node('p', { class: 'hint', text: 'API keys are kept in memory only. Save an encrypted configuration file to keep them.' });
    ui.modelList = node('datalist', { id: 'aiModelList' });
    ui.model.setAttribute('list', 'aiModelList');
    ui.loadModels = node('button', { id: 'aiLoadModels', type: 'button', text: 'Load models' });
    ui.lmHint = node('p', { class: 'hint', text: 'Start the server in LM Studio (Developer tab) and load a model. For use from the website or a local file, enable CORS in the server settings, or open the app through the local launcher.' });
    ui.apiRows = node('div', { class: 'ai-api-rows' }, [field('Endpoint', ui.endpoint), ui.keyField, ui.keyHint, ui.lmHint, node('div', { class: 'ai-actions' }, [ui.loadModels]), ui.modelList]);
    ui.modelField = field('Model ID', ui.model);
    ui.localModelField = field('Browser model', ui.localModel);
    ui.customRows = node('div', { id: 'aiCustomRows' }, [
      node('p', { class: 'hint', text: 'Load any compatible text-generation model folder. ONNX models use Transformers.js on CPU or WebGPU; MLC models need WebGPU and a matching compiled library. GGUF, safetensors and PyTorch files are not supported.' }),
      ui.dtypeField = field('ONNX weight format', ui.dtype)
    ]);
    ui.localRows = node('div', { id: 'aiLocalRows' }, [
      ui.gpuHelp, ui.cpuHelp, ui.customRows,
      field('Load model folder', ui.folder),
      node('div', { class: 'ai-actions' }, [ui.clearFolder, ui.unload]),
      ui.folderStatus,
      node('p', { class: 'hint', text: 'Choose a complete model folder. Model files stay on this device. Runtime assets still require jsDelivr access.' }),
      ui.download, ui.progress
    ]);
    const connection = node('div', { id: 'aiConnection', class: 'ai-panel' }, [
      node('p', { class: 'hint', text: 'Optional. Report text is sent only when you click Review or Revise. Test connection sends a short fixed test text.' }),
      node('div', { class: 'ai-grid' }, [field('Provider', ui.provider), ui.modelField, ui.localModelField, field('Report language', ui.language)]),
      ui.apiRows, ui.localRows,
      ui.ggufRows = node('div', { id: 'aiGgufRows' }, [
        node('p', { class: 'hint', text: 'Choose a .gguf model file, for example from the LM Studio models folder. The file stays on this device; only the llama.cpp runtime is loaded from jsDelivr. Uses WebGPU when available, otherwise the CPU (slower). Choose the file again after reopening the app.' }),
        field('GGUF model file', ui.ggufFile), ui.ggufStatus,
        node('div', { class: 'ai-actions' }, [ui.ggufUnload]), ui.ggufProgress
      ]),
      ui.coresHint, ui.test,
      node('details', { id: 'aiAdvanced' }, [
        node('summary', { text: 'Advanced settings' }),
        field('Own instructions for Review (optional)', ui.reviewPrompt),
        node('p', { class: 'hint', text: 'Leave this empty for the built-in check: the model gets many small questions, and fixed rules check every answer. Your own instructions replace it by a single request, which usually gives more wrong notes.' }),
        resetButton('Remove your own instructions for Review?', ui.reviewPrompt, () => ''),
        field('Revise prompt', ui.revisePrompt), resetButton('Reset this prompt to its default?', ui.revisePrompt, () => Contract.defaultPrompts(promptLanguage()).revise)
      ])
    ]);
    // Workflow controls live in the report toolbar; setup lives in the settings sheet; notes in the side tab.
    ui.setup = node('button', { id: 'aiSetup', type: 'button', text: 'Set up AI' });
    ui.chip = node('button', { id: 'aiChip', type: 'button', class: 'ai-chip' });
    ui.clear = node('button', { id: 'aiClear', type: 'button', class: 'ai-clear', text: 'Close AI results', hidden: true });
    ui.banner = node('div', { id: 'aiBanner', class: 'ai-banner ai-panel' }, [ui.destination, ui.status, ui.step, ui.clear, ui.rawBox]);
    hosts.settings.replaceChildren(connection);
    hosts.actions.replaceChildren(node('div', { class: 'ai-actions', id: 'aiActions' }, [ui.setup, ui.review, ui.draft, ui.revise, ui.cancel]));
    hosts.banner.replaceChildren(ui.banner);
    hosts.notes.replaceChildren(node('div', { class: 'ai-panel' }, [ui.notes]));
    hosts.chip.replaceChildren(ui.chip);
    const roots = [hosts.actions, hosts.banner, hosts.settings, hosts.notes, hosts.chip];
    let inlineNotes = [], inlineCards = [];
    ui.setup.onclick = () => bridge.openSettings('ai');
    ui.chip.onclick = () => (ui.chip.dataset.state === 'locked' ? bridge.openUnlock() : bridge.openSettings('ai'));

    // ---- Settings ------------------------------------------------------
    let settings = { provider: 'none', reportLanguage: 'Same as original', profiles: {} };
    let credentialOrigin = null;
    const clone = value => JSON.parse(JSON.stringify(value));
    const originOf = url => { try { return new URL(url).origin; } catch { return null; } };

    // Browser-local models: one runner owns the worker; folder loads are raced by `folderRevision`.
    let progressMessage = { key: '', suffix: '' }, folderMessage = { key: '', suffix: '' }, folderRevision = 0;
    let ggufProgress = { key: '', suffix: '' }, ggufStatus = { key: '', suffix: '', error: false };
    const ggufRunner = Gguf.createRunner({ onProgress: (key, suffix = '') => {
      ggufProgress = { key, suffix };
      ui.ggufProgress.textContent = t(key) + suffix;
      if (busy) ui.step.textContent = stage && key === 'Generating locally…' ? stage : t(key) + suffix;
    } });
    let stage = ''; // which question of the check in steps is running
    function showStep({ read, total, written, perSecond }) {
      ui.step.textContent = (stage && stage + ' · ') + (total
        ? t('Reading the report') + ': ' + Math.round(100 * read / total) + ' %'
        : t('Writing the answer') + ': ' + written + ' ' + t('tokens') + (perSecond ? ' (' + Math.round(perSecond) + '/s)' : ''));
    }
    const ggufKey = () => { const f = ggufRunner.file; return f ? [f.name, f.size, f.lastModified].join(':') : ''; };
    function setGgufStatus(key, suffix = '', error = false) {
      ggufStatus = { key, suffix, error };
      ui.ggufStatus.textContent = key ? t(key) + suffix : '';
      ui.ggufStatus.classList.toggle('ai-warning', error);
    }
    const runner = Local.createRunner({ onProgress: (key, suffix = '') => { progressMessage = { key, suffix }; ui.progress.textContent = t(key) + suffix; } });
    function setFolderStatus(key, suffix = '', error = false) {
      folderMessage = { key, suffix };
      ui.folderStatus.textContent = key ? t(key) + suffix : '';
      ui.folderStatus.classList.toggle('ai-warning', error);
    }

    // Local presets fall back to the first model of their list.
    function profileFor(provider) {
      const stored = settings.profiles[provider];
      if (provider === 'gguf') return { endpoint: '', model: ggufRunner.file?.name || stored?.model || '' };
      if (isLocal(provider)) {
        const models = Local.modelsFor(provider);
        return { endpoint: '', model: models.includes(stored?.model) ? stored.model : models[0] };
      }
      return stored || Providers.defaultConnection(provider);
    }

    function currentProfile(provider) {
      if (provider === 'gguf') return { endpoint: '', model: ggufRunner.file?.name || settings.profiles.gguf?.model || '' };
      if (isLocal(provider)) return { endpoint: '', model: ui.localModel.value };
      return { endpoint: ui.endpoint.value.trim(), model: ui.model.value.trim(), ...(ui.key.value.trim() ? { apiKey: ui.key.value.trim() } : {}) };
    }

    function fillForm() {
      const provider = settings.provider;
      ui.provider.value = provider;
      const profile = provider === 'none' ? { endpoint: '', model: '', apiKey: '' } : profileFor(provider);
      const local = isLocal(provider);
      ui.endpoint.value = local ? '' : profile.endpoint || '';
      ui.key.value = local ? '' : profile.apiKey || '';
      ui.model.value = local ? '' : profile.model || '';
      if (local) {
        ui.localModel.replaceChildren(...Local.modelsFor(provider).map(m => option(m, Local.MODEL_LABELS[m] || m)));
        ui.localModel.value = profile.model;
      }
      ui.dtype.value = settings.customModelDtype || 'q8';
      ui.language.value = settings.reportLanguage;
      const own = settings.prompts?.review || '';
      ui.reviewPrompt.value = Contract.isDefaultPrompt('review', own) ? '' : own;
      ui.revisePrompt.value = settings.prompts?.revise || Contract.defaultPrompts(promptLanguage()).revise;
      credentialOrigin = originOf(ui.endpoint.value);
      syncControls();
    }

    // Reads the visible form into `settings` and hands a copy to the editor (which persists it without keys).
    function readForm() {
      const provider = ui.provider.value;
      settings.provider = provider;
      settings.reportLanguage = ui.language.value;
      if (provider !== 'none') settings.profiles[provider] = currentProfile(provider);
      settings.customModelDtype = ui.dtype.value;
      syncDefaultPrompts();
      // The stored form always has both prompts; the unchanged one for Review stands for the check in steps.
      const prompts = { review: ownReview() || Contract.defaultPrompts(promptLanguage()).review, revise: ui.revisePrompt.value };
      if (Contract.isDefaultPrompt('review', prompts.review) && Contract.isDefaultPrompt('revise', prompts.revise)) delete settings.prompts;
      else if (prompts.revise.trim()) settings.prompts = prompts;
      bridge.setAi(clone(settings));
      syncControls();
      refresh();
    }

    /* Default prompts follow the author's language: the report language when set, otherwise the
       interface language. Edited prompts are kept as written. */
    function promptLanguage() {
      return settings.reportLanguage === 'German' ? 'de' : settings.reportLanguage === 'English' ? 'en' : bridge.uiLanguage() === 'de' ? 'de' : 'en';
    }
    function syncDefaultPrompts() {
      if (Contract.isDefaultPrompt('revise', ui.revisePrompt.value)) ui.revisePrompt.value = Contract.defaultPrompts(promptLanguage()).revise;
    }
    // The user's own instructions for Review; empty: the check in steps.
    function ownReview() {
      const text = ui.reviewPrompt.value;
      return text.trim() && !Contract.isDefaultPrompt('review', text) ? text : '';
    }

    function syncControls() {
      const provider = ui.provider.value, none = provider === 'none', local = isLocal(provider);
      const custom = local && ui.localModel.value === Local.CUSTOM_MODEL;
      const gguf = provider === 'gguf';
      ui.apiRows.hidden = none || local || gguf;
      ui.modelField.hidden = local || none || gguf;
      ui.ggufRows.hidden = !gguf;
      ui.coresHint.hidden = !(gguf || provider === 'wasm') || root.crossOriginIsolated;
      ui.test.hidden = none;
      const lm = provider === 'lmstudio';
      ui.keyField.hidden = lm;
      ui.keyHint.hidden = lm;
      ui.lmHint.hidden = !lm;
      ui.loadModels.hidden = !(lm || provider === 'compatible');
      ui.localModelField.hidden = !local;
      ui.localRows.hidden = !local;
      ui.gpuHelp.hidden = provider !== 'webllm' || custom;
      ui.cpuHelp.hidden = provider !== 'wasm' || custom;
      ui.customRows.hidden = !custom;
      ui.dtypeField.hidden = runner.bundle?.model === Local.CUSTOM_MODEL && runner.bundle.format === 'mlc';
      const page = local ? Local.downloadPage(ui.localModel.value) : null;
      ui.download.hidden = !page;
      if (page) ui.download.href = page;
      ui.test.disabled = none || !!busy;
      for (const b of [ui.review, ui.revise, ui.draft]) { b.hidden = none; b.disabled = !!busy; }
      syncDraft();
      ui.setup.hidden = !none;
      ui.cancel.hidden = !busy;
      renderDestination();
      renderChip();
      ui.banner.hidden = none && !statusMessage.key;
    }

    // A draft needs a section of its own for the impression.
    const impressionSection = () => bridge.getSections().find(s => root.ReportCheck.role(s) === 'impression');
    function syncDraft() { ui.draft.hidden = ui.provider.value === 'none' || !impressionSection(); }

    const PROVIDER_NAMES = { openai: 'OpenAI', gemini: 'Gemini', compatible: 'API', lmstudio: 'LM Studio', webllm: 'on this device', wasm: 'on this device', gguf: 'on this device' };
    function renderChip() {
      const provider = ui.provider.value;
      const needsKey = ['openai', 'gemini'].includes(provider) && !ui.key.value.trim();
      const state = provider === 'none' ? 'off' : needsKey && bridge.vaultState() === 'locked' ? 'locked' : needsKey ? 'nokey' : provider === 'gguf' && !ggufRunner.file ? 'nofile' : 'on';
      ui.chip.dataset.state = state;
      const model = provider === 'gguf' ? (ggufRunner.file?.name || '').replace(/\.gguf$/i, '') : isLocal(provider) ? '' : ui.model.value.trim();
      ui.chip.textContent = state === 'off' ? t('AI off') : state === 'locked' ? t('AI locked') :
        t('AI:') + ' ' + t(PROVIDER_NAMES[provider]) + (model ? ' · ' + model : '') + (state === 'nokey' ? ' · ' + t('key missing') : state === 'nofile' ? ' · ' + t('model file missing') : '');
      ui.chip.title = state === 'locked' ? t('Unlock saved configuration') : t('AI settings');
    }

    // Known only after asking the browser; asked once, when GGUF is first selected.
    let gpu = null;
    function gpuLabel() {
      if (gpu === null) {
        gpu = !!root.navigator?.gpu;
        root.BefundRuntime.hasGpu().then(real => { if (real !== gpu) { gpu = real; renderDestination(); } }, () => {});
      }
      return gpu ? 'WebGPU' : 'CPU';
    }

    function renderDestination() {
      const provider = ui.provider.value;
      if (provider === 'none') { ui.destination.textContent = t('No AI provider selected. Nothing is sent.'); return; }
      if (isLocal(provider)) { ui.destination.textContent = t('Report processing: on this device') + ' · ' + (provider === 'wasm' ? 'CPU / WASM' : 'WebGPU'); return; }
      if (provider === 'gguf') { ui.destination.textContent = t('Report processing: on this device') + ' · GGUF · ' + gpuLabel(); return; }
      let origin;
      try {
        const url = new URL(Providers.validateURL(ui.endpoint.value.trim()));
        // Loopback servers (LM Studio, local OpenAI-compatible servers) process the report on this device.
        if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) { ui.destination.textContent = t('Report processing: on this device') + ' · ' + (provider === 'lmstudio' ? 'LM Studio' : url.host); return; }
        origin = url.origin;
      } catch { origin = t('Choose a valid endpoint.'); }
      ui.destination.textContent = t('Report destination:') + ' ' + origin + (launcher ? ' · ' + t('via local launcher') : '');
    }

    ui.provider.onchange = () => {
      ++modelsTicket;
      readFormFor(settings.provider);
      ++folderRevision;
      runner.stop();
      if (ui.provider.value !== 'gguf' && ggufRunner.active) ggufRunner.stop();
      settings.provider = ui.provider.value;
      fillForm();
      readForm();
      if (settings.provider === 'lmstudio') loadModels();
      // Browser models use several CPU threads only on a cross-origin isolated page (hosted: service worker).
      if (isOnDevice(settings.provider)) root.BefundungstoolIsolation?.enable();
      prepareGguf();
    };
    // Lists the server's models (GET .../models). Sends no report text.
    /* Audit A09: a list that arrives after the provider or endpoint changed is ignored; only the
       latest request counts, and it gives up after 15 s. */
    let modelsTicket = 0;
    async function loadModels() {
      const ticket = ++modelsTicket, provider = ui.provider.value, endpoint = ui.endpoint.value.trim();
      const current = () => ticket === modelsTicket && ui.provider.value === provider && ui.endpoint.value.trim() === endpoint;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15000);
      setStatus('Loading models…');
      try {
        const ids = await Providers.listModels(endpoint, { signal: controller.signal, key: provider === 'lmstudio' ? '' : ui.key.value.trim(), viaLocal: launcher, localToken: launcher ? root.BefundungstoolLocal.token : '' });
        if (!current()) return;
        ui.modelList.replaceChildren(...ids.map(id => node('option', { value: id })));
        if (!ids.length) { setStatus('No models found.', true); return; }
        if (!ui.model.value.trim()) { ui.model.value = ids[0]; readForm(); }
        setStatus('Models found:', false, ' ' + ids.length + ' · ' + ids.join(', '));
      } catch (error) {
        if (!current()) return;
        const [key, suffix] = describeError(error);
        setStatus(key, true, suffix);
      } finally {
        clearTimeout(timer);
      }
    }
    ui.loadModels.onclick = loadModels;
    ui.ggufUnload.onclick = () => ggufRunner.stop();
    ui.ggufFile.addEventListener('change', async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        const info = await Gguf.parse(file);
        ggufRunner.setFile(file);
        const parts = Math.max(1, Gguf.plan(info).length);
        setGgufStatus('GGUF model selected:', ' ' + file.name + ' · ' + (file.size / 2 ** 30).toFixed(1) + ' GB · ' + (info.kvs.get('general.architecture') || '?') + (parts > 1 ? ' · ' + parts + ' ' + t('parts') : ''));
        readForm();
        prepareGguf();
      } catch (error) {
        setGgufStatus(error.message, '', true);
      }
    });
    /* Loads the chosen file right away and lets the model read the instructions that every request starts with,
       up to the point where the report begins. No report text is involved. */
    function prepareGguf() {
      if (settings.provider !== 'gguf' || !ggufRunner.file || busy) return;
      const start = Contract.userInput({ sections: [], template: bridge.getTemplate(), reportLanguage: settings.reportLanguage }).slice(0, -2);
      const prompt = (mode, text) => [{ role: 'system', content: systemPrompt(mode, text, 'gguf') }, { role: 'user', content: start }];
      ggufRunner.prepare([
        ...(ui.revisePrompt.value.trim() ? [prompt('revise', ui.revisePrompt.value)] : []),
        ...(ownReview() ? [prompt('review', ownReview())] : Review.instructions(promptLanguage()).map(content => [{ role: 'system', content }, { role: 'user', content: '' }])),
        [{ role: 'system', content: Draft.instructions(promptLanguage()) }, { role: 'user', content: '' }]
      ]);
    }
    // Saves the outgoing provider's fields before switching.
    function readFormFor(provider) {
      if (provider && provider !== 'none') settings.profiles[provider] = currentProfile(provider);
    }
    ui.localModel.addEventListener('change', () => { ++folderRevision; runner.stop(); readForm(); });
    ui.dtype.addEventListener('change', () => { runner.setDtype(ui.dtype.value); readForm(); });
    ui.unload.onclick = () => runner.stop();
    ui.clearFolder.onclick = () => {
      ++folderRevision;
      runner.setBundle(null);
      setFolderStatus(ui.localModel.value === Local.CUSTOM_MODEL ? 'Choose a custom model folder to continue.' : 'Online model downloads selected.');
      syncControls();
      refresh();
    };
    // Validates the folder for the selected model; a newer selection or a model switch wins the race.
    ui.folder.addEventListener('change', async event => {
      const provider = ui.provider.value, model = ui.localModel.value, ticket = ++folderRevision;
      const files = Array.from(event.target.files || []);
      try {
        const entries = Local.modelFolderEntries(files);
        if (!isLocal(provider)) throw Error('Choose browser CPU or WebGPU mode first.');
        const description = model === Local.CUSTOM_MODEL ? await Local.describeCustomModel(entries, provider, ui.dtype.value) : null;
        if (!description) Local.validateModelBundle(model, entries);
        if (ticket !== folderRevision || provider !== ui.provider.value || model !== ui.localModel.value) return;
        const name = files[0]?.webkitRelativePath?.split('/')[0] || 'Local model';
        runner.setBundle({ model, entries, ...description, name });
        if (description?.dtype) ui.dtype.value = description.dtype;
        setFolderStatus('Local model files loaded:', ' ' + entries.length + ' · ' + name + (description ? ' · ' + description.format.toUpperCase() : ''));
        readForm();
      } catch (error) {
        if (ticket === folderRevision) setFolderStatus(error.message, '', true);
      } finally {
        event.target.value = '';
      }
    });
    function endpointEdited() {
      const origin = originOf(ui.endpoint.value.trim());
      if (ui.key.value && origin !== credentialOrigin) {
        ui.key.value = '';
        setStatus('API key cleared because the endpoint origin changed. Enter the key for this endpoint.', true);
      }
      credentialOrigin = origin;
      readForm();
    }
    ui.endpoint.addEventListener('input', endpointEdited);
    ui.endpoint.addEventListener('change', endpointEdited);
    ui.key.addEventListener('input', () => { credentialOrigin = originOf(ui.endpoint.value.trim()); readForm(); });
    for (const e of [ui.model, ui.reviewPrompt, ui.revisePrompt]) e.addEventListener('input', readForm);
    ui.language.addEventListener('change', readForm);

    // ---- Status ---------------------------------------------------------
    let statusMessage = { key: '', error: false, suffix: '' };
    function setStatus(key, error = false, suffix = '') {
      statusMessage = { key, error, suffix };
      ui.status.textContent = key ? t(key) + suffix : '';
      ui.status.className = error ? 'ai-error' : '';
      ui.step.textContent = '';
      ui.banner.hidden = ui.provider.value === 'none' && !key;
    }
    function describeError(error) {
      if (error?.name === 'AbortError') return ['Cancelled or timed out.', ''];
      if (error?.name === 'TypeError') return [Providers.connectionError(launcher, ui.provider.value), ''];
      // Too long for the model: one specific message, with token counts when known.
      if (error?.name === 'ProviderError' && error.code === 'context') {
        const n = value => Number(value).toLocaleString(bridge.uiLanguage() === 'de' ? 'de-DE' : 'en-US');
        return [error.hint, error.tokens ? ' (' + t('about') + ' ' + n(error.tokens.used) + ' / ' + n(error.tokens.limit) + ' ' + t('tokens') + ')' : ''];
      }
      if (error?.name === 'ProviderError') return [error.hint, (error.status ? ' (HTTP ' + error.status + ')' : '') + (error.code ? ' [' + error.code + ']' : '')];
      return [String(error?.message || 'Provider request failed.'), ''];
    }

    // ---- Results ----------------------------------------------------------
    let busy = null;               // AbortController of the running request
    let notes = null;              // { snapshot, issues, rules, changes, checked?, time }; rules: contradictions found by fixed rules
    let revision = null;           // { snapshot, time, sections: [{ id, label, original, protected, proposed, tidied, facts, applied, discarded, el }] }
                                   // a draft of the impression is a revision with one section and `lines`: [{ text, sources }]
    let notesFailed = false, revisionFailed = false, draftEditedDuringRequest = false;

    function snapshot(mode) {
      return {
        mode,
        // Sections kept away from the AI are recorded without their text: the model never sees them,
        // so editing them leaves a result current, while switching a section on or off makes it outdated.
        sections: bridge.getSections().map(s => s.ai === false ? { id: s.id, ai: false } : { id: s.id, text: s.text, protected: s.protected }),
        template: bridge.getTemplate(),
        reportLanguage: settings.reportLanguage,
        provider: settings.provider,
        endpoint: settings.provider === 'none' ? '' : profileFor(settings.provider).endpoint,
        model: settings.provider === 'none' ? '' : profileFor(settings.provider).model,
        prompt: mode === 'draft' ? 'draft:' + promptLanguage() : mode === 'review' ? ownReview() || 'steps:' + promptLanguage() : ui.revisePrompt.value,
        modelFiles: settings.provider === 'gguf' ? ggufKey() : runner.bundle && runner.bundle.model === profileFor(settings.provider).model ? runner.bundle.revision : 0
      };
    }
    const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const now = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    /* A result is current only while the complete request input is unchanged: every section, frozen
       text, template, language, connection, model and prompt (the model saw all sent sections, so an edit
       elsewhere can invalidate a suggestion; sections switched off for AI count only by that switch). Sections changed by applying a suggestion from the same
       result are expected (`result.expected`, shared by the notes and the revision of one request),
       so several suggestions can be applied one after another without a warning. */
    function resultStale(result) {
      if (!result) return false;
      const base = result.snapshot;
      const sections = base.sections.map(s => result.expected?.get(s.id) || s);
      return !same({ ...base, sections }, snapshot(base.mode));
    }
    function sectionStale(section) {
      return !bridge.getSections().some(s => s.id === section.id) || resultStale(revision);
    }

    // Notes: full list in the side tab (click jumps to the section) and a short note under each section.
    function renderNotes() {
      ui.notes.replaceChildren();
      inlineNotes.forEach(n => n.remove());
      inlineNotes = [];
      // Notes are shown as plain text: "**linker** Oberlappen" would only show the marks.
      const unmarked = text => text.replace(/\*\*/g, '');
      const issues = notes ? [...notes.rules.map(ruleIssue), ...notes.issues.map(i => ({ ...i, category: unmarked(i.category), detail: unmarked(i.detail) }))] : [];
      bridge.setNotesCount(issues.length);
      if (!notes) { ui.notes.append(node('p', { class: 'hint', text: 'Run Review or Revise to see notes here.' })); return; }
      const labels = Object.fromEntries(notes.snapshot.sections.map(s => [s.id, bridge.getSections().find(x => x.id === s.id)?.label || s.id]));
      ui.notes.append(node('h3', { text: 'Review notes' }));
      const provenance = node('p', { class: 'hint ai-provenance' });
      ui.notes.append(provenance);
      if (notes.checked) { const p = node('p', { class: 'hint ai-checked' }); p.textContent = checkedText(notes.checked); ui.notes.append(p); }
      if (!notes.issues.length) ui.notes.append(node('p', { class: 'hint', text: 'The model flagged no potential inconsistencies. This does not establish clinical correctness.' }));
      for (const issue of issues) {
        const item = node('button', { type: 'button', class: 'ai-issue' });
        const heading = node('strong');
        heading.textContent = issue.category + (issue.section ? ' · ' + labels[issue.section] : '');
        item.append(heading, document.createTextNode(issue.detail));
        item.disabled = !issue.section;
        item.onclick = () => issue.section && showIssue(issue);
        ui.notes.append(item);
        if (issue.section) {
          const inline = node('div', { class: 'ai-inline-note', role: 'note' });
          const strong = node('strong');
          strong.textContent = issue.category + ': ';
          inline.append(strong, document.createTextNode(issue.detail));
          bridge.sectionHost(issue.section).prepend(inline);
          inlineNotes.push(inline);
        }
      }
      if (notes.changes.length) {
        const p = node('p', { class: 'hint' });
        p.textContent = t('Language edits: ') + notes.changes.join(' · ');
        ui.notes.append(p);
      }
    }

    // Two places of the report: label, quote, label, quote. The note leads to the first one.
    function pairIssue(category, first, second) {
      const label = id => bridge.getSections().find(s => s.id === id)?.label || id;
      return { category, section: first.sectionId, spot: first, detail: [first, second].filter(Boolean).map(p => label(p.sectionId) + ': „' + p.text + '“').join(' – ') };
    }
    // A contradiction found by the fixed rules of the copy check (src/core/check-panel.js), shown like a note.
    const ruleIssue = ({ title, first, second }) => pairIssue(t(title) + ' (' + t('Fixed rule, no AI') + ')', first, second);

    // Jumps to the words of a note. After an edit they may stand elsewhere, or no longer at all.
    function showIssue({ section, spot }) {
      const text = bridge.getSections().find(s => s.id === section)?.text ?? '';
      const at = !spot ? -1 : text.startsWith(spot.text, spot.start) ? spot.start : text.indexOf(spot.text);
      if (at < 0) bridge.focusSection(section);
      else bridge.show({ sectionId: section, start: at, end: at + spot.text.length });
    }
    function checkedText({ statements, unusable }) {
      const scope = statements
        ? t('Compared with the findings:') + ' ' + statements + ' ' + t(statements === 1 ? 'statement of the impression' : 'statements of the impression') + '.'
        : t('Only the spelling was checked: this needs findings and an impression.');
      return scope + (unusable ? ' ' + unusable + ' ' + t(unusable === 1 ? 'unusable answer of the model was left out.' : 'unusable answers of the model were left out.') : '');
    }

    function renderDiff(target, before, after) {
      target.replaceChildren();
      const diff = Diff.textDiff(before, after);
      for (const part of diff.parts) {
        const e = document.createElement(part.kind === 'delete' ? 'del' : part.kind === 'insert' ? 'ins' : 'span');
        e.textContent = part.text;
        if (part.kind !== 'equal' && Diff.hasSensitiveWording(part.text)) e.className = 'sensitive-change';
        target.append(e);
      }
    }

    // Changed facts that the model brought in: what the user changed in the suggestion needs no question.
    function changedFacts(section, text) {
      if (!section.facts.length || text === section.proposed) return section.facts;
      return Facts.byModel(section.facts, Facts.changes(section.original, text));
    }
    const FACT_LABELS = { number: 'Number', side: 'Side', negation: 'Negation', certainty: 'Certainty', other: 'Other statement', added: 'New', missing: 'Missing' };
    function factLines(facts) {
      const cut = text => (text.length > MAX_FACT ? text.slice(0, MAX_FACT - 1) + '…' : text);
      const quoted = text => (text ? '„' + cut(text) + '“' : t('none'));
      const side = value => t(value === 'right+left' || value === 'left+right' ? 'right and left' : value || 'none');
      const lines = facts.slice(0, MAX_FACTS).map(({ kind, before, after, swapped }) => {
        if (swapped) return t(kind === 'side' ? 'Sides assigned differently' : 'Numbers assigned differently') + ': ' + quoted(after);
        if (kind === 'added' || kind === 'missing') return t(FACT_LABELS[kind]) + ': ' + quoted(after || before);
        const show = kind === 'side' ? side : kind === 'number' || kind === 'other' ? value => value || t('none') : quoted;
        return t(FACT_LABELS[kind]) + ': ' + show(before) + ' → ' + show(after);
      });
      if (facts.length > MAX_FACTS) lines.push('+ ' + (facts.length - MAX_FACTS) + ' ' + t('more'));
      return lines;
    }

    /* A drafted impression: each line with the sentences of the findings it rests on, what the fixed rules did not find
       there, and what the draft leaves out. A click on a sentence shows it in the report. */
    function markText({ kind, before, after, swapped, says }) {
      const quoted = text => '„' + text + '“', side = text => t(text.includes('+') ? 'right and left' : text || 'none');
      const instead = text => ' (' + t('findings:') + ' ' + text + ')';
      if (swapped) return t(kind === 'side' ? 'Sides assigned differently' : 'Numbers assigned differently');
      if (kind === 'number') return after;
      if (kind === 'side') return side(after) + instead(side(before));
      if (kind === 'negation') return t(says ? 'excluded or normal' : 'present, but excluded or normal in the findings');
      if (kind === 'certainty') return t(says ? 'suspicion' : 'certain, but only suspected in the findings');
      if (kind === 'added' || kind === 'elsewhere') return t(after.includes(', ') ? 'the words' : 'the word') + ' ' + quoted(after) + (kind === 'elsewhere' ? ' (' + t('in another sentence') + ')' : '');
      if (kind === 'diagnosis') return t('Diagnosis') + ' ' + quoted(after);
      return quoted(after) + instead(quoted(before));
    }
    // A word that is new or stands in another sentence is often only another way to say it.
    const HARD_MARK = mark => mark.kind !== 'added' && mark.kind !== 'elsewhere';
    function renderDraftLines(target, section, text) {
      const { rows, left } = Draft.check(text, section.lines, section.basis);
      const source = s => {
        const b = node('button', { type: 'button', class: 'ai-source' });
        b.textContent = '„' + s.said + '“';
        b.onclick = () => showIssue({ section: s.sectionId, spot: s });
        return b;
      };
      const marks = list => {
        const p = node('p', { class: list.some(HARD_MARK) ? 'ai-warning' : 'hint' });
        p.textContent = t('Not covered by these sentences:') + ' ' + list.map(markText).join(' · ');
        return p;
      };
      const items = rows.map(row => {
        const line = node('p', { class: 'ai-draft-line' });
        line.textContent = row.text;
        const known = section.lines.some(l => l.text === row.text);
        const basis = row.sources.length ? row.sources.map(source) : [node('span', { class: 'hint', text: known ? 'No sentence of the findings named' : 'Changed by you' })];
        return node('li', {}, [line, node('div', { class: 'ai-sources' }, basis), ...(row.marks.length ? [marks(row.marks)] : [])]);
      });
      target.replaceChildren(node('ul', { class: 'ai-draft-lines' }, items),
        ...(left.length ? [node('div', { class: 'ai-left' }, [node('p', { class: 'hint', text: 'Not mentioned in the draft:' }), ...left.map(source)])] : []));
      return rows.flatMap(row => row.marks);
    }

    // Suggestions appear directly under the section they change, as a diff with explicit actions.
    function renderRevision() {
      inlineCards.forEach(n => n.remove());
      inlineCards = [];
      if (!revision) return;
      for (const s of revision.sections.filter(x => x.lines || x.proposed !== x.original)) {
        const diff = node('div', { class: s.lines ? 'ai-draft-body' : 'diff-body' });
        const draft = node('textarea', { class: 'ai-draft', rows: '4', 'data-section': s.id, 'aria-label': s.label });
        draft.value = s.proposed;
        const renderText = () => { if (s.lines) renderDraftLines(diff, s, draft.value); else renderDiff(diff, s.original, draft.value); };
        draft.addEventListener('input', () => { if (busy) draftEditedDuringRequest = true; renderText(); renderFacts(); });
        const draftField = field(s.lines ? 'Edit draft' : 'Edit suggestion', draft);
        draftField.hidden = true;
        const state = node('span', { class: 'ai-section-state' });
        const frozenWarning = node('p', { class: 'ai-warning', text: 'The AI changed frozen text in this section. Check it before applying.', hidden: s.protectedOk });
        const headingWarning = node('p', { class: 'ai-warning ai-heading-warning', text: 'The AI removed, reordered or merged headings in this section. Check it before applying.', hidden: s.headingsOk });
        const factWarning = node('div', { class: 'ai-warning ai-facts' });
        const renderFacts = () => {
          const facts = changedFacts(s, draft.value);
          factWarning.hidden = !facts.length;
          factWarning.replaceChildren(node('p', { text: 'The AI changed what the report says:' }), node('ul', {}, factLines(facts).map(line => { const item = node('li'); item.textContent = line; return item; })));
        };
        const tidied = node('p', { class: 'hint ai-tidied', text: 'Formatting or a title added by the model was removed.', hidden: !s.tidied });
        const buttons = node('div', { class: 'ai-section-actions' }, [
          node('button', { type: 'button', class: 'primary', 'data-apply': 'replace', text: s.lines && s.original.trim() ? 'Replace' : 'Apply' }),
          ...(s.lines && !s.original.trim() ? [] : [node('button', { type: 'button', 'data-apply': 'append', text: 'Append' })]),
          node('button', { type: 'button', 'data-action': 'edit', text: 'Edit' }),
          node('button', { type: 'button', 'data-apply': 'discard', text: 'Discard' })
        ]);
        buttons.onclick = event => {
          const button = event.target.closest('button');
          if (button?.dataset.action === 'edit') { draftField.hidden = !draftField.hidden; if (!draftField.hidden) draft.focus(); return; }
          if (button?.dataset.apply) applySection(s, button.dataset.apply, draft.value);
        };
        const head = node('div', { class: 'ai-section-head' }, [node('span', { class: 'ai-label', text: s.lines ? 'Draft of the impression' : 'AI suggestion' }), state]);
        const about = s.lines ? [node('p', { class: 'hint', text: 'Written by the model from the findings. Fixed rules compared every line with the sentences below it.' })] : [];
        const card = node('section', { class: 'ai-section', 'data-section': s.id, 'aria-label': s.label }, [head, ...about, frozenWarning, headingWarning, factWarning, diff, tidied, draftField, buttons]);
        renderText();
        renderFacts();
        s.el = { card, state, buttons, draft };
        bridge.sectionHost(s.id).append(card);
        inlineCards.push(card);
      }
      refresh();
    }

    function applySection(section, mode, text) {
      if (section.applied || section.discarded) return;
      if (mode === 'discard') { section.discarded = true; removeCard(section); return; }
      const reasons = [];
      if (sectionStale(section) || revisionFailed) reasons.push(t('This result is outdated or the latest request failed.'));
      if (!section.lines && !Contract.protectedIntact(section.protected, text)) reasons.push(t('The AI changed frozen text in this section.'));
      if (!section.lines && !Contract.headingsIntact(section.original, text)) reasons.push(t('The AI removed, reordered or merged headings in this section.'));
      // Appending leaves the original in place, so nothing goes missing.
      const facts = changedFacts(section, text).filter(c => mode !== 'append' || c.after);
      const invented = section.lines ? Draft.check(text, section.lines, section.basis).rows.flatMap(row => row.marks).filter(HARD_MARK) : [];
      if (invented.length) reasons.push([t('The draft says something that the findings do not say:'), ...invented.slice(0, MAX_FACTS).map(mark => '– ' + markText(mark))].join('\n'));
      if (facts.length) reasons.push([t('The AI changed what the report says:'), ...factLines(facts).map(line => '– ' + line)].join('\n'));
      if (reasons.length && !bridge.confirm(reasons.join('\n\n') + '\n\n' + t('Apply anyway?'))) return;
      const result = bridge.apply(section.id, text, mode);
      if (!result.ok) { bridge.notify(result.message); return; }
      section.applied = mode;
      const after = bridge.getSections().find(s => s.id === section.id);
      if (after && revision?.expected) revision.expected.set(section.id, { id: after.id, text: after.text, protected: after.protected });
      bridge.notify('Applied to the report.');
      removeCard(section);
      refresh();
    }

    // Applied or discarded suggestions disappear; "Close AI results" removes everything without a new report.
    function removeCard(section) {
      if (section.el) { section.el.card.remove(); inlineCards = inlineCards.filter(c => c !== section.el.card); section.el = null; }
      syncClear();
    }
    function syncClear() { ui.clear.hidden = !(notes || inlineCards.length); }
    ui.clear.onclick = () => { clearResults(); bridge.notify('AI results closed.'); };

    // Cheap update of outdated/provenance labels; called on every editor change.
    function refresh() {
      syncDraft();
      const provenance = ui.notes.querySelector('.ai-provenance');
      if (provenance && notes) {
        const stale = resultStale(notes);
        provenance.textContent = notesFailed ? t('Previous result: the latest request did not complete.') : stale ? t('Outdated: the report changed after this result was generated.') : t('Generated') + ' ' + notes.time;
        provenance.classList.toggle('ai-warning', notesFailed || stale);
      }
      if (!revision) return;
      for (const s of revision.sections) {
        if (!s.el) continue;
        const done = s.applied || s.discarded;
        const stale = !done && (sectionStale(s) || revisionFailed);
        s.el.state.textContent = s.applied ? t('Applied') : s.discarded ? t('Discarded') : revisionFailed ? t('Previous result: the latest request did not complete.') : stale ? t('Outdated: the report changed after this result was generated.') : t('Generated') + ' ' + revision.time;
        s.el.state.classList.toggle('ai-warning', stale);
        s.el.card.classList.toggle('ai-done', !!done);
        s.el.buttons.querySelectorAll('button').forEach(b => { b.disabled = !!done; });
        s.el.draft.readOnly = !!done;
      }
    }

    // ---- Requests ----------------------------------------------------------
    function setBusy(controller) {
      busy = controller;
      ui.cancel.disabled = !controller;
      ui.banner.classList.toggle('ai-busy', !!controller);
      syncControls();
    }
    ui.cancel.onclick = () => busy?.abort();

    function connectionParts() {
      const provider = settings.provider;
      if (provider === 'none') throw new Providers.ProviderError('Choose an AI provider.');
      const profile = profileFor(provider);
      return { provider, endpoint: profile.endpoint, key: profile.apiKey || '', model: profile.model };
    }

    // Small CPU models follow the JSON contract more reliably with an example (as in Report Studio).
    const systemPrompt = (mode, prompt, provider) => Contract.systemPrompt(mode, prompt, bridge.uiLanguage(), { example: provider === 'wasm', promptLanguage: promptLanguage() });

    // One request with the whole report: Revise, and Review with the user's own instructions.
    async function askOnce(mode, prompt, sections, template, connection, signal) {
      const { provider } = connection;
      const input = Contract.userInput({ sections, template, reportLanguage: settings.reportLanguage });
      const text = await send(connection, { system: systemPrompt(mode, prompt, provider), input, grammar: provider === 'gguf' && Contract.responseGrammar(mode, { sections }), schema: Contract.responseSchema(mode, { sections }), maxTokens: Contract.outputTokens(mode, sections) }, signal);
      try {
        return Contract.parse(text, mode, sections.map(s => s.id));
      } catch {
        throw Object.assign(new Error('The model did not return valid structured output. No result was accepted.'), { answer: text });
      }
    }
    /* Review in small steps (review.js). What a fixed rule of the copy check has already found is not repeated.
       renew: every question gets the full time again. */
    async function askInSteps(sections, rules, connection, signal, renew) {
      const { conflicts, typos, ...checked } = await Review.run(sections, {
        language: promptLanguage(), parallel: PARALLEL[connection.provider] || 1,
        onStep: ({ step, index, count }) => { stage = t(REVIEW_STEPS[step]) + (count > 1 ? ' (' + index + '/' + count + ')' : ''); ui.step.textContent = stage; },
        ask: question => { renew(); return send(connection, { ...question, temperature: 0 }, signal); }
      });
      const overlap = (a, b) => a?.sectionId === b.sectionId && a.start < b.end && b.start < a.end;
      const known = c => rules.some(r => [c.first, c.second].every(place => overlap(r.first, place) || overlap(r.second, place)));
      return {
        checked, changes: [],
        issues: [
          ...conflicts.filter(c => !known(c)).map(c => pairIssue(t(CONFLICT_TITLES[c.kind]), c.first, c.second)),
          ...typos.map(({ first, right }) => ({ category: t('Spelling'), section: first.sectionId, spot: first, detail: '„' + first.text + '“ → „' + right + '“' }))
        ]
      };
    }

    // Draft of the impression (draft.js): one request with the sent sections except the impression itself.
    async function askDraft(target, basis, template, connection, signal) {
      const question = Draft.question(basis, { language: promptLanguage(), style: template.style });
      const text = await send(connection, { ...question, temperature: 0 }, signal), lines = question.read(text);
      if (!lines) throw Object.assign(new Error('The model did not return valid structured output. No result was accepted.'), { answer: text });
      return { id: target.id, label: target.label, original: target.text, protected: target.protected, proposed: lines.map(l => l.text).join('\n'), lines, basis, tidied: false, facts: [], protectedOk: true, headingsOk: true, applied: false, discarded: false, el: null };
    }

    async function runAction(mode) {
      if (busy) return;
      const before = snapshot(mode);
      // Empty sections are not sent: models tend to invent content for them (seen with local fine-tunes).
      // Sections the user switched off for AI ("Nicht an KI") are never sent either.
      const target = mode === 'draft' ? impressionSection() : null;
      const filled = bridge.getSections().filter(s => s.text.trim() && s.id !== target?.id);
      const sections = filled.filter(s => s.ai !== false);
      const skipped = filled.length - sections.length;
      if (target && !Draft.question(sections)) { setStatus(filled.length && !sections.length ? 'All sections with text are switched off for AI. Nothing was sent.' : 'Enter findings first: the draft is written from them.', true); return; }
      if (!sections.length) { setStatus(skipped ? 'All sections with text are switched off for AI. Nothing was sent.' : 'Enter a report first.', true); return; }
      ui.rawBox.hidden = true;
      ui.raw.textContent = '';
      const controller = new AbortController();
      let timer = 0;
      const renew = () => {
        clearTimeout(timer);
        timer = setTimeout(() => controller.abort(), isOnDevice(settings.provider) ? LOCAL_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
      };
      renew();
      draftEditedDuringRequest = false;
      setBusy(controller);
      setStatus({ review: 'Reviewing…', revise: 'Revising…', draft: 'Drafting…' }[mode]);
      try {
        const connection = connectionParts();
        if (target) {
          const section = await askDraft(target, sections, before.template, connection, controller.signal);
          if (draftEditedDuringRequest) throw new Error('Draft changed during generation. Your edits were kept; run the draft again.');
          revision = { snapshot: before, expected: new Map(), time: now(), sections: [section] };
          revisionFailed = false;
          renderRevision();
          syncClear();
          const changed = !same(before, snapshot(mode));
          setStatus(changed ? 'Inputs changed during the request. Run the action again.' : 'Draft complete. Compare it with the findings before applying it.', changed,
            skipped ? ' · ' + skipped + ' ' + t(skipped === 1 ? 'section not sent' : 'sections not sent') : '');
          bridge.focusSection(target.id, { scrollOnly: true });
          return;
        }
        const rules = bridge.contradictions(filled);
        const inSteps = mode === 'review' && !ownReview();
        const parsed = inSteps
          ? await askInSteps(sections, rules, connection, controller.signal, renew)
          : await askOnce(mode, before.prompt, sections, before.template, connection, controller.signal);
        if (mode === 'revise' && draftEditedDuringRequest) throw new Error('Draft changed during generation. Your edits were kept; run Revise again.');
        const time = now();
        const expected = new Map();
        notes = { snapshot: before, expected, issues: parsed.issues, rules, changes: parsed.changes, checked: parsed.checked, time };
        notesFailed = false;
        if (mode === 'revise') {
          const proposals = new Map(parsed.sections.map(s => [s.id, s.text]));
          revision = {
            snapshot: before, expected, time,
            sections: sections.filter(s => proposals.has(s.id)).map(s => {
              const answer = proposals.get(s.id), tidy = Facts.tidy(s.text, answer, s);
              const proposed = Contract.protectedIntact(s.protected, answer) && !Contract.protectedIntact(s.protected, tidy) ? answer : tidy;
              return { id: s.id, label: s.label, original: s.text, protected: s.protected, proposed, tidied: proposed !== answer, facts: Facts.changes(s.text, proposed), protectedOk: Contract.protectedIntact(s.protected, proposed), headingsOk: Contract.headingsIntact(s.text, proposed), applied: false, discarded: false, el: null };
            })
          };
          revisionFailed = false;
          renderRevision();
        }
        renderNotes();
        refresh();
        syncClear();
        const changedMeanwhile = !same(before, snapshot(mode));
        const proposals = mode === 'revise' ? revision.sections.filter(s => s.proposed !== s.original).length : 0;
        setStatus(changedMeanwhile ? 'Inputs changed during the request. Run the action again.' : mode === 'review' ? 'Review complete. Check the notes.' :
          proposals ? 'Revision complete. Check every change before applying it.' : 'Revision complete. No text changes proposed.', changedMeanwhile,
          (!changedMeanwhile && proposals ? ' (' + proposals + ' ' + t(proposals === 1 ? 'suggestion' : 'suggestions') + ')' : '') +
          (skipped ? ' · ' + skipped + ' ' + t(skipped === 1 ? 'section not sent' : 'sections not sent') : ''));
        if (proposals) bridge.focusSection(revision.sections.find(s => s.proposed !== s.original).id, { scrollOnly: true });
      } catch (error) {
        if (mode !== 'review' && revision) revisionFailed = true;
        if (mode !== 'draft' && notes) notesFailed = true;
        refresh();
        if (typeof error?.answer === 'string') { ui.raw.textContent = error.answer.slice(0, RAW_LIMIT); ui.rawBox.hidden = false; }
        const [key, suffix] = describeError(error);
        setStatus(key, true, suffix);
      } finally {
        clearTimeout(timer);
        stage = '';
        setBusy(null);
      }
    }
    ui.review.onclick = () => runAction('review');
    ui.revise.onclick = () => runAction('revise');
    ui.draft.onclick = () => runAction('draft');

    /* Limits fixed in the ported worker sources (local.js): Transformers.js generates at most 1,024 new
       tokens (its prompt limit of 2,048 is checked exactly in the worker); WebLLM at most 2,048 new tokens,
       and the prebuilt Qwen3 MLC models run with a 4,096-token context. An answer that cannot fit is not
       requested at all (estimate: AiContract.estimateTokens). */
    function checkLocalFit(request, promptText, minOutput) {
      const cpu = Local.usesCpuWorker(request, runner.bundle);
      const prompt = Contract.estimateTokens(promptText) + 64;
      const tooLong = (used, limit) => new Providers.ProviderError(Providers.TOO_LONG, { code: 'context', tokens: { used, limit } });
      if (cpu && minOutput > 1024) throw tooLong(minOutput, 1024);
      if (!cpu && (minOutput > 2048 || prompt + minOutput > 4096)) throw tooLong(prompt + minOutput, minOutput > 2048 && prompt + minOutput <= 4096 ? 2048 : 4096);
    }

    /* Sends one question and returns the text of the answer. API providers go through fetch; browser-local providers
       through the worker runner. Never both.
       schema, grammar: the enforced answer format (the grammar is for GGUF files); maxTokens: what a complete answer
       needs. Both are omitted for the connection test. */
    async function send(connection, question, signal) {
      const data = await request(connection, question, signal);
      return Providers.responseText(data, isOnDevice(connection.provider) ? 'compatible' : connection.provider);
    }
    function request({ provider, endpoint, key, model }, { system, input, schema, grammar, maxTokens, temperature }, signal) {
      if (provider === 'gguf') return ggufRunner.request([{ role: 'system', content: system }, { role: 'user', content: input }], { grammar, signal, onStep: showStep, ...(maxTokens ? { minOutput: maxTokens } : {}), ...(temperature === undefined ? {} : { temperature }) });
      if (isLocal(provider)) {
        const local = Local.buildLocalRequest(provider, model, system, input);
        if (maxTokens) checkLocalFit(local, system + input, maxTokens);
        return runner.request(local, signal);
      }
      const api = Providers.buildRequest(provider, endpoint, key, model, system, input, { schema });
      return Providers.sendRequest(api, {
        provider, signal, viaLocal: launcher, localToken: launcher ? root.BefundungstoolLocal.token : '',
        onRetry: ({ status, attempt, seconds }) => setStatus('Temporary provider failure. Retrying', false, ` ${attempt}/2 (HTTP ${status}, ${seconds} s)…`)
      });
    }

    ui.test.onclick = async () => {
      if (busy) return;
      const local = isOnDevice(settings.provider);
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), local ? LOCAL_TIMEOUT_MS : TEST_TIMEOUT_MS);
      setBusy(controller);
      setStatus(local ? 'Loading browser model and testing local generation…' : 'Testing connection (small billable request)…');
      try {
        await send(connectionParts(), { system: 'Return JSON only.', input: 'Return {"connected":true}.' }, controller.signal);
        setStatus('Connection successful.');
      } catch (error) {
        const [key, suffix] = describeError(error);
        setStatus(key, true, suffix);
      } finally {
        clearTimeout(timer);
        setBusy(null);
      }
    };

    // ---- Public API ---------------------------------------------------------
    function applyLanguage() {
      syncDefaultPrompts();
      for (const rootNode of [...roots, ...inlineCards, ...inlineNotes]) rootNode.querySelectorAll('[data-ai-text]').forEach(e => { e.textContent = t(e.dataset.aiText); });
      renderChip();
      ui.progress.textContent = progressMessage.key ? t(progressMessage.key) + progressMessage.suffix : '';
      ui.ggufProgress.textContent = ggufProgress.key ? t(ggufProgress.key) + ggufProgress.suffix : '';
      setGgufStatus(ggufStatus.key, ggufStatus.suffix, ggufStatus.error);
      setFolderStatus(folderMessage.key, folderMessage.suffix, ui.folderStatus.classList.contains('ai-warning'));
      renderDestination();
      setStatus(statusMessage.key, statusMessage.error, statusMessage.suffix);
      refresh();
    }
    function setSettings(next) {
      settings = next ? clone(next) : { provider: 'none', reportLanguage: 'Same as original', profiles: {} };
      fillForm();
      refresh();
    }
    function clearResults() {
      busy?.abort();
      notes = null; revision = null; notesFailed = false; revisionFailed = false;
      renderNotes(); renderRevision();
      ui.raw.textContent = ''; ui.rawBox.hidden = true;
      setStatus('');
      syncClear();
    }

    setSettings(bridge.getAi());
    renderNotes();
    applyLanguage();
    return { refresh, applyLanguage, setSettings, clearResults, renderChip };
  }

  return { DE, mount };
});
