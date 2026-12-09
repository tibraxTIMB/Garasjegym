import {flowOrder,isFlowTraining} from './ptFlow.js'

const RESULT_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const BATCH_SIZE=40
export const MEMBER_PLAN_RESULT_LIMIT=120
const FIELDS='id,member_id,completed:result_data->completed,completion_status:result_data->>completion_status,time_cap_reached:result_data->time_cap_reached'

function measuredStatus(row){
 if(row.time_cap_reached===true||row.completion_status==='time_cap')return 'time_cap'
 if(row.completed===false||['aborted','incomplete','partial'].includes(row.completion_status))return 'partial'
 if(row.completed===true||row.completion_status==='completed')return 'complete'
 return 'unknown'
}

// A plan status records progression; only an owned workout log proves a measured outcome.
export async function loadMemberPlanResults({client,memberId,programId,sessions=[],isCurrent=()=>true}={}){
 const outcomes=new Map()
 if(!memberId||!programId||!isCurrent())return outcomes
 const ids=[...new Set(sessions.filter(row=>row.program_id===programId&&!row.archived_at&&isFlowTraining(row)&&row.status==='completed'&&typeof row.workout_log_id==='string'&&RESULT_ID.test(row.workout_log_id)).sort((a,b)=>flowOrder(b,a)).map(row=>row.workout_log_id))].slice(0,MEMBER_PLAN_RESULT_LIMIT)
 for(let offset=0;offset<ids.length&&isCurrent();offset+=BATCH_SIZE){
  const batch=ids.slice(offset,offset+BATCH_SIZE)
  try{
   const {data,error}=await client.from('workout_logs').select(FIELDS).eq('member_id',memberId).in('id',batch).limit(batch.length)
   if(!isCurrent())return new Map()
   if(error||!Array.isArray(data)||data.length>batch.length)continue
   const seen=new Set(),allowed=new Set(batch)
   for(const row of data){
    if(!row||row.member_id!==memberId||!allowed.has(row.id))continue
    if(seen.has(row.id)){outcomes.delete(row.id);continue}
    seen.add(row.id)
    outcomes.set(row.id,measuredStatus(row))
   }
  }catch{if(!isCurrent())return new Map()}
 }
 return outcomes
}

export function memberPlanResultPresentation(session,outcomes){
 if(!session||!isFlowTraining(session)||session.status!=='completed')return null
 const status=session.workout_log_id?outcomes?.get(session.workout_log_id)||'unknown':'recorded'
 const label={complete:'Fullført',partial:'Delvis gjennomført',time_cap:'Tidsgrense nådd',unknown:'Resultatstatus ukjend',recorded:'Ført i planen'}[status]
 return {status,label:label+(session.flowState==='review'?' · Til PT-vurdering':'')}
}
