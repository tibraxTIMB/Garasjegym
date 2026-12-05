import test from 'node:test'
import assert from 'node:assert/strict'
import {Decoder,Stream} from '@garmin/fitsdk'
import {fitExerciseOptions,fitMapping,fitPreview,encodeStrengthFit} from '../src/lib/exportwerkFit.js'
const records={logs:[{id:'w',title:'Test',workout_date:'2026-11-26',fit_evidence:{participation:'individual'}}],exercises:[{id:'e',workout_log_id:'w',exercise_name:'Bench press',sort_order:1},{id:'f',workout_log_id:'w',exercise_name:'Air squat',sort_order:2}],sets:[{id:'s',workout_exercise_id:'e',set_number:1,reps:5,load_kg:22.5},{id:'t',workout_exercise_id:'f',set_number:1,reps:10,load_kg:null}]}
const config={startIso:'2026-11-25T12:00:00+01:00',elapsed:1800,timer:1600,individualConfirmed:true,confirmed:true,timings:{s:{offset:'20',duration:'15'}}}
test('exact mappings use pinned official profile',()=>{assert.ok(fitExerciseOptions().length>20);assert.equal(fitMapping('Bench press').subtype,'barbellBenchPress');assert.equal(fitMapping('Power clean').subtype,'barbellPowerClean');assert.equal(fitMapping('Air squat').subtype,'airSquat');assert.equal(fitMapping('Unknown variant'),null);assert.equal(fitMapping('X',['invalid','bad']),null)})
test('native FIT round trip with actual reps, exact kg and absent unknown weight',()=>{const p=fitPreview(records,'w');assert.equal(p.rows.length,2);assert.ok(p.rows.every(r=>!r.problem));const bytes=encodeStrengthFit(p,config);const decoder=new Decoder(Stream.fromByteArray(Array.from(bytes)));assert.ok(decoder.checkIntegrity());const {messages,errors}=decoder.read({convertTypesToStrings:false});assert.deepEqual(errors,[]);assert.equal(messages.setMesgs[0].weight,22.5);assert.equal(messages.setMesgs[0].repetitions,5);assert.equal(messages.setMesgs[0].duration,15);assert.equal(messages.setMesgs[1].repetitions,10);assert.equal(messages.setMesgs[1].weight,undefined);assert.equal(messages.setMesgs[1].duration,undefined);assert.equal(messages.sessionMesgs[0].totalElapsedTime,1800);assert.equal(messages.sessionMesgs[0].totalTimerTime,1600)})
test('blocks team, unknown mapping, invalid weight and incomplete approvals',()=>{assert.throws(()=>fitPreview({...records,logs:[{...records.logs[0],fit_evidence:{team:true}}]},'w'),/Lagresultat/);const p=fitPreview({...records,sets:[{...records.sets[0],load_kg:1.3},records.sets[1]]},'w');assert.ok(p.rows[0].problem);assert.throws(()=>encodeStrengthFit(p,config),/avvik/);assert.throws(()=>encodeStrengthFit(fitPreview(records,'w'),{...config,confirmed:false}),/Stadfest/);assert.throws(()=>encodeStrengthFit(fitPreview(records,'w'),{...config,timings:{s:{offset:'20',duration:''}}}),/Settid/)})

test('Gazelle evidence gate rejects blocked session, nonindividual participation and unusable sets',()=>{for(const ev of [{individualBlocked:true},{participation:'team'}]){const blocked={...records,logs:[{...records.logs[0],fit_evidence:ev}]};assert.throws(()=>fitPreview(blocked,'w'),/Lagresultat/);assert.throws(()=>encodeStrengthFit({...fitPreview(records,'w'),log:blocked.logs[0]},config),/individuell/)}const p=fitPreview({...records,sets:[{...records.sets[0],fit_usable:false},records.sets[1]]},'w');assert.match(p.rows[0].problem,/individuell/);assert.throws(()=>encodeStrengthFit(p,config),/avvik/)})

import {strengthExpansion} from '../src/lib/strengthExpansion.js'
test('new strength variants use valid exact Garmin SDK mappings or explicit unmapped state',()=>{
 const options=fitExerciseOptions();const mapped=strengthExpansion.filter(e=>fitMapping(e.name));
 for(const e of mapped){const m=fitMapping(e.name);assert.ok(options.some(o=>o.category===m.category&&o.exercises.includes(m.subtype)),e.name)}
 assert.equal(fitMapping('Weighted Box Step-up')?.subtype,'dumbbellStepUp');
 assert.equal(fitMapping('Kettlebell markløft')?.subtype,'kettlebellDeadlift');
 console.log('Strength expansion Garmin mappings:',mapped.length,'/',strengthExpansion.length,'; remaining require manual confirmation')
})
