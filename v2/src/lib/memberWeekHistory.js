import {osloDate} from './ptFlow.js'
import {workoutCompletionEvidence} from './workoutCompletionEvidence.js'
const DAY=86400000
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&Number.isFinite(Date.parse(value+'T00:00:00Z'))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value
const isoDay=ms=>new Date(ms).toISOString().slice(0,10)
const utcDay=value=>Date.parse(value+'T00:00:00Z')
export const MEMBER_WEEK_LIMIT=64
const statusLabel={time_cap:'Tidsgrense',partial:'Delvis gjennomført',complete:'Fullført',unknown:null}
export function memberWeekRange({now=new Date(),start=null}={}){
 const today=osloDate(now)
 const todayUTC=utcDay(today)
 const monday=todayUTC-((new Date(todayUTC).getUTCDay()+6)%7)*DAY
 const requested=validDate(start)?utcDay(start):null
 const begin=requested!==null&&requested<=monday&&new Date(requested).getUTCDay()===1?requested:monday
 return {start:isoDay(begin),end:isoDay(begin+6*DAY),today,current:begin===monday}
}
export function adjacentMemberWeek({start,offset,now=new Date()}={}){
 if(offset!==-1&&offset!==1)return null
 const displayed=memberWeekRange({start,now})
 if(offset===1&&displayed.current)return null
 return isoDay(utcDay(displayed.start)+offset*7*DAY)
}
export async function loadMemberWeekHistory({client,memberId,week,signal}={}){
 if(typeof memberId!=='string'||!memberId||!validDate(week?.start)||!validDate(week?.end)||!validDate(week?.today)||week.start>week.today||utcDay(week.end)-utcDay(week.start)!==6*DAY)throw Error('Veka kan ikkje opnast.')
 const last=week.end>week.today?week.today:week.end
 let query=client.from('workout_logs').select('id,member_id,title,workout_date,format,completed:result_data->completed,completion_status:result_data->>completion_status,time_cap_reached:result_data->time_cap_reached',{count:'exact'})
   .eq('member_id',memberId).gte('workout_date',week.start).lte('workout_date',last)
   .order('workout_date',{ascending:false}).order('id',{ascending:false}).limit(MEMBER_WEEK_LIMIT)
 if(signal)query=query.abortSignal(signal)
 const {data,error,count}=await query
 if(error||signal?.aborted||!Array.isArray(data)||data.length>MEMBER_WEEK_LIMIT)throw Error('Treningsloggen kunne ikkje hentast.')
 const seen=new Set()
 const logs=data.map(row=>{
  if(!row||row.member_id!==memberId||typeof row.id!=='string'||!row.id||!validDate(row.workout_date)||row.workout_date<week.start||row.workout_date>last||seen.has(row.id))throw Error('Treningsloggen kunne ikkje stadfestast.')
  seen.add(row.id)
  const status=statusLabel[workoutCompletionEvidence(row)]
  return {id:row.id,title:typeof row.title==='string'&&row.title.trim()?row.title:'Treningsøkt',workout_date:row.workout_date,format:typeof row.format==='string'?row.format:null,status}
 })
 const total=Number.isInteger(count)&&count>=logs.length?count:null
 return {logs,total,limited:total===null||total>logs.length}
}
