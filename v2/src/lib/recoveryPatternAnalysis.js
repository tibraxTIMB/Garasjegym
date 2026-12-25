// Personal, descriptive time-series analysis. No readiness score, causal inference,
// extrapolated tissue recovery, or session matching across sources.
import {daysBefore} from './lifePerformance.js'
import {anatomyForExercise,canUseWorkoutAnatomy,documentedExerciseRows,workoutAnatomyExercises} from './anatomicalIntelligence.js'
import {recoveryPatternKeys} from './recoveryExposure.js'
import {mechanicalKeys} from './recoveryMechanicalExposure.js'

const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const knownKinds=new Set(['running','cycling','rowing','swimming','strength','fitness','walking','mobility','other'])
const trainingKinds=new Set(['running','cycling','rowing','swimming','strength','fitness'])
const metrics={
 hrvMs:[1,300,'hrv'],restingBpm:[20,250,'summary'],stress:[0,100,'summary'],sleepSeconds:[0,86400,'sleep'],steps:[0,200000,'steps']
}
const labels={shoulders:'Skuldermuskulatur',overhead:'Arbeid over hovudet',press:'Press',pull:'Trekk og grep',kneeHip:'Kne og hofte',posterior:'Hoftebøy / -strekk',impact:'Løp, hopp og landing',hanging:'Heng og hengande trekk',armSupport:'Armstøtte og kroppspress'}
const shoulderMuscles=new Set(['front_deltoids','side_deltoids','rear_deltoids','rotator_cuff'])
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null
const stats=(rows,keys=Object.keys(metrics))=>Object.fromEntries(keys.map(k=>{
 const values=rows.map(r=>r[k]).filter(Number.isFinite)
 return [k,{mean:mean(values),n:values.length}]
}))
const sufficient=(s,min=4)=>s?.n>=min
function classification(name){
 const p=anatomyForExercise(name),keys=new Set([...recoveryPatternKeys(name),...mechanicalKeys(name)])
 if(p&&p.mode!=='mobility'&&[...p.primary,...p.secondary].some(m=>shoulderMuscles.has(m)))keys.add('shoulders')
 return [...keys].filter(k=>Object.hasOwn(labels,k))
}

