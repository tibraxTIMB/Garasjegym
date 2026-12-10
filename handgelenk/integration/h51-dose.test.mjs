import test from 'node:test';import assert from 'node:assert/strict';import {compileWatchPlan,validateActivityMetrics,makeWatchPayload} from './minimalwerk.mjs';
const id='00000000-0000-4000-8000-000000000001',ex='00000000-0000-4000-8000-000000000002';
test('interval prescription preserves seconds, distance and calories without fabricated reps',()=>{
 const make=(levels)=>({id,name:'Synthetic',format:'Intervall',timer_settings:{workout_schema:{interval:{work_seconds:30,rest_seconds:10},rounds:2,items:[{exercise_id:ex,exercise_name:'Roing',levels:{rx:levels}}]}}});
 for(const [key,value,wire] of [['durationSeconds',30,'durationSeconds'],['distanceMeters',100,'distanceMeters'],['calories',10,'calories']]){
 const p=compileWatchPlan(make({[key]:value}));assert.equal(p.parts[0].items[0][wire],value);assert.equal(p.parts[0].items[0].reps,null);
 }
});
test('AMRAP with level-specific timed work is not silently scored as reps',()=>{
 const w={id,name:'Synthetic',format:'AMRAP',timer_settings:{workout_schema:{duration_seconds:120,items:[{exercise_id:ex,exercise_name:'Hold',levels:{rx:{reps:5,durationSeconds:30}}}]}}};
 assert.throws(()=>compileWatchPlan(w),/AMRAP requires fixed rep sequence/);
});

test('Fran round sequence is wire data, not an ambiguous textual rep dose',()=>{
 const w={id,name:'Fran',format:'For Time',timer_settings:{workout_schema:{time_cap_seconds:540,items:[
 {exercise_id:ex,exercise_name:'Thruster',levels:{rx:{reps:'21-15-9'}}},
 {exercise_id:'00000000-0000-4000-8000-000000000003',exercise_name:'Pull-up',levels:{rx:{reps:'21-15-9'}}}
 ]}}};
 const p=compileWatchPlan(w);
 assert.equal(p.parts[0].roundGoal,3);
 assert.deepEqual(p.parts[0].items.map(x=>x.roundReps),[[21,15,9],[21,15,9]]);
 assert.equal(p.parts[0].items[0].reps,null);
 w.timer_settings.workout_schema.items[1].levels.rx.reps='21';
 // A fixed companion repeats unchanged in each explicit ladder round (see bruecke mixed-ladder regression).
 assert.equal(compileWatchPlan(w).parts[0].roundGoal,3);
});

test('optional Garmin metrics preserve null/zero, reject fabricated or malformed values and do not change legacy result format',()=>{
 assert.equal(validateActivityMetrics(null),null);
 assert.deepEqual(validateActivityMetrics({calories:0,averageHeartRate:145,maxHeartRate:175,trainingEffect:3.2,timerMillis:540000,pulseSamples:510,zoneSamples:[0,10,100,200,150,50,0]}),{source:'garmin_activity_info',calories_kcal:0,timer_milliseconds:540000,average_heart_rate:145,max_heart_rate:175,training_effect:3.2,pulse_samples:510,zone_samples:[0,10,100,200,150,50,0]});
 for(const x of [{calories:-1},{averageHeartRate:255},{trainingEffect:6},{zoneSamples:[0]},{timerMillis:'540000'}])assert.throws(()=>validateActivityMetrics(x));
 const plan=compileWatchPlan({id,name:'Styrke',format:'For Time',timer_settings:{workout_schema:{time_cap_seconds:540,items:[{exercise_id:ex,exercise_name:'Thruster',levels:{rx:{reps:10}}}]}}});
 const r={planId:plan.planId,parts:[{id:plan.parts[0].id,elapsed:400,status:'completed',sets:[{key:plan.parts[0].items[0].key,reps:10,kg:20,confirmed:true}],splits:[]}]};
 const opts={saveToken:id,workoutDate:'2026-12-04'};
 const legacy=makeWatchPayload(plan,r,opts);
 assert.equal(legacy.result_data.activity_metrics,undefined);
 const modern=makeWatchPayload(plan,{...r,activityMetrics:{calories:100}},opts);
 assert.equal(modern.result_data.activity_metrics.calories_kcal,100);
 assert.deepEqual(modern.exercises,legacy.exercises);
 assert.equal(modern.score_time_seconds,legacy.score_time_seconds);
});

