import {test} from 'node:test'
import assert from 'node:assert/strict'
import {daysBefore} from '../src/lib/lifePerformance.js'
import {recoveryPatternAnalysis} from '../src/lib/recoveryPatternAnalysis.js'
import {readRecoveryHistory} from '../src/lib/recoveryHistory.js'
const today='2026-09-30'
const day=n=>daysBefore(today,n)
const log=(id,n,names=['Push Jerk'],extra={})=>({id,workout_date:day(n),result_data:{},workout_exercises:names.map(exercise_name=>({exercise_name,workout_sets:[{reps:5,load_kg:20}]})),...extra})
const activity=(n,kind='strength')=>({date:day(n),kind,durationSeconds:1800})
const window=(end=0,activities=[],status='available',days=null)=>({start:day(end+27),end:day(end),result:{status:'read-only',sources:{hrv:'available',summary:'available',sleep:'available',steps:'available',activities:status},activities,days:days??Array.from({length:28},(_,i)=>({date:day(end+i),hrvMs:63,restingBpm:52,stress:24,sleepSeconds:27000,steps:6800}))}})
const run=(logs=[],windows=[window()],span=28,partial=false)=>recoveryPatternAnalysis({today,span,history:{logs,partial},windows})
test('eight exact contiguous weeks, two sources union, duplicate log and overlap not counted twice',()=>{
 const logs=[log('a',0),log('b',1),log('b',1),log('c',29),log('outside',56)]
 const r=run(logs,[window(0,[activity(0),activity(2),activity(2)]),window(28,[activity(29)])],56)
 assert.equal(r.weeks.length,8);assert.equal(r.start,day(55));assert.equal(r.coverage.trainingDays,4)
 assert.equal(r.coverage.ggLogs,3);assert.equal(r.coverage.garminActivities,4);assert.equal(r.streak.days,3)
 assert.equal(r.weeks.at(-1).trainingDays,3)
})
test('partial/unknown Garmin and truncated GG do not establish absence',()=>{
 let r=run([log('a',1)],[window(0,[activity(3,'other')],'partial')])
 assert.equal(r.rows.find(x=>x.date===day(3)).training,null);assert.equal(r.coverage.unknownDays,27)
 assert.equal(r.nextMorning.notRecordedDays,0)
 r=run([],[window()],28,true)
 assert.equal(r.coverage.unknownDays,28)
 r=recoveryPatternAnalysis({today,history:null,windows:[window()]})
 assert.equal(r.coverage.ggLogs,null);assert.equal(r.coverage.unknownDays,28)
})
test('older partial window does not contaminate newer complete window',()=>{
 const r=run([], [window(),window(28,[activity(30,'other')],'partial')],56)
 assert.equal(r.weeks[0].unknownDays,7);assert.equal(r.weeks.at(-1).unknownDays,0)
 assert.equal(r.nextMorning.notRecordedDays,26)
})
test('today stress and steps excluded; missing and conflicting metrics not imputed',()=>{
 const r=run([],[window(0,[],'available',[{date:day(0),hrvMs:55,stress:31,steps:4000,sleepSeconds:18000},{date:day(1),hrvMs:44,stress:0},{date:day(1),hrvMs:45},{date:day(2),hrvMs:0}])])
 assert.equal(r.rows.at(-1).stress,null);assert.equal(r.rows.at(-1).steps,null);assert.equal(r.rows.at(-1).hrvMs,55)
 assert.equal(r.rows.at(-2).hrvMs,null);assert.equal(r.rows.at(-2).stress,0)
 assert.equal(r.coverage.metrics.hrvMs.n,1)
})
test('previous two calendar days, not training later that morning',()=>{
 const r=run([log('a',4),log('b',3),log('c',0)])
 assert.equal(r.nextMorning.trainedDays,1);assert.equal(r.nextMorning.trained.hrvMs.mean,63)
 assert.equal(r.nextMorning.notRecordedDays,23)
})
test('sleep groups independent and insufficient samples never compare',()=>{
 const days=Array.from({length:12},(_,i)=>({date:day(i),hrvMs:i<4?41:64,sleepSeconds:i<4?18000:i<8?27000:30000}))
 const r=run([],[window(0,[],'available',days)])
 assert.equal(r.sleepComparison.short.mean,41);assert.equal(r.sleepComparison.long.mean,64)
 assert.deepEqual(r.sleepBands.map(b=>b.n),[4,0,4,4])
 assert.equal(run([],[window(0,[],'available',days.slice(0,5))]).sleepComparison,null)
})
test('shared score, planned reps, skipped sets excluded from local exposure; original session date retained',()=>{
 const r=run([log('a',2,['Push Jerk']),log('b',2,['Push Jerk']),log('team',1,['Push Jerk'],{result_data:{team_score:true}}),
 log('skip',0,['Push Jerk'],{workout_exercises:[{exercise_name:'Push Jerk',workout_sets:[{reps:5,flow_status:'skipped'}]}]}),
 log('plan',3,['Push Jerk'],{result_data:{exercise_results:[{exercise_name:'Push Jerk',sets:[{reps:5,load_kg:20,planned_fields:['reps','load_kg']}]}]}})])
 assert.equal(r.coverage.eligible,2);assert.equal(r.coverage.localPartial,true)
 const e=r.exposures.find(x=>x.key==='overhead')
 assert.equal(e.days,1);assert.deepEqual(e.evidence,[{date:day(2),names:['Push Jerk']}])
})
test('unknown kinds, invalid dates and activity cap prevent claiming absence',()=>{
 let r=run([],[window(0,[activity(1,'unmapped'),activity(2,'walking')])])
 assert.equal(r.coverage.unknownDays,28);assert.equal(r.coverage.trainingDays,0)
 r=run([], [window(0,Array.from({length:50},()=>activity(1)))])
 assert.equal(r.coverage.unknownDays,27);assert.equal(r.coverage.trainingDays,1)
})
test('reject stale, overlapping and non-exact windows',()=>{
 const r=run([], [window(1),window(0),window(0)],56)
 assert.equal(r.coverage.garminWindows,1);assert.equal(r.coverage.metrics.hrvMs.n,28)
 assert.equal(r.weeks[0].unknownDays,7)
})
test('56-day query authenticates own account, caps rows, aborts without request for other users',async()=>{
 let calls=[]
 const query={select(){return this},eq(k,v){calls.push([k,v]);return this},gte(k,v){calls.push([k,v]);return this},lte(){return this},order(){return this},limit(n){calls.push(['limit',n]);return this},abortSignal(){return this},then(resolve){resolve({data:Array.from({length:201},(_,i)=>({id:i+1})),error:null})}}
 const client={auth:{getUser:async()=>({data:{user:{id:'owner'}},error:null})},from(){return query}}
 assert.equal(await readRecoveryHistory(client,{memberId:'other',today,days:56}),null);assert.deepEqual(calls,[])
 const r=await readRecoveryHistory(client,{memberId:'owner',today,days:56})
 assert.equal(r.logs.length,200);assert.equal(r.partial,true);assert.deepEqual(calls,[['member_id','owner'],['workout_date',day(55)],['limit',201]])
})

test('14 day comparison splits the newest 28 days and does not include today in daily stress',()=>{
 const r=run([log('a',15),log('b',0)], [window()],28)
 assert.equal(r.comparison.prior.start,day(27));assert.equal(r.comparison.prior.end,day(14));assert.equal(r.comparison.recent.start,day(13));assert.equal(r.comparison.recent.metrics.stress.n,13);assert.equal(r.comparison.prior.trainingDays,1);assert.equal(r.comparison.recent.trainingDays,1)
})
