import {trainingMetrics} from './trainingActivity.js'
import { osloDate, isFlowTraining, ptFlowRows, ptNextAction } from './ptFlow.js'
import { skillAssessmentRows, skillConcept } from './skillProgressions.js'

const dayPattern=/^\d{4}-\d{2}-\d{2}$/
const calendarDay=value=>{
 if(typeof value!=='string'||!dayPattern.test(value))return null
 const parsed=new Date(value+'T00:00:00Z')
 return Number.isFinite(+parsed)&&parsed.toISOString().slice(0,10)===value?value:null
}
const dayDate=day=>new Date(day+'T00:00:00Z')
const addDays=(day,n)=>{
 const date=dayDate(day)
 date.setUTCDate(date.getUTCDate()+n)
 return date.toISOString().slice(0,10)
}
const unique=rows=>[...new Map(rows.filter(row=>typeof row?.id==='string'&&row.id).map(row=>[row.id,row])).values()]
const newest=(a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||''))||a.id.localeCompare(b.id)
const label=value=>typeof value==='string'&&value.trim()?value.trim():null
const rowIsOwn=(row,memberId)=>row?.member_id===undefined||row.member_id===memberId
const scoped=(rows,memberId)=>Array.isArray(rows)?unique(rows.filter(row=>row&&rowIsOwn(row,memberId))):null
const blank=()=>({activePlans:null,intro:null,assignments:null,latestSkill:null,activeSkills:[],courses:[],week:null,latestRecord:null})

function weekOf(workouts,coverage,today){
 if(!workouts||!coverage||!today)return null
 const weekday=(dayDate(today).getUTCDay()+6)%7
 const start=addDays(today,-weekday)
 if(coverage>start)return null
 const previous=addDays(start,-7)
 const trendStart=addDays(start,-28)
 const counts=new Map()
 for(const row of workouts){
  const d=calendarDay(row.workout_date), result=row.result_data
  if(!d||d<trendStart||d>today||result?.completed===false||['incomplete','time_cap','aborted'].includes(result?.completion_status))continue
  if(result?.completed===true||result?.completion_status==='completed')counts.set(d,(counts.get(d)||0)+1)
 }
 const days=Array.from({length:7},(_,i)=>i>weekday?null:counts.get(addDays(start,i))||0)
 const completed=days.reduce((total,v)=>total+(v??0),0)
 const previousComparableCount=coverage<=previous?Array.from({length:weekday+1},(_,i)=>counts.get(addDays(previous,i))||0).reduce((a,b)=>a+b,0):null
 const previousWeeks=coverage<=trendStart?Array.from({length:4},(_,i)=>Array.from({length:7},(_,j)=>counts.get(addDays(trendStart,i*7+j))||0).reduce((a,b)=>a+b,0)):null
 return {start,today,completed,previousComparableCount,...(workouts.some(l=>Array.isArray(l.workout_exercises))?{metrics:trainingMetrics(workouts.filter(l=>l.workout_date>=start&&l.workout_date<=today))}:{}),delta:previousComparableCount===null?null:completed-previousComparableCount,days,previousWeeks}
}

/**
 * Project ONLY an already verified member-scoped read, never staff roster data.
 * A null/omitted collection is unavailable; [] is a successful empty read.
 * historyCompleteSince is supplied only when the source guarantees no truncation/
 * partial pages since that Oslo date. A recent-results limit alone isn't coverage.
 */
export function deriveMemberDashboard({memberId,snapshot,now=new Date()}={}){
 if(typeof memberId!=='string'||!memberId||snapshot?.memberId!==memberId)return blank()
 const today=Number.isFinite(+new Date(now))?osloDate(new Date(now)):null
 const plans=Array.isArray(snapshot.programs)?unique(snapshot.programs.filter(p=>p?.client_id===memberId&&p.status==='active'&&!p.archived_at)).sort(newest):null
 const activePlans=plans?.map(p=>({id:p.id,title:label(p.title),type:p.program_type||null,startDate:calendarDay(p.start_date)}))??null
 const courses=Array.isArray(snapshot.sessions)?(plans||[]).filter(p=>['intro','course'].includes(p.program_type)).flatMap(plan=>{
  const all=unique(snapshot.sessions.filter(s=>s&&rowIsOwn(s,memberId)))
  const rows=ptFlowRows(plan,all,today||undefined).filter(isFlowTraining)
  if(!rows.length)return []
  const {completed,total,percent,next}=ptNextAction(rows)
  return completed<total?[{id:plan.id,type:plan.program_type,title:label(plan.title),completed,total,percent,next:next?{id:next.id,title:label(next.title),ordinal:rows.findIndex(s=>s.id===next.id)+1}:null}]:[]
 }):[]
 const introCourse=courses.find(c=>c.type==='intro')
 const intro=introCourse?Object.fromEntries(Object.entries(introCourse).filter(([key])=>key!=='type')):null
 const assignmentRows=scoped(snapshot.assignments,memberId)?.filter(a=>['assigned','in_progress'].includes(a.status))
 const items=assignmentRows?.map(a=>({id:a.id,title:label(a.wods?.name),dueDate:calendarDay(a.due_date),status:a.status}))??null
 const exactTotal=snapshot.activeAssignmentCount
 const total=Number.isInteger(exactTotal)&&exactTotal>=0&&exactTotal>=(items?.length??0)?exactTotal:null
 const assignments=items===null&&total===null?null:{items,total}
 const eligible=skillAssessmentRows(snapshot.skills,memberId).filter(row=>typeof row.assessed_at==='string'&&Number.isFinite(Date.parse(row.assessed_at)))
 eligible.sort((a,b)=>Date.parse(b.assessed_at)-Date.parse(a.assessed_at)||a.concept_id.localeCompare(b.concept_id))
 const latest=eligible[0],concept=latest&&skillConcept(latest.concept_id)
 const latestSkill=concept?{id:concept.id,title:concept.label,level:latest.assessed_level,total:concept.steps.length,nextTitle:concept.steps[latest.assessed_level]?.[0]??null,assessedAt:latest.assessed_at}:null
 const activeSkills=eligible.flatMap(row=>{const c=skillConcept(row.concept_id);return row.assessed_level<c.steps.length?[{id:c.id,title:c.label,level:row.assessed_level,total:c.steps.length}]:[]})
 const record=Array.isArray(snapshot.records)&&snapshot.records.length===1?snapshot.records[0]:null
 const recordDay=calendarDay(record?.record_date)
 const latestRecord=record?.member_id===memberId&&label(record.exercise_name)&&label(record.unit)&&recordDay&&today&&recordDay<=today&&/^[0-9]+([.,][0-9]+)?$/.test(String(record.result))&&Number(String(record.result).replace(',','.'))>0?{exercise:record.exercise_name,unit:record.unit,result:String(record.result).replace('.',','),day:recordDay}:null
 const week=weekOf(scoped(snapshot.workouts,memberId),calendarDay(snapshot.historyCompleteSince),today)
 return {activePlans,intro,assignments,latestSkill,activeSkills,courses,week,latestRecord}
}
