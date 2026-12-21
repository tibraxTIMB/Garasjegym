// Descriptive exposure only. Never interprets days as biological recovery,
// estimates tissue damage, or converts exercise names into training dose.
import {daysBefore} from './lifePerformance.js'
import {anatomyForExercise,canUseWorkoutAnatomy,documentedExerciseRows,workoutAnatomyExercises} from './anatomicalIntelligence.js'
import {movementPatterns} from './trainingDistribution.js'
import {canonicalMuscleName} from './exerciseMuscleProfiles.js'

const muscleGroups={
 shoulders:['Skuldermuskulatur',['front_deltoids','side_deltoids','rear_deltoids','rotator_cuff']],
 legs:['Lår og sete',['quadriceps','hamstrings','glutes','adductors','abductors']],
 back:['Ryggmuskulatur',['spinal_erectors','lats','upper_back']],
 chestArms:['Bryst og armar',['chest','triceps','biceps','forearms']],
 trunk:['Kjernemuskulatur',['abdominals','obliques','hip_flexors']],
 calves:['Leggar',['calves']]
}
const patternGroups={
 press:['Press / skuldre',['horizontalPush','verticalPush']],
 kneeHip:['Kne- og hoftearbeid',['squat','unilateral']],
 posterior:['Hoftebøy / hoftestrekk',['hinge']],
 impact:['Hopp og landing',['jump']],
 pull:['Trekk og grep',['horizontalPull','verticalPull','grip','carry']],
 technical:['Olympiske løft / variantar',['olympic']],
 conditioning:['Kondisjonsarbeid',['conditioning','erg']]
}
// Exact exercise exceptions; the catalogue may classify overhead holds as squat
// or carry, not as a press. They are shoulder exposure, not tendon dose.
const shoulderSupport=new Set(['overhead squat','snatch','power snatch','hang power snatch','hang squat snatch','squat snatch','high hang snatch','muscle snatch','tall snatch','snatch balance','dumbbell snatch','kettlebell snatch','plate overhead carry','plate overhead lunge','medicine ball overhead lunge','kettlebell overhead march','burpee','burpee over dumbbell','burpee over barbell','lateral burpee over barbell','bar facing burpee over barbell'])
const impactRun=new Set(['shuttle run','run','running','jogging','løping'])
export function recoveryPatternKeys(name){
 const anatomy=anatomyForExercise(name)
 if(anatomy?.mode==='mobility')return []
 const motion=movementPatterns(name),canonical=canonicalMuscleName(name)
 return Object.entries(patternGroups).filter(([key,[,ids]])=>ids.some(id=>motion.includes(id))||key==='press'&&shoulderSupport.has(canonical)||key==='impact'&&impactRun.has(canonical)).map(([key])=>key)
}
export function plannedExposureOverlap(exercises,history,{today,partial=false}={}){
 const exposure=recoveryExposure(history,{today,partial})
 if(exposure.status!=='available')return {status:'unavailable',matches:[],partial:true}
 const byKey=new Map()
 for(const item of exercises||[]){
  if(!item||item.is_rest)continue
  const names=item.is_complex&&Array.isArray(item.complex_steps)&&item.complex_steps.length?item.complex_steps.map(s=>s.name||s.exercise_name).filter(Boolean):[item.name||item.exercise_name].filter(Boolean)
  for(const name of names)for(const key of recoveryPatternKeys(name)){if(!byKey.has(key))byKey.set(key,new Set());byKey.get(key).add(name)}
 }
 const matches=exposure.patterns.filter(p=>p.days3>=2&&p.days7>=3&&byKey.has(p.key)).map(p=>({...p,plannedNames:[...byKey.get(p.key)]}))
 return {status:'available',matches,partial:exposure.partial,recordedDays:exposure.recordedDays}
}
function groupMap(groups){return Object.fromEntries(Object.entries(groups).map(([key,[label]])=>[key,{key,label,dates:new Set(),names:new Set()}]))}
function record(group,date,name){group.dates.add(date);group.names.add(name)}
function summarize(groups,today){
 return Object.values(groups).map(({key,label,dates,names})=>{
  const ordered=[...dates].sort(),days3=ordered.filter(d=>d>=daysBefore(today,2)).length,days7=ordered.filter(d=>d>=daysBefore(today,6)).length
  return {key,label,days3,days7,lastDate:ordered.at(-1)??null,names:[...names].sort((a,b)=>a.localeCompare(b,'nn'))}
 }).filter(g=>g.days7>0).sort((a,b)=>b.days3-a.days3||b.days7-a.days7||a.label.localeCompare(b.label,'nn'))
}
// Each workout must belong to the signed-in member (caller query), and contain
// positive personal exercise evidence. Count distinct calendar days, not sets.
export function recoveryExposure(logs,{today,partial=false}={}){
 if(!today||logs===null||!Array.isArray(logs))return {status:'unavailable',partial:true,muscles:[],patterns:[],recordedDays:null,eligibleDays:null}
 const muscles=groupMap(muscleGroups),patterns=groupMap(patternGroups),seen=new Set(),allDays=new Set(),eligibleDays=new Set(),unknown=new Set()
 let excluded=0,missing=0,partialSessions=0,workouts=0
 for(const log of logs){
  const date=log?.workout_date
  if(typeof date!=='string'||date<daysBefore(today,6)||date>today||!log.id||seen.has(log.id))continue
  seen.add(log.id);allDays.add(date);workouts++
  if(!canUseWorkoutAnatomy(log)){excluded++;continue}
  const rows=workoutAnatomyExercises(log).filter(ex=>ex&&!ex.is_rest)
  const evidence=documentedExerciseRows(rows)
  if(!evidence.length){missing++;continue}
  eligibleDays.add(date)
  if(rows.some(ex=>!documentedExerciseRows([ex]).length))partialSessions++
  for(const name of new Set(evidence.map(r=>r.exerciseName))){
   const anatomy=anatomyForExercise(name),motion=movementPatterns(name),canonical=canonicalMuscleName(name)
   if(anatomy?.mode==='mobility')continue
   if(!anatomy||(!motion.length&&!shoulderSupport.has(canonical)&&!impactRun.has(canonical)))unknown.add(name)
   const roles=[...(anatomy?.primary||[]),...(anatomy?.secondary||[])]
   for(const [key,[,ids]] of Object.entries(muscleGroups))if(ids.some(id=>roles.includes(id)))record(muscles[key],date,name)
   for(const key of recoveryPatternKeys(name))record(patterns[key],date,name)
  }
 }
 const muscleRows=summarize(muscles,today),patternRows=summarize(patterns,today)
 return {status:'available',partial:partial||excluded>0||missing>0||partialSessions>0||unknown.size>0,workouts,recordedDays:allDays.size,eligibleDays:eligibleDays.size,excluded,missing,partialSessions,unknown:[...unknown],muscles:muscleRows,patterns:patternRows,
 repeated:patternRows.filter(p=>p.days3>=2&&p.days7>=3).map(p=>p.label)}
}

