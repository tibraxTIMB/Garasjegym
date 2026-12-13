import { useId, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, CalendarDays, Check, ClipboardList, Flag, RefreshCw, Target, X } from 'lucide-react'
import {DnaChoice} from './DesignDNA.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import './pt-intake-workspace.css'

const GOALS=['Bli sterkare','Betre kondisjon og uthald','Auka muskelmasse','Gå ned i vekt','Meir energi og overskot','Betre mobilitet','Betre teknikk','Koma i gang med trening','Førebyggja plager','Prestera betre i idrett']
const LEVELS=['Nybyrjar','Noko erfaring','Erfaren'], FREQUENCIES=['Sjeldan','1–2 dagar','3–4 dagar','5+ dagar'], DAYS=['1','2','3','4','5','6']
const SECTIONS=['Mål','Trening','Samarbeid']
const FIELDS={
 goals:'Kva ønskjer du å oppnå?', primary_goal:'Viktigaste mål',level:'Treningsnivå',
 frequency:'Kor ofte trenar du no?',weekly_days:'Moglege treningsdagar per veke',
 reason:'Kvifor ønskjer du PT?',expectations:'Kva forventar du av PT-en?',preferred_training:'Kva trening likar du?',
 avoid:'Øvingar eller aktivitetar du vil unngå',constraints:'Praktiske omsyn / fysiske avgrensingar',
 commitment:'Kva er du sjølv villig til å bidra med?',desired_outcome:'Kva vil vera eit godt resultat etter 8–12 veker?'
}
export const emptyIntake=()=>({goals:[],primary_goal:'',reason:'',level:'Noko erfaring',frequency:'1–2 dagar',preferred_training:[],avoid:'',weekly_days:'3',constraints:'',commitment:'',expectations:'',desired_outcome:''})
const OPTIONAL=['preferred_training','avoid','constraints','commitment','desired_outcome']
export const INTAKE_PREVIEW_QUESTIONS=[
 ['goals','Vel eitt eller fleire: '+GOALS.join(' · ')+'.',true],['primary_goal','Val når fleire mål er kryssa av.',false],
 ['level',LEVELS.join(' · '),false],['frequency',FREQUENCIES.join(' · '),false],['weekly_days','Vel 1–6 dagar.',false],
 ['reason','Kort fritekstsvar.',true],['expectations','Kort fritekstsvar.',true],...OPTIONAL.map(name=>[name,'Valfritt fritekstsvar.',false])
].map(([name,description,required])=>[FIELDS[name],description,required])

export function PTIntakeForm({intake,setIntake,busy,error,onSubmit,onClose,requested,submitLabel}){
 const [step,setStep]=useState(0),[validation,setValidation]=useState('')
 const heading=useRef(null), uid=useId()
 const patch=(name,value)=>setIntake(old=>({...old,[name]:value}))
 function go(index){
  setValidation('');setStep(index)
  requestAnimationFrame(()=>heading.current?.focus())
 }
 function submit(e){
  e.preventDefault()
  if(busy)return
  if(!intake.goals.length){go(0);setValidation('Vel minst eitt mål før du går vidare.');return}
  if(step<2){go(step+1);return}
  onSubmit(e)
 }
 const choice=(key,values,label=FIELDS[key])=><DnaChoice label={label} disabled={busy} value={intake[key]} onChange={value=>patch(key,value)} options={values.map(value=>({value,label:value||'Ikkje valt'}))}/>
 const textField=(key,hint,required=false)=><FloatingLabelInput key={key} className="gg-intake-field" multiline label={FIELDS[key]+(required?'':' (valfritt)')} rows={2} value={intake[key]} onChange={e=>patch(key,e.target.value)} hint={hint} disabled={busy} required={required}/>
 return <form className="pt2-panel pt2-form gg-intake-form" aria-labelledby={uid} onSubmit={submit}>
  <div className="pt2-panel-head">
   <div><span className="section-kicker">{requested?'OPPSTARTSKARTLEGGING FRÅ PT':'KOM I GANG'}</span><h3 id={uid}>Kartlegging</h3></div>
   <button type="button" className="icon-button" aria-label="Lukk kartlegging" disabled={busy} onClick={onClose}><X size={18}/></button>
  </div>
  <ol className="gg-intake-steps" aria-label="Framdrift i skjemaet">{SECTIONS.map((title,i)=><li key={title} aria-current={i===step?'step':undefined} data-completed={i<step}>{i<step?<Check size={15} aria-label="Gjennomført"/>:<span>{i+1}</span>}{title}</li>)}</ol>
  <section className="gg-intake-step">
   <h4 ref={heading} tabIndex="-1">{['Kva vil du oppnå?','Kva passar i kvardagen din?','Kva treng du hjelp til?'][step]}</h4>
   {step===0&&<>
    <fieldset className="gg-intake-goals"><legend>{FIELDS.goals} Vel minst eitt.</legend>
     {GOALS.map(g=><label key={g}><input type="checkbox" checked={intake.goals.includes(g)} disabled={busy} onChange={e=>{const checked=e.target.checked;setValidation('');setIntake(v=>({...v,goals:checked?[...v.goals,g]:v.goals.filter(x=>x!==g),primary_goal:!checked&&v.primary_goal===g?'':v.primary_goal}))}}/>{g}</label>)}
    </fieldset>
    {intake.goals.length>1&&choice('primary_goal',['',...intake.goals])}
   </>}
   {step===1&&<>{choice('level',LEVELS)}{choice('frequency',FREQUENCIES)}{choice('weekly_days',DAYS,'Moglege treningsdagar per veke')}</>}
   {step===2&&<>
    {textField('reason','Til dømes: Eg treng ein plan eg klarer å følgja.',true)}
    {textField('expectations','Til dømes: Vis meg teknikken og hjelp meg å velja belastning.',true)}
    <details className="gg-intake-disclosure"><summary>Meir PT bør vita (valfritt)</summary>
     <FloatingLabelInput className="gg-intake-field" label={FIELDS.preferred_training+' (valfritt)'} defaultValue={intake.preferred_training.join(', ')} onChange={e=>patch('preferred_training',e.target.value.split(',').map(x=>x.trim()).filter(Boolean))} hint="Styrke, roing, sykling …" disabled={busy}/>
     {OPTIONAL.slice(1).map(key=>textField(key))}
    </details>
    <small>Berre du og autorisert PT-personell har tilgang til svara.</small>
   </>}
  </section>
  {(validation||error)&&<p className="auth-error" role="alert">{validation||error}</p>}
  <div className="gg-intake-actions">
   {step>0&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>go(step-1)}><ArrowLeft size={16}/> Førre steg</button>}
   <button type="submit" className="primary-button" disabled={busy}>{step===2?(busy?'Sender …':submitLabel):<>Neste <ArrowRight size={16}/></>}</button>
  </div>
 </form>
}
function IntakeAnswers({row}){
 const entries=['primary_goal','level','frequency','weekly_days','reason','expectations',...OPTIONAL]
 return <dl className="gg-intake-answers">{entries.map(key=>{
  const value=Array.isArray(row[key])?row[key].join(', '):row[key]
  return value?<div key={key}><dt>{FIELDS[key]}</dt><dd>{value}</dd></div>:null
 })}</dl>
}

