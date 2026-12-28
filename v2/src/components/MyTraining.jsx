import {homeTaskKey as taskKey,selectHomeTasks,homeTaskSummary} from '../lib/homeTaskSelection.js'
import {PartnerLogInbox} from './PartnerLogShare.jsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarCheck2, CalendarDays, CheckCircle2, ClipboardList, ChevronDown, LoaderCircle, MessageSquareText, Play, RefreshCw } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import {isFlowTraining,ptFlowRows,ptNextAction,FLOW_MODES,osloDate} from '../lib/ptFlow.js'
import PTPreparation from './PTPreparation.jsx'
import {PTWeekCalendar} from './PTSchedule.jsx'
import {planDate,planTime} from '../lib/ptSchedule.js'
import {useVisibleRefresh} from '../lib/visibleRefresh.js'
import {deriveMemberDashboard} from '../lib/memberDashboard.js'
import {loadMemberDashboardHistory} from '../lib/memberDashboardHistory.js'
import './customer-journey.css'

const SESSION_KIND_LABELS = { training: 'Treningsøkt', assessment: 'Test', recovery: 'Restitusjon', rest: 'Kviledag', information: 'Infotime', progression_step: 'Progresjonssteg' }

const formatDate = date => date ? new Date(date + (date.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('nn-NO', { day: 'numeric', month: 'short' }) : ''
const sessionOrder = (a, b) => (Number(a.week_no) || 1) - (Number(b.week_no) || 1) || (Number(a.day_no) || 1) - (Number(b.day_no) || 1) || (Number(a.sequence_no) || 0) - (Number(b.sequence_no) || 0)

export default function MyTraining({ customerHome=false,onShowCalendar,onShowClass,onLogLinked, onOpenWod, onLaunchProgramSession, onContactPT, simpleMode = false, compactHome=false, onOpenPlan, launchDisabled=false, renderDashboard, renderDailyWorkout, renderHomeLayout, onOpenAppointments }) {
  const [assignedOpen,setAssignedOpen]=useState(false)
  const [chosenTask,setChosenTask]=useState(null)
  const [showTasks,setShowTasks]=useState(false)
  const [prepTask,setPrepTask]=useState(null)
  const [assignments, setAssignments] = useState([])
  const [dailyWods, setDailyWods] = useState([])
  const [programs, setPrograms] = useState([])
  const [programSessions, setProgramSessions] = useState([])
  const [sessions, setSessions] = useState([])
  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [dashboard, setDashboard] = useState(null)
  const dashboardEnabled=compactHome&&typeof renderDashboard==='function'
  const launchLock=useRef(false),loadSequence=useRef(0)
  const [launching,setLaunching]=useState(false)

  async function load(showLoader = false) {
    const requestId=++loadSequence.current
    if (showLoader) {setLoading(true);setDashboard(null)}
    setError('')
    try{
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if(requestId!==loadSequence.current)return
    if (authError || !user) { setDashboard(null);setError('Logg inn på nytt for å sjå treningsplanen.'); setLoading(false); return }

    const today = osloDate()
    const empty=()=>Promise.resolve({data:[],error:null})
    const [a, p, b, d, plans, skills, history, records] = await Promise.all([
      supabase.from('pt_wod_assignments').select('*,wods(id,name,format,duration_minutes,movements,notes,timer_settings)',dashboardEnabled?{count:'exact'}:undefined).eq('member_id', user.id).in('status', ['assigned', 'in_progress']).order('due_date', { ascending: true, nullsFirst: false }),
      compactHome?(onOpenAppointments?supabase.from('pt_sessions').select('id,client_id,title,starts_at,status').eq('client_id',user.id).in('status',['published','planned']).gte('starts_at',new Date().toISOString()).order('starts_at',{ascending:true}).limit(1):empty()):supabase.from('pt_sessions').select('id,client_id,title,starts_at,duration_minutes,status,session_type,message').eq('client_id', user.id).in('status', ['published', 'planned', 'completed']).order('starts_at', { ascending: true }).limit(50),
      compactHome?empty():supabase.from('class_bookings').select('id,status,classes(id,title,type,starts_at,duration_minutes,description)').eq('member_id', user.id).eq('status', 'confirmed').limit(50),
      compactHome?empty():supabase.from('wod_daily_schedules').select('wod_id,scheduled_date,target_class_id,wods(id,name,format,duration_minutes,movements,notes,timer_settings)').eq('scheduled_date', today).eq('is_published', true),
      supabase.from('pt_programs').select('id,client_id,title,description,status,weeks,start_date,created_at,archived_at,flow_unlock_mode'+(dashboardEnabled?',program_type':'')).eq('client_id', user.id).is('archived_at', null).order('created_at', { ascending: false }),
      dashboardEnabled?supabase.from('pt_skill_progress').select('member_id,concept_id,concept_version,assessed_level,assessed_at').eq('member_id',user.id).eq('concept_version',1):empty(),
      dashboardEnabled?loadMemberDashboardHistory({client:supabase,memberId:user.id,includeMetrics:true,isCurrent:()=>requestId===loadSequence.current}):null,
      dashboardEnabled?supabase.from('personal_records').select('id,member_id,exercise_name,result,unit,record_date').eq('member_id',user.id).lte('record_date',today).order('record_date',{ascending:false}).order('id',{ascending:false}).limit(1):empty(),
    ])
    if(requestId!==loadSequence.current)return
    const issues = [a, ...(compactHome?[]:[p]), b, d, plans].filter(result => result.error).map(result => result.error.message)
    if (!a.error) setAssignments((a.data||[]).filter(row=>row.member_id===user.id))
    if (compactHome) setSessions(p.error?[]:(p.data||[]).filter(row=>row.client_id===user.id))
    else if (!p.error) setSessions(p.data || [])
    if (!b.error) setClasses((b.data || []).filter(row => row.classes).map(row => ({ ...row.classes, booking_id: row.id })))
    if (!d.error) setDailyWods((d.data || []).filter(row => row.wods))
    let dashboardSessions
    if (!plans.error) {
      const ownPrograms=(plans.data||[]).filter(row=>row.client_id===user.id)
      setPrograms(ownPrograms)
      const ids = ownPrograms.map(row => row.id)
      if (ids.length) {
        const result = await supabase.from('pt_program_sessions').select('id,program_id,sequence_no,week_no,day_no,title,status,session_kind,estimated_minutes,scheduled_date,focus_area,coach_note,wod_id,workout_snapshot,archived_at,flow_requires_approval,flow_approved,flow_override').in('program_id', ids).is('archived_at', null)
        if(requestId!==loadSequence.current)return
        if (result.error) issues.push(result.error.message)
        else {dashboardSessions=result.data||[];setProgramSessions(dashboardSessions)}
      } else {dashboardSessions=[];setProgramSessions(dashboardSessions)}
    }
    if(dashboardEnabled)setDashboard({...deriveMemberDashboard({memberId:user.id,now:history?new Date(history.historyAsOf):undefined,snapshot:{...history,memberId:user.id,programs:plans.error?null:plans.data||[],sessions:dashboardSessions,assignments:a.error?null:a.data||[],activeAssignmentCount:a.error?null:a.count,skills:skills.error?null:skills.data||[],records:records.error?null:records.data||[]}}),skillsAvailable:!skills.error&&Array.isArray(skills.data)})
    if (issues.length) setError('Noko av PT-informasjonen kunne ikkje hentast: ' + issues.join(' · '))
    }catch(e){if(requestId===loadSequence.current)setError(e?.message||'Kunne ikkje henta treningsplanen.')}
    finally{if(requestId===loadSequence.current)setLoading(false)}
  }

  useEffect(()=>{load(true);return()=>{loadSequence.current++}},[compactHome,dashboardEnabled])
  useVisibleRefresh(()=>load(),!loading&&!launching,{interval:60000})

  const activeProgram = useMemo(() => programs.find(program => program.status === 'active'), [programs])
  const orderedSessions = ptFlowRows(activeProgram,programSessions)
  const {next:nextSession,review:waitingSession,blocked:blockedSession,completed:completedCount,total:totalSessions,percent:progress}=ptNextAction(orderedSessions)
  // A reusable WOD id is not the identity of a plan session.
  const uniqueDailyWods = [...new Map(dailyWods.map(row => [row.wod_id, row])).values()]
  const remainingAssignments = assignments // Assignment identity is distinct from a public daily WOD.
  const programWeeks = [...new Set(orderedSessions.map(session => Number(session.week_no) || 1))].sort((a, b) => a - b)

  function openMemberWod(wodId,assignmentId=null){if(launchDisabled||launchLock.current||!wodId)return;onOpenWod?.(wodId,assignmentId)}

  async function launchSession(session,resultOnly=false) {
    if(launchDisabled||launchLock.current||session.flowState!=='ready'||!onLaunchProgramSession)return
    launchLock.current=true;setLaunching(true)
    try{
      const {data,error:launchError}=await supabase.rpc('pt_flow_can_start',{p_session_id:session.id})
      if(launchError||data!==true){await load();setError('Økta er ikkje tilgjengeleg no. Oppdater planen eller spør PT.');return}
      if(resultOnly){await onLogLinked(session.wod_id,null,session);return}
      await onLaunchProgramSession(session,null)
    }catch(e){setError(e.message||'Kunne ikkje starta økta.')}
    finally{launchLock.current=false;setLaunching(false)}
  }

  if (loading) {const content=<>{renderDailyWorkout?.(false)}<div className="training-state"><LoaderCircle className="spin" /> Hentar treningsplanen din …</div></>;return compactHome&&renderHomeLayout?renderHomeLayout(content,null):content}

  function compactNextSession(){
    if(error)return <section className="customer-plan-program"><p role="alert">Kunne ikkje henta neste økt.</p><button type="button" className="secondary-button" onClick={()=>load(true)}>Prøv igjen</button></section>
    if(!nextSession){const assignment=remainingAssignments.find(a=>a.status==='in_progress')||remainingAssignments.find(a=>a.status==='assigned'&&a.wod_id);if(!assignment)return null;return <article className="customer-next-session gg-compact-open-card" aria-label="Neste tildelte WOD"><div className="gg-compact-open-copy"><span className="section-kicker">{assignment.status==='in_progress'?'HALD FRAM':'TILDELT AV PT'}</span><h4>{assignment.wods?.name||'Treningsoppgåve'}</h4><p>{(assignment.due_date||assignment.scheduled_date)?formatDate(assignment.due_date||assignment.scheduled_date):'Valfri dag'}{assignment.wods?.duration_minutes?' · '+assignment.wods.duration_minutes+' min':''}</p></div><button type="button" className="primary-button gg-compact-open" aria-label="Opne økta" disabled={launchDisabled||launching||!assignment.wod_id} onClick={()=>openMemberWod(assignment.wod_id,assignment.id)}><Play size={17} aria-hidden="true"/><span aria-hidden="true">Opne økta</span></button>{assignment.wods&&<PTPreparation session={{workout_snapshot:assignment.wods,coach_note:assignment.coach_note}}/>}</article>}
    return <article className="customer-next-session gg-compact-open-card" aria-label="Neste PT-økt"><div className="gg-compact-open-copy"><span className="section-kicker">{nextSession.status==='in_progress'?'HALD FRAM':'DI NESTE ØKT'}</span><h4>{nextSession.title}</h4><p>{activeProgram?.title}{planDate(activeProgram,nextSession)?' · '+formatDate(planDate(activeProgram,nextSession)):''}{nextSession.estimated_minutes?' · '+nextSession.estimated_minutes+' min':''}</p></div><button type="button" className="primary-button gg-compact-open" aria-label={launching?'Opnar …':nextSession.status==='in_progress'?'Hald fram':'Opne økta'} aria-busy={launching||undefined} disabled={launching||launchDisabled} onClick={()=>launchSession(nextSession)}><Play size={17} aria-hidden="true"/><span aria-hidden="true">{launching?'Vent':nextSession.status==='in_progress'?'Hald fram':'Opne økta'}</span></button><PTPreparation session={nextSession}/>{launchDisabled&&<small>Avslutt aktiv økt eller kontroller tilkopling først.</small>}</article>
  }
  if(compactHome) {
    const planWork=orderedSessions.filter(row=>isFlowTraining(row)&&['planned','in_progress'].includes(row.status))
    const tasks=[
      ...planWork.map(row=>({row,plan:true,ready:row.flowState==='ready'})),
      ...remainingAssignments.map(row=>({row,plan:false,ready:!!row.wod_id}))
    ]
    const taskDate=({row,plan})=>plan?planDate(activeProgram,row):row.scheduled_date||row.due_date
    const {current:currentTask,visible:otherTasks}=selectHomeTasks(tasks,chosenTask,showTasks,taskDate)
    const taskTitle=({row,plan})=>(plan?row.title:row.wods?.name)||'Treningsøkt'
    const taskSummary=task=>homeTaskSummary(task,taskDate(task),formatDate)
    const personal=compactNextSession()
    const hasWorkout=!!personal&&!error
    // Dagens WOD kjem først, med unntak av ei personleg økt som allereie er i gang.
    const personalInProgress=nextSession
      ?nextSession.status==='in_progress'
      :remainingAssignments.some(a=>a.status==='in_progress')
    const workoutGroup=hasWorkout&&renderDailyWorkout
      ?<section className="gg-adaptive-workouts" aria-label="Økter">{personalInProgress?<>{personal}{renderDailyWorkout(true)}</>:<>{renderDailyWorkout(true)}{personal}</>}</section>
      :<>{renderDailyWorkout?.(false)}{personal}</>
    const appointment=sessions.find(row=>['planned','published'].includes(row.status)&&Number.isFinite(Date.parse(row.starts_at))&&Date.parse(row.starts_at)>=Date.now())
    const content=<>{customerHome?<div className="gg-member-work">
     {error&&<div role="alert">Kunne ikkje hente alle øktene. <button type="button" onClick={()=>load(true)}>Prøv igjen</button></div>}
     {tasks.length>0&&<section className="gg-assigned-disclosure" aria-label="Tildelte økter">
      <button type="button" className="gg-assigned-entry" aria-expanded={assignedOpen} onClick={()=>{setAssignedOpen(v=>!v);setPrepTask(null);setShowTasks(false)}}>
       <ClipboardList size={20} aria-hidden="true"/><strong>Tildelte økter</strong><span className="gg-assigned-count" aria-label={tasks.length+' tildelte økter'}>{tasks.length}</span><ChevronDown size={17} className="gg-assigned-chevron" aria-hidden="true"/>
      </button>
      {assignedOpen&&<div className="gg-assigned-content">
      <div className="gg-task-heading"><h3>Vel økt</h3>
       {tasks.length>2&&<button type="button" aria-expanded={showTasks} onClick={()=>setShowTasks(v=>!v)}>{showTasks?'Vis færre':'Vis alle '+tasks.length}</button>}
      </div>
      {currentTask&&(()=>{
       const {row,plan,ready}=currentTask
       const title=taskTitle(currentTask)
       const prep=prepTask===taskKey(currentTask)
       return <article className="gg-member-task" key={taskKey(currentTask)}>
        <strong>{title}</strong>
        <small>{taskSummary(currentTask)}</small>
        <div className="gg-task-buttons">
         {ready&&<button type="button" disabled={launchDisabled||launching} aria-label={'Start '+title} onClick={()=>plan?launchSession(row):openMemberWod(row.wod_id,row.id)}>{row.status==='in_progress'?'Hald fram':'Start'}</button>}
         {ready&&row.wod_id&&onLogLinked&&<button type="button" disabled={launchDisabled||launching} aria-label={'Logg '+title} onClick={()=>plan?launchSession(row,true):onLogLinked(row.wod_id,row.id)}>Logg</button>}
         <button type="button" aria-expanded={prep} onClick={()=>setPrepTask(prep?null:taskKey(currentTask))}>{prep?'Lukk':'Førebu'}</button>
        </div>
        {prep&&<div><PTPreparation expanded session={plan?row:{workout_snapshot:row.wods,coach_note:row.coach_note}}/><button type="button" className="text-button" onClick={onOpenPlan}>Sjå heile planen</button></div>}
       </article>
      })()}
      {otherTasks.map(task=>
       <button type="button" className="gg-task-line" key={taskKey(task)} onClick={()=>{setChosenTask(taskKey(task));setPrepTask(null);setShowTasks(false)}}>
        <span>{taskTitle(task)}</span><small>{taskSummary(task)}</small><span aria-hidden="true">›</span>
       </button>)}
      </div>}
     </section>}
     {waitingSession&&<button type="button" className="secondary-button" onClick={onOpenPlan}>{waitingSession.title} · Ventar på PT</button>}
     {renderDailyWorkout?.(tasks.length>0)}
    </div>:workoutGroup}
      {appointment&&onOpenAppointments&&<button type="button" className="gg-adaptive-appointment secondary-button" onClick={()=>onOpenAppointments(appointment.id)}><CalendarDays size={17} aria-hidden="true"/><span><strong>Neste PT-time</strong><small>{appointment.title||'PT-time'} · <time dateTime={appointment.starts_at}>{new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(appointment.starts_at))}</time></small></span><ArrowRight size={16} aria-hidden="true"/></button>}
      {!customerHome&&dashboard?.assignments?.total>(nextSession?0:1)&&onOpenPlan&&<button type="button" className="secondary-button gg-adaptive-more" onClick={onOpenPlan}>{dashboard.assignments.total===1?'Sjå tildelt økt':'Sjå fleire tildelte økter'}</button>}
    </>
    return renderHomeLayout?renderHomeLayout(content,dashboard):<>{content}{dashboardEnabled&&renderDashboard(dashboard)}</>
  }
  return <div className={simpleMode ? 'my-training simple-assigned customer-training-plan' : 'my-training customer-training-plan'}>
    <header className="training-heading customer-plan-heading">
      <div><span className="section-kicker">DI TRENING</span><h3>Min treningsplan</h3><p>Vel «Registrer utført økt» dersom du alt har trena.</p></div>
      <button type="button" className="secondary-button customer-plan-refresh" onClick={() => load(true)}><RefreshCw size={16} /> Oppdater</button>
    </header>
    {onShowCalendar&&<button type="button" className="secondary-button" onClick={onShowCalendar}><CalendarDays size={16}/> Mine PT-avtalar og gruppetimar</button>}
    <PartnerLogInbox onSaved={()=>load()}/>
    {error && <div className="auth-error" role="alert">{error}</div>}

    <section className="customer-plan-program" aria-label="Aktiv treningsplan frå PT">
      <div className="customer-plan-program-head"><div><span className="section-kicker">AKTIV TRENINGSPLAN</span><h4>{activeProgram?.title || 'Ingen plan tildelt enno'}</h4></div>{activeProgram && <span className="customer-plan-state"><CheckCircle2 size={15} /> Aktiv</span>}</div>
      {activeProgram ? <>
        {activeProgram.description && <details className="customer-plan-details"><summary>Om planen</summary><p className="customer-plan-description">{activeProgram.description}</p></details>}
        <div className="customer-plan-progress-label"><span>{completedCount} av {totalSessions} økter gjennomførte</span><strong>{progress} %</strong></div>
        <div className="customer-plan-progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Framdrift i treningsplan"><span style={{ width: `${progress}%` }} /></div>
        {nextSession ? <article className="customer-next-session"><span className="section-kicker">{nextSession.status==='in_progress'?'HALD FRAM MED ØKTA DI':'DI NESTE ØKT'} · VEKE {nextSession.week_no || 1}</span><h4>{nextSession.title}</h4><p>{SESSION_KIND_LABELS[nextSession.session_kind] || 'Treningsøkt'}{nextSession.estimated_minutes ? ` · ${nextSession.estimated_minutes} min` : ''}{planDate(activeProgram,nextSession) ? ` · ${formatDate(planDate(activeProgram,nextSession))}${planTime(nextSession)?' kl. '+planTime(nextSession):''}` : ''}</p><button type="button" className="primary-button" disabled={launching||launchDisabled} onClick={() => launchSession(nextSession)}><Play size={17} /> {launching?'Opnar …':nextSession.status==='in_progress'?'Hald fram':'Gjennomfør økta'}</button>{onLogLinked&&nextSession.wod_id&&<button type="button" className="secondary-button" disabled={launching||launchDisabled} onClick={()=>launchSession(nextSession,true)}>Registrer utført økt</button>}<PTPreparation session={nextSession}/></article> : <div className="customer-plan-complete"><CheckCircle2 size={18} /> {waitingSession ? 'Resultat lagra. Ventar på PT-godkjenning.' : blockedSession ? blockedSession.flowReason : totalSessions ? 'Alle øktene i denne planen er gjennomførte!' : 'PT-en har ikkje lagt inn økter i planen enno.'}</div>}
        <details className="customer-plan-details" ><summary>Andre økter og heile planen <span>{orderedSessions.length} punkt</span></summary><div className="customer-plan-weeks">
          {programWeeks.map(week => <section key={week}><h5>Veke {week}</h5>{orderedSessions.filter(session => (Number(session.week_no) || 1) === week).map(session => <article key={session.id} className="customer-plan-session"><div className="customer-plan-session-copy"><strong>{session.sequence_no}. {session.title}</strong><small>{SESSION_KIND_LABELS[session.session_kind] || 'Trening'}{planDate(activeProgram,session) ? ` · ${formatDate(planDate(activeProgram,session))}${planTime(session)?' kl. '+planTime(session):''}` : ''}{session.estimated_minutes ? ` · ${session.estimated_minutes} min` : ''}</small>{session.coach_note && <p>{session.coach_note}</p>}{session.session_kind === 'progression_step' && session.workout_snapshot?.description && <p>{session.workout_snapshot.description}</p>}{session.session_kind === 'information' && session.workout_snapshot?.preparation && <p>Førebuing: {session.workout_snapshot.preparation}</p>}</div>{session.flowState==='review'?<span className="customer-session-note">Til PT-vurdering</span>:session.flowState==='done'?<span className="customer-session-done"><CheckCircle2 size={16}/> Ferdig</span>:session.flowState==='ready'&&session.id!==nextSession?.id?<button type="button" className="secondary-button" disabled={launching||launchDisabled} onClick={()=>launchSession(session)}><Play size={14}/> Start</button>:<span className="customer-session-note">{session.id===nextSession?.id?'Neste økt':session.flowReason}</span>}</article>)}</section>)}
        </div></details>
      </> : <p className="customer-plan-description">Når PT-en lagar eit program til deg, kjem det automatisk opp her. Tildelte enkeltøkter finn du nedanfor.</p>}
    </section>

    <details className="customer-plan-details"><summary>Kalender og avtalar</summary>    <PTWeekCalendar program={activeProgram} plan={orderedSessions} assignments={assignments} appointments={sessions} classes={classes} canOpen={entry=>!launchDisabled&&!launching&&(entry.kind==='plan'?entry.row.flowState==='ready':entry.kind==='assignment'&&!!entry.row.wod_id&&['assigned','in_progress'].includes(entry.row.status))} onOpen={entry=>{if(entry.kind==='plan'&&entry.row.flowState==='ready')launchSession(entry.row);else if(entry.kind==='assignment'&&['assigned','in_progress'].includes(entry.row.status))openMemberWod(entry.row.wod_id,entry.row.id);else setError(entry.kind==='plan'?(entry.row.flowReason||'Denne økta er ikkje klar til start.'):'Sjå avtaledetaljane nedanfor.')}}/></details>
    {uniqueDailyWods.length > 0 && <section className="engine-section"><div className="engine-section-title"><h4><CalendarDays size={17} /> Valfri felles WOD · utanfor PT-planen</h4></div>{uniqueDailyWods.map(day => { return <article className="history-card my-training-card" key={day.wod_id}><strong>{day.wods.name}</strong><p>{day.wods.format} · {day.wods.duration_minutes || '–'} min</p><button type="button" className="primary-button" disabled={launchDisabled||launching||!day.wod_id} onClick={() => openMemberWod(day.wod_id, null)}><Play size={15} /> Gjennomfør WOD</button>{onLogLinked&&!day.target_class_id&&<button type="button" className="secondary-button" disabled={launchDisabled} onClick={()=>onLogLinked(day.wod_id)}>Registrer resultat</button>}</article> })}</section>}

    {remainingAssignments.length > 0 && <section className="engine-section"><div className="engine-section-title"><h4><ClipboardList size={17} /> Personleg tildelte økter frå PT</h4><span>{remainingAssignments.length}</span></div>{remainingAssignments.map(assignment => <article className="history-card my-training-card" key={assignment.id}><div className="history-card-top"><strong>{assignment.wods?.name || 'Treningsoppgåve'}</strong><span>{assignment.status === 'in_progress' ? 'Påbegynt' : 'Tildelt'}</span></div>{assignment.scheduled_date&&<small>Planlagt: {formatDate(assignment.scheduled_date)}{assignment.scheduled_time?' kl. '+String(assignment.scheduled_time).slice(0,5):''}</small>}{assignment.due_date && <small>Frist: {formatDate(assignment.due_date)}</small>}{assignment.coach_note && <p>{assignment.coach_note}</p>}<div className="my-training-actions"><button type="button" className="primary-button" disabled={launchDisabled||launching||!assignment.wod_id} onClick={() => openMemberWod(assignment.wod_id, assignment.id)}><Play size={15} /> Gjennomfør økta</button>{onLogLinked&&assignment.wod_id&&<button type="button" className="secondary-button" disabled={launchDisabled} onClick={()=>onLogLinked(assignment.wod_id,assignment.id)}>Registrer utført økt</button>}</div>{assignment.wods&&<PTPreparation session={{workout_snapshot:assignment.wods,coach_note:assignment.coach_note}}/>}</article>)}</section>}

    {!simpleMode && <><section className="engine-section"><div className="engine-section-title"><h4><CalendarCheck2 size={17} /> PT-avtalar</h4><span>{sessions.length}</span></div>{sessions.length ? sessions.map(appointment => <article className="history-card my-training-card" key={appointment.id}><strong>{appointment.title}</strong><p>{new Date(appointment.starts_at).toLocaleString('nn-NO')} · {appointment.duration_minutes} min</p></article>) : <p className="customer-plan-muted">Ingen planlagde PT-avtalar.</p>}</section><section className="engine-section"><div className="engine-section-title"><h4><CalendarDays size={17} /> Gruppetimar eg er påmeld</h4><span>{classes.length}</span></div>{classes.length ? classes.map(item => <article className="history-card my-training-card" key={item.booking_id}><strong>{item.title}</strong><p>{new Date(item.starts_at).toLocaleString('nn-NO')}</p>{onShowClass&&<button type="button" className="secondary-button" onClick={()=>onShowClass(item.id)}>Opne gruppetime</button>}</article>) : <p className="customer-plan-muted">Ingen påmeldte gruppetimar.</p>}</section></>}

    <button type="button" className="customer-plan-contact" onClick={onContactPT}><MessageSquareText size={19} /><span><strong>Spør PT-en din</strong><small>Meldingar, mål og oppfølging</small></span><ArrowRight size={17} /></button>
  </div>
}
