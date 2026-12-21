// Movement-specific *recorded exposure*, not force, strain, tissue damage,
// recovery time, injury probability or readiness. Exact named movements only.
import {daysBefore} from './lifePerformance.js'
import {anatomyForExercise,canUseWorkoutAnatomy,documentedExerciseRows,workoutAnatomyExercises} from './anatomicalIntelligence.js'
import {canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {movementPatterns} from './trainingDistribution.js'

const lists={
 overhead:['Arbeid over hovudet','strict press|push press|dumbbell push press|kettlebell push press|dumbbell shoulder press|dumbbell arnold press|push jerk|power jerk|split jerk|squat jerk|clean and jerk|thruster|dumbbell thruster|kettlebell thruster|wall ball|wall ball shot|plate squat to overhead|plate thruster|medicine ball thruster|overhead squat|snatch|power snatch|hang power snatch|hang squat snatch|squat snatch|high hang snatch|muscle snatch|tall snatch|snatch balance|dumbbell snatch|kettlebell snatch|plate overhead carry|plate overhead lunge|medicine ball overhead lunge|kettlebell overhead march|handstand push up|plate ground to overhead|medicine ball ground to overhead|kettlebell ground to overhead|barbell ground to overhead|kettlebell clean and press|kettlebell clean squat and press'],
 hanging:['Heng og hengande trekk','dead hang|active hang|flexed arm hang|pull up|strict pull up|chest to bar pull up|chin up|negative pull up|band assisted pull up|scapular pull ups|burpee pull up|toes to bar|hanging knees to chest|hanging straight leg raise|hanging l sit|hanging windshield wipers|hanging knee circles'],
 armSupport:['Armstøtte og kroppspress','push up|trx push up|trx atomic push up|dips bar incline push up|box incline push up|box decline push up|pike push up|box pike push up|handstand push up|dips|negative dips|dips bar support hold|dips bar l sit|dips bar tuck l sit|dips bar knee raise|dips bar leg raise|dips bar supported flutter kicks|plank|trx plank|side plank|bear crawl|mountain climber|trx mountain climber|box elevated mountain climber|burpee|burpee box jump over|burpee over dumbbell|bar facing burpee over barbell|lateral burpee over barbell|burpee over barbell|burpee broad jump|burpee to target'],
 carryGrip:['Grep, hald og bering','farmer carry|farmers carry|farmer s carry|farmer s walk|farmers hold|farmer hold|plate pinch hold|plate pinch carry|kettlebell suitcase carry|kettlebell bottom up hold|dead hang|active hang|flexed arm hang|plate overhead carry|kettlebell overhead march'],
 impact:['Løp, hopp og landing','shuttle run|run|running|jogging|løping|shuttle run box jump|burpee box jump over|burpee broad jump'],
 kneeBend:['Knebøy, utfall og steg','air squat|back squat|front squat|goblet squat|dumbbell front squat|kettlebell front rack squat|box squat|leg press|overhead squat|landmine squat|thruster|dumbbell thruster|kettlebell thruster|wall ball|wall ball shot|walking lunge|reverse lunge|fr reverse lunges|barbell reverse lunge|dumbbell reverse lunge|kettlebell reverse lunge|bulgarian split squat|box step up|weighted box step up|dumbbell step up|step up|wall sit'],
 hipHinge:['Markløft og hoftebøy','deadlift|romanian deadlift|kettlebell deadlift|dumbbell romanian deadlift|good morning|single leg rdl|kettlebell swing|kettlebell single arm swing|kettlebell dead stop swing|clean deadlift|snatch pull|clean pull'],
 holds:['Statisk hald','wall sit|plank|trx plank|side plank|hollow hold|dead hang|active hang|flexed arm hang|dips bar support hold|plate pinch hold|kettlebell bottom up hold|farmers hold|farmer hold|medicine ball squat hold'],
 eccentric:['Eksplisitte negative repetisjonar','negative pull up|negative dips']
}
const profiles=Object.fromEntries(Object.entries(lists).map(([key,[label,names]])=>[key,{label,names:new Set(names.split('|').map(canonicalMuscleName))}]))
export function mechanicalKeys(name){
 if(anatomyForExercise(name)?.mode==='mobility')return []
 const canonical=canonicalMuscleName(name),patterns=movementPatterns(name)
 return Object.keys(profiles).filter(key=>profiles[key].names.has(canonical)||key==='impact'&&patterns.includes('jump'))
}
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const weekOf=(today,date)=>date>=daysBefore(today,6)?0:date>=daysBefore(today,13)?1:date>=daysBefore(today,20)?2:3
const median=a=>[...a].sort((x,y)=>x-y)[1]
// Both current and prior weeks are descriptive: unlogged training is not rest.
// Comparison requires a non-truncated query and individual evidence across all
// four weeks; any ambiguous logged session disables the frequency comparison.
export function recoveryMechanicalExposure(logs,{today,partial=false}={}){
 if(!validDate(today)||!Array.isArray(logs))return {status:'unavailable',profiles:[],higher:[],coverage:null}
 const groups=Object.fromEntries(Object.keys(profiles).map(key=>[key,{weeks:Array.from({length:4},()=>new Set()),recentNames:new Set(),measured:new Set()}]))
 const coverage=Array.from({length:4},()=>new Set()),seen=new Set()
 let incomplete=partial
 for(const log of logs){
  const date=log?.workout_date
  if(!log?.id||seen.has(log.id)||!validDate(date)||date<daysBefore(today,27)||date>today)continue
  seen.add(log.id)
  if(!canUseWorkoutAnatomy(log)){incomplete=true;continue}
  const rows=workoutAnatomyExercises(log).filter(ex=>ex&&!ex.is_rest)
  const evidence=documentedExerciseRows(rows)
  if(!evidence.length){incomplete=true;continue}
  if(rows.some(ex=>!documentedExerciseRows([ex]).length&&!(ex.workout_sets??ex.sets??[]).every(s=>s?.flow_status==='skipped')))incomplete=true
  // Empty sets on an unconfirmed exercise are not a completed/skipped row.
  if(rows.some(ex=>!(ex.workout_sets??ex.sets??[]).length&&!documentedExerciseRows([ex]).length))incomplete=true
  const wi=weekOf(today,date)
  coverage[wi].add(date)
  for(const e of evidence){
   const keys=mechanicalKeys(e.exerciseName)
   if(!keys.length&&!anatomyForExercise(e.exerciseName)&&!movementPatterns(e.exerciseName).length)incomplete=true
   for(const key of keys){
    const group=groups[key]
    group.weeks[wi].add(date)
    if(wi===0){group.recentNames.add(e.exerciseName);if(e.evidenceKind==='measured')group.measured.add(date)}
   }
  }
 }
 const counts=coverage.map(s=>s.size)
 const comparable=!incomplete&&counts.every(n=>n>=2)
 const rows=Object.entries(groups).flatMap(([key,g])=>{
  const days7=g.weeks[0].size
  if(!days7)return []
  const prev=g.weeks.slice(1).map(s=>s.size)
  const baseline=comparable?median(prev):null
  return [{key,label:profiles[key].label,days7,days3:[...g.weeks[0]].filter(d=>d>=daysBefore(today,2)).length,measuredDays:g.measured.size,
   names:[...g.recentNames],recentDates:[...g.weeks[0]].sort(),baselineWeeks:comparable?prev:null,baseline,
   // A descriptive difference of at least two days, beyond all three prior weeks.
   // No physiological cut-off is inferred, and score-only observations alone cannot flag.
   aboveUsual:comparable&&g.measured.size>=2&&days7>=baseline+2&&days7>Math.max(...prev)}]
 }).sort((a,b)=>Number(b.aboveUsual)-Number(a.aboveUsual)||b.days7-a.days7||a.label.localeCompare(b.label,'nn'))
 return {status:incomplete?'partial':comparable?'available':'insufficient',profiles:rows,higher:rows.filter(r=>r.aboveUsual),coverage:counts}
}