export function PTIntakeReview({client,rows,onReview,onRefresh,onPreview,busy,requestState,dateLabel,readError}){
 const ordered=[...rows].filter(i=>i.member_id===client.id).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))
 const unread=ordered.filter(i=>i.status==='new')
 const hero=unread[0]||ordered[0]
 const remaining=unread.slice(1), history=ordered.filter(i=>i!==hero&&i.status!=='new')
 const pending=requestState==='pending'
 return <section className="gg-intake-workspace" aria-label={'Kartlegging for '+client.display_name}>
  <header className="gg-intake-review-header"><div><span className="section-kicker">OPPSTART · PT</span><h3>Kartlegging</h3></div><button type="button" className="secondary-button" onClick={onRefresh} disabled={busy}><RefreshCw size={14}/> Oppdater svar</button></header>
  {readError&&<p className="auth-error" role="status">Kartleggingshistorikken kunne ikkje oppdaterast.</p>}
  {hero?<article className="gg-intake-hero">
   <div className="gg-intake-hero-label"><Target size={22} aria-hidden="true"/><div><strong>{hero.status==='new'?'Til vurdering':hero.status==='archived'?'Siste svar · arkivert':'Siste svar · gjennomgått'}</strong><small>{dateLabel(hero.created_at)}</small></div></div>
   <h4>{hero.primary_goal||(hero.goals||[]).join(' · ')||'Mål ikkje oppgitt'}</h4>
   <p>{[hero.level,hero.weekly_days&&hero.weekly_days+' moglege treningsdagar per veke'].filter(Boolean).join(' · ')}</p>
   <details className="gg-intake-disclosure"><summary>Les heile svaret</summary><IntakeAnswers row={hero}/>
    {hero.status==='new'&&<button type="button" className="primary-button" disabled={busy} onClick={()=>onReview(hero)}><Check size={17}/> Marker som vurdert</button>}
   </details>
  </article>:<div className="gg-intake-hero"><Flag size={24} aria-hidden="true"/><h4>{readError?'Svar ikkje tilgjengelege':pending?'Ventar på svar':'Ingen kartlegging levert enno'}</h4><p>{pending?'Kunden har fått skjemaet.':'Oppstartsskjemaet gir eit grunnlag for den første samtalen.'}</p></div>}
  <div className="gg-intake-send-tile"><ClipboardList size={18} aria-hidden="true"/><div><strong>Oppstartsskjema</strong><small>{pending?'Sendt · ventar på svar':requestState==='unknown'?'Skjemastatus er ikkje tilgjengeleg':'Sjå spørsmåla før du sender'}</small></div><button type="button" className="secondary-button" disabled={busy||requestState==='loading'||requestState==='unknown'} onClick={onPreview}>{pending?'Sjå utsendt skjema':'Sjå og send oppstartsskjema'}</button></div>
  {remaining.length>0&&<details className="gg-intake-disclosure"><summary>Fleire svar til vurdering ({remaining.length})</summary>{remaining.map(row=><details key={row.id} className="gg-intake-disclosure"><summary>{dateLabel(row.created_at)}</summary><IntakeAnswers row={row}/><button type="button" className="secondary-button" disabled={busy} onClick={()=>onReview(row)}>Marker som vurdert</button></details>)}</details>}
  {history.length>0&&<details className="gg-intake-disclosure"><summary><CalendarDays size={16} aria-hidden="true"/> Kartleggingshistorikk ({history.length})</summary>{history.map(row=><details key={row.id} className="gg-intake-disclosure"><summary>{dateLabel(row.created_at)} · {row.status==='archived'?'Arkivert':'Gjennomgått'}</summary><IntakeAnswers row={row}/></details>)}</details>}
 </section>
}
