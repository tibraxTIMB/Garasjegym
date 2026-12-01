import {stableJson,same,authorizeLibrary} from './stacheldraht.js'
import {assertPlanSources} from './werkstattExchange.js'
import {labPlan,labWod} from './tabletLabProtocol.js'
const PREFIX='gg.werkstatt.freigabe.v1.'
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const FIELDS='id,title,description,template_type,weeks,sessions_per_week,focus_areas,sessions,created_by,is_active'
export function planReleasePayload(plan,title){
 const name=String(title||'').trim()
 if(!name||name.length>160)throw Error('Planmalen må ha namn.')
 labPlan({...plan,title:name})
 const sessions=plan.sessions.map((s,i)=>{
  if(s.sequence_no!==i+1||!['training','information','assessment'].includes(s.session_kind)||s.session_kind==='information'&&s.wod_id)throw Error('Ugyldig øktstruktur.')
  let snapshot=null
  if(s.wod_id){const w=s.workout_snapshot;if(!w||w.id!==s.wod_id)throw Error('WOD-ID og snapshot må samsvara.');labWod({...w,name:w.wod_title||w.title})
   snapshot={id:w.id,title:w.title,wod_title:w.wod_title,format:w.format,duration_minutes:w.duration_minutes,movements:w.movements,notes:w.notes,timer_settings:w.timer_settings}}
  return {sequence_no:s.sequence_no,week_no:s.week_no,day_no:s.day_no,title:s.title,session_kind:s.session_kind,estimated_minutes:s.estimated_minutes,wod_id:s.wod_id||null,focus_area:s.focus_area||'',workout_snapshot:snapshot}
 })
 const counts={};for(const s of sessions)counts[s.week_no]=(counts[s.week_no]||0)+1
 const weeks=Math.max(...sessions.map(s=>s.week_no)),per=Math.max(...Object.values(counts))
 if(per>7||weeks!==plan.weeks||per!==plan.sessions_per_week)throw Error('Kontroller veker og øktfrekvens.')
 return {title:name,description:'Importert og kontrollert i Werkstatt',template_type:'training_plan',weeks,sessions_per_week:per,focus_areas:[],sessions,is_active:true}
}
export function readReleaseQueue(actor,storage=globalThis.localStorage){
 if(!actor)throw Error('Administratorkonto manglar.')
 const raw=storage.getItem(PREFIX+actor);if(!raw)return []
 const doc=JSON.parse(raw);if(doc.version!==1||!Array.isArray(doc.plans)||doc.plans.length>12)throw Error('Lokalt publiseringsarkiv er ugyldig. Ikkje overskriv arkivet.')
 return doc.plans.map(e=>{if(!UUID.test(e.id))throw Error('Ugyldig plan-ID.');return {id:e.id,payload:planReleasePayload(e.payload,e.payload.title),receipt:e.receipt===true}})
}
export function saveReleaseQueue(actor,rows,storage=globalThis.localStorage){
 if(!actor||!Array.isArray(rows)||rows.length>12)throw Error('Maks 12 planmalar i publiseringskøen.')
 const raw=JSON.stringify({version:1,plans:rows});if(raw.length>2500000)throw Error('Publiseringskøen er for stor.')
 storage.setItem(PREFIX+actor,raw);if(storage.getItem(PREFIX+actor)!==raw)throw Error('Lokal lagring ikkje stadfesta.');return rows
}
export function stageReleasePlan(actor,plan,title,id,storage=globalThis.localStorage){
 if(!UUID.test(id))throw Error('Ugyldig plan-ID.')
 const payload=planReleasePayload(plan,title),rows=readReleaseQueue(actor,storage)
 if(rows.some(r=>same(r.payload,payload)))throw Error('Denne planutgåva ligg allereie i køen.')
 if(rows.some(r=>r.id===id))throw Error('Plan-ID finst.')
 return saveReleaseQueue(actor,[...rows,{id,payload,receipt:false}],storage)
}
export async function publishReleasePlan(client,profile,entry,approval){
 if(!entry||entry.receipt||!UUID.test(entry.id)||approval!==stableJson(entry))throw Error('Kontroller planutgåva før godkjenning.')
 if(profile?.role!=='admin')throw Error('Berre administrator kan publisera frå Werkstatt.')
 const actor=await authorizeLibrary(client,profile),admin=await client.rpc('is_admin')
 if(admin.error||admin.data!==true)throw Error('Administratortilgangen kunne ikkje stadfestast.')
 const payload={id:entry.id,...planReleasePayload(entry.payload,entry.payload.title),created_by:actor}
 const verify=row=>!!row&&Object.entries(payload).every(([k,v])=>same(row[k],v))
 const read=()=>client.from('pt_program_templates').select(FIELDS).eq('id',entry.id).maybeSingle()
 const existing=await read();if(existing.error)throw existing.error
 if(existing.data){if(!verify(existing.data))throw Error('Plan-ID finst med anna innhald. Ingen overskriving.');return existing.data}
 const ids=[...new Set(payload.sessions.map(s=>s.wod_id).filter(Boolean))],wods=[]
 for(let i=0;i<ids.length;i+=50){const r=await client.from('wods').select('id,name,format,duration_minutes,movements,notes,timer_settings,is_published,is_archived').in('id',ids.slice(i,i+50));if(r.error)throw r.error;wods.push(...(r.data||[]))}
 assertPlanSources(payload.sessions,wods)
 const saved=await client.from('pt_program_templates').insert(payload).select(FIELDS).single()
 if(saved.error||!verify(saved.data)){const retry=await read();if(!retry.error&&verify(retry.data))return retry.data;throw saved.error||Error('Lagring ikkje stadfesta. Prøv same plan-ID att.')}
 const confirmed=await read();if(confirmed.error||!verify(confirmed.data))throw Error('Etterkontroll feila. Prøv same plan-ID att.')
 return confirmed.data
}
export function releaseRows(wods=[],plans=[]){
 return [...wods.map(e=>({id:e.id,kind:'wod',title:e.receipt?.name||e.wod.name,state:e.receipt?'sent':e.validated&&e.reviewed?'ready':e.validated?'review':'draft',entry:e})),...plans.map(e=>({id:e.id,kind:'plan',title:e.payload.title,state:e.receipt?'sent':'ready',entry:e}))]
}

export async function verifyReleasePlan(client,entry){
 if(!entry?.receipt||!UUID.test(entry.id))throw Error('Planmalen manglar kvittering.')
 const r=await client.from('pt_program_templates').select(FIELDS).eq('id',entry.id).maybeSingle()
 if(r.error)throw r.error
 if(!r.data)return 'missing'
 if(r.data.id!==entry.id||r.data.is_active!==true)return 'unavailable'
 return Object.entries(entry.payload).every(([k,v])=>same(r.data[k],v))?'matched':'changed'
}