test.skip('E03 native recording identity is optional, consistent with attempt, and absent on legacy retries',()=>{
 const plan=compileWatchPlan({id,name:'Styrke',format:'For Time',timer_settings:{workout_schema:{time_cap_seconds:540,items:[{exercise_id:ex,exercise_name:'Thruster',levels:{rx:{reps:10}}}]}}});
 const r={attemptId:'1796370000-1',planId:plan.planId,parts:[{id:plan.parts[0].id,elapsed:400,status:'completed',sets:[{key:plan.parts[0].items[0].key,reps:10,kg:20,confirmed:true}],splits:[]}]};
 const opts={saveToken:id,workoutDate:'2026-12-04'};
 const before=makeWatchPayload(plan,r,opts);assert.equal(before.result_data.native_recording,undefined);
 const after=makeWatchPayload(plan,{...r,nativeRecording:{startEpoch:1796370000,saved:true}},opts);
 assert.deepEqual(after.result_data.native_recording,{start_epoch:1796370000,saved:true});
 assert.throws(()=>makeWatchPayload(plan,{...r,nativeRecording:{startEpoch:1796370001,saved:true}},opts),/identity/);
 assert.throws(()=>makeWatchPayload(plan,{...r,nativeRecording:{startEpoch:1796370000,saved:false}},opts),/identity/);
 assert.deepEqual(after.exercises,before.exercises);
});


test('legacy watch timed row uses one exact interval and defers measured meters without false reps',()=>{
 const make=()=>({id,name:'Synthetic three-part test',format:'Samansett økt',duration_minutes:12,timer_settings:{workout_schema:{items:[
 {exercise_id:ex,exercise_name:'Air squat',block_id:'a',levels:{rx:{reps:'4'}}},
 {exercise_id:ex,exercise_name:'Burpee',block_id:'b',levels:{rx:{reps:'2'}}},
 {exercise_id:ex,exercise_name:'Row',equipment:'Romaskin',block_id:'c',levels:{rx:{durationSeconds:'240',distanceMeters:'',calories:'',reps:''}}}
 ],composite_blocks:[{id:'a',format:'AMRAP',minutes:4,scoreMode:'auto'},{id:'b',format:'AMRAP',minutes:4,scoreMode:'auto'},{id:'c',format:'AMRAP',minutes:4,scoreMode:'distance'}]}}});
 const w=make(),before=JSON.stringify(w),p={...compileWatchPlan(w),planId:'legacy-distance'};
 assert.equal(JSON.stringify(w),before);
 assert.deepEqual(p.parts.map(x=>x.mode),[0,0,3]);
 const c=p.parts[2];assert.equal(c.format,'AMRAP');assert.equal(c.seconds,240);assert.equal(c.work,240);assert.equal(c.rest,0);assert.equal(c.slots,1);assert.equal(c.warm,false);assert.equal(c.deferredScore,'distance');assert.equal(c.items[0].reps,null);assert.equal(c.items[0].distanceMeters,null);
 const r={planId:p.planId,parts:[{id:'a',elapsed:240,status:'completed',sets:[],rounds:5,extra:1},{id:'b',elapsed:240,status:'completed',sets:[],rounds:6,extra:0},{id:'c',elapsed:240,status:'completed',sets:[],rounds:0,extra:0}]};
 const opts={saveToken:id,workoutDate:'2026-12-10'};
 const out=makeWatchPayload(p,r,opts),row=out.result_data.block_summary[2];
 assert.equal(row.completed,true);assert.equal(row.distance,null);assert.equal(row.score_pending,true);assert.equal(row.scoreMode,'distance');assert.equal(row.roundsCompleted,null);assert.equal(row.extra_reps,null);
 assert.equal(out.result_data.completed,false);assert.equal(out.result_data.elapsed_seconds,720);assert.equal(out.score_rounds,6);assert.deepEqual(out.exercises.at(-1).sets,[]);
 r.parts[2].elapsed=120;r.parts[2].status='incomplete';assert.equal(makeWatchPayload(p,r,opts).result_data.block_summary[2].completed,false);
 r.parts[2].sets=[{key:'2-0',reps:1,kg:null,confirmed:true}];assert.throws(()=>makeWatchPayload(p,r,opts),/meter entry/);
 for(const change of [s=>s.composite_blocks[2].scoreMode='auto',s=>s.items[2].levels.rx.durationSeconds='120',s=>s.items[2].levels.rx.distanceMeters='500',s=>s.items[2].equipment='Kroppsvekt']){
  const bad=make();change(bad.timer_settings.workout_schema);assert.throws(()=>compileWatchPlan(bad),/fixed rep sequence/);
 }
});
