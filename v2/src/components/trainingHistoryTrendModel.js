import {trainingMetrics} from '../lib/trainingActivity.js'
import {deriveMemberDashboard} from '../lib/memberDashboard.js'

const DAY=86400000
const months=['jan.','feb.','mars','apr.','mai','juni','juli','aug.','sep.','okt.','nov.','des.']
const dateKey=date=>date.toISOString().slice(0,10)
function dateLabel(date,withMonth=true){
 return date.getUTCDate()+'.'+(withMonth?' '+months[date.getUTCMonth()]:'')
}

/** Chart the verified view used on Home, never the paginated generic training log. */
export function trainingHistoryTrend(memberId,snapshot){
 if(!Number.isFinite(snapshot?.historyAsOf))return null
 const now=new Date(snapshot.historyAsOf)
 const week=deriveMemberDashboard({memberId,snapshot,now}).week
 if(!week?.previousWeeks||week.previousWeeks.length!==4)return null
 const currentMonday=+new Date(week.start+'T00:00:00Z')
 const weeks=[...week.previousWeeks,week.completed].map((count,index)=>{
  const start=new Date(currentMonday-(4-index)*7*DAY), end=new Date(+start+6*DAY), thursday=new Date(+start+3*DAY)
  const year=thursday.getUTCFullYear(), weekNumber=Math.ceil(((+thursday-Date.UTC(year,0,1))/DAY+1)/7)
  const sameMonth=start.getUTCMonth()===end.getUTCMonth()&&start.getUTCFullYear()===end.getUTCFullYear()
  const metrics=trainingMetrics((snapshot.workouts||[]).filter(l=>l.member_id===memberId&&l.workout_date>=dateKey(start)&&l.workout_date<=dateKey(end)&&l.workout_date<=week.today))
  return {start:dateKey(start),end:dateKey(end),weekNumber,year,count,metrics,current:index===4,
   dateLabel:dateLabel(start,!sameMonth)+'–'+dateLabel(end),
   fullDateLabel:dateLabel(start)+' '+start.getUTCFullYear()+' til '+dateLabel(end)+' '+end.getUTCFullYear()}
 })
 return {weeks,total:weeks.reduce((sum,row)=>sum+row.count,0),
  maxCount:Math.max(1,...weeks.map(row=>row.count)),hasUnclassified:snapshot.unclassifiedWorkoutCount>0}
}
