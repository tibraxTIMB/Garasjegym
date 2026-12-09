import test from 'node:test'
import assert from 'node:assert/strict'
import {loadMemberDashboardHistory} from '../src/lib/memberDashboardHistory.js'

const memberId='member-a',now=new Date('2026-12-06T23:30:00Z') // Monday 00:30 in Oslo
const valid={id:'workout-a',member_id:memberId,workout_date:'2026-12-07',completed:true,completion_status:'completed'}
const create=response=>{
 const calls=[]
 const chain={}
 for(const name of ['select','eq','gte','lte','order','limit','abortSignal'])chain[name]=(...args)=>{calls.push([name,...args]);return chain}
 chain.then=(yes,no)=>Promise.resolve(response).then(yes,no)
 return {calls,client:{from(name){calls.push(['from',name]);return chain}}}
}
const read=(response,opts)=>loadMemberDashboardHistory({...create(response),memberId,now,...opts})

test('chart reads only own bounded date rows, JSON completion leaves and an exact row count',async()=>{
 const {client,calls}=create({data:[valid],count:1})
 const signal=new AbortController().signal
 const got=await loadMemberDashboardHistory({client,memberId,now,signal})
 assert.deepEqual(calls,[
  ['from','workout_logs'],
  ['select','id,member_id,workout_date,completed:result_data->completed,completion_status:result_data->>completion_status',{count:'exact'}],
  ['eq','member_id','member-a'],['gte','workout_date','2026-11-09'],['lte','workout_date','2026-12-07'],
  ['order','workout_date',{ascending:true}],['order','id',{ascending:true}],['limit',128],['abortSignal',signal]
 ])
 assert.deepEqual(got,{memberId,workouts:[{id:valid.id,member_id:memberId,workout_date:valid.workout_date,result_data:{completed:true,completion_status:'completed'}}],historyCompleteSince:'2026-11-09',historyAsOf:+now,unclassifiedWorkoutCount:0})
})
test('an exact empty read is real coverage but partial, missing counts or a server error are not',async()=>{
 assert.equal((await read({data:[],count:0})).workouts.length,0)
 for(const response of [{data:[valid],count:2},{data:[valid],count:null},{data:[valid],count:'1'},{data:null,count:0},{data:[valid],count:1,error:{message:'bad query'}}])
  assert.equal(await read(response),null)
 const cap=Array.from({length:128},(_,i)=>({...valid,id:'fixture-'+i}))
 assert.equal((await read({data:cap,count:128})).workouts.length,128)
 assert.equal(await read({data:cap,count:129}),null)
})
test('reject wrong account, date outside bounds, invalid date or duplicate ID despite exact count',async()=>{
 for(const bad of [{...valid,member_id:'another'}, {...valid,member_id:undefined}, {...valid,workout_date:'2026-12-08'}, {...valid,workout_date:'2026-11-08'}, {...valid,workout_date:'2026-11-31'}, {...valid,id:''}])
  assert.equal(await read({data:[bad],count:1}),null)
 assert.equal(await read({data:[valid,valid],count:2}),null)
})
test('all-legacy unclassified history is hidden; mixed history only returns positive metadata as supplied',async()=>{
 const old={...valid,id:'legacy',completed:'true',completion_status:null}
 const failed={...valid,id:'incomplete',completed:false,completion_status:'incomplete'}
 const cap={...valid,id:'time-cap',completed:true,completion_status:'time_cap'}
 assert.equal(await read({data:[old],count:1}),null)
 const got=await read({data:[old,valid,failed,cap],count:4})
 assert.equal(got.unclassifiedWorkoutCount,1)
 assert.deepEqual(got.workouts.map(x=>x.result_data),[{}, {completed:true,completion_status:'completed'},{completed:false,completion_status:'incomplete'},{completed:true,completion_status:'time_cap'}])
})
test('pre-cancelled requests do not run; changed member or abort before resolution drops result',async()=>{
 const cancelled=create({data:[valid],count:1}),signal=AbortSignal.abort()
 assert.equal(await loadMemberDashboardHistory({client:cancelled.client,memberId,now,signal}),null)
 assert.deepEqual(cancelled.calls,[])
 assert.equal(await read({data:[valid],count:1},{memberId:''}),null)
 let release
 const deferred=new Promise(resolve=>{release=resolve})
 const {client}=create(deferred)
 let current=true
 const pending=loadMemberDashboardHistory({client,memberId,now,isCurrent:()=>current})
 current=false
 release({data:[valid],count:1})
 assert.equal(await pending,null)
 const a=new AbortController(),late=create(Promise.resolve({data:[valid],count:1}))
 const abortPending=loadMemberDashboardHistory({client:late.client,memberId,now,signal:a.signal})
 a.abort()
 assert.equal(await abortPending,null)
})
