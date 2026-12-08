import {historicalPlan} from './memberWodHistory.js'
import {cardParts} from './wodCard.js'
import {documentedExerciseRows,workoutAnatomyExercises,plannedAnatomyRows} from './anatomicalIntelligence.js'
import {isIndividualPerformance} from './performanceEvidence.js'

// One occurrence per exercise per identifiable session, not per set or round.
// PT status is not evidence that a particular exercise was performed.
export function exerciseFrequency({plans=[],assignments=[],logs=[],from='',to=''}={}){
 const map=new Map(),seenPlans=new Set(),seenLogs=new Set()
 let unknown=0,undated=0
 const inPeriod=date=>!from&&!to||date&&(!from||date>=from)&&(!to||date<=to)
 const day=value=>String(value||'').slice(0,10)
 function add(names,kind,ref){
  const seen=new Set()
  for(const value of names){
   const name=String(value||'').trim(),key=name.toLocaleLowerCase('nn')
   if(!key||seen.has(key))continue
   seen.add(key)
   if(!map.has(key))map.set(key,{key,name,planned:[],performed:[]})
   map.get(key)[kind].push(ref)
  }
 }
 function plan(row,kind){
  if(!row?.id||row.archived_at||['cancelled','archived'].includes(row.status)||['rest','information'].includes(row.session_kind))return
  const date=day(row.scheduled_date||row.completed_at)
  if(!date&&(from||to)){undated++;return}
  if(!inPeriod(date))return
  const id=row.workout_log_id?'log:'+row.workout_log_id:kind==='assignment'&&row.linked_session_id?'session:'+row.linked_session_id:kind==='plan'?'session:'+row.id:'assignment:'+row.id
  if(seenPlans.has(id))return
  // Never substitute the current WOD for the original plan snapshot.
  const current=kind==='assignment'&&!row.workout_snapshot&&['assigned','in_progress'].includes(row.status)
  const snapshot=row.workout_snapshot||(current?row.wods:null)
  if(!snapshot?.timer_settings?.workout_schema){unknown++;return}
  const names=plannedAnatomyRows(cardParts(snapshot).flatMap(p=>p.items)).map(x=>x.exerciseName)
  if(!names.length){unknown++;return}
  seenPlans.add(id)
  if(kind==='plan')seenPlans.add('session:'+row.id)
  add(names,'planned',{id:row.id,kind,date,current,logId:row.workout_log_id||null,title:row.title||snapshot.name||snapshot.wod_title||'Planlagd økt'})
 }
 for(const row of plans)plan(row,'plan')
 for(const row of assignments)plan(row,'assignment')
 for(const log of logs){
  if(!log?.id||seenLogs.has(log.id)||!isIndividualPerformance(log)||!inPeriod(day(log.workout_date)))continue
  seenLogs.add(log.id)
  if(!seenPlans.has('log:'+log.id)){
   const original=historicalPlan(log),planned=plannedAnatomyRows(original.parts.flatMap(p=>p.items||[])).map(x=>x.exerciseName)
   if(planned.length){seenPlans.add('log:'+log.id);add(planned,'planned',{id:log.id,kind:'original-plan',date:day(log.workout_date),title:log.title||'Treningsøkt',log})}
  }
  const names=documentedExerciseRows(workoutAnatomyExercises(log)).map(x=>x.exerciseName)
  add(names,'performed',{id:log.id,kind:'log',date:day(log.workout_date),title:log.title||'Treningsøkt',log})
 }
 return {rows:[...map.values()].sort((a,b)=>b.planned.length+b.performed.length-a.planned.length-a.performed.length||a.name.localeCompare(b.name,'nn')),unknown,undated}
}

 // Merge display rows only when the plan and the result share a verified log ID.
 // Counts and original records remain distinct; no matching by title or date.
export function frequencySessionRows(row){
 const grouped=new Map()
 for(const [kind,refs] of [['planned',row?.planned||[]],['performed',row?.performed||[]]]){
  for(const ref of refs){
   const logId=ref.log?.id||ref.logId
   const key=logId?'log:'+logId:ref.kind+':'+ref.id
   if(!grouped.has(key))grouped.set(key,{key,planned:[],performed:[],log:null})
   const item=grouped.get(key)
   item[kind].push(ref)
   if(ref.log)item.log=ref.log
  }
 }
 return [...grouped.values()].map(item=>{
  const first=item.performed[0]||item.planned[0]
  return {...item,title:first.title,date:first.date,current:!item.performed.length&&item.planned.some(r=>r.current)}
 }).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(a.title).localeCompare(String(b.title),'nn'))
}
