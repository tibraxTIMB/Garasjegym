import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Decoder,Stream,Profile} from '@garmin/fitsdk'
import {fitExerciseOptions,fitMapping,fitPreview,encodeStrengthFit} from '../src/lib/exportwerkFit.js'
const records={logs:[{id:'w',title:'Test',workout_date:'2026-11-26',fit_evidence:{participation:'individual'}}],exercises:[{id:'e',workout_log_id:'w',exercise_name:'Bench press',sort_order:1},{id:'f',workout_log_id:'w',exercise_name:'Air squat',sort_order:2}],sets:[{id:'s',workout_exercise_id:'e',set_number:1,reps:5,load_kg:22.5},{id:'t',workout_exercise_id:'f',set_number:1,reps:10,load_kg:null}]}
const config={startIso:'2026-11-25T12:00:00+01:00',elapsed:1800,timer:1600,individualConfirmed:true,confirmed:true,timings:{s:{offset:'20',duration:'15'}}}
test('exact mappings use pinned official profile',()=>{assert.ok(fitExerciseOptions().length>20);assert.equal(fitMapping('Bench press').subtype,'barbellBenchPress');assert.equal(fitMapping('Power clean').subtype,'barbellPowerClean');assert.equal(fitMapping('Air squat').subtype,'airSquat');assert.equal(fitMapping('Unknown variant'),null);assert.equal(fitMapping('X',['invalid','bad']),null)})
test('native FIT round trip with actual reps, exact kg and absent unknown weight',()=>{const p=fitPreview(records,'w');assert.equal(p.rows.length,2);assert.ok(p.rows.every(r=>!r.problem));const bytes=encodeStrengthFit(p,config);const decoder=new Decoder(Stream.fromByteArray(Array.from(bytes)));assert.ok(decoder.checkIntegrity());const {messages,errors}=decoder.read({convertTypesToStrings:false});assert.deepEqual(errors,[]);assert.equal(messages.setMesgs[0].weight,22.5);assert.equal(messages.setMesgs[0].repetitions,5);assert.equal(messages.setMesgs[0].duration,15);assert.equal(messages.setMesgs[1].repetitions,10);assert.equal(messages.setMesgs[1].weight,undefined);assert.equal(messages.setMesgs[1].duration,undefined);assert.equal(messages.sessionMesgs[0].totalElapsedTime,1800);assert.equal(messages.sessionMesgs[0].totalTimerTime,1600)})
test('blocks team, unknown mapping, invalid weight and incomplete approvals',()=>{assert.throws(()=>fitPreview({...records,logs:[{...records.logs[0],fit_evidence:{team:true}}]},'w'),/Lagresultat/);const p=fitPreview({...records,sets:[{...records.sets[0],load_kg:1.3},records.sets[1]]},'w');assert.ok(p.rows[0].problem);assert.throws(()=>encodeStrengthFit(p,config),/avvik/);assert.throws(()=>encodeStrengthFit(fitPreview(records,'w'),{...config,confirmed:false}),/Stadfest/);assert.throws(()=>encodeStrengthFit(fitPreview(records,'w'),{...config,timings:{s:{offset:'20',duration:''}}}),/Settid/)})

test('Gazelle evidence gate rejects blocked session, nonindividual participation and unusable sets',()=>{for(const ev of [{individualBlocked:true},{participation:'team'}]){const blocked={...records,logs:[{...records.logs[0],fit_evidence:ev}]};assert.throws(()=>fitPreview(blocked,'w'),/Lagresultat/);assert.throws(()=>encodeStrengthFit({...fitPreview(records,'w'),log:blocked.logs[0]},config),/individuell/)}const p=fitPreview({...records,sets:[{...records.sets[0],fit_usable:false},records.sets[1]]},'w');assert.match(p.rows[0].problem,/individuell/);assert.throws(()=>encodeStrengthFit(p,config),/avvik/)})

