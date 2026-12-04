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
 assert.equal(compileWatchPlan(w).parts[0].roundGoal,undefined);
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

test('E03 native recording identity is optional, consistent with attempt, and absent on legacy retries',()=>{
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
