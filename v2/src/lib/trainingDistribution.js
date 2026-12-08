import {MUSCLES,anatomyForExercise,documentedExerciseRows,workoutAnatomyExercises} from './anatomicalIntelligence.js'
import {normalizeExerciseMuscleName} from './exerciseMuscleProfiles.js'
import {isIndividualPerformance} from './performanceEvidence.js'

// Curated exact names only. Unknown variants stay unknown, never guessed by substring.
// Row (ergometer) is not resistance rowing. A movement can belong to several patterns.
const catalogue={
 squat:['air squat','back squat','goblet squat','front squat','dumbbell front squat','kettlebell front rack squat','medicine ball squat','medicine ball bear hug squat','trx assisted squat','sit to stand','leg press','overhead squat','landmine squat','thruster','dumbbell thruster','kettlebell thruster','squat clean','hang squat clean','hang squat snatch','squat snatch','cluster','barbell cluster','squat clean thruster'],
 hinge:['deadlift','markløft','kettlebell deadlift','kettlebell deadlift markløft','romanian deadlift','rdl','dumbbell romanian deadlift','good morning','kettlebell suitcase deadlift','single leg rdl','clean deadlift','banded snatch deadlift','kettlebell swing','kb swing','kettlebell dead stop swing'],
 horizontalPush:['bench press','benkpress','bench press manualar flat','dumbbell floor press','incline bench press manualar','incline bench press stong','incline dumbbell press','push up','trx push up','trx chest press','trx atomic push up'],
 horizontalPull:['pendlay row','barbell row','bent over row','chest supported dumbbell row','dumbbell row','one arm dumbbell row','kettlebell single arm row','ring row','ring rows','trx row','landmine row'],
 verticalPush:['strict press','dumbbell shoulder press','dumbbell arnold press','handstand push up','pike push up','push press','dumbbell push press','kettlebell push press','push jerk','split jerk','thruster','dumbbell thruster','kettlebell thruster','clean and jerk','cluster','barbell cluster','squat clean thruster'],
 verticalPull:['pull up','pull ups','strict pull up','chest to bar pull up','chin up','burpee pull up'],
 unilateral:['bulgarian split squat','walking lunge','reverse lunge','barbell reverse lunge','br reverse lunge','bb reverse lunge','back rack reverse lunge','dumbbell reverse lunge','kettlebell reverse lunge','medicine ball reverse lunge','trx reverse lunge','box step up','step up','dumbbell step up','dumbbell box step over','trx assisted pistol squat','single leg rdl','single leg glute bridge','single leg balance'],
 carry:['farmer carry','farmers carry','farmer s carry'],
 core:['plank','planke','trx plank','side plank','pilates side plank','pallof press','kettlebell around the world','bear crawl'],
 olympic:['snatch','power snatch','hang power snatch','hang squat snatch','squat snatch','high hang snatch','muscle snatch','tall snatch','snatch balance','snatch pull','power clean','hang power clean','high hang clean','squat clean','hang squat clean','muscle clean','tall clean','clean pull','clean high pull','clean and jerk','push jerk','split jerk','cluster','barbell cluster','squat clean thruster','double dumbbell hang squat clean','dumbbell hang clean','dumbbell snatch','kettlebell clean','kettlebell snatch'],
 erg:['row','row erg','rowerg','rowing','roing','romaskin']
}
export const PATTERN_LABELS={squat:'Knebøy',hinge:'Hoftebøy / hoftestrekk',horizontalPush:'Horisontalt press',horizontalPull:'Horisontalt trekk',verticalPush:'Vertikalt press',verticalPull:'Vertikalt trekk',unilateral:'Eittbeinsarbeid',carry:'Bering',core:'Kjernestabilitet',olympic:'Olympiske løft og variantar',erg:'Roing på maskin'}
export function movementPatterns(name){const key=normalizeExerciseMuscleName(name);return Object.keys(catalogue).filter(p=>catalogue[p].includes(key))}
export function distributionRange(days=30,now=new Date()){
 if(![7,30,90].includes(days)||!Number.isFinite(now.getTime()))return null
 const start=new Date(now);start.setDate(start.getDate()-days+1)
 const iso=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')
 return {from:iso(start),to:iso(now)}
}
const makeGroup=()=>({sessions:[],names:[]})
function record(group,log,names){
 if(!names.size)return
 group.sessions.push(log);group.names=[...new Set([...group.names,...names])].sort((a,b)=>a.localeCompare(b,'nn'))
}
export function trainingDistribution(logs=[],{days=30,now=new Date(),partial=false,coach=false}={}){
 const range=distributionRange(days,now)
 const muscles=Object.fromEntries(MUSCLES.map(m=>[m,makeGroup()]))
 const patterns=Object.fromEntries(Object.keys(PATTERN_LABELS).map(p=>[p,makeGroup()]))
 const seen=new Set(),unknown=new Set(),unmapped=new Set(),sessions=[],dates=new Set()
 let unavailable=0,excluded=0,partialSessions=0
 for(const log of logs||[]){
  const date=String(log?.workout_date||'').slice(0,10)
  if(!range||!log?.id||seen.has(log.id)||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<range.from||date>range.to)continue
  seen.add(log.id)
  if(!isIndividualPerformance(log)||coach&&log.result_data?.participation_verified!=='individual'){excluded++;continue}
  const exercises=workoutAnatomyExercises(log)
  const eligible=exercises.filter(ex=>{if(!ex||ex.is_rest)return false;const sets=ex.workout_sets??ex.sets??[];return !(sets.length>0&&sets.every(s=>s?.flow_status==='skipped'))})
  const rows=documentedExerciseRows(eligible)
  if(!rows.length){unavailable++;continue}
  sessions.push(log);dates.add(date)
  if(eligible.some(ex=>!documentedExerciseRows([ex]).length))partialSessions++
  const localMuscles=new Map(),localPatterns=new Map()
  for(const name of new Set(rows.map(r=>r.exerciseName))){
   const profile=anatomyForExercise(name),keys=movementPatterns(name)
   if(!profile)unknown.add(name)
   else for(const m of [...profile.primary,...profile.secondary]){
    if(!localMuscles.has(m))localMuscles.set(m,new Set());localMuscles.get(m).add(name)
   }
   for(const key of keys){if(!localPatterns.has(key))localPatterns.set(key,new Set());localPatterns.get(key).add(name)}
   if(!keys.length&&(!profile||profile.mode!=='mobility'))unmapped.add(name)
  }
  for(const [key,names] of localMuscles)record(muscles[key],log,names)
  for(const [key,names] of localPatterns)record(patterns[key],log,names)
 }
 const incomplete=partial||partialSessions>0||unavailable>0||excluded>0||unknown.size>0||unmapped.size>0
 let tip=null
 // One cautious, descriptive comparison. Only enough distinct training days,
 // no truncated or ambiguous source, no unmatched movement classification.
 const span=[...dates].sort()
 if(!incomplete&&days>=30&&dates.size>=6&&(Date.parse(span.at(-1))-Date.parse(span[0]))/86400000>=14){
  const press=new Set([...patterns.horizontalPush.sessions,...patterns.verticalPush.sessions].map(l=>l.id))
  const pull=new Set([...patterns.horizontalPull.sessions,...patterns.verticalPull.sessions].map(l=>l.id))
  if(press.size>=6&&press.size-pull.size>=4&&press.size>=2*pull.size)tip={press:press.size,pull:pull.size,text:'Meir press enn trekk i registrert trening. Vurder ring rows eller Pendlay row dersom det passar planen.',sessions:sessions.filter(l=>press.has(l.id)||pull.has(l.id))}
 }
 return {muscles,patterns,sessions,unknown:[...unknown],unmapped:[...unmapped],unavailable,excluded,partialSessions,incomplete,tip}
}
