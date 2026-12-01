import {stableJson,same,authorizeLibrary} from './stacheldraht.js'
import {labWod} from './tabletLabProtocol.js'
import {plannedAnatomyRows,anatomyForExercise,MUSCLE_LABELS} from './anatomicalIntelligence.js'
import {makeSkillPart,skillConcept} from './skillProgressions.js'
const KEY='gg.werkstatt.wod-project.v1.'
const MAX=40, BYTES=2500000
const uuid=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
const entryRecord=e=>({id:String(e.id),sourceId:e.sourceId||null,reviewed:e.reviewed===true,validated:e.validated===true,receipt:e.receipt?.id===e.id?{id:e.id,name:String(e.receipt.name||''),published:e.receipt.published===true}:null,wod:{...labWod(e.wod),is_published:false}})

export function readWodProject(actor,storage=globalThis.localStorage){
 if(!actor) return {title:'WOD-produksjon',entries:[]}
 const raw=storage.getItem(KEY+actor)
 if(!raw)return {title:'WOD-produksjon',entries:[]}
 const p=JSON.parse(raw)
 if(p.version!==1||typeof p.title!=='string'||!Array.isArray(p.entries)||p.entries.length>MAX)throw Error('Ugyldig lokalt prosjekt. Eksporter eller ta vare på eksisterande data før endring.')
 return {title:p.title,entries:p.entries.map(entryRecord)}
}
export function saveWodProject(actor,project,storage=globalThis.localStorage){
 if(!actor||!Array.isArray(project.entries)||project.entries.length>MAX||!project.title.trim())throw Error('Prosjektet må ha namn og maks 40 arbeidskopiar.')
 const doc={version:1,title:project.title.slice(0,160),entries:project.entries.map(entryRecord)}
 const raw=JSON.stringify(doc)
 if(raw.length>BYTES)throw Error('Prosjektet er for stort for lokal lagring. Eksporter først.')
 storage.setItem(KEY+actor,raw);if(storage.getItem(KEY+actor)!==raw)throw Error('Lagring ikkje stadfesta.')
 return doc
}
export function addProjectWod(project,wod,id,sourceId=null,validated=false){
 if(!id||project.entries.some(e=>e.id===id)||project.entries.length>=MAX)throw Error('Prosjektet har nådd grensa eller ID finst.')
 return {...project,entries:[...project.entries,{id,sourceId,reviewed:false,validated:validated===true,receipt:null,wod:{...labWod(wod),is_published:false}}]}
}
export function plannedCoverage(wods=[]){
 const muscles={},modes={},patterns={},unknown=new Set();let total=0,classified=0,missing=0,patternMissing=0
 for(const w of wods){
  const schema=w?.timer_settings?.workout_schema,items=schema?.items
  if(Array.isArray(schema?.analysis?.tags)){for(const tag of new Set(schema.analysis.tags.filter(t=>typeof t==='string')))patterns[tag]=(patterns[tag]||0)+1}else patternMissing++
  if(!Array.isArray(items)){missing++;continue}
  for(const row of plannedAnatomyRows(items)){
   total++;const p=anatomyForExercise(row.exerciseName)
   if(!p){unknown.add(row.exerciseName);continue}
   classified++;modes[p.mode||'ukjend']=(modes[p.mode||'ukjend']||0)+1
   for(const role of ['primary','secondary','stabilizing'])for(const m of p[role]){const r=muscles[m]||{id:m,label:MUSCLE_LABELS[m]||m,primary:0,secondary:0,stabilizing:0};r[role]++;muscles[m]=r}
  }
 }
 return {total,classified,missing,unknown:[...unknown].sort(),modes,patterns,patternMissing,muscles:Object.values(muscles).sort((a,b)=>b.primary-a.primary||a.label.localeCompare(b.label,'nn'))}
}
export function progressionDraft(id,from,to){
 const c=skillConcept(id)
 if(!c||!Number.isInteger(from)||!Number.isInteger(to)||from<1||to<from||to>c.steps.length)throw Error('Vel gyldige steg.')
 return {title:c.label+' · steg '+from+'–'+to,description:'Arbeidsmal. PT vurderer kvart steg før progresjon.',steps:Array.from({length:to-from+1},(_,i)=>{const {skill}=makeSkillPart(id,from+i);return {title:skill.title,description:[skill.description,skill.precaution].filter(Boolean).join(' '),exercises:skill.drills.join('\n'),criteria:skill.criterion,wod_id:''}})}
}
export function compareLinkedPlan(programs,sessions,logs,memberId){
 const ids=new Set(programs.filter(p=>p.client_id===memberId&&!p.archived_at).map(p=>p.id))
 const byLog=new Map(logs.filter(l=>l.member_id===memberId).map(l=>[l.id,l]))
 const used=new Map();for(const s of sessions)if(ids.has(s.program_id)&&!s.archived_at&&s.workout_log_id)used.set(s.workout_log_id,(used.get(s.workout_log_id)||0)+1)
 return sessions.filter(s=>ids.has(s.program_id)&&!s.archived_at&&s.status!=='cancelled'&&!['information','rest'].includes(s.session_kind)).map(s=>{
  const linked=s.workout_log_id&&used.get(s.workout_log_id)===1?byLog.get(s.workout_log_id):null
  const n=linked?.result_data?.elapsed_seconds,plan=Number(s.estimated_minutes)
  const seconds=typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null
  return {id:s.id,title:s.title,date:s.scheduled_date||null,status:s.status,plannedMinutes:plan>0?plan:null,actualSeconds:seconds,linked:!!linked,ambiguous:!!s.workout_log_id&&used.get(s.workout_log_id)>1,deltaMinutes:seconds!=null&&plan>0?seconds/60-plan:null}
 })
}