test('E01 audits the complete dated GG exercise snapshot against the pinned FIT profile',()=>{
 const audit=JSON.parse(readFileSync(new URL('../../handgelenk/integration/eisenbruecke/e01-catalogue.json',import.meta.url),'utf8'));
 assert.equal(audit.profileVersion,'21.217.0');
 assert.deepEqual([Profile.version.major,Profile.version.minor,Profile.version.patch],[21,217,0]);
 assert.equal(audit.rows.length,239);
 assert.equal(new Set(audit.rows.map(r=>r.exerciseId)).size,audit.rows.length);
 assert.deepEqual(audit.rows.reduce((a,r)=>(a[r.status]=(a[r.status]||0)+1,a),{}),audit.counts);
 for(const r of audit.rows){
  assert.match(r.exerciseId,/^[0-9a-f-]{36}$/);assert.ok(r.name&&r.reason);
  assert.ok(['exact','review','unmapped'].includes(r.status));
  assert.equal(Boolean(r.mapping),r.status==='exact');
  assert.equal(r.candidates.length>0,r.status==='review');
  for(const m of [r.mapping,...r.candidates].filter(Boolean)){
   assert.deepEqual(fitMapping(r.name,[m.category,m.subtype]),m,r.name);
  }
 }
 const find=n=>audit.rows.find(r=>r.name===n);
 assert.equal(find('Back squat').mapping.subtype,'barbellBackSquat');
 assert.equal(find('Row').mapping.category,'indoorRow');
 assert.equal(find('Ring row').mapping.subtype,'ringRow');
 assert.equal(find('Pendlay Row').mapping,null);
 assert.equal(find('Thruster').mapping,null);
 assert.equal(find('Dumbbell Thruster').mapping.subtype,'dumbbellThrusters');
 assert.equal(find('Dead Hang').status,'unmapped');
});

