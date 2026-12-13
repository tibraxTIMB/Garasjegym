import {samspelConfig,samspelNoncompetitive,samspelClockedEmom,samspelStrength,samspelRelay,samspelChipper} from './samspel.js'
import {getWodSchemaItems,sortWodItems} from './wodOrdering.js'
import {isEmomFormat,emomIntervalSeconds} from './wodEngine.js'
import {COMPOSITE_FORMAT} from './compositeWod.js'
import {flowPurpose} from './workoutFlow.js'

/** Snapshot a library WOD into one composite part; future source edits do not mutate it. */
export function prepareLibraryWodPart(wod,oldBlock){
 if(!wod?.id||!oldBlock?.id)throw new Error('Vel ein gyldig WOD og øktdel.')
 if(wod.format===COMPOSITE_FORMAT)throw new Error('Vel ein enkelt-WOD. Ei samansett økt kan ikkje leggjast inni ei anna.')
 const schema=wod.timer_settings?.workout_schema||{}
 const samspel=samspelConfig(schema)
 if(schema.samspel&&(!samspel||!(samspelNoncompetitive(samspel)||samspelClockedEmom(samspel)||samspelStrength(samspel)||samspelRelay(samspel)||samspelChipper(samspel))))throw Error('Samspel-oppsettet kan ikkje brukast som øktdel.')
 const items=sortWodItems(getWodSchemaItems(schema))
 if(!items.length)throw new Error('WOD-en manglar øvingar i det lagra oppsettet.')
 const format=isEmomFormat(wod.format)?'EMOM':wod.format
 const interval=samspelClockedEmom(samspel)?samspel.switch_seconds:emomIntervalSeconds(wod.format,schema.interval)
 const seconds=samspelClockedEmom(samspel)?samspel.duration_seconds:Math.max(60,Number(schema.duration_seconds)||Number(schema.time_cap_seconds)||Number(wod.duration_minutes)*60||1200)
 const block={
  ...oldBlock,format,samspel:samspel?JSON.parse(JSON.stringify(samspel)):null,...(samspel?{scoreMode:'none'}:{}),
  flowPurpose:schema.flowPurpose||flowPurpose({title:wod.name},schema),flowReporting:schema.flowReporting||'auto',...(schema.technique_practice===true?{technique_practice:true,free_flow_kind:schema.free_flow_kind,scoreMode:'none'}:{}),
  title:oldBlock.title||wod.name,
  minutes:seconds/60,
  source_wod_id:wod.id,source_wod_name:wod.name,
  source_wod_snapshot:{
   id:wod.id,name:wod.name,format:wod.format,library_category:schema.library_category||wod.category||'standard',
   version:schema.version??null,duration_seconds:seconds,
   items:items.map(item=>JSON.parse(JSON.stringify(item))),
   interval:schema.interval?{...schema.interval}:null,
   samspel:samspel?JSON.parse(JSON.stringify(samspel)):null,
   rounds:schema.planned_for_time_rounds??schema.rounds??null,round_rep_sequence:schema.round_rep_sequence??null,ladder:schema.ladder?{...schema.ladder}:null
  },
  ...(isEmomFormat(format)?{emomIntervalSeconds:interval,...(['all','rotate'].includes(schema.emom_layout)?{emomLayout:schema.emom_layout}:{})}:{}),
  ...(format==='For Time'&&Number(schema.planned_for_time_rounds??schema.rounds)>0?{rounds:Number(schema.planned_for_time_rounds??schema.rounds)}:{}),
  ...(['Intervall','Tabata','Row Intervals','Stasjonssirkel'].includes(format)?{
   workSeconds:Number(schema.station_circuit?.work_seconds??schema.interval?.work_seconds??wod.timer_settings?.work_seconds)||(format==='Tabata'?20:45),
   restSeconds:Number.isFinite(Number(schema.station_circuit?.transition_seconds??schema.interval?.rest_seconds??wod.timer_settings?.rest_seconds))?Number(schema.station_circuit?.transition_seconds??schema.interval?.rest_seconds??wod.timer_settings?.rest_seconds):(format==='Tabata'?10:15),
   rounds:Number(schema.station_circuit?.rounds??schema.rounds??wod.timer_settings?.rounds)||(format==='Tabata'?8:3)
  }:{}),
  ...(['Couplet','Triplet'].includes(format)?{combinationMode:schema.combination_mode||'For Time'}:{}),
  ...(['Ladder','Death By'].includes(format)?{
   ladderStart:Number(schema.ladder?.start)||(format==='Death By'?1:2),
   ladderStep:Number(schema.ladder?.step)||(format==='Death By'?1:2),
   ladderDirection:schema.ladder?.direction||'up',
   ...(format==='Death By'?{deathByIntervalSeconds:Number(schema.ladder?.interval_seconds)||60}:{}),
   ...(format==='Ladder'?{rounds:Number(schema.rounds)||5}:{})
  }:{})
 }
 return {block,items}
}

const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])])):value

