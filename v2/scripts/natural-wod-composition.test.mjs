import test from 'node:test'
import assert from 'node:assert/strict'
import {mainPartFromDraft,singleDraftFromPart} from '../src/lib/naturalWodComposition.js'
import {compositeTimerConfig,validateCompositeBlocks} from '../src/lib/compositeWod.js'
const d={format:'EMOM',emomTotalSeconds:630,emomEverySeconds:90,timeCap:'20',participation:'individual',partnerCount:2,collaboration:'solo',rounds:'5'}
test('90s EMOM promotes without changing clock, dose or slots',()=>{
 const a=mainPartFromDraft(d),rows=[{blockId:'a',minute_slot:'1,2',levels:{rx:{reps:'8'}}},{blockId:'a',minute_slot:'1,2',levels:{rx:{reps:'6'}}}]
 const cfg=compositeTimerConfig({...a,items:rows})
 assert.equal(cfg.timerSettings.duration_seconds,630);assert.equal(cfg.timerSettings.work_seconds,90);assert.deepEqual(cfg.timerSettings.workout_schema.items,rows)
 const restored=singleDraftFromPart(a,rows)
 assert.equal(restored.minutes,'10');assert.equal(restored.durationSeconds,'30');assert.equal(restored.emomIntervalMin,'1');assert.equal(restored.emomIntervalSec,'30')
})
test('EMOM plus AMRAP validates with no synthetic Chipper',()=>{
 const a=mainPartFromDraft(d),b={...mainPartFromDraft({...d,format:'AMRAP',timeCap:8}),id:'b',title:'Del B'}
 assert.equal(validateCompositeBlocks([a,b],[{blockId:'a'},{blockId:'b'}]),'')
})
test('invalid EMOM and uncapped For Time rejected',()=>{
 assert.throws(()=>mainPartFromDraft({...d,emomEverySeconds:100}),/EMOM/)
 assert.throws(()=>mainPartFromDraft({...d,format:'For Time',timeCap:''}),/tidsramme/)
})
test('Tabata retains work/rest/rounds',()=>{
 const a=mainPartFromDraft({...d,format:'Tabata',workSeconds:20,restSeconds:10,rounds:8,intervalExerciseCount:2})
 assert.equal(a.minutes,470/60)
 const r=singleDraftFromPart(a,[{},{}])
 assert.equal(r.workSeconds,'20');assert.equal(r.restSeconds,'10');assert.equal(r.rounds,'8')
})
