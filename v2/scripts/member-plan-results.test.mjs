import test from 'node:test'
import assert from 'node:assert/strict'
import {loadMemberPlanResults,memberPlanResultPresentation,MEMBER_PLAN_RESULT_LIMIT} from '../src/lib/memberPlanResults.js'
import {ptFlowRows,ptNextAction} from '../src/lib/ptFlow.js'

const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0')
const program={id:'plan',status:'active'}
const session=(n,extra={})=>({program_id:program.id,id:'session-'+n,status:'completed',sequence_no:n,workout_log_id:id(n),...extra})
const result=(n,extra={})=>({id:id(n),member_id:'owner',...extra})
const stub=(read,calls=[])=>({from(table){
 const request={table}
 const query={select(fields){request.fields=fields;return this},eq(key,value){Object.assign(request,{key,value});return this},in(column,values){Object.assign(request,{column,values});return this},limit(limit){request.limit=limit;calls.push(request);return read(request)}}
 return query
}})

test('only exact linked owned workouts supply measured result status; plan record is not completion',async()=>{
 const sessions=[1,2,3,4,5,6,7].map(n=>session(n)).concat(session(8,{program_id:'foreign'}),session(9,{archived_at:'now'}),session(10,{status:'planned'}),session(11,{session_kind:'rest'}),session(12,{workout_log_id:'invalid'}),session(13,{workout_log_id:null}))
 const calls=[]
 const client=stub(()=>({data:[result(1,{completed:true,completion_status:'incomplete'}),result(2,{completed:false,time_cap_reached:true}),result(3,{completion_status:'completed'}),result(4),result(7,{member_id:'foreign',completed:true}),result(88,{completed:true})]}),calls)
 const outcomes=await loadMemberPlanResults({client,memberId:'owner',programId:program.id,sessions})
 assert.equal(calls.length,1)
 assert.equal(calls[0].table,'workout_logs')
 assert.deepEqual([calls[0].key,calls[0].value,calls[0].column,calls[0].values,calls[0].limit],['member_id','owner','id',[7,6,5,4,3,2,1].map(id),7])
 assert.equal(calls[0].fields,'id,member_id,completed:result_data->completed,completion_status:result_data->>completion_status,time_cap_reached:result_data->time_cap_reached')
 const present=s=>memberPlanResultPresentation(s,outcomes)
 assert.equal(present(sessions[0]).label,'Delvis gjennomført')
 assert.equal(present(sessions[1]).label,'Tidsgrense nådd')
 assert.equal(present(sessions[2]).label,'Fullført')
 assert.equal(present(sessions[3]).label,'Resultatstatus ukjend')
 assert.equal(present(sessions[6]).label,'Resultatstatus ukjend')
 assert.equal(present(sessions.at(-1)).label,'Ført i planen')
 assert.equal(present(session(10,{status:'in_progress'})),null)
 assert.equal(present(session(11,{session_kind:'rest'})),null)
 assert.ok(!outcomes.has(id(88)))
})

test('failed or duplicated evidence is unknown; stale loads cannot expose older outcomes',async()=>{
 const sessions=[session(1),session(2)]
 let live=true
 const client=stub(()=>{live=false;return {data:[result(1,{completed:true})]}})
 const args={memberId:'owner',programId:program.id,sessions}
 assert.equal((await loadMemberPlanResults({...args,client,isCurrent:()=>live})).size,0)
 assert.equal((await loadMemberPlanResults({...args,client:stub(()=>{throw Error('offline')})})).size,0)
 assert.equal((await loadMemberPlanResults({...args,client:stub(()=>({data:[result(1,{completed:true}),result(1,{completed:true})]}))})).size,0)
})

test('max 120 most recent plan logs in 3 bounded batches; no query without a link',async()=>{
 const calls=[]
 const client=stub(()=>({data:[]}),calls)
 await loadMemberPlanResults({client,memberId:'owner',programId:program.id,sessions:[session(1,{workout_log_id:null})]})
 assert.equal(calls.length,0)
 const sessions=Array.from({length:150},(_,i)=>session(i+1))
 await loadMemberPlanResults({client,memberId:'owner',programId:program.id,sessions})
 assert.deepEqual(calls.map(x=>x.limit),[40,40,40])
 assert.equal(calls.flatMap(x=>x.values).length,MEMBER_PLAN_RESULT_LIMIT)
 assert.equal(calls[0].values[0],id(150))
 assert.equal(calls[2].values.at(-1),id(31))
})

test('readback keeps existing sequence behaviour and distinguishes pending PT review',()=>{
 const programFlow={...program,flow_unlock_mode:'sequence'}
 const rows=ptFlowRows(programFlow,[session(1,{flow_requires_approval:true}),session(2,{status:'planned'})])
 const partial=new Map([[id(1),'partial']])
 assert.equal(memberPlanResultPresentation(rows[0],partial).label,'Delvis gjennomført · Til PT-vurdering')
 assert.equal(ptNextAction(rows).next,null)
 assert.equal(ptNextAction(rows).review.id,'session-1')
 const approved=ptFlowRows(programFlow,[session(1,{flow_requires_approval:true,flow_approved:true}),session(2,{status:'planned'})])
 assert.equal(ptNextAction(approved).next.id,'session-2')
 assert.equal(memberPlanResultPresentation(approved[0],partial).label,'Delvis gjennomført')
})
