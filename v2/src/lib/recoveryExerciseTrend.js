// Recorded strength/power exercise volume, never a fatigue or tissue score.
// Each day is one observation. Compare the latest day in the past week to
// earlier training days (days 8–28), rather than comparing dissimilar lifts.
import {daysBefore} from './lifePerformance.js'
import {canUseWorkoutAnatomy,workoutAnatomyExercises,muscleWorkSummary} from './anatomicalIntelligence.js'
import {canonicalMuscleName} from './exerciseMuscleProfiles.js'

const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const median=xs=>{const a=[...xs].sort((x,y)=>x-y),m=Math.floor(a.length/2);return a.length%2?a[m]:(a[m-1]+a[m])/2}
const metric=(days,latest,key,usable)=>{
 if(!usable(latest)||days.length<3||!days.every(usable))return null
 const values=days.map(d=>d[key]),reference=median(values),value=latest[key]
 if(!Number.isFinite(reference)||!Number.isFinite(value)||reference<=0)return null
 // Provisional descriptive flag, not an injury threshold. Require both 30%
 // over the historical median AND above the recorded historical maximum.
 return {value,reference,previousMax:Math.max(...values),aboveUsual:value>=reference*1.3&&value>Math.max(...values)}
}
export function recoveryExerciseTrend(logs,{today,partial=false}={}){
 if(!validDate(today)||!Array.isArray(logs))return {status:'unavailable',trends:[],higher:[]}
 if(partial)return {status:'partial',trends:[],higher:[]}
 const grouped=new Map(),seen=new Set(),uncertainDates=new Map(),from=daysBefore(today,27),recentFrom=daysBefore(today,6)
 for(const log of logs){
  const date=log?.workout_date
  if(!log?.id||seen.has(log.id)||!validDate(date)||date<from||date>today)continue
  seen.add(log.id)
  if(!canUseWorkoutAnatomy(log))continue
  const exercises=workoutAnatomyExercises(log)
  const uncertain=new Set()
  for(const ex of exercises){
   const name=ex?.exercise_name||ex?.name
   if(!name||ex.is_rest)continue
   const sets=ex.workout_sets??ex.sets??[]
   if(sets.some(s=>s&&s.flow_status!=='skipped'&&(
    ['partial','failed','unverified'].includes(s.flow_status)||['partial','failed'].includes(s.complex_status)||
    s.planned_fields?.includes('reps')||s.reps==null||!Number.isSafeInteger(Number(s.reps))||Number(s.reps)<=0
   )))uncertain.add(canonicalMuscleName(name))
  }
  for(const key of uncertain){if(!uncertainDates.has(key))uncertainDates.set(key,new Set());uncertainDates.get(key).add(date)}
  for(const r of muscleWorkSummary(exercises).exerciseRows){
   if(!['strength','power','mixed'].includes(r.mode))continue
   const key=canonicalMuscleName(r.name)
   if(!grouped.has(key))grouped.set(key,{key,name:r.name,dates:new Map()})
   const dates=grouped.get(key).dates
   if(!dates.has(date))dates.set(date,{date,reps:0,repSets:0,kgReps:0,loadedSets:0,incomplete:false})
   const day=dates.get(date)
   day.reps+=r.reps;day.repSets+=r.repSets;day.kgReps+=r.loggedKgReps;day.loadedSets+=r.loadedSets
   // A score-only/complex occurrence can show exposure but cannot quantify it.
   day.incomplete||=uncertain.has(key)||r.confirmedOnly>0||r.complexOccurrences>0||r.timedSets>0||r.repSets===0
  }
 }
 const trends=[]
 for(const {key,name,dates} of grouped.values()){
  const days=[...dates.values()].sort((a,b)=>a.date.localeCompare(b.date))
  const latest=days.at(-1)
  if(latest.date<recentFrom)continue
  const previous=days.filter(d=>d.date<recentFrom)
  if(previous.length<3)continue
  if(uncertainDates.get(key)?.size)continue
  const known=d=>!d.incomplete&&d.repSets>0
  const kg=metric(previous,latest,'kgReps',d=>known(d)&&d.loadedSets===d.repSets)
  const reps=metric(previous,latest,'reps',known)
  if(kg||reps)trends.push({key,name,date:latest.date,baselineDays:previous.length,kg,reps})
 }
 // Prefer complete external-weight volume; never interpret repetitions alone
 // as greater mechanical stress when a fully recorded weight metric disagrees.
 const higher=trends.filter(t=>t.kg?t.kg.aboveUsual:t.reps?.aboveUsual)
 return {status:trends.length?'available':'insufficient',trends,higher}
}
