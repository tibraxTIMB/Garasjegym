import {lazy,Suspense,useEffect,useId,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Activity,ArrowRight,CheckCircle2,ClipboardList,Dumbbell,Plus,RefreshCw,X} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import TrainingDistribution from './TrainingDistribution.jsx'
import PTPreparation from './PTPreparation.jsx'
import PTWodReview from './PTWodReview.jsx'
import LibraryTrainingEntry from './LibraryTrainingEntry.jsx'
import {synchronWodTargets} from '../lib/synchronPreparation.js'
import {savedPlanPrescription,planWodDisplayName} from '../lib/ptPreparationHistory.js'
import {orderOpenPtAssignments} from '../lib/ptAssignmentPriority.js'
import './pt-client-followup.css'
import './pt-wod-hub.css'

const WodBuilder=lazy(()=>import('./WodBuilder.jsx'))
const completedStatus=status=>['completed','done','finished'].includes(String(status||'').toLowerCase())
const statusLabel=status=>completedStatus(status)?'Gjennomført':status==='in_progress'?'Pågår':status==='assigned'?'Tildelt':status==='planned'?'Planlagd':status==='cancelled'?'Avslutta':'Ikkje rapportert'
const shortDate=value=>value?new Date(value).toLocaleDateString('nn-NO',{day:'numeric',month:'short',year:'numeric'}):null

/** PTs can see only explicit PT WOD assignments and their own PT program sessions.
 * No workout_logs query: a customer's unrelated private training remains private.
 */
