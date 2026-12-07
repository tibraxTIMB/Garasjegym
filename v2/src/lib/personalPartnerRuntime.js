import {personalPartnerAllowed,personalYgigEligible} from './personalYgig.js'
import {isEmomFormat,emomIntervalSeconds} from './wodEngine.js'
import {isErgExercise} from './exerciseMeasurements.js'
import {cardParts} from './wodCard.js'
import {samspelConfig,doubleEmomConfig,teamChipperConfig,youGoIGoConfig} from './samspel.js'

const name=i=>String(i?.exercise_name||i?.name||'').trim()
const integer=n=>Number.isSafeInteger(Number(n))&&Number(n)>0
function sharedTargets(items,level){
 return items.map(i=>{
  const d=i.levels?.[level]||{}
  const u=isErgExercise(i)?(i.row_unit==='cal'||d.calories!=null?'cal':i.row_unit==='m'||d.distanceMeters!=null?'m':null):'reps'
  const value=u==='cal'?d.calories??i.calories??(i.row_unit==='cal'?i.row_value:null):u==='m'?d.distanceMeters??i.meters??(i.row_unit==='m'?i.row_value:null):u==='reps'?d.reps??i.reps:null
  return {exercise_name:name(i),target_reps:Number(value),unit:u}
 })
}
export function personalPartnerOptions(wod,context={},level='rx'){
 const s=wod?.timer_settings?.workout_schema
 if(!wod?.id||!s||!personalPartnerAllowed(wod,context)||context.format&&context.format!==wod.format||s.session_composed||s.composite_blocks?.length||s.wod_engine?.blocks?.length>1)return []
 const parts=cardParts(wod),p=parts[0],items=p?.items||[]
 if(parts.length!==1||p.warm||p.purpose!=='perform'||p.reporting==='done'||!items.length||items.some(i=>!name(i)||i.is_rest||i.is_complex||i.levels&&!i.levels[level])||!Array.isArray(s.items)||s.items.length!==items.length)return []
 const options=[]
 if(personalYgigEligible(wod,context))options.push({mode:'YGIG',label:'Annankvar runde',config:youGoIGoConfig()})
 if(['AMRAP','For Time','Intervall','Tabata'].includes(wod.format)||isEmomFormat(wod.format))options.push({mode:'Synkron',label:'Same arbeid samtidig',config:null})
 if(wod.format==='AMRAP'&&items.length>=2&&items.filter(isErgExercise).length===1&&items.filter(i=>!isErgExercise(i)).every(i=>integer(i.levels?.[level]?.reps??i.reps))){
  const erg=items.find(isErgExercise),machine=name(erg),e=(machine+' '+String(erg.equipment||'')).toLowerCase(),task=/ski.?erg/.test(e)?'ski':/bike|sykkel/.test(e)?'bike':/row|romaskin/.test(e)?'row':null
  const dose=erg.levels?.[level]||{},metric=dose.calories!=null||erg.row_unit==='cal'?'calories':'distance'
  if(task){const config=samspelConfig({samspel:{version:2,mode:'parallel_round_swap',task,metric,participant_count:2,erg_slots:1,available_ergs:1,switch_rule:'manual',individual_scores:true}})
   if(config)options.push({mode:'Engine Swap',label:'Maskin til WOD-runden er ferdig',config,manual:true,machine})}
 }
 if(isEmomFormat(wod.format)&&items.length===2&&items.every(i=>!String(i.minute_slot??i.minuteSlot??'').trim())&&name(items[0])!==name(items[1])){
  const interval=emomIntervalSeconds(wod.format,s.interval),duration=Number(s.duration_seconds||Number(wod.duration_minutes)*60)
  const count=duration/(2*interval)
  const c=samspelConfig({samspel:{...doubleEmomConfig(interval,duration),tracks:items.map(name)}})
  if(c&&Number.isSafeInteger(count)&&count>0&&count<=30){
   const ergs=items.filter(isErgExercise)
   const work=items.filter(i=>!isErgExercise(i))
   if(!work.every(i=>integer(i.levels?.[level]?.reps??i.reps)))return options
   const mode=ergs.length===1?'Engine Swap':ergs.length===0?'Double EMOM':null
   if(mode)options.push({mode,label:'Byte automatisk kvart '+(interval%60===0?interval/60+' min':interval+' sek'),config:c,sets:count})
  }
 }
 if(wod.format==='Chipper'&&new Set(items.map(name)).size===items.length&&items.every(i=>i.reps_mode!=='amrap'&&i.repsMode!=='amrap'&&[undefined,null,'','none'].includes(i.side_mode??i.sideMode))){
  const targets=sharedTargets(items,level)
  if(targets.every(t=>t.unit&&integer(t.target_reps))){
   const c=samspelConfig({samspel:{...teamChipperConfig(),targets,team_totals_only:true}})
   if(c)options.push({mode:'Free Split',label:'Del felles arbeidsmål',config:c})
  }
 }
 return options
}
export function selectedPersonalPartner(wod,context={},level='rx'){
 const mode=wod?.personal_partner_mode||(wod?.personal_ygig===true?'YGIG':'')
 return personalPartnerOptions(wod,context,level).find(x=>x.mode===mode)||null
}
export function chipperCountDown(target,done,step){
 const cap=Number(target),current=Number(done)
 if(!Number.isSafeInteger(cap)||cap<1||!Number.isSafeInteger(current)||current<0||current>cap||![1,5,10].includes(step))return current
 return Math.min(cap,current+step)
}

/** A selected local mode must never silently become solo after draft restore. */
export function invalidPersonalPartnerSelection(wod,runtime){
 return !!wod?.personal_partner_mode&&!runtime
}
/** A finite alternating timer interrupted early isn't a completed workout. */
export function personalPartnerIncomplete(runtime,snapshot={},manualEntry=false){
 if(!runtime||manualEntry)return false
 if(runtime.mode==='Free Split')return snapshot.chipper_all_goals_confirmed!==true
 if(runtime.sets)return !Number.isFinite(snapshot.elapsed)||snapshot.elapsed<runtime.config.duration_seconds
 return false
}
