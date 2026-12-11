import {isErgExercise} from './exerciseMeasurements.js'
import {personalPartnerAllowed} from './personalYgig.js'
import {cardParts} from './wodCard.js'

const has=(value)=>value!=null&&String(value).trim()!==''
const positiveInteger=(value)=>(typeof value==='number'||typeof value==='string'&&/^\d+$/.test(value.trim()))&&has(value)&&Number.isSafeInteger(Number(value))&&Number(value)>0
const first=(...values)=>values.find(has)

function targetFor(item,level){
 const exercise_name=String(item?.exercise_name||item?.name||'').trim()
 const levelDose=item?.levels?.[level]
 if(!exercise_name||item.is_rest||item.is_complex||item.levels&&!levelDose||
    ['amrap','max'].includes(item.reps_mode??item.repsMode)||has(item.side_mode??item.sideMode)&&(item.side_mode??item.sideMode)!=='none')return null
 const dose=levelDose??{}
 const rowUnit=item.row_unit??item.rowUnit
 const rowValue=item.row_value??item.rowValue
 const meters=first(dose.distanceMeters,levelDose?null:item.meters,rowUnit==='m'?rowValue:null)
 const calories=first(dose.calories,levelDose?null:item.calories,rowUnit==='cal'?rowValue:null)
 if(has(first(dose.durationSeconds,dose.timeSeconds,item.work_seconds))||has(rowUnit)&&!['m','cal'].includes(rowUnit))return null
 if(isErgExercise(item)){
  if(has(meters)===has(calories))return null
  const value=meters??calories
  return positiveInteger(value)?{exercise_name,target_reps:Number(value),unit:has(meters)?'m':'cal'}:null
 }
 const reps=levelDose?dose.reps:item.reps
 return !has(rowUnit)&&!has(meters)&&!has(calories)&&positiveInteger(reps)?{exercise_name,target_reps:Number(reps),unit:'reps'}:null
}

// Standalone, explicitly dosed Chipper only. Never change an assignment or the WOD prescription.
export function personalFreeSplitTargets(wod,context={},level='rx'){
 const s=wod?.timer_settings?.workout_schema
 if(!wod?.id||wod.format!=='Chipper'||context.format&&context.format!==wod.format||!s||
    !personalPartnerAllowed(wod,context)||wod.category==='warmup'||s.library_category==='warmup'||
    s.session_composed||s.composite_blocks?.length||s.wod_engine?.blocks?.length>1)return []
 const parts=cardParts(wod),part=parts[0],items=s.items
 if(parts.length!==1||part.format!=='Chipper'||part.warm||part.purpose!=='perform'||part.reporting==='done'||
    !Array.isArray(items)||!items.length||part.items.length!==items.length)return []
 const targets=items.map(item=>targetFor(item,level))
 return targets.every(Boolean)&&new Set(targets.map(t=>t.exercise_name.toLowerCase())).size===targets.length?targets:[]
}