export function replaceProjectWod(project,id,wod,expected=null){
 const entry=project.entries.find(e=>e.id===id)
 if(!entry||entry.receipt)throw Error('Arbeidskopien er overført eller finst ikkje. Opprett ein ny variant.')
 if(expected&&!same(entryRecord(expected),entryRecord(entry)))throw Error('Arbeidskopien er endra i eit anna vindauge. Opna han på nytt.')
 return {...project,entries:project.entries.map(e=>e.id===id?{...e,wod:{...labWod(wod),is_published:false},validated:true,reviewed:false}:e)}
}
// Exact canonical payload; transfer is INSERT ONLY. Local review is a workflow aid,
// never the authorization boundary. Existing authenticated RLS remains authoritative.
export function projectReleaseReview(entry,name){
 if(!entry||!uuid(entry.id)||entry.receipt||!entry.validated||!entry.reviewed)throw Error('Opna kladden i byggjaren, valider og gjennomgå før overføring.')
 const w=labWod(entry.wod),schema=w.timer_settings.workout_schema
 const title=String(name||'').trim()
 if(!title||title.length>120||schema.version!==6||schema.format!==w.format||!schema.items.length||!Array.isArray(schema.wod_engine?.blocks)||!schema.wod_engine.blocks.length)throw Error('Kontroller namn og treningsskjema i WOD-byggjaren.')
 const {id:ignored,...payload}=w
 return {id:entry.id,sourceId:entry.sourceId||null,payload:{...payload,name:title,is_published:true,is_archived:false}}
}
const TRANSFER_FIELDS='id,name,category,format,duration_minutes,movements,notes,is_published,is_archived,timer_settings,created_by'
export async function transferProjectWod(client,profile,entry,review,approval){
 if(!review||approval!==stableJson(review)||!same(review,projectReleaseReview(entry,review.payload.name)))throw Error('Arbeidskopien er endra. Kontroller overføringa på nytt.')
 if(profile?.role!=='admin')throw Error('Berre administrator kan overføra frå Werkstatt.')
 const actor=await authorizeLibrary(client,profile)
 const admin=await client.rpc('is_admin')
 if(admin.error||admin.data!==true)throw Error('Administratortilgangen kunne ikkje stadfestast.')
 const payload={id:review.id,...review.payload,created_by:actor}
 const verify=row=>!!row&&Object.entries(payload).every(([key,value])=>same(row[key],value))
 const read=()=>client.from('wods').select(TRANSFER_FIELDS).eq('id',review.id).maybeSingle()
 const existing=await read()
 if(existing.error)throw existing.error
 if(existing.data){if(!verify(existing.data))throw Error('ID finst med anna innhald. Ingen overskriving. Kontroller biblioteket.');return existing.data}
 // A stable UUID makes retry after an interrupted response idempotent.
 const saved=await client.from('wods').insert(payload).select(TRANSFER_FIELDS).single()
 if(saved.error||!saved.data){const retry=await read();if(!retry.error&&verify(retry.data))return retry.data;throw saved.error||Error('Overføringa vart ikkje stadfesta. Kontroller biblioteket før nytt forsøk.')}
 if(!verify(saved.data))throw Error('Etterkontrollen avvik. Ingen ny overføring før biblioteket er kontrollert.')
 const confirmed=await read()
 if(confirmed.error||!verify(confirmed.data))throw Error('WOD vart lagra, men ny lesekontroll feila. Prøv same overføring igjen.')
 return confirmed.data
}

/** Read-only verification of historical transfer against current shared library. */
export function inspectProjectReceipt(entry,row){
 if(!entry?.receipt||entry.receipt.id!==entry.id)throw Error('Lokal overføringskvittering manglar.')
 if(!row)return {status:'missing',row:null}
 if(row.id!==entry.id)throw Error('Feil WOD-ID i lesesvaret.')
 if(row.is_archived||row.is_published!==true)return {status:'unavailable',row:null}
 const {id:ignored,...expected}=labWod(entry.wod)
 const payload={...expected,name:entry.receipt.name,is_published:true,is_archived:false}
 const changed=Object.keys(payload).filter(key=>!same(row[key],payload[key]))
 return {status:changed.length?'changed':'matched',changed,row:labWod(row)}
}
export async function verifyProjectReceipt(client,entry){
 if(!entry?.receipt)throw Error('Lokal overføringskvittering manglar.')
 const r=await client.from('wods').select(TRANSFER_FIELDS).eq('id',entry.id).maybeSingle()
 if(r.error)throw r.error
 return inspectProjectReceipt(entry,r.data)
}

// Shared by both approval surfaces. A later local edit must not be mislabeled as
// the already-published revision; retain the new draft and surface the conflict.
export function recordWodTransfer(project,expected,row){
 const e=project.entries.find(x=>x.id===row?.id)
 if(!e||!expected||e.id!==expected.id||!same(entryRecord(e),entryRecord(expected)))throw Error('Lokal kladd endra etter overføring. Kontroller biblioteket.')
 const review=projectReleaseReview(expected,row.name)
 if(!Object.entries(review.payload).every(([key,value])=>same(row[key],value)))throw Error('Publisert innhald samsvarar ikkje med godkjend kladd.')
 return {...project,entries:project.entries.map(x=>x.id===row.id?{...x,receipt:{id:row.id,name:row.name,published:row.is_published}}:x)}
}
