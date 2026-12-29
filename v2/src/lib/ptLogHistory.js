import {battleHistory} from './battleHistory.js'
const pageSize=100
const fields='id,member_id,workout_date,title,format,source_wod_id,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,completed:result_data->completed,status:result_data->>completion_status,level:result_data->>prescription_level,elapsed:result_data->elapsed_seconds,battle:result_data->group_calorie_battle'
export async function readHistory(db,id,signal){
 if(!id||signal.aborted)throw Error('Ingen aktiv kunde')
 const rows=[],seen=new Set()
 let total
 do{
  const {data,count,error}=await db.from('workout_logs').select(fields,{count:'exact'}).eq('member_id',id)
   .order('workout_date',{ascending:false}).order('id',{ascending:false}).range(rows.length,rows.length+pageSize-1).abortSignal(signal)
  if(signal.aborted||error||!Array.isArray(data)||!Number.isInteger(count)||count<0||(total!==undefined&&total!==count)||(!data.length&&count>rows.length))throw Error('Ufullstendig logg')
  total=count
  for(const row of data){
   if(!row?.id||row.member_id!==id||seen.has(row.id))throw Error('Loggen endra seg')
   seen.add(row.id);rows.push(row)
  }
 }while(rows.length<total)
 if(rows.length!==total)throw Error('Feil tal')
 return rows
}
export async function readDetails(db,id,logId,signal){
 const {data,error}=await db.from('workout_logs').select('id,member_id,parts:result_data->block_primary_results,rounds:result_data->completed_rounds,extra:result_data->extra_reps,team:result_data->samspel->team_score,exercises:result_data->exercise_results,workout_exercises(exercise_name,sort_order,workout_sets(set_number,reps,load_kg,height_cm,time_seconds,time_text))')
 .eq('member_id',id).eq('id',logId).abortSignal(signal).single()
 if(signal.aborted||error||data?.member_id!==id||data?.id!==logId)throw Error('Ingen detaljar')
 return data
}
export function state(r){
 if(r.status==='aborted')return 'Avbroten'
 if(r.status==='incomplete'||r.completed===false)return 'Ufullført'
 if(r.status==='time_cap')return 'Tidsgrense'
 if(r.status==='completed'||r.completed===true)return 'Fullført'
 return 'Ukjend status'
}
const day=d=>Date.parse(d+'T00:00:00Z')/86400000
export function summary(rows,today){
 const days=new Set(), end=day(today)
 let recent=0,previous=0,run=0,peak=0,since=null
 for(const row of rows){
  const age=end-day(row.workout_date)
  if(!Number.isInteger(age)||age<0||!['Fullført','Tidsgrense'].includes(state(row)))continue
  if(since===null||age<since)since=age
  if(age<7){recent++;days.add(age)}else if(age<14)previous++
 }
 for(let n=0;n<7;n++){run=days.has(n)?run+1:0;peak=Math.max(peak,run)}
 return {recent,previous,peak,since,days:days.size}
}
const numeric=v=>v!==''&&v!=null&&Number.isFinite(Number(v))&&Number(v)>=0
export const metric=(v,u)=>numeric(v)?Number(v).toLocaleString('nb-NO')+' '+u:''
export function clock(v){
 if(!numeric(v))return ''
 const s=Math.round(Number(v))
 return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
}
export function result(r){
 const time=r.score_time_seconds>0?r.score_time_seconds:r.elapsed
 const battle=battleHistory(r.battle??r.result_data?.group_calorie_battle)
 if(battle)return [battle.line,time>0?clock(time):''].filter(Boolean).join(' · ')
 return [time>0?clock(time):'',metric(r.score_rounds,'rundar'),metric(r.score_reps,'rep'),metric(r.score_load_kg,'kg'),metric(r.score_distance,r.score_unit||'distanse'),metric(r.score_calories,'kcal')].filter(Boolean).join(' · ')
}
export function previousWod(rows,r){
 if(!r.source_wod_id||!r.level||state(r)!=='Fullført')return null
 return rows.find(x=>x.workout_date<r.workout_date&&x.source_wod_id===r.source_wod_id&&x.format===r.format&&x.level===r.level&&state(x)==='Fullført'&&result(x))||null
}
