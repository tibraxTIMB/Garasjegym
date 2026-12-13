import {test} from 'node:test'
import assert from 'node:assert/strict'
import {memberWeekRange,loadMemberWeekHistory,MEMBER_WEEK_LIMIT} from '../src/lib/memberWeekHistory.js'
const week=memberWeekRange({now:new Date('2026-12-06T23:40:00Z')})
test('week dates are Oslo, with exact separate historic week and safe future fallback',()=>{
 assert.deepEqual(week,{start:'2026-12-07',end:'2026-12-13',today:'2026-12-07',current:true})
 assert.deepEqual(memberWeekRange({now:new Date('2026-12-06T23:40:00Z'),start:'2026-11-23'}),{start:'2026-11-23',end:'2026-11-29',today:'2026-12-07',current:false})
 assert.equal(memberWeekRange({now:new Date('2026-12-06T23:40:00Z'),start:'2026-12-21'}).start,week.start)
})
function fixture(payload){
 const operations=[]
 const q={then(ok){return Promise.resolve(payload).then(ok)}}
 for(const op of ['select','eq','gte','lte','order','limit','abortSignal'])q[op]=(...args)=>{operations.push([op,...args]);return q}
 return {operations,client:{from(name){operations.push(['from',name]);return q}}}
}
test('only exact member/date/window and narrow list fields are sent; partial workout remains labeled partial',async()=>{
 const {client,operations}=fixture({data:[{id:'l1',member_id:'A',title:'Test',workout_date:'2026-12-07',format:'EMOM',completed:false,completion_status:'incomplete'}],count:1})
 const signal=new AbortController().signal
 assert.deepEqual(await loadMemberWeekHistory({client,memberId:'A',week,signal}),{logs:[{id:'l1',title:'Test',workout_date:'2026-12-07',format:'EMOM',status:'Delvis gjennomført'}],total:1,limited:false})
 assert.deepEqual(operations.slice(2),[['eq','member_id','A'],['gte','workout_date','2026-12-07'],['lte','workout_date','2026-12-07'],['order','workout_date',{ascending:false}],['order','id',{ascending:false}],['limit',MEMBER_WEEK_LIMIT],['abortSignal',signal]])
 assert.doesNotMatch(operations[1][1],/note|exercise|workout_sets/)
})
test('unknown coverage is not empty certainty; duplicate or foreign results fail closed',async()=>{
 const raw={id:'l1',member_id:'A',title:'test',workout_date:'2026-12-07'}
 const load=data=>loadMemberWeekHistory({client:fixture(data).client,memberId:'A',week})
 assert.deepEqual(await load({data:[],count:null}),{logs:[],total:null,limited:true})
 assert.equal((await load({data:[raw],count:3})).limited,true)
 await assert.rejects(load({data:[{...raw,member_id:'B'}],count:1}))
 await assert.rejects(load({data:[raw,raw],count:2}))
 await assert.rejects(load({data:[{...raw,workout_date:'2026-12-08'}],count:1}))
})

test('legacy capped entries retain the same status in the weekly history',async()=>{
 const exact={id:'old',member_id:'A',title:'Tidsgrense',workout_date:'2026-12-07',completed:true,time_cap_reached:true}
 const f=fixture({data:[exact,{...exact,id:'partial',completion_status:'incomplete'}],count:2})
 const {logs}=await loadMemberWeekHistory({client:f.client,memberId:'A',week})
 assert.deepEqual(logs.map(row=>row.status),['Tidsgrense','Delvis gjennomført'])
 assert.match(f.operations[1][1],/time_cap_reached:result_data->time_cap_reached/)
})
