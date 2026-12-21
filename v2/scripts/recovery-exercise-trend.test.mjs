import test from 'node:test'
import assert from 'node:assert/strict'
import {recoveryExerciseTrend} from '../src/lib/recoveryExerciseTrend.js'
import {recoveryIntelligence} from '../src/lib/recoveryIntelligence.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
import {readRecoveryHistory} from '../src/lib/recoveryHistory.js'
const today='2026-12-21'
const log=(id,offset,reps=6,kg=40,name='Bench press',result_data={})=>({id,workout_date:daysBefore(today,offset),result_data,workout_exercises:[{exercise_name:name,workout_sets:[{reps,load_kg:kg}]}]})
const base=[log('b1',8),log('b2',15,6,40,'Benkpress'),log('b3',22)]
test('same exercise aliases compare separately from other lifts',()=>{
 const r=recoveryExerciseTrend([...base,log('r',0,12),log('s',0,200,80,'Back squat')],{today})
 assert.equal(r.higher.length,1);assert.equal(r.higher[0].kg.value,480);assert.equal(r.higher[0].kg.reference,240);assert.equal(r.higher[0].baselineDays,3)
})
test('distinct calendar days, no duplicate workouts or old/future data',()=>{
 const r=recoveryExerciseTrend([...base,log('r',0,12),log('r',0,12),log('f',-1,300),log('old',28,1000)],{today})
 assert.equal(r.higher[0].kg.value,480)
 assert.equal(recoveryExerciseTrend([base[0],base[0],log('b4',8),log('r',0,20)],{today}).status,'insufficient')
})
test('latest exercise day, not largest or sum of week; same-day logs sum',()=>{
 const r=recoveryExerciseTrend([...base,log('a',5,100),log('b',0,6),log('c',0,3)],{today})
 assert.equal(r.higher[0].kg.value,360);assert.equal(r.higher[0].date,today)
})
test('reps do not override fully documented external-weight volume',()=>{
 const r=recoveryExerciseTrend([...base,log('r',0,12,15)],{today})
 assert.equal(r.trends[0].reps.aboveUsual,true);assert.equal(r.higher.length,0)
})
test('missing weights permit only a descriptive reps metric',()=>{
 const r=recoveryExerciseTrend([...base,log('r',0,12,null)],{today})
 assert.equal(r.higher[0].kg,null);assert.equal(r.higher[0].reps.value,12)
})
test('mixed or incomplete history suppresses comparison',()=>{
 const r=log('r',0,12)
 r.workout_exercises[0].workout_sets.push({reps:6,load_kg:40,planned_fields:['reps']})
 assert.equal(recoveryExerciseTrend([...base,r],{today}).status,'insufficient')
 assert.equal(recoveryExerciseTrend([...base,log('r',0,12)],{today,partial:true}).status,'partial')
})
test('team and explicitly skipped sets are never individual volume',()=>{
 const r=log('r',0,6)
 r.workout_exercises[0].workout_sets.push({reps:400,load_kg:40,flow_status:'skipped'})
 assert.equal(recoveryExerciseTrend([...base,r,log('team',0,900,40,'Bench press',{team_score:true})],{today}).higher.length,0)
})
test('higher than typical is not higher than previous max',()=>{
 const r=recoveryExerciseTrend([base[0],base[1],log('b3',22,18),log('r',0,12)],{today})
 assert.equal(r.higher.length,0)
})
test('subjective symptoms retain priority over recorded volume changes',()=>{
 const history={logs:[...base,log('r',0,12)]}
 const checkin={date:today,energy:'high',sleep:'good',pain:false,sick:false}
 const r=recoveryIntelligence({today,checkin,history})
 assert.equal(r.label,'Sjå på øvingsvolumet');assert.equal(r.exerciseTrend.higher.length,1)
 assert.equal(recoveryIntelligence({today,checkin:{...checkin,sick:true},history}).level,'rest')
})
test('28-day query stays owner-filtered and capped',async()=>{
 const calls=[];const q={select(){return q},eq(...a){calls.push(a);return q},gte(...a){calls.push(a);return q},lte(...a){calls.push(a);return q},order(){return q},limit(...a){calls.push(a);return q},then(resolve){resolve({data:[],error:null})}}
 const c={auth:{getUser:async()=>({data:{user:{id:'me'}}})},from:()=>q}
 assert.deepEqual(await readRecoveryHistory(c,{memberId:'me',today,days:28}),{logs:[],partial:false})
 assert.deepEqual(calls,[['member_id','me'],['workout_date','2026-11-24'],['workout_date',today],[101]])
})
