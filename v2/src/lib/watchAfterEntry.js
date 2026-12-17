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


// A shared Buy-in receipt is deliberately separate from score_distance and sets.
export function sharedBuyInReceipt(data){
 const b=data?.buy_in
 if(data?.participation_verified!=='partner'||data.team_score!==true||data.score_scope!=='team'||!b||!knownId(b.block_id))return null
 if(!Number.isFinite(b.planned_team_meters)||b.planned_team_meters<=0)return null
 if(b.team_meters!==null&&b.team_meters!==b.planned_team_meters)return null
 if(b.personal_meters!==null&&(!Number.isFinite(b.personal_meters)||b.personal_meters<0||b.personal_meters>b.planned_team_meters))return null
 return b
}
export function personalBuyInPatch(data,value){
 const receipt=sharedBuyInReceipt(data)
 if(!receipt)throw Error('Ikkje eit gyldig felles Buy-in-resultat.')
 const raw=String(value??'').trim().replace(',','.')
 const meters=raw===''?null:/^\d+(?:\.\d+)?$/.test(raw)?Number(raw):NaN
 if(meters!==null&&(!Number.isFinite(meters)||meters<0||meters>receipt.planned_team_meters))throw Error('Oppgi faktisk personleg distanse mellom 0 og '+receipt.planned_team_meters+' m.')
 return {result_data:{...data,buy_in:{...receipt,personal_meters:meters}}}
}
