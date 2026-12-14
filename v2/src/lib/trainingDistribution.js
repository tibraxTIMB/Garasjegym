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
 unilateral:['bulgarian split squat','walking lunge','reverse lunge','barbell reverse lunge','fr reverse lunges','fr reverse lunge','front rack reverse lunge','front rack reverse lunges','barbell front rack reverse lunge','br reverse lunge','bb reverse lunge','back rack reverse lunge','dumbbell reverse lunge','kettlebell reverse lunge','medicine ball reverse lunge','trx reverse lunge','box step up','step up','dumbbell step up','dumbbell box step over','trx assisted pistol squat','single leg rdl','single leg glute bridge','single leg balance'],
 carry:['farmer carry','farmers carry','farmer s carry'],
 core:['plank','planke','trx plank','side plank','pilates side plank','pallof press','kettlebell around the world','bear crawl'],
 olympic:['snatch','power snatch','hang power snatch','hang squat snatch','squat snatch','high hang snatch','muscle snatch','tall snatch','snatch balance','snatch pull','power clean','hang power clean','high hang clean','squat clean','hang squat clean','muscle clean','tall clean','clean pull','clean high pull','clean and jerk','push jerk','split jerk','cluster','barbell cluster','squat clean thruster','double dumbbell hang squat clean','dumbbell hang clean','dumbbell snatch','kettlebell clean','kettlebell snatch'],
 erg:['row','row erg','rowerg','rowing','roing','romaskin']
}

