import test from 'node:test';import assert from 'node:assert/strict';import {compileWatchPlan,makeWatchPayload} from './minimalwerk.mjs';
const id='00000000-0000-4000-8000-000000000001',ex='00000000-0000-4000-8000-000000000002';
const plan={...compileWatchPlan({id,name:'Synthetic',format:'EMOM',timer_settings:{workout_schema:{duration_seconds:180,interval:{work_every_seconds:60},items:[{exercise_id:ex,exercise_name:'Bench',reps:5,load_kg:50}]}}}),planId:'p'};
const set={key:'0-0',confirmed:true,reps:5,kg:50};
const r=sets=>({planId:'p',parts:[{id:'main',elapsed:180,status:'time_cap',sets}]});
const opt={saveToken:id,workoutDate:'2026-12-02'};
test('timed EMOM does not finish assignment without confirmed work',()=>{assert.equal(makeWatchPayload(plan,r([set]),opt).result_data.completed,false);assert.equal(makeWatchPayload(plan,r([set,set,set]),opt).result_data.completed,true)});
test('explicit incomplete result remains incomplete with confirmed measured sets',()=>{const x=r([set,set,set]);x.parts[0].status='incomplete';const out=makeWatchPayload(plan,x,opt);assert.equal(out.result_data.completed,false);assert.equal(out.exercises[0].sets.length,3)});
