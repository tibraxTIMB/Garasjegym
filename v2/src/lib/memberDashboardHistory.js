import { osloDate } from './ptFlow.js'

const LIMIT=128
const fields='id,member_id,workout_date,completed:result_data->completed,completion_status:result_data->>completion_status'
const statuses=new Set(['completed','incomplete','time_cap','aborted'])
const toDay=value=>new Date(value+'T00:00:00Z')
const validDay=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(+toDay(value))&&toDay(value).toISOString().slice(0,10)===value

/**
 * Read only the signed-in member's five-week chart window through the existing
 * app Supabase client. The caller supplies that verified member's ID and
 * should cancel/ignore the read when the mounted member changes.
 * Returns null if the five-week window is not proven complete.
 */
export async function loadMemberDashboardHistory({client,memberId,now=new Date(),signal,isCurrent=()=>true,includeMetrics=false}={}){
 const active=()=>!signal?.aborted&&isCurrent()
 if(!client?.from||typeof memberId!=='string'||!memberId.trim()||!(now instanceof Date)||!Number.isFinite(+now)||!active())return null
 const historyAsOf=+now
 const today=osloDate(new Date(historyAsOf))
 const monday=toDay(today)
 monday.setUTCDate(monday.getUTCDate()-(monday.getUTCDay()+6)%7-28)
 const historyCompleteSince=monday.toISOString().slice(0,10)
 try{
  let request=client.from('workout_logs').select(includeMetrics?fields+',format,score_rounds,score_reps,result_data,workout_exercises(exercise_name,sort_order,workout_sets(set_number,reps,time_seconds,load_kg))':fields,{count:'exact'}).eq('member_id',memberId)
   .gte('workout_date',historyCompleteSince).lte('workout_date',today)
   .order('workout_date',{ascending:true}).order('id',{ascending:true}).limit(LIMIT)
  if(signal&&typeof request.abortSignal==='function')request=request.abortSignal(signal)
  const {data,count,error}=await request
  if(!active()||error||!Array.isArray(data)||!Number.isInteger(count)||count!==data.length||count>LIMIT)return null
  const seen=new Set()
  const workouts=[]
  let unclassifiedWorkoutCount=0
  for(const row of data){
   if(!row||row.member_id!==memberId||typeof row.id!=='string'||!row.id||seen.has(row.id)||!validDay(row.workout_date)||row.workout_date<historyCompleteSince||row.workout_date>today)return null
   seen.add(row.id)
   const result_data={}
   if(typeof row.completed==='boolean')result_data.completed=row.completed
   if(statuses.has(row.completion_status))result_data.completion_status=row.completion_status
   if(Object.keys(result_data).length===0)unclassifiedWorkoutCount++
   workouts.push({id:row.id,member_id:memberId,workout_date:row.workout_date,result_data:includeMetrics?{...(row.result_data||{}),...result_data}:result_data,...(includeMetrics?{format:row.format,score_rounds:row.score_rounds,score_reps:row.score_reps,workout_exercises:row.workout_exercises||[]}: {})})
  }
  // On a legacy-only history, don't represent unclassified rows as zero finishes.
  if(workouts.length>0&&unclassifiedWorkoutCount===workouts.length)return null
  return {memberId,workouts,historyCompleteSince,historyAsOf,unclassifiedWorkoutCount}
 }catch{return null}
}
