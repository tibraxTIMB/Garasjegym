import {COMPOSITE_FORMAT,compositeBlockForTimer,compositeBlockDuration,validateCompositeBlocks} from './compositeWod.js'
import {getWodSchemaItems,sortWodItems} from './wodOrdering.js'
const clone=v=>JSON.parse(JSON.stringify(v))
const stripKeys=new Set(['source_wod_id','source_wod_name','source_wod_snapshot','benchmark_source_wod_id','warmup_source_wod_id','warmup_source_wod_name','session_wod_ids','assignment_id','program_session_id','result_data','participant_results','completed','completion_status','manual_swaps','block_results','score_rounds','score_reps','elapsed','laps'])
function clean(v){if(Array.isArray(v))return v.map(clean);if(v&&typeof v==='object')return Object.fromEntries(Object.entries(v).filter(([k])=>!stripKeys.has(k)).map(([k,x])=>[k,clean(x)]));return v}
export function reusablePartIds(wod){const s=wod?.timer_settings?.workout_schema;return Array.isArray(s?.composite_blocks)?s.composite_blocks.filter(b=>b?.id&&b.format&&!b.warmup_group&&!b.session_timer_settings).map(b=>b.id):[]}
export function extractWodPart(wod,partId,name){
 const title=String(name??'').trim();if(!title||title.length>160)throw Error('Gi WOD-en eit namn (1–160 teikn).')
 const s=wod?.timer_settings?.workout_schema,blocks=s?.composite_blocks
 if(!reusablePartIds(wod).includes(partId))throw Error('Denne delen kan ikkje kopierast trygt enno.')
 const original=blocks.find(b=>b.id===partId);if(blocks.filter(b=>b.id===partId).length!==1)throw Error('Utydeleg øktdel.')
 const rows=sortWodItems(getWodSchemaItems(s)).filter(x=>(x.block_id||x.blockId)===partId)
 if(!rows.some(x=>!x.is_rest))throw Error('Legg til minst ei øving.')
 const items=rows.map((x,i)=>({...clean(clone(x)),block_id:partId,sort_order:i+1}))
 const configured=s.wod_engine?.blocks?.find(b=>b.id===partId)
 const block={...clean(clone(original)),itemsCount:items.filter(x=>!x.is_rest).length,transitionMode:'manual',transitionSeconds:0}
 delete block.items;delete block.warmup_group
 const seconds=compositeBlockDuration(block,block.itemsCount)
 if(!(seconds>0))throw Error('Delen manglar gyldig tid.')
 if(block.minutes==null)block.minutes=seconds/60
 const issue=validateCompositeBlocks([block],items,{allowSingle:true});if(issue)throw Error(issue)
 const runtime=compositeBlockForTimer({...block,items},0)
 const engineBlock={...clean(clone(configured||{})),...runtime,items:runtime.items,transitionMode:'manual',transitionSeconds:0}
 const engine={version:2,participation:'individual',participant_count:1,collaboration:'solo',scoring:{type:'reps',fields:['reps']},blocks:[engineBlock]}
 return {name:title,category:'main',format:COMPOSITE_FORMAT,duration_minutes:Math.ceil(seconds/60),movements:items.map((x,i)=>(i+1)+'. '+(x.exercise_name||x.name||'Pause')).join('\n'),notes:'',is_published:false,timer_settings:{duration_seconds:seconds,workout_schema:{version:6,format:COMPOSITE_FORMAT,standalone_part:true,library_category:'standard',duration_seconds:seconds,duration_minutes:Math.ceil(seconds/60),prescription:s.prescription||'rx',intensity:s.intensity||2,composite_blocks:[{...block,duration_seconds:seconds}],items,wod_engine:engine}}}
}
export function snapshotReusableParts(wod){return reusablePartIds(wod).flatMap(id=>{try{const b=wod.timer_settings.workout_schema.composite_blocks.find(x=>x.id===id);return [{id,title:b.title||b.format,wod:extractWodPart(wod,id,b.title||b.format)}]}catch{return []}})}
export async function saveExtractedWod(client,payload,expectedMemberId){
 const {data,error}=await client.auth.getUser();const user=data?.user
 if(error||!user||(expectedMemberId&&user.id!==expectedMemberId))throw Error('Logg inn på nytt.')
 const p=await client.from('profiles').select('id,role,active,membership_status').eq('id',user.id).single()
 if(p.error||p.data?.id!==user.id||p.data?.active!==true||p.data?.membership_status!=='approved'||!['admin','manager'].includes(p.data.role))throw Error('Berre administrator og driftsansvarleg kan lagra WOD-ar.')
 const {data:saved,error:e}=await client.from('wods').insert({...payload,created_by:user.id,is_published:false}).select('id').single()
 if(e||!saved?.id)throw e||Error('Lagringa er ikkje stadfesta. Sjekk biblioteket før du prøver igjen.')
 return saved.id
}
