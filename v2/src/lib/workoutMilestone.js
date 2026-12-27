import {readAllHistory} from './readAllHistory.js'
import {sessionDuration} from './trainingActivity.js'
import {workoutAnatomyExercises,documentedExerciseRows} from './anatomicalIntelligence.js'
import {canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {muscleProfile,MUSCLE_LABELS} from './muscleProfile.js'
import {isErgExercise} from './exerciseMeasurements.js'
import {isPersonalExercisePerformance,isUsablePerformedSet} from './performanceEvidence.js'

export const interval=25
export const isMilestone=n=>Number.isSafeInteger(n)&&n>0&&n%interval===0
const hits=(map,key,name)=>map.set(key,{name:map.get(key)?.name||name,n:(map.get(key)?.n||0)+1})
const top=map=>[...map.values()].sort((a,b)=>b.n-a.n||a.name.localeCompare(b.name,'nn')).slice(0,3)

function lifted(log,rows){
 if(!isPersonalExercisePerformance(log)||log.result_data?.team_score===true||log.result_data?.score_scope==='team')return 0
 let kg=0
 rows.forEach(ex=>{
  if(isErgExercise(ex)||ex.is_rest||ex.is_complex)return
  for(const set of ex.workout_sets||ex.sets||[]){
   if(set.planned_fields?.some(field=>field==='load_kg'||field==='reps'))continue
   const reps=Number(set.reps),load=Number(set.load_kg)
   if(isUsablePerformedSet(set)&&Number.isSafeInteger(reps)&&reps>0&&Number.isFinite(load)&&load>0)kg+=reps*load
  }
 })
 return kg
}

export function milestoneStats(logs){
 let seconds=0,timed=0,kg=0
 const movements=new Map(),groups=new Map()
 for(const log of logs){
  const duration=sessionDuration(log)
  if(duration){seconds+=duration;timed++}
  const rows=workoutAnatomyExercises(log)
  kg+=lifted(log,rows)
  const once=new Map()
  for(const {exerciseName} of documentedExerciseRows(rows)){
   const name=exerciseName.trim()
   if(name&&!/^(pause|rest)$/i.test(name))once.set(canonicalMuscleName(name),name)
  }
  for(const [key,name] of once)hits(movements,key,name)
  for(const key of muscleProfile([...once.values()]).primary)if(MUSCLE_LABELS[key])hits(groups,key,MUSCLE_LABELS[key])
 }
 return {seconds,timed,kg,exercises:top(movements),muscles:top(groups)}
}

// Same count as the home rank. Only load detailed history on a milestone save.
export async function readMilestone(client,memberId,workoutId,current,seen){
 if(!memberId||!workoutId)return null
 const own=fields=>client.from('workout_logs').select(fields).eq('member_id',memberId)
 const {count,error}=await client.from('workout_logs').select('id',{count:'exact',head:true}).eq('member_id',memberId)
 if(error||!current()||!isMilestone(count)||seen(count))return null
 const fields='id,member_id,format,score_rounds,score_reps,result_data,workout_exercises(exercise_name,sort_order,workout_sets(set_number,reps,load_kg,time_seconds))'
 const {data}=await readAllHistory(()=>own(fields),{pageSize:50,isCurrent:current})
 if(!current()||!data||data.length!==count||data.some(x=>x.member_id!==memberId)||!data.some(x=>x.id===workoutId))return null
 return {count,...milestoneStats(data)}
}
