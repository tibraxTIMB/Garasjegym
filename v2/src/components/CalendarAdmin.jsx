import {createPortal} from 'react-dom'
import CalendarDayActions from './CalendarDayActions.jsx'
import CalendarCompactWeek from './CalendarCompactWeek.jsx'
import WodWeekPlanner from './WodWeekPlanner.jsx'
import {PTScheduleDialog} from './PTSchedule.jsx'
import {localCalendarDay,appointmentDuration,appointmentEnd,saveCalendarPtAppointment} from '../lib/calendarView.js'
import PtAppointmentFollowup from './PtAppointmentFollowup.jsx'
import {ptAppointmentState} from '../lib/ptAppointmentFollowup.js'
import {DnaChoice,DnaDateTimeInput} from './DesignDNA.jsx'
import {useEffect,useMemo,useRef,useState} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight,Plus,Clock3,LoaderCircle} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {useFlowConfirm,FlowConfirmDialog} from './FlowEntry.jsx'

const toLocalInput=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)
const types=[['pt','PT-time'],['class','Gruppetime'],['meeting','Møte'],['maintenance','Drift'],['other','Anna'],['daily','Dagens WOD'],['assigned','Tildelt WOD']]
const tone={pt:'pt',class:'class',meeting:'meeting',maintenance:'maintenance',other:'other',daily:'class',assigned:'pt'}
export default function CalendarAdmin({onNavigate=()=>{},initialAction=null,onInitialActionConsumed,contextRef}){
 const saved=useRef(contextRef?.current||null).current
 const [month,setMonth]=useState(()=>saved?.month?new Date(saved.month):new Date(new Date().getFullYear(),new Date().getMonth(),1)),[focusDay,setFocusDay]=useState(()=>saved?.focusDay?new Date(saved.focusDay):new Date())
 const [events,setEvents]=useState([]),[sessions,setSessions]=useState([]),[classes,setClasses]=useState([])
 const [loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[saving,setSaving]=useState(false),[removing,setRemoving]=useState(false)
 const [mode,setMode]=useState(saved?.mode||'week'),[showForm,setShowForm]=useState(false),[editing,setEditing]=useState(null)
 const [title,setTitle]=useState(''),[kind,setKind]=useState('meeting'),[start,setStart]=useState(()=>toLocalInput(new Date())),[end,setEnd]=useState(()=>toLocalInput(new Date(Date.now()+3600000))),[description,setDescription]=useState(''),[client,setClient]=useState('')
 const [pendingPt,setPendingPt]=useState(null)
 const duration=appointmentDuration(start,end)
 function changeStart(value){setStart(value);const next=appointmentEnd(value,duration??60);if(next)setEnd(next)}
 function changeDuration(value){const next=appointmentEnd(start,Number(value));if(next)setEnd(next)}
 async function closeForm(){
  if(pendingPt&&!(await confirmation.ask({title:'Lukka utan kvittering?',message:'Kontroller kalenderen før du lagar ein ny PT-time. Denne kan allereie vera lagra.',confirmLabel:'Lukk',cancelLabel:'Hald fram'})))return
  setPendingPt(null);setShowForm(false);setError('')
 }
 const [clients,setClients]=useState([]),[detail,setDetail]=useState(null)
 const [weekPlanner,setWeekPlanner]=useState(null),[plannedWods,setPlannedWods]=useState([]),[plannedAssignments,setPlannedAssignments]=useState([])
 const [quickDay,setQuickDay]=useState(null)
 const [handoff,setHandoff]=useState(null),[handoffReady,setHandoffReady]=useState(null),[handoffError,setHandoffError]=useState('')
 useEffect(()=>{if(!handoff)return;let live=true;setHandoffReady(null);setHandoffError('');(async()=>{try{const [w,p]=await Promise.all([supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,timer_settings,is_published,is_archived').eq('is_archived',false).order('name'),supabase.from('pt_programs').select('id').eq('client_id',handoff.client_id).eq('status','active')]);if(w.error||p.error)throw w.error||p.error;const ids=(p.data||[]).map(row=>row.id);const sessions=ids.length?await supabase.from('pt_program_sessions').select('*').in('program_id',ids).is('archived_at',null):{data:[]};if(sessions.error)throw sessions.error;if(live)setHandoffReady({wods:w.data||[],existing:sessions.data||[]})}catch(e){if(live)setHandoffError(e.message||'Kunne ikkje henta WOD-biblioteket. PT-timen er lagra.')}})();return()=>{live=false}},[handoff])
 const openPlanner=(d,mode='daily')=>setWeekPlanner({date:localCalendarDay(d),mode})
 useEffect(()=>{if(!initialAction)return;const d=new Date(initialAction.date+'T12:00:00');if(!Number.isFinite(d.getTime()))return;setFocusDay(d);setMonth(new Date(d.getFullYear(),d.getMonth(),1));if(['daily','assign'].includes(initialAction.mode))openPlanner(d,initialAction.mode);else openNew(d,initialAction.mode);onInitialActionConsumed?.()},[initialAction])
 const loadSequence=useRef(0),mutationLock=useRef(false)
 const confirmation=useFlowConfirm()
 const press=useRef(null)
 const [showElapsed,setShowElapsed]=useState(saved?.showElapsed||false)
 useEffect(()=>{if(contextRef)contextRef.current={month:month.getTime(),focusDay:focusDay.getTime(),mode,showElapsed}},[contextRef,month,focusDay,mode,showElapsed])
 function cancelPress(){if(press.current)clearTimeout(press.current.timer);press.current=null}
 useEffect(()=>()=>cancelPress(),[])
 function beginPress(e,d){if(e.button!==0||e.target.closest('button:not(.calendar-day-number)'))return;cancelPress();const x=e.clientX,y=e.clientY;press.current={x,y,timer:setTimeout(()=>{press.current=null;setFocusDay(d);setQuickDay(d)},550)}}
 function movePress(e){if(press.current&&Math.hypot(e.clientX-press.current.x,e.clientY-press.current.y)>10)cancelPress()}
 function openPtMove(e){setDetail(null);setEditing(e);setTitle(e.title);setKind('pt');setDescription(e.description||'');setClient(e.client_id||'');setStart(toLocalInput(new Date(e.starts_at)));setEnd(toLocalInput(new Date(e.ends_at)));setShowForm(true)}
 const from=new Date(month.getFullYear(),month.getMonth(),1),to=new Date(month.getFullYear(),month.getMonth()+1,1)
 async function load(){
  const requestId=++loadSequence.current
  setLoading(true);setError('')
  try{
   const lower=new Date(from.getFullYear(),from.getMonth()-1,1).toISOString()
   const upper=new Date(to.getFullYear(),to.getMonth()+1,1).toISOString()
   const [e,p,c,m,d,a]=await Promise.all([
    supabase.from('calendar_events').select('id,title,event_type,starts_at,ends_at,all_day,description,client_id,pt_session_id,class_id').gte('starts_at',lower).lt('starts_at',upper).order('starts_at'),
    supabase.from('pt_sessions').select('id,title,client_id,starts_at,duration_minutes,status,message,cancellation_note,attendance_status,completed_at,workout_log_id,updated_at,profiles:profiles!pt_sessions_client_id_fkey(display_name)').gte('starts_at',lower).lt('starts_at',upper).order('starts_at'),
    supabase.from('classes').select('id,title,type,starts_at,duration_minutes,published,cancelled_at,cancellation_note,description').gte('starts_at',lower).lt('starts_at',upper).order('starts_at'),
    supabase.from('profiles').select('id,display_name').eq('active',true).order('display_name'),
    supabase.from('wod_daily_schedules').select('id,scheduled_date,target_class_id,is_published,wods(name)').gte('scheduled_date',localCalendarDay(new Date(lower))).lt('scheduled_date',localCalendarDay(new Date(upper))),
    supabase.from('pt_wod_assignments').select('id,member_id,scheduled_date,scheduled_time,status,wods(name)').not('scheduled_date','is',null).gte('scheduled_date',localCalendarDay(new Date(lower))).lt('scheduled_date',localCalendarDay(new Date(upper))).in('status',['assigned','in_progress','completed'])
   ])
   if(requestId!==loadSequence.current)return
   const failures=[e,p,c,m,d,a].filter(result=>result.error).map(result=>result.error.message)
   if(failures.length)setError(failures.join(' · '))
   setEvents(e.data||[]);setSessions(p.data||[]);setClasses(c.data||[]);setClients(m.data||[]);setPlannedWods(d.data||[]);setPlannedAssignments(a.data||[])
  }catch(loadError){
   if(requestId===loadSequence.current)setError(loadError?.message||'Kalenderen kunne ikkje hentast.')
  }finally{
   if(requestId===loadSequence.current)setLoading(false)
  }
 }
 useEffect(()=>{load()},[month])
 const rows=useMemo(()=>[
  ...plannedWods.map(x=>({id:'daily-'+x.id,title:(x.target_class_id?'GRUPPE · ':'')+(x.is_published?'':'UTKAST · ')+(x.wods?.name||'WOD'),type:'daily',starts_at:x.scheduled_date+'T12:00:00',all_day:true,source:'wod-plan'})),
  ...plannedAssignments.map(x=>({id:'assignment-'+x.id,title:(x.status==='completed'?'FULLFØRT · ':'')+(x.wods?.name||'WOD'),type:'assigned',starts_at:x.scheduled_date+'T'+(x.scheduled_time||'12:00:00'),all_day:!x.scheduled_time,client_name:clients.find(c=>c.id===x.member_id)?.display_name,source:'wod-plan',status:x.status})),
  ...events.filter(x=>!x.class_id&&!x.pt_session_id).map(x=>({...x,source:'manual',type:x.event_type,client_name:clients.find(person=>person.id===x.client_id)?.display_name})),
  ...sessions.map(x=>({id:'pt-'+x.id,title:ptAppointmentState(x)==='needs-closure'?'AVKLAR · '+(x.title||'PT-time'):x.status==='cancelled'?'AVLYST · '+(x.title||'PT-time'):x.status==='completed'?'FULLFØRT · '+(x.title||'PT-time'):x.title||'PT-time',type:'pt',starts_at:x.starts_at,ends_at:new Date(new Date(x.starts_at).getTime()+(x.duration_minutes||60)*60000).toISOString(),description:x.cancellation_note||x.message||'',source:'pt',status:x.status,client_id:x.client_id,client_name:x.profiles?.display_name})),
  ...classes.map(x=>({id:'class-'+x.id,title:x.cancelled_at?'AVLYST · '+x.title:x.published===false?'UTKAST · '+x.title:x.title,type:'class',starts_at:x.starts_at,ends_at:new Date(new Date(x.starts_at).getTime()+(x.duration_minutes||60)*60000).toISOString(),description:x.cancellation_note||x.description,published:x.published,cancelled_at:x.cancelled_at,source:'class'}))
 ].sort((a,b)=>new Date(a.starts_at)-new Date(b.starts_at)),[events,sessions,classes,clients,plannedWods,plannedAssignments])
 const days=mode==='day'?1:(mode==='week'||mode==='agenda')?7:new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
 const startDay=(from.getDay()+6)%7
 const visibleDays=mode==='day'?[focusDay]:(mode==='week'||mode==='agenda')?Array.from({length:7},(_,i)=>{const d=new Date(focusDay);d.setDate(d.getDate()-((d.getDay()+6)%7)+i);return d}):Array.from({length:days},(_,i)=>new Date(month.getFullYear(),month.getMonth(),i+1))
 const dayRows=d=>rows.filter(x=>new Date(x.starts_at).toDateString()===d.toDateString()&&(showElapsed||x.source!=='pt'||ptAppointmentState(sessions.find(s=>'pt-'+s.id===x.id))!=='needs-closure'))
 function navigatePeriod(direction){
  if(mode==='month'){
   const nextMonth=new Date(month.getFullYear(),month.getMonth()+direction,1)
   const lastDay=new Date(nextMonth.getFullYear(),nextMonth.getMonth()+1,0).getDate()
   const nextDay=new Date(nextMonth.getFullYear(),nextMonth.getMonth(),Math.min(focusDay.getDate(),lastDay),focusDay.getHours(),focusDay.getMinutes())
   setMonth(nextMonth);setFocusDay(nextDay)
   return
  }
  const next=new Date(focusDay)
  next.setDate(next.getDate()+((mode==='week'||mode==='agenda')?7:1)*direction)
  setFocusDay(next)
  setMonth(new Date(next.getFullYear(),next.getMonth(),1))
 }
 function openNew(d=new Date(),type='meeting'){setEditing(null);setTitle('');setKind(type);setDescription('');setClient('');const s=new Date(d),now=new Date();s.setHours(s.toDateString()===now.toDateString()?Math.min(23,now.getHours()+1):10,0,0,0);setStart(toLocalInput(s));setEnd(toLocalInput(new Date(s.getTime()+3600000)));setShowForm(true)}
 function openEdit(e){
  if(e.source==='wod-plan'){openPlanner(new Date(e.starts_at),e.type==='assigned'?'assign':'daily');return}
  if(e.source!=='manual'){setDetail(e);return}
  setEditing(e);setTitle(e.title);setKind(e.type);setDescription(e.description||'');setClient(e.client_id||'');setStart(toLocalInput(new Date(e.starts_at)));setEnd(toLocalInput(new Date(e.ends_at)));setShowForm(true)
 }
 async function save(ev){
  ev.preventDefault();if(mutationLock.current)return;setError('');setNotice('')
  const cleanTitle=title.trim()
  if(!cleanTitle){setError('Skriv inn eit namn på avtalen.');return}
  const maxMinutes=kind==='pt'?600:kind==='class'?300:1440
  const startDate=new Date(start),endDate=new Date(end)
  if(!Number.isFinite(startDate.getTime())||!Number.isFinite(endDate.getTime())){setError('Dato og klokkeslett må vera gyldige.');return}
  const durationMinutes=(endDate.getTime()-startDate.getTime())/60000
  if(!pendingPt&&!editing&&['pt','class'].includes(kind)&&startDate<=new Date()){setError('PT-timar og gruppetimar må opprettast fram i tid.');return}
  if(!Number.isInteger(durationMinutes)||durationMinutes<5||durationMinutes>maxMinutes){setError(kind==='pt'?'PT-timar må vara mellom 5 og 600 minutt.':kind==='class'?'Gruppetimar må vara mellom 5 og 300 minutt.':'Avtalen må vara mellom 5 minutt og 24 timar.');return}
  mutationLock.current=true;setSaving(true)
  try{
   const {data:{user},error:userError}=await supabase.auth.getUser()
   if(userError||!user)throw new Error('Logg inn på nytt før du lagrar avtalen.')
   const startsAt=startDate.toISOString(),endsAt=endDate.toISOString()
   if(editing?.source==='pt'){
    if(startDate<=new Date())throw Error('Vel eit nytt tidspunkt fram i tid.')
    if(startDate<new Date(from.getFullYear(),from.getMonth()-1,1)||endDate>new Date(to.getFullYear(),to.getMonth()+1,1))throw Error('Opna månaden du vil flytta timen til først, slik at kalenderen kan kontrollera overlapp.')
    const original=sessions.find(s=>'pt-'+s.id===editing.id)
    if(!original||ptAppointmentState(original)!=='upcoming')throw Error('Berre komande PT-timar kan flyttast her.')
    const collision=rows.find(r=>r.id!==editing.id&&!r.all_day&&r.source!=='wod-plan'&&r.status!=='cancelled'&&!r.cancelled_at&&r.ends_at&&Date.parse(r.starts_at)<endDate.getTime()&&Date.parse(r.ends_at)>startDate.getTime())
    if(collision)throw Error('Tidspunktet overlappar '+collision.title+'. Vel ei anna tid.')
    const {error:e}=await supabase.rpc('update_pt_session_details',{p_session_id:original.id,p_title:original.title,p_starts_at:startsAt,p_duration_minutes:durationMinutes,p_message:original.message||''})
    if(e)throw e
   }else if(!editing&&kind==='pt'){
    if(pendingPt&&pendingPt.created_by!==user.id)throw Error('Logg inn med same konto for å kontrollera avtalen.')
    const request=pendingPt||{id:crypto.randomUUID(),client_id:client||null,title:cleanTitle,starts_at:startsAt,duration_minutes:durationMinutes,capacity:1,status:client?'planned':'published',created_by:user.id,message:description.trim()||'Oppretta frå administratorkalenderen'}
    setPendingPt(request)
    const receipt='id,title,client_id,created_by,starts_at,duration_minutes,status'
    const created=await saveCalendarPtAppointment(request,{
     retry:!!pendingPt,
     read:id=>supabase.from('pt_sessions').select(receipt).eq('id',id).maybeSingle(),
     insert:row=>supabase.from('pt_sessions').insert(row).select(receipt).single()
    })
    setPendingPt(null)
    if(created.client_id)setHandoff(created)
   }else if(!editing&&kind==='class'){
    const {error:e}=await supabase.from('classes').insert({title:cleanTitle,type:'Gruppetime',starts_at:startsAt,duration_minutes:durationMinutes,capacity:12,description:description.trim(),created_by:user.id,published:true})
    if(e)throw e
   }else{
    const values={title:cleanTitle,event_type:kind,starts_at:startsAt,ends_at:endsAt,description:description.trim(),client_id:client||null,created_by:user.id}
    const result=editing?await supabase.from('calendar_events').update(values).eq('id',editing.id):await supabase.from('calendar_events').insert(values)
    if(result.error)throw result.error
   }
   setShowForm(false)
   setNotice(editing?.source==='pt'?'PT-timen er flytta.':kind==='pt'?(client?'PT-time oppretta og knytt til kunden.':'PT-time publisert for booking.'):kind==='class'?'Gruppetime oppretta og publisert.':editing?'Avtalen er oppdatert.':'Avtalen er lagra.')
   await load()
  }catch(saveError){setError(saveError?.message||'Kunne ikkje lagra avtalen.')}
  finally{mutationLock.current=false;setSaving(false)}
 }
 async function remove(){
  if(!editing||mutationLock.current)return
  const target=editing.id
  mutationLock.current=true;setRemoving(true);setError('');setNotice('')
  try{
   if(!await confirmation.ask({title:'Sletta avtalen?',message:editing.title+' blir fjerna frå kalenderen.',confirmLabel:'Slett avtale',danger:true}))return
   const {error:e}=await supabase.from('calendar_events').delete().eq('id',target)
   if(e)throw e
   setShowForm(false);setNotice('Avtalen er sletta.');await load()
  }catch(removeError){setError(removeError?.message||'Avtalen kunne ikkje slettast.')}
  finally{mutationLock.current=false;setRemoving(false)}
 }
 return <div className="calendar-admin gg-calendar-compact-admin">
  <div className="training-heading"><div><div className="section-kicker">GARASJEGYM · ADMIN</div><h3>Kalender</h3><p>PT-timar, gruppetimar, dags-WOD og kundetildelingar.</p></div><div><button className="primary-button" onClick={()=>openPlanner(focusDay)}><CalendarDays size={16}/> Dagens WOD</button> <button className="secondary-button" onClick={()=>setQuickDay(focusDay)}><Plus size={16}/> Legg til</button></div></div>
  {!showForm&&error&&<div className="auth-error" role="alert">{error}</div>}{notice&&<div className="auth-message">{notice}</div>}
  <section className="engine-section">
   <div className="calendar-toolbar"><div className="calendar-month-nav"><button type="button" aria-label="Førre periode" className="secondary-button" onClick={()=>navigatePeriod(-1)}><ChevronLeft size={16}/></button><strong>{mode==='day'?focusDay.toLocaleDateString('nn-NO',{dateStyle:'full'}):(mode==='week'||mode==='agenda')?visibleDays[0].toLocaleDateString('nn-NO',{day:'numeric',month:'short'})+' – '+visibleDays[6].toLocaleDateString('nn-NO',{day:'numeric',month:'short',year:'numeric'}):month.toLocaleDateString('nn-NO',{month:'long',year:'numeric'})}</strong><button type="button" aria-label="Neste periode" className="secondary-button" onClick={()=>navigatePeriod(1)}><ChevronRight size={16}/></button><button className="secondary-button" onClick={()=>{const d=new Date();setFocusDay(d);setMonth(new Date(d.getFullYear(),d.getMonth(),1))}}>I dag</button></div><div className="calendar-view-switch" role="group" aria-label="Kalendervisning">{['week','day','month','agenda'].map(x=><button type="button" key={x} className={mode===x?'selected':''} aria-pressed={mode===x} onClick={()=>setMode(x)}>{x==='day'?'Dag':x==='week'?'Veke':x==='agenda'?'Liste':'Månad'}</button>)}</div></div>
   <div className="calendar-legend">{types.map(([id,label])=><span key={id}><i className={'calendar-dot '+tone[id]}/>{label}</span>)}</div>
   {loading?<div className="training-state"><LoaderCircle className="spin"/> Hentar kalender …</div>:mode==='week'?<CalendarCompactWeek days={visibleDays} selected={localCalendarDay(focusDay)} today={localCalendarDay(new Date())} eventsFor={dayRows} onSelect={d=>{setFocusDay(d);if(d.getMonth()!==month.getMonth()||d.getFullYear()!==month.getFullYear())setMonth(new Date(d.getFullYear(),d.getMonth(),1))}} onLongPress={d=>{setFocusDay(d);setQuickDay(d)}}/>:mode==='month'?<div className={'calendar-grid calendar-admin-grid calendar-admin-grid--'+mode}><div className="calendar-weekdays">{['Mån','Tys','Ons','Tor','Fre','Laur','Søn'].map(x=><span key={x}>{x}</span>)}</div><div className="calendar-days">{mode==='month'&&Array.from({length:startDay},(_,i)=><div className="calendar-day empty" key={'empty'+i}/>)}{visibleDays.map(d=><div className={'calendar-day '+(d.toDateString()===new Date().toDateString()?'today':'')+(d.toDateString()===focusDay.toDateString()?' selected':'')} key={d.toISOString()} onPointerDown={e=>beginPress(e,d)} onPointerMove={movePress} onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress} onContextMenu={e=>{if(!e.target.closest('button:not(.calendar-day-number)')){e.preventDefault();cancelPress();setFocusDay(d);setQuickDay(d)}}}><button type="button" className="calendar-day-number" aria-pressed={d.toDateString()===focusDay.toDateString()} onClick={()=>setFocusDay(d)}>{d.getDate()}</button><div className="calendar-day-dots">{dayRows(d).slice(0,4).map(e=><i key={e.id} className={'calendar-dot '+tone[e.type]}/>)}</div>{dayRows(d).map(e=><button key={e.id} className={'calendar-event '+tone[e.type]} title={e.title+' · '+new Date(e.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})} onClick={()=>openEdit(e)}><b>{e.all_day?'Heile dagen':new Date(e.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</b> {e.title}{e.client_name?' · '+e.client_name:''}</button>)}</div>)}</div></div>:null}
   {!loading&&mode!=='agenda'&&<div className="calendar-selected-day gg-admin-week-agenda"><header><strong>{focusDay.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}</strong><button type="button" className="secondary-button" onClick={()=>openPlanner(focusDay)}><Plus size={15}/> Dagens WOD</button><button type="button" className="secondary-button" onClick={()=>setQuickDay(focusDay)}><Plus size={15}/> Legg til</button></header>{dayRows(focusDay).length?dayRows(focusDay).map(e=><button type="button" key={e.id} className={'calendar-agenda-event '+tone[e.type]} onClick={()=>openEdit(e)}><span className="calendar-agenda-time">{e.all_day?'Heile dagen':new Date(e.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</span><span className="calendar-agenda-main"><strong>{e.title}</strong><small>{types.find(t=>t[0]===e.type)?.[1]||'Avtale'}</small></span></button>):<p>Ingen avtalar denne dagen.</p>}</div>}
   {!loading&&mode==='agenda'&&<div className="calendar-mobile-agenda gg-admin-week-agenda">{visibleDays.map(d=>{const dayEvents=dayRows(d);return <section className={d.toDateString()===new Date().toDateString()?'calendar-agenda-day today':'calendar-agenda-day'} key={d.toISOString()}><header><div><strong>{d.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}</strong><small>{dayEvents.length} {dayEvents.length===1?'avtale':'avtalar'}</small></div><button type="button" className="calendar-agenda-add" onClick={()=>openPlanner(d)} aria-label={"Planlegg WOD "+d.toLocaleDateString("nn-NO")}>WOD</button><button type="button" className="calendar-agenda-add" onClick={()=>setQuickDay(d)} aria-label={'Legg til '+d.toLocaleDateString('nn-NO')}><Plus size={16}/> Ny</button></header>{dayEvents.length?dayEvents.map(e=><button type="button" className={'calendar-agenda-event '+tone[e.type]} key={e.id} onClick={()=>openEdit(e)}><span className="calendar-agenda-time">{e.all_day?'Heile dagen':new Date(e.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</span><span className="calendar-agenda-main"><strong>{e.title}</strong><small>{e.client_name?e.client_name+' · ':''}{types.find(t=>t[0]===e.type)?.[1]||'Avtale'}</small></span></button>):<p className="calendar-agenda-empty">Ingen avtalar denne dagen.</p>}</section>})}</div>}
  </section>
  <details className="engine-section" open={showElapsed} onToggle={e=>setShowElapsed(e.currentTarget.open)}><summary>Utgåtte PT-avtalar ({sessions.filter(s=>ptAppointmentState(s)==='needs-closure').length})</summary>{sessions.filter(s=>ptAppointmentState(s)==='needs-closure').length?sessions.filter(s=>ptAppointmentState(s)==='needs-closure').map(s=><button type="button" className="calendar-agenda-event pt" key={s.id} onClick={()=>setDetail(rows.find(r=>r.id==='pt-'+s.id))}><span className="calendar-agenda-time">{new Date(s.starts_at).toLocaleString('nn-NO',{dateStyle:'short',timeStyle:'short'})}</span><span className="calendar-agenda-main"><strong>{s.title}</strong><small>{s.profiles?.display_name||'Open PT-time'} · Avklaring ventar</small></span></button>):<p>Ingen uavklarte PT-avtalar i innlasta periode.</p>}</details><details className="engine-section gg-admin-upcoming"><summary>Komande avtalar · neste 7 dagar</summary>{rows.filter(x=>new Date(x.starts_at)>=new Date()&&new Date(x.starts_at)<new Date(Date.now()+7*86400000)).slice(0,12).map(e=><article className="calendar-upcoming" key={e.id}><div><strong>{e.title}</strong><small>{e.all_day?'Heile dagen':new Date(e.starts_at).toLocaleString('nn-NO',{dateStyle:'medium',timeStyle:'short'})}{e.client_name?' · '+e.client_name:''}</small></div><span>{types.find(t=>t[0]===e.type)?.[1]||'Anna'}</span></article>)}</details>
  {detail&&createPortal(<div className="calendar-modal-backdrop gg-calendar-portal" onClick={()=>setDetail(null)}><section className="calendar-modal calendar-detail-modal" role="dialog" aria-modal="true" aria-label="Avtaledetaljar" onClick={e=>e.stopPropagation()}>
    <div className="training-heading"><div><div className="section-kicker">KALENDER · DETALJAR</div><h3>{detail.title}</h3></div><button type="button" className="secondary-button" onClick={()=>setDetail(null)}>Lukk</button></div>
    <div className="calendar-detail-type">{detail.cancelled_at?'Avlyst gruppetime':detail.published===false?'Utkast gruppetime':types.find(t=>t[0]===detail.type)?.[1]||'Avtale'}</div>
    <div className="calendar-detail-row"><Clock3 size={16}/><span><b>{new Date(detail.starts_at).toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</b><small>{detail.all_day?'Heile dagen':new Date(detail.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})+' – '+new Date(detail.ends_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</small></span></div>
    {detail.client_name&&<div className="calendar-detail-row"><span><b>Kunde</b><small>{detail.client_name}</small></span></div>}
    {detail.status&&<div className="calendar-detail-row"><span><b>Status</b><small>{detail.status}</small></span></div>}
    {detail.description&&<p className="calendar-detail-description">{detail.description}</p>}{detail.source==='pt'&&<PtAppointmentFollowup key={detail.id} session={sessions.find(s=>'pt-'+s.id===detail.id)} onSaved={async()=>{setDetail(null);setNotice('PT-avtalen er avlyst.');await load()}}/>}
    <div className="calendar-modal-actions">{detail.source==='pt'&&ptAppointmentState(sessions.find(s=>'pt-'+s.id===detail.id))==='upcoming'&&<button type="button" className="primary-button" onClick={()=>openPtMove(detail)}>Flytt PT-time</button>}<button type="button" className="primary-button" onClick={()=>{const target=detail.source==='class'?'booking':'pt';const classId=detail.source==='class'?detail.id.replace(/^class-/,''):null;setDetail(null);onNavigate(target,classId,detail.source==='pt'?detail.client_id:null)}}>{detail.source==='class'?'Opna gruppetime':'Opna PT-oversikt'}</button></div>
  </section></div>,document.body)}
  {showForm&&createPortal(<div className="calendar-modal-backdrop gg-calendar-portal"><form className="calendar-modal gg-calendar-form" role="dialog" aria-modal="true" aria-label={editing?'Rediger avtale':'Ny avtale'} onSubmit={save}><div className="training-heading"><h3>{editing?.source==='pt'?'Flytt PT-time':editing?'Rediger avtale':'Ny avtale'}</h3><button type="button" className="secondary-button" disabled={saving||removing} onClick={closeForm}>Lukk</button></div>{editing?.source==='pt'?<p>{title}{editing.client_name?' · '+editing.client_name:''}</p>:<><label>Tittel<input disabled={!!pendingPt} value={title} onChange={e=>setTitle(e.target.value)} required/></label><div className="gg-fw-choice-field"><strong>Type</strong><DnaChoice label="Avtaletype" value={kind} disabled={saving||removing||!!pendingPt} onChange={setKind} options={types.filter(([id])=>!['daily','assigned'].includes(id)).map(([id,label])=>({value:id,label,disabled:Boolean(editing)&&['pt','class'].includes(id)&&id!==editing.type}))}/></div><label>Kunde (valfritt)<select disabled={!!pendingPt} value={client} onChange={e=>setClient(e.target.value)}><option value="">Ingen kunde</option>{clients.map(x=><option value={x.id} key={x.id}>{x.display_name}</option>)}</select></label></>}<div className="engine-fields"><label>Start<DnaDateTimeInput disabled={!!pendingPt} type="datetime-local" value={start} onChange={e=>changeStart(e.target.value)} required/></label><div className="gg-fw-choice-field"><strong>Varigheit (min)</strong><DnaChoice label="Varigheit i minutt" value={String(duration??'')} disabled={saving||removing||!!pendingPt||!start} onChange={changeDuration} options={[15,30,45,60,90,120].map(n=>({value:String(n),label:String(n)}))}/></div></div><details className="gg-calendar-custom-end"><summary>{duration?duration+' min · Slutt '+end.replace('T',' kl. '):'Vel sluttid'}</summary><label>Slutt<DnaDateTimeInput disabled={!!pendingPt} type="datetime-local" value={end} onChange={e=>setEnd(e.target.value)} required/></label></details>{editing?.source!=='pt'&&<label>Notat<textarea disabled={!!pendingPt} value={description} onChange={e=>setDescription(e.target.value)} rows="3"/></label>}{error&&<p role="alert" className="auth-error">{error}</p>}<div className="calendar-modal-actions"><button className="primary-button" disabled={saving||removing}>{saving?'Lagrar …':pendingPt?'Kontroller same avtale':editing?'Lagre endring':'Opprett avtale'}</button>{editing&&editing.source!=='pt'&&<button type="button" className="secondary-button" disabled={saving||removing} onClick={remove}>{removing?'Slettar …':'Slett'}</button>}</div></form><FlowConfirmDialog dialog={confirmation.dialog} onClose={confirmation.finish}/></div>,document.body)}
  {quickDay&&<CalendarDayActions date={localCalendarDay(quickDay)} onClose={()=>setQuickDay(null)} onChoose={action=>{const d=quickDay;setQuickDay(null);if(action==='daily'||action==='assign')openPlanner(d,action);else openNew(d,action)}}/>}
  {weekPlanner&&<WodWeekPlanner key={weekPlanner.date+'-'+weekPlanner.mode} initialDate={weekPlanner.date} initialMode={weekPlanner.mode} quickDaily={weekPlanner.mode==='daily'} onClose={()=>setWeekPlanner(null)} onSaved={()=>load()}/>}
  {handoff&&handoffReady&&!showForm&&<PTScheduleDialog key={handoff.id} clientId={handoff.client_id} clientName={clients.find(c=>c.id===handoff.client_id)?.display_name||'Kunde'} appointments={[handoff]} initialAppointmentId={handoff.id} wods={handoffReady.wods} existing={handoffReady.existing} onClose={()=>setHandoff(null)} onSaved={()=>{setHandoff(null);load();setNotice('PT-time og WOD-tildeling er lagra.')}}/>}
  {handoff&&!handoffReady&&!showForm&&<div role="status"><p>{handoffError||'Hentar WOD-ar til den lagra PT-timen …'}</p><button type="button" className="secondary-button" onClick={()=>setHandoff(null)}>Lukk – PT-timen er lagra</button></div>}
  {!showForm&&<FlowConfirmDialog dialog={confirmation.dialog} onClose={confirmation.finish}/> }
 </div>
}
