import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {compileWatchPlan,makeWatchPayload} from './minimalwerk.mjs';
const id='00000000-0000-4000-8000-000000000001',ex='00000000-0000-4000-8000-000000000002';
const partner={minutes:25,participation:'partner',participant_count:2,transitionMode:'manual',transitionSeconds:0};
const blocks=[{...partner,id:'a',title:'Buy-in',format:'For Time',rounds:1,shared_cap_seconds:1500,collaboration:'you_go_i_go',instruction:'40 x 22 m; byt kvar lengd'},{...partner,id:'b',title:'AMRAP',format:'AMRAP',collaboration:'free_split'}];
const items=[{exercise_id:ex,exercise_name:'Shuttle Run',block_id:'a',levels:{rx:{distanceMeters:'880',loadMode:'none'}}},...[10,20,30,40,50].map((reps,i)=>({exercise_id:ex,exercise_name:['Burpee','Thruster','Box Jump Over','Push Press','Sit-up'][i],block_id:'b',sort_order:i+1,reps}))];
const wod={id,name:'Synthetic shared buy-in',format:'Samansett økt',duration_minutes:25,timer_settings:{workout_schema:{items,composite_blocks:blocks}}};
const opt={saveToken:id,workoutDate:'2026-12-17'};
const make=()=>({...compileWatchPlan(wod,{sharedBuyInV1:true}),planId:'shared'});
test('explicit capability and exact two-person one-confirm distance plan',()=>{
 assert.throws(()=>compileWatchPlan(wod),/Shared Buy-in|individual/);
 const p=make();assert.equal(p.sharedCapSeconds,1500);assert.equal(p.parts[0].roundGoal,1);assert.equal(p.parts[0].items[0].distanceMeters,880);assert.equal(p.parts[1].items.reduce((n,x)=>n+x.reps,0),150);
 for(const mutate of [w=>w.timer_settings.workout_schema.composite_blocks[0].rounds=40,w=>w.timer_settings.workout_schema.composite_blocks[0].transitionMode='timed',w=>w.timer_settings.workout_schema.composite_blocks[1].participant_count=3]){
  const w=structuredClone(wod);mutate(w);assert.throws(()=>compileWatchPlan(w,{sharedBuyInV1:true}));
 }
});
test('team result with exact shared cap; no inferred individual sets or unconfirmed buy-in',()=>{
 const p=make(),result={planId:'shared',parts:[{id:'a',elapsed:240,status:'completed',rounds:1,splits:[240],sets:[]},{id:'b',elapsed:1260,status:'completed',rounds:3,extra:25,splits:[300,600,1000],sets:[]}]};
 const out=makeWatchPayload(p,result,opt);assert.equal(out.score_rounds,3);assert.equal(out.score_reps,25);assert.equal(out.result_data.elapsed_seconds,1500);assert.equal(out.result_data.participation_verified,'partner');assert.equal(out.result_data.score_scope,'team');assert.ok(out.exercises.every(x=>x.sets.length===0));
 assert.deepEqual(out.result_data.buy_in,{block_id:'a',planned_team_meters:880,team_meters:880,personal_meters:null});
 const wrong=structuredClone(result);wrong.parts[1].elapsed=1261;assert.throws(()=>makeWatchPayload(p,wrong,opt));
 const unconfirmed=structuredClone(result);unconfirmed.parts[0].rounds=0;assert.throws(()=>makeWatchPayload(p,unconfirmed,opt));
 const stopped=structuredClone(result);stopped.parts[0].status='incomplete';assert.throws(()=>makeWatchPayload(p,stopped,opt));
 const timeout={planId:'shared',parts:[{id:'a',elapsed:1500,status:'time_cap',rounds:0,splits:[],sets:[]}]};
 assert.equal(makeWatchPayload(p,timeout,opt).result_data.completed,false);
 assert.equal(makeWatchPayload(p,timeout,opt).score_rounds,null);
 assert.deepEqual(makeWatchPayload(p,timeout,opt).result_data.buy_in,{block_id:'a',planned_team_meters:880,team_meters:null,personal_meters:null});
});
test('native handoff uses existing running activity and remaining time without countdown',()=>{
 const src=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
 const body=src.slice(src.indexOf('// Local partner plan:'),src.indexOf('captureActivityTotals();fit.pause();pendingPartStatus=status;'));
 assert.match(body,/engine.exactCap=program.plan\["sharedCapSeconds"\]-firstSeconds/);
 assert.match(body,/engine.accumulated=firstMs%1000;engine.anchor=handoffAt;engine.lastLap=firstLapAt;engine.state=1/);
 assert.match(body,/firstLapAt=engine.lastLap/);
 assert.doesNotMatch(body,/engine.start\(|fit.pause\(/);
 assert.match(body,/partialFinish=true/);
});
