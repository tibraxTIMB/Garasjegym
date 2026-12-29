import {canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {workoutAnatomyExercises,documentedExerciseRows,anatomyForExercise} from './anatomicalIntelligence.js'
const dayKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
const monday=d=>{const n=new Date(d.getFullYear(),d.getMonth(),d.getDate(),12);n.setDate(n.getDate()-(n.getDay()+6)%7);return dayKey(n)}
export function trainingActivity(logs=[],now=new Date()){
 const today=dayKey(now),start=monday(now),month=today.slice(0,7),seen=new Set()
 const rows=logs.filter(l=>{const date=l.workout_date;if(!/^\d{4}-\d{2}-\d{2}$/.test(date||'')||date>today||l.id&&seen.has(l.id))return false;if(l.id)seen.add(l.id);return true})
 const activeWeeks=new Set(rows.filter(l=>l.workout_date.slice(0,4)===today.slice(0,4)).map(l=>monday(new Date(l.workout_date+'T12:00:00'))))
 const weeks=new Map()
 for(const row of rows){
  const key=monday(new Date(row.workout_date+'T12:00:00'))
  weeks.set(key,(weeks.get(key)||0)+1)
 }
 const recentWeeks=Array.from({length:6},(_,i)=>{
  const date=new Date(now.getFullYear(),now.getMonth(),now.getDate()-7*(5-i),12)
  const start=monday(date)
  return {start,count:weeks.get(start)||0}
 })
 return {totalWeeks:weeks.size,recentWeeks,month:rows.filter(l=>l.workout_date.startsWith(month+'-')).length,week:rows.filter(l=>l.workout_date>=start).length,year:rows.filter(l=>l.workout_date.slice(0,4)===today.slice(0,4)).length,activeWeeks:activeWeeks.size,possiblyLimited:logs.length>=200}
}
export function validWeeklyGoal(value){if(String(value??'').trim()==='')return null;const n=Number(value);return Number.isInteger(n)&&n>=1&&n<=7?n:null}
export function arenaBlockContext(snapshot){
 if(!snapshot?.sessionOpen||snapshot.sessionPrepared!==true)return null
 const parts=Array.isArray(snapshot.block_summary)?snapshot.block_summary:[]
 const idx=Number(snapshot.active_block_index)
 const active=Number.isInteger(idx)&&idx>=0?parts[idx]:null
 return {part:active?idx+1:null,total:active?parts.length:null,title:active?.title||null,format:active?.format||snapshot.format||'',next:active?parts[idx+1]?.title||null:null,transition:Boolean(snapshot.composite_transition),round:Number(snapshot.currentRound)||null}
}


// EDELWERK: one conservative model for history, week and dashboard.
// Duration is recorded session elapsed time, never a planned duration or a sum of sets.
const positiveNumber=v=>(typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>0?Number(v):null
export function sessionDurationSource(log={}){
 const d=log.result_data||{},explicit=positiveNumber(d.session_duration_seconds),timer=positiveNumber(d.elapsed_seconds)
 if(explicit!==null&&explicit<=86400)return 'self-reported'
 if(d.manual_entry!==true&&timer!==null&&timer<=86400)return 'timer'
 return null
}
export function sessionDuration(log={}){
 const d=log.result_data||{}
 const explicit=positiveNumber(d.session_duration_seconds)
 if(explicit!==null&&explicit<=86400)return explicit
 const timer=positiveNumber(d.elapsed_seconds)
 if(d.manual_entry!==true&&timer!==null&&timer<=86400)return timer
 // For a standalone timed result the score is the recorded attempt duration,
 // not a full session including other blocks or warm-up.
 return null
}
export function sessionRpe(log={}){
 const n=positiveNumber(log.result_data?.session_rpe)
 return n!==null&&Number.isInteger(n)&&n<=10?n:null
}
export function sessionMetricsPatch(resultData,{minutes,rpe}){
 if(!resultData||typeof resultData!=='object'||Array.isArray(resultData))throw Error('Øktdata manglar.')
 const parse=(value,max)=>{if(value==null||String(value).trim()==='')return null;if(typeof value!=='number'&&typeof value!=='string')throw Error('Kontroller treningstid og RPE.');const n=Number(value);if(!Number.isInteger(n)||n<1||n>max)throw Error('Kontroller treningstid og RPE.');return n}
 const duration=parse(minutes,1440),rating=parse(rpe,10)
 return {result_data:{...resultData,session_duration_seconds:duration===null?null:duration*60,session_rpe:rating}}
}
export function durationLabel(seconds){
 if(seconds==null||!Number.isFinite(seconds)||seconds<0)return '–'
 if(seconds>0&&seconds<60)return Math.round(seconds)+' sek'
 const min=Math.floor(seconds/60)
 return min>=60?Math.floor(min/60)+' t'+(min%60?' '+min%60+' min':''):min+' min'
}
const BODY_FOCUS={
 lower:['glutes','quadriceps','hamstrings','adductors','calves','abductors','hip_flexors'],
 upper:['chest','front_deltoids','side_deltoids','rear_deltoids','triceps','biceps','forearms','lats','upper_back','rotator_cuff'],
 core:['spinal_erectors','abdominals','obliques']
}
export const FOCUS_LABELS={lower:'Bein',upper:'Overkropp',core:'Kjerne'}
export function sessionFocusProfile(log={}){
 const counts={lower:0,upper:0,core:0},primary={lower:0,upper:0,core:0}
 const names=new Set(documentedExerciseRows(workoutAnatomyExercises(log)).map(row=>canonicalMuscleName(row.exerciseName)))
 for(const name of names){const p=anatomyForExercise(name);if(!p||p.mode==='mobility')continue
  const active=[...p.primary,...p.secondary]
  for(const [key,muscles] of Object.entries(BODY_FOCUS)){if(active.some(m=>muscles.includes(m)))counts[key]++;if(p.primary.some(m=>muscles.includes(m)))primary[key]++}
 }
 return {counts,primary}
}
export function sessionFocus(log={}){return sessionFocusProfile(log).counts}
export function focusLabel(counts){
 const max=Math.max(0,...Object.values(counts||{}))
 return max?Object.keys(FOCUS_LABELS).filter(k=>counts[k]===max).map(k=>FOCUS_LABELS[k]).join(' / '):null
}
// RPE × recorded minutes is a descriptive whole-session index, not muscle load.
export function perceivedSessionLoad(log={}){const rpe=sessionRpe(log),seconds=sessionDuration(log);return rpe!==null&&seconds!==null?rpe*seconds/60:null}
export function trainingMetrics(logs=[]){
 const seen=new Set(),focus={lower:0,upper:0,core:0};let count=0,durationCount=0,seconds=0,rpeCount=0,rpeSum=0,focusCount=0,effortCount=0,effortSum=0
 for(const log of logs){if(!log||log.id&&seen.has(log.id))continue;if(log.id)seen.add(log.id);count++
  const time=sessionDuration(log),rpe=sessionRpe(log),regions=sessionFocus(log),effort=perceivedSessionLoad(log)
  if(effort!==null){effortCount++;effortSum+=effort}
  if(time!==null){durationCount++;seconds+=time}
  if(rpe!==null){rpeCount++;rpeSum+=rpe}
  if(Object.values(regions).some(Boolean)){focusCount++;for(const key of Object.keys(focus))if(regions[key]>0)focus[key]++}
 }
 return {count,seconds:durationCount?seconds:null,durationCount,rpe:rpeCount?rpeSum/rpeCount:null,rpeCount,focus,focusCount,effort:effortCount?effortSum:null,effortCount}
}
export function metricsTimeLabel(metrics){return (metrics.durationCount<metrics.count&&metrics.durationCount>0?'Minst ':'')+durationLabel(metrics.seconds)}
