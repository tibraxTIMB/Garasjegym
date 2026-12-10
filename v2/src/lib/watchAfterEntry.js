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
  if(required.has(row.id)&&(row.completed!==true||row.score_pending===true))return false
 }
 return [...required].every(id=>seen.has(id))
}

// Explicit deferred watch distance belongs to the exact stored receipt and
// block, never the current editable WOD or an invented repetition set.
export function pendingWatchDistances(receipt){
 if(receipt?.source!=='handgelenk'||receipt.version!==3||receipt.format!==composite||receipt.participation_verified!=='individual')return []
 const blocks=receipt.wod_engine?.blocks,summary=receipt.block_summary
 if(!Array.isArray(blocks)||!Array.isArray(summary))return []
 return summary.filter(row=>row?.score_pending===true&&row.scoreMode==='distance'&&row.distance==null&&knownId(row.id)&&Number(row.elapsed)>0&&summary.filter(r=>r.id===row.id).length===1&&blocks.filter(b=>b.id===row.id).length===1&&blocks.some(b=>b.id===row.id&&b.format==='AMRAP'&&b.scoreMode==='distance'&&!prepOnly(b)))
}
export function watchDistancePatch(workout,blockId,raw){
 const data=workout?.result_data
 const row=pendingWatchDistances(data).find(r=>r.id===blockId)
 const value=String(raw??'').trim()===''?NaN:Number(raw)
 if(!row||!Number.isFinite(value)||value<0||value>1000000)throw Error('Oppgi faktisk rodistanse i meter.')
 const summary=data.block_summary.map(r=>r.id===blockId?{...r,distance:value,score_pending:false}:r)
 const primary=Array.isArray(data.block_primary_results)?data.block_primary_results:[]
 const result={...data,block_summary:summary,block_primary_results:[...primary.filter(p=>(p.block_id||p.id)!==blockId),{block_id:blockId,title:row.title||'Øktdel',type:'distance',label:'Total distanse',value,unit:'m'}]}
 const complete=watchAfterEntryComplete(result,summary,workout.format)
 return {result_data:{...result,completed:complete,completion_status:complete?'completed':'incomplete'}}
}
