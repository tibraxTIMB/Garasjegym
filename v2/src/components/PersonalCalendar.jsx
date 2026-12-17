import CalendarDayActions from './CalendarDayActions.jsx'
import CalendarCompactWeek from './CalendarCompactWeek.jsx'
import {durationLabel,sessionDuration} from '../lib/trainingActivity.js'
import {useEffect,useMemo,useRef,useState} from 'react'
import {CalendarDays,ChevronLeft,ChevronRight,LoaderCircle} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {isStaff} from '../lib/auth.js'
import {localCalendarDay,monthCalendarCells,weekCalendarDays} from '../lib/calendarView.js'
import {calendarEntries,memberPlanCalendarEntries} from '../lib/ptSchedule.js'

const eventTypes={daily:'Dagens WOD',class:'Gruppetime',pt:'PT-time',assigned:'Tildelt WOD',completed:'Utført økt',meeting:'Avtale'}
const dateFromKey=key=>new Date(key+'T12:00:00')
const timeOf=value=>value?new Date(value).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit',hourCycle:'h23'}):''

export default function PersonalCalendar({profile,onOpenClass=()=>{},onOpenPT=()=>{},canOpenPT=()=>true,onOpenAssignment=()=>{},onOpenProgramSession,onOpenClasses=()=>{},onPlanDay,onOpenDaily,onOpenWorkout,workoutRevision,contextRef}) {
 const saved=useRef(contextRef?.current?.owner===profile.id?contextRef.current:null).current
 const [cursor,setCursor]=useState(()=>saved?.cursor?new Date(saved.cursor):new Date(new Date().getFullYear(),new Date().getMonth(),1))
 const [selectedDay,setSelectedDay]=useState(()=>saved?.selectedDay||localCalendarDay(new Date()))
 const [view,setView]=useState(()=>saved?.view||'week')
 useEffect(()=>{if(contextRef)contextRef.current={owner:profile.id,cursor:cursor.getTime(),selectedDay,view}},[contextRef,profile.id,cursor,selectedDay,view])
 const [events,setEvents]=useState([])
 const [loading,setLoading]=useState(true),[error,setError]=useState('')
 const [reload,setReload]=useState(0)
 const sequence=useRef(0)
 const launchLock=useRef(false)
 const [launching,setLaunching]=useState(false)
 const [quickDay,setQuickDay]=useState(null)
 const press=useRef(null),pressConsumed=useRef(false)
 const canPlan=isStaff(profile)&&typeof onPlanDay==='function'
 function cancelPress(){if(press.current)clearTimeout(press.current.timer);press.current=null}
 useEffect(()=>()=>cancelPress(),[])
 function dayLongPress(date){chooseDay(date);if(canPlan)setQuickDay(localCalendarDay(date));else setView('day')}
 function beginPress(e,date){if(e.button!==0)return;cancelPress();pressConsumed.current=false;press.current={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{press.current=null;pressConsumed.current=true;dayLongPress(date)},550)}}
 function movePress(e){if(press.current&&Math.hypot(e.clientX-press.current.x,e.clientY-press.current.y)>10)cancelPress()}
 const today=localCalendarDay(new Date())

 useEffect(()=>{
  let live=true
  const request=++sequence.current
  async function load() {
   setLoading(true);setError('')
   try {
    const {data:{user},error:authError}=await supabase.auth.getUser()
    if(authError||!user)throw authError||new Error('Logg inn for å sjå kalenderen.')
    const userId=user.id
    const beginning=new Date(cursor.getFullYear(),cursor.getMonth()-1,1)
    const ending=new Date(cursor.getFullYear(),cursor.getMonth()+2,1)
    const lower=beginning.toISOString(),upper=ending.toISOString()
    const lowerDay=localCalendarDay(beginning),upperDay=localCalendarDay(ending)
    const staff=isStaff(profile)
    const [classBookings,createdClasses,ptBookings,ownPT,assignments,workouts,appointments,programs,dailySchedules]=await Promise.all([
     supabase.from('class_bookings').select('id,class_id,status,classes(id,title,starts_at,duration_minutes,cancelled_at,cancellation_note)').eq('member_id',userId).in('status',['confirmed','pending','waitlist']).limit(300),
     staff?supabase.from('classes').select('id,title,starts_at,duration_minutes,cancelled_at').gte('starts_at',lower).lt('starts_at',upper).or(`created_by.eq.${userId},instructor_id.eq.${userId}`):Promise.resolve({data:[],error:null}),
     supabase.from('pt_bookings').select('id,session_id,status').eq('member_id',userId).in('status',['booked','waitlist']).limit(300),
     (staff?supabase.from('pt_sessions').select('id,title,client_id,starts_at,duration_minutes,status,created_by').gte('starts_at',lower).lt('starts_at',upper).or(`client_id.eq.${userId},created_by.eq.${userId}`):supabase.from('pt_sessions').select('id,title,client_id,starts_at,duration_minutes,status,created_by').eq('client_id',userId).gte('starts_at',lower).lt('starts_at',upper)),
     supabase.from('pt_wod_assignments').select('*,wods(id,name,format,duration_minutes)').eq('member_id',userId).in('status',['assigned','in_progress']).limit(300),
     supabase.from('workout_logs').select('id,title,workout_date,format,result_data').eq('member_id',userId).gte('workout_date',lowerDay).lt('workout_date',upperDay).limit(300),
     staff?supabase.from('calendar_events').select('id,title,event_type,starts_at,ends_at,client_id,created_by').gte('starts_at',lower).lt('starts_at',upper).or(`client_id.eq.${userId},created_by.eq.${userId}`):Promise.resolve({data:[],error:null}),
     supabase.from('pt_programs').select('id,client_id,title,status,start_date,archived_at,flow_unlock_mode').eq('client_id',userId).eq('status','active').is('archived_at',null).order('created_at',{ascending:false}).limit(1),
     supabase.from('wod_daily_schedules').select('id,wod_id,scheduled_date,wods(id,name,format)').is('target_class_id',null).eq('is_published',true).gte('scheduled_date',lowerDay).lt('scheduled_date',upperDay)
    ])
    const bookedIds=[...new Set((ptBookings.data||[]).map(b=>b.session_id).filter(Boolean))]
    const bookedPT=bookedIds.length?await supabase.from('pt_sessions').select('id,title,starts_at,duration_minutes,status,client_id').in('id',bookedIds):{data:[],error:null}
    const program=programs.error?null:programs.data?.[0]
    const programSessions=program?await supabase.from('pt_program_sessions').select('id,program_id,sequence_no,week_no,day_no,title,status,session_kind,estimated_minutes,scheduled_date,wod_id,workout_snapshot,workout_log_id,archived_at,flow_requires_approval,flow_approved,flow_override').eq('program_id',program.id).is('archived_at',null):{data:[],error:null}
    if(!live||request!==sequence.current)return
    const failures=[classBookings,createdClasses,ptBookings,ownPT,assignments,workouts,appointments,bookedPT,programs,programSessions,dailySchedules].filter(result=>result.error).map(result=>result.error.message)
    setError(failures.length?'Nokre avtalar kunne ikkje hentast. Sjekk tilkoplinga og prøv igjen.':'')
    const items=[]
    for(const daily of dailySchedules.data||[])if(daily.wods?.id)items.push({id:'daily-'+daily.id,type:'daily',title:daily.wods.name||'Dagens WOD',date:daily.scheduled_date,time:'',detail:daily.wods.format||'WOD',wodId:daily.wod_id})
    const seenClassIds=new Set()
    for(const booking of classBookings.data||[]) {
     const c=booking.classes
     if(!c?.starts_at)continue
     seenClassIds.add(c.id)
     items.push({id:'class-'+booking.id,type:'class',title:c.title||'Gruppetime',date:localCalendarDay(c.starts_at),time:timeOf(c.starts_at),detail:c.cancelled_at?'Avlyst':booking.status==='waitlist'?'Venteliste':`${c.duration_minutes||60} min`,classId:booking.class_id})
    }
    for(const c of createdClasses.data||[]) {
     if(!c.starts_at||seenClassIds.has(c.id))continue
     items.push({id:'class-owned-'+c.id,type:'class',title:c.title||'Gruppetime',date:localCalendarDay(c.starts_at),time:timeOf(c.starts_at),detail:c.cancelled_at?'Avlyst':`${c.duration_minutes||60} min`,classId:c.id})
    }
    const ptStatus=new Map((ptBookings.data||[]).map(booking=>[booking.session_id,booking.status]))
    const uniquePT=new Map([...(ownPT.data||[]),...(bookedPT.data||[])].map(row=>[row.id,row]))
    for(const session of uniquePT.values()) {
     if(!session.starts_at||(!staff&&session.client_id!==userId&&(session.client_id||!ptStatus.has(session.id))))continue
     items.push({id:'pt-'+session.id,type:'pt',title:session.title||'PT-time',date:localCalendarDay(session.starts_at),time:timeOf(session.starts_at),detail:session.status==='cancelled'?'Avlyst':ptStatus.get(session.id)==='waitlist'?'Venteliste':`${session.duration_minutes||60} min`,clientId:session.client_id,sessionId:session.id})
    }
    for(const entry of calendarEntries({assignments:assignments.data||[],appointments:[...uniquePT.values()]}).filter(e=>e.kind==='assignment'&&e.date)) {
     const assignment=entry.row
     const timing=entry.deadline?'Frist':assignment.linked_session_id?'PT-avtale':'Planlagd'
     const due=!entry.deadline&&entry.dueDate?' · Frist '+entry.dueDate:''
     items.push({id:'assigned-'+assignment.id,type:'assigned',title:entry.title,date:entry.date,time:entry.time,detail:timing+' · '+(assignment.wods?.format||'WOD')+due,wodId:assignment.wods?.id,assignmentId:assignment.id})
    }
    const loggedById=new Map((workouts.data||[]).map(log=>[log.id,log]))
    if(!programSessions.error)for(const entry of memberPlanCalendarEntries(program,programSessions.data||[])) {
     const session=entry.row
     // A completed session already represented by its linked log on the same day is not a second activity.
     if(session.flowState==='done'&&loggedById.get(session.workout_log_id)?.workout_date===entry.date)continue
     items.push({id:entry.key,type:'assigned',title:entry.title,date:entry.date,time:entry.time,detail:[program.title,entry.reason,entry.minutes?entry.minutes+' min':''].filter(Boolean).join(' · '),programSession:session,canStart:entry.canStart})
    }
    for(const workout of workouts.data||[]) {
     if(!workout.id||!workout.workout_date)continue
     items.push({id:'completed-'+workout.id,type:'completed',title:workout.title||'Treningsøkt',date:localCalendarDay(workout.workout_date),time:'',detail:(workout.format||'Gjennomført trening')+(sessionDuration(workout)!==null?' · '+durationLabel(sessionDuration(workout)):''),workout})
    }
    for(const appointment of appointments.data||[]) {
     if(!appointment.starts_at)continue
     items.push({id:'meeting-'+appointment.id,type:'meeting',title:appointment.title||'Avtale',date:localCalendarDay(appointment.starts_at),time:timeOf(appointment.starts_at),detail:'Avtale'})
    }
    setEvents(items.filter(item=>item.date>=lowerDay&&item.date<upperDay).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)))
   }catch(loadError) {if(live&&request===sequence.current)setError('Kalenderen kunne ikkje hentast. Sjekk tilkoplinga og prøv igjen.')}
   finally {if(live&&request===sequence.current)setLoading(false)}
  }
  load()
  return()=>{live=false;sequence.current++}
 },[cursor.getFullYear(),cursor.getMonth(),profile.id,profile?.role,workoutRevision,reload])

 const grouped=useMemo(()=>events.reduce((acc,event)=>{(acc[event.date]||=[]).push(event);return acc},{}),[events])
 const currentDate=dateFromKey(selectedDay)
 const weekDays=weekCalendarDays(currentDate)
 const inTimeview=view==='agenda'
 const eventsInWeek=weekDays.some(date=>(grouped[localCalendarDay(date)]||[]).length)
 const timeviewDays=weekDays.filter(date=>(grouped[localCalendarDay(date)]||[]).length||(canPlan&&localCalendarDay(date)===selectedDay))
 if(!timeviewDays.length)timeviewDays.push(currentDate)
 const displayDay=date=>date.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})
 const visibleDays=view==='week'?weekDays:view==='day'?[currentDate]:monthCalendarCells(cursor.getFullYear(),cursor.getMonth())
 const selectedEvents=grouped[selectedDay]||[]
 const periodTitle=view==='month'?cursor.toLocaleDateString('nn-NO',{month:'long',year:'numeric'}):(view==='week'||inTimeview)?`${weekDays[0].toLocaleDateString('nn-NO',{day:'numeric',month:'short'})} – ${weekDays[6].toLocaleDateString('nn-NO',{day:'numeric',month:'short',year:'numeric'})}`:currentDate.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})

 function changePeriod(direction) {
  const date=new Date(currentDate)
  if(view==='month') {
   const next=new Date(cursor.getFullYear(),cursor.getMonth()+direction,1)
   date.setFullYear(next.getFullYear(),next.getMonth(),Math.min(date.getDate(),new Date(next.getFullYear(),next.getMonth()+1,0).getDate()))
  } else date.setDate(date.getDate()+direction*(view==='week'||inTimeview?7:1))
  setSelectedDay(localCalendarDay(date))
  setCursor(new Date(date.getFullYear(),date.getMonth(),1))
 }
 function jumpToday() {const date=new Date();setSelectedDay(localCalendarDay(date));setCursor(new Date(date.getFullYear(),date.getMonth(),1))}
 function chooseDay(date) {setSelectedDay(localCalendarDay(date));setCursor(new Date(date.getFullYear(),date.getMonth(),1))}
 async function openEvent(event,trigger) {
  if(event.type==='completed'){
   if(event.workout?.id)onOpenWorkout?.(event.workout,()=>{if(trigger?.isConnected)trigger.focus({preventScroll:true})})
   return
  }
  if(event.programSession){
   if(launchLock.current||!event.canStart||!onOpenProgramSession)return
   launchLock.current=true;setLaunching(true);setError('')
   try{
    const {data,error:launchError}=await supabase.rpc('pt_flow_can_start',{p_session_id:event.programSession.id})
    if(launchError||data!==true){setError('Økta er ikkje tilgjengeleg no. Oppdater kalenderen eller spør PT.');return}
    await onOpenProgramSession(event.programSession)
   }catch(e){setError(e.message||'Kunne ikkje starta programøkta.')}
   finally{launchLock.current=false;setLaunching(false)}
   return
  }
  if(event.type==='daily'){onOpenDaily?.(event.wodId);return}
  if(event.type==='class')onOpenClass(event.classId);else if(event.type==='pt')onOpenPT(event.clientId,event.sessionId);else if(event.type==='assigned'&&event.wodId)onOpenAssignment(event.wodId,event.assignmentId)
 }

 const eventCanOpen=event=>!!((event.type==='daily'&&onOpenDaily)||event.type==='class'||(event.type==='pt'&&canOpenPT(event))||(event.type==='assigned'&&event.wodId&&event.assignmentId)||(event.programSession&&event.canStart&&onOpenProgramSession)||(event.type==='completed'&&event.workout?.id&&onOpenWorkout))
 const agendaRow=event=><article className={'gg-cal-agenda-item '+event.type+(eventCanOpen(event)?' gg-cal-open-row':'')} key={event.id} onClick={e=>{if(!launching&&eventCanOpen(event)&&!e.target.closest('button'))e.currentTarget.querySelector('button')?.click()}}><span className="gg-cal-agenda-time">{event.time||(inTimeview?'Heile dagen':<CalendarDays size={16} aria-hidden="true"/>)}</span><div><strong>{event.title}</strong><small>{event.programSession?'Programøkt':eventTypes[event.type]} · {event.detail}</small></div>{eventCanOpen(event)&&<button type="button" disabled={launching} aria-label={event.type==='completed'?'Opne resultat for '+event.title:undefined} onClick={e=>openEvent(event,e.currentTarget)}>{event.type==='completed'?'Opne resultat':event.programSession?'Start økt':['assigned','daily'].includes(event.type)?'Opne WOD':'Opne'}</button>}</article>

 return <section className={'gg-personal-calendar gg-calendar-compact'+(inTimeview?' gg-calendar--timeview':'')} aria-label="Min timeplan">
  <header className="gg-cal-intro"><div><span className="section-kicker">MI TIMEPLAN</span><h3>Kalender</h3><p>PT-timar, påmeldingar og trening samla på éin stad.</p></div><div><CalendarDays size={25} aria-hidden="true"/><button type="button" className="secondary-button" onClick={onOpenClasses}>Sjå og meld deg på gruppetimar</button></div></header>
  <div className="gg-cal-controls">
   <div className="gg-cal-period"><button type="button" aria-label="Førre periode" onClick={()=>changePeriod(-1)}><ChevronLeft size={20}/></button><strong>{periodTitle}</strong><button type="button" aria-label="Neste periode" onClick={()=>changePeriod(1)}><ChevronRight size={20}/></button><button type="button" className="gg-cal-today-jump" onClick={jumpToday}>I dag</button></div>
   <div className="gg-cal-modes" role="group" aria-label="Kalendervisning">{[['week','Veke'],['day','Dag'],['month','Månad'],['agenda','Liste']].map(([key,label])=><button key={key} type="button" className={view===key?'selected':''} aria-pressed={view===key} onClick={()=>setView(key)}>{label}</button>)}</div>
  </div>
  <div className="gg-cal-legend"><span><i className="gg-cal-dot daily"/>Dagens WOD</span><span><i className="gg-cal-dot class"/>Gruppetime</span><span><i className="gg-cal-dot pt"/>PT</span><span><i className="gg-cal-dot assigned"/>Planlagt</span><span><i className="gg-cal-dot completed"/>Utført</span></div>
  {loading?<div className="training-state"><LoaderCircle className="spin"/> Hentar timeplan …</div>:view==='week'?<CalendarCompactWeek days={weekDays} selected={selectedDay} today={today} eventsFor={date=>grouped[localCalendarDay(date)]||[]} onSelect={chooseDay} onLongPress={dayLongPress}/>:view==='month'&&<div className={'gg-cal-board gg-cal-board--'+view}>
   {view!=='day'&&<div className="gg-cal-weekdays">{['Mån','Tys','Ons','Tor','Fre','Lau','Søn'].map(day=><span key={day}>{day}</span>)}</div>}
   <div className="gg-cal-days">{visibleDays.map((date,index)=>{
    if(!date)return <div className="gg-cal-blank" key={'blank-'+index}/>
    const key=localCalendarDay(date),dayEvents=grouped[key]||[]
    return <button type="button" key={key} className={'gg-cal-date'+(key===today?' is-today':'')+(key===selectedDay?' is-selected':'')} aria-current={key===today?'date':undefined} aria-pressed={key===selectedDay} aria-label={`${date.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}, ${dayEvents.length} aktivitetar`} onPointerDown={e=>beginPress(e,date)} onPointerMove={movePress} onPointerUp={cancelPress} onPointerCancel={cancelPress} onPointerLeave={cancelPress} onContextMenu={e=>{e.preventDefault();cancelPress();if(!pressConsumed.current){pressConsumed.current=true;dayLongPress(date)}}} onClick={e=>{if(pressConsumed.current&&e.detail!==0){pressConsumed.current=false;return}pressConsumed.current=false;chooseDay(date)}}><strong>{date.getDate()}</strong><span className="gg-cal-markers">{dayEvents.slice(0,4).map(event=><i key={event.id} className={'gg-cal-dot '+event.type}/>)}{dayEvents.length>4&&<small>+{dayEvents.length-4}</small>}</span><span className="gg-cal-day-preview">{dayEvents.slice(0,2).map(event=><span className={'gg-cal-preview '+event.type} key={event.id}>{event.time&&event.time+' '}{event.title}</span>)}</span></button>
   })}</div>
  </div>}
  {error&&<div className="gg-cal-error auth-error" role="alert"><span>{error}</span><button type="button" className="secondary-button" onClick={()=>setReload(value=>value+1)}>Prøv igjen</button></div>}
  {inTimeview?<div className="gg-timeview" aria-label="Timeplan for veka">
   {!loading&&timeviewDays.map(date=>{const day=localCalendarDay(date),dayEvents=grouped[day]||[];return <section className="gg-timeview-day" key={day} aria-label={displayDay(date)}>
    <header><h4>{displayDay(date)}</h4>{canPlan&&<button type="button" className="secondary-button" aria-label={'Legg til '+displayDay(date)} onClick={()=>setQuickDay(day)}>+ Legg til</button>}</header>
    {dayEvents.length?<ol>{dayEvents.map(event=><li key={event.id}>{agendaRow(event)}</li>)}</ol>:<p className="gg-timeview-empty">{eventsInWeek?'Ingen aktivitetar denne dagen.':'Ingen aktivitetar denne veka.'}</p>}
   </section>})}
  </div>:<div className="gg-cal-agenda"><h4>{currentDate.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}<span>{selectedEvents.length} aktivitetar</span></h4>{canPlan&&<div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:8}}><button type="button" className="primary-button" onClick={()=>setQuickDay(selectedDay)}>+ Legg til</button></div>}{selectedEvents.length?selectedEvents.map(event=>agendaRow(event)):!loading&&<p className="gg-cal-agenda-empty">Ingen aktivitetar denne dagen.</p>}</div>}
  {quickDay&&canPlan&&<CalendarDayActions date={quickDay} onClose={()=>setQuickDay(null)} onChoose={action=>{const date=quickDay;setQuickDay(null);onPlanDay(date,action)}}/>}
 </section>
}
