import {historicalPlan} from './memberWodHistory.js'
import {exerciseMuscleProfile,DETAILED_MUSCLE_LABELS,canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {isIndividualPerformance,isPersonalExercisePerformance} from './performanceEvidence.js'
import {reportRepTotals,deathByConfirmedTotals} from './workoutDetail.js'
import {sharedBuyInReceipt} from './watchAfterEntry.js'
// One exercise classification catalogue; history adapts its group identifiers only.
const keyMap=Object.freeze({"chest":"chest","frontDelts":"front_deltoids","sideDelts":"side_deltoids","rearDelts":"rear_deltoids","triceps":"triceps","biceps":"biceps","forearms":"forearms","lats":"lats","upperBack":"upper_back","lowerBack":"spinal_erectors","abs":"abdominals","obliques":"obliques","glutes":"glutes","quads":"quadriceps","hamstrings":"hamstrings","adductors":"adductors","calves":"calves","abductors":"abductors","hipFlexors":"hip_flexors","rotatorCuff":"rotator_cuff"})
export const MUSCLES=Object.freeze(Object.values(keyMap))
const normalize=value=>String(value??'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
const cache=new WeakMap()
export function anatomyForExercise(name){
 const profile=exerciseMuscleProfile(name)
 if(!profile||!Array.isArray(profile.primary))return null
 if(cache.has(profile))return cache.get(profile)
 const used=new Set()
 const translate=keys=>Object.freeze((keys||[]).map(k=>keyMap[k]).filter(k=>k&&!used.has(k)&&(used.add(k),true)))
 const result=Object.freeze({primary:translate(profile.primary),secondary:translate(profile.secondary),stabilizing:translate(profile.stabilizers),mobility:translate(profile.mobilityTargets),mode:profile.mode,reviewStatus:'provisional'})
 cache.set(profile,result)
 return result
}
// Role counts are descriptive, not a physiological load or recovery score.
export function summarizeMuscleExposure(rows){
 const roles=Object.fromEntries(MUSCLES.map(m=>[m,{primary:0,secondary:0,stabilizing:0,mobility:0}]))
 const unclassified=new Set()
 let classifiedSets=0,unclassifiedSets=0
 for(const row of rows??[]){
  if(row?.completed!==true)continue
  const profile=anatomyForExercise(row.exerciseName)
  if(!profile){unclassified.add(String(row.exerciseName??'Ukjend'));unclassifiedSets++;continue}
  classifiedSets++
  for(const role of ['primary','secondary','stabilizing','mobility'])for(const muscle of profile[role])roles[muscle][role]++
 }
 return {roles,classifiedSets,unclassifiedSets,unclassified:[...unclassified],metric:'documented-sets-by-muscle-role',reviewStatus:'provisional'}
}

export const MUSCLE_LABELS=Object.freeze(Object.fromEntries(Object.entries(keyMap).map(([key,id])=>[id,DETAILED_MUSCLE_LABELS[key]])))
// Only explicit positive performed reps or duration constitute evidence here.
// A prescribed weight, empty set or aggregate WOD score does not establish exercise completion.
export function documentedExerciseRows(exercises){
 const positive=v=>(typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>0
 return (exercises??[]).flatMap(exercise=>{
  if(!exercise||exercise.is_rest)return []
  const name=exercise.exercise_name||exercise.name
  if(!name)return []
  const sets=exercise.workout_sets??exercise.sets??[]
  // Only explicitly completed complex cycles prove the constituent movements.
  // Do not infer any individual movement from a failed or partial cycle.
  if(exercise.is_complex&&exercise.complex_family==='custom'){
   const movements=(exercise.complex_steps||[]).map(s=>s.name||s.exercise_name).filter(Boolean)
   return sets.filter(s=>s?.complex_status==='complete'&&!negative(s)&&positive(s.reps)&&Number.isSafeInteger(Number(s.reps))&&!s.planned_fields?.includes('reps')).flatMap(()=>movements.map(exerciseName=>({exerciseName,completed:true,evidenceKind:'complex'})))
  }
  const performed=sets.filter(set=>set&&!negative(set)&&(positive(set.reps)&&Number.isSafeInteger(Number(set.reps))&&!set.planned_fields?.includes('reps')||positive(set.time_seconds)&&!set.planned_fields?.includes('time_seconds')))
  if(performed.length)return performed.map(()=>({exerciseName:name,completed:true,evidenceKind:'measured'}))
  if(sets.length&&sets.every(negative))return []
  if([exercise.meters,exercise.calories,exercise.work_seconds].some(positive)||positive(exercise.erg_attempt?.meters)&&positive(exercise.erg_attempt?.seconds))return [{exerciseName:name,completed:true,evidenceKind:'measured'}]
  // A named exercise-level confirmation is evidence of occurrence, not reps or load.
  const confirmed=sets.filter(s=>s?.flow_status==='done'&&!negative(s)).map(()=>({exerciseName:name,completed:true,evidenceKind:'confirmed'}))
  return confirmed.length?confirmed:exercise.anatomy_score_confirmed===true&&!sets.some(s=>['skipped','partial','failed','unverified'].includes(s?.flow_status)||['partial','failed'].includes(s?.complex_status))?[{exerciseName:name,completed:true,evidenceKind:'score'}]:[]
 })
}
// Planned movement occurrences, not performed sets or estimated muscle load.
export function plannedAnatomyRows(items=[]){
 return items.flatMap(item=>{
  if(item?.is_rest)return []
  const name=typeof item==='string'?item:item?.exercise_name||item?.name
  if(!name||/^(pause|rest)$/i.test(name))return []
  const movements=Array.isArray(item?.complex_steps)&&item.complex_steps.length?item.complex_steps.map(s=>s.name||s.exercise_name):[name]
  return movements.filter(Boolean).map(exerciseName=>({exerciseName,completed:true}))
 })
}
export function muscleExerciseEvidence(rows){
 const groups=new Map()
 for(const row of rows??[]){
  if(row.completed!==true)continue
  const profile=anatomyForExercise(row.exerciseName)
  if(!profile)continue
  for(const role of ['primary','secondary','stabilizing','mobility'])for(const muscle of profile[role]){
   if(!groups.has(muscle))groups.set(muscle,{primary:new Set(),secondary:new Set(),stabilizing:new Set(),mobility:new Set()})
   groups.get(muscle)[role].add(row.exerciseName)
  }
 }
 return groups
}

// Calendar-day window in the device's local time, not a UTC rolling interval.
// Team results cannot establish an individual member's muscle exposure.
export function historyAnatomyExercises(logs,days=7,now=new Date()){
 const end=new Date(now),start=new Date(now)
 if(![7,14,30].includes(days)||!Number.isFinite(end.getTime()))return []
 start.setDate(start.getDate()-days+1)
 const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 const seen=new Set()
 return (logs||[]).flatMap(log=>{
  const date=log.workout_date
  if(!date||date<iso(start)||date>iso(end)||log.id&&seen.has(log.id))return []
  if(log.id)seen.add(log.id)
  return workoutAnatomyExercises(log)
 })
}

// Individual evidence, including explicitly recorded own work in the supported shared Buy-in format.
// A team round score by itself never establishes personal movement.
export function sharedPersonalAnatomy(log={}){
 const d=log.result_data||{}
 return !!sharedBuyInReceipt(d)&&Number.isFinite(d.shared_cap_seconds)&&d.shared_cap_seconds>0&&!d.samspel&&!d.samspel_blocks?.length&&!d.synchron_result
}
export function canUseWorkoutAnatomy(log={}){
 const d=log.result_data||{}
 return sharedPersonalAnatomy(log)||d.team_score!==true&&d.score_scope!=='team'&&(isIndividualPerformance(log)||isPersonalExercisePerformance(log))
}
const nameOf=x=>normalize(x?.exercise_name||x?.name)
const negative=s=>['skipped','failed','partial','unverified'].includes(s?.flow_status)||['partial','failed'].includes(s?.complex_status)
function mergeAnatomyRow(ex,snapshot){
 if(!snapshot)return ex
 const actual=ex.workout_sets??ex.sets??[],old=Array.isArray(snapshot.sets)?snapshot.sets:[]
 const numbered=old.some(s=>s?.set_number!=null)
 const same=(a,b)=>a==null&&b==null||a!=null&&b!=null&&Number(a)===Number(b)
 const sets=actual.map((set,k)=>{
  const n=Number(set.set_number)||k+1
  const matches=numbered?old.filter(s=>Number(s.set_number)===n):old[n-1]?[old[n-1]]:[]
  if(matches.length>1)return {...set,flow_status:'unverified'}
  const prev=matches[0]
  if(negative(set))return set
  if(negative(prev))return {...set,flow_status:prev.flow_status??set.flow_status,complex_status:prev.complex_status??set.complex_status}
  if(!prev||!same(set.reps,prev.reps)||!same(set.time_seconds,prev.time_seconds))return set
  return {...set,flow_status:prev.flow_status??set.flow_status,complex_status:prev.complex_status??set.complex_status,...(same(set.load_kg,prev.load_kg)&&prev.rir!=null?{rir:prev.rir}:{}),...(Array.isArray(prev.planned_fields)?{planned_fields:[...new Set([...(set.planned_fields||[]),...prev.planned_fields.filter(field=>same(set[field],prev[field]))])]}:{})}
 })
 return {...ex,block_id:snapshot.block_id??ex.block_id,is_complex:!!snapshot.is_complex,complex_family:snapshot.complex_family,complex_steps:snapshot.complex_steps,side_mode:ex.side_mode??snapshot.side_mode,workout_sets:sets,meters:ex.meters??snapshot.meters,calories:ex.calories??snapshot.calories,work_seconds:ex.work_seconds??snapshot.work_seconds,erg_attempt:snapshot.erg_attempt}
}
function scoreEvidence(log,rows){
 const d=log.result_data||{}
 if(!isIndividualPerformance(log)||d.team_score===true||d.score_scope==='team')return rows
 const parts=Array.isArray(d.report_parts)&&d.report_parts.length?d.report_parts:d.wod_engine?.blocks||[]
 const scores=Array.isArray(d.block_summary)?d.block_summary:[]
 const result=[...rows]
 for(const part of parts){
  if(!part?.id||part.samspel||part.warm||part.purpose==='prep'||parts.filter(p=>p.id===part.id).length!==1)continue
  const found=scores.filter(s=>s.id===part.id)
  const flow=(d.flow_completion||[]).find(s=>s.id===part.id)
  if(flow&&['skipped','failed'].includes(flow.status)||found.length>1)continue
  const score=found[0]||(parts.length===1&&['AMRAP','For Time','Death By'].includes(log.format)&&log.score_rounds!=null&&log.score_reps!=null?{roundsCompleted:Number(log.score_rounds),extra_reps:Number(log.score_reps)}:null)
  if(!score||score.samspel||score.scoreMode&&score.scoreMode!=='auto')continue
  const roundBased=['AMRAP','For Time','Couplet','Triplet'].includes(part.format)
  const totals=part.format==='Death By'?deathByConfirmedTotals(part,score,part.ladder??(part.ladderStart!=null&&part.ladderStep!=null?{start:part.ladderStart,step:part.ladderStep}:null)):roundBased?reportRepTotals(part,score,d.prescription_level):null
  for(const t of totals||[]){
   if(!t.name||!Number.isSafeInteger(t.reps)||t.reps<=0)continue
   const matching=result.filter(ex=>nameOf(ex)===normalize(t.name)&&(ex.block_id===part.id||parts.length===1&&!ex.block_id))
   if(matching.length===1){
    const ex=matching[0],sets=ex.workout_sets??ex.sets??[]
    if(!documentedExerciseRows([ex]).length&&!sets.some(negative))result[result.indexOf(ex)]={...ex,anatomy_score_confirmed:true}
   }else if(!matching.length&&!result.some(ex=>nameOf(ex)===normalize(t.name)&&!ex.block_id)){
    result.push({exercise_name:t.name,block_id:part.id,anatomy_score_confirmed:true})
   }
  }
 }
 return result
}
// Merge saved metadata across ALL blocks; match by original position or unique name,
// never attach a different exercise's prescription after a correction.
export function workoutAnatomyExercises(log={}){
 const data=log.result_data||{},shared=sharedPersonalAnatomy(log)
 if(!canUseWorkoutAnatomy(log))return []
 const recorded=log.workout_exercises?.length?log.workout_exercises:log.exercises||[],snapshots=Array.isArray(data.exercise_results)?data.exercise_results:[]
 const sorted=[...recorded].sort((a,b)=>(a.sort_order??0)-(b.sort_order??0))
 let rows=sorted.length?sorted.map((ex,i)=>{
  const pos=Number.isInteger(ex.sort_order)&&ex.sort_order>0?ex.sort_order-1:i
  const candidate=snapshots[pos]
  const matches=snapshots.filter(s=>nameOf(s)===nameOf(ex))
  const snapshot=candidate&&nameOf(candidate)===nameOf(ex)?candidate:matches.length===1&&sorted.filter(s=>nameOf(s)===nameOf(ex)).length===1?matches[0]:null
  return mergeAnatomyRow(ex,snapshot)
 }):snapshots
 if(shared){
  const receipt=sharedBuyInReceipt(data)
  // The shared distance field is NOT individual evidence. Only explicit personal meters.
  rows=rows.map(ex=>ex.block_id===receipt.block_id?{...ex,meters:receipt.personal_meters,calories:null,work_seconds:null,erg_attempt:null,sets:[],workout_sets:[]}:ex)
  // Older watch receipts may not store a measured exercise row for the Buy-in.
  if(receipt.personal_meters>0&&!rows.some(ex=>ex.block_id===receipt.block_id)){
   const parts=data.report_parts||data.wod_engine?.blocks||[]
   const part=parts.find(p=>p.id===receipt.block_id),items=(part?.items||[]).filter(i=>!i.is_rest)
   if(items.length===1&&nameOf(items[0]))rows=[...rows,{exercise_name:items[0].exercise_name||items[0].name,block_id:receipt.block_id,meters:receipt.personal_meters}]
  }
  return rows
 }
 return scoreEvidence(log,rows)
}


// Documented exercise dose, in separate units. No allocation of external load to muscle,
// no conversion between cardio minutes and strength sets, no guessed repetitions or RIR.
const numberOrNull=v=>(typeof v==='number'||typeof v==='string')&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0?Number(v):null
export function muscleWorkSummary(exercises=[]){
 const groups=new Map(),unknown=new Set()
 const get=(name,profile)=>{const key=canonicalMuscleName(name);if(!groups.has(key))groups.set(key,{name,mode:profile.mode,primary:profile.primary,secondary:profile.secondary,stabilizing:profile.stabilizing,sets:0,reps:0,repSets:0,timedSets:0,loadedSets:0,loggedKgReps:0,seconds:0,meters:0,calories:0,rirCount:0,rirSum:0,confirmedOnly:0,complexOccurrences:0});return groups.get(key)}
 for(const ex of exercises){
  const rows=documentedExerciseRows([ex]);if(!rows.length)continue
  // Completed custom complex components establish occurrence only. Do not allocate
  // the cycle's load or time to every movement.
  if(ex.is_complex&&ex.complex_family==='custom'){
   for(const row of rows){const p=anatomyForExercise(row.exerciseName);if(!p){unknown.add(row.exerciseName);continue}get(row.exerciseName,p).complexOccurrences++}
   continue
  }
  const name=ex.exercise_name||ex.name,profile=anatomyForExercise(name);if(!profile){unknown.add(name);continue}
  const group=get(name,profile),sets=ex.workout_sets??ex.sets??[]
  for(const set of sets){
   if(!set||negative(set))continue
   const reps=numberOrNull(set.reps),seconds=numberOrNull(set.time_seconds),kg=numberOrNull(set.load_kg),rir=numberOrNull(set.rir)
   const hasReps=Number.isSafeInteger(reps)&&reps>0&&!set.planned_fields?.includes('reps')
   const hasTime=seconds!==null&&seconds>0&&!set.planned_fields?.includes('time_seconds')
   if(!hasReps&&!hasTime){if(set.flow_status==='done')group.confirmedOnly++;continue}
   group.sets++
   if(hasReps){group.repSets++;group.reps+=reps;if(kg!==null&&!set.planned_fields?.includes('load_kg')&&['strength','power','mixed'].includes(profile.mode)){group.loadedSets++;group.loggedKgReps+=kg*reps}}
   if(hasTime){group.timedSets++;group.seconds+=seconds}
   if(hasReps&&!set.planned_fields?.includes('rir')&&rir!==null&&rir<=10&&Number.isInteger(rir)&&['strength','power'].includes(profile.mode)){group.rirCount++;group.rirSum+=rir}
  }
  // Prefer exercise total over sum of time entries only when none was measured.
  if(!sets.some(s=>s&&!negative(s)&&numberOrNull(s.time_seconds)>0&&!s.planned_fields?.includes('time_seconds')))group.seconds+=numberOrNull(ex.work_seconds)??numberOrNull(ex.erg_attempt?.seconds)??0
  group.meters+=numberOrNull(ex.meters)??numberOrNull(ex.erg_attempt?.meters)??0
  group.calories+=numberOrNull(ex.calories)??0
  if(rows.some(r=>r.evidenceKind==='score'))group.confirmedOnly++
 }
 const exerciseRows=[...groups.values()]
 const primarySets=Object.fromEntries(MUSCLES.map(m=>[m,0])),secondarySets=Object.fromEntries(MUSCLES.map(m=>[m,0]))
 for(const row of exerciseRows)if(['strength','power'].includes(row.mode)){
  for(const m of row.primary)primarySets[m]+=row.repSets
  for(const m of row.secondary)secondarySets[m]+=row.repSets
 }
 return {exerciseRows,primarySets,secondarySets,unknown:[...unknown]}
}

export function workoutAnatomyPlanItems(log={}){
 const saved=historicalPlan(log)
 return {items:saved.parts.flatMap(part=>part.items||[]),source:saved.source}
}
