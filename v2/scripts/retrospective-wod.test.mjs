import {watchAddonEligible} from '../src/lib/dualwerk-view.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {retrospectiveBlocks,retrospectiveBlockResults} from '../src/lib/retrospectiveWod.js'
test('retrospective composites preserve actual score, blank blocks stay absent',()=>{const blocks=[{id:'a',format:'EMOM',title:'Clean'},{id:'b',format:'AMRAP',title:'Metcon'},{id:'c',format:'For Time',title:'Finish'}];assert.equal(retrospectiveBlocks({}, {blocks}).length,3);assert.deepEqual(retrospectiveBlockResults(blocks,{}),[]);const r=retrospectiveBlockResults(blocks,{b:{rounds:'5',extraReps:'3',completed:true},c:{time:'4:15'}});assert.equal(r.length,2);assert.equal(r[0].roundsCompleted,5);assert.equal(r[0].extra_reps,3);assert.equal(r[0].completed,true);assert.equal(r[1].elapsed,255);assert.equal(r[1].completed,false);assert.throws(()=>retrospectiveBlockResults(blocks,{b:{extraReps:'3'}}));assert.throws(()=>retrospectiveBlockResults(blocks,{c:{time:'invalid'}}))})
test('retrospective entry uses existing no-timer result route and protects draft',()=>{const s=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8');assert.match(s,/startWorkout\(w,\{autoStart:false,forResult:true,retrospective:true\}\)/);assert.match(s,/manualLibraryEntry, manualLocation, sessionPrepared/);assert.match(s,/reps: customComplex\|\|retrospective\?'':/);assert.match(s,/manualLibraryEntry\?retrospectiveBlockResults/);assert.match(s,/WOD frå biblioteket/);assert.match(s,/Treningsstad \(valfritt\)/)})

import {hasManualEntryChanges} from '../src/lib/retrospectiveWod.js'
test('manual cancel distinguishes empty template from entered results and metadata',()=>{const d={source:{name:'WOD'},title:'WOD',workoutDate:'2026-11-25',items:[{exercise_name:'Squat',sets:[{reps:'',load_kg:''}]}]};assert.equal(hasManualEntryChanges(d,'2026-11-25'),false);assert.equal(hasManualEntryChanges({...d,items:[{sets:[{reps:'0'}]}]},'2026-11-25'),true);assert.equal(hasManualEntryChanges({...d,manualLocation:'Hardingboksen'}),true);assert.equal(hasManualEntryChanges({...d,blockScores:{a:{completed:true}}}),true);assert.equal(hasManualEntryChanges({...d,source:null,title:'Manuell trening'}),true)})
test('manual cancel clears retry and draft before returning to retrospective choices',()=>{const s=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8');const body=s.slice(s.indexOf('function cancelManualEntry()'),s.indexOf('function leaveWorkout()'));assert.match(body,/saving\|\|!claimWorkoutAction\(saveLock\)/);assert.match(body,/finally \{releaseWorkoutAction\(saveLock\)\}/);assert.match(body,/Lagring ikkje stadfesta/);assert.match(body,/pendingSave.current=null/);assert.match(body,/clearWorkoutDraft\(memberId\)/);assert.match(body,/setMode\('retro-choose'\)/);assert.doesNotMatch(body,/supabase\.|saveWorkout\(/);assert.match(s,/manualEntry\?cancelManualEntry:returnToWorkoutTypes/);assert.match(s,/Avbryt registrering · ikkje lagre/)})


test('completion-only set protects manual draft on cancellation',()=>{
 assert.equal(hasManualEntryChanges({source:{name:'WOD'},title:'WOD',items:[{sets:[{flow_status:'done'}]}]}),true)
})

test('WOD-card retrospective action uses a separate explicit launch intent without a watch or timer',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const app=read('../src/App.jsx'),training=read('../src/components/Training.jsx'),hub=read('../src/components/WodHub.jsx'),library=read('../src/components/WodLibrary.jsx'),card=read('../src/components/WodCard.jsx')
 assert.ok(app.includes('setLaunchWodId(wodId?{wodId,retrospective:true}:null)'))
 assert.match(app,/watchAddonEligible\(\{[^}]*retrospective:launchRetrospective[^}]*\}\)/)
 assert.equal(watchAddonEligible({enabled:true,retrospective:true}),false)
 assert.ok(app.includes('onRegisterWod={openRetrospective}'))
 assert.ok(hub.includes('onRegisterWod={!officeMode&&!launchAssignmentId&&!launchClassSessionId?onRegisterWod:undefined}'))
 assert.ok(library.includes('onRegisterWod(id)'))
 assert.ok(card.includes('onClick={onRegister}><History size={18}/> Etterregistrer resultat'))
 assert.ok(training.includes("manualEntryOpen:manualEntry||mode==='retro-choose'||mode==='retro-library'"))
 const entry=training.slice(training.indexOf('if(launchRetrospective){\n'),training.indexOf('let planned=wod'))
 assert.ok(entry.includes('startWorkout(wod,{autoStart:false,forResult:true,retrospective:true})'))
 assert.ok(entry.includes('onLaunchConsumed?.();return'))
 assert.ok(entry.includes('wod.is_archived'))
})

test('individual retrospective strength asks for actual completion intent without changing timed formats',async()=>{
 const {retrospectiveStrengthOutcome,normalizeRetrospectiveOutcome}=await import('../src/lib/retrospectiveWod.js')
 for(const format of ['Strength','Pyramid','Superset','Complex']){
  assert.equal(retrospectiveStrengthOutcome(format,true,null),true)
  assert.equal(retrospectiveStrengthOutcome(format,false,null),false)
  assert.equal(retrospectiveStrengthOutcome(format,true,{type:'team'}),false)
 }
 for(const format of ['AMRAP','EMOM','For Time','Ladder','Chipper','Fri trening','Intervall'])assert.equal(retrospectiveStrengthOutcome(format,true,null),false)
 for(const valid of ['completed','incomplete'])assert.equal(normalizeRetrospectiveOutcome(valid),valid)
 for(const invalid of [null,undefined,true,'partial','unknown'])assert.equal(normalizeRetrospectiveOutcome(invalid),'')
 const draft={source:{name:'WOD'},title:'WOD',items:[]}
 assert.equal(hasManualEntryChanges({...draft,manualStrengthResult:'incomplete'}),true)
 assert.equal(hasManualEntryChanges(draft),false)
 const {workoutSaveFingerprint}=await import('../src/lib/workoutDraft.js')
 assert.notEqual(workoutSaveFingerprint({...draft,manualStrengthResult:'incomplete'}),workoutSaveFingerprint({...draft,manualStrengthResult:'completed'}))
})
