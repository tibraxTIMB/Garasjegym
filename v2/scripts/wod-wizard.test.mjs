import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dialValueFromPoint, clampWodDuration, wodFormatNeedsTime } from '../src/lib/wodTimeDial.js'
import { applySharedReps, hasIndependentReps , matchingPrepDoseLevels, inheritRxDoseFields as inheritPrepTestFields } from '../src/lib/wodReps.js'

const code = readFileSync(new URL('../src/components/WodBuilder.jsx', import.meta.url), 'utf8')
const dial = readFileSync(new URL('../src/components/WodTimeDial.jsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../src/components/wod-wizard-refine.css', import.meta.url), 'utf8')
const training = readFileSync(new URL('../src/components/Training.jsx', import.meta.url), 'utf8')

test('analog time selector uses a full clockwise 60-minute/second dial', () => {
  assert.equal(dialValueFromPoint(1, 0), 15)
  assert.equal(dialValueFromPoint(0, 1), 30)
  assert.equal(dialValueFromPoint(-1, 0), 45)
  assert.equal(dialValueFromPoint(0, -1), 60)
  assert.equal(clampWodDuration(''), 1)
  assert.equal(clampWodDuration(700), 600)
  assert.equal(clampWodDuration(0), 1)
})

test('only formats requiring a timing decision get the time screen', () => {
  for (const format of ['AMRAP', 'For Time', 'Tabata', 'E2MOM', 'Stasjonssirkel', 'Ladder']) assert.equal(wodFormatNeedsTime(format), true)
  for (const format of ['Strength', 'Superset', 'Complex', 'Eigen økt']) assert.equal(wodFormatNeedsTime(format), false)
})

