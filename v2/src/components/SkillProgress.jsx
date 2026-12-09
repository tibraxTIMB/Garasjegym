import {useEffect,useRef,useState} from 'react'
import {CheckCircle2,Plus,Target,X} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {SKILL_CONCEPTS,skillConcept,suggestedSkillStage,skillAssessmentRows} from '../lib/skillProgressions.js'
import ExerciseMark from './ExerciseMark.jsx'
import {useFlowConfirm,FlowConfirmDialog} from './FlowEntry.jsx'
import './session-composer.css'
import './plan-progression.css'

// Independent coach assessment, not derived from sessions or workout completion.
// Mount with a customer-specific key. RLS is authoritative; no local fake success.
export default function SkillProgress({memberId,actorId,coach=false,onPlanPractice,showEmpty=false,focusConcept=null,focusStage=null}){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[notice,setNotice]=useState('')
 const [reload,setReload]=useState(0)
 const [open,setOpen]=useState(false),[selected,setSelected]=useState(null),[level,setLevel]=useState(0),[busy,setBusy]=useState(false)
 const lock=useRef(false),generation=useRef(0)
 const confirmation=useFlowConfirm()
 const openedLadder=useRef(null), editorHeading=useRef(null)
 const canAssess=coach&&memberId&&actorId&&memberId!==actorId
 useEffect(()=>{
  const ticket=++generation.current;setRows(null);setError('');setNotice('');setSelected(null)
  if(!memberId||!actorId)return
  supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level,assessed_at').eq('member_id',memberId).eq('concept_version',1).then(({data,error:e})=>{
   if(ticket!==generation.current)return
   if(e){setError('Progresjonsstatus kunne ikkje hentast. Prøv på nytt seinare.');return}
   const valid=skillAssessmentRows(data,memberId)
   if(!Array.isArray(data)||valid.length!==data.length){setError('Progresjonsdata må kontrollerast før vurderinga kan endrast.');return}
   setRows(valid)
  }).catch(()=>{if(ticket===generation.current)setError('Progresjonsstatus kunne ikkje hentast.')})
  return()=>{generation.current++}
 },[memberId,actorId,reload])
 useEffect(()=>{if(!canAssess||!rows||!focusConcept)return;const c=skillConcept(focusConcept);if(!c||!Number.isInteger(focusStage)||focusStage<1||focusStage>c.steps.length)return;setOpen(true);setSelected(focusConcept);setLevel(focusStage)},[rows===null,focusConcept,focusStage,canAssess])
 const choose=id=>{if(busy||lock.current)return;const concept=skillConcept(id),row=rows?.find(x=>x.concept_id===id);if(!concept)return;setSelected(id);setLevel(row?Math.min(concept.steps.length,row.assessed_level+1):0);setNotice('')}
 async function save(){
  const concept=skillConcept(selected),prior=rows?.find(x=>x.concept_id===selected)
  if(!canAssess||!concept||!rows||lock.current||!Number.isInteger(level)||level<0||level>concept.steps.length||prior?.assessed_level===level)return
  const ticket=generation.current
  lock.current=true;setBusy(true);setError('');setNotice('')
  if(prior&&level!==prior.assessed_level+1){
   const ok=await confirmation.ask({title:'Endra vurdert nivå?',message:concept.label+' · frå '+prior.assessed_level+' til '+level+'. Berre ferdigheitsstatusen blir endra.',confirmLabel:'Stadfest nivå'})
   if(!ok||ticket!==generation.current){lock.current=false;if(ticket===generation.current)setBusy(false);return}
  }
  if(ticket!==generation.current){lock.current=false;return}
  try{
   const patch={assessed_level:level,assessed_by:actorId}
   const q=prior?supabase.from('pt_skill_progress').update(patch).eq('member_id',memberId).eq('concept_id',selected).eq('concept_version',1).eq('assessed_at',prior.assessed_at):supabase.from('pt_skill_progress').insert({...patch,member_id:memberId,concept_id:selected,concept_version:1})
   const {data,error:e}=await q.select('member_id,concept_id,concept_version,assessed_level,assessed_at').maybeSingle()
   if(e||skillAssessmentRows(data?[data]:[],memberId).length!==1||data.concept_id!==selected||data.assessed_level!==level)throw Error('Vurderinga vart ikkje lagra. Opna kunden på nytt før du prøver igjen.')
   if(ticket!==generation.current)return
   setRows(old=>[...old.filter(r=>r.concept_id!==selected),data]);setNotice(!prior&&level===0?'Progresjonen er starta for kunden.':'Vurderinga er lagra.');setSelected(null)
  }catch(e){if(ticket===generation.current)setError(e.message||'Kunne ikkje lagra.')}
  finally{lock.current=false;if(ticket===generation.current)setBusy(false)}
 }
 const concept=skillConcept(selected)
 const prior=rows?.find(x=>x.concept_id===selected)
 useEffect(()=>{if(selected&&editorHeading.current)editorHeading.current.focus()},[selected])
 const focusedRow=!canAssess&&focusConcept?rows?.find(x=>x.concept_id===focusConcept):null
 const ordered=focusedRow?[focusedRow,...rows.filter(row=>row!==focusedRow)]:rows||[]
 const activeRows=ordered.filter(row=>row.assessed_level<skillConcept(row.concept_id).steps.length)
 const completedRows=ordered.filter(row=>row.assessed_level===skillConcept(row.concept_id).steps.length)
 useEffect(()=>{if(focusedRow&&openedLadder.current)openedLadder.current.open=true},[focusedRow?.concept_id])
 if(!showEmpty&&!canAssess&&!error&&(!rows||rows.length===0))return null
 function skillCard(row){
  const c=skillConcept(row.concept_id),count=c.steps.length,next=c.steps[row.assessed_level]
  return <article key={c.id} className="gg-skill-progress-row gg-ladder-card" data-complete={!next||undefined}>
   <header><ExerciseMark exercise={{name:c.label}} size={32}/><div><strong>{c.label}</strong><small>{next?row.assessed_level+' av '+count+' steg godkjende':'Alle '+count+' steg godkjende'}</small></div>{!next&&<CheckCircle2 size={18} aria-hidden="true"/>}</header>
   <progress value={row.assessed_level} max={count} aria-label={c.label+': '+row.assessed_level+' av '+count+' steg godkjende'}/>
   {next&&<div className="gg-ladder-next"><small>NESTE · STEG {row.assessed_level+1}</small><strong>{next[0]}</strong><p>{next[1]}</p><p><b>Godkjent når:</b> {next[3]}</p></div>}
   {!canAssess&&<details className="gg-skill-ladder" ref={row===focusedRow?openedLadder:undefined}><summary aria-label={'Sjå progresjonsstige: '+c.label}>Sjå alle steg</summary>{c.steps.map((step,i)=><div key={i} aria-current={i===row.assessed_level?'step':undefined}><strong>{i+1}. {step[0]}</strong><small>{i<row.assessed_level?'Godkjent':i===row.assessed_level?'Neste steg':'Ikkje godkjent'}</small></div>)}</details>}
   {canAssess&&<div className="gg-skill-row-actions">{next&&typeof onPlanPractice==='function'&&<button type="button" className="primary-button" onClick={()=>{const pick=suggestedSkillStage(c.id,rows,memberId);if(pick&&pick.assessed!==null&&!pick.complete)onPlanPractice({conceptId:c.id,stage:pick.stage,minutes:10})}} aria-label={'Planlegg '+c.label+' i PT-økt'} disabled={busy}>Legg i PT-økt</button>}<button type="button" className="secondary-button" disabled={busy} onClick={()=>{setOpen(true);choose(c.id)}} aria-label={'Vurder '+c.label}>{next?'Vurder steg':'Sjå / endra vurdering'}</button></div>}
  </article>
 }
 return <section className="pt2-panel gg-skill-progress gg-ladder-workspace" aria-label="Ferdigheitsprogresjon">
  <div className="pt2-panel-head"><div><span className="section-kicker">FERDIGHEITER</span><h3>{canAssess?'Progresjon for kunden':'Mi progresjon'}</h3><p>Øving og godkjenning er to ulike ting. Stega nedanfor er vurderte av PT.</p></div>{canAssess&&<button className="secondary-button" type="button" disabled={busy||!rows} aria-expanded={open} onClick={()=>{setOpen(v=>!v);setSelected(null)}}><Target size={17}/>{open?'Lukk':'Start ny progresjon'}</button>}</div>
  {error&&<div role="alert"><small className="auth-error">{error}</small><button type="button" className="text-button" disabled={busy} onClick={()=>setReload(v=>v+1)}>Prøv igjen</button></div>}{notice&&<small role="status">{notice}</small>}
  {open&&concept&&canAssess&&<p className="gg-ladder-editing" role="status">Vurderer {concept.label}. Nivå og godkjenningskrav er viste nedanfor.</p>}
  {!error&&(!rows?<small role="status">Hentar progresjon …</small>:!activeRows.length?<p>Ingen aktive progresjonar no.</p>:null)}
  {activeRows.length>0&&<div className="gg-ladder-grid" aria-label="Aktive progresjonar">{activeRows.map(skillCard)}</div>}
  {completedRows.length>0&&<details className="gg-ladder-archive" open={focusedRow&&completedRows.includes(focusedRow)||undefined}><summary>Fullførte progresjonar ({completedRows.length})</summary><div className="gg-ladder-grid">{completedRows.map(skillCard)}</div></details>}
  {canAssess&&open&&rows&&(!concept?<div className="gg-session-wods">{SKILL_CONCEPTS.filter(c=>!rows.some(r=>r.concept_id===c.id)).map(c=><button type="button" key={c.id} className="gg-session-wod" onClick={()=>choose(c.id)}><ExerciseMark exercise={{name:c.label}} size={28}/><span><strong>{c.label}</strong><small>{c.steps.length} nivå</small></span><Plus size={18}/></button>)}</div>:<section className="gg-session-skill-choice"><div className="pt2-panel-head"><strong ref={editorHeading} tabIndex={-1}>{concept.label}</strong><button type="button" className="icon-button" aria-label="Lukk vurdering" disabled={busy} onClick={()=>setSelected(null)}><X size={18}/></button></div><small>Start registrerer progresjonen utan å starta ei treningsøkt. Godkjenn berre nivå kunden faktisk har vist.</small><div role="group" aria-label="Vurdert nivå">{[0,...concept.steps.map((_,i)=>i+1)].map(n=><button type="button" key={n} disabled={busy} aria-pressed={level===n} onClick={()=>setLevel(n)}>{n===0?'Start':n}</button>)}</div>{level>0&&<div className="gg-skill-criterion"><strong>{concept.steps[level-1][0]}</strong><small>{concept.steps[level-1][1]}</small><small><strong>Godkjenn når:</strong> {concept.steps[level-1][3]}</small></div>}<button type="button" className="primary-button" disabled={busy||prior?.assessed_level===level} onClick={save}><CheckCircle2 size={18}/>{busy?'Lagrar …':level===0?'Start progresjon':'Stadfest nivå '+level}</button></section>)}
  <FlowConfirmDialog dialog={confirmation.dialog} onClose={confirmation.finish}/>
 </section>
}
