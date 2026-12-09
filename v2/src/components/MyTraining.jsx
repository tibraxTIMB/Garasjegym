import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowRight, CalendarCheck2, CalendarDays, CheckCircle2, ClipboardList, LoaderCircle, MessageSquareText, Play, RefreshCw, Target } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import {ptFlowRows,ptNextAction,FLOW_MODES,osloDate} from '../lib/ptFlow.js'
import PTPreparation from './PTPreparation.jsx'
import {PTWeekCalendar} from './PTSchedule.jsx'
import {planDate,planTime} from '../lib/ptSchedule.js'
import {useVisibleRefresh} from '../lib/visibleRefresh.js'
import {deriveMemberDashboard} from '../lib/memberDashboard.js'
import {loadMemberDashboardHistory} from '../lib/memberDashboardHistory.js'
import {memberNextTraining} from '../lib/memberNextTraining.js'
import {loadMemberPlanResults,memberPlanResultPresentation} from '../lib/memberPlanResults.js'
import './customer-journey.css'
import './plan-progression.css'

const SESSION_KIND_LABELS = { training: 'Treningsøkt', assessment: 'Test', recovery: 'Restitusjon', rest: 'Kviledag', information: 'Infotime', progression_step: 'Progresjonssteg' }

const formatDate = date => date ? new Date(date + (date.length === 10 ? 'T12:00:00' : '')).toLocaleDateString('nn-NO', { day: 'numeric', month: 'short' }) : ''
const sessionOrder = (a, b) => (Number(a.week_no) || 1) - (Number(b.week_no) || 1) || (Number(a.day_no) || 1) - (Number(b.day_no) || 1) || (Number(a.sequence_no) || 0) - (Number(b.sequence_no) || 0)

