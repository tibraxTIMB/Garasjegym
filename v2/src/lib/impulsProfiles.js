import {canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {anatomyForExercise} from './anatomicalIntelligence.js'
import {movementPatterns} from './trainingDistribution.js'

export const gearLabels={body:'Kroppsvekt',bar:'Vektstong',db:'Manualar',kb:'Kettlebell',ball:'Medisinball',plate:'Vektskive',ez:'EZ-stong',landmine:'Landmine',bench:'Benk',incline:'Skråbenk',rack:'Stativ for stong',box:'Boks',pull:'Pull-up-stong',dips:'Dipsstativ',rings:'Ringar',trx:'TRX',band:'Strikk',rope:'Hoppetau',row:'Romaskin',bike:'Sykkel',ski:'SkiErg',wall:'Vegg'}
export const garage=Object.keys(gearLabels).filter(k=>!['ski','rings','incline','rack'].includes(k))
export const goals={strength:'Styrke',lift:'Vektløfting',endurance:'Uthald',mobility:'Smidigheit',circuit:'Uthaldande styrke'}
export const roles={knee:'Knebøy og utfall',hinge:'Hoftearbeid',push:'Press',pull:'Trekk',core:'Kjerne',accessory:'Støtteøving',carry:'Grep og bering',combo:'Bein og press',cardio:'Kondisjon',tech:'Løfteteknikk',mob:'Mobilitet'}
// Exact catalogue keys. + requires every implement, / allows a choice.
// Unknown movements must be reviewed before they enter generation.
const catalogue=`
mob body 90 90 hip switches|adductor rock back|ankle rocks|cat cow|child s pose|cossack squat|deep squat hold|downward dog|hamstring stretch|heel slide|hip cars|hip flexor stretch|lat stretch|low lunge|open book|pigeon stretch|pilates cat stretch|pilates mermaid|pilates saw|pilates spine stretch forward|shoulder cars|thoracic rotation|thread the needle|world greatest stretch|wrist circles|wrist extension stretch|wrist flexor stretch
carry pull active hang|dead hang|flexed arm hang
knee body air squat|walking lunge
accessory db alternating dumbbell biceps curl|dumbbell biceps curl|dumbbell front raise|dumbbell lateral raise|dumbbell overhead triceps extension|dumbbell rear delt fly|dumbbell skull crusher|dumbbell triceps kickback|hammer curl
tech db alternating dumbbell push jerk|double dumbbell hang squat clean|dumbbell hang clean|dumbbell snatch
knee bar+rack back squat|barbell reverse lunge|fr reverse lunges|front squat
accessory band band external rotation|band pull apart|scapular retraction
pull pull+band band assisted pull up
tech bar+band banded clean deadlift|banded snatch deadlift
accessory band banded lateral walk
accessory bar barbell biceps curl
tech bar clean and jerk|clean deadlift|clean high pull|clean pull|hang power clean|hang power snatch|hang squat clean|hang squat snatch|high hang clean|high hang snatch|muscle clean|muscle snatch|power clean|power jerk|power snatch|push jerk|snatch|snatch pull|split jerk|squat clean|tall clean|tall snatch
core bar barbell rollout
pull bar barbell row|pendlay row
cardio body bear crawl|burpee|jogging|mountain climber
core bench beinhev på benk bench leg raise
push bar+bench+rack bench press
push db+bench bench press manualar flat
cardio bike bike erg
core body bird dog|dead bug|hollow hold|ityw rygghev|pilates criss cross|pilates double leg stretch|pilates hundred|pilates roll up|pilates side plank|pilates single leg stretch|pilates swan prep|pilates swimming|plank|russian twist|side plank|sit up
push box box decline push up|box incline push up|box pike push up
cardio box box elevated mountain climber
hinge box box glute bridge
knee bar+box+rack box squat
knee box box step up|lateral box step over|step up
knee bench bulgarian split squat
accessory body calf raise|i t y w|pilates side kick|scapular push ups
pull db+incline chest supported dumbbell row
pull pull chin up|pull up|scapular pull ups|strict pull up
core box seated box knee tuck
hinge bar deadlift|romanian deadlift
push dips dips|dips bar incline push up
pull dips dips bar inverted row
core dips dips bar knee raise|dips bar leg raise|dips bar supported flutter kicks|dips bar tuck l sit
accessory dips dips bar shrugs
carry dips dips bar support hold
push db dumbbell arnold press|dumbbell floor press|dumbbell push press|dumbbell shoulder press
knee db+box dumbbell box step over|dumbbell step up|weighted box step up
knee db dumbbell front squat|dumbbell reverse lunge
accessory db+bench dumbbell pullover
hinge db dumbbell romanian deadlift|markløft med manualar
combo db dumbbell thruster
accessory ez ez bar biceps curl|ez bar skull crusher
carry kb/db farmer carry
hinge body single leg glute bridge|glute bridge|pilates shoulder bridge|single leg rdl
knee kb/db goblet squat
core pull hanging knee circles|hanging knees to chest|hanging straight leg raise
hinge bar+bench hip thrust
cardio rope jump rope|single under
core kb kettlebell around the world|kettlebell figure 8
tech kb kettlebell clean|kettlebell clean and press|kettlebell snatch
hinge kb kettlebell dead stop swing|kettlebell markløft|kettlebell single arm swing|kettlebell single leg deadlift|kettlebell suitcase deadlift|kettlebell swing
push kb kettlebell floor press|kettlebell push press
knee kb kettlebell front rack squat|kettlebell goblet cossack squat|kettlebell reverse lunge
pull kb kettlebell gorilla row|kettlebell single arm row
accessory kb kettlebell halo
carry kb kettlebell suitcase carry
combo kb kettlebell thruster
push landmine landmine press
pull landmine landmine row
knee landmine landmine squat
hinge ball markløft med medisinball
carry ball medicine ball bear hug carry
knee ball medicine ball bear hug squat|medicine ball reverse lunge|medicine ball squat|medicine ball squat hold
tech ball medicine ball clean
core ball medicine ball dead bug|medicine ball russian twist|medicine ball woodchopper
accessory ball medicine ball halo
combo ball medicine ball thruster
pull db one arm dumbbell row
tech bar+rack overhead squat
core band pallof press
core plate plate around the world|plate russian twist|plate sit up|plate woodchopper
carry plate plate bear hug carry|plate pinch carry|plate pinch hold
pull plate plate bent over row
accessory plate plate bus driver|plate curl|plate front raise|plate halo
combo plate plate squat to overhead|plate thruster
push bar push press|strict press
push body push up
pull rings ring row
cardio row row
mob band shoulder pass through
cardio ski skierg
knee trx trx assisted pistol squat|trx assisted squat|trx reverse lunge
push trx trx atomic push up|trx chest press|trx push up
accessory trx trx biceps curl|trx hamstring curl|trx reverse fly|trx triceps extension|trx y fly
core trx trx body saw|trx fallout|trx pike|trx plank
pull trx trx face pull|trx high row|trx row
cardio trx trx mountain climber
accessory band pilates clam
mob wall calf stretch|couch stretch|pec doorway stretch
knee wall wall sit
accessory wall wall slides
push db+incline incline bench press manualar
push bar+incline+rack incline bench press stong
accessory db+incline incline dumbbell biceps curl
`.trim()
const index=new Map()
for(const row of catalogue.split('\n')){
 const [role,gear,...words]=row.split(' ')
 for(const key of words.join(' ').split('|')){
  if(index.has(key)||!roles[role]||gear.split(/[+/]/).some(x=>!gearLabels[x]))throw Error('Ugyldig øvingsprofil: '+key)
  index.set(key,{role,gear})
 }
}
const lower=/quadriceps|calves|glutes|hamstrings|hip_flexors|abductors|adductors/
const upper=/deltoids|chest|upper_back|biceps|triceps|lats|rotator_cuff|forearms/
export function profileCatalogue(exercises){
 const seen=new Set(),pool=[]
 for(const exercise of exercises){
  if(!exercise?.id||exercise.is_active===false||exercise.is_rehab||exercise.is_rest||exercise.is_complex)continue
  const key=canonicalMuscleName(exercise.name),entry=index.get(key)
  if(!entry||seen.has(key))continue
  const anatomy=anatomyForExercise(exercise.name)
  if(!anatomy)continue
  const {role,gear}=entry
  const muscles=role==='mob'?anatomy.mobility:anatomy.primary
  const regions=[...(muscles.some(m=>lower.test(m))?['lower']:[]),...(muscles.some(m=>upper.test(m))?['upper']:[]),...(/core/.test(role)||muscles.some(m=>/abdominals|obliques|spinal_erectors/.test(m))?['core']:[])]
  const advanced=/snatch|jerk|hang squat|squat clean|clean and|banded .*deadlift|barbell rollout|overhead squat|single arm swing|pike|fallout|tuck l sit|atomic|hanging straight|flexed arm|pistol/.test(key)
  const intermediate=role==='tech'||/bar|pull|dips|landmine/.test(gear)||/swing|push press|thruster|burpee|single leg rdl|decline|bulgarian|body saw|gorilla|cossack|figure 8/.test(key)
  const level=advanced?2:intermediate?1:0
  const staticWork=role==='mob'||role==='cardio'||role==='carry'||/hold|wall sit|plank|pilates hundred|pilates swimming|dead hang|bear crawl/.test(key)
  const alternating=/lunge|alternating|step up|step over|one arm|single|side |pallof|bird dog|dead bug|woodchopper|suitcase|bulgarian|pistol|landmine press|dumbbell snatch|twist|side kick/.test(key)
  const grip=/pull|carry/.test(role)||/swing|deadlift|hanging|hang |rollout|markløft/.test(key)
  pool.push({key,exercise,role,gear,level,regions,muscles,patterns:movementPatterns(exercise.name),staticWork,alternating,grip,
   tempo:role==='tech'?7:alternating||/deadlift|squat|rollout|press|pull up|dips|markløft/.test(key)?4:3,
   family:/snatch/.test(key)?'snatch':/jerk/.test(key)?'jerk':/clean/.test(key)?'clean':key})
  seen.add(key)
 }
 return pool
}
