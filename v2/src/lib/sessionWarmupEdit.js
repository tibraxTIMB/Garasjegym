import {cardParts} from './wodCard.js'
import {getWodSchemaItems,sortWodItems,addWodSortOrder} from './wodOrdering.js'
export function editableWarmupParts(wod){
 const s=wod?.timer_settings?.workout_schema
 if(!s||s.samspel)return []
 const blocks=s.wod_engine?.blocks||s.composite_blocks||[]
 return cardParts(wod).filter(p=>(p.warm||p.purpose==='prep')&&p.purpose!=='build'&&['Eigen økt','AMRAP','Nedteljing','Stoppeklokke'].includes(p.format)&&!blocks.find(b=>b.id===p.id)?.samspel)
}
// Local execution snapshot only. Main blocks and source WOD remain unchanged.
export function appendSessionWarmup(wod,partId,exercise,dose,unit='reps'){
 const n=Number(dose)
 if(!editableWarmupParts(wod).some(p=>p.id===partId)||!exercise?.id||!exercise.name||!Number.isInteger(n)||n<1||n>600||!['reps','s'].includes(unit))throw Error('Vel ei oppvarmingsøving og gyldig dosering.')
 const s=wod.timer_settings.workout_schema
 const engine=s.wod_engine?.blocks||[],legacy=s.composite_blocks||[]
 const composite=engine.length>1||legacy.length>1
 const level={reps:unit==='reps'?String(n):'',durationSeconds:unit==='s'?String(n):'',loadMode:'none'}
 const row={exercise_id:exercise.id,exercise_name:exercise.name,equipment:exercise.equipment||'',category:exercise.category||'',description:exercise.description||'',block_id:composite?partId:null,warmup_phase:'specific_prep',reps:unit==='reps'?n:null,work_seconds:unit==='s'?n:null,levels:Object.fromEntries(['rx','scaled','foundation','intermediate'].map(k=>[k,{...level}])),session_warmup_added:true}
 const items=sortWodItems(getWodSchemaItems(s))
 const last=composite?items.reduce((idx,x,i)=>(x.block_id||x.blockId)===partId?i:idx,-1):items.length-1
 if(last<0)throw Error('Oppvarmingsdelen manglar øvingar.')
 const ordered=addWodSortOrder([...items.slice(0,last+1),row,...items.slice(last+1)])
 const patch=blocks=>blocks.map(b=>{
  if(composite&&b.id!==partId)return b
  const partItems=composite?ordered.filter(x=>(x.block_id||x.blockId)===partId):ordered
  return {...b,items:partItems,itemsCount:partItems.length,...(b.session_timer_settings?{session_timer_settings:{...b.session_timer_settings,workout_schema:{...b.session_timer_settings.workout_schema,items:partItems}}}:{})}
 })
 const next={...s,items:ordered,...(Array.isArray(s.composite_blocks)?{composite_blocks:patch(legacy)}:{}),...(s.wod_engine?{wod_engine:{...s.wod_engine,blocks:patch(engine)}}:{})}
 return {wod:{...wod,timer_settings:{...wod.timer_settings,workout_schema:next}},row:ordered[last+1]}
}