test('mobile workspace exposes format, time and exercise selection without requiring a build transition', () => {
  assert.match(code, /setWizardStep\(wodFormatNeedsTime\(item\)&&item!==COMPOSITE_FORMAT\?1:2\)/)
  assert.match(code, /mobileSetup&&!isComposite&&<section className="gg-format-wizard"/)
  const setup=code.indexOf('{mobileSetup&&!isComposite&&<section className="gg-format-wizard"')
  const timing=code.indexOf('<TimeSurface className=',setup)
  const add=code.indexOf('onClick={openExercisePicker}',timing)
  const header=code.indexOf('className="gg-sixstep-header gg-workspace-header"')
  const name=code.indexOf('<StudioNameField',header)
  const warmup=code.indexOf('Hent oppvarming',add)
  assert.ok(header>=0&&name>header&&name<setup&&timing>setup&&add>timing&&warmup>add,'Editable name is in the header; format and time lead to exercise selection; optional warmup is under part actions')
  assert.match(code,/const mobileBuild=mobileFlow&&mobileStage!==4/)
  assert.match(code,/mobileBuild&&<div className="gg-workspace-partline">\{partNavigation\}/)
  assert.match(code,/\(mobileBuild\|\|!mobileFlow&&\(wizardStep===2\|\|wizardStep===3\)\)&&!libraryOpen&&<div className="wizard-selected-stage/)
  assert.match(code,/wizardStep===4&&<section className="gg-review-before"/)
})

test('dosage and review both reorder by stable exercise occurrence keys', () => {
  assert.match(code, /function WodReviewOrder/)
  assert.match(code, /onMove\(ex\.key,-1\)/)
  assert.match(code, /onMove\(ex\.key,1\)/)
  assert.match(code, /moveByKey\(ex\.key,-1\)/)
  assert.match(code, /moveByKey\(ex\.key,1\)/)
  assert.match(code, /WodReviewOrder selected=\{selected\} onMove=\{moveByKey\}/)
})

test('All mobile edits start in the workspace; stored order and desktop flow are retained', () => {
  assert.match(code, /setScaledNotes\(schema\.scaled_notes\|\|''\);setWizardStep\(!officeMode\?2:0\)/)
  assert.match(code, /sortWodItems\(getWodSchemaItems\(schema\)\)/)
  assert.match(code, /if\(editWodId\)setWizardStep\(wodFormatNeedsTime\(item\)&&item!==COMPOSITE_FORMAT\?1:2\)/)
  assert.match(code, /onClick=\{\(\)=>chooseFormat\(format\)\}>Behald/)
})

test('RX, Scaled and Foundation are directly editable; legacy intermediate is not overwritten', () => {
  const quick = code.slice(code.indexOf('function QuickDoseLevels'), code.indexOf('function WodReviewOrder'))
  assert.match(quick, /renderDose\('rx'\)/)
  assert.match(quick, /renderDose\('scaled'\)/)
  assert.match(quick, /renderDose\('foundation'\)/)
  assert.doesNotMatch(quick, /Intermediate|renderDose\('intermediate'\)/)
  assert.match(quick, /loadMode:'kg',loadKgMen/)
  assert.match(quick, /loadMode:'kg',loadKgWomen/)
  const loadChoice=quick.slice(quick.indexOf('<DnaChoice label="Belastning"'),quick.indexOf('</div>}',quick.indexOf('<DnaChoice label="Belastning"')))
  assert.ok(loadChoice.startsWith('<DnaChoice label="Belastning"'))
  assert.match(loadChoice, /value=\{dose\.loadMode\|\|"none"\}/)
  assert.match(loadChoice, /onChange=\{value=>update\(\{loadMode:value\}\)\}/)
  for (const [value,label] of [['none','Ikkje oppgitt'],['kg','Kg'],['percent','% av 1RM'],['rir','RIR'],['bodyweight','Kroppsvekt']]) {
    assert.ok(loadChoice.includes('{value:"'+value+'",label:"'+label+'"}'),value)
  }
  assert.match(quick, /<InlineDoseInput label="RIR"[^\n]*onCommit=\{v=>update\(\{loadMode:'rir',rirRange:v,rir:''\}\)\}/)
  assert.match(quick, /<InlineDoseInput label="% av 1RM"[^\n]*onCommit=\{v=>update\(\{loadMode:'percent',percent1rm:v\}\)\}/)
  assert.match(quick, /!compact&&fields.load&&dose.loadMode==='rir'&&<FloatingLabelInput label="RIR"[^\n]*onChange=\{e=>update\(\{rirRange:e\.target\.value,rir:''\}\)\}/)
  assert.match(quick, /!compact&&fields.load&&dose.loadMode==='percent'&&<FloatingLabelInput label="% av 1RM"[^\n]*onChange=\{e=>update\(\{percent1rm:e\.target\.value\}\)\}/)
  const dna=readFileSync(new URL('../src/components/DesignDNA.jsx', import.meta.url),'utf8')
  const choice=dna.slice(dna.indexOf('export function DnaChoice'),dna.indexOf('export function DnaSheetHandle'))
  assert.match(choice,/role="group" aria-label=\{label\}/)
  assert.match(choice,/type="button" aria-pressed=\{value===option\.value\}/)
  assert.match(choice,/onClick=\{\(\)=>onChange\(option\.value\)\}/)
  assert.doesNotMatch(quick,/<select[^>]*value=\{dose\.loadMode/)
  assert.match(quick, /Høgd M \(cm\)/)
  assert.match(quick, /Høgd K \(cm\)/)
  assert.match(quick, /heightCmMen:e\.target\.value/)
  assert.match(quick, /heightCmWomen:e\.target\.value/)
  assert.match(quick, /updateLevel\(exercise\.key,level,patch\)/)
  assert.match(code, /levels:\{\.\.\.levels,scaled:\{\.\.\.rx,repsOverride:false\},foundation:\{\.\.\.rx,repsOverride:false\}\}/)
})

test('the dial has no preset buttons, and five progress stages fit in one row', () => {
  assert.match(dial, /onPointerDown/)
  assert.match(dial, /onKeyDown/)
  assert.doesNotMatch(dial, /gg-time-presets|presets\.map/)
  assert.match(css, /\.gg-wizard-progress\s*\{\s*display:grid!important/)
  assert.match(css, /grid-template-columns:repeat\(5,minmax\(0,1fr\)\)!important/)
  assert.match(css, /\.wizard-dose-stage \.wizard-stage-actions,/) 
  assert.match(css, /position:static!important/)
})

test('the same exercise can be chosen repeatedly with count and explicit feedback', () => {
  assert.match(code, /pickerFeedback\.count>1/)
  assert.match(code, /role="status" aria-live="polite"/)
  assert.match(code, /Vald \{pickedCount\}/)
  assert.match(code, /Legg til igjen/)
})

test('metric-sensitive RX input and saving handle reps, distance, calories and time', () => {
  assert.match(code, /quickDoseMetricFor=ex=>/)
  assert.match(code, /metric==='distance'/)
  assert.match(code, /metric==='calories'/)
  assert.match(code, /metric==='time'/)
  assert.match(code, /architectDoseIssue\(x,\{/ )
  assert.match(code, /const invalidItem=selected\.find\(x=>issueFor\(x\)\)/)
  assert.match(code, /setEditingSelectedKey\(invalidItem\.key\)/)
})

test('five reps shortcuts and plus/minus use a single editable RX value', () => {
  assert.match(code, /const quickReps=\[5,8,10,12,15\]/)
  assert.match(code, /function RepsPicker/)
  assert.match(code, /className="gg-reps-controls"/)
  assert.match(code, /className="gg-reps-quick-values"/)
  assert.match(code, /<RepsPicker value=\{dose\.reps\?\?''\}/)
  assert.doesNotMatch(code, /Same reps som førre/)
})

test('RX changes update inherited reps without overwriting deliberate scaling', () => {
  const original={rx:{reps:'10'},intermediate:{reps:'10'},scaled:{reps:'8'},foundation:{reps:'10',repsOverride:true}}
  const updated=applySharedReps(original,'12')
  assert.equal(updated.rx.reps,'12')
  assert.equal(updated.intermediate.reps,'12')
  assert.equal(updated.scaled.reps,'8')
  assert.equal(updated.foundation.reps,'10')
  assert.equal(original.rx.reps,'10')
  assert.equal(hasIndependentReps(original,'scaled'),true)
  assert.equal(hasIndependentReps(original,'intermediate'),false)
})

test('an explicit reset to RX resumes automatic inheritance', () => {
  const levels={rx:{reps:'10'},scaled:{reps:'8',repsOverride:false}}
  assert.equal(hasIndependentReps(levels,'scaled'),false)
  assert.equal(applySharedReps(levels,'15').scaled.reps,'15')
  assert.equal(applySharedReps({},'5').rx.reps,'5')
})


test('mobile workspace has one exercise list and required review with preserved engine',()=>{
 assert.doesNotMatch(code,/const MOBILE_WOD_STEPS=/)
 assert.match(code,/const mobileSetup=mobileFlow&&mobileStage!==4&&\(!selected.length\|\|mobileTimeOpen\)/)
 assert.doesNotMatch(code,/mobileStepNav|Bygg økta →/)
 assert.match(code,/onFormat=\{f=>isComposite\?changePartFormat\(compositeBlocks.find\(b=>!b.warmup_group\),f\):chooseFormat\(f,false\)\}/)
 assert.match(code,/Legg til del/)
 assert.match(code,/onClick=\{\(\)=>setPartAddPicker\(true\)\}/)
 assert.match(code,/addMainPart\(f,null\)/)
 assert.match(code,/Legg til oppvarming/)
 assert.doesNotMatch(code,/const MOBILE_MAIN_FORMATS=\[[^\n]*COMPOSITE_FORMAT/)
 const studio=readFileSync(new URL('../src/components/WodStudioSurface.jsx',import.meta.url),'utf8')
 assert.match(studio,/onClick=\{\(\)=>onFormat\(f\)\}/)
 assert.match(code,/if\(mobileFlow\)\{setMobileTimeOpen\(true\);setWizardStep\(0\);return\}/)
 assert.match(code,/onClick=\{\(\)=>mobileFlow\?navigateMobileStage\(4\):goToStep\(4\)\}/)
 assert.match(code,/mobileFlow\?"Sjå WOD":"Lagringsval"/)
 assert.match(code,/if\(step===4&&!selected.length\)\{setError\(/)
 assert.match(code,/disabled=\{mobileFlow&&\(busy\|\|loading\|\|!selected.length\)\} onClick=\{\(\)=>mobileFlow\?navigateMobileStage\(4\):goToStep\(4\)\}/)
 assert.match(code,/if\(mobileFlow&&wizardStep!==4&&!previewOnly&&!stageOnly&&!copyParts\)/)
 const actionsStart=code.indexOf('className="wizard-stage-actions gg-workspace-save-actions"')
 const actionsEnd=code.indexOf('wizardStep===4&&<div className="wizard-publish-stage ',actionsStart)
 assert.ok(actionsStart>=0&&actionsEnd>actionsStart,'Locate workbench actions before review')
 const workbenchActions=code.slice(actionsStart,actionsEnd)
 assert.doesNotMatch(workbenchActions,/save\(e|Lagra kladd/)
 assert.match(code,/if\(mobileStage===4\)\{navigateMobileStage\(2\)\}/)
 assert.match(code,/gg-preview-empty/)
 assert.match(code,/if\(!selected.length\)\{setError\('Legg minst ei øving til WOD-en\.'\);return\}/)
 assert.match(code,/!mobileFlow&&wizardStep===2&&<div className="wod-selected-list"/)
 assert.match(code,/unified=\{mobileFlow\}/)
 assert.doesNotMatch(code,/mobileFlow&&wizardStep===5&&<section className="gg-sixstep-extras"/)
 assert.match(code,/save\(e,\{publishOverride:false,launchAfterSave:true\}\)/)
 assert.match(code,/if\(launchAfterSave&&savedWodId\)onLaunchWod\(savedWodId\)/)
 assert.match(code,/mobileFlow\?<section className="gg-sixstep-review"/)
 assert.match(code,/prepareLibraryWarmup\(wod\)/)
 assert.match(code,/const freshCompositeDraft=\(\)=>\[newDraftPart\(\)\]/)
 assert.match(code,/save\(e,\{publishOverride:false\}\)/)
 assert.match(code,/save\(e,\{publishOverride:true\}\)/)
 assert.match(code,/is_published:canPublishWod&&shouldPublish/)
 assert.match(code,/validateCompositeBlocks\(compositeBlocksWithItems,selected\)/)
 assert.match(code,/compositeBlockForTimer\(/)
 assert.match(code,/setParticipation\(item.value\)/)
})
test('mobile visual controls are scoped separately from Werkstatt',()=>{
 const mobileCss=readFileSync(new URL('../src/components/wod-architect.css',import.meta.url),'utf8')
 assert.match(mobileCss,/\.gg-sixstep-mobile \.gg-sixstep-formats\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/)
 assert.match(mobileCss,/\.gg-sixstep-mobile \.wizard-stage-actions\{position:static!important/)
 assert.match(code,/officeMode\?' gg-desktop-wod-production':' gg-sixstep-mobile'/)
})

test('benchmark collection uses existing saved WOD ids in the folder and part picker',()=>{
 const library=readFileSync(new URL('../src/components/WodLibrary.jsx',import.meta.url),'utf8')
 assert.match(library,/\['benchmark','Benchmark-WOD'\]/)
 assert.match(library,/onClick=\{\(\)=>\{changeCollection\(id\);setQuery\(''\)\}\}/)
 assert.match(library,/aria-label="Samlingar"/)
 assert.match(library,/quickFilter==='benchmark'&&categoryOf\(w\)==='benchmark'/)
 assert.match(library,/quickFilter==='benchmark'&&<div className="librarium-plan-heading"/)
 assert.match(code,/<optgroup key=\{group\} label=\{group==='benchmark'\?'Benchmark-WOD':'Andre WOD-ar'\}/)
 assert.match(code,/const w=libraryWods\.find\(w=>w\.id===e\.target\.value\);if\(w\)addMainPart\(null,w\)/)
 assert.match(code,/prepareLibraryWodPart\(sourceWod,draft\)/)
})

test('EMOM layout switches directly in a fresh draft but protects existing/manual assignments',()=>{
 assert.match(code,/requireConfirmation=true/)
 assert.match(code,/if\(value===id\)return;if\(!requireConfirmation\|\|window\.confirm/)
 assert.match(code,/requireConfirmation=\{!!editingWodId\|\|selected\.some\(x=>String\(x\.minuteSlot\|\|''\)\.trim\(\)\)\}/)
 assert.match(code,/requireConfirmation=\{!!editingWodId\|\|!!quickBlock\.session_preserve_items\|\|selected\.some\(x=>x\.blockId===quickBlock\.id&&String\(x\.minuteSlot\|\|''\)\.trim\(\)\)\}/)
})

test('interval round count is a direct integer field with the existing 1–30 range',()=>{
 assert.match(code,/<label>Tal rundar<input type="number" inputMode="numeric" min="1" max="30" step="1" value=\{rounds\}/)
 assert.doesNotMatch(code,/<label>Tal rundar<select value=\{rounds\}/)
 assert.match(code,/!Number\.isInteger\(Number\(rounds\)\)\|\|Number\(rounds\)<1\|\|Number\(rounds\)>30/)
})

import {sharedPartDosePatch} from '../src/lib/sharedPartDose.js'
test('shared dose changes only explicitly entered positive integers and never invents sets',()=>{assert.deepEqual(sharedPartDosePatch({reps:'10',sets:'3'},true),{reps:'10',sets:'3'});assert.deepEqual(sharedPartDosePatch({reps:'',sets:'3'},true),{sets:'3'});assert.deepEqual(sharedPartDosePatch({reps:'8',sets:''},false),{reps:'8'});assert.equal(sharedPartDosePatch({reps:'0',sets:'3'},true),null);assert.equal(sharedPartDosePatch({reps:'21-15-9'},true),null);assert.equal(sharedPartDosePatch({reps:'',sets:'3'},false),null);assert.equal(sharedPartDosePatch({reps:'',sets:''},true),null)})


test('direct warmup edits preserve independent scaling notes and loading prescriptions',()=>{
 const rx={reps:'6',loadMode:'rir',rirRange:'2-3',instruction:'RX note',variant:'Full'};
 const scaled={...rx,rirRange:'4-5',instruction:'Scaled note',variant:'Light'};
 const foundation={...rx,instruction:'Foundation note'};
 const levels={rx,scaled,foundation};
 assert.deepEqual(matchingPrepDoseLevels(levels,{instruction:'New RX instruction'}),[]);
 assert.deepEqual(matchingPrepDoseLevels(levels,{variant:'New RX variant'}),[]);
 assert.deepEqual(matchingPrepDoseLevels(levels,{rirRange:'1-2'}),['foundation']);
 assert.deepEqual(matchingPrepDoseLevels(levels,{reps:'8'}),['foundation']);
 const notes=inheritPrepTestFields(levels,{instruction:'New RX instruction',variant:'New RX variant'});
 assert.equal(notes.rx.instruction,'New RX instruction');assert.equal(notes.scaled.instruction,'Scaled note');assert.equal(notes.foundation.instruction,'Foundation note');assert.equal(notes.scaled.variant,'Light');
 const loads=inheritPrepTestFields(levels,{rirRange:'1-2'});assert.equal(loads.scaled.rirRange,'4-5');assert.equal(loads.foundation.rirRange,'1-2');
});

test('RX kg inheritance respects independent load modes and values',()=>{
 const rx={reps:'6',loadMode:'kg',loadKg:'40',rirRange:''};const levels={rx,scaled:{...rx,loadMode:'rir',loadKg:'',rirRange:'2-3'},foundation:{...rx}}
 const next=inheritPrepTestFields(levels,{loadKg:'45'});assert.equal(next.rx.loadKg,'45');assert.equal(next.foundation.loadKg,'45');assert.deepEqual(next.scaled,levels.scaled)
})


test('EDEL compact header retains one controlled name input and the original form association',()=>{
 const studio=readFileSync(new URL('../src/components/WodStudioSurface.jsx',import.meta.url),'utf8')
 const visual=readFileSync(new URL('../src/components/wod-visual-hierarchy.css',import.meta.url),'utf8')
 assert.equal((code.match(/<StudioNameField /g)||[]).length,1)
 assert.match(code,/<StudioNameField name=\{name\} onName=\{setName\} onSuggest=\{\(\)=>setName\(suggestUniqueWodName\(\)\)\} form=\{builderFormId\}/)
 assert.match(code,/<form id=\{builderFormId\} className="admin-create-form" onSubmit=/)
 assert.match(studio,/<FloatingLabelInput form=\{form\} label="WOD-namn" value=\{name\} onChange=\{e=>onName\(e.target.value\)\} maxLength=\{120\}/)
 assert.match(visual,/grid-template-columns:44px minmax\(0,1fr\) 44px!important/)
 assert.match(visual,/\.gg-workspace-name input\{[^}]*min-height:44px!important/)
 assert.match(visual,/\.gg-workspace-partline>\.gg-logical-parts\{[^}]*overflow-x:auto!important/)
})
