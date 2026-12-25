const sectionNames={indication:'Clinical indication',technique:'Technique',comparison:'Comparison',findings:'Findings',impression:'Impression',freestyle:'Freestyle report',combined:'Findings and impression'};
let language='de';
const translations={
'Chest radiograph report':'Röntgen-Thorax (gemeinsamer Befund)','Category':'Kategorie','Favorite':'Favorit','Match capitalization':'Großschreibung übernehmen','Typed with a capital first letter (Re), the text starts with a capital letter (Rechts).':'Mit großem Anfangsbuchstaben getippt (Re), beginnt der Text groß (Rechts).','General':'Allgemein',
'Undo':'Rückgängig','Nothing to undo':'Nichts zum Rückgängigmachen','Change undone':'Änderung rückgängig gemacht','Change redone':'Änderung wiederhergestellt',
'Macro type':'Makrotyp','Tab macro (.code + Tab)':'Tab-Makro (.Kürzel + Tab)','Word expansion (code + Space)':'Wortersetzung (Kürzel + Leertaste)','Shortcut code':'Kürzel','Space':'Leertaste','Word expansion':'Wortersetzung','Tab macro':'Tab-Makro','Right (word expansion)':'Rechts (Wortersetzung)','Tab codes start with a period, e.g. .normal.':'Tab-Kürzel beginnen mit einem Punkt, z. B. .normal.','Word codes contain letters, numbers, underscores or hyphens, e.g. re.':'Wortkürzel enthalten Buchstaben, Zahlen, Unterstriche oder Bindestriche, z. B. re.','Invalid shortcut for this macro type':'Ungültiges Kürzel für diesen Makrotyp','Type word codes followed by Space to expand them.':'Wortkürzel eingeben und mit der Leertaste ersetzen.',
'Copy field':'Feld kopieren','Field copied':'Feld kopiert','Copy unavailable. Select and copy the text manually.':'Kopieren nicht verfügbar. Text bitte markieren und manuell kopieren.','Findings and impression':'Befund und Beurteilung','Describe findings and impression together…':'Befund und Beurteilung zusammen verfassen…','+ Custom template':'+ Eigene Vorlage','Custom template':'Eigene Vorlage','Edit template':'Vorlage bearbeiten','Template name':'Vorlagenname','Choose your fields and optional default text. Templates are saved on this device.':'Felder und optionalen Standardtext festlegen. Vorlagen werden auf diesem Gerät gespeichert.','Add field':'Feld hinzufügen','Field name':'Feldname','Default text':'Standardtext','Remove field':'Feld entfernen','Move up':'Nach oben','Move down':'Nach unten','Save template':'Vorlage speichern','Template saved':'Vorlage gespeichert','The encrypted copy in this browser could not be updated':'Die verschlüsselte Kopie in diesem Browser konnte nicht aktualisiert werden','At most 100 templates. Delete one first.':'Höchstens 100 Vorlagen. Zuerst eine löschen.','Template exceeds the limits (30 fields, text length).':'Vorlage überschreitet die Grenzen (30 Felder, Textlänge).','Saved templates could not be read. They are kept unchanged in this browser.':'Gespeicherte Vorlagen konnten nicht gelesen werden. Sie bleiben in diesem Browser unverändert erhalten.','This Report Studio file has more than 100 templates. Nothing was imported.':'Diese Report-Studio-Datei enthält mehr als 100 Vorlagen. Es wurde nichts importiert.','A Report Studio template exceeds the limits (30 sections, 80-character name, text length). Nothing was imported.':'Eine Report-Studio-Vorlage überschreitet die Grenzen (30 Abschnitte, 80 Zeichen Name, Textlänge). Es wurde nichts importiert.','Templates saved for this session only':'Vorlagen nur für diese Sitzung gespeichert','Delete this template and its report text?':'Diese Vorlage und ihre Befundtexte löschen?','Removed fields contain report text. Delete those fields?':'Entfernte Felder enthalten Befundtext. Diese Felder löschen?','Use a unique template name':'Bitte einen eindeutigen Vorlagennamen verwenden','At least one named field is required':'Mindestens ein benanntes Feld ist erforderlich',
'License & usage':'Lizenz & Nutzung','Close':'Schließen','Free to use, modify, and redistribute under the MIT License.':'Nutzung, Bearbeitung und Weitergabe unter der MIT-Lizenz erlaubt.','Clinical review required: check all macros and retained frozen text before finalizing a report. Saved drafts remain in browser storage.':'Ärztliche Prüfung erforderlich: Alle Textbausteine und übernommenen fixierten Texte vor der Freigabe prüfen. Gespeicherte Entwürfe verbleiben im Browserspeicher.',
'Template':'Vorlage','Structured report':'Strukturierter Befund','Freestyle report':'Freier Befund','Write your report freely…':'Befund als freien Text schreiben…','Freeze selection':'Auswahl fixieren','Unfreeze':'Fixierung aufheben','Select text first':'Bitte zuerst Text markieren','Frozen text is protected. Unfreeze it to edit.':'Fixierter Text ist geschützt. Zum Bearbeiten die Fixierung aufheben.','Save file':'Datei speichern','Load file':'Datei laden','Macros loaded':'Textbausteine geladen','Invalid macro file':'Ungültige Textbausteindatei','File too large':'Datei zu groß','Start a new report? Frozen text will be retained.':'Neuen Befund beginnen? Fixierter Text bleibt erhalten.','Select text and click Freeze selection to keep it in new reports.':'Text markieren und „Auswahl fixieren“ anklicken, um ihn in neuen Befunden beizubehalten.',
'RADIOLOGY WORKSPACE':'RADIOLOGISCHER ARBEITSPLATZ','New report':'Neuer Befund','Copy report':'Befund kopieren','Export ↓':'Exportieren ↓',
'Reporting workspace':'Befundarbeitsplatz','A clear view. A precise report.':'Klarer Blick. Präziser Befund.','Write, expand, and refine your report in one place.':'Befunde schreiben, mit Textbausteinen ergänzen und überarbeiten.',
'Study':'Untersuchung','Patient / reference':'Patient / Referenz','Study date':'Untersuchungsdatum','Enter reference':'Referenz eingeben',
'CT chest':'CT Thorax','Chest radiograph':'Röntgen Thorax','CT abdomen and pelvis':'CT Abdomen und Becken','MRI brain':'MRT Schädel','Ultrasound abdomen':'Sonografie Abdomen','Other':'Sonstige',
'REPORT':'BEFUND','● Draft':'● Entwurf','Type a macro code, then press':'Textbaustein-Kürzel eingeben, dann',
'Clinical indication':'Klinische Angaben','Technique':'Technik','Comparison':'Vergleich','Findings':'Befund','Impression':'Beurteilung',
'Clinical history and reason for examination…':'Anamnese und Fragestellung…','Acquisition technique and contrast details…':'Untersuchungstechnik und Kontrastmittelangaben…','Prior examinations and dates…':'Voruntersuchungen und Untersuchungsdaten…','Describe the imaging findings…':'Bildgebende Befunde beschreiben…','Summarize the key findings and recommendations…':'Wesentliche Befunde und Empfehlungen zusammenfassen…',
'Macro library':'Textbausteine','+ Add':'+ Hinzufügen','Search macros…':'Textbausteine suchen…',
'Click to insert into the active section. Edit with its Edit button or a right-click. Use':'Zum Einfügen in den aktiven Abschnitt anklicken. Bearbeiten über die Schaltfläche „Bearbeiten“ oder per Rechtsklick. Mit',
'for fields; F2 selects the next one.':'Felder markieren; F2 wählt das nächste aus.',
'Keyboard shortcuts':'Tastenkürzel','Expand macro':'Textbaustein einfügen','Next placeholder':'Nächster Platzhalter','Jump to impression':'Zur Beurteilung','Search macros':'Textbausteine suchen','Export report':'Befund exportieren','Print / PDF':'Drucken / PDF','Print':'Drucken',
'Save draft on this device':'Entwurf auf diesem Gerät speichern','No server connection. Enabling saving stores report text in this browser. Example macros require clinician review.':'Keine Serververbindung. Bei aktivierter Speicherung wird der Befund in diesem Browser gespeichert. Beispieltextbausteine müssen ärztlich geprüft werden.',
'Start with a period, followed by letters, numbers, underscores or hyphens':'Mit einem Punkt beginnen, gefolgt von Buchstaben, Zahlen, Unterstrichen oder Bindestrichen','Add macro':'Textbaustein hinzufügen','Edit macro':'Textbaustein bearbeiten','Title':'Titel','Shortcut code (e.g. .normal)':'Kürzel (z. B. .normal)','Expansion':'Text','Report text with optional [[placeholders]]':'Befundtext mit optionalen [[Platzhaltern]]','Delete':'Löschen','Cancel':'Abbrechen','Save macro':'Textbaustein speichern','Edit':'Bearbeiten',
'Ready · Session only':'Bereit · Nur für diese Sitzung','Saved on this device · ':'Auf diesem Gerät gespeichert · ','Storage unavailable · Session only':'Speicherung nicht verfügbar · Nur für diese Sitzung','words':'Wörter','No matching macros.':'Keine passenden Textbausteine.','No remaining placeholders':'Keine weiteren Platzhalter','That shortcut already exists':'Dieses Kürzel ist bereits vergeben','At most 1,000 macros. Delete one first.':'Höchstens 1.000 Textbausteine. Zuerst einen löschen.','Side panel':'Seitenleiste','A template was changed in another tab. Its fields stay here because they contain report text.':'Eine Vorlage wurde in einem anderen Tab geändert. Ihre Felder bleiben hier, weil sie Befundtext enthalten.','This configuration file turns on draft saving: the current report text would then be stored unencrypted in this browser. Turn it on?':'Diese Konfigurationsdatei schaltet das Speichern des Entwurfs ein: Der aktuelle Befundtext würde dann unverschlüsselt in diesem Browser gespeichert. Einschalten?','Macros saved for this session only':'Textbausteine nur für diese Sitzung gespeichert','Some saved macros could not be read. The original library is kept unchanged in this browser.':'Einige gespeicherte Textbausteine konnten nicht gelesen werden. Die ursprüngliche Bibliothek bleibt unverändert in diesem Browser erhalten.','A draft is already being saved in another tab. The report in this tab is not saved.':'In einem anderen Tab wird bereits ein Entwurf gespeichert. Der Befund in diesem Tab wird nicht gespeichert.','Save here instead':'Stattdessen hier speichern','Save the report of this tab as the draft? It replaces the saved draft of the other tab.':'Befund dieses Tabs als Entwurf speichern? Er ersetzt den gespeicherten Entwurf des anderen Tabs.','Not saved · Draft open in another tab':'Nicht gespeichert · Entwurf in anderem Tab geöffnet','Draft saving was switched off in another tab':'Entwurfsspeicherung wurde in einem anderen Tab ausgeschaltet','Draft exported with unresolved placeholders':'Entwurf mit unausgefüllten Platzhaltern exportiert','Report copied':'Befund kopiert','Copy unavailable. Use Export instead.':'Kopieren nicht verfügbar. Bitte exportieren.',
'Clear the current report and start a new draft? Export it first if needed.':'Aktuellen Befund löschen und einen neuen Entwurf beginnen? Bei Bedarf vorher exportieren.',
'RADIOLOGY REPORT':'RADIOLOGISCHER BEFUND','Reference':'Referenz','Date':'Datum',
'No prior comparison':'Keine Voruntersuchung','No prior examination available for comparison.':'Keine Voruntersuchung zum Vergleich verfügbar.',
'No pleural effusion':'Kein Pleuraerguss','No pleural effusion or pneumothorax.':'Kein Pleuraerguss oder Pneumothorax.',
'Normal heart size':'Normale Herzgröße','The cardiomediastinal silhouette is within normal limits.':'Die kardiomediastinale Silhouette ist regelrecht.',
'Measurement':'Messung','A [[size]] mm [[finding]] is present in the [[location]].':'Ein [[Größe]] mm messender [[Befund]] zeigt sich im Bereich [[Lokalisation]].',
'CT technique':'CT-Technik','CT of the [[region]] was performed [[contrast details]]. Multiplanar reformatted images were reviewed.':'CT der [[Region]] [[nativ / nach Kontrastmittelgabe]]. Multiplanare Rekonstruktionen wurden beurteilt.'
};
function translate(text){return language==='de'?(translations[text]||text):text}