import {GG_GARMIN_CATALOGUE} from '../src/lib/eisenbrueckeCatalogue.js'
import {resolveGarminExercise,approvalRecord,loadGarminApprovals,saveGarminApproval,isStrengthMapping,applyConfirmedVariant} from '../src/lib/eisenbruecke.js'
const catalogueRecord=name=>GG_GARMIN_CATALOGUE.find(r=>r.name===name)
const actual=name=>{const r=catalogueRecord(name);return {exercise_id:r.exerciseId,exercise_name:r.name}}
const owner='10000000-0000-4000-8000-000000000001'
test('E02 application catalogue exactly mirrors E01 audited definitions',()=>{
 const audit=JSON.parse(readFileSync(new URL('../../handgelenk/integration/eisenbruecke/e01-catalogue.json',import.meta.url),'utf8'));
 assert.deepEqual(GG_GARMIN_CATALOGUE,audit.rows.map(({exerciseId,name,category,equipment,status,mapping,candidates})=>({exerciseId,name,category,equipment,status,mapping:mapping?[mapping.category,mapping.subtype]:null,candidates:candidates.map(m=>[m.category,m.subtype])})));
});
test('E02 uses stable actual exercise ID and refuses conflicting identity or unconfirmed approximations',()=>{
 assert.equal(resolveGarminExercise(actual('Back squat')).mapping.subtype,'barbellBackSquat')
 assert.equal(resolveGarminExercise({...actual('Back squat'),exercise_name:'Ring row'}).mapping,null)
 assert.equal(resolveGarminExercise({exercise_id:owner,exercise_name:'Back squat'}).mapping,null)
 assert.equal(resolveGarminExercise(actual('Pendlay Row')).mapping,null)
 assert.equal(resolveGarminExercise(actual('Thruster')).mapping,null)
 assert.equal(resolveGarminExercise(actual('Dead Hang')).mapping,null)
 const a=resolveGarminExercise(actual('Row'));assert.equal(a.mapping.category,'indoorRow');assert.equal(isStrengthMapping(a.row,a.mapping),false)
});
test('E02 approved default and actual equipment variants remain distinct',()=>{
 const row=actual('Pendlay Row'),thr=actual('Thruster'),bar=['squat','thrusters'],db=['squat','dumbbellThrusters']
 assert.throws(()=>approvalRecord(owner,row,['row','barbellRow'],{asDefault:true}),/Stadfest/)
 const p=approvalRecord(owner,row,['row','barbellRow'],{asDefault:true,confirmed:true})
 assert.equal(resolveGarminExercise(row,[p]).status,'approved-default')
 assert.equal(resolveGarminExercise(row,[{...p,profile_version:'old'}]).mapping,null)
 assert.equal(resolveGarminExercise(row,[{...p,equipment:'Manualar'}]).mapping,null)
 assert.throws(()=>approvalRecord(owner,thr,bar,{asDefault:true,confirmed:true}),/Stadfest/)
 const t=approvalRecord(owner,thr,bar,{confirmed:true}),d=approvalRecord(owner,thr,db,{confirmed:true})
 assert.equal(resolveGarminExercise(thr,[t,d]).mapping,null)
 assert.equal(resolveGarminExercise(thr,[t,d],db).mapping.subtype,'dumbbellThrusters')
 assert.equal(resolveGarminExercise(thr,[t,d],bar).status,'approved-variant')
 const log={id:'w',fit_evidence:{participation:'individual'}},ex={...thr,id:'e',workout_log_id:'w',sort_order:1}
 const records={logs:[log],exercises:[ex],sets:[{id:'s1',workout_exercise_id:'e',set_number:1,reps:6,load_kg:20},{id:'s2',workout_exercise_id:'e',set_number:2,reps:5,load_kg:10}]}
 const preview=fitPreview(records,'w',{s1:bar,s2:db},[t,d])
 assert.deepEqual(preview.rows.map(r=>r.mapping.subtype),['thrusters','dumbbellThrusters'])
 assert.deepEqual(preview.rows.map(r=>r.kg),[20,10])
 assert.equal(fitPreview(records,'w',{},[t,d]).rows.every(r=>r.problem),true)
 assert.equal(ex.exercise_name,'Thruster')
});
test('E02 persistence requires account identity, confirmed choice and verified database response',async()=>{
 const row=actual('Pendlay Row'),pair=['row','barbellRow'];let saved,where
 const client={from(table){assert.equal(table,'garmin_exercise_approvals');const q={select(){return q},eq(k,v){where=[k,v];return q},order(){return q},range:async()=>({data:[saved]}),upsert(r,opts){assert.equal(opts.onConflict,'owner_id,exercise_id,variant_key');saved=r;return q},single:async()=>({data:saved})};return q}}
 const result=await saveGarminApproval(client,owner,row,pair,{asDefault:true,confirmed:true})
 assert.equal(result.owner_id,owner)
 assert.deepEqual(await loadGarminApprovals(client,owner),[result])
 assert.deepEqual(where,['owner_id',owner])
 await assert.rejects(loadGarminApprovals(client,'10000000-0000-4000-8000-000000000002'),/Uventa/)
});

test('E02 batch confirmation is restricted to the selected exercise occurrence',()=>{
 const ex=actual('Thruster'),a={...ex,id:'a',workout_log_id:'w',sort_order:1},b={...ex,id:'b',workout_log_id:'w',sort_order:2};
 const records={logs:[{id:'w',fit_evidence:{participation:'individual'}}],exercises:[a,b],sets:[{id:'s1',workout_exercise_id:'a',set_number:1,reps:6},{id:'s2',workout_exercise_id:'a',set_number:2,reps:5},{id:'s3',workout_exercise_id:'b',set_number:1,reps:4}]};
 const rows=fitPreview(records,'w').rows,pair=['squat','thrusters'];
 assert.throws(()=>applyConfirmedVariant({},rows,rows[0],pair,{allSets:true}),/Stadfest/);
 assert.deepEqual(applyConfirmedVariant({},rows,rows[0],pair,{allSets:true,confirmed:true}),{s1:pair,s2:pair});
 assert.deepEqual(applyConfirmedVariant({},rows,rows[0],pair,{confirmed:true}),{s1:pair});
});