/** A linked block only inherits a library WOD's benchmark identity while unchanged. */
export function equivalentLibraryWodSource(part){
 if(part?.samspel||part?.source_wod_snapshot?.samspel)return null // no personal benchmark identity for team work
 const source=part?.source_wod_snapshot
 if(!source||!part?.source_wod_id||source.id!==part.source_wod_id)return null
 const normalizedFormat=isEmomFormat(source.format)?'EMOM':source.format
 if(part.format!==normalizedFormat)return null
 if(part.format==='For Time'&&Number(source.rounds)>0&&Number(part.rounds)!==Number(source.rounds))return null
 const sourceSeconds=Number(source.duration_seconds)
 const partSeconds=Number(part.duration_seconds)||Math.round(Number(part.minutes)*60)
 if(!Number.isFinite(sourceSeconds)||Math.abs(partSeconds-sourceSeconds)>1)return null
 const stored=source.items||[],current=part.items||[]
 if(!stored.length||current.length!==stored.length)return null
 for(let i=0;i<stored.length;i++){
  const a=stored[i],b=current[i]
  if(String(a.exercise_name||'').trim().toLowerCase()!==String(b.exercise_name||'').trim().toLowerCase())return null
  if(Boolean(a.is_rest)!==Boolean(b.is_rest))return null
  if(String(a.reps??'')!==String(b.reps??''))return null
  if(JSON.stringify(canonical(a.levels||{}))!==JSON.stringify(canonical(b.levels||{})))return null
 }
 if(isEmomFormat(part.format)){
  const original=emomIntervalSeconds(source.format,source.interval)
  if(original!==Number(part.emomIntervalSeconds||original))return null
 }
 if(part.format==='Ladder'||part.format==='Death By'){
  if(Number(source.ladder?.start||0)!==Number(part.ladderStart||0))return null
  if(Number(source.ladder?.step||0)!==Number(part.ladderStep||0))return null
  if(part.format==='Ladder'&&Number(source.rounds||0)!==Number(part.rounds||0))return null
  if(part.format==='Death By'&&Number(source.ladder?.interval_seconds||60)!==Number(part.deathByIntervalSeconds||60))return null
 }
 if(['Intervall','Tabata','Row Intervals','Stasjonssirkel'].includes(part.format)){
  const originalRounds=Number(source.rounds||0)
  if(originalRounds>0&&originalRounds!==Number(part.rounds||0))return null
  const originalWork=Number(source.interval?.work_seconds)
  if(originalWork>0&&originalWork!==Number(part.workSeconds||0))return null
  const originalRest=Number(source.interval?.rest_seconds)
  if(Number.isFinite(originalRest)&&originalRest!==Number(part.restSeconds||0))return null
 }
 return source.id
}


/** Copy a saved warmup as one leading logical Del 0, with its original timer blocks. */
export function prepareLibraryWarmup(wod,makeId=()=>crypto.randomUUID()){
 const schema=wod?.timer_settings?.workout_schema||{}
 if(!wod?.id||wod.is_archived||!(wod.category==='warmup'||schema.library_category==='warmup'))throw Error('Vel ein lagra WOD i kategorien Oppvarming.')
 const items=sortWodItems(getWodSchemaItems(schema))
 if(!items.length)throw Error('Oppvarminga manglar lagra øvingar.')
 const group=makeId()
 const sourceBlocks=wod.format===COMPOSITE_FORMAT?schema.composite_blocks:null
 const source=Array.isArray(sourceBlocks)&&sourceBlocks.length?sourceBlocks:null
 if(wod.format===COMPOSITE_FORMAT&&!source)throw Error('Oppvarminga manglar lagra øktdelar.')
 const entries=source?source.map(block=>({block,items:items.filter(item=>(item.block_id||item.blockId)===block.id)})):[prepareLibraryWodPart(wod,{id:makeId(),title:wod.name,transitionMode:'manual',transitionSeconds:0})]
 if(entries.some(entry=>!entry.items.some(item=>!item.is_rest))||entries.reduce((n,entry)=>n+entry.items.length,0)!==items.length)throw Error('Kontroller øvingskoplingane i den lagra oppvarminga.')
 const blocks=[],rows=[]
 for(const entry of entries){
  const original=JSON.parse(JSON.stringify(entry.block))
  if(original.samspel&&!samspelNoncompetitive(original.samspel))throw Error('Denne oppvarminga har konkurransebasert Samspel. Vel ei anna oppvarming.')
  const id=makeId()
  const block={...original,id,format:isEmomFormat(original.format)?'EMOM':original.format,...(isEmomFormat(original.format)?{emomIntervalSeconds:emomIntervalSeconds(original.format,{work_every_seconds:original.emomIntervalSeconds,work_every_minutes:original.interval?.work_every_minutes})}:{}),flowPurpose:original.flowPurpose==='build'?'build':'prep',flowReporting:'done',scoreMode:'none',warmup_group:group,warmup_source_wod_id:wod.id,warmup_source_wod_name:wod.name}
  delete block.items
  delete block.source_wod_snapshot // never inherit benchmark identity from a prep block
  delete block.source_wod_id
  delete block.source_wod_name
  blocks.push(block)
  for(const item of entry.items)rows.push({...JSON.parse(JSON.stringify(item)),block_id:id,warmup_phase:item.warmup_phase||'specific_prep'})
 }
 return {blocks,items:rows}
}