Object.assign(translations,{'Report builder':'Baukasten','No builder':'Kein Baukasten','Configuration':'Konfiguration','Save configuration':'Konfiguration speichern','Load configuration':'Konfiguration laden','Back up macros, all custom templates, favorites and settings in one file. Current report text is saved separately as a draft.':'Textbausteine, alle eigenen Vorlagen, Favoriten und Einstellungen in einer Datei sichern. Aktuelle Befundtexte werden separat als Entwurf gespeichert.','Import merges libraries and restores settings. Different templates are kept as additional copies. Existing report text is retained. Legacy macro files are also supported.':'Der Import führt Bibliotheken zusammen und stellt Einstellungen wieder her. Abweichende Vorlagen bleiben als zusätzliche Kopien erhalten. Vorhandene Befundtexte bleiben bestehen. Bisherige Textbaustein-Dateien werden ebenfalls unterstützt.','Configuration loaded':'Konfiguration geladen','Invalid configuration file':'Ungültige Konfigurationsdatei','Unsupported configuration version':'Diese Konfigurationsversion wird nicht unterstützt','Configuration limit exceeded':'Zu viele Einträge nach dem Zusammenführen','Configuration available for this session only':'Konfiguration nur für diese Sitzung verfügbar','File too large':'Datei zu groß (maximal 50 MB)'});
const $=id=>document.getElementById(id),ids=['indication','technique','comparison','findings','impression','freestyle','combined'],fields=ids.map($),draftKey='befundungstool-draft-v1',macroKey='befundungstool-macros-v1',templateKey='befundungstool-templates-v1';let active=$('findings'),editIndex=-1,timer,dictation=null,aiPanel=null,speechPanel=null,checkPanel=null,priorPanel=null,priorText='';
function macroTrigger(m){return m.trigger||'tab'}
const validMacro=RadnoteConfig.validMacro;
function macroTypeHint(){const space=$('macroTrigger').value==='space';$('macroCodeHint').textContent=translate(space?'Word codes contain letters, numbers, underscores or hyphens, e.g. re.':'Tab codes start with a period, e.g. .normal.');$('macroCode').placeholder=space?'re':'.normal'}
$('macroTrigger').onchange=macroTypeHint;
const rightMacro={title:'Right (word expansion)',code:'re',text:'rechts',trigger:'space'};
let macros=[rightMacro,{title:'No prior comparison',code:'.prior',text:'No prior examination available for comparison.'},{title:'No pleural effusion',code:'.pleura',text:'No pleural effusion or pneumothorax.'},{title:'Normal heart size',code:'.heart',text:'The cardiomediastinal silhouette is within normal limits.'},{title:'Measurement',code:'.measure',text:'A [[size]] mm [[finding]] is present in the [[location]].'},{title:'CT technique',code:'.ct',text:'CT of the [[region]] was performed [[contrast details]]. Multiplanar reformatted images were reviewed.'}];

const frozen=Object.fromEntries(ids.map(id=>[id,[]]));
const snapshots=Object.fromEntries(ids.map(id=>[id,'']));
let customTemplates=[],editingTemplateId=null;
const preferencesKey='befundungstool-preferences-v1';let preferencesReady=false,preferencesBase=null,personalFavorites=[];
// Values that all open tabs share (src/core/shared-storage.js).
const sharedValue=key=>SharedStorage.watch((()=>{try{return localStorage}catch(e){return null}})(),key),sharedPreferences=sharedValue(preferencesKey),sharedTemplates=sharedValue(templateKey),sharedChestFavorites=sharedValue(ChestPersistence.key),sharedBuilderFavorites=sharedValue(BuilderPersistence.key);
try{personalFavorites=ChestPersistence.load(localStorage)}catch(e){}
function configurationSettings(){return {language:$('language').value,theme:$('theme').value,builder:$('builder').value,selectedTemplate:$('template').value,saveDraft:$('persist').checked,macrosOpen:$('macroPanel').open,shortcutsOpen:$('shortcutsPanel').open,settingsOpen:$('settingsPanel').open,chestStyle:chestState.style,chestAuto:chestState.preview.auto!==false,builderPreferences:Object.fromEntries(ExaminationRegistry.ids.map(id=>[id,{style:builderStates[id].style,auto:builderStates[id].preview.auto}])),features:featureState(),sidebar:sidebarState(),copyFormat:copyFormat(),templateAi:JSON.parse(JSON.stringify(templateAi)),...(speechPanel?{speech:speechPanel.state()}:{})}}
// Saves only what changed in this tab since preferencesBase; everything else keeps what another tab has saved.
function storePreferences(){
  if(!preferencesReady)return;
  const mine=configurationSettings();if(preferencesBase&&JSON.stringify(mine)===JSON.stringify(preferencesBase))return;
  try{
    let stored=null;try{stored=JSON.parse(localStorage.getItem(preferencesKey))}catch(e){}
    localStorage.setItem(preferencesKey,JSON.stringify(preferencesBase&&RadnoteConfig.validSettings(stored)?SharedStorage.mergeChanges(preferencesBase,mine,stored):mine));
    preferencesBase=mine;sharedPreferences.written(true);
  }catch(e){sharedPreferences.written(false)}
}
function applyBuilder(){const selected=$('builder').value;for(const [name,ui]of ExaminationRegistry.builders.map(({id})=>[id,id==='chest'?chestUI:id==='mra'?mraUI:builderUIs[id]])){$(name+'Host').hidden=selected!==name;if(ui&&ui.panel.tagName==='DETAILS')ui.panel.open=selected===name}storePreferences()}
$('builder').querySelectorAll('option:not([value=none])').forEach(option=>option.remove());for(const builder of ExaminationRegistry.builders){const option=document.createElement('option');option.value=builder.id;option.textContent=builder.title;$('builder').append(option)}
$('builder').onchange=applyBuilder;
function applySettings(s){if(s.speech)speechPanel?.setState(s.speech);if(s.templateAi)templateAi=JSON.parse(JSON.stringify(s.templateAi));else if(Array.isArray(s.aiExcluded))migrateAiExcluded(s.aiExcluded);if(s.copyFormat){$('headingStyle').value=s.copyFormat.headings;$('sectionSpacing').value=String(s.copyFormat.blankLines)}applyFeatures(s.features);applySidebar(s.sidebar);$('theme').value=s.theme;applyTheme();language=s.language;$('language').value=language;try{localStorage.setItem('befundungstool-language',language)}catch(e){}$('builder').value=s.builder;applyBuilder();$('template').value=s.selectedTemplate;$('persist').checked=s.saveDraft;$('macroPanel').open=s.macrosOpen;$('shortcutsPanel').open=s.shortcutsOpen;$('settingsPanel').open=s.settingsOpen!==false;chestState.style=s.chestStyle;chestState.preview.auto=s.chestAuto;chestState=ChestGenerator.syncPreview(chestState,{macros});chestUI?.render();for(const id of ExaminationRegistry.ids){const p=s.builderPreferences?.[id];if(p){builderStates[id].style=p.style;builderStates[id].preview.auto=p.auto;builderStates[id]=ReportGenerator.syncPreview(id,builderStates[id]);builderUIs[id]?.render()}}if(!s.saveDraft){try{localStorage.removeItem(draftKey)}catch(e){}}renderAiHints()}
let builderStates=Object.fromEntries(ExaminationRegistry.ids.map(id=>[id,BuilderState.empty(id)])),builderUIs={},builderFavorites=BuilderPersistence.empty();try{builderFavorites=BuilderPersistence.load(localStorage)}catch(e){}
let mraState=MRAEngine.emptyState(),mraUI=null;
let chestState=ChestState.empty(),chestUI=null;
const themeMedia=window.matchMedia('(prefers-color-scheme: dark)');// data-theme is the colour family (light/dark) that module styles use; data-palette selects one of the six themes.
const darkPalettes=['dark','midnight','cobalt-dark'],themeChoices=['auto','light','dark','midnight','cobalt-light','cobalt-dark'];
function applyTheme(){const choice=$('theme').value;const palette=choice==='auto'?(themeMedia.matches?'dark':'light'):choice;document.documentElement.dataset.palette=palette;document.documentElement.dataset.theme=darkPalettes.includes(palette)?'dark':'light';try{localStorage.setItem('befundungstool-theme',choice)}catch(e){}}try{const choice=localStorage.getItem('befundungstool-theme');if(themeChoices.includes(choice))$('theme').value=choice}catch(e){}$('theme').onchange=()=>{applyTheme();storePreferences()};themeMedia.addEventListener('change',applyTheme);applyTheme();
const builtins={structured:['indication','technique','comparison','findings','impression'],chest:['findings'],skeletal:['findings'],combined:['indication','technique','comparison','combined'],freestyle:['freestyle']};

let undoStack=[],redoStack=[],historyCurrent=null,restoringHistory=false;
function reportState(){return {values:Object.fromEntries([...ids,'patient','date','study','template'].map(id=>[id,$(id).value])),frozen:JSON.parse(JSON.stringify(frozen)),mra:JSON.parse(JSON.stringify(mraState)),chest:JSON.parse(JSON.stringify(chestState)),builders:BuilderState.clone(builderStates),focus:active?.id,start:active?.selectionStart||0,end:active?.selectionEnd||0}}
function stateKey(s){return JSON.stringify({values:s.values,frozen:s.frozen,mra:s.mra,chest:s.chest,builders:s.builders})}
function rememberSelection(){if(historyCurrent&&active){historyCurrent.focus=active.id;historyCurrent.start=active.selectionStart;historyCurrent.end=active.selectionEnd}}
function syncUndoButton(){$('undo').disabled=!undoStack.length}
function trackHistory(){if(restoringHistory)return;const next=reportState();if(historyCurrent&&stateKey(next)!==stateKey(historyCurrent)){undoStack.push(historyCurrent);if(undoStack.length>200)undoStack.shift();redoStack=[]}historyCurrent=next;syncUndoButton()}
// Hosted isolation may reload the page only while nothing was typed (audit A02; see storage-migration.js).
window.BefundungstoolCanReload=()=>!undoStack.length&&visibleIds().every(id=>!$(id).value.trim())&&!$('patient').value.trim()&&!priorText.trim();
function resetHistory(){undoStack=[];redoStack=[];historyCurrent=reportState();syncUndoButton()}
function restoreReport(state){restoringHistory=true;for(const id of ExaminationRegistry.ids){builderStates[id]=BuilderState.sanitize(id,state.builders?.[id]);builderUIs[id]?.render()}chestState=ChestState.sanitize(state.chest);chestUI?.render();mraState=MRAEngine.sanitize(state.mra);mraUI?.render();Object.entries(state.values).forEach(([id,value])=>{if($(id))$(id).value=value});if(!$('template').value)$('template').value='structured';/* deleted in another tab */ids.forEach(id=>{frozen[id]=JSON.parse(JSON.stringify(state.frozen[id]||[]));snapshots[id]=$(id).value});applyTemplate();const focus=state.focus&&$(state.focus);if(focus&&visibleIds().includes(focus.id)){active=focus;focus.focus();focus.setSelectionRange(Math.min(state.start,focus.value.length),Math.min(state.end,focus.value.length))}historyCurrent=reportState();restoringHistory=false;syncUndoButton()}
/* The prior report belongs to its report but not to the single undo steps. Only the step "Neuer Befund" carries it
   (`prior`), so undoing that step brings it back and redoing removes it again. */
function setPrior(text){priorText=text;priorPanel?.reload()}
function moveInHistory(from,to){const now=reportState(),next=from.pop();if(typeof next.prior==='string'){now.prior=priorText;setPrior(next.prior)}to.push(now);restoreReport(next)}
function undoReport(){if(!undoStack.length)return;moveInHistory(undoStack,redoStack);notify('Change undone')}
function redoReport(){if(!redoStack.length)return;moveInHistory(redoStack,undoStack);notify('Change redone')}
$('undo').onclick=undoReport;
try{$('shortcutsPanel').open=localStorage.getItem('befundungstool-shortcuts-open')==='true';$('macroPanel').open=localStorage.getItem('befundungstool-macros-open')!=='false'}catch(e){}
$('settingsPanel').addEventListener('toggle',storePreferences);
$('macroPanel').addEventListener('toggle',()=>{storePreferences();try{localStorage.setItem('befundungstool-macros-open',String($('macroPanel').open))}catch(e){}});
$('shortcutsPanel').addEventListener('toggle',()=>{storePreferences();try{localStorage.setItem('befundungstool-shortcuts-open',String($('shortcutsPanel').open))}catch(e){}});
function visibleIds(){return builtins[$('template').value]||customTemplates.find(t=>t.id===$('template').value)?.fields.map(f=>f.id)||builtins.structured}
function fieldLabel(id){return id.startsWith('custom-')?sectionNames[id]:translate(sectionNames[id])}
function fieldDefault(id){return customTemplates.flatMap(t=>t.fields).find(f=>f.id===id)?.defaultText||''}

