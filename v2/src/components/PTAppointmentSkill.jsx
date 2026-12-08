import {useEffect,useRef,useState} from 'react'
import {SKILL_CONCEPTS,skillConcept,makeSkillPart,skillAssessmentRows,suggestedSkillStage} from '../lib/skillProgressions.js'
import {appointmentSkillRow,readAppointmentSkill} from '../lib/appointmentSkill.js'
import {supabase} from '../lib/supabase.js'
import SkillProgress from './SkillProgress.jsx'

export default function PTAppointmentSkill({session,rows=[],actorId,coach=false,onChanged=()=>{}}){
 const [open,setOpen]=useState(false),[concept,setConcept]=useState('pullup'),[stage,setStage]=useState(1),[minutes,setMinutes]=useState(5),[phase,setPhase]=useState('technique')
 const [review,setReview]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 const [progress,setProgress]=useState({memberId:null,rows:[],state:'idle'})
 const own=session.client_id===actorId
 const canCoach=coach&&session.client_id&&!own
 const canEdit=canCoach&&['planned','published'].includes(session.status)&&new Date(session.starts_at)>new Date()
 useEffect(()=>{
  if(!open||!canEdit)return
  let live=true;setProgress({memberId:session.client_id,rows:[],state:'loading'})
  supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level').eq('member_id',session.client_id).eq('concept_version',1).then(({data,error:e})=>{
   if(!live)return
   const valid=skillAssessmentRows(data,session.client_id)
   if(e||!Array.isArray(data)||valid.length!==data.length){setProgress({memberId:session.client_id,rows:[],state:'error'});return}
   const active=valid.filter(r=>!suggestedSkillStage(r.concept_id,valid,session.client_id)?.complete)
   setProgress({memberId:session.client_id,rows:active,state:'ready'})
   const first=active.find(r=>r.concept_id===concept)||active[0]
   if(first){setConcept(first.concept_id);setStage(first.assessed_level+1)}
  }).catch(()=>{if(live)setProgress({memberId:session.client_id,rows:[],state:'error'})})
  return()=>{live=false}
 },[open,canEdit,session.client_id])
 const activeRows=progress.memberId===session.client_id&&progress.state==='ready'?progress.rows:[]
 const parts=rows.filter(r=>r.session_id===session.id).flatMap(row=>{const part=readAppointmentSkill(row);return part?[{row,part}]:[]})
 if(!session.client_id||(!own&&!canCoach)||!canEdit&&!parts.length)return null
 const selected=makeSkillPart(concept,stage,minutes)
 async function add(){
  if(!canEdit||lock.current||!activeRows.some(r=>r.concept_id===concept)||parts.some(p=>p.part.skill.concept_id===concept)){setError('Denne ferdigheita er allereie planlagd i timen.');return}
  lock.current=true;setBusy(true);setError('')
  try{
   const {data:assessment,error:assessmentError}=await supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level').eq('member_id',session.client_id).eq('concept_version',1).eq('concept_id',concept)
   const next=suggestedSkillStage(concept,assessment||[],session.client_id)
   if(assessmentError||!next||next.assessed===null||next.complete||stage>next.stage)throw Error('Progresjonsnivået er endra. Opna timen på nytt.')
   const payload=appointmentSkillRow(session.id,concept,stage,minutes,phase,Math.max(-1,...rows.map(r=>Number(r.sort_order)||0))+1)
   const {data,error:e}=await supabase.from('pt_session_exercises').insert(payload).select('id,session_id').single()
   if(e||!data?.id||data.session_id!==session.id)throw e||Error('Lagringa vart ikkje stadfesta.')
   setOpen(false);await onChanged()
  }catch(e){setError(e.message||'Kunne ikkje lagra øktdelen.')}finally{lock.current=false;setBusy(false)}
 }
 async function remove(row){
  if(!canEdit||lock.current||row.session_id!==session.id||!readAppointmentSkill(row)||!window.confirm('Fjerna den planlagde progresjonsdelen? Godkjende steg og treningslogg blir ikkje endra.'))return
  lock.current=true;setBusy(true);setError('')
  try{const {data,error:e}=await supabase.from('pt_session_exercises').delete().eq('id',row.id).eq('session_id',session.id).select('id').maybeSingle();if(e||data?.id!==row.id)throw e||Error('Fjerninga vart ikkje stadfesta.');await onChanged()}catch(e){setError(e.message||'Kunne ikkje fjerna øktdelen.')}finally{lock.current=false;setBusy(false)}
 }
 return <section className="gg-appointment-skill" aria-label="Progresjonsdelar i PT-timen">
  {parts.length>0&&<h4>Valfri ferdigheitstrening</h4>}
  {parts.map(({row,part})=><article key={row.id}><strong>{part.name} · steg {part.skill.stage}</strong><small>{part.skill.minutes} min · {row.phase==='cooldown'?'Til slutt':'Etter oppvarming'}</small><details><summary>{part.skill.title}</summary><p>{part.skill.description}</p><small>Øv: {part.skill.drills.join(' · ')}</small><p><b>Godkjenn når:</b> {part.skill.criterion}</p></details>{canCoach&&<button type="button" className="secondary-button" onClick={()=>setReview(review===row.id?null:row.id)}>{review===row.id?'Lukk vurdering':'Vurder steget'}</button>}{canEdit&&<button type="button" className="text-button" disabled={busy} onClick={()=>remove(row)}>Fjern frå timen</button>}{review===row.id&&canCoach&&<SkillProgress key={row.id} memberId={session.client_id} actorId={actorId} coach focusConcept={part.skill.concept_id} focusStage={part.skill.stage}/>}</article>)}
  {canEdit&&<button type="button" className="secondary-button" aria-expanded={open} disabled={busy} onClick={()=>setOpen(v=>!v)}>{open?'Lukk':'Legg til progresjonsdel'}</button>}
  {open&&canEdit&&<div className="gg-appointment-skill-form">{progress.state==='loading'&&<small>Hentar aktive progresjonar …</small>}{progress.state==='error'&&<p role="alert">Progresjonsstatus kunne ikkje hentast.</p>}{progress.state==='ready'&&!activeRows.length&&<small>Start ein progresjon i kunden si PT-oversikt først.</small>}{activeRows.length>0&&<><label>Aktiv ferdigheit<select value={concept} onChange={e=>{setConcept(e.target.value);setStage(suggestedSkillStage(e.target.value,activeRows,session.client_id)?.stage||1)}}>{SKILL_CONCEPTS.filter(c=>activeRows.some(r=>r.concept_id===c.id)).map(c=><option key={c.id} value={c.id}>{c.label}</option>)}</select></label><div role="group" aria-label="Steg">{skillConcept(concept).steps.map((_,i)=><button type="button" key={i} aria-pressed={stage===i+1} disabled={i+1>(suggestedSkillStage(concept,activeRows,session.client_id)?.stage||1)} onClick={()=>setStage(i+1)}>{i+1}</button>)}</div><strong>{selected.skill.title}</strong><small>{selected.skill.description}</small><small>Godkjenn når: {selected.skill.criterion}</small><div role="group" aria-label="Tid">{[5,10].map(n=><button type="button" key={n} aria-pressed={minutes===n} onClick={()=>setMinutes(n)}>{n} min</button>)}</div><div role="group" aria-label="Plassering">{[['technique','Etter oppvarming'],['cooldown','Til slutt']].map(([id,label])=><button type="button" key={id} aria-pressed={phase===id} onClick={()=>setPhase(id)}>{label}</button>)}</div><button type="button" className="primary-button" disabled={busy||parts.some(p=>p.part.skill.concept_id===concept)} onClick={add}>Lagre i timen</button><small>Planlegging er ikkje godkjenning av steget.</small></>}</div>}
  {error&&<p role="alert">{error}</p>}
 </section>
}
