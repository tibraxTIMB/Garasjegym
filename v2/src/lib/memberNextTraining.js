import {osloDate} from './ptFlow.js'
import {planDate,planTime,validDate,validTime} from './ptSchedule.js'

function priority(row,today){
 if(row.status==='in_progress')return 0
 if(row.date===today)return 1
 if(row.date>today)return 2
 if(!row.date)return 3
 return 4
}

export function assignmentTiming(row){
 const scheduledDate=validDate(row?.scheduled_date)?row.scheduled_date:''
 const deadline=validDate(row?.due_date)?row.due_date:''
 const time=String(row?.scheduled_time||'').slice(0,5)
 return {date:scheduledDate||deadline,time:scheduledDate&&validTime(time)?time:'',deadline:!scheduledDate&&!!deadline}
}

// Presentation only. Keep the plan's prescribed readiness/order and the assignment's
// own identity. A plan session and a direct assignment can reuse the same WOD.
export function memberNextTraining({program,nextSession,assignments=[],today=osloDate()}={}){
 const candidates=[]
 if(nextSession?.flowState==='ready') candidates.push({kind:'plan',row:nextSession,date:planDate(program,nextSession),time:planTime(nextSession),status:nextSession.status,deadline:false})
 for(const row of assignments){
  if(!row?.id||!row.wod_id||!['assigned','in_progress'].includes(row.status))continue
  candidates.push({kind:'assignment',row,status:row.status,...assignmentTiming(row)})
 }
 return candidates.sort((a,b)=>{
  const pa=priority(a,today),pb=priority(b,today)
  return pa-pb||(pa===0?0:pa===4?b.date.localeCompare(a.date):a.date.localeCompare(b.date))||
    (a.kind!==b.kind?(a.kind==='plan'?-1:1):0)||(a.time||'~').localeCompare(b.time||'~')||
    String(a.row.id).localeCompare(String(b.row.id))
 })[0]||null
}