function reconcile(){fields.forEach(e=>{const old=snapshots[e.id],next=e.value;if(old===next)return;let a=0;while(a<old.length&&a<next.length&&old[a]===next[a])a++;let b=old.length,c=next.length;while(b>a&&c>a&&old[b-1]===next[c-1]){b--;c--}const ranges=frozen[e.id];if(ranges.some(r=>a===b?a>r.start&&a<r.end:a<r.end&&b>r.start)){e.value=old;if(document.activeElement===e)e.setSelectionRange(a,a);notify('Frozen text is protected. Unfreeze it to edit.')}else{const delta=c-b;ranges.forEach(r=>{if(a<=r.start){r.start+=delta;r.end+=delta}});snapshots[e.id]=next}})}
function renderFrozen(){fields.forEach(e=>{const list=$('frozen-'+e.id);list.replaceChildren();frozen[e.id].forEach((r,i)=>{const b=document.createElement('button');b.type='button';b.className='freeze-chip';b.textContent='🔒 '+e.value.slice(r.start,r.end)+' ×';b.title=translate('Unfreeze');b.onclick=()=>{frozen[e.id].splice(i,1);update()};list.append(b)})})}
/* Sections kept away from AI Review/Revise (fewer tokens, or text such as patient details that should not
   leave the editor) are part of each template's configuration: custom template fields carry `ai: false`,
   built-in templates keep their AI part (switched-off fields, AI style notes) in settings.templateAi.
   The section heading only shows a hint; the switch lives in the template dialog. */
let templateAi={};
function excludedIds(templateId=$('template').value){if(builtins[templateId])return new Set(templateAi[templateId]?.excluded||[]);return new Set((customTemplates.find(t=>t.id===templateId)?.fields||[]).filter(f=>f.ai===false).map(f=>f.id))}
function aiHint(id){const s=document.createElement('span');s.className='ai-off-hint';s.dataset.field=id;s.dataset.i18n='Not to AI';s.textContent=translate('Not to AI');s.hidden=true;return s}
function renderAiHints(){const off=excludedIds();document.querySelectorAll('.ai-off-hint').forEach(h=>{const x=off.has(h.dataset.field);h.hidden=!x;h.title=translate('Not sent to AI Review/Revise (template setting).');h.closest('.section')?.classList.toggle('ai-excluded',x)})}
// One-time conversion of the earlier per-field setting (settings.aiExcluded, 2026-11-26) into the templates.
function migrateAiExcluded(list){const old=new Set(list),converted={};for(const [id,fieldIds] of Object.entries(builtins)){const excluded=fieldIds.filter(f=>old.has(f));if(excluded.length)converted[id]={excluded}}templateAi=RadnoteConfig.mergeTemplateAi(templateAi,converted);let changed=false;customTemplates.forEach(t=>t.fields.forEach(f=>{if(old.has(f.id)&&f.ai!==false){f.ai=false;changed=true}}));if(changed)storeTemplates()}
function attachFieldControls(e){const b=document.createElement('button');b.type='button';b.className='freeze-action';b.dataset.i18n='Freeze selection';b.textContent='Freeze selection';b.onmousedown=ev=>ev.preventDefault();b.onclick=()=>{const start=e.selectionStart,end=e.selectionEnd;if(start===end){notify('Select text first');return}let r={start,end},rest=[];frozen[e.id].forEach(x=>{if(x.end>=r.start&&x.start<=r.end){r.start=Math.min(r.start,x.start);r.end=Math.max(r.end,x.end)}else rest.push(x)});frozen[e.id]=[...rest,r].sort((a,b)=>a.start-b.start);update()};const list=document.createElement('div');list.id='frozen-'+e.id;list.className='freeze-list';e.before(b);e.after(list);
const label=e.closest('.section').querySelector('label');const heading=document.createElement('div');heading.className='section-heading';label.before(heading);heading.append(label);const copy=document.createElement('button');copy.type='button';copy.className='field-copy';copy.dataset.i18n='Copy field';copy.textContent=translate('Copy field');copy.onclick=()=>copyField(e);heading.append(aiHint(e.id),copy)}
fields.forEach(attachFieldControls);
const freezeHint=document.createElement('p');freezeHint.className='hint freeze-help';freezeHint.dataset.i18n='Select text and click Freeze selection to keep it in new reports.';freezeHint.textContent=freezeHint.dataset.i18n;document.querySelector('.template-control').after(freezeHint);
function applyTemplate(){fields.forEach(e=>e.closest('.section').hidden=!visibleIds().includes(e.id));if(!active||!visibleIds().includes(active.id))active=$(visibleIds()[0]);const builtin=!!builtins[$('template').value];$('editTemplate').hidden=!builtin&&!customTemplates.some(t=>t.id===$('template').value);$('editTemplate').toggleAttribute('data-builtin',builtin);renderAiHints();update()}
$('template').onchange=applyTemplate;
function notify(s){$('toast').textContent=translate(s);$('toast').style.display='block';clearTimeout(timer);timer=setTimeout(()=>$('toast').style.display='none',2800)}