export function recoveryPatternAnalysis({today,span=28,history=null,windows=[]}={}){
 if(!validDate(today)||![28,56].includes(span))return null
 const start=daysBefore(today,span-1)
 const rows=Array.from({length:span},(_,i)=>({date:daysBefore(today,span-1-i),gg:0,garmin:0,garminTraining:false,garminComplete:false,garminMinutes:0,activityUnknown:false,hrvMs:null,restingBpm:null,stress:null,sleepSeconds:null,steps:null,exposure:{}}))
 const byDate=new Map(rows.map(r=>[r.date,r]))
 const seen=new Set(),ggKnown=Array.isArray(history?.logs)
 let ggComplete=ggKnown&&history.partial!==true,eligible=0,localPartial=!ggComplete
 // Exact same evidence boundary as existing muscle and mechanical views.
 if(ggKnown)for(const log of history.logs){
  if(!validDate(log?.workout_date)||!log?.id){ggComplete=false;localPartial=true;continue}
  const row=byDate.get(log.workout_date)
  if(!row||seen.has(log.id))continue
  seen.add(log.id);row.gg++
  if(!canUseWorkoutAnatomy(log)){localPartial=true;continue}
  const exerciseRows=workoutAnatomyExercises(log).filter(ex=>ex&&!ex.is_rest)
  const evidence=documentedExerciseRows(exerciseRows)
  if(!evidence.length){localPartial=true;continue}
  if(exerciseRows.some(ex=>!documentedExerciseRows([ex]).length))localPartial=true
  eligible++
  for(const name of new Set(evidence.map(e=>e.exerciseName))){
   const keys=classification(name)
   if(!anatomyForExercise(name)&&!keys.length)localPartial=true
   for(const key of keys){if(!row.exposure[key])row.exposure[key]=new Set();row.exposure[key].add(name)}
  }
 }
 // Only exact, non-overlapping 28-day windows; each source's quality applies
 // just to its own dates. Unknown categories never create a confirmed absence.
 const usedWindows=new Set();let activityWindows=0
 for(const window of Array.isArray(windows)?windows:[]){
  const w=window?.result
  if(w?.status!=='read-only'||!validDate(window.start)||!validDate(window.end)||window.start!==daysBefore(window.end,27)||window.start<start||![today,daysBefore(today,28)].includes(window.end)||usedWindows.has(window.end))continue
  usedWindows.add(window.end)
  const scope=rows.filter(r=>r.date>=window.start&&r.date<=window.end)
  const inRange=d=>validDate(d)&&d>=window.start&&d<=window.end
  const samples=new Map()
  for(const item of Array.isArray(w.days)?w.days:[]){
   if(!inRange(item?.date))continue
   if(!samples.has(item.date))samples.set(item.date,[])
   samples.get(item.date).push(item)
  }
  for(const row of scope)for(const [key,[min,max,source]] of Object.entries(metrics)){
   // Today's daily stress and step totals are incomplete; nightly HRV/sleep remain useful.
   if(!['available','partial'].includes(w.sources?.[source])||row.date===today&&['stress','steps'].includes(key))continue
   const valid=[...new Set((samples.get(row.date)||[]).map(x=>x[key]).filter(v=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max))]
   if(valid.length===1)row[key]=valid[0]
  }
  if(!['available','partial'].includes(w.sources?.activities)||!Array.isArray(w.activities))continue
  activityWindows++
  let complete=w.sources.activities==='available'&&w.activities.length<50
  for(const a of w.activities.slice(0,50)){
   if(!inRange(a?.date)||!knownKinds.has(a.kind)||typeof a.durationSeconds!=='number'||!Number.isFinite(a.durationSeconds)||a.durationSeconds<1||a.durationSeconds>86400){complete=false;continue}
   const row=byDate.get(a.date);row.garmin++
   if(a.kind==='other'){row.activityUnknown=true;complete=false}
   if(trainingKinds.has(a.kind)){row.kinds=[...new Set([...(row.kinds||[]),a.kind])];row.garminTraining=true;row.garminMinutes+=a.durationSeconds/60}
  }
  for(const row of scope)row.garminComplete=complete
 }
 for(const row of rows){
  row.training=row.gg>0||row.garminTraining?true:ggComplete&&row.garminComplete&&!row.activityUnknown?false:null
  for(const key of Object.keys(row.exposure))row.exposure[key]=[...row.exposure[key]].sort((a,b)=>a.localeCompare(b,'nn'))
 }
 const weeks=[]
 for(let i=0;i<span;i+=7){
  const days=rows.slice(i,i+7)
  weeks.push({start:days[0].date,end:days[6].date,trainingDays:days.filter(r=>r.training===true).length,unknownDays:days.filter(r=>r.training===null).length,ggDays:ggKnown?days.filter(r=>r.gg>0).length:null,garminDays:days.filter(r=>r.garminTraining).length,metrics:stats(days)})
 }
 const prior14=rows.slice(-28,-14),recent14=rows.slice(-14)
 const periodSummary=sample=>({start:sample[0].date,end:sample.at(-1).date,trainingDays:sample.filter(r=>r.training===true).length,unknownDays:sample.filter(r=>r.training===null).length,metrics:stats(sample)})
 const comparison={prior:periodSummary(prior14),recent:periodSummary(recent14)}
 const streaks=[];let run=[]
 for(const row of rows){
  if(row.training===true)run.push(row)
  else if(run.length){streaks.push(run);run=[]}
 }
 if(run.length)streaks.push(run)
 const longest=streaks.sort((a,b)=>b.length-a.length||b[0].date.localeCompare(a[0].date))[0]||[]
 const streak=longest.length?{start:longest[0].date,end:longest.at(-1).date,days:longest.length,metrics:stats(longest)}:null
 const priorTraining=[],priorNoRecorded=[]
 for(let i=2;i<rows.length;i++){
  // Date of nightly HRV / sleep is morning ending date. Only prior dates are used.
  if(rows[i-1].training===true&&rows[i-2].training===true)priorTraining.push(rows[i])
  if(rows[i-1].training===false&&rows[i-2].training===false)priorNoRecorded.push(rows[i])
 }
 const nextMorning={trained:stats(priorTraining,['hrvMs','restingBpm','sleepSeconds']),notRecorded:stats(priorNoRecorded,['hrvMs','restingBpm','sleepSeconds']),trainedDays:priorTraining.length,notRecordedDays:priorNoRecorded.length}
 const sleepBands=[['Under 6 t',0,21600],['6–7 t',21600,25200],['7–8 t',25200,28800],['8 t eller meir',28800,86401]].map(([label,min,max])=>{
  const sample=rows.filter(r=>Number.isFinite(r.sleepSeconds)&&r.sleepSeconds>=min&&r.sleepSeconds<max)
  return {label,n:sample.length,metrics:stats(sample,['hrvMs','restingBpm'])}
 })
 const sleepShort=stats(rows.filter(r=>Number.isFinite(r.sleepSeconds)&&r.sleepSeconds<21600),['hrvMs','restingBpm'])
 const sleepLong=stats(rows.filter(r=>Number.isFinite(r.sleepSeconds)&&r.sleepSeconds>=25200),['hrvMs','restingBpm'])
 const sleepComparison=sufficient(sleepShort.hrvMs)&&sufficient(sleepLong.hrvMs)?{short:sleepShort.hrvMs,long:sleepLong.hrvMs}:null
 const exposures=Object.entries(labels).flatMap(([key,label])=>{
  const evidence=rows.filter(r=>r.exposure[key]?.length).map(r=>({date:r.date,names:r.exposure[key]}))
  if(!evidence.length)return []
  return [{key,label,days:evidence.length,recentDays:evidence.filter(r=>r.date>=daysBefore(today,6)).length,evidence}]
 }).sort((a,b)=>b.recentDays-a.recentDays||b.days-a.days||a.label.localeCompare(b.label,'nn'))
 return {start,end:today,span,rows,weeks,comparison,streak,nextMorning,sleepBands,sleepComparison,exposures,
  coverage:{metrics:stats(rows),ggLogs:ggKnown?seen.size:null,eligible,localPartial,ggComplete,garminActivities:activityWindows?rows.reduce((n,r)=>n+r.garmin,0):null,garminWindows:usedWindows.size,activityCompleteDays:rows.filter(r=>r.garminComplete).length,trainingDays:rows.filter(r=>r.training===true).length,unknownDays:rows.filter(r=>r.training===null).length}}
}
