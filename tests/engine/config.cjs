const assert=require('assert/strict'),C=require('../../src/settings/config.js');
const settings={language:'de',theme:'dark',builder:'chest',selectedTemplate:'custom-t',saveDraft:false,macrosOpen:false,shortcutsOpen:true,settingsOpen:true,chestStyle:'detailed',chestAuto:false};
const macro={title:'Rechts',code:'re',text:'rechts',trigger:'space',category:'general',favorite:true};
const template={id:'custom-t',name:'Eigene Vorlage',fields:[{id:'custom-f',label:'Befund',defaultText:'Standard'}]};
const favorite={id:'fav-1',name:'Beispiel',snapshot:{findings:{},customMacroCodes:['re']}};
const backup={format:C.format,version:C.version,macros:[macro],templates:[template],chestFavorites:[favorite],settings};
const empty={macros:[],templates:[],chestFavorites:[],settings:{...settings,selectedTemplate:'structured'}};
let id=0;const nextId=()=>'custom-import-'+(++id);
const parsed=C.parse(JSON.parse(JSON.stringify(backup)));const merged=C.merge(empty,parsed,nextId);
assert.deepEqual(merged,{macros:[macro],templates:[template],chestFavorites:[favorite],settings});
assert.deepEqual(C.merge(merged,parsed,nextId),merged,'Identical imports must be idempotent');
const changed=structuredClone(backup);changed.templates[0].fields[0].defaultText='Neue Fassung';changed.chestFavorites[0].name='Andere Fassung';
const conflict=C.merge(merged,C.parse(changed),nextId);assert.equal(conflict.templates.length,2);assert.equal(conflict.templates[0].fields[0].defaultText,'Standard');assert.equal(conflict.templates[1].fields[0].defaultText,'Neue Fassung');assert.notEqual(conflict.templates[1].fields[0].id,'custom-f');assert.equal(conflict.settings.selectedTemplate,conflict.templates[1].id);assert.equal(conflict.chestFavorites.length,2);
for(const legacy of [[{title:'Alt',code:'.alt',text:'Text'}],{version:1,macros:[{title:'Alt',code:'.alt',text:'Text'}]},{version:2,macros:[macro]}])assert.equal(C.parse(legacy).kind,'macros');
for(const alter of [b=>b.version=99,b=>b.format='unknown',b=>b.macros.push(macro),b=>b.macros[0].trigger='invalid',b=>b.templates[0].fields[0].id='findings',b=>b.templates[0].fields.push({...b.templates[0].fields[0]}),b=>b.templates[0].id='constructor',b=>b.settings.theme='purple',b=>b.settings.settingsOpen='yes',b=>b.settings.selectedTemplate='custom-missing',b=>b.chestFavorites.push(favorite),b=>b.chestFavorites[0].snapshot=null,b=>delete b.format]){const bad=structuredClone(backup);alter(bad);assert.throws(()=>C.parse(bad))}
const cross={...structuredClone(backup),templates:[{id:'custom-f',name:'Überlappung',fields:[{id:'custom-other',label:'Text',defaultText:''}]}],settings:{...settings,selectedTemplate:'custom-f'}};
const crossMerge=C.merge(merged,C.parse(cross),nextId);assert(C.validTemplates(crossMerge.templates));assert.notEqual(crossMerge.settings.selectedTemplate,'custom-f');
const limits={...empty,macros:Array.from({length:1000},(_,i)=>({...macro,code:'m'+i}))};assert.throws(()=>C.merge(limits,C.parse([{...macro,code:'one-more'}]),nextId));
// Copy/export layout: headings in capitals, as named or left out, 0–3 blank lines; optional for older files.
assert(C.validCopyFormat({headings:'asNamed',blankLines:0})&&C.validCopyFormat({headings:'upper',blankLines:3})&&C.validCopyFormat({headings:'none',blankLines:1}));
for(const bad of [{headings:'lower',blankLines:1},{headings:'upper',blankLines:4},{headings:'upper',blankLines:1.5},{headings:'upper',blankLines:-1},{headings:'upper',blankLines:1,extra:true},null])assert(!C.validCopyFormat(bad));
// "Großschreibung übernehmen" per macro: boolean, kept by imports, omitted when off.
assert(C.validMacro({...macro,capitalize:true})&&C.validMacro({...macro,capitalize:false})&&!C.validMacro({...macro,capitalize:'yes'}));
assert.deepEqual(C.parse([{...macro,capitalize:true},{...macro,code:macro.code+'x',capitalize:false}]).macros.map(m=>m.capitalize),[true,undefined]);
// Sections kept away from the AI: per built-in template in settings.templateAi, `ai: false` on custom fields;
// the earlier global settings.aiExcluded (field ids, unique, bounded) is still read from older files.
assert(C.validTemplateAi({})&&C.validTemplateAi({combined:{excluded:['indication'],instructions:'Knapp.'},structured:{}}));
for(const bad of [{'custom-x':{}},{combined:{excluded:['a','a']}},{combined:{instructions:'x'.repeat(20001)}},{combined:{extra:true}},{combined:null},[],null])assert(!C.validTemplateAi(bad));
assert(C.validSettings({...settings,templateAi:{freestyle:{excluded:['freestyle']}}})&&!C.validSettings({...settings,templateAi:{chest:{excluded:'findings'}}}));
const aiField={id:'custom-ai-t',name:'KI',fields:[{id:'custom-ai-f1',label:'Patient',defaultText:'',ai:false},{id:'custom-ai-f2',label:'Befund',defaultText:''}]};
assert(C.validTemplates([aiField])&&!C.validTemplates([{...aiField,fields:[{...aiField.fields[0],ai:'no'}]}]));
assert.deepEqual(C.parse({...backup,templates:[aiField],settings:{...settings,selectedTemplate:'structured'}}).templates[0].fields.map(f=>f.ai),[false,undefined],'the AI switch survives an import');
// An import may add "not to AI" switches but never removes one the user set (audit C02).
const aiOf=(currentAi,incomingAi)=>C.merge({...empty,settings:{...empty.settings,templateAi:currentAi}},C.parse({...backup,settings:{...settings,...(incomingAi?{templateAi:incomingAi}:{})}}),nextId).settings.templateAi;
assert.deepEqual(aiOf({structured:{excluded:['indication'],instructions:'Alt.'}},{}),{structured:{excluded:['indication']}});
assert.deepEqual(aiOf({structured:{excluded:['indication']},combined:{excluded:['technique']}},{structured:{excluded:['comparison','indication'],instructions:'Neu.'},chest:{instructions:'Thorax.'}}),{structured:{excluded:['indication','comparison'],instructions:'Neu.'},combined:{excluded:['technique']},chest:{instructions:'Thorax.'}});
assert.equal(aiOf({structured:{excluded:['indication']}},null),undefined,'a file without AI switches leaves the current ones alone');
const many=(prefix,count)=>Array.from({length:count},(_,i)=>prefix+i);assert.throws(()=>aiOf({structured:{excluded:many('a',20)}},{structured:{excluded:many('b',20)}}),/Configuration limit exceeded/);
const openField={...aiField,fields:aiField.fields.map(({ai,...f})=>f)},importInto=t=>C.merge({...empty,templates:[aiField]},C.parse({...backup,templates:[t],settings:{...settings,selectedTemplate:t.id}}),nextId);
const reused=importInto(openField);assert.deepEqual(reused.templates,[aiField],'only the AI switch differs: the stricter template stays');assert.equal(reused.settings.selectedTemplate,aiField.id);
const copied=importInto({...openField,name:'KI geändert'});assert.equal(copied.templates.length,2);assert.deepEqual(copied.templates[1].fields.map(f=>f.ai),[false,undefined],'an imported copy keeps the switch');
assert(C.validAiExcluded([])&&C.validAiExcluded(['indication','custom-abc-1']));
for(const bad of [['indication','indication'],[''],['a b'],['x'.repeat(101)],[1],Array.from({length:201},(_,i)=>'f'+i),'indication',null])assert(!C.validAiExcluded(bad));
assert(C.validSettings({...settings,aiExcluded:['indication']})&&!C.validSettings({...settings,aiExcluded:['<id>']}));
assert.deepEqual(backup.templates,[template]);console.log('Konfiguration: Rundlauf, alte Makrodateien, Konfliktkopien, eindeutige IDs, Schema- und Grenzwertprüfung bestanden.');
