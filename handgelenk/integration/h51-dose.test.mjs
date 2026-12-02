import test from 'node:test';import assert from 'node:assert/strict';import {compileWatchPlan} from './minimalwerk.mjs';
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
