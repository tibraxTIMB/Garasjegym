import {isEmomFormat} from './wodEngine.js'

const composite='Samansett økt'
const singleFormats=new Set(['AMRAP','Tabata','Intervall','For Time','Chipper','Strength'])
const knownId=id=>typeof id==='string'&&id.length>0
const prepOnly=b=>Boolean(b.warmup_group)||b.flowPurpose==='prep'||b.flowReporting==='done'||b.session_timer_settings?.workout_schema?.prep_only===true

// A watch receipt can contain only the visited prefix of a composite plan.
// Use its saved plan, never a currently editable library WOD or invented rows.
export function watchAfterEntryComplete(receipt,summaries,format){
 if(receipt?.source!=='handgelenk'||receipt.version!==3||receipt.format!==format||!Array.isArray(summaries))return false
 const blocks=receipt.wod_engine?.blocks
 if(format!==composite){
  // The current watch compiler emits exactly one standalone 'main' result.
  if(!singleFormats.has(format)&&!isEmomFormat(format))return false
  if(Array.isArray(blocks)&&blocks.length>1)return false
  return summaries.length===1&&summaries[0]?.id==='main'&&summaries[0].completed===true
 }
 if(!Array.isArray(blocks)||!blocks.length)return false
 const all=new Set(),required=new Set(),seen=new Set()
 for(const block of blocks){
  if(!knownId(block?.id)||all.has(block.id))return false
  all.add(block.id)
  if(!prepOnly(block))required.add(block.id)
 }
 if(!required.size)return false
 for(const row of summaries){
  if(!all.has(row?.id)||seen.has(row.id))return false
  seen.add(row.id)
  if(required.has(row.id)&&row.completed!==true)return false
 }
 return [...required].every(id=>seen.has(id))
}