function uniqueId(){return 'custom-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+'-'+Math.random().toString(36).slice(2))}
const validTemplates=RadnoteConfig.validTemplates;
function mountCustomField(f){if($(f.id)){sectionNames[f.id]=f.label;$(f.id).closest('.section').querySelector('label').textContent=f.label;return}const section=document.createElement('div');section.className='section';section.dataset.customField='true';section.hidden=true;const label=document.createElement('label');label.htmlFor=f.id;label.textContent=f.label;const e=document.createElement('textarea');e.id=f.id;e.value=f.defaultText;section.append(label,e);document.querySelector('.sections').append(section);ids.push(f.id);fields.push(e);sectionNames[f.id]=f.label;frozen[f.id]=[];snapshots[f.id]=e.value;attachFieldControls(e);attachFieldEvents(e)}
function refreshTemplates(){const selected=$('template').value;document.querySelectorAll('#template option[data-custom]').forEach(e=>e.remove());customTemplates.forEach(t=>{const o=document.createElement('option');o.value=t.id;o.dataset.custom='true';o.textContent=t.name;$('template').append(o);t.fields.forEach(f=>{mountCustomField(f);document.querySelector('.sections').append($(f.id).closest('.section'))})});$('template').value=builtins[selected]||customTemplates.some(t=>t.id===selected)?selected:'structured'}
function storeTemplates(){let ok=true;try{localStorage.setItem(templateKey,JSON.stringify(customTemplates))}catch(e){ok=false;notify('Templates saved for this session only')}sharedTemplates.written(ok)}
/* Adopts templates saved by another tab. Fields deleted there stay while they hold report text of this tab; the next
   template saved here then brings them back, which is better than losing the text. */
function refreshSavedTemplates(){
  const raw=sharedTemplates.changed();if(raw===null)return;
  let saved;try{saved=JSON.parse(raw)}catch(e){}
  if(!validTemplates(saved)){keepUnreadable(templateKey,raw);return}
  const ownText=f=>{const e=$(f.id);return !!e&&(frozen[f.id].length>0||e.value.trim()!==''&&e.value!==f.defaultText)};
  const {templates,kept}=SharedStorage.mergeTemplates(customTemplates,saved,ownText),known=new Set(templates.flatMap(t=>t.fields.map(f=>f.id)));
  customTemplates.flatMap(t=>t.fields).filter(f=>!known.has(f.id)).forEach(f=>removeCustomField(f.id));
  customTemplates=templates;refreshTemplates();
  if($('templateDialog').open&&editingTemplateId&&!builtins[editingTemplateId])$('deleteTemplate').hidden=!customTemplates.some(t=>t.id===editingTemplateId);
  historyCurrent=reportState(); // no undo step: the user changed nothing here
  applyTemplate();
  if(kept.length)notify('A template was changed in another tab. Its fields stay here because they contain report text.');
}
function refreshSavedFavorites(){
  if(sharedChestFavorites.changed()!==null){personalFavorites=ChestPersistence.load(localStorage);chestUI?.reloadFavorites()}
  if(sharedBuilderFavorites.changed()!==null){builderFavorites=BuilderPersistence.load(localStorage);for(const id of ExaminationRegistry.ids)builderUIs[id]?.reloadFavorites()}
}
function removeCustomField(id){const e=$(id);e?.closest('.section').remove();ids.splice(ids.indexOf(id),1);fields.splice(fields.findIndex(e=>e.id===id),1);delete frozen[id];delete snapshots[id];delete sectionNames[id]}
function templateRow(f={id:uniqueId(),label:'',defaultText:''},fixed=false){const row=document.createElement('div');row.className='template-row';row.dataset.fieldId=f.id;const label=document.createElement('label');label.textContent=translate('Field name');const name=document.createElement('input');name.className='template-field-name';name.required=true;name.maxLength=80;name.value=f.label;name.disabled=fixed;label.append(name);const aiLabel=document.createElement('label');aiLabel.className='check-row template-ai';const ai=document.createElement('input');ai.type='checkbox';ai.className='template-field-ai';ai.checked=f.ai!==false;aiLabel.append(ai,' '+translate('Send to AI review'));const defaultLabel=document.createElement('label');defaultLabel.textContent=translate('Default text');const text=document.createElement('textarea');text.className='template-field-default';text.value=f.defaultText;text.maxLength=100000;defaultLabel.append(text);const actions=document.createElement('div');actions.className='row-actions';[['Move up',()=>{if(row.previousElementSibling)row.previousElementSibling.before(row)}],['Move down',()=>{if(row.nextElementSibling)row.nextElementSibling.after(row)}],['Remove field',()=>row.remove()]].forEach(([title,action])=>{const b=document.createElement('button');b.type='button';b.textContent=translate(title);b.onclick=action;actions.append(b)});row.append(label,aiLabel);if(!fixed)row.append(defaultLabel,actions);$('templateRows').append(row)}
function openTemplate(id=null){editingTemplateId=id;const builtin=!!builtins[id],t=customTemplates.find(t=>t.id===id);$('templateDialog').classList.toggle('builtin-template',builtin);$('templateDialogTitle').textContent=translate(t||builtin?'Edit template':'Custom template');$('templateName').value=builtin?$('template').selectedOptions[0].textContent:t?.name||'';$('templateName').disabled=builtin;$('templateRows').replaceChildren();
  // Built-in templates: fields and names stay fixed; only the AI part (sent fields, style notes) can change.
  if(builtin){const off=excludedIds(id);builtins[id].forEach(f=>templateRow({id:f,label:fieldLabel(f),defaultText:'',...(off.has(f)?{ai:false}:{})},true))}else(t?.fields||[{id:uniqueId(),label:'',defaultText:''}]).forEach(f=>templateRow(f));
  $('templateAiInstructions').value=builtin?templateAi[id]?.instructions||'':t?.aiInstructions||'';$('deleteTemplate').hidden=!t;$('templateDialog').showModal()}
$('addTemplate').onclick=()=>openTemplate();$('editTemplate').onclick=()=>openTemplate($('template').value);$('cancelTemplate').onclick=()=>$('templateDialog').close();$('addTemplateField').onclick=()=>{if($('templateRows').children.length<30)templateRow()};
function saveBuiltinAi(id){const excluded=[...$('templateRows').children].filter(row=>!row.querySelector('.template-field-ai').checked).map(row=>row.dataset.fieldId),instructions=$('templateAiInstructions').value.trim();const next={...(excluded.length?{excluded}:{}),...(instructions?{instructions}:{})};if(Object.keys(next).length)templateAi[id]=next;else delete templateAi[id];$('templateDialog').close();renderAiHints();update();notify('Template saved')}
$('templateForm').onsubmit=e=>{e.preventDefault();if(builtins[editingTemplateId]){saveBuiltinAi(editingTemplateId);return}refreshSavedTemplates();const name=$('templateName').value.trim();const newFields=[...$('templateRows').children].map(row=>({id:row.dataset.fieldId,label:row.querySelector('.template-field-name').value.trim(),defaultText:row.querySelector('textarea').value,...(row.querySelector('.template-field-ai').checked?{}:{ai:false})}));if(!newFields.length||newFields.some(f=>!f.label)){notify('At least one named field is required');return}if(customTemplates.some(t=>t.id!==editingTemplateId&&t.name.toLowerCase()===name.toLowerCase())){notify('Use a unique template name');return}const old=customTemplates.find(t=>t.id===editingTemplateId);const removed=(old?.fields||[]).filter(f=>!newFields.some(n=>n.id===f.id));if(removed.some(f=>$(f.id).value)&&!confirm(translate('Removed fields contain report text. Delete those fields?')))return;const aiInstructions=$('templateAiInstructions').value.trim();const t={id:old?.id||uniqueId(),name,fields:newFields,...(aiInstructions?{aiInstructions}:{})};const next=old?customTemplates.map(x=>x===old?t:x):[...customTemplates,t];if(!validTemplates(next)){notify(!old&&customTemplates.length>=100?'At most 100 templates. Delete one first.':'Template exceeds the limits (30 fields, text length).');return}customTemplates=next;removed.forEach(f=>removeCustomField(f.id));refreshTemplates();$('template').value=t.id;storeTemplates();applyTemplate();$('templateDialog').close();resetHistory();notify('Template saved')};
$('deleteTemplate').onclick=()=>{refreshSavedTemplates();const t=customTemplates.find(t=>t.id===editingTemplateId);if(!t||!confirm(translate('Delete this template and its report text?')))return;t.fields.forEach(f=>removeCustomField(f.id));customTemplates=customTemplates.filter(x=>x!==t);refreshTemplates();storeTemplates();applyTemplate();$('templateDialog').close();resetHistory()};
// An unreadable saved library is never overwritten: it stays under its own key (audits A05, C05), next to copies
// kept earlier. False when the copy could not be stored.
function keepUnreadable(key,raw){try{for(let n=1;;n++){const copy=key+'-unreadable'+(n>1?'-'+n:''),kept=localStorage.getItem(copy);if(kept===raw)return true;if(kept===null){localStorage.setItem(copy,raw);return true}}}catch(e){return false}}
try{const raw=localStorage.getItem(templateKey);if(raw!==null){let saved;try{saved=JSON.parse(raw)}catch(e){}if(validTemplates(saved))customTemplates=saved;else{keepUnreadable(templateKey,raw);setTimeout(()=>notify('Saved templates could not be read. They are kept unchanged in this browser.'),0)}}}catch(e){}
refreshTemplates();
/* Saved macros (audits C05, C06). Readable macros stay usable when others are not; the original library is kept.
   Every save writes the whole library, so a tab first adopts what another tab has saved: on its storage event and
   again before each change. macrosUnsaved: this tab's list exists only in memory and must not be replaced. */
let macrosRaw=null,macrosBlocked=false,macrosUnsaved=false;
function adoptSavedMacros(){
  if(macrosUnsaved)return false;
  let raw=null,saved;try{raw=localStorage.getItem(macroKey)}catch(e){}
  if(raw===null||raw===macrosRaw)return false;
  macrosRaw=raw;try{saved=JSON.parse(raw)}catch(e){}
  const list=Array.isArray(saved),readable=list?saved.filter(validMacro):[];
  if(!list||readable.length<saved.length){macrosBlocked=!keepUnreadable(macroKey,raw);setTimeout(()=>notify('Some saved macros could not be read. The original library is kept unchanged in this browser.'),0)}
  if(!readable.length&&!(list&&!saved.length))return false;
  macros=readable;return true;
}
function writeMacros(){
  try{
    if(macrosBlocked&&!keepUnreadable(macroKey,macrosRaw))throw Error('unreadable library not kept');
    macrosBlocked=false;const raw=JSON.stringify(macros);localStorage.setItem(macroKey,raw);macrosRaw=raw;macrosUnsaved=false;
  }catch(e){macrosUnsaved=true}
  return !macrosUnsaved;
}
// The macro open in the dialog is found again by its shortcut; if another tab deleted it, saving adds it as new.
function refreshMacros(){
  const editing=$('macroDialog').open&&editIndex>=0?macros[editIndex]?.code:null;
  if(!adoptSavedMacros())return;
  if(editing!==null){editIndex=macros.findIndex(m=>m.code===editing);$('deleteMacro').hidden=editIndex<0}
  chestState.customMacroCodes=chestState.customMacroCodes.filter(code=>macros.some(m=>m.code===code));
  render();chestUI?.refreshMacros();
}
adoptSavedMacros();
let draftTemplate='';
try{const d=JSON.parse(localStorage.getItem(draftKey));if(d){for(const id of ExaminationRegistry.ids)builderStates[id]=BuilderState.sanitize(id,d.builders?.[id]);chestState=ChestState.sanitize(d.chest);mraState=MRAEngine.sanitize(d.mra);[...ids,'study','patient','date','template'].forEach(id=>{if(typeof d[id]==='string')$(id).value=d[id]});draftTemplate=$('template').value;if(typeof d.prior==='string')priorText=d.prior;ids.forEach(id=>{const ranges=d.frozen?.[id];if(Array.isArray(ranges))frozen[id]=ranges.filter(r=>Number.isInteger(r.start)&&Number.isInteger(r.end)&&r.start>=0&&r.end>r.start&&r.end<=$(id).value.length)});$('persist').checked=true}}catch(e){}
try{if(!localStorage.getItem('befundungstool-word-macro-intro-v1')){if(!macros.some(m=>m.code==='re'))macros.push({...rightMacro});if(writeMacros())localStorage.setItem('befundungstool-word-macro-intro-v1','1')}}catch(e){}
if(!$('date').value){const d=new Date();$('date').value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
/* One stored draft, several tabs (audit C06): only the owner tab saves, the others say that they do not. */
const draftTabs=DraftTabs.create({storage:(()=>{try{return localStorage}catch(e){return null}})(),id:uniqueId(),changed:()=>update()});
// The report as shown is stored as the draft (set by update()).
let draftStored=false;
function renderDraftNotice(){$('draftNotice').hidden=!$('persist').checked||draftTabs.state!=='guest'}
$('draftClaim').onclick=()=>{if(!confirm(translate('Save the report of this tab as the draft? It replaces the saved draft of the other tab.')))return;draftTabs.claim();update()};
// Registers the draft owner before the preference is saved: other tabs react to the preference and look for the owner.
function update(){draftStored=false;dictation?.refresh();if($('persist').checked)draftTabs.start();else draftTabs.stop();storePreferences();reconcile();trackHistory();renderFrozen();const text=visibleIds().map($).map(e=>e.value).join(' ').trim();$('count').textContent=(text?text.split(/\s+/).length:0)+' '+translate('words');if($('persist').checked&&!draftTabs.mayWrite()){if(draftTabs.state==='guest')$('status').textContent=translate('Not saved · Draft open in another tab')}else if($('persist').checked){try{const d={frozen,mra:mraState,chest:chestState,builders:builderStates,prior:priorText};[...ids,'study','patient','date','template'].forEach(id=>d[id]=$(id).value);localStorage.setItem(draftKey,JSON.stringify(d));draftStored=true;$('status').textContent=translate('Saved on this device · ')+new Date().toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}catch(e){$('status').textContent=translate('Storage unavailable · Session only')}}else $('status').textContent=translate('Ready · Session only');renderDraftNotice();checkPanel?.refresh();priorPanel?.refresh();aiPanel?.refresh()}
/* Two preferences apply to every open tab at once: a section marked "Not to AI" must not be sent from another tab,
   and draft saving must not end without a word. The others stay as this tab shows them until it is reloaded. */
function adoptPreferences(){
  const raw=sharedPreferences.changed();if(raw===null)return;
  let prefs;try{prefs=JSON.parse(raw)}catch(e){}
  if(!prefs||!RadnoteConfig.validSettings(prefs))return;
  const ai=prefs.templateAi&&JSON.stringify(prefs.templateAi)!==JSON.stringify(templateAi),draft=prefs.saveDraft!==$('persist').checked;
  if(!ai&&!draft)return;
  if(ai){templateAi=prefs.templateAi;renderAiHints()}
  if(draft){$('persist').checked=prefs.saveDraft;if(!prefs.saveDraft)notify('Draft saving was switched off in another tab')}
  if(preferencesBase)preferencesBase={...preferencesBase,templateAi:JSON.parse(JSON.stringify(templateAi)),saveDraft:$('persist').checked}; // adopting is no change of this tab: no write back
  update();
}
window.addEventListener('storage',e=>{if(e.key===macroKey)refreshMacros();else if(e.key===templateKey)refreshSavedTemplates();else if(e.key===ChestPersistence.key||e.key===BuilderPersistence.key)refreshSavedFavorites();else if(e.key===preferencesKey)adoptPreferences();else draftTabs.handle(e.key,e.newValue)});
window.addEventListener('pagehide',()=>draftTabs.stop());window.addEventListener('pageshow',e=>{if(e.persisted){refreshShared();update()}});
// A frozen background tab may have missed events.
function refreshShared(){refreshMacros();refreshSavedTemplates();refreshSavedFavorites();adoptPreferences()}
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshShared()});
function placeholder(){const re=/\[\[[^\]]+\]\]/g;re.lastIndex=active.selectionEnd;let m=re.exec(active.value);if(!m){re.lastIndex=0;m=re.exec(active.value)}if(m){active.focus();active.setSelectionRange(m.index,m.index+m[0].length)}else notify('No remaining placeholders')}
/* Optional per macro (`capitalize`, user request 2026-11-26): typing the shortcut with a capital first letter
   ("Re" for "re", ".Normal" for ".normal") starts the inserted text with a capital letter. An exact match always
   wins, so a separate macro whose code is "Re" keeps working. Only the first letter changes. */
