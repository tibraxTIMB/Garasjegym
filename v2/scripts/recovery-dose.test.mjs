import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recoveryDose} from '../src/lib/recoveryDose.js'
import {readRecoveryHistory} from '../src/lib/recoveryHistory.js'
const today='2026-12-21',log=(id,date,data={},sets=[{reps:6,load_kg:50}])=>({id,workout_date:date,result_data:data,workout_exercises:[{exercise_name:'Back squat',workout_sets:sets}]})
test('actual duration and RPE separate from tonnage and RIR',()=>{
 const a=log('a',today,{session_duration_seconds:1800,session_rpe:6},[{reps:6,load_kg:50,rir:2}])
 const r=recoveryDose([a],{today}).current
 assert.equal(r.seconds,1800);assert.equal(r.effort,180);assert.equal(r.kgReps,300);assert.equal(r.rir,2);assert.equal(r.repSets,1)
})
test('missing RPE/time never converted to zeros or score time',()=>{
 const a={...log('a',today,{manual_entry:true,elapsed_seconds:600}),score_time_seconds:300}
 const r=recoveryDose([a],{today}).current
 assert.equal(r.seconds,null);assert.equal(r.effort,null);assert.equal(r.rpe,null)
})
test('skip or prescribed fields are not exercise results',()=>{
 const r=recoveryDose([log('a',today,{},[{reps:6,load_kg:50,flow_status:'skipped'},{reps:8,load_kg:60,planned_fields:['reps']}])],{today}).current
 assert.equal(r.reps,null);assert.equal(r.kgReps,null)
})
test('missing load and actual zero remain distinct',()=>{
 const r=recoveryDose([log('a',today,{},[{reps:6,load_kg:null},{reps:8,load_kg:0}])],{today}).current
 assert.equal(r.reps,14);assert.equal(r.kgReps,0);assert.equal(r.loadedSets,1)
})
test('comparisons only for complete periods; duplicate and future logs ignored',()=>{
 const a=log('a',today,{session_duration_seconds:1200,session_rpe:5})
 const b=log('b','2026-12-14',{session_duration_seconds:1200,session_rpe:4})
 assert.equal(recoveryDose([a,a,b,log('future','2026-12-22')],{today}).effortDifference,20)
 assert.equal(recoveryDose([a,b,log('c',today)],{today}).effortDifference,null)
 assert.equal(recoveryDose([a,b],{today,partial:true}).effortDifference,null)
})
test('team aggregate excluded from personal dose',()=>{
 const r=recoveryDose([log('a',today,{team_score:true,session_rpe:10,session_duration_seconds:3600})],{today}).current
 assert.equal(r.count,1);assert.equal(r.personalCount,0);assert.equal(r.effort,null);assert.equal(r.reps,null)
})
test('query refuses non-owner regardless of arguments',async()=>{
 const c={auth:{getUser:async()=>({data:{user:{id:'me'}}})},from:()=>{throw Error('query must never happen')}}
 assert.equal(await readRecoveryHistory(c,{memberId:'other',today}),null)
})
test('query filters signed-in owner and marks capped history',async()=>{
 const calls=[];const fake={data:Array(101).fill({id:'x'}),error:null};const q={select(){return q},eq(...a){calls.push(a);return q},gte(...a){calls.push(a);return q},lte(){return q},order(){return q},limit(){return q},then(resolve){resolve(fake)}}
 const c={auth:{getUser:async()=>({data:{user:{id:'me'}}})},from:()=>q}
 const result=await readRecoveryHistory(c,{memberId:'me',today})
 assert.deepEqual(calls,[['member_id','me'],['workout_date','2026-12-08']]);assert.equal(result.logs.length,100);assert.equal(result.partial,true)
})