export default function MyTraining({ onOpenWod, onLaunchProgramSession, onContactPT, simpleMode = false, compactHome=false, onOpenPlan, onOpenProgress, launchDisabled=false, renderDashboard, renderDailyWorkout, onOpenAppointments }) {
  const [assignments, setAssignments] = useState([])
  const [dailyWods, setDailyWods] = useState([])
  const [programs, setPrograms] = useState([])
  const [programSessions, setProgramSessions] = useState([])
  const [planOutcomes, setPlanOutcomes] = useState(()=>new Map())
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
    if (showLoader) {setLoading(true);setDashboard(null);setPlanOutcomes(new Map())}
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
      dashboardEnabled?loadMemberDashboardHistory({client:supabase,memberId:user.id,isCurrent:()=>requestId===loadSequence.current}):null,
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
      const allowedPrograms=new Set(ids)
      if (ids.length) {
        const result = await supabase.from('pt_program_sessions').select('id,program_id,sequence_no,week_no,day_no,title,status,session_kind,estimated_minutes,scheduled_date,focus_area,coach_note,wod_id,workout_snapshot,archived_at,flow_requires_approval,flow_approved,flow_override'+(compactHome?'':',workout_log_id')).in('program_id', ids).is('archived_at', null)
        if(requestId!==loadSequence.current)return
        if (result.error) issues.push(result.error.message)
        else {
          dashboardSessions=(result.data||[]).filter(row=>allowedPrograms.has(row.program_id))
          if(!compactHome){
            const programId=ownPrograms.find(row=>row.status==='active')?.id
            const outcomes=await loadMemberPlanResults({client:supabase,memberId:user.id,programId,sessions:dashboardSessions,isCurrent:()=>requestId===loadSequence.current})
            if(requestId!==loadSequence.current)return
            setPlanOutcomes(outcomes)
          }
          setProgramSessions(dashboardSessions)
        }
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
  const resultOf=session=>memberPlanResultPresentation(session,planOutcomes)
  const {next:nextSession,review:waitingSession,blocked:blockedSession,completed:registeredCount,total:totalSessions,percent:progress}=ptNextAction(orderedSessions)
  // A reusable WOD id is not the identity of a plan session.
  const uniqueDailyWods = [...new Map(dailyWods.map(row => [row.wod_id, row])).values()]
  const remainingAssignments = assignments // Assignment identity is distinct from a public daily WOD.
  const programWeeks = [...new Set(orderedSessions.map(session => Number(session.week_no) || 1))].sort((a, b) => a - b)

  async function launchSession(session) {
    if(launchDisabled||launchLock.current||session.flowState!=='ready'||!onLaunchProgramSession)return
    launchLock.current=true;setLaunching(true)
    try{
      const {data,error:launchError}=await supabase.rpc('pt_flow_can_start',{p_session_id:session.id})
      if(launchError||data!==true){await load();setError('Økta er ikkje tilgjengeleg no. Oppdater planen eller spør PT.');return}
      await onLaunchProgramSession(session,null)
    }catch(e){setError(e.message||'Kunne ikkje starta økta.')}
    finally{launchLock.current=false;setLaunching(false)}
  }

  if (loading) return <>{renderDailyWorkout?.(false)}<div className="training-state"><LoaderCircle className="spin" /> Hentar treningsplanen din …</div></>

  function compactNextSession(recommendation){
    if(error)return <section className="customer-plan-program"><p role="alert">Kunne ikkje henta neste økt.</p><button type="button" className="secondary-button" onClick={()=>load(true)}>Prøv igjen</button></section>
    if(!recommendation)return null

    const {kind,row,date,time,deadline,status}=recommendation
    const isAssignment=kind==='assignment'
    const paused=status==='in_progress'
    const action=launching?'Opnar …':paused?'Hald fram':'Opne økta'
    const slot=date?(deadline?'Frist: ':'')+formatDate(date)+(time?' kl. '+time:''):''
    const minutes=isAssignment?row.wods?.duration_minutes:row.estimated_minutes
    const details=[isAssignment?'':activeProgram?.title,slot||(isAssignment?'Valfri dag':''),minutes?minutes+' min':''].filter(Boolean).join(' · ')
    return <article className="customer-next-session gg-compact-open-card" aria-label={isAssignment?'Neste tildelte WOD':'Neste PT-økt'}>
      <div className="gg-compact-open-copy">
        <span className="section-kicker">{paused?'HALD FRAM':isAssignment?'TILDELT AV PT':'DI NESTE ØKT'}</span>
        <h4>{isAssignment?(row.wods?.name||'Treningsoppgåve'):row.title}</h4><p>{details}</p>
      </div>
      <button type="button" className="primary-button gg-compact-open" aria-label={action} aria-busy={launching||undefined} disabled={launching||launchDisabled}
        onClick={()=>isAssignment?onOpenWod?.(row.wod_id,row.id):launchSession(row)}>
        <Play size={17} aria-hidden="true"/><span aria-hidden="true">{launching?'Vent':action}</span>
      </button>
      {isAssignment?(row.wods&&<PTPreparation session={{workout_snapshot:row.wods,coach_note:row.coach_note}}/>):<PTPreparation session={row}/>}
      {launchDisabled&&<small>Avslutt aktiv økt eller kontroller tilkopling først.</small>}
    </article>
  }
  if(compactHome) {
    const recommendation=memberNextTraining({program:activeProgram,nextSession,assignments:remainingAssignments})
    const personal=compactNextSession(recommendation)
    const hasWorkout=!!personal&&!error
    const activeCourseLink=dashboardEnabled&&dashboard?.courses?.some(course=>course.id===activeProgram?.id)
    const workoutGroup=hasWorkout&&renderDailyWorkout
      ?<section className="gg-adaptive-workouts" aria-label="Økter">{personal}{renderDailyWorkout(true)}</section>
      :<>{renderDailyWorkout?.(false)}{personal}</>
    const appointment=sessions.find(row=>['planned','published'].includes(row.status)&&Number.isFinite(Date.parse(row.starts_at))&&Date.parse(row.starts_at)>=Date.now())
    return <>{workoutGroup}
      {appointment&&onOpenAppointments&&<button type="button" className="gg-adaptive-appointment secondary-button" onClick={()=>onOpenAppointments(appointment.id)}><CalendarDays size={17} aria-hidden="true"/><span><strong>Neste PT-time</strong><small>{appointment.title||'PT-time'} · <time dateTime={appointment.starts_at}>{new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(appointment.starts_at))}</time></small></span><ArrowRight size={16} aria-hidden="true"/></button>}
      {dashboardEnabled&&renderDashboard(dashboard)}
      {!error&&!activeCourseLink&&recommendation?.kind==='assignment'&&nextSession&&onOpenPlan
        ?<button type="button" className="secondary-button gg-adaptive-more" onClick={onOpenPlan}>Sjå treningsplanen</button>
        :dashboard?.assignments?.total>(recommendation?.kind==='assignment'?1:0)&&onOpenPlan&&<button type="button" className="secondary-button gg-adaptive-more" onClick={onOpenPlan}>{dashboard.assignments.total===1?'Sjå tildelt økt':'Sjå fleire tildelte økter'}</button>}
    </>
  }
  const primaryTraining=memberNextTraining({program:activeProgram,nextSession,assignments:remainingAssignments})
  const personalFirst=!error&&primaryTraining?.kind==='assignment'
  const otherAssignments=personalFirst?remainingAssignments.filter(a=>a.id!==primaryTraining.row.id):remainingAssignments
  return <div className={simpleMode ? 'my-training simple-assigned customer-training-plan' : 'my-training customer-training-plan'}>
    <header className="training-heading customer-plan-heading">
      <div><span className="section-kicker">DI TRENING</span><h3>Min treningsplan</h3><p>Sjå kva du skal gjera no, og kva som kjem vidare.</p></div>
      <button type="button" className="secondary-button customer-plan-refresh" onClick={() => load(true)}><RefreshCw size={16} /> Oppdater</button>
    </header>
    {error && <div className="auth-error" role="alert">{error}</div>}

    {personalFirst&&compactNextSession(primaryTraining)}
    <section className="customer-plan-program" aria-label="Aktiv treningsplan frå PT">
      <div className="customer-plan-program-head"><div><span className="section-kicker">AKTIV TRENINGSPLAN</span><h4>{activeProgram?.title || 'Ingen plan tildelt enno'}</h4></div>{activeProgram && <span className="customer-plan-state"><CheckCircle2 size={15} /> Aktiv</span>}</div>
      {activeProgram ? <>
        {activeProgram.description && <details className="customer-plan-details"><summary>Om planen</summary><p className="customer-plan-description">{activeProgram.description}</p></details>}
        <div className="customer-plan-progress-label"><span>{registeredCount} av {totalSessions} øktpunkt registrerte</span><strong>{progress} %</strong></div>
        <div className="customer-plan-progress-track" role="progressbar" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100} aria-label="Registrerte øktpunkt i treningsplanen"><span style={{ width: `${progress}%` }} /></div>
        {nextSession ? <article className="customer-next-session"><span className="section-kicker">{nextSession.status==='in_progress'?'HALD FRAM MED ØKTA DI':personalFirst?'NESTE I PLANEN':'DI NESTE ØKT'} · VEKE {nextSession.week_no || 1}</span><h4>{nextSession.title}</h4><p>{SESSION_KIND_LABELS[nextSession.session_kind] || 'Treningsøkt'}{nextSession.estimated_minutes ? ` · ${nextSession.estimated_minutes} min` : ''}{planDate(activeProgram,nextSession) ? ` · ${formatDate(planDate(activeProgram,nextSession))}${planTime(nextSession)?' kl. '+planTime(nextSession):''}` : ''}</p><button type="button" className="primary-button" disabled={launching} onClick={() => launchSession(nextSession)}><Play size={17} /> {launching?'Opnar …':nextSession.status==='in_progress'?'Hald fram':'Gjennomfør økta'}</button><PTPreparation session={nextSession}/></article> : <div className="customer-plan-complete"><CheckCircle2 size={18} /> {waitingSession ? 'Ventar på PT-godkjenning.' : blockedSession ? blockedSession.flowReason : totalSessions ? 'Alle øktpunkta er førte i planen. Sjå status nedanfor.' : 'PT-en har ikkje lagt inn økter i planen enno.'}</div>}
        <details className="customer-plan-details" ><summary>Andre økter og heile planen <span>{orderedSessions.length} punkt</span></summary><div className="customer-plan-weeks">
          {programWeeks.map(week => <section key={week}><h5>Veke {week}</h5>{orderedSessions.filter(session => (Number(session.week_no) || 1) === week).map(session => {const result=resultOf(session);return <article key={session.id} className="customer-plan-session"><div className="customer-plan-session-copy"><strong>{session.sequence_no}. {session.title}</strong><small>{SESSION_KIND_LABELS[session.session_kind] || 'Trening'}{planDate(activeProgram,session) ? ` · ${formatDate(planDate(activeProgram,session))}${planTime(session)?' kl. '+planTime(session):''}` : ''}{session.estimated_minutes ? ` · ${session.estimated_minutes} min` : ''}</small>{session.coach_note && <p>{session.coach_note}</p>}{session.session_kind === 'progression_step' && session.workout_snapshot?.description && <p>{session.workout_snapshot.description}</p>}{session.session_kind === 'information' && session.workout_snapshot?.preparation && <p>Førebuing: {session.workout_snapshot.preparation}</p>}</div>{result?<span className={result.status==='complete'?'customer-session-done':'customer-session-note'}>{result.status==='complete'&&<CheckCircle2 size={16} aria-hidden="true"/>}{result.label}</span>:session.flowState==='ready'&&session.id!==nextSession?.id?<button type="button" className="secondary-button" disabled={launching} onClick={()=>launchSession(session)}><Play size={14}/> Start</button>:<span className="customer-session-note">{session.id===nextSession?.id?'Neste økt':session.flowReason}</span>}</article>})}</section>)}
        </div></details>
      </> : <p className="customer-plan-description">Når PT-en lagar eit program til deg, kjem det automatisk opp her. Tildelte enkeltøkter finn du nedanfor.</p>}
    </section>

    {otherAssignments.length > 0 && <section className="engine-section"><div className="engine-section-title"><h4><ClipboardList size={17} /> Andre tildelte økter frå PT</h4><span>{otherAssignments.length}</span></div>{otherAssignments.map(assignment => <article className="history-card my-training-card" key={assignment.id}><div className="history-card-top"><strong>{assignment.wods?.name || 'Treningsoppgåve'}</strong><span>{assignment.status === 'in_progress' ? 'Påbegynt' : 'Tildelt'}</span></div>{assignment.scheduled_date&&<small>Planlagt: {formatDate(assignment.scheduled_date)}{assignment.scheduled_time?' kl. '+String(assignment.scheduled_time).slice(0,5):''}</small>}{assignment.due_date && <small>Frist: {formatDate(assignment.due_date)}</small>}{assignment.coach_note && <p>{assignment.coach_note}</p>}<div className="my-training-actions"><button type="button" className="primary-button" onClick={() => onOpenWod?.(assignment.wod_id, assignment.id)}><Play size={15} /> Gjennomfør økta</button></div>{assignment.wods&&<PTPreparation session={{workout_snapshot:assignment.wods,coach_note:assignment.coach_note}}/>}</article>)}</section>}
    {onOpenProgress&&<button type="button" className="customer-plan-contact gg-plan-skill-link" onClick={onOpenProgress}><Target size={19} aria-hidden="true"/><span><strong>Mi progresjon</strong><small>Sjå neste ferdigheitssteg og kva PT har godkjent</small></span><ArrowRight size={17} aria-hidden="true"/></button>}
    <details className="customer-plan-details"><summary>Kalender og avtalar</summary>    <PTWeekCalendar program={activeProgram} plan={orderedSessions} assignments={assignments} appointments={sessions} classes={classes} planStatusLabel={session=>resultOf(session)?.label} canOpen={entry=>entry.kind==='plan'?entry.row.flowState==='ready':entry.kind==='assignment'&&['assigned','in_progress'].includes(entry.row.status)} onOpen={entry=>{if(entry.kind==='plan'&&entry.row.flowState==='ready')launchSession(entry.row);else if(entry.kind==='assignment'&&['assigned','in_progress'].includes(entry.row.status))onOpenWod?.(entry.row.wod_id,entry.row.id);else setError(entry.kind==='plan'?(entry.row.flowReason||'Denne økta er ikkje klar til start.'):'Sjå avtaledetaljane nedanfor.')}}/></details>
    {uniqueDailyWods.length > 0 && <section className="engine-section"><div className="engine-section-title"><h4><CalendarDays size={17} /> Valfri felles WOD · utanfor PT-planen</h4></div>{uniqueDailyWods.map(day => { return <article className="history-card my-training-card" key={day.wod_id}><strong>{day.wods.name}</strong><p>{day.wods.format} · {day.wods.duration_minutes || '–'} min</p><button type="button" className="primary-button" onClick={() => onOpenWod?.(day.wod_id, null)}><Play size={15} /> Gjennomfør WOD</button></article> })}</section>}



    {!simpleMode && <><section className="engine-section"><div className="engine-section-title"><h4><CalendarCheck2 size={17} /> PT-avtalar</h4><span>{sessions.length}</span></div>{sessions.length ? sessions.map(appointment => <article className="history-card my-training-card" key={appointment.id}><strong>{appointment.title}</strong><p>{new Date(appointment.starts_at).toLocaleString('nn-NO')} · {appointment.duration_minutes} min</p></article>) : <p className="customer-plan-muted">Ingen planlagde PT-avtalar.</p>}</section><section className="engine-section"><div className="engine-section-title"><h4><CalendarDays size={17} /> Gruppetimar eg er påmeld</h4><span>{classes.length}</span></div>{classes.length ? classes.map(item => <article className="history-card my-training-card" key={item.booking_id}><strong>{item.title}</strong><p>{new Date(item.starts_at).toLocaleString('nn-NO')}</p></article>) : <p className="customer-plan-muted">Ingen påmeldte gruppetimar.</p>}</section></>}

    <button type="button" className="customer-plan-contact" onClick={onContactPT}><MessageSquareText size={19} /><span><strong>Spør PT-en din</strong><small>Meldingar, mål og oppfølging</small></span><ArrowRight size={17} /></button>
  </div>
}
