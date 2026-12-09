import assert from 'node:assert/strict'
import test from 'node:test'
import {trainingHistoryTrend} from '../src/components/trainingHistoryTrendModel.js'
import {loadMemberDashboardHistory} from '../src/lib/memberDashboardHistory.js'

const member='test-member'
const at=Date.parse('2026-12-06T23:20:00Z') // Monday 7 Dec in Oslo, still Sunday in UTC
const make=(id,workout_date,result_data={completed:true},member_id=member)=>({id,member_id,workout_date,result_data})
const snap=(overrides={})=>({memberId:member,historyAsOf:at,historyCompleteSince:'2026-11-09',workouts:[],...overrides})

test('four completed Oslo weeks, with dates and same-day occurrences, exclude current week and non-completions',()=>{
 const model=trainingHistoryTrend(member,snap({unclassifiedWorkoutCount:1,workouts:[
  make('before','2026-11-08'),make('one','2026-11-09'),make('two','2026-11-09'),
  make('old','2026-11-18',{}),make('completed-status','2026-11-28',{completion_status:'completed'}),
  make('partial','2026-12-02',{completed:false,completion_status:'incomplete'}),make('cap','2026-12-02',{completed:true,completion_status:'time_cap'}),
  make('monday-excluded','2026-12-07'),make('other','2026-12-01',{completed:true},'other'),
 ]}))
 assert.deepEqual(model.weeks.map(({weekNumber,start,end,count})=>[weekNumber,start,end,count]),[
  [46,'2026-11-09','2026-11-15',2],[47,'2026-11-16','2026-11-22',0],
  [48,'2026-11-23','2026-11-29',1],[49,'2026-11-30','2026-12-06',0],
 ])
 assert.equal(model.total,3)
 assert.equal(model.maxCount,2)
 assert.equal(model.hasUnclassified,true)
 assert.deepEqual(model.weeks.map(row=>row.dateLabel),['9.–15. nov.','16.–22. nov.','23.–29. nov.','30. nov.–6. des.'])
})

test('ISO week labels stay exact across year and month rollover',()=>{
 const model=trainingHistoryTrend(member,snap({historyAsOf:Date.parse('2027-01-04T10:00:00Z'),historyCompleteSince:'2026-12-07'}))
 assert.deepEqual(model.weeks.map(row=>row.weekNumber),[50,51,52,53])
 assert.equal(model.weeks[3].fullDateLabel,'28. des. 2026 til 3. jan. 2027')
 assert.equal(model.total,0)
 assert.equal(model.maxCount,1)
})

test('missing coverage and mismatched member are unavailable, not false zeroes',()=>{
 assert.equal(trainingHistoryTrend(member,null),null)
 assert.equal(trainingHistoryTrend('other',snap()),null)
 assert.equal(trainingHistoryTrend(member,snap({historyCompleteSince:'2026-11-10'})),null)
 assert.equal(trainingHistoryTrend(member,snap({historyAsOf:'2026-12-07'})),null)
 assert.deepEqual(trainingHistoryTrend(member,snap()).weeks.map(row=>row.count),[0,0,0,0])
})

test('chart consumes verified owner-scoped read, refuses truncated history, and annotates mixed status',async()=>{
 const calls=[]
 const row={id:'a',member_id:member,workout_date:'2026-11-10',completed:true}
 const legacy={id:'b',member_id:member,workout_date:'2026-12-06'}
 const client={from(table){assert.equal(table,'workout_logs');const chain={select(){return chain},eq(...x){calls.push(x);return chain},gte(){return chain},lte(){return chain},order(){return chain},limit(){return chain},then(resolve){resolve({data:[row,legacy],count:2,error:null})}};return chain}}
 const now=new Date(at)
 const snapshot=await loadMemberDashboardHistory({client,memberId:member,now})
 assert.deepEqual(calls,[['member_id',member]])
 const trend=trainingHistoryTrend(member,snapshot)
 assert.equal(trend.total,1)
 assert.equal(trend.hasUnclassified,true)
 const truncated={from(){const chain={select(){return chain},eq(){return chain},gte(){return chain},lte(){return chain},order(){return chain},limit(){return chain},then(resolve){resolve({data:[row],count:2,error:null})}};return chain}}
 assert.equal(trainingHistoryTrend(member,await loadMemberDashboardHistory({client:truncated,memberId:member,now})),null)
})

test('scoped chart reads preserve old time-cap and partial markers without counting either as finishes',async()=>{
 const base={member_id:member,workout_date:'2026-11-10'}
 const data=[
  {...base,id:'finish',completed:true},
  {...base,id:'cap',completed:true,time_cap_reached:true},
  {...base,id:'partial',completed:true,completion_status:'partial'},
  {...base,id:'cap-only',time_cap_reached:true},
 ]
 let projection
 const client={from(){const chain={select(fields){projection=fields;return chain},eq(){return chain},gte(){return chain},lte(){return chain},order(){return chain},limit(){return chain},then(resolve){resolve({data,count:data.length,error:null})}};return chain}}
 const snapshot=await loadMemberDashboardHistory({client,memberId:member,now:new Date(at)})
 const trend=trainingHistoryTrend(member,snapshot)
 assert.equal(trend.total,1)
 assert.equal(trend.hasUnclassified,false)
 assert.match(projection,/time_cap_reached:result_data->time_cap_reached/)
 assert.doesNotMatch(projection,/note|workout_sets/)
})
