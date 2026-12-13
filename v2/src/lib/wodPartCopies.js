import {COMPOSITE_FORMAT,compositeTimerConfig,compositeTotalSeconds} from './compositeWod.js'
import {buildLegacyCompatibleBlock,isEmomFormat,scoreForWodFormat} from './wodEngine.js'
import {partFormatValue} from './techniquePart.js'
import {blockInstruction} from './partInstruction.js'

/** Turn already-validated builder blocks and serialized prescriptions into new, private library rows. */
export function wodPartCopies({parts,blocks,items,name,userId,prescription,intensity}){
 return parts.map(part=>{
  const ids=new Set(part.blockIds)
  const serial=items.filter(item=>ids.has(item.block_id))
  const movements=serial.map((item,index)=>(index+1)+'. '+item.exercise_name).join('\n')
  const chosen=blocks.filter(block=>ids.has(block.id)).map((block,index,array)=>{
   const {session_wod_id,session_wod_name,session_wod_index,warmup_source_wod_id,...copy}=block
   return index===array.length-1?{...copy,transitionMode:'manual',transitionSeconds:0}:copy
  })
  const first=chosen[0]
  const grouped=chosen.length>1
  let timer_settings
  if(grouped){
   const seconds=compositeTotalSeconds(chosen)
   timer_settings={duration_seconds:seconds,workout_schema:{duration_seconds:seconds,composite_blocks:chosen,items:serial}}
  }else{
   const ownItems=serial.map((item,index)=>({...item,sort_order:index+1,block_id:null}))
   const snapshot=first.session_timer_settings
   timer_settings=compositeTimerConfig({...first,items:ownItems,...(snapshot?{session_timer_settings:{...snapshot,workout_schema:{...snapshot.workout_schema,items:ownItems}}}:{})}).timerSettings
   // A copied snapshot keeps its timing contract, but uses the edited part's own items.
   const schema=timer_settings.workout_schema
   schema.items=schema.items.map((item,index)=>({...item,block_id:null,sort_order:index+1}))
   schema.custom_instructions=blockInstruction(first)||schema.custom_instructions||''
   if(first.technique_practice===true)schema.free_flow_kind=partFormatValue(first)
   const format=isEmomFormat(first.format)?'EMOM':first.format
   const row=ownItems[0]
   const maxDistance=format==='AMRAP'&&first.scoreMode==='distance'&&!first.samspel&&ownItems.length===1&&row?.row_unit==='s'&&Number(row.row_value)===Number(timer_settings.duration_seconds)&&Number(row.row_value)>0
   if(maxDistance)schema.row_amrap_max_distance=true
   const engine={...schema.wod_engine,scoring:first.technique_practice===true?{type:'none',fields:[]}:maxDistance?{type:'distance',fields:['distance']}:scoreForWodFormat(format,first.combinationMode)}
   schema.wod_engine={...engine,blocks:[buildLegacyCompatibleBlock({format,items:schema.items,durationSeconds:timer_settings.duration_seconds,engine,interval:schema.interval})]}
   if(isEmomFormat(format)&&!first.samspel&&['all','rotate'].includes(first.emomLayout))schema.emom_layout=first.emomLayout
  }
  const format=grouped?COMPOSITE_FORMAT:isEmomFormat(first.format)?'EMOM':first.format
  const minutes=Math.ceil(timer_settings.duration_seconds/60)||null
  const suffix=' · Del '+part.partLabel+' · '+(part.warmup_group?part.title:first.technique_practice===true?partFormatValue(first):format)
  const schema={...timer_settings.workout_schema,version:6,format,duration_minutes:minutes,prescription,intensity,library_category:'standard'}
  return {name:(name.slice(0,Math.max(1,120-suffix.length))+suffix).slice(0,120),format,category:'main',duration_minutes:minutes,
   movements,notes:chosen.map(blockInstruction).filter(Boolean).join('\n\n'),is_published:false,created_by:userId,timer_settings:{...timer_settings,workout_schema:schema}}
 })
}