function capitalizedCode(typed,code){const p=code.startsWith('.')?1:0;if(typed.slice(0,p)!==code.slice(0,p))return false;const [t,...tRest]=Array.from(typed.slice(p)),[c,...cRest]=Array.from(code.slice(p));return !!c&&t!==c&&t===c.toUpperCase()&&tRest.join('')===cRest.join('')}
function findMacro(typed,trigger){const exact=macros.find(m=>macroTrigger(m)===trigger&&m.code===typed);if(exact)return {m:exact,upper:false};const m=macros.find(m=>macroTrigger(m)===trigger&&m.capitalize===true&&capitalizedCode(typed,m.code));return m?{m,upper:true}:null}
// First letter of the first word; leading spaces, quotes and brackets are skipped, a leading [[placeholder]] is left alone.
function capitalizeFirst(text){if(/^\s*\[\[/.test(text))return text;return text.replace(/^([\s"'„“‚‘«»(\[]*)(\p{Ll})/u,(_,lead,letter)=>lead+letter.toUpperCase())}
function insert(m,start=active.selectionStart,end=active.selectionEnd,suffix='',upper=false){if(frozen[active.id].some(r=>start===end?start>r.start&&start<r.end:start<r.end&&end>r.start)){notify('Frozen text is protected. Unfreeze it to edit.');return}rememberSelection();active.focus();const expansion=(upper?capitalizeFirst(translate(m.text)):translate(m.text))+suffix;active.setRangeText(expansion,start,end,'end');const at=expansion.search(/\[\[[^\]]+\]\]/);if(at>=0){const match=expansion.slice(at).match(/^\[\[[^\]]+\]\]/)[0];active.setSelectionRange(start+at,start+at+match.length)}update()}
function render(){const q=$('search').value.toLowerCase(),container=$('macros');container.replaceChildren();macros.forEach((m,i)=>{if(!(translate(m.title)+' '+m.code+' '+translate(m.text)).toLowerCase().includes(q))return;const b=document.createElement('button');b.className='macro';const code=document.createElement('code');code.textContent=m.code+' · '+translate(macroTrigger(m)==='space'||touchKeyboard()?'Space':'Tab');const title=document.createElement('strong');title.textContent=(m.favorite?'★ ':'')+translate(m.title);const sub=document.createElement('span');const displayed=translate(m.text);sub.textContent=displayed.length>68?displayed.slice(0,68)+'…':displayed;b.append(code,title,sub);b.onclick=e=>{if(e.detail>1)return;insert(m)};b.oncontextmenu=e=>{e.preventDefault();openMacro(i)};const edit=document.createElement('button');edit.textContent=translate('Edit');edit.style.cssText='font-size:10px;padding:3px 7px;margin-top:4px';edit.setAttribute('aria-label',translate('Edit')+': '+translate(m.title));edit.onclick=()=>openMacro(i);container.append(b,edit)});if(!container.children.length)container.textContent=translate('No matching macros.')}
function openMacro(i=-1,category='general'){editIndex=i;const m=macros[i]||{title:'',code:'',text:'',trigger:'space'};$('dialogTitle').textContent=translate(i<0?'Add macro':'Edit macro');$('macroTitle').value=translate(m.title);$('macroCategory').value=m.category||category;$('macroFavorite').checked=m.favorite===true;$('macroCapitalize').checked=m.capitalize===true;$('macroTrigger').value=macroTrigger(m);$('macroCode').value=m.code;macroTypeHint();$('macroText').value=translate(m.text);$('deleteMacro').hidden=i<0;$('macroDialog').showModal()}
function deleteMacroAt(index){const code=macros[index].code;refreshMacros();index=macros.findIndex(m=>m.code===code);if(index<0)return;macros.splice(index,1);chestState.customMacroCodes=chestState.customMacroCodes.filter(value=>value!==code);chestUI?.remapMacro(code,null);storeMacros()}
function storeMacros(){chestState.customMacroCodes=chestState.customMacroCodes.filter(code=>macros.some(m=>m.code===code));if(!writeMacros())notify('Macros saved for this session only');render();chestUI?.refreshMacros()}
$('macroForm').onsubmit=e=>{e.preventDefault();refreshMacros();const m={title:$('macroTitle').value.trim(),code:$('macroCode').value.trim(),text:$('macroText').value,trigger:$('macroTrigger').value,category:$('macroCategory').value,favorite:$('macroFavorite').checked,...($('macroCapitalize').checked?{capitalize:true}:{})};if(!m.title||!m.text.trim())return;if(!validMacro(m)){notify('Invalid shortcut for this macro type');return;}if(macros.some((x,i)=>x.code===m.code&&i!==editIndex)){notify('That shortcut already exists');return}if(editIndex<0&&macros.length>=RadnoteConfig.maxMacros){notify('At most 1,000 macros. Delete one first.');return}if(editIndex<0)macros.push(m);else{const previousCode=macros[editIndex].code;macros[editIndex]=m;chestState.customMacroCodes=chestState.customMacroCodes.map(code=>code===previousCode?m.code:code);if(previousCode!==m.code)chestUI?.remapMacro(previousCode,m.code);}storeMacros();$('macroDialog').close()};$('deleteMacro').onclick=()=>{deleteMacroAt(editIndex);$('macroDialog').close()};$('cancel').onclick=()=>$('macroDialog').close();$('add').onclick=()=>openMacro();$('search').oninput=render;
function expandWord(e){if(e.selectionStart!==e.selectionEnd)return false;const match=e.value.slice(0,e.selectionStart).match(/(?:^|[^\p{L}\p{N}_.-])([\p{L}\p{N}_-]+)$/u);const found=match&&findMacro(match[1],'space');if(found){insert(found.m,e.selectionStart-match[1].length,e.selectionEnd,' ',found.upper);return true}
// Phone and tablet keyboards have no Tab key: there Space also expands ".code" Tab macros (capitalization rules included).
if(!touchKeyboard())return false;const dot=e.value.slice(0,e.selectionStart).match(/(?:^|\s)(\.[\w-]+)$/);const tab=dot&&findMacro(dot[1],'tab');if(!tab)return false;insert(tab.m,e.selectionStart-dot[1].length,e.selectionEnd,' ',tab.upper);return true}
function touchKeyboard(){return !!window.matchMedia?.('(hover: none) and (pointer: coarse)').matches}
function attachFieldEvents(e){e.onfocus=()=>active=e;e.oninput=()=>{if(!dictation?.isComposing(e))update()};e.onkeydown=ev=>{if(dictation?.isActive(e)||ev.isComposing||ev.ctrlKey||ev.metaKey||ev.altKey)return;if(ev.key===' '){if(expandWord(e))ev.preventDefault();return}if(ev.key==='Tab'&&!ev.shiftKey&&e.selectionStart===e.selectionEnd){const left=e.value.slice(0,e.selectionStart),match=left.match(/(?:^|\s)(\.[\w-]+)$/);const found=match&&findMacro(match[1],'tab');if(found){ev.preventDefault();insert(found.m,e.selectionStart-match[1].length,e.selectionEnd,'',found.upper)}}};e.addEventListener('beforeinput',ev=>{if(ev.inputType==='historyUndo'||ev.inputType==='historyRedo'){if(ev.cancelable){ev.preventDefault();ev.inputType==='historyUndo'?undoReport():redoReport()}return}rememberSelection();if(!dictation?.isActive(e)&&!ev.isComposing&&ev.cancelable&&ev.inputType==='insertText'&&ev.data===' '){active=e;if(expandWord(e))ev.preventDefault()}})}
fields.forEach(attachFieldEvents);['study','patient','date'].forEach(id=>$(id).oninput=update);$('persist').onchange=()=>{if(!$('persist').checked){try{localStorage.removeItem(draftKey)}catch(e){}}update()};
function copyFormat(){return {headings:$('headingStyle').value,blankLines:Number($('sectionSpacing').value)}}
// Copy/export layout: section headings in capitals (default) or as the fields are named; 0–3 blank lines between sections.
// Empty sections are left out (user decision 2026-11-21): a heading without text only adds noise.
function report(){dictation?.sync();const format=copyFormat(),gap='\n'.repeat(format.blankLines+1),heading=id=>format.headings==='none'?'':(format.headings==='asNamed'?fieldLabel(id):fieldLabel(id).toUpperCase())+'\n';return (featureState().meta?translate('RADIOLOGY REPORT')+'\n\n'+translate('Study')+': '+translate($('study').value)+'\n'+translate('Reference')+': '+($('patient').value||'—')+'\n'+translate('Date')+': '+$('date').value+gap:'')+visibleIds().filter(id=>$(id).value.trim()).map(id=>heading(id)+$(id).value).join(gap)}
function exportReport(){const unresolved=visibleIds().map($).some(e=>/\[\[.*?\]\]/.test(e.value));if(featureState().check)checkPanel?.show('export');if(unresolved)notify('Draft exported with unresolved placeholders');const url=URL.createObjectURL(new Blob([report()],{type:'text/plain;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='radiology-report-'+($('date').value||'draft')+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function copyText(text,message){const focus=document.activeElement;const selection=focus&&typeof focus.selectionStart==='number'?{start:focus.selectionStart,end:focus.selectionEnd}:null;try{await navigator.clipboard.writeText(text);notify(message)}catch(e){const t=document.createElement('textarea');t.value=text;t.style.cssText='position:fixed;left:-9999px';document.body.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch(e){}t.remove();focus?.focus();if(selection)focus.setSelectionRange(selection.start,selection.end);notify(ok?message:'Copy unavailable. Select and copy the text manually.')}}
$('export').onclick=exportReport;// The check never holds the copy back; its notice appears together with the copied text (src/core/check-panel.js).
function copyField(e){const text=e.value,notices=featureState().check?checkPanel?.show('copy',e.id):0;copyText(text,notices?'Field copied. Please check the notices.':'Field copied')}
$('copy').onclick=()=>{const text=report(),notices=featureState().check?checkPanel?.show('copy'):0;copyText(text,notices?'Report copied. Please check the notices.':'Report copied')};
function builderWork(){return mraState.regions.length||Object.values(chestState.findings).some(f=>f.status!=='pending')||chestState.preview.text.trim()||Object.values(builderStates).some(s=>Object.values(s.findings).some(f=>f.status!=='pending')||s.preview.befund.trim()||Object.keys(s.regionCache).length)}
/* The desktop app asks this before closing (audit E01): would work be lost? A stored draft is safe, a running or
   pending dictation never is, and the default text of a template alone is no work. */
window.BefundungstoolUnsavedWork=()=>!!speechPanel?.active||!draftStored&&(!!builderWork()||!!$('patient').value.trim()||!!priorText.trim()||fields.some(e=>e.value.trim()&&e.value!==fieldDefault(e.id)));
$('new').onclick=()=>{if(([...fields,$('patient')].some(e=>e.value)||priorText.trim()||speechPanel?.active||builderWork())&&!confirm(translate('Start a new report? Frozen text will be retained.')))return;rememberSelection();const prior=priorText,step=undoStack.at(-1);for(const id of ExaminationRegistry.ids){const previous=builderStates[id];builderStates[id]=BuilderState.empty(id);builderStates[id].style=previous.style;builderStates[id].preview.auto=previous.preview.auto;builderUIs[id]?.render()}chestState={...ChestState.empty(),style:chestState.style,preview:{...ChestState.empty().preview,auto:chestState.preview.auto}};chestUI?.render();mraState=MRAEngine.resetState(mraState);mraUI?.render();fields.forEach(e=>{const pieces=frozen[e.id].map(r=>e.value.slice(r.start,r.end));e.value=fieldDefault(e.id);let searchFrom=0;frozen[e.id]=pieces.map(text=>{let start=e.value.indexOf(text,searchFrom);if(start<0){if(e.value&&!e.value.endsWith('\n'))e.value+='\n';start=e.value.length;e.value+=text}searchFrom=start+text.length;return {start,end:searchFrom}});snapshots[e.id]=e.value});$('patient').value='';const d=new Date();$('date').value=[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');aiPanel?.clearResults();speechPanel?.clear();checkPanel?.close();setPrior('');update();if(undoStack.at(-1)!==step)undoStack.at(-1).prior=prior;$(visibleIds()[0]).focus()};function preparePrint(){document.querySelectorAll('.print-text').forEach(e=>e.remove());fields.forEach(e=>{const d=document.createElement('div');d.className='print-text';d.style.display='none';d.textContent=e.value;e.after(d)})}window.addEventListener('beforeprint',()=>{preparePrint();document.querySelectorAll('.print-text').forEach(e=>e.style.display='block')});window.addEventListener('afterprint',()=>document.querySelectorAll('.print-text').forEach(e=>e.remove()));$('print').onclick=()=>window.print();document.addEventListener('keydown',e=>{if(document.querySelector('dialog[open]'))return;if((e.ctrlKey||e.metaKey)&&!e.altKey&&e.key.toLowerCase()==='z'){const target=document.activeElement;const editable=target?.matches('input,textarea,[contenteditable=true]');if(!editable||fields.includes(target)||['patient','date'].includes(target.id)){e.preventDefault();e.shiftKey?redoReport():undoReport()}return;}if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='s'){e.preventDefault();exportReport()}if(e.altKey&&e.key.toLowerCase()==='i'){e.preventDefault();$(visibleIds().includes('impression')?'impression':visibleIds().at(-1)).focus()}if(e.altKey&&e.key.toLowerCase()==='m'){e.preventDefault();$('search').focus()}if(e.key==='F2'){e.preventDefault();placeholder()}});

Object.assign(translations,{'Saved as one password-encrypted file, including API keys. The password cannot be recovered.':'Wird als eine passwortverschlüsselte Datei gespeichert, einschließlich API-Schlüsseln. Das Passwort kann nicht wiederhergestellt werden.','Unlock settings':'Einstellungen entsperren','The API keys saved in this browser are locked and will not be in the file. To include them, cancel and unlock them first.':'Die in diesem Browser gespeicherten API-Schlüssel sind gesperrt und werden nicht in der Datei gespeichert. Zum Mitspeichern abbrechen und zuerst entsperren.','The API keys saved in this browser are locked; that copy stays unchanged.':'Die in diesem Browser gespeicherten API-Schlüssel sind gesperrt; diese Kopie bleibt unverändert.','Encrypt settings':'Einstellungen verschlüsseln','Password':'Passwort','Confirm password':'Passwort bestätigen','Unlock':'Entsperren','Encrypt':'Verschlüsseln','Enter the password used when this settings file was saved.':'Passwort eingeben, mit dem diese Einstellungsdatei gespeichert wurde.','Choose a password of at least 12 characters. It cannot be recovered.':'Passwort mit mindestens 12 Zeichen wählen. Es kann nicht wiederhergestellt werden.','Use a password of at least 12 characters.':'Passwort mit mindestens 12 Zeichen verwenden.','Passwords do not match.':'Die Passwörter stimmen nicht überein.','Incorrect password or damaged settings file':'Falsches Passwort oder beschädigte Einstellungsdatei','Invalid encrypted settings file':'Ungültige verschlüsselte Einstellungsdatei','Encryption is unavailable in this browser':'Verschlüsselung ist in diesem Browser nicht verfügbar','Loading cancelled':'Laden abgebrochen','Saving cancelled':'Speichern abgebrochen','Encrypted configuration saved':'Verschlüsselte Konfiguration gespeichert','Report Studio settings imported':'Report-Studio-Einstellungen importiert','AI style notes (optional)':'KI-Stilhinweise (optional)','Used only when AI reviews or revises a report written with this template.':'Wird nur verwendet, wenn die KI einen Befund mit dieser Vorlage prüft oder überarbeitet.','Report Studio settings files (.json, also encrypted) are imported as templates and AI settings.':'Report-Studio-Einstellungsdateien (.json, auch verschlüsselt) werden als Vorlagen und KI-Einstellungen importiert.'});
function downloadFile(name,text,type){const url=URL.createObjectURL(new Blob([text],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
// AI connection, prompts and report language. API keys stay in memory only (never browser storage, D5).
Object.assign(translations,AiPanel.DE);Object.assign(translations,SpeechPanel.DE);Object.assign(translations,CheckPanel.DE);Object.assign(translations,PriorReport.DE);
Object.assign(translations,{'Copy and export':'Kopieren und Export','Applies to "Copy report" and the .txt export.':'Gilt für „Befund kopieren“ und den Export als .txt.','Section headings':'Abschnittsüberschriften','CAPITALS':'GROSSBUCHSTABEN','As named':'Wie die Felder benannt sind','No headings':'Ohne Überschriften','Not to AI':'Nicht an KI','Send to AI review':'An KI-Prüfung senden','Not sent to AI Review/Revise (template setting).':'Wird nicht an KI-Prüfung/-Überarbeitung gesendet (Einstellung der Vorlage).','Built-in template: fields and names are fixed; only the AI settings can be changed.':'Standardvorlage: Felder und Namen sind fest, nur die KI-Einstellungen lassen sich ändern.','Blank lines between sections':'Leerzeilen zwischen Abschnitten','New AI connection in this file':'Neue KI-Verbindung in dieser Datei','Report text would be sent to this connection from now on. Until you confirm, the current AI settings stay active.':'Befundtext würde ab jetzt an diese Verbindung gesendet. Bis zur Bestätigung bleiben die aktuellen KI-Einstellungen aktiv.','Keep current connection':'Aktuelle Verbindung behalten','Use new connection':'Neue Verbindung übernehmen','Other endpoints':'Weitere Endpunkte','AI connection unchanged':'KI-Verbindung unverändert','Settings':'Einstellungen','General':'Allgemein','AI':'KI','Configuration file':'Konfigurationsdatei','Appearance':'Darstellung','Language':'Sprache','Macros':'Textbausteine','AI notes':'KI-Hinweise','Saved keys in this browser':'Im Browser gespeicherte Schlüssel','Save encrypted in this browser':'Verschlüsselt im Browser speichern','Forget':'Vergessen','Later':'Später','Enter your password to load your AI settings and API keys. Everything else works without unlocking.':'Passwort eingeben, um KI-Einstellungen und API-Schlüssel zu laden. Alles andere funktioniert auch ohne Entsperren.','Keep an encrypted copy in this browser':'Verschlüsselte Kopie in diesem Browser behalten','No keys are saved in this browser. Keys you enter stay in memory until the page is closed.':'Keine Schlüssel in diesem Browser gespeichert. Eingegebene Schlüssel bleiben bis zum Schließen der Seite im Arbeitsspeicher.','Encrypted copy saved in this browser · unlocked. Changes are saved automatically.':'Verschlüsselte Kopie in diesem Browser gespeichert · entsperrt. Änderungen werden automatisch gespeichert.','Encrypted copy saved in this browser · locked.':'Verschlüsselte Kopie in diesem Browser gespeichert · gesperrt.','Remove the encrypted copy from this browser? Your configuration file is not affected.':'Verschlüsselte Kopie aus diesem Browser entfernen? Die Konfigurationsdatei bleibt unverändert.','Configuration unlocked':'Konfiguration entsperrt','Encrypted copy removed':'Verschlüsselte Kopie entfernt','Encrypted copy saved in this browser':'Verschlüsselte Kopie in diesem Browser gespeichert'});
const aiKey='befundungstool-ai-v1';
let aiSettings=null;
try{const saved=JSON.parse(localStorage.getItem(aiKey));if(saved&&BefundSettings.validAi(saved)&&!BefundSettings.hasKeys(saved))aiSettings=saved}catch(e){}
function storeAi(){try{if(!aiSettings)return;const stored=JSON.parse(JSON.stringify(aiSettings));for(const profile of Object.values(stored.profiles))delete profile.apiKey;localStorage.setItem(aiKey,JSON.stringify(stored))}catch(e){}}
// A plain configuration file has no keys: keep in-memory keys whose endpoint origin is unchanged.
// Imported AI connections become active only after explicit confirmation: a configuration file must
// never silently redirect future report text to a server the user did not choose (cf. RepDict model paths).
function providerName(p){return document.querySelector('#aiProvider option[value="'+p+'"]')?.textContent||p}
function confirmAiImport(change){return new Promise(resolve=>{
 const dialog=$('aiImportDialog'),list=$('aiImportList');list.replaceChildren();
 const row=(term,value)=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=translate(term);dd.textContent=value;list.append(dt,dd)};
 row('Provider',change.from===change.to?providerName(change.to):providerName(change.from)+' → '+providerName(change.to));
 if(change.endpoint)row('Endpoint',change.endpoint);
 if(change.model)row('Model ID',change.model);
 const others=change.endpoints.filter(e=>e.provider!==change.to);
 if(others.length)row('Other endpoints',others.map(e=>providerName(e.provider)+': '+(e.to||'—')).join('\n'));
 const done=value=>{dialog.oncancel=null;dialog.close();resolve(value)};
 $('aiImportApply').onclick=()=>done(true);$('aiImportKeep').onclick=()=>done(false);dialog.oncancel=e=>{e.preventDefault();done(false)};
 dialog.showModal();$('aiImportKeep').focus();
})}
function keepKeys(next,current){if(!next||!current)return next;const origin=url=>{try{return new URL(url).origin}catch(e){return null}};for(const [provider,profile]of Object.entries(next.profiles)){const old=current.profiles?.[provider];if(!profile.apiKey&&old?.apiKey&&origin(old.endpoint)===origin(profile.endpoint))profile.apiKey=old.apiKey}return next}
const appVersion=()=>document.querySelector('meta[name="application-version"]').content;
function configurationState(){return {macros,templates:customTemplates,chestFavorites:personalFavorites,builderFavorites,settings:configurationSettings(),...(aiSettings?{ai:aiSettings}:{})}}
function configuration(options={}){return BefundSettings.serialize(configurationState(),{appVersion:appVersion(),...options})}

// Optional tools (user decision 2026-11-11): each can be hidden in Settings → General. Hidden tools keep their data.
// html[data-off] lists the switched-off features; CSS hides them. Without study/patient/date the copied report has no header.
const featureIds=RadnoteConfig.features;
function featureState(){return Object.fromEntries(featureIds.map(f=>[f,document.querySelector(`[data-feature="${f}"]`).checked]))}
function applyFeatures(next){
  if(next)for(const f of featureIds)if(typeof next[f]==='boolean')document.querySelector(`[data-feature="${f}"]`).checked=next[f];
  const state=featureState();
  document.documentElement.dataset.off=featureIds.filter(f=>!state[f]).join(' ');
  if(!state.dictation&&dictation)dictation.end();
  if(!state.speech&&speechPanel)speechPanel.disable();
  if(!state.check)checkPanel?.close();
  if(!state.ai&&$('tabNotes').getAttribute('aria-selected')==='true')selectSideTab('tabMacros');
}
document.querySelectorAll('[data-feature]').forEach(input=>input.addEventListener('change',()=>{applyFeatures();applySidebar();storePreferences()}));
for(const id of ['headingStyle','sectionSpacing'])$(id).addEventListener('change',()=>storePreferences());

// Sidebar layout (user decision 2026-11-14): side, width and which sections appear.
const sidebarSections=['macros','prior','shortcuts','notes'];
function sidebarState(){return {side:$('sidebarSide').value,width:$('sidebarWidth').value,...Object.fromEntries(sidebarSections.map(s=>[s,document.querySelector(`[data-sidebar-section="${s}"]`).checked]))}}
function applySidebar(next){
  if(next){if(next.side)$('sidebarSide').value=next.side;if(next.width)$('sidebarWidth').value=next.width;for(const s of sidebarSections)if(typeof next[s]==='boolean')document.querySelector(`[data-sidebar-section="${s}"]`).checked=next[s]}
  // Whoever switched off every section before "Vorbefund" existed keeps a page without sidebar.
  if(next&&next.prior===undefined&&['macros','shortcuts','notes'].every(s=>next[s]===false))$('sidebarPrior').checked=false;
  const state=sidebarState(),html=document.documentElement;
  html.dataset.sidebarSide=state.side;html.dataset.sidebarWidth=state.width;
  html.dataset.sideHide=sidebarSections.filter(s=>!state[s]).join(' ');
  // Tabs: macros tab holds macros + shortcuts; notes tab needs AI. One tab left → no tab bar; none → no sidebar.
  const tabs=[['tabMacros',state.macros||state.shortcuts],['tabPrior',state.prior],['tabNotes',state.notes&&featureState().ai]];
  const visible=tabs.filter(([,on])=>on).map(([id])=>id);
  html.dataset.sideEmpty=String(!visible.length);
  html.dataset.sideSingle=String(visible.length===1);
  if(visible.length&&!visible.includes(document.querySelector('.side-tabs [aria-selected=true]')?.id))selectSideTab(visible[0]);
  $('sidebarOptions').hidden=!featureState().sidebar;
}
document.querySelectorAll('#sidebarSide,#sidebarWidth,[data-sidebar-section]').forEach(input=>input.addEventListener('change',()=>{applySidebar();storePreferences()}));
Object.assign(translations,{'Sidebar':'Seitenleiste','Position':'Position','Right':'Rechts','Left':'Links','Width':'Breite','Narrow':'Schmal','Normal':'Normal','Wide':'Breit','Sections':'Bereiche','Macro library':'Textbausteine','Keyboard shortcuts':'Tastenkürzel','AI notes':'KI-Hinweise'});
Object.assign(translations,{'Features':'Funktionen',"Hide tools you don't use. Hidden tools keep their data and can be switched on again at any time.":'Nicht benötigte Werkzeuge ausblenden. Ausgeblendete Werkzeuge behalten ihre Daten und lassen sich jederzeit wieder einschalten.','Report builders':'Baukästen','Dictation':'Diktieren','Study, patient and date':'Untersuchung, Patient und Datum','AI review':'KI-Prüfung','Macro sidebar':'Textbaustein-Seitenleiste'});

// Encrypted copy of the AI settings (with keys) in this browser; unlocked once per session (user decision).
const vault=SettingsVault.create((()=>{try{return localStorage}catch(e){return null}})());
const vaultState=()=>vault.exists()?(vault.unlocked?'unlocked':'locked'):'none';

// Resolves with the password, or null when cancelled. passwordRemember: "keep an encrypted copy" choice.
let passwordResolver=null,passwordRemember=false;
// A locked copy may hold keys this session does not have: it is left untouched, never replaced (audit C04).
function askPassword(saving,{remember=true}={}){
  const locked=vaultState()==='locked';
  $('rememberRow').hidden=!remember||locked;$('rememberInBrowser').checked=true;
  $('passwordTitle').textContent=translate(saving?'Encrypt settings':'Unlock settings');
  $('passwordHelp').textContent=translate(saving?'Choose a password of at least 12 characters. It cannot be recovered.':'Enter the password used when this settings file was saved.')+(locked?' '+translate(saving?'The API keys saved in this browser are locked and will not be in the file. To include them, cancel and unlock them first.':'The API keys saved in this browser are locked; that copy stays unchanged.'):'');
  $('confirmPasswordRow').hidden=!saving;$('settingsPasswordConfirm').required=saving;
  $('settingsPassword').value='';$('settingsPasswordConfirm').value='';$('passwordError').textContent='';
  $('passwordSubmit').textContent=translate(saving?'Encrypt':'Unlock');
  $('passwordDialog').showModal();$('settingsPassword').focus();
  return new Promise(resolve=>{passwordResolver=resolve});
}
function finishPassword(value){const resolve=passwordResolver;passwordResolver=null;$('passwordDialog').close();$('settingsPassword').value='';$('settingsPasswordConfirm').value='';resolve?.(value)}
$('passwordForm').onsubmit=e=>{
  e.preventDefault();
  const saving=!$('confirmPasswordRow').hidden,password=$('settingsPassword').value;
  if(saving&&password.length<SettingsCrypto.MIN_PASSWORD_LENGTH){$('passwordError').textContent=translate('Use a password of at least 12 characters.');return}
  if(saving&&password!==$('settingsPasswordConfirm').value){$('passwordError').textContent=translate('Passwords do not match.');return}
  passwordRemember=!$('rememberRow').hidden&&$('rememberInBrowser').checked;
  finishPassword(password);
};
$('passwordCancel').onclick=()=>finishPassword(null);
$('passwordDialog').oncancel=e=>{e.preventDefault();finishPassword(null)};

let settingsBusy=false;
$('saveMacros').onclick=async()=>{
  if(settingsBusy)return;settingsBusy=true;
  try{
    // Always encrypted (user decision): the file holds everything, including API keys.
    // Web Crypto needs a secure context (file://, https, localhost); without it nothing can be saved.
    if(!globalThis.crypto?.subtle){notify('Encryption is unavailable in this browser');return}
    // Libraries from before the limit was checked in the editor: the file could not be loaded again.
    if(macros.length>RadnoteConfig.maxMacros){notify('At most 1,000 macros. Delete one first.');return}
    const password=await askPassword(true);
    if(password===null){notify('Saving cancelled');return}
    const encrypted=await SettingsCrypto.encrypt(configuration({includeKeys:true}),password);
    downloadFile('befundungstool-einstellungen.encrypted.json',JSON.stringify(encrypted,null,2),'application/json');
    if(passwordRemember&&aiSettings&&vaultState()!=='locked'){try{await vault.save(aiSettings,password)}catch(e){}renderVault()}
    notify('Encrypted configuration saved');
  }catch(e){notify(e.message==='Encryption is unavailable in this browser'?e.message:'Invalid configuration file')}
  finally{settingsBusy=false}
};
$('loadMacros').onclick=()=>$('macroFile').click();
const knownLoadErrors=['This Report Studio file has more than 100 templates. Nothing was imported.','A Report Studio template exceeds the limits (30 sections, 80-character name, text length). Nothing was imported.','File too large','Unsupported configuration version','Configuration limit exceeded','Incorrect password or damaged settings file','Invalid encrypted settings file','Encryption is unavailable in this browser'];
$('macroFile').onchange=async()=>{
 const file=$('macroFile').files[0];if(!file||settingsBusy)return;settingsBusy=true;
 try{
  if(file.size>50000000)throw Error('File too large');
  let data=JSON.parse((await file.text()).replace(/^﻿/,'')),password=null;
  if(SettingsCrypto.isEncrypted(data)){
   SettingsCrypto.readEnvelope(data);
   password=await askPassword(false);
   if(password===null){notify('Loading cancelled');return}
   data=await SettingsCrypto.decrypt(data,password);
  }
  refreshShared();
  // Everything is validated and merged before any state changes.
  const incoming=BefundSettings.parse(data,uniqueId);
  const next=BefundSettings.merge(configurationState(),incoming,uniqueId);
  let aiKept=false;
  if(next.ai){const change=BefundSettings.connectionChanges(aiSettings,next.ai,AiProviders.DEFAULT_ENDPOINTS);if(change&&!(await confirmAiImport(change))){delete next.ai;aiKept=true}}
  // A configuration file never starts storing the report by itself (audit C07).
  if(incoming.kind==='settings'&&next.settings.saveDraft&&!$('persist').checked&&!confirm(translate('This configuration file turns on draft saving: the current report text would then be stored unencrypted in this browser. Turn it on?')))next.settings.saveDraft=false;
  const importedBuilderFavorites=next.builderFavorites||builderFavorites;
  const favorites=incoming.kind==='settings'?next.chestFavorites.map(f=>({...f,snapshot:ChestPersistence.snapshot({...ChestState.empty(),...f.snapshot})})):personalFavorites;
  macros=next.macros;
  if(next.ai)aiSettings=keepKeys(next.ai,aiSettings);
  if(incoming.kind==='settings'){
   customTemplates=next.templates;refreshTemplates();personalFavorites=favorites;chestUI.reloadFavorites();builderFavorites=importedBuilderFavorites;for(const id of ExaminationRegistry.ids)builderUIs[id]?.reloadFavorites();applySettings(next.settings);
   applyTemplate();applyLanguage();resetHistory();
  }else if(incoming.kind==='report-studio'){
   customTemplates=next.templates;refreshTemplates();applyTemplate();resetHistory();
  }
  storeAi();aiPanel?.setSettings(aiSettings);
  // Loading an encrypted file with keys: keep an encrypted copy under the same password if requested.
  if(password&&passwordRemember&&vaultState()!=='locked'&&BefundSettings.hasKeys(aiSettings)){try{await vault.save(aiSettings,password)}catch(e){}}
  renderVault();
  storeMacros();storePreferences();
  let saved=!macrosUnsaved;
  try{
   for(const [key,value]of [[templateKey,customTemplates],[ChestPersistence.key,personalFavorites],[BuilderPersistence.key,builderFavorites],[preferencesKey,configurationSettings()]])localStorage.setItem(key,JSON.stringify(value));
   localStorage.setItem('befundungstool-word-macro-intro-v1','1');
  }catch(e){saved=false}
  for(const value of [sharedTemplates,sharedChestFavorites,sharedBuilderFavorites,sharedPreferences])value.written(saved);
  const loaded=saved?(incoming.kind==='settings'?'Configuration loaded':incoming.kind==='report-studio'?'Report Studio settings imported':'Macros loaded'):'Configuration available for this session only';
  notify(aiKept?translate(loaded)+' · '+translate('AI connection unchanged'):loaded);
 }catch(e){notify(knownLoadErrors.includes(e.message)?e.message:'Invalid configuration file')}
 finally{$('macroFile').value='';settingsBusy=false}
};
$('licenseButton').onclick=()=>$('licenseDialog').showModal();$('closeLicense').onclick=()=>$('licenseDialog').close();
const localizedNodes=[];
const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT,{acceptNode:n=>(!n.parentElement||n.parentElement.closest('script,style,#language,#theme,#mraHost,#mraTransferDialog,#chestHost,#chestTransferDialog,#headHost,#skeletonHost,#esophagramHost,#headTransferDialog,#skeletonTransferDialog,#esophagramTransferDialog,#templateRows,[data-custom-field],[data-custom]'))?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
while(walker.nextNode()){const node=walker.currentNode,key=node.textContent.trim();if(translations[key])localizedNodes.push({node,key,prefix:node.textContent.match(/^\s*/)[0],suffix:node.textContent.match(/\s*$/)[0]})}
const localizedAttributes=[];document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(el=>['placeholder','aria-label','title'].forEach(attr=>{const key=el.getAttribute(attr);if(key&&translations[key])localizedAttributes.push({el,attr,key})}));
// Stable option values preserve report selection across language changes.
document.querySelectorAll('#study option').forEach(option=>{if(!option.hasAttribute('value'))option.value=option.textContent});
function applyLanguage(){dictation?.refresh();speechPanel?.applyLanguage();checkPanel?.refresh();document.documentElement.lang=language;document.title=language==='de'?'Befundungstool · Radiologischer Befundeditor':'Befundungstool · Report editor';localizedNodes.forEach(({node,key,prefix,suffix})=>node.textContent=prefix+translate(key)+suffix);localizedAttributes.forEach(({el,attr,key})=>el.setAttribute(attr,translate(key)));document.querySelectorAll('[data-i18n]').forEach(e=>e.textContent=translate(e.dataset.i18n));renderAiHints();aiPanel?.applyLanguage();macroTypeHint();render();update()}
try{language=localStorage.getItem('befundungstool-language')==='en'?'en':'de'}catch(e){}
$('language').value=language;$('language').onchange=()=>{language=$('language').value;try{localStorage.setItem('befundungstool-language',language)}catch(e){}applyLanguage()};

function writeReportFields(changes,mode){
 if(mode==='replace'&&Object.entries(changes).some(([id,text])=>frozen[id].length&&$(id).value!==text))return {ok:false,message:'Fixierte Textstellen verhindern das Ersetzen. Bitte Anhängen wählen oder Fixierungen aufheben.'};
 for(const [id,text]of Object.entries(changes)){if(mode==='replace')$(id).value=text;else if(text.trim()&&!$(id).value.includes(text))$(id).value+=($(id).value.trim()?'\n\n':'')+text}
 return {ok:true}
}
function transferMRA(preview,mode){const result=writeReportFields({findings:preview.befund,impression:preview.beurteilung},mode);if(!result.ok)return result;mraState.lastTransfer={befund:preview.befund,beurteilung:preview.beurteilung};$('template').value='structured';$('study').value=mraState.modality==='cta'?'CT angiography':'MR angiography';applyTemplate();notify(MRAEngine.modalityLabel(mraState)+' übernommen. Die Texte im Editor sind frei bearbeitbar.');return result}
function transferChest(text,mode){if(!text.trim())return {ok:false,message:'Kein Befundtext zur Übernahme vorhanden.'};const result=writeReportFields({findings:text},mode);if(!result.ok)return result;chestState.lastTransfer=text;$('template').value='chest';$('study').value='Chest radiograph';applyTemplate();notify('Gemeinsamer Thorax-Befund übernommen.');return result}
function transferBuilder(id,preview,mode){const d=ExaminationRegistry.get(id),changes=d.reportStructure==='combined'?{findings:preview.befund}:{findings:preview.befund,impression:preview.beurteilung};const result=writeReportFields(changes,mode);if(!result.ok)return result;builderStates[id].lastTransfer={befund:preview.befund,beurteilung:preview.beurteilung};$('template').value=d.reportStructure==='combined'?'skeletal':'structured';$('study').value=d.study;applyTemplate();notify(d.title+' übernommen.');return result}
chestState=ChestGenerator.syncPreview(chestState,{macros});
chestUI=ChestUI.mount($('chestHost'),{getState:()=>chestState,setState:next=>{chestState=next;update()},copy:text=>copyText(text,'Field copied'),notify,macros:()=>macros,openMacro:(index,category)=>openMacro(index,category),favoriteMacro:index=>{const code=macros[index].code;refreshMacros();const m=macros.find(m=>m.code===code);if(m){m.favorite=!m.favorite;storeMacros()}},deleteMacro:index=>deleteMacroAt(index),loadFavorites:()=>personalFavorites,saveFavorites:favorites=>{personalFavorites=favorites;let ok=false;try{ok=ChestPersistence.save(localStorage,favorites)}catch(e){}sharedChestFavorites.written(ok);if(!ok)notify('Favoriten nur für diese Sitzung gespeichert.')},targetHasText:()=>$('findings').value.trim().length>0,transfer:transferChest});
mraState=MRAEngine.syncPreview(mraState);
mraUI=MRAModule.mount($('mraHost'),{getState:()=>mraState,setState:next=>{mraState=next;update()},copy:text=>copyText(text,'Field copied'),transfer:transferMRA});
for(const id of ExaminationRegistry.ids){builderStates[id]=ReportGenerator.syncPreview(id,builderStates[id]);builderUIs[id]=ReportBuilderUI.mount(id,$(id+'Host'),{getState:()=>builderStates[id],setState:next=>{builderStates[id]=next;update()},copy:text=>copyText(text,'Field copied'),notify,loadFavorites:()=>builderFavorites[id]||[],saveFavorites:list=>{builderFavorites[id]=list;let ok=false;try{ok=BuilderPersistence.save(localStorage,builderFavorites)}catch(e){}sharedBuilderFavorites.written(ok);if(!ok)notify('Favoriten nur für diese Sitzung gespeichert.')},targetHasText:structure=>$('findings').value.trim().length>0||structure==='separate'&&$('impression').value.trim().length>0,transfer:transferBuilder})}
// ---- Layout: settings sheet, side tabs, vault unlock -------------------------------------------
function selectSheetTab(tab){
  document.querySelectorAll('[data-sheet-tab]').forEach(b=>{const on=b.dataset.sheetTab===tab;b.setAttribute('aria-selected',String(on));b.tabIndex=on?0:-1});
  document.querySelectorAll('[data-sheet-panel]').forEach(p=>{p.hidden=p.dataset.sheetPanel!==tab});
}
function openSettings(tab='general'){selectSheetTab(tab);renderVault();if(!$('settingsSheet').open)$('settingsSheet').showModal()}
$('openSettings').onclick=()=>openSettings();
$('closeSettings').onclick=()=>$('settingsSheet').close();
document.querySelectorAll('[data-sheet-tab]').forEach(b=>{b.onclick=()=>selectSheetTab(b.dataset.sheetTab)});
// Clicking the scrim (outside the sheet) closes it.
$('settingsSheet').addEventListener('click',e=>{if(e.target===$('settingsSheet'))$('settingsSheet').close()});

function selectSideTab(id){for(const [tab,panel]of [['tabMacros','panelMacros'],['tabPrior','panelPrior'],['tabNotes','panelNotes']]){const on=tab===id;$(tab).setAttribute('aria-selected',String(on));$(tab).tabIndex=on?0:-1;$(panel).hidden=!on}}
// Tabs: one tab stop per tab list, arrow keys/Home/End move between visible tabs (WAI-ARIA tabs pattern).
document.querySelectorAll('[data-sheet-tab]').forEach(b=>{const panel=document.querySelector('[data-sheet-panel="'+b.dataset.sheetTab+'"]');b.id='sheetTab-'+b.dataset.sheetTab;panel.id='sheetPanel-'+b.dataset.sheetTab;b.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',b.id)});
$('panelMacros').setAttribute('aria-labelledby','tabMacros');$('panelNotes').setAttribute('aria-labelledby','tabNotes');
document.querySelectorAll('[role=tablist]').forEach(list=>list.addEventListener('keydown',e=>{const tabs=[...list.querySelectorAll('[role=tab]')].filter(t=>!t.hidden&&!t.disabled&&t.offsetParent!==null);const i=tabs.indexOf(document.activeElement);if(i<0)return;const next=e.key==='ArrowRight'||e.key==='ArrowDown'?tabs[(i+1)%tabs.length]:e.key==='ArrowLeft'||e.key==='ArrowUp'?tabs[(i-1+tabs.length)%tabs.length]:e.key==='Home'?tabs[0]:e.key==='End'?tabs.at(-1):null;if(!next)return;e.preventDefault();next.click();next.focus()}));
// Dialogs without an explicit name are named by their first heading.
document.querySelectorAll('dialog:not([aria-label]):not([aria-labelledby])').forEach(d=>{const h=d.querySelector('h1,h2,h3');if(!h)return;if(!h.id)h.id=d.id+'Title';d.setAttribute('aria-labelledby',h.id)});
selectSideTab(document.querySelector('.side-tabs [aria-selected=true]')?.id||'tabMacros');selectSheetTab(document.querySelector('[data-sheet-tab][aria-selected=true]')?.dataset.sheetTab||'general');
$('tabMacros').onclick=()=>selectSideTab('tabMacros');
$('tabPrior').onclick=()=>selectSideTab('tabPrior');
$('tabNotes').onclick=()=>selectSideTab('tabNotes');
// Alt+M (search macros) must reveal the macro tab before the existing shortcut focuses the search field.
document.addEventListener('keydown',e=>{if(e.altKey&&e.key.toLowerCase()==='m')selectSideTab('tabMacros')},true);


function renderVault(){
  const state=vaultState();
  $('vaultStatus').textContent=translate(state==='none'?'No keys are saved in this browser. Keys you enter stay in memory until the page is closed.':state==='unlocked'?'Encrypted copy saved in this browser · unlocked. Changes are saved automatically.':'Encrypted copy saved in this browser · locked.');
  $('vaultUnlock').hidden=state!=='locked';$('vaultSave').hidden=state!=='none';$('vaultForget').hidden=state==='none';
  aiPanel?.renderChip();
}
function forgetVault(){if(!confirm(translate('Remove the encrypted copy from this browser? Your configuration file is not affected.')))return false;vault.forget();notify('Encrypted copy removed');renderVault();return true}
$('vaultSave').onclick=async()=>{
  if(vaultState()!=='none'){renderVault();return} // another tab saved a copy meanwhile
  if(!globalThis.crypto?.subtle){notify('Encryption is unavailable in this browser');return}
  const password=await askPassword(true,{remember:false});if(password===null)return;
  try{await vault.save(aiSettings||{provider:'none',reportLanguage:'Same as original',profiles:{}},password);notify('Encrypted copy saved in this browser')}catch(e){notify('Storage unavailable · Session only')}
  renderVault();
};
$('vaultForget').onclick=forgetVault;
$('vaultUnlock').onclick=()=>openUnlock();
function openUnlock(){if($('settingsSheet').open)$('settingsSheet').close();$('unlockPassword').value='';$('unlockError').textContent='';$('unlockDialog').showModal();$('unlockPassword').focus()}
$('unlockForm').onsubmit=async e=>{
  e.preventDefault();$('unlockSubmit').disabled=true;
  try{
    const payload=await vault.unlock($('unlockPassword').value);
    if(!BefundSettings.validAi(payload))throw Error('Invalid encrypted settings file');
    // Browser preferences may be newer than the copy: keep them and take only the matching keys.
    aiSettings=aiSettings?keepKeys(JSON.parse(JSON.stringify(aiSettings)),payload):payload;
    storeAi();aiPanel.setSettings(aiSettings);$('unlockDialog').close();notify('Configuration unlocked');
  }catch(err){$('unlockError').textContent=translate(err.message==='Incorrect password or damaged settings file'?err.message:'Invalid encrypted settings file')}
  finally{$('unlockSubmit').disabled=false;$('unlockPassword').value='';renderVault()}
};
$('unlockLater').onclick=()=>{$('unlockDialog').close();renderVault()};
$('unlockForget').onclick=()=>{if(forgetVault())$('unlockDialog').close()};

aiPanel=AiPanel.mount({actions:$('aiActionsHost'),banner:$('aiBannerHost'),settings:$('aiSettingsHost'),notes:$('aiNotesHost'),chip:$('aiChipHost')},{
  translate,notify,uiLanguage:()=>language,confirm:text=>confirm(text),
  contradictions:sections=>featureState().check?CheckPanel.contradictions(sections):[],
  getSections:()=>{const off=excludedIds();return visibleIds().map(id=>({id,label:fieldLabel(id),ai:!off.has(id),text:$(id).value,protected:frozen[id].map(r=>$(id).value.slice(r.start,r.end))}))},
  getTemplate:()=>{const id=$('template').value;return {name:$('template').selectedOptions[0]?.textContent||id,style:builtins[id]?templateAi[id]?.instructions||'':customTemplates.find(t=>t.id===id)?.aiInstructions||''}},
  getAi:()=>aiSettings,
  setAi:ai=>{aiSettings=ai;storeAi();if(vault.unlocked)vault.save(ai).catch(()=>notify('The encrypted copy in this browser could not be updated'))},
  // Same transfer path as the builders: frozen text blocks replace, undo and draft saving follow via update().
  apply:(id,text,mode)=>{const result=writeReportFields({[id]:text},mode);if(result.ok)update();return result},
  // Inline suggestions and notes live at the end of each report section.
  sectionHost:id=>{const section=$(id).closest('.section');let host=section.querySelector(':scope > .ai-inline');if(!host){host=document.createElement('div');host.className='ai-inline';section.append(host)}return host},
  focusSection:(id,{scrollOnly=false}={})=>{const el=$(id);if(!el)return;el.closest('.section').scrollIntoView({block:'center'});if(!scrollOnly)el.focus({preventScroll:true})},
  show:({sectionId,start,end})=>CheckPanel.reveal($(sectionId),start,end),
  setNotesCount:n=>{$('notesCount').hidden=!n;$('notesCount').textContent=n?String(n):''},
  openSettings,openUnlock,vaultState
});
// Offline dictation (Whisper in the browser). Inserts like a macro: frozen text is protected, undo and draft saving follow via update().
function insertDictation(id,text){
  const field=$(id);
  if(!field||field.closest('.section')?.hidden||!visibleIds().includes(id))return{ok:false,message:'The target section is no longer visible.'};
  const start=field.selectionStart,end=field.selectionEnd;
  if(frozen[id].some(r=>start===end?start>r.start&&start<r.end:start<r.end&&end>r.start))return{ok:false,message:'Frozen text is protected. Unfreeze it to edit.'};
  // A space between existing text and the dictation, unless one is already there or the text starts a line.
  const before=field.value.slice(0,start),spaced=before&&!/\s$/.test(before)&&!/^\s/.test(text)?' '+text:text;
  field.focus();field.setRangeText(spaced,start,end,'end');active=field;update();
  return{ok:true};
}
checkPanel=CheckPanel.mount($('checkNotice'),{translate,field:$,sections:()=>visibleSections()});
/* A sentence of the prior report goes to the cursor if that section was used last, otherwise to its end; an earlier
   size ("(vormals 8 mm)") exactly behind the current one. Marked text
   is not replaced, and the focus stays in the side panel (on phones the keyboard would cover the report). */
function insertPrior(id,text,exact=null){
  const field=$(id),at=exact??(field===active?field.selectionEnd:field.value.length);
  if(frozen[id].some(r=>at>r.start&&at<r.end))return{ok:false,message:'Frozen text is protected. Unfreeze it to edit.'};
  rememberSelection();
  const before=field.value.slice(0,at),after=field.value.slice(at),space=exact===null;
  field.setRangeText((space&&before&&!/\s$/.test(before)?' ':'')+text+(space&&after&&!/^\s/.test(after)?' ':''),at,at,'end');update();
  return{ok:true};
}
const visibleSections=()=>visibleIds().map(id=>({id,label:fieldLabel(id),text:$(id).value}));
priorPanel=PriorReport.mount($('priorHost'),{translate,notify,getText:()=>priorText,setText:text=>{priorText=text;update()},sections:visibleSections,insert:insertPrior,show:({sectionId,start,end})=>CheckPanel.reveal($(sectionId),start,end)});
speechPanel=SpeechPanel.mount({toolbar:$('speechHost'),settings:$('speechSettingsHost')},{
  translate,notify,confirm:text=>confirm(text),uiLanguage:()=>language,
  targetField:()=>visibleIds().includes(active?.id)?active:$(visibleIds()[0]),
  sectionHost:id=>{const section=$(id).closest('.section');let host=section.querySelector(':scope > .speech-inline');if(!host){host=document.createElement('div');host.className='speech-inline';section.append(host)}return host},
  insert:insertDictation,openSettings,saveState:()=>storePreferences(),
  enableIsolation:()=>globalThis.BefundungstoolIsolation?.enable()
});
try{const prefs=JSON.parse(localStorage.getItem(preferencesKey));if(RadnoteConfig.validSettings(prefs)){
  // The template of the saved draft counts, not the one last chosen in another tab; a deleted one must not discard all preferences.
  const exists=id=>!!builtins[id]||customTemplates.some(t=>t.id===id);
  prefs.selectedTemplate=[draftTemplate,prefs.selectedTemplate].find(exists)||'structured';
  applySettings(prefs)}}catch(e){}preferencesReady=true;applyBuilder();
if(!builtins[$('template').value]&&!customTemplates.some(t=>t.id===$('template').value))$('template').value='structured';ids.forEach(id=>snapshots[id]=$(id).value);applyTemplate();applyLanguage();resetHistory();
dictation=RadnoteDictation.mount({getFields:()=>fields,getLabel:fieldLabel,onChange:()=>update(),hasChanges:field=>snapshots[field.id]!==field.value,host:document.querySelector('.template-control'),english:()=>language==='en'});
applyFeatures();applySidebar();
renderVault();if(vault.exists()&&featureState().ai)openUnlock();