export default function PTClientWods({clientId,clientName='',clientRank=null,mode='full',planSessions=[],wods=[],initialReview=null,assignRequest=null,onAssignClosed=()=>{},onAssign=null,revisionToken=0,onOpenFull=()=>{},onOpenReview=()=>{},onReviewClosed=()=>{},onRecordCalibration=null,actorId=null,onPrepareSynchron=null,onReplaySaved,canCancelAssignment=false,onAssignmentsChanged}){
 const [assignments,setAssignments]=useState([])
 const [frequencyResults,setFrequencyResults]=useState(null),[frequencyBusy,setFrequencyBusy]=useState(false),[frequencyPartial,setFrequencyPartial]=useState(false)
 const frequencyGeneration=useRef(0)
 useEffect(()=>{frequencyGeneration.current++;setFrequencyResults(null);setFrequencyBusy(false);setFrequencyPartial(false);return()=>{frequencyGeneration.current++}},[clientId,revisionToken])
 const [loading,setLoading]=useState(!!clientId)
 const [error,setError]=useState('')
 const [revision,setRevision]=useState(0)
 const cancelLock=useRef(false),[cancelling,setCancelling]=useState(null),[actionError,setActionError]=useState('')
 const [showAssign,setShowAssign]=useState(false)
 const [expandedId,setExpandedId]=useState(null)
 const [withdrawn,setWithdrawn]=useState('')
 const [hubPanel,setHubPanel]=useState(null)
 const hubPanelId=useId()
 useEffect(()=>{setHubPanel(initialReview?null:'active');setExpandedId(null);setWithdrawn('')},[clientId])
 const [openedReview,setOpenedReview]=useState(null)
 const [replayMode,setReplayMode]=useState(null),[replayNotice,setReplayNotice]=useState('')
 useEffect(()=>{
  let active=true
  setAssignments([])
  setError('')
  setShowAssign(false)
  setOpenedReview(null);setReplayMode(null);setReplayNotice('')
  if(!clientId){setLoading(false);return()=>{active=false}}
  setLoading(true)
  supabase.from('pt_wod_assignments')
   .select('*,wods(id,name,format,duration_minutes,movements,notes,timer_settings)')
   .eq('member_id',clientId).order('created_at',{ascending:false}).limit(150)
   .then(({data,error:readError})=>{
    if(!active)return
    if(readError)setError('Kunne ikkje henta tildelte WOD-ar: '+readError.message)
    else setAssignments((data||[]).filter(row=>row.member_id===clientId))
    setLoading(false)
   })
  return()=>{active=false}
 },[clientId,revision,revisionToken])
 useEffect(()=>{if(initialReview&&clientId)setOpenedReview(initialReview)},[initialReview,clientId])
 useEffect(()=>{if(assignRequest?.clientId===clientId&&assignRequest?.id){setOpenedReview(null);setShowAssign(true)}},[assignRequest,clientId])
 const activeAssignments=useMemo(()=>orderOpenPtAssignments(assignments.filter(row=>!completedStatus(row.status)&&row.status!=='cancelled')),[assignments])
 const doneAssignments=useMemo(()=>assignments.filter(row=>completedStatus(row.status)),[assignments])
 const programWods=useMemo(()=>planSessions.filter(row=>row.wod_id&&!row.archived_at).map(session=>({
   ...session,wodName:planWodDisplayName(session,wods.find(w=>w.id===session.wod_id))
 })),[planSessions,wods])
 const preview=mode==='overview'
 const compactHub=mode==='full'&&typeof onAssign==='function'&&!!actorId
 async function loadFrequencyResults(){
  if(frequencyBusy||loading||error)return
  const ticket=++frequencyGeneration.current
  setFrequencyBusy(true);setFrequencyResults(null);setFrequencyPartial(false)
  const refs=[...doneAssignments.filter(a=>a.workout_log_id).map(a=>({kind:'assignment',id:a.id,log:a.workout_log_id,date:a.completed_at||''})),...programWods.filter(p=>completedStatus(p.status)&&p.workout_log_id).map(p=>({kind:'program',id:p.id,log:p.workout_log_id,date:p.completed_at||''}))].sort((a,b)=>b.date.localeCompare(a.date))
  const distinct=[...new Map(refs.map(r=>[r.log,r])).values()]
  const rows=[];let failed=distinct.length>30||doneAssignments.some(a=>!a.workout_log_id)||programWods.some(p=>completedStatus(p.status)&&!p.workout_log_id)
  try{
   for(let i=0;i<Math.min(30,distinct.length);i+=5){
    const batch=distinct.slice(i,Math.min(i+5,30))
    const results=await Promise.all(batch.map(async ref=>{try{const r=await supabase.rpc('get_pt_wod_result',{p_assignment_id:ref.kind==='assignment'?ref.id:null,p_program_session_id:ref.kind==='program'?ref.id:null});if(r.error||!r.data||r.data.id!==ref.log)return null;return {...r.data,_frequencyReference:ref.kind+':'+ref.id}}catch{return null}}))
    if(ticket!==frequencyGeneration.current)return
    for(const row of results){if(!row){failed=true;continue}if(row.result_data?.participation_verified==='individual')rows.push(row);else failed=true}
   }
   if(ticket===frequencyGeneration.current){setFrequencyResults(rows);setFrequencyPartial(failed)}
  }finally{if(ticket===frequencyGeneration.current)setFrequencyBusy(false)}
 }
 const shownActive=preview?activeAssignments.slice(0,3):activeAssignments
 const shownDone=preview?doneAssignments.slice(0,3):doneAssignments
 const shownProgram=preview?programWods.slice(0,2):programWods
 async function cancelAssignment(row){
  if(cancelLock.current||!canCancelAssignment||row.member_id!==clientId||row.status!=='assigned'||row.workout_log_id||row.linked_session_id||row.completed_at)return
  if(!window.confirm('Trekk tilbake '+(row.wods?.name||'denne WOD-en')+' for '+clientName+(row.scheduled_date?' · '+shortDate(row.scheduled_date)+' '+String(row.scheduled_time||'').slice(0,5):row.created_at?' · tildelt '+shortDate(row.created_at):'')+'? Treningshistorikken blir ikkje sletta.'))return
  cancelLock.current=true;setCancelling(row.id);setActionError('');setWithdrawn('')
  try{
   let q=supabase.from('pt_wod_assignments').update({status:'cancelled'}).eq('id',row.id).eq('member_id',clientId).eq('status','assigned').is('workout_log_id',null).is('linked_session_id',null).is('completed_at',null)
   if(row.updated_at)q=q.eq('updated_at',row.updated_at)
   const {data,error:e}=await q.select('id,status').maybeSingle()
   if(e||data?.status!=='cancelled')throw e||Error('Tildelinga vart ikkje trekt tilbake. Oppdater oversikta.')
   setExpandedId(null);setWithdrawn((row.wods?.name||'Tildelinga')+' er trekt tilbake for '+clientName+'.')
   setAssignments(rows=>rows.filter(a=>a.id!==row.id));onAssignmentsChanged?.()
  }catch(e){setActionError(e.message||'Kunne ikkje trekkja tilbake tildelinga.')}finally{cancelLock.current=false;setCancelling(null)}
 }
 const renderAssignment=row=><article className="ptfollow-wod-row" key={row.id}>
   <div className="ptfollow-wod-icon"><Dumbbell size={17}/></div>
   <div className="ptfollow-wod-main">
    {completedStatus(row.status)?<strong>{row.wods?.name||'WOD frå tidlegare tildeling'}</strong>:
     <button type="button" className="pt-assignment-open" aria-expanded={expandedId===row.id} onClick={()=>setExpandedId(id=>id===row.id?null:row.id)}>
      <strong>{row.wods?.name||'Tildelt WOD'}</strong>
      <span>{expandedId===row.id?'Lukk':'Sjå økta ›'}</span>
     </button>}
    <small>{[row.wods?.format,row.wods?.duration_minutes?row.wods.duration_minutes+' min':null,!row.scheduled_date&&row.created_at?'Tildelt '+shortDate(row.created_at):null,row.scheduled_date?'Planlagt '+shortDate(row.scheduled_date)+(row.scheduled_time?' kl. '+String(row.scheduled_time).slice(0,5):''):null,row.due_date?'Frist '+shortDate(row.due_date):null,row.completed_at?'Fullført '+shortDate(row.completed_at):null].filter(Boolean).join(' · ')}</small>
   </div>
   <div className="ptfollow-wod-actions">
    <span className={'ptfollow-status '+(completedStatus(row.status)?'is-done':'')}>{statusLabel(row.status)}</span>
    {completedStatus(row.status)&&row.workout_log_id&&<button type="button" className="secondary-button" aria-expanded={openedReview==='assignment:'+row.id} onClick={()=>{const key='assignment:'+row.id;if(preview)onOpenReview(key);else setOpenedReview(openedReview===key?null:key)}}>{openedReview==='assignment:'+row.id?'Lukk resultat':'Sjå resultat'}</button>}
   </div>
  {!completedStatus(row.status)&&expandedId===row.id&&<div className="gg-assignment-row-prep">
   {row.wods?<PTPreparation expanded session={{workout_snapshot:row.wods,coach_note:row.coach_note}}/>:<p>Øktinnhaldet er ikkje tilgjengeleg. {row.coach_note}</p>}
   {canCancelAssignment&&(row.status==='assigned'&&!row.workout_log_id&&!row.linked_session_id&&!row.completed_at?
    <button type="button" className="secondary-button gg-withdraw-assignment" disabled={!!cancelling} onClick={()=>cancelAssignment(row)}>{cancelling===row.id?'Trekkjer tilbake …':'Fjern tildeling'}</button>:
    <small>Økta er påbegynt eller knytt til ei økt og kan ikkje trekkjast tilbake her.</small>)}
  </div>}
  </article>
 const renderProgram=session=><article className="ptfollow-wod-row" key={session.id}>
   <div className="ptfollow-wod-icon"><ClipboardList size={17}/></div>
   <div className="ptfollow-wod-main"><strong>{session.wodName}</strong>
    <small>{[session.title&&session.title!==session.wodName?session.title:null,session.scheduled_date?'Planlagt '+shortDate(session.scheduled_date)+(session.workout_snapshot?.schedule_time?' kl. '+String(session.workout_snapshot.schedule_time).slice(0,5):''):'Dato ikkje fastsett',session.completed_at?'Fullført '+shortDate(session.completed_at):null].filter(Boolean).join(' · ')||'WOD i PT-treningsplan'}</small>
   </div>
   <div className="ptfollow-wod-actions">
    <span className={'ptfollow-status '+(completedStatus(session.status)?'is-done':'')}>{completedStatus(session.status)?'Gjennomført':'I treningsplan'}</span>
    {completedStatus(session.status)&&session.workout_log_id&&<button type="button" className="secondary-button" aria-expanded={openedReview==='program:'+session.id} onClick={()=>{const key='program:'+session.id;if(preview)onOpenReview(key);else setOpenedReview(openedReview===key?null:key)}}>{openedReview==='program:'+session.id?'Lukk resultat':'Sjå resultat'}</button>}
   </div>
  </article>
 const [reviewKind,reviewId]=openedReview?openedReview.split(':'):[null,null]
 const selectedAssignment=reviewKind==='assignment'?assignments.find(row=>row.id===reviewId&&row.member_id===clientId&&completedStatus(row.status)&&row.workout_log_id):null
 const selectedProgram=reviewKind==='program'?programWods.find(row=>row.id===reviewId&&completedStatus(row.status)&&row.workout_log_id):null
 if(mode==='full'&&openedReview&&!loading&&(selectedAssignment||selectedProgram)){
  const a=selectedAssignment,p=selectedProgram
  const sourceId=a?.wod_id||a?.wods?.id||p?.wod_id
  const replayWod=wods.find(w=>w.id===sourceId&&!w.is_archived&&w.is_published===true)
  const canReplayNow=!!replayWod&&typeof onPrepareSynchron==='function'&&['rx','scaled','foundation'].some(level=>!synchronWodTargets(replayWod,level).issue)
  return <section className="ptfollow ptfollow-fullreview" aria-label={'PT-resultat for '+clientName}>
   <PTWodReview onRecordCalibration={onRecordCalibration} key={openedReview} assignmentId={a?.id||null} programSessionId={p?.id||null}
    clientName={clientName} clientRank={clientRank}
    wodName={a?.wods?.name||p?.wodName||'Tildelt WOD'}
    prescriptionSchema={p?savedPlanPrescription(p):a?.wods?.timer_settings?.workout_schema||null}
    onReplayNow={actorId&&canReplayNow?()=>setReplayMode('now'):undefined} onReplayPlan={actorId&&replayWod?()=>setReplayMode('plan'):undefined}
    onClose={()=>{setOpenedReview(null);onReviewClosed()}}/>
   {replayNotice&&<p role="status" className="auth-message">{replayNotice}</p>}
   {replayMode&&replayWod&&actorId&&createPortal(<LibraryTrainingEntry key={clientId+':'+replayMode} wod={replayWod} mode={replayMode} members={[{id:clientId,display_name:clientName}]} actorId={actorId} initialMemberId={clientId} initialShared={replayMode==='now'} replay onPrepareSynchron={onPrepareSynchron} onClose={()=>setReplayMode(null)} onSaved={message=>{setReplayMode(null);setReplayNotice(message);onReplaySaved?.()}}/>,document.body)}
  </section>
 }
 if(compactHub){
  const next=activeAssignments[0]
  const availableResults=doneAssignments.filter(row=>row.workout_log_id).length
  function toggle(panel){
   if(hubPanel===panel){setHubPanel(null);return}
   setHubPanel(panel)
   if(panel==='analysis'&&frequencyResults===null&&!frequencyBusy)loadFrequencyResults()
  }
  const tile=(id,label,Icon,value,description)=> <button key={id} type="button" className={'gg-pt-wod-tile gg-pt-wod-'+id} aria-label={label} aria-describedby={hubPanelId+'-'+id+'-detail'} aria-expanded={hubPanel===id} aria-controls={hubPanelId} disabled={loading||!!error} onClick={()=>toggle(id)}>
   <span className="gg-pt-wod-tile-label"><Icon size={15} aria-hidden="true"/>{label}<ArrowRight size={13} aria-hidden="true"/></span>
   <span id={hubPanelId+'-'+id+'-detail'} className="gg-pt-wod-tile-detail">{value!=null&&<strong>{loading?'…':error?'–':value}</strong>}<small>{!loading&&!error&&description}</small></span>
  </button>
  return <section className="ptfollow ptfollow-full gg-pt-wod-hub" aria-label={'PT-tildelte WOD-ar for '+clientName}>
   <header className="gg-pt-wod-hero">
    <svg aria-hidden="true" viewBox="0 0 92 58"><path d="M12 42h22v-9H12zM45 52h22v-20H45zM74 45h12V22H74zM8 21l18-9 12 5 15-11m0 0h-8m8 0v8"/></svg>
    <div><span className="section-kicker">KUNDEOPPFØLGING</span><h3>WOD-ar og resultat{clientName?' · '+clientName:''}</h3></div>
    <button type="button" className="primary-button" onClick={onAssign}><Plus size={16} aria-hidden="true"/> Tildel WOD</button>
   </header>
   {withdrawn&&<p role="status">{withdrawn}</p>}
   {actionError&&<p role="alert" className="auth-error">{actionError}</p>}
   {loading&&<p role="status" className="ptfollow-info">Hentar WOD-tildelingane …</p>}
   {error&&<div role="alert" className="auth-error">{error}<button type="button" className="text-button" onClick={()=>setRevision(x=>x+1)}>Prøv igjen</button></div>}
   <div className="gg-pt-wod-tiles" role="group" aria-label="Vel tildelingar, resultat eller analyse">
    {tile('active','Aktive tildelingar',Dumbbell,activeAssignments.length,next?.wods?.name||(next?'Sjå tildelingane':'Ingen aktive tildelingar'))}
    {tile('results','Resultat',CheckCircle2,availableResults,doneAssignments.length?'Frå direkte tildelingar':'Ingen registrerte resultat')}
    {tile('program','WOD-ar i planen',ClipboardList,programWods.length,programWods.length?'Frå PT-planane':'Ingen planlagde WOD-ar')}
    {tile('analysis','Treningsfordeling',Activity,null,'Analyse av PT-øktene')}
   </div>
   <div id={hubPanelId} className="gg-pt-wod-panel" hidden={!hubPanel||loading||!!error}>
    {!loading&&!error&&hubPanel==='active'&&<section className="ptfollow-section" aria-label="Klare og pågåande tildelingar"><header><h4>Klare og pågåande tildelingar</h4><button type="button" className="text-button" onClick={()=>setRevision(x=>x+1)}><RefreshCw size={14} aria-hidden="true"/> Oppdater</button></header>{shownActive.length?shownActive.map(renderAssignment):<p className="ptfollow-empty">Ingen aktive WOD-tildelingar.</p>}</section>}
    {!loading&&!error&&hubPanel==='results'&&<section className="ptfollow-section" aria-label="Resultat frå direkte tildelingar"><h4>Resultat frå direkte tildelingar</h4>{shownDone.length?shownDone.map(renderAssignment):<p className="ptfollow-empty">Ingen registrerte tildelingar.</p>}</section>}
    {!loading&&!error&&hubPanel==='program'&&<section className="ptfollow-section" aria-label="WOD-ar i PT-planar"><h4>WOD-ar i PT-planar</h4>{shownProgram.length?shownProgram.map(renderProgram):<p className="ptfollow-empty">Ingen WOD-ar i PT-planane.</p>}</section>}
    {!loading&&!error&&hubPanel==='analysis'&&<div className="gg-pt-distribution">
     {frequencyBusy&&<small>Hentar dokumenterte PT-resultat …</small>}{frequencyPartial&&<small role="status">Nokre resultat er avgrensa eller manglar sikker individuell dokumentasjon.</small>}
     <TrainingDistribution plans={planSessions} assignments={assignments} logs={frequencyResults||[]} coach ready={frequencyResults!==null} onOpenWorkout={log=>{if(log._frequencyReference)setOpenedReview(log._frequencyReference)}} partial={assignments.length>=150||frequencyPartial||frequencyResults===null}/>
     <button type="button" className="text-button" disabled={frequencyBusy} onClick={loadFrequencyResults}>Oppdater dokumenterte resultat</button>
    </div>}
   </div>
  </section>
 }
 return <section className={'ptfollow ptfollow-'+mode} aria-label={'PT-tildelte WOD-ar for '+clientName}>
   <div className="ptfollow-heading">
    <div><span className="section-kicker">WOD-TILDELINGAR</span><h3>{preview?'Tildelte WOD-ar':'WOD-ar · '+clientName}</h3>
      {!preview&&<p>Berre WOD-ar knytte til PT-tildelingar og treningsplanar. Privat treningshistorikk blir ikkje vist.</p>}
    </div>
    <div className="ptfollow-heading-actions">
     {!preview&&<button type="button" className="secondary-button" onClick={()=>setRevision(x=>x+1)} disabled={loading}><RefreshCw size={15}/> Oppdater</button>}
     {preview?<button type="button" className="secondary-button" onClick={onOpenFull}>Sjå tildelingar og resultat <ArrowRight size={15}/></button>:
      <button type="button" className="primary-button" onClick={()=>onAssign?onAssign():setShowAssign(value=>!value)}><Plus size={16}/>{showAssign?'Lukk tildeling':'Tildel WOD'}</button>}
    </div>
   </div>
   {withdrawn&&<p role="status">{withdrawn}</p>}
   {actionError&&<p role="alert" className="auth-error">{actionError}</p>}
   {loading&&<p role="status" className="ptfollow-info">Hentar WOD-tildelingane …</p>}
   {error&&<p role="alert" className="auth-error">{error}</p>}
   {!loading&&!error&&<>
    {!preview&&<details className="gg-pt-distribution" onToggle={e=>{if(e.currentTarget.open&&frequencyResults===null&&!frequencyBusy)loadFrequencyResults()}}><summary>Treningsfordeling</summary>{frequencyBusy&&<small>Hentar dokumenterte PT-resultat …</small>}{frequencyPartial&&<small role="status">Nokre resultat er avgrensa eller manglar sikker individuell dokumentasjon.</small>}<TrainingDistribution plans={planSessions} assignments={assignments} logs={frequencyResults||[]} coach ready={frequencyResults!==null} onOpenWorkout={log=>{if(log._frequencyReference)setOpenedReview(log._frequencyReference)}} partial={assignments.length>=150||frequencyPartial||frequencyResults===null}/><button type="button" className="text-button" disabled={frequencyBusy} onClick={loadFrequencyResults}>Oppdater dokumenterte resultat</button></details>}
    <div className="ptfollow-counts" aria-label="WOD-status">
     <span><b>{activeAssignments.length}</b> tildelte / pågår</span>
     <span><b>{doneAssignments.length}</b> gjennomførte</span>
     {programWods.length>0&&<span><b>{programWods.length}</b> i PT-planar</span>}
    </div>
    <div className="ptfollow-section">
     <h4>Klare / pågåande WOD-ar</h4>
     {shownActive.length?shownActive.map(renderAssignment):<p className="ptfollow-empty">Ingen aktive WOD-tildelingar.</p>}
    </div>
    <div className="ptfollow-section">
     <h4><CheckCircle2 size={16}/> Gjennomførte tildelingar</h4>
     {shownDone.length?shownDone.map(renderAssignment):<p className="ptfollow-empty">Ingen tildelte WOD-ar er registrerte som gjennomførte.</p>}
    </div>
    {!preview&&programWods.length>0&&<div className="ptfollow-section">
     <h4>WOD-ar i PT-planar</h4>
     {shownProgram.map(renderProgram)}
     <small className="ptfollow-footnote">Programstatus er separat frå direkte WOD-tildeling og privat treningslogg.</small>
    </div>}
    {preview&&<p className="ptfollow-footnote">Du ser berre PT-tilknytte WOD-ar, ikkje andre treningsøkter.</p>}
   </>}
   {showAssign&&createPortal(<div className="gg-pt-assign-backdrop"><section className="gg-pt-assign-sheet" role="dialog" aria-modal="true" aria-label={'Tildel WOD til '+clientName}>
    <header className="gg-pt-assign-head"><div><h4>Tildel WOD</h4><small>Mottakar: {clientName}</small></div><button type="button" aria-label="Lukk tildeling" onClick={()=>{setShowAssign(false);onAssignClosed()}}><X size={20}/></button></header>
    <Suspense fallback={<p className="ptfollow-info">Opnar WOD-biblioteket …</p>}>
      <WodBuilder key={clientId} assignedClientId={clientId} onAssigned={()=>{setShowAssign(false);onAssignClosed();setRevision(x=>x+1)}}/>
    </Suspense>
   </section></div>,document.body)}
  </section>
}
