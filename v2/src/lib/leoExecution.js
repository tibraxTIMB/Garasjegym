import {normalizeWodEngine} from './wodEngine.js'
import {samspelConfig} from './samspel.js'
import {synchronWodTargets} from './synchronPreparation.js'

// Leo compatibility is conservative: never silently remove a programmed
// collaboration, flatten a composite, or multiply/divide a target.
export function leoExecutionProfile(wod,level='rx'){
 const schema=wod?.timer_settings?.workout_schema
 if(!schema)return {kind:'legacy',localLabel:'Programmert økt',canShare:false}
 const engine=normalizeWodEngine(schema,{format:wod.format})
 const blocks=engine.blocks||[]
 const individual=p=>!p||p==='individual'
 const group=s=>!!s?.samspel||!individual(s?.participation)
 const dedicated=group(schema)||group(engine)||blocks.some(group)
 if(blocks.length>1||schema.composite_blocks?.length>1){
  const mixed=blocks.some(group)&&blocks.some(b=>!group(b))
  return {kind:mixed?'hybrid':'composite',localLabel:'Samansett økt · som programmert',canShare:false}
 }
 if(dedicated){
  const s=samspelConfig(schema)
  return {kind:'partner-specific',localLabel:s?'Samspel · som programmert':'Fleire utøvarar · som programmert',canShare:!!s&&s.main_track==='chipper'&&!synchronWodTargets(wod,level).issue}
 }
 const eligible=!synchronWodTargets(wod,level).issue
 return {kind:eligible?'flexible':'solo',localLabel:'Solo · individuell gjennomføring',canShare:eligible}
}
export function leoSoloChipperTargets(schema,level='rx'){
 if(!schema)return []
 const wod={format:'Chipper',timer_settings:{workout_schema:schema}}
 if(leoExecutionProfile(wod,level).kind!=='flexible')return []
 const units={reps:'reps',meters:'m',seconds:'s',calories:'cal'}
 return synchronWodTargets(wod,level).rows.map(m=>({exercise_name:m.name,target_reps:m.target,unit:units[m.unit]}))
}
