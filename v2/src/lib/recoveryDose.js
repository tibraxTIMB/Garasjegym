import {daysBefore} from './lifePerformance.js'
import {sessionDuration,sessionDurationSource,sessionRpe,perceivedSessionLoad} from './trainingActivity.js'
import {canUseWorkoutAnatomy,workoutAnatomyExercises,muscleWorkSummary} from './anatomicalIntelligence.js'

function period(logs,from,to){
 const seen=new Set()
 const s={count:0,personalCount:0,durationCount:0,manualTimeCount:0,timerCount:0,seconds:0,rpeCount:0,rpeSum:0,effortCount:0,effortSum:0,repSets:0,reps:0,loadedSets:0,kgReps:0,rirCount:0,rirSum:0,exerciseCount:0}
 for(const l of logs){
  if(!l?.id||seen.has(l.id)||typeof l.workout_date!=='string'||l.workout_date<from||l.workout_date>to)continue
  seen.add(l.id);s.count++
  if(!canUseWorkoutAnatomy(l))continue
  s.personalCount++
  const seconds=sessionDuration(l),source=sessionDurationSource(l),rpe=sessionRpe(l),effort=perceivedSessionLoad(l)
  if(seconds!==null){s.durationCount++;s.seconds+=seconds;source==='self-reported'?s.manualTimeCount++:s.timerCount++}
  if(rpe!==null){s.rpeCount++;s.rpeSum+=rpe}
  if(effort!==null){s.effortCount++;s.effortSum+=effort}
  const rows=muscleWorkSummary(workoutAnatomyExercises(l)).exerciseRows.filter(r=>['strength','power','mixed'].includes(r.mode))
  if(rows.some(r=>r.repSets>0))s.exerciseCount++
  for(const r of rows){s.repSets+=r.repSets;s.reps+=r.reps;s.loadedSets+=r.loadedSets;s.kgReps+=r.loggedKgReps;s.rirCount+=r.rirCount;s.rirSum+=r.rirSum}
 }
 return {...s,seconds:s.durationCount?s.seconds:null,rpe:s.rpeCount?s.rpeSum/s.rpeCount:null,effort:s.effortCount?s.effortSum:null,
  reps:s.repSets?s.reps:null,kgReps:s.loadedSets?s.kgReps:null,rir:s.rirCount?s.rirSum/s.rirCount:null}
}
export function recoveryDose(logs,{today,partial=false}={}){
 if(!today||!Array.isArray(logs))return {status:'unavailable'}
 const current=period(logs,daysBefore(today,6),today),prior=period(logs,daysBefore(today,13),daysBefore(today,7))
 // Compare RPE*minutes only if BOTH calendar intervals are non-empty and all
 // recorded workouts have individual, documented RPE + time. No thresholds/risk scores.
 const complete=p=>p.count>0&&p.count===p.effortCount
 const comparable=!partial&&complete(current)&&complete(prior)
 return {status:'available',current,prior,partial,
  effortDifference:comparable?current.effort-prior.effort:null}
}