import {compileWatchPlan,makeWatchPayload} from '../../handgelenk/integration/minimalwerk.mjs'
import {makeWorkoutExport} from '../src/lib/exportwerk.js'
import {makeGarminEnrichmentJob} from '../src/lib/eisenbrueckeJob.js'
import {measuredAssignments,buildEnrichment} from '../../handgelenk/integration/eisenbruecke/e03-e06-sync.mjs'
test('E07 complete three-set bench flow from watch wire payload through GG evidence and exact FIT mapping',()=>{
 const ex=actual('Bench press'),epoch=1796370000,id='00000000-0000-4000-8000-000000000099';
 const plan=compileWatchPlan({id,name:'Bench pilot',format:'Strength',timer_settings:{workout_schema:{items:[{...ex,reps:6,sets:3,load_kg:50}]}}});
 const result={attemptId:epoch+'-1',nativeRecording:{startEpoch:epoch,saved:true},activityMetrics:{timerMillis:360000},planId:plan.planId,parts:[{id:plan.parts[0].id,elapsed:360,status:'completed',splits:[30,140,250],sets:[0,1,2].map(i=>({key:plan.parts[0].items[0].key,reps:6,kg:50,confirmed:true,timing:{offsetSeconds:10+110*i,durationSeconds:20}}))}]};
 const payload=makeWatchPayload(plan,result,{saveToken:id,workoutDate:'2026-12-04'});
 assert.equal(payload.exercises[0].sets[0].garmin_timing,undefined);
 assert.deepEqual(payload.result_data.exercise_results[0].sets.map(s=>s.garmin_timing.offset_seconds),[10,120,230]);
 const logs=[{id:'log',title:payload.title,workout_date:payload.workout_date,result_data:payload.result_data}];
 const exercises=[{id:'ex',workout_log_id:'log',exercise_id:ex.exercise_id,exercise_name:ex.exercise_name,sort_order:1}];
 const sets=payload.exercises[0].sets.map((s,i)=>({...s,id:'s'+i,workout_exercise_id:'ex',set_number:i+1}));
 const job=makeGarminEnrichmentJob(fitPreview(makeWorkoutExport(logs,exercises,sets).records,'log'),{owner,confirmed:true});
 assert.equal(job.sets.length,3);assert.ok(job.sets.every(s=>s.fitSubtype==='barbellBenchPress'));
 const native={activityId:1234,exerciseSets:[]},assignment=measuredAssignments(job,native);
 const next=buildEnrichment(job,'1234',native,{BENCH_PRESS:['BARBELL_BENCH_PRESS']},assignment);
 assert.deepEqual(next.exerciseSets.map(s=>[s.repetitionCount,s.weight,s.duration]),[[6,50000,20],[6,50000,20],[6,50000,20]]);
 const edited=sets.map((s,i)=>i===0?{...s,load_kg:55}:s);
 const changed=makeGarminEnrichmentJob(fitPreview(makeWorkoutExport(logs,exercises,edited).records,'log'),{owner,confirmed:true});
 assert.equal(changed.sets[0].timing,undefined);assert.equal(measuredAssignments(changed,native),null);
 const untimed=makeWatchPayload(plan,{...result,nativeRecording:undefined},{saveToken:id,workoutDate:'2026-12-04'});
 assert.equal(untimed.result_data.exercise_results[0].sets[0].garmin_timing,undefined);
 assert.throws(()=>makeWatchPayload(plan,{...result,parts:[{...result.parts[0],sets:result.parts[0].sets.map((s,i)=>i===1?{...s,timing:{offsetSeconds:15,durationSeconds:20}}:s)}]},{saveToken:id,workoutDate:'2026-12-04'}),/timing/);
});
