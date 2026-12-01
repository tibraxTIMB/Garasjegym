import {labWod} from './tabletLabProtocol.js'
import {plannedAnatomyRows,anatomyForExercise,MUSCLE_LABELS} from './anatomicalIntelligence.js'
import {makeSkillPart,skillConcept} from './skillProgressions.js'
const KEY='gg.werkstatt.wod-project.v1.'
const MAX=40, BYTES=2500000
export function readWodProject(actor,storage=globalThis.localStorage){
 if(!actor) return {title:'WOD-produksjon',entries:[]}
 const raw=storage.getItem(KEY+actor)
 if(!raw)return {title:'WOD-produksjon',entries:[]}
 const p=JSON.parse(raw)
 if(p.version!==1||typeof p.title!=='string'||!Array.isArray(p.entries)||p.entries.length>MAX)throw Error('Ugyldig lokalt prosjekt. Eksporter eller ta vare på eksisterande data før endring.')
 return {title:p.title,entries:p.entries.map(e=>({id:String(e.id),sourceId:e.sourceId||null,reviewed:e.reviewed===true,wod:{...labWod(e.wod),is_published:false}}))}
}
export function saveWodProject(actor,project,storage=globalThis.localStorage){
 if(!actor||!Array.isArray(project.entries)||project.entries.length>MAX||!project.title.trim())throw Error('Prosjektet må ha namn og maks 40 arbeidskopiar.')
 const doc={version:1,title:project.title.slice(0,160),entries:project.entries.map(e=>({id:e.id,sourceId:e.sourceId||null,reviewed:e.reviewed===true,wod:{...labWod(e.wod),is_published:false}}))}
 const raw=JSON.stringify(doc)
 if(raw.length>BYTES)throw Error('Prosjektet er for stort for lokal lagring. Eksporter først.')
 storage.setItem(KEY+actor,raw);if(storage.getItem(KEY+actor)!==raw)throw Error('Lagring ikkje stadfesta.')
 return doc
}
export function addProjectWod(project,wod,id,sourceId=null){
 if(!id||project.entries.some(e=>e.id===id)||project.entries.length>=MAX)throw Error('Prosjektet har nådd grensa eller ID finst.')
 return {...project,entries:[...project.entries,{id,sourceId,reviewed:false,wod:{...labWod(wod),is_published:false}}]}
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
