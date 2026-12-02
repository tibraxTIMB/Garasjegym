import {cardParts} from './wodCard.js'
import {getWodSchemaItems} from './wodOrdering.js'

// K02: explicit, equal-time cardio substitutions in unscored preparation only.
export function prepCardioExercise(ex){
 const name=String(ex?.name||ex?.exercise_name||'').trim().toLowerCase()
 return !!ex&&( /^(?:row|rowing|rowerg|row erg|roing|romaskin|jump rope|skipping|single unders?|hoppetau)$/.test(name)||String(ex.equipment||'').toLowerCase()==='romaskin')
}
export function prepAlternativeIdentity(ex){
 return {exercise_id:ex.exercise_id||ex.id,exercise_name:ex.exercise_name||ex.name,equipment:ex.equipment||'',category:ex.category||'',body_area:ex.body_area||'',description:ex.description||''}
}
export function prepAlternativeSeconds(row){
 const seconds=Number(row?.work_seconds||row?.levels?.rx?.durationSeconds||(row?.row_unit==='min'?Number(row.row_value)*60:row?.row_unit==='s'?row.row_value:0))
 return Number.isInteger(seconds)&&seconds>0&&seconds<=3600?seconds:0
}
export function prepAlternativeOptions(row){
 const own=prepAlternativeIdentity(row)
 const other=(Array.isArray(row?.prep_alternatives)?row.prep_alternatives:[]).filter(x=>x.exercise_id&&x.exercise_id!==own.exercise_id&&prepCardioExercise(x))
 return own.exercise_id&&row?.prep_choice_id&&prepCardioExercise(row)&&prepAlternativeSeconds(row)&&other.length?[own,...other]:[]
}
export function choosePrepAlternative(wod,choiceId,exerciseId){
 const schema=wod?.timer_settings?.workout_schema
 if(!schema||schema.samspel)throw Error('Økta støttar ikkje dette øvingsvalet.')
 const rows=getWodSchemaItems(schema),matches=rows.filter(x=>x.prep_choice_id===choiceId)
 if(matches.length!==1)throw Error('Øvingsvalet er ikkje eintydig.')
 const current=matches[0]
 const part=cardParts(wod).find(p=>p.items.some(x=>x.prep_choice_id===choiceId))
 if(!part?.warm&&! (part?.purpose==='prep'))throw Error('Alternativet må høyra til oppvarminga.')
 if(!['Nedteljing','Eigen økt','Stoppeklokke'].includes(part.format)||part.reporting!=='done'||(schema.wod_engine?.blocks||[]).some(b=>b.id===part.id&&b.samspel))throw Error('Berre uregistrert tidsstyrt førebuing støttar alternativet.')
 const options=prepAlternativeOptions(current),choice=options.find(x=>x.exercise_id===exerciseId)
 if(!choice)throw Error('Vel eit gyldig øvingsalternativ.')
 if(current.exercise_id===exerciseId)return {wod,row:current}
 const seconds=prepAlternativeSeconds(current)
 const levels=Object.fromEntries([...new Set(['rx','scaled','foundation',...Object.keys(current.levels||{})])].map(k=>{
  const old=current.levels?.[k]||{}
  return [k,{...old,reps:'',sets:'',loadMode:'none',loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:'',rir:'',rirRange:'',heightCm:'',distanceMeters:'',calories:'',durationSeconds:String(Number(old.durationSeconds)||seconds)}]
 }))
 const row={...current,...choice,levels,reps:null,sets:null,load_kg:null,load_mode:'none',meters:null,calories:null,work_seconds:seconds,row_unit:'s',row_value:seconds,prep_alternatives:options.filter(x=>x.exercise_id!==exerciseId)}
 const items=rows.map(x=>x===current?row:x)
 const patch=blocks=>blocks.map(b=>{
  if(b.id!==part.id&&blocks.length!==1)return b
  const partItems=blocks.length===1?items:items.filter(x=>(x.block_id||x.blockId)===b.id)
  return {...b,items:partItems,...(b.session_timer_settings?{session_timer_settings:{...b.session_timer_settings,workout_schema:{...b.session_timer_settings.workout_schema,items:partItems}}}:{})}
 })
 return {row,wod:{...wod,timer_settings:{...wod.timer_settings,workout_schema:{...schema,items,...(Array.isArray(schema.composite_blocks)?{composite_blocks:patch(schema.composite_blocks)}:{}),...(schema.wod_engine?{wod_engine:{...schema.wod_engine,blocks:patch(schema.wod_engine.blocks||[])}}:{})}}}}
}