// Explicitly reviewed name lists; no inference from loose substrings or muscle roles.
const additionalPatterns={
 "squat": [
  "wall sit",
  "wall ball shot",
  "wall ball",
  "plate squat to overhead",
  "plate thruster",
  "medicine ball thruster",
  "medicine ball squat hold",
  "box squat",
  "kettlebell goblet cossack squat",
  "kettlebell clean squat and press",
  "squat jerk"
 ],
 "hinge": [
  "kettlebell markløft",
  "markløft med manualar",
  "markløft med medisinball",
  "glute bridge",
  "hip thrust",
  "banded clean deadlift",
  "pilates shoulder bridge",
  "box glute bridge",
  "kettlebell single arm swing",
  "kettlebell hand to hand swing",
  "kettlebell single leg deadlift",
  "sumo deadlift high pull"
 ],
 "horizontalPush": [
  "medicine ball partner chest pass",
  "dips bar incline push up",
  "box incline push up",
  "box decline push up",
  "kettlebell floor press"
 ],
 "horizontalPull": [
  "trx high row",
  "trx face pull",
  "plate bent over row",
  "dips bar inverted row",
  "kettlebell gorilla row"
 ],
 "verticalPush": [
  "dips",
  "negative dips",
  "power jerk",
  "squat jerk",
  "alternating dumbbell push jerk",
  "kettlebell clean and press",
  "wall ball shot",
  "wall ball",
  "landmine press",
  "plate squat to overhead",
  "plate thruster",
  "medicine ball thruster",
  "box pike push up",
  "kettlebell clean squat and press"
 ],
 "verticalPull": [
  "lat pulldown",
  "negative pull up",
  "band assisted pull up",
  "scapular pull ups"
 ],
 "unilateral": [
  "plate overhead lunge",
  "medicine ball overhead lunge",
  "weighted box step up",
  "lateral box step over",
  "kettlebell single leg deadlift",
  "banded lateral walk",
  "kettlebell goblet cossack squat"
 ],
 "carry": [
  "farmer s walk",
  "plate pinch carry",
  "plate bear hug carry",
  "plate overhead carry",
  "medicine ball bear hug carry",
  "kettlebell suitcase carry",
  "kettlebell overhead march"
 ],
 "core": [
  "beinhev på benk bench leg raise",
  "trx body saw",
  "hollow hold",
  "pilates hundred",
  "ab wheel rollout",
  "standing ab wheel rollout",
  "barbell rollout",
  "trx fallout",
  "trx pike",
  "dead bug",
  "pilates double leg stretch",
  "pilates single leg stretch",
  "pilates criss cross",
  "sit up",
  "pilates roll up",
  "toes to bar",
  "russian twist",
  "bird dog",
  "pilates swimming",
  "kettlebell windmill",
  "turkish get up",
  "pilates swan prep",
  "ityw rygghev",
  "hanging knees to chest",
  "plate around the world",
  "plate russian twist",
  "plate woodchopper",
  "plate sit up",
  "medicine ball woodchopper",
  "medicine ball partner sit up pass",
  "medicine ball russian twist",
  "medicine ball dead bug",
  "medicine ball partner rotation pass",
  "dips bar l sit",
  "dips bar tuck l sit",
  "dips bar knee raise",
  "dips bar leg raise",
  "dips bar supported flutter kicks",
  "hanging straight leg raise",
  "hanging l sit",
  "hanging windshield wipers",
  "hanging knee circles",
  "copenhagen plank",
  "box elevated mountain climber",
  "seated box knee tuck",
  "kettlebell figure 8",
  "mountain climber",
  "trx mountain climber"
 ],
 "olympic": [
  "medicine ball clean",
  "kettlebell high pull",
  "power jerk",
  "squat jerk",
  "alternating dumbbell push jerk",
  "kettlebell clean and press",
  "sumo deadlift high pull",
  "plate ground to overhead",
  "medicine ball ground to overhead",
  "kettlebell ground to overhead",
  "kettlebell clean squat and press",
  "barbell ground to overhead"
 ],
 "jump": [
  "shuttle run box jump",
  "box jump",
  "box jump over",
  "broad jump",
  "max broad jump",
  "max broad jumps",
  "burpee box jump over",
  "burpee broad jump",
  "jump rope",
  "double under",
  "double unders",
  "single under",
  "single unders"
 ],
 "conditioning": [
  "burpees over bar dbl hop",
  "shuttle run box jump",
  "burpee",
  "burpee box jump over",
  "burpee over dumbbell",
  "bar facing burpee over barbell",
  "lateral burpee over barbell",
  "burpee over barbell",
  "burpee broad jump",
  "burpee to target",
  "devil press",
  "man maker",
  "medicine ball slam",
  "bike erg",
  "bikeerg",
  "air bike",
  "assault bike",
  "cycling",
  "sykkel",
  "skierg",
  "ski erg",
  "jogging",
  "run",
  "running",
  "løping",
  "jump rope",
  "double under",
  "double unders",
  "single under",
  "single unders",
  "mountain climber",
  "trx mountain climber",
  "medicine ball rotational wall throw",
  "medicine ball partner chest pass"
 ],
 "accessory": [
  "trx hamstring curl",
  "calf raise",
  "dumbbell lateral raise",
  "cable lateral raise",
  "dumbbell front raise",
  "dumbbell upright row",
  "dumbbell rear delt fly",
  "trx reverse fly",
  "band pull apart",
  "trx face pull",
  "trx y fly",
  "dumbbell pullover",
  "biceps curl",
  "dumbbell biceps curl",
  "ez bar biceps curl",
  "barbell biceps curl",
  "incline dumbbell biceps curl",
  "alternating dumbbell biceps curl",
  "preacher ez bar curl",
  "trx biceps curl",
  "hammer curl",
  "dumbbell overhead triceps extension",
  "triceps pushdown",
  "ez bar skull crusher",
  "dumbbell skull crusher",
  "dumbbell triceps kickback",
  "overhead cable triceps extension",
  "trx triceps extension",
  "quad set",
  "band external rotation",
  "scapular retraction",
  "pilates clam",
  "pilates side kick",
  "i t y w",
  "wall slides",
  "scapular push ups",
  "scapular pull ups",
  "banded lateral walk",
  "plate halo",
  "plate bus driver",
  "plate front raise",
  "plate curl",
  "medicine ball halo",
  "dips bar shrugs",
  "kettlebell halo"
 ],
 "grip": [
  "dead hang",
  "active hang",
  "flexed arm hang",
  "plate pinch hold",
  "plate pinch carry",
  "dips bar support hold",
  "kettlebell bottom up hold"
 ]
}
export const PATTERN_LABELS={squat:'Knebøy',hinge:'Hoftebøy / hoftestrekk',horizontalPush:'Horisontalt press',horizontalPull:'Horisontalt trekk',verticalPush:'Vertikalt press',verticalPull:'Vertikalt trekk',unilateral:'Eittbeinsarbeid',carry:'Bering',core:'Kjernestabilitet',olympic:'Olympiske løft og variantar',jump:'Hopp og spenst',conditioning:'Kondisjon og heilskroppsarbeid',accessory:'Isolasjon og støtteøvingar',grip:'Grep og statisk støtte',erg:'Roing på maskin'}
export function movementPatterns(name){const key=normalizeExerciseMuscleName(name);return Object.keys(PATTERN_LABELS).filter(p=>(catalogue[p]||[]).includes(key)||(additionalPatterns[p]||[]).includes(key))}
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
