import {battleHistory} from '../lib/battleHistory.js'
import {DnaChoice,DnaDateTimeInput} from './DesignDNA.jsx'
import { useEffect, useRef, useState } from 'react'
import { CalendarDays, CheckCircle2, Clock3, LoaderCircle, Plus, Users, UserRound, Radio, Play, Pause, Square } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { isStaff } from '../lib/auth.js'
import Notifications from './Notifications.jsx'
import {useFlowConfirm,FlowConfirmDialog} from './FlowEntry.jsx'
import PlatformStudio from './PlatformStudio.jsx'
import WodPicker from './WodPicker.jsx'
import { getGroupClassLiveTimer, groupClassElapsed, getComposedAmrapClock, nextComposedAmrapPatch } from '../lib/groupClassLiveTimer.js'
import { validateClassCapacity,openGymDraft } from '../lib/classCapacity.js'
import './builder-form-contrast.css'
import GroupClassDetails from './GroupClassDetails.jsx'

const LIVE_SESSION_FIELDS = 'id,class_id,status,started_at,session_title,wod_id,wod_ids,active_wod_index,timer_format,timer_duration_seconds,timer_settings,timer_started_at,timer_elapsed_seconds,timer_status,results_published_at'
const LIVE_SESSION_BASE_FIELDS = 'id,class_id,status,started_at,session_title,wod_id,wod_ids,active_wod_index'

const getLiveWodIds = session => Array.isArray(session?.wod_ids) && session.wod_ids.length ? session.wod_ids : (session?.wod_id ? [session.wod_id] : [])

const toLocalDateTimeInput = value => {
  const date = new Date(value)
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0,16)
}

const resultSetSummary = result => (result?.result_data?.exercise_results||[]).map(exercise=>{
  const sets=(exercise.sets||[]).map(set=>[set.reps!=null?set.reps+' reps':'',set.height_cm!=null?set.height_cm+' cm':'',set.load_kg!=null?set.load_kg+' kg':'',set.time_text||''].filter(Boolean).join(' · ')).filter(Boolean)
  return sets.length?`${exercise.exercise_name}: ${sets.join(' / ')}`:''
}).filter(Boolean).join(' · ')

function GroupClassAmrapClock({part,paused,canStart,busy,onStart}){
  const remaining=String(Math.floor(part.remaining/60)).padStart(2,'0')+':'+String(part.remaining%60).padStart(2,'0')
  return <div className="live-amrap-part">
    <b>{part.name} · AMRAP · {part.index+1}/{part.count}</b><br/>
    <strong role="timer" aria-label="Tid att i delen">{remaining}</strong>
    {part.isComplete?<span> · {part.isFinal?'Siste del ferdig':'Del ferdig'}</span>:paused?<span> · Pause</span>:null}
    {canStart&&<div><button type="button" className="secondary-button" disabled={busy} onClick={event=>{event.stopPropagation();onStart()}}>Start neste del</button></div>}
  </div>
}

async function fetchLiveSessions() {
  let result = await supabase.from('class_live_sessions')
    .select(LIVE_SESSION_FIELDS)
    .in('status', ['active', 'paused', 'finished'])
    .order('started_at', { ascending: false })

  // Migration 005 creates live sessions; migration 007 adds the shared timer columns.
  // Keep the live session visible during the short interval between those migrations.
  if (result.error && /timer_settings|timer_started_at|timer_elapsed_seconds|timer_status|timer_format|timer_duration_seconds|column .* does not exist/i.test(result.error.message || '')) {
    result = await supabase.from('class_live_sessions')
      .select(LIVE_SESSION_BASE_FIELDS)
      .in('status', ['active', 'paused'])
      .order('started_at', { ascending: false })
  }
  if (result.error && /could not find the table|relation .* does not exist|PGRST205/i.test(result.error.message || '')) {
    return { data: [], error: null }
  }
  return result
}

// Store only anonymous attendance in the existing class notes. Capacity in the DB is bookable seats.
const guestLine=/(?:^|\n)GG gjesteplassar: ([x?–]{1,99})$/
function guestState(notes=''){
  const raw=notes||''
  return {notes:raw.replace(guestLine,''),marks:raw.match(guestLine)?.[1]||''}
}
function packGuests(notes,marks){
  if(guestLine.test(notes||''))throw Error('Den siste linja er reservert for gjesteplassar.')
  return [notes,marks?'GG gjesteplassar: '+marks:''].filter(Boolean).join('\n')
}
function seats(total,count,previous=''){
  const n=Number(count)
  if(!Number.isInteger(n)||n<0||n>=Number(total)||Number(total)>100)throw Error('Vel 0–99 gjester og minst éin medlemsplass. Maks 100 totalt.')
  if(/[x–]/.test(previous.slice(n)))throw Error('Nullstill oppmøtet for gjesteplassane du vil fjerna først.')
  return {capacity:Number(total)-n,marks:previous.slice(0,n).padEnd(n,'?')}
}
function GuestSeats({total,count,change}){
  return <label>Reserverte gjesteplassar<input type="number" min="0" max={Math.max(0,Number(total)-1)} value={count} onChange={e=>change(e.target.value)}/>
    <small>{Number(total)>Number(count)?(Number(total)-Number(count))+' medlemsplassar + '+Number(count)+' gjester':'Set av minst éin medlemsplass'}</small></label>
}
export default function Booking({ profile, onLogResult, onOpenWod, initialClassId=null, onInitialClassConsumed=()=>{} }) {
  const [classes,setClasses]=useState([]),[attendance,setAttendance]=useState([])
  const [mineOnly,setMineOnly]=useState(false)
  const [ownScores,setOwnScores]=useState(null)
  const [checkScores,setCheckScores]=useState(0)
  const [mine,setMine]=useState([])
  const [bookingAvailability,setBookingAvailability]=useState({mine:false,attendance:false})
  const [loading,setLoading]=useState(true)
  const [busy,setBusy]=useState('')
  const [error,setError]=useState('')
  const [bookingFeedback,setBookingFeedback]=useState(null)
  const [notice,setNotice]=useState('')
  const [showCreate,setShowCreate]=useState(false),[selectedClass,setSelectedClass]=useState(null),[editClass,setEditClass]=useState(null)
  const [title,setTitle]=useState('')
  const [type,setType]=useState('Gruppetime')
  const [startsAt,setStartsAt]=useState('')
  const [duration,setDuration]=useState('60')
  const [guestNames,setGuestNames]=useState({})
  const guestKey=(id,i)=>profile.id+':'+id+':'+i
  const [guestCount,setGuestCount]=useState('0')
  const [studio,setStudio]=useState(null)
  const [capacity,setCapacity]=useState('8')
  const [description,setDescription]=useState('')
  const [instructorId,setInstructorId]=useState('')
  const [publishOnCreate,setPublishOnCreate]=useState(true)
  const [createStep,setCreateStep]=useState(1)
  const [quickOpenGym,setQuickOpenGym]=useState(false)
  const createLock=useRef(false),actionLock=useRef(false)
  const confirmation=useFlowConfirm()
  const classTypes=['Gruppetime','CrossFit','Styrke','Kondisjon','Open Gym','Infotime']
  function beginAction(key){if(actionLock.current||createLock.current)return false;actionLock.current=true;setBusy(key);setError('');setNotice('');return true}
  function endAction(){actionLock.current=false;setBusy('')}
  const [prepText,setPrepText]=useState('')
  const [mainText,setMainText]=useState('')
  const [finishText,setFinishText]=useState('')
  const [coachNotes,setCoachNotes]=useState('')
  const [liveSessions,setLiveSessions]=useState([])
  const [sessionResults,setSessionResults]=useState({}),[sessionCompletions,setSessionCompletions]=useState({})
  const [memberNames,setMemberNames]=useState({})
  const [instructors,setInstructors]=useState([])
  const [wods,setWods]=useState([])
  const [selectedWod,setSelectedWod]=useState({}),[createWodIds,setCreateWodIds]=useState([])
  const [clockNow,setClockNow]=useState(Date.now())
  const loadSequence=useRef(0)
  const staff=isStaff(profile)
  const attendeeCountFor=classId=>!bookingAvailability.attendance?null:staff?attendance.filter(row=>row.class_id===classId&&['confirmed','pending'].includes(row.status)).length:Number(attendance.find(row=>row.class_id===classId)?.confirmed_count||0)
  const instructorNameFor=id=>instructors.find(person=>person.id===id)?.display_name||'Ikkje tildelt'
  useEffect(()=>{if(initialClassId&&classes.length){const target=classes.find(c=>c.id===initialClassId);if(target){setSelectedClass(target);onInitialClassConsumed()}}},[initialClassId,classes,onInitialClassConsumed])

  async function load(silent=false){
    const requestId=++loadSequence.current
    if(!silent)setLoading(true)
    setError('')
    try{
    const [{data:userData,error:userError}]=await Promise.all([supabase.auth.getUser()])
    if(requestId!==loadSequence.current)return
    if(userError||!userData.user){setBookingAvailability({mine:false,attendance:false});setError('Logg inn på nytt.');return}
    let classQuery=supabase.from('classes')
      .select('id,title,type,capacity,starts_at,duration_minutes,description,workout_text,wod_ids,instructor_id,published,cancelled_at,cancellation_note,prep_text,main_text,finish_text,coach_notes')
      .gte('starts_at',new Date(Date.now()-86400000).toISOString()).order('starts_at').limit(50)
    if(!staff)classQuery=classQuery.eq('published',true).is('cancelled_at',null)
    const {data:classRows,error:classError}=await classQuery
    if(requestId!==loadSequence.current)return
    // Include dated WOD plans only for classes this member is allowed to see (schedule RLS handles this).
    const focusedClassMissing=initialClassId&&!(classRows||[]).some(row=>row.id===initialClassId)
    let focusedClass=null
    if(focusedClassMissing){
      const {data,error:focusedError}=await supabase.from('classes').select('id,title,type,capacity,starts_at,duration_minutes,description,workout_text,wod_ids,instructor_id,published,cancelled_at,cancellation_note,prep_text,main_text,finish_text,coach_notes').eq('id',initialClassId).maybeSingle()
      if(!focusedError)focusedClass=data
    }
    const rawClassRows=focusedClass?[...(classRows||[]),focusedClass]:(classRows||[])
    const classIds=rawClassRows.map(row=>row.id)
    let visibleClassRows=rawClassRows
    if(!classError&&classIds.length){
      const {data:scheduled,error:scheduleError}=await supabase.from('wod_daily_schedules')
        .select('target_class_id,wod_id').in('target_class_id',classIds).eq('is_published',true)
      if(requestId!==loadSequence.current)return
      if(scheduleError)setError(scheduleError.message)
      else if(scheduled?.length){
        const byClass=scheduled.reduce((acc,row)=>{(acc[row.target_class_id] ||= []).push(row.wod_id);return acc},{})
        visibleClassRows=rawClassRows.map(row=>({...row,wod_ids:[...new Set([...(Array.isArray(row.wod_ids)?row.wod_ids:[]),...(byClass[row.id]||[])])]}))
      }
    }
    if(classError)setError(classError.message);else setClasses(visibleClassRows)
    const [b,a,live,instructorRows]=await Promise.all([
      supabase.from('class_bookings').select('id,class_id,status,created_at').eq('member_id',userData.user.id),
      staff
        ? supabase.from('class_bookings').select('id,class_id,member_id,status,attendance_status,attendance_marked_at').in('status',['confirmed','pending','waitlist'])
        : supabase.rpc('get_class_attendance_counts',{p_class_ids:classIds}),
      fetchLiveSessions(),
      staff
        ? supabase.from('profiles').select('id,display_name').in('role',['admin','manager']).eq('active',true).eq('membership_status','approved').order('display_name')
        : Promise.resolve({data:[],error:null})
    ])
    if(requestId!==loadSequence.current)return
    setBookingAvailability({mine:!b.error,attendance:!a.error})
    if(!b.error)setMine(b.data||[])
    if(staff&&!instructorRows.error)setInstructors(instructorRows.data||[])
    if(a.error)setAttendance([])
    else if(staff){
      setAttendance(a.data||[])
      const ids=[...new Set((a.data||[]).map(row=>row.member_id).filter(Boolean))]
      if(ids.length){const {data:people}=await supabase.from('profiles').select('id,display_name').in('id',ids);if(requestId!==loadSequence.current)return;setMemberNames(v=>({...v,...Object.fromEntries((people||[]).map(p=>[p.id,p.display_name||'Medlem']))}))}
    }else{
      setAttendance((a.data||[]).map(row=>({class_id:row.class_id,confirmed_count:Number(row.confirmed_count)||0})))
    }
    if(live.error)setError(live.error.message);else setLiveSessions(live.data||[])
    let w=supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,timer_settings,category,is_published,is_archived').eq('is_archived',false).order('name')
    let wResult=await w
    if(requestId!==loadSequence.current)return
    if(wResult.error && /timer_settings|column .* does not exist/i.test(wResult.error.message||'')){
      let fallback=supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,category,is_published,is_archived').eq('is_archived',false).order('name')
      wResult=await fallback
      if(requestId!==loadSequence.current)return
    }
    if(!wResult.error){
      let visibleWods=wResult.data||[]
      // Members can see private WODs explicitly assigned to their published group class, without exposing the rest of the PT library.
      if(!staff){
        const assignedIds=[...new Set(visibleClassRows.flatMap(row=>Array.isArray(row.wod_ids)?row.wod_ids:[]))]
        if(assignedIds.length){
          const {data:assigned,error:assignedError}=await supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,timer_settings,category,is_published,is_archived').in('id',assignedIds).eq('is_archived',false)
          if(requestId!==loadSequence.current)return
          if(!assignedError)visibleWods=[...new Map([...visibleWods,...(assigned||[])].map(row=>[row.id,row])).values()]
        }
      }
      setWods(visibleWods)
    }

    }catch(loadError){
      if(requestId===loadSequence.current){setBookingAvailability({mine:false,attendance:false});setError(loadError?.message||'Timeplanen kunne ikkje hentast.')}
    }finally{
      if(requestId===loadSequence.current)setLoading(false)
    }
  }
  useEffect(()=>{
    load()
    const refresh=setInterval(()=>load(true),30000)
    return()=>{loadSequence.current+=1;clearInterval(refresh)}
  },[])
  useEffect(()=>{if(initialClassId)load(true)},[initialClassId])
  const liveSessionIds=liveSessions.map(s=>s.id).sort().join(',')
  useEffect(()=>{
    if(!staff||!liveSessionIds){setSessionResults({});return}
    let cancelled=false
    async function loadResults(){
      const ids=liveSessionIds.split(',')
      const [{data,error:e},{data:completionRows,error:completionError}]=await Promise.all([supabase.from('workout_logs').select('id,member_id,title,source_wod_id,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,result_data,note,class_live_session_id').in('class_live_session_id',ids),supabase.from('class_session_wod_completions').select('session_id,member_id,wod_id').in('session_id',ids)])
      if(e||completionError||cancelled)return
      const rows=data||[]
      setSessionCompletions((completionRows||[]).reduce((acc,row)=>{(acc[row.session_id] ||= []).push(row);return acc},{}))
      setSessionResults(rows.reduce((acc,row)=>{(acc[row.class_live_session_id] ||= []).push(row);return acc},{}))
      const memberIds=[...new Set(rows.map(row=>row.member_id))]
      if(memberIds.length){const {data:profiles}=await supabase.from('profiles').select('id,display_name').in('id',memberIds);if(!cancelled)setMemberNames(current=>({...current,...Object.fromEntries((profiles||[]).map(p=>[p.id,p.display_name||'Medlem']))}))}
    }
    loadResults()
    const refresh=setInterval(loadResults,5000)
    return()=>{cancelled=true;clearInterval(refresh)}
  },[staff,liveSessionIds])
  useEffect(()=>{const clock=setInterval(()=>setClockNow(Date.now()),1000);const refresh=setInterval(async()=>{const {data,error:e}=await fetchLiveSessions();if(!e)setLiveSessions(data||[])},5000);return()=>{clearInterval(clock);clearInterval(refresh)}},[])

  const mySessions=liveSessions.filter(s=>classes.some(c=>c.id===s.class_id)&&mine.some(b=>b.class_id===s.class_id&&b.status==='confirmed')).map(s=>s.id).sort().join(',')
  useEffect(()=>{
    if(staff||!profile?.id||!mySessions)return
    let stale=false
    const ids=mySessions.split(',')
    const key=profile.id+':'+mySessions
    setOwnScores(null)
    Promise.all([
      supabase.from('workout_logs').select('class_live_session_id,source_wod_id').eq('member_id',profile.id).in('class_live_session_id',ids),
      supabase.from('class_session_wod_completions').select('session_id,wod_id').eq('member_id',profile.id).in('session_id',ids)
    ]).then(([logs,done])=>{
      if(stale)return
      const saved=new Set([...(logs.data||[]).map(r=>r.class_live_session_id+':'+r.source_wod_id),...(done.data||[]).map(r=>r.session_id+':'+r.wod_id)])
      setOwnScores({key,saved,failed:!!(logs.error||done.error)})
    }).catch(()=>{if(!stale)setOwnScores({key,saved:new Set(),failed:true})})
    return()=>{stale=true}
  },[staff,profile?.id,mySessions,checkScores])
  function resultButtons(item,session,booking){
    if(staff||!session||item.cancelled_at||!bookingAvailability.mine||booking?.status!=='confirmed'||!getLiveWodIds(session).length)return null
    const scores=ownScores?.key===profile.id+':'+mySessions?ownScores:null
    if(!scores)return <small role="status">Sjekkar eigne resultat …</small>
    return <div className="live-wod-result-actions" onClick={e=>e.stopPropagation()}>
      <b>Mine resultat</b>
      {scores.failed&&<button type="button" className="secondary-button" onClick={()=>setCheckScores(n=>n+1)}>Ufullstendig historikk · prøv igjen</button>}
      {getLiveWodIds(session).map((id,index)=>{
        const wod=wods.find(w=>w.id===id),saved=scores.saved.has(session.id+':'+id)
        const label=saved?'✓ Registrert':wod?.category==='warmup'?'Opne oppvarming':'Registrer resultat'
        return <button type="button" className="secondary-button" key={id} disabled={saved||!wod||!onLogResult} onClick={()=>onLogResult(id,session.id,session.started_at||item.starts_at)}>{index+1}. {wod?.name||'WOD ikkje tilgjengeleg'} · {label}</button>
      })}
    </div>
  }
  async function book(item){
    if(!bookingAvailability.mine||item.cancelled_at||!item.published||Date.parse(item.starts_at)<=Date.now()||!beginAction(item.id))return
    setBookingFeedback(null)
    try{
      const {data,error:e}=await supabase.rpc('book_class',{p_class_id:item.id})
      if(e)throw e
      const booking=Array.isArray(data)?(data.length===1?data[0]:null):data
      await load(true)
      if(!booking?.booking_id||!['confirmed','pending','waitlist'].includes(booking.booking_status))throw Error('Uklart svar. Sjekk påmeldinga på timekortet før du prøver igjen.')
      const status=booking?.booking_status||booking?.status
      const notice=status==='waitlist'?'Du står på venteliste. Du får plass automatisk om nokon melder seg av.':status==='pending'?'Påmeldinga ventar på stadfesting.':status==='confirmed'?'Du er påmeld.':'Sjekk påmeldingsstatus på timekortet.'
      setBookingFeedback({classId:item.id,notice:item.title+' · '+notice})
    }catch(e){setBookingFeedback({classId:item.id,error:e.message||'Kunne ikkje melda deg på.'})}
    finally{endAction()}
  }
  async function cancel(item){
    const booking=mine.find(b=>b.class_id===item.id&&['confirmed','pending','waitlist'].includes(b.status))
    if(!bookingAvailability.mine||!booking||!beginAction(item.id))return
    setBookingFeedback(null)
    try{
      if(Date.parse(item.starts_at)<=Date.now())throw Error('Timen har starta. Kontakt instruktøren.')
      const waiting=booking.status==='waitlist'
      if(!await confirmation.ask({title:waiting?'Forlata ventelista?':'Melda deg av?',message:item.title+' · '+new Date(item.starts_at).toLocaleString('nn-NO'),confirmLabel:waiting?'Forlat ventelista':'Meld meg av',danger:true}))return
      if(Date.parse(item.starts_at)<=Date.now())throw Error('Timen har starta. Kontakt instruktøren.')
      const {data:rows,error:e}=await supabase.from('class_bookings').update({status:'cancelled'})
        .eq('id',booking.id).eq('class_id',item.id).in('status',['confirmed','pending','waitlist'])
        .select('id,status')
      if(e)throw e
      const saved=rows?.length===1?rows[0]:null
      if(saved?.id!==booking.id||saved.status!=='cancelled')throw Error('Kunne ikkje stadfesta avmeldinga. Sjekk påmeldinga før du prøver igjen.')
      setMine(rows=>rows.map(row=>row.id===saved.id?{...row,status:'cancelled'}:row))
      setBookingFeedback({classId:item.id,notice:booking.status==='waitlist'?'Du er fjerna frå ventelista.':'Påmeldinga er avbestilt.'})
      await load(true)
    }catch(e){setBookingFeedback({classId:item.id,error:e.message||'Kunne ikkje avbestilla.'})}
    finally{endAction()}
  }
  function copyClass(item){
    if(!staff||showCreate||editClass||busy)return
    const guest=guestState(item.coach_notes)
    resetCreateDraft()
    setTitle(item.title);setType(item.type||'Gruppetime');setDuration(String(item.duration_minutes))
    setCapacity(String(Number(item.capacity)+guest.marks.length));setGuestCount(String(guest.marks.length))
    setDescription(item.description||'');setInstructorId(item.instructor_id||'')
    setPrepText(item.prep_text||'');setMainText(item.main_text||'');setFinishText(item.finish_text||'')
    setCreateWodIds([...(item.wod_ids||[])])
    setPublishOnCreate(false);setSelectedClass(null);setShowCreate(true)
    setNotice('Kopi klar. Vel ny dato. Gjesteplassar og program er med. Medlemmene melder seg på på nytt.')
    requestAnimationFrame(()=>document.querySelector('.class-wizard')?.scrollIntoView({block:'start'}))
  }
  function resetCreateDraft(){
    setTitle('');setType('Gruppetime');setStartsAt('');setDuration('60');setCapacity('8')
    setDescription('');setInstructorId('');setPublishOnCreate(true)
    setGuestCount("0");setPrepText('');setMainText('');setFinishText('');setCoachNotes('')
    setCreateWodIds([]);setCreateStep(1);setShowCreate(false);setQuickOpenGym(false)
  }
  async function cancelCreate(){
    if(createLock.current||actionLock.current)return
    const hasDraft=Boolean(Number(guestCount)||title.trim()||startsAt||type!=='Gruppetime'||duration!=='60'||capacity!=='8'||description.trim()||instructorId||!publishOnCreate||prepText.trim()||mainText.trim()||finishText.trim()||coachNotes.trim()||createWodIds.length)
    if(!hasDraft){resetCreateDraft();return}
    if(!beginAction('discard-draft'))return
    try{if(await confirmation.ask({title:'Forkasta utkastet?',message:'Ulagra val til gruppetimen blir fjerna.',confirmLabel:'Forkast utkast',danger:true}))resetCreateDraft()}finally{endAction()}
  }
  function startOpenGym(){
    if(!staff||showCreate||createLock.current||actionLock.current)return
    const draft=openGymDraft()
    setTitle(draft.title);setType(draft.type);setStartsAt(draft.startsAt);setDuration(draft.duration);setCapacity(draft.capacity)
    setPublishOnCreate(false);setQuickOpenGym(true);setShowCreate(true)
  }
  async function create(event){
    event.preventDefault();if(!staff||createLock.current||actionLock.current)return
    createLock.current=true;setBusy('create');setError('');setNotice('')
    try{
      if(!title.trim()||!startsAt)throw new Error('Fyll ut namn, dato og klokkeslett før du opprettar timen.')
      if(!Number.isInteger(Number(duration))||Number(duration)<5||Number(duration)>300)throw new Error('Varigheit må vere eit heilt tal mellom 5 og 300 minutt.')
      const reserved=seats(capacity,quickOpenGym?0:guestCount)
      const capacityCheck=validateClassCapacity(reserved.capacity,0)
      if(!capacityCheck.ok)throw new Error(capacityCheck.error)
      if(new Date(startsAt)<=new Date())throw new Error('Gruppetimen må leggjast fram i tid.')
      const {data:{user},error:userError}=await supabase.auth.getUser()
      if(userError||!user||user.id!==profile.id)throw Error('Logg inn på nytt før du opprettar timen.')
      const {error:e}=await supabase.from('classes').insert({
        title:title.trim(),type,starts_at:new Date(startsAt).toISOString(),
        duration_minutes:Number(duration),capacity:capacityCheck.value,
        description:description.trim()||null,prep_text:prepText.trim(),main_text:mainText.trim(),finish_text:finishText.trim(),coach_notes:packGuests(coachNotes.trim(),reserved.marks),created_by:user.id,instructor_id:instructorId||null,published:publishOnCreate,wod_ids:createWodIds
      })
      if(e)throw e
      setNotice(publishOnCreate?'Timen er oppretta og publisert.':'Timen er lagra som utkast.');resetCreateDraft()
      await load()
    }catch(e){setError(e.message||'Kunne ikkje oppretta timen.')}
    finally{createLock.current=false;setBusy('')}
  }
  async function markAttendance(row,status){
    if(!staff||!beginAction('attendance-'+row.id))return
    try{
      const {data:{user},error:userError}=await supabase.auth.getUser()
      if(userError||!user)throw new Error('Logg inn på nytt.')
      const {error:e}=await supabase.from('class_bookings').update({attendance_status:status,attendance_marked_at:status?new Date().toISOString():null,attendance_marked_by:status?user.id:null}).eq('id',row.id)
      if(e)throw e
      setNotice(status==='present'?'Oppmøte registrert.':status==='absent'?'Fråvær registrert.':'Oppmøteregistreringa er nullstilt.')
      await load(true)
    }catch(e){setError(e.message||'Kunne ikkje registrera oppmøte.')}
    finally{endAction()}
  }
  async function saveClassEdits(event){
    event.preventDefault()
    if(!staff||!editClass?.id||!beginAction('edit-'+editClass.id))return
    try{
      if(!editClass.title.trim())throw Error('Skriv inn eit namn på timen.')
      const durationValue=Number(editClass.duration_minutes)
      if(!Number.isInteger(durationValue)||durationValue<5||durationValue>300)throw new Error('Varigheit må vere eit heilt tal mellom 5 og 300 minutt.')
      const {count:activeCount,error:countError}=await supabase.from('class_bookings')
        .select('id',{count:'exact',head:true})
        .eq('class_id',editClass.id)
        .in('status',['confirmed','pending'])
      if(countError)throw countError
      const reserved=seats(editClass.capacity,editClass.guestCount,editClass.marks)
      const capacityCheck=validateClassCapacity(reserved.capacity,activeCount||0)
      if(!capacityCheck.ok)throw new Error(capacityCheck.error)
      const startsAt=new Date(editClass.starts_at)
      if(!Number.isFinite(startsAt.getTime()))throw new Error('Dato og klokkeslett er ugyldig.')
      const patch={title:editClass.title.trim(),type:editClass.type,starts_at:startsAt.toISOString(),duration_minutes:durationValue,capacity:capacityCheck.value,description:editClass.description||null,prep_text:editClass.prep_text||'',main_text:editClass.main_text||'',finish_text:editClass.finish_text||'',coach_notes:packGuests(editClass.coach_notes||'',reserved.marks),instructor_id:editClass.instructor_id||null,published:editClass.published!==false,wod_ids:editClass.wod_ids||[]}
      let update=supabase.from('classes').update(patch).eq('id',editClass.id)
      update=editClass.originalNotes==null?update.is('coach_notes',null):update.eq('coach_notes',editClass.originalNotes)
      const {error:e}=await update.select('id').single()
      if(e)throw e
      setNotice('Gruppetimen er oppdatert.');setEditClass(null);setSelectedClass(null);await load()
    }catch(e){setError(e.message||'Kunne ikkje oppdatera gruppetimen.')}
    finally{endAction()}
  }
  async function cancelClass(item){
    if(!staff||!beginAction('cancel-'+item.id))return
    setBookingFeedback(null)
    try{
      if(!await confirmation.ask({title:'Avlysa gruppetimen?',message:item.title+' · Påmelde og venteliste får varsel. Påmeldingane blir avslutta.',confirmLabel:'Avlys time',danger:true}))return
      const {data,error:e}=await supabase.rpc('cancel_class',{p_class_id:item.id,p_note:'Avlyst av instruktør/admin'})
      if(e)throw e
      setNotice('Gruppetimen er avlyst. '+(Number(data)||0)+' deltakarar er varsla.')
      setEditClass(null);setSelectedClass(null);await load()
    }catch(e){setBookingFeedback({classId:item.id,error:e.message||'Kunne ikkje avlysa gruppetimen.'})}
    finally{endAction()}
  }
  async function deleteClass(item){
    if(!staff||!beginAction('delete-'+item.id))return
    try{
      if(!await confirmation.ask({title:'Sletta gruppetimen permanent?',message:item.title+' · Berre mogleg utan påmeldingar, kalenderkoplingar eller treningshistorikk.',confirmLabel:'Slett time',danger:true}))return
      const [bookings,sessions,calendarLinks]=await Promise.all([
        supabase.from('class_bookings').select('id',{count:'exact',head:true}).eq('class_id',item.id),
        supabase.from('class_live_sessions').select('id',{count:'exact',head:true}).eq('class_id',item.id),
        supabase.from('calendar_events').select('id',{count:'exact',head:true}).eq('class_id',item.id)
      ])
      if(bookings.error)throw bookings.error
      if(sessions.error&&!/could not find the table|relation .* does not exist|PGRST205/i.test(sessions.error.message||''))throw sessions.error
      if(calendarLinks.error)throw calendarLinks.error
      if((bookings.count||0)>0||(sessions.count||0)>0||(calendarLinks.count||0)>0)throw new Error('Timen har påmeldingar, kalenderkoplingar eller treningshistorikk. Avlys han i staden, så blir historikken bevart.')
      const {error:e}=await supabase.from('classes').delete().eq('id',item.id)
      if(e)throw e
      setNotice('Gruppetimen er sletta.');setEditClass(null);setSelectedClass(null);await load()
    }catch(e){setError(e.message||'Kunne ikkje sletta gruppetimen.')}
    finally{endAction()}
  }
  async function startLive(item){
    if(!staff||!item.published||item.cancelled_at||!Number.isFinite(Date.parse(item.starts_at))||liveSessions.some(s=>s.class_id===item.id&&s.status!=='finished')||!beginAction('live-'+item.id))return
    try{
      const {data:{user}}=await supabase.auth.getUser()
      const selectedIds=(item.wod_ids||[]).length?item.wod_ids:(selectedWod[item.id]?[selectedWod[item.id]]:[])
      const orderedIds=selectedIds.filter((id,index)=>selectedIds.indexOf(id)===index)
      if(orderedIds.some(id=>!wods.some(w=>w.id===id&&!w.is_archived)))throw Error('Programmet inneheld ein utilgjengeleg WOD. Rett programmet før start.')
      const wod=wods.find(x=>x.id===orderedIds[0])||null
      const startedAt=new Date().toISOString()
      const result=await supabase.from('class_live_sessions').insert({
        class_id:item.id,started_by:user.id,status:'active',started_at:startedAt,session_title:item.title,
        wod_id:wod?.id||null,wod_ids:orderedIds,active_wod_index:0,
        timer_format:wod?.format||null,timer_duration_seconds:wod?.duration_minutes?Number(wod.duration_minutes)*60:null,
        timer_settings:wod?.timer_settings||null,timer_started_at:wod?startedAt:null,timer_elapsed_seconds:0,timer_status:wod?'running':'idle'
      }).select(LIVE_SESSION_FIELDS).single()
      if(result.error)throw result.error
      setLiveSessions(v=>[result.data,...v.filter(x=>x.class_id!==item.id)])
      setNotice(orderedIds.length>1?'Gruppetreninga er starta med '+orderedIds.length+' WOD-ar. Instruktøren kan byta aktiv WOD når gruppa er klar.':'Gruppetreninga er starta og synleg for påmelde deltakarar.')
    }catch(e){setError(e.message||'Kunne ikkje starta gruppetreninga.')}
    finally{endAction()}
  }
  async function setActiveWod(session,index){
    const ids=Array.isArray(session.wod_ids)&&session.wod_ids.length?session.wod_ids:(session.wod_id?[session.wod_id]:[])
    const wodId=ids[index],wod=wods.find(x=>x.id===wodId)
    if(!wod){setError('WOD-en finst ikkje lenger i biblioteket.');return}
    if(!staff||!beginAction('wod-'+session.id))return
    try{
      const now=new Date().toISOString()
      const patch={wod_id:wod.id,active_wod_index:index,timer_format:wod.format||null,timer_duration_seconds:wod.duration_minutes?Number(wod.duration_minutes)*60:null,timer_settings:wod.timer_settings||null,timer_elapsed_seconds:0,timer_started_at:session.status==='paused'?null:now,timer_status:session.status==='paused'?'paused':'running'}
      const {error:e}=await supabase.from('class_live_sessions').update(patch).eq('id',session.id)
      if(e)throw e
      setLiveSessions(rows=>rows.map(row=>row.id===session.id?{...row,...patch}:row))
      setNotice('Felles WOD er no '+wod.name+'. Timeren er starta på nytt for denne WOD-en.')
    }catch(e){setError(e.message||'Kunne ikkje byta aktiv WOD.')}
    finally{endAction()}
  }
  async function startNextAmrapPart(session){
    const patch=nextComposedAmrapPatch(session)
    if(!patch||!staff||!beginAction('part-'+session.id))return
    try{
      // A second instructor cannot restart or skip a part after the first has changed the start timestamp.
      const {data:updated,error:e}=await supabase.from('class_live_sessions').update(patch)
        .eq('id',session.id).eq('status','active').eq('timer_status','running')
        .eq('timer_started_at',session.timer_started_at).select(LIVE_SESSION_FIELDS).maybeSingle()
      if(e)throw e
      if(!updated){const current=await fetchLiveSessions();if(!current.error)setLiveSessions(current.data||[]);throw Error('Fellesklokka er endra. Sjå aktiv del før du prøver igjen.')}
      setLiveSessions(rows=>rows.map(row=>row.id===session.id?updated:row))
    }catch(e){setError(e.message||'Kunne ikkje starta neste del.')}
    finally{endAction()}
  }
  async function setLiveStatus(session,status){
    if(!staff||!beginAction('live-'+session.id))return
    try{
      const now=new Date().toISOString()
      const elapsedNow=getComposedAmrapClock(session)?.elapsed??groupClassElapsed(session)
      const patch=status==='finished'?{status,ended_at:now,timer_status:'finished',timer_elapsed_seconds:elapsedNow,timer_started_at:null}:status==='paused'?{status,timer_status:session.timer_status==='running'?'paused':session.timer_status,timer_elapsed_seconds:elapsedNow,timer_started_at:null}:{status,timer_status:session.timer_format?'running':'idle',timer_started_at:session.timer_format?now:null}
      let result=await supabase.from('class_live_sessions').update(patch).eq('id',session.id)
      if(result.error && /timer_settings|timer_started_at|timer_elapsed_seconds|timer_status|column .* does not exist/i.test(result.error.message||'')){
        const basePatch=status==='finished'?{status,ended_at:now}:{status}
        result=await supabase.from('class_live_sessions').update(basePatch).eq('id',session.id)
      }
      if(result.error)throw result.error
      let deliveryNotice=''
      if(status==='finished'){
        const {data:sentCount,error:deliveryError}=await supabase.rpc('publish_class_session_results',{p_session_id:session.id})
        if(deliveryError)deliveryNotice=' Resultatvarslinga feila: '+deliveryError.message
        else deliveryNotice=' WOD-ane er sende til '+(sentCount||0)+' påmelde deltakarar.'
      }
      setLiveSessions(v=>v.map(x=>x.id===session.id?{...x,...patch}:x))
      setNotice((status==='finished'?'Gruppetreninga er avslutta.':status==='paused'?'Gruppetreninga er sett på pause.':'Gruppetreninga er i gang igjen.')+deliveryNotice)
    }catch(e){setError(e.message||'Kunne ikkje oppdatera gruppetreninga.')}
    finally{endAction()}
  }
  async function markGuest(item,index,value){
    if(!staff||!beginAction('guests-'+item.id))return
    try{
      const {notes,marks}=guestState(item.coach_notes)
      if(!marks[index])throw Error('Gjesteplassen er endra.')
      const coach_notes=packGuests(notes,marks.slice(0,index)+value+marks.slice(index+1))
      const {error}=await supabase.from('classes').update({coach_notes}).eq('id',item.id).eq('coach_notes',item.coach_notes).select('id').single()
      if(error)throw error
      setClasses(list=>list.map(c=>c.id===item.id?{...c,coach_notes}:c))
      setBookingFeedback(null)
      await load(true)
    }catch{setBookingFeedback({classId:item.id,error:'Oppmøte vart ikkje stadfesta. Oppdater timen og prøv igjen.'});await load(true)}
    finally{endAction()}
  }
  async function openPlatform(editing){
    if(profile.role!=='admin'||!beginAction('platform'))return
    try{
      const {data,error}=await supabase.from('exercises').select('id,name,category,equipment,video_url,body_area,description,is_active,prescription_profiles').eq('is_active',true).order('name')
      if(error)throw error
      setStudio({exercises:data||[],editing})
    }catch{setError('Fekk ikkje henta øvingane til Plattformstudio.')}
    finally{endAction()}
  }
  function programme(ids,change,minutes,editing){
    const selected=ids.map(id=>wods.find(w=>w.id===id))
    const sum=selected.reduce((n,w)=>n+Number(w?.duration_minutes||0),0)
    function move(i,d){
      const next=[...ids]
      next.splice(i+d,0,...next.splice(i,1))
      change(next)
    }
    return <section className="gg-class-program" aria-label="Køyreplan">
      {profile.role==='admin'&&<button type="button" className="secondary-button" disabled={!!busy} onClick={()=>openPlatform(editing)}>Bygg stasjonar i Plattformstudio</button>}
      {!!ids.length&&<><p><b>Køyreplan · {sum} av {minutes} min</b>{selected.some(w=>!w?.duration_minutes)?' · manglar tid på delar':''}</p>
      {sum>Number(minutes)&&<small role="alert">Programmet går {sum-Number(minutes)} min over timetida.</small>}
      {selected.map((w,i)=><div key={ids[i]} style={{display:'flex',alignItems:'center',gap:5,marginBlock:5}}>
        <span style={{flex:1,minWidth:0,overflowWrap:'anywhere'}}>{i+1}. {w?.name||'Utilgjengeleg WOD'}<br/><small>{w?.timer_settings?.workout_schema?.platform_studio?'Stasjonar · '+w.timer_settings.workout_schema.platform_studio.people+' deltakarar':w?.format} · {w?.duration_minutes?w.duration_minutes+' min':'Ukjend tid'}</small></span>
        {[-1,1].map(d=><button type="button" key={d} className="secondary-button" style={{width:44,minHeight:44}} aria-label={'Flytt '+w?.name+(d<0?' opp':' ned')} disabled={i+d<0||i+d>=ids.length} onClick={()=>move(i,d)}>{d<0?'↑':'↓'}</button>)}
      </div>)}</>}
    </section>
  }
  if(studio&&staff)return <PlatformStudio forClass profile={profile} exercises={studio.exercises} wods={wods} onBack={()=>setStudio(null)} onSaved={w=>{
    setWods(list=>[w,...list.filter(x=>x.id!==w.id)])
    if(studio.editing)setEditClass(v=>v?{...v,wod_ids:[...(v.wod_ids||[]),w.id]}:v)
    else setCreateWodIds(ids=>[...ids,w.id])
    setStudio(null)
  }}/>
  if(loading)return <div className="training-state"><LoaderCircle className="spin" size={20}/> Hentar timeplan …</div>
  const myClasses=classes.filter(item=>mine.some(b=>b.class_id===item.id&&['confirmed','pending','waitlist'].includes(b.status)))
  const visibleClasses=mineOnly&&bookingAvailability.mine?myClasses:classes
  return <div className="booking-module">
    <Notifications compact hideWhenEmpty context="group"/>
    <div className="training-heading"><div><div className="section-kicker">GARASJEGYM · TIMEPLAN</div><h3>Gruppetimar</h3></div>{staff&&<div className="class-wizard-actions">{!showCreate&&<button type="button" className="primary-button" onClick={startOpenGym}>Opne garasjen</button>}<button type="button" className="secondary-button" disabled={Boolean(busy)} onClick={()=>showCreate?cancelCreate():setShowCreate(true)}><Plus size={15}/> {showCreate?'Avbryt oppretting':'Ny time'}</button></div>}</div>
    {error&&<div className="auth-error" role="alert">{error}</div>}
    {bookingFeedback&&bookingFeedback.classId!==selectedClass?.id&&<div className={bookingFeedback.error?'auth-error':'auth-message'} role={bookingFeedback.error?'alert':'status'}>{bookingFeedback.error||bookingFeedback.notice}</div>}
    {notice&&<div className="auth-message" role="status"><CheckCircle2 size={15}/> {notice}</div>}
    {showCreate&&staff&&quickOpenGym&&<form className="booking-create class-wizard" onSubmit={create}><h3>Spontan Open Gym</h3><small>Vanleg gruppetime med påmelding. Kontroller tid og kapasitet. Ingen blir automatisk påmelde.</small><label>Namn<input required value={title} onChange={e=>setTitle(e.target.value)}/></label><label>Start<DnaDateTimeInput type="datetime-local" required value={startsAt} onChange={e=>setStartsAt(e.target.value)}/></label><div className="engine-fields"><label>Minutt<input type="number" min="5" max="300" required value={duration} onChange={e=>setDuration(e.target.value)}/></label><label>Plassar<input type="number" min="1" max="100" required value={capacity} onChange={e=>setCapacity(e.target.value)}/></label></div><label>Info (valfritt)<textarea rows="2" value={description} onChange={e=>setDescription(e.target.value)}/></label><label><input type="checkbox" checked={publishOnCreate} onChange={e=>setPublishOnCreate(e.target.checked)}/> Publiser i timeplanen for medlemer</label><div className="class-wizard-actions"><button type="button" className="secondary-button" disabled={busy==='create'} onClick={cancelCreate}>Avbryt</button><button type="submit" className="primary-button" disabled={busy==='create'}>{busy==='create'?'Lagrar …':publishOnCreate?'Opprett og publiser':'Lagre utkast'}</button></div></form>}
    {showCreate&&staff&&!quickOpenGym&&<form className="booking-create class-wizard" onSubmit={create}>
      <div className="class-wizard-head"><div><span className="section-kicker">NY GRUPPETIME · STEG {createStep} AV 4</span><h4>{['','Tid og rammer','Program og WOD-ar','Oppbygging og instruksjonar','Kontroller og publiser'][createStep]}</h4><p>Du kan gå tilbake utan å mista vala dine. Lagre som kladd når du vil halda fram seinare.</p></div><button type="button" className="icon-button" aria-label="Avbryt oppretting" onClick={cancelCreate}>×</button></div>
      <div className="class-wizard-progress">{['Tid','WOD','Innhald','Publiser'].map((label,index)=><button type="button" key={label} className={createStep===index+1?'active':createStep>index+1?'done':''} aria-current={createStep===index+1?'step':undefined} disabled={Boolean(busy)} onClick={()=>setCreateStep(index+1)}><span>{createStep>index+1?'✓':index+1}</span>{label}</button>)}</div>
      {createStep===1&&<div className="class-wizard-panel"><label>Namn på timen<input value={title} onChange={e=>setTitle(e.target.value)} required placeholder="t.d. Styrke sirkel"/></label><div className="engine-fields"><div className="gg-class-type-choice"><strong>Type</strong><DnaChoice label="Gruppetime-type" value={type} disabled={Boolean(busy)} onChange={setType} options={classTypes.map(value=>({value,label:value}))}/></div><label>Dato og tid<DnaDateTimeInput type="datetime-local" value={startsAt} onChange={e=>setStartsAt(e.target.value)} required/></label></div><div className="engine-fields"><label>Varigheit (min)<input type="number" min="5" max="300" value={duration} onChange={e=>setDuration(e.target.value)}/></label><label>Plassar totalt<input type="number" min="1" max="100" value={capacity} onChange={e=>setCapacity(e.target.value)}/></label></div><GuestSeats total={capacity} count={guestCount} change={setGuestCount}/><label>Instruktør / ansvarleg<select value={instructorId} onChange={e=>setInstructorId(e.target.value)}><option value="">Ikkje tildelt</option>{instructors.map(person=><option key={person.id} value={person.id}>{person.display_name||'Instruktør'}</option>)}</select></label><small>Gruppetimeadministrasjon og start av fellesøkt er tilgjengeleg for administrator og manager.</small></div>}
      {createStep===2&&<div className="class-wizard-panel">{programme(createWodIds,setCreateWodIds,duration,false)}<WodPicker wods={wods} selectedIds={createWodIds} onChange={setCreateWodIds} title="Bygg programmet for timen" hint="Søk i heile PT-biblioteket. Vel fleire WOD-ar, også private PT-WOD-ar."/><p className="class-wizard-hint">Rekkjefølgja du vel her, blir rekkjefølgja WOD-ane startar i under fellesøkta.</p><p className="class-wizard-hint">Lagra timen som kladd om du vil byggja ein vanleg WOD i biblioteket først. Ei ny plattformøkt blir lagra i biblioteket og lagd direkte til i programmet.</p></div>}
      {createStep===3&&<div className="class-wizard-panel"><label>Oppvarming<textarea rows="3" value={prepText} onChange={e=>setPrepText(e.target.value)} placeholder="Oppvarming, mobilisering og førebuing …"/></label><label>Hovuddel / gjennomføring<textarea rows="4" value={mainText} onChange={e=>setMainText(e.target.value)} placeholder="Stasjonar, rundar, intervall, instruksjon og skalering …"/></label><label>Avslutning / nedtrapping<textarea rows="3" value={finishText} onChange={e=>setFinishText(e.target.value)} placeholder="Nedtrapping, uttøying og oppsummering …"/></label><label>Praktisk informasjon til deltakarane<textarea rows="2" value={description} onChange={e=>setDescription(e.target.value)} placeholder="Kva bør deltakarane vita før dei kjem?"/></label><label>Interne instruktørnotat<textarea rows="2" value={coachNotes} onChange={e=>setCoachNotes(e.target.value)} placeholder="Skalering, utstyr, alternativ, risikomoment …"/></label></div>}
      {createStep===4&&<div className="class-wizard-panel class-wizard-review"><h5>{title||'Ny gruppetime'}</h5><p>{startsAt?new Date(startsAt).toLocaleString('nn-NO',{dateStyle:'full',timeStyle:'short'}):'Dato og tid manglar'} · {duration} min · {capacity} totalt · {Number(capacity)-Number(guestCount)} medlemmar · {Number(guestCount)} gjester</p><p>Instruktør: {instructorNameFor(instructorId)} · {type}</p><strong>Program</strong>{createWodIds.length?createWodIds.map((id,i)=><span key={id}>{i+1}. {wods.find(w=>w.id===id)?.name||'WOD'}</span>):<small>Ingen WOD vald. Du kan framleis bruka eigne instruksjonar.</small>}<strong>Publisering</strong><label className="inline-check"><input type="checkbox" checked={publishOnCreate} onChange={e=>setPublishOnCreate(e.target.checked)}/> Publiser for medlemmar med ein gong</label><p className="class-wizard-hint">Viss du ikkje publiserer, blir timen lagra som kladd og kan redigerast seinare.</p></div>}
      <div className="class-wizard-actions">{createStep>1&&<button type="button" className="secondary-button" onClick={()=>setCreateStep(v=>v-1)}>← Tilbake</button>}<button type="button" className="secondary-button" onClick={cancelCreate}>Avbryt og forkast</button>{createStep<4?<button type="button" className="primary-button" disabled={createStep===1&&(!title.trim()||!startsAt)} onClick={()=>setCreateStep(v=>Math.min(4,v+1))}>Neste steg →</button>:<button className="primary-button" disabled={busy==='create'}>{busy==='create'?'Lagrar …':publishOnCreate?'Opprett og publiser':'Lagre som kladd'}</button>}</div>
    </form>}
    {classes.length>0&&!selectedClass&&(!bookingAvailability.mine||!bookingAvailability.attendance)&&<div className="auth-message" role="status"><span>Ikkje all påmeldingsinfo kunne hentast.</span> <button type="button" className="secondary-button" onClick={()=>load(true)}>Prøv igjen</button></div>}
    {!staff&&bookingAvailability.mine&&classes.length>0&&<button type="button" className="secondary-button" aria-pressed={mineOnly} onClick={()=>setMineOnly(v=>!v)}>{mineOnly?'Vis alle gruppetimar':'Mine påmeldingar ('+myClasses.length+')'}</button>}
    {mineOnly&&bookingAvailability.mine&&!myClasses.length&&classes.length>0&&<p>Ingen påmeldingar i denne oversikta.</p>}
    {classes.length===0?<div className="empty-state">Ingen komande gruppetimar er publiserte.</div>:<div className="class-list">{visibleClasses.map(item=>{
      const booking=mine.find(b=>b.class_id===item.id&&['confirmed','pending','waitlist'].includes(b.status))
      const attendeeCount=attendeeCountFor(item.id)
      const full=attendeeCount!=null&&attendeeCount>=item.capacity
      const live=liveSessions.find(s=>s.class_id===item.id&&s.status!=='finished')
      const finishedSession=liveSessions.find(s=>s.class_id===item.id&&s.status==='finished')
      const date=new Date(item.starts_at)
      return <article className="class-card class-card-clickable" key={item.id} role="button" tabIndex={0} aria-label={`Opne detaljar for ${item.title}`} onClick={()=>setSelectedClass(item)} onKeyDown={event=>{if(event.target===event.currentTarget&&(event.key==='Enter'||event.key===' ')){event.preventDefault();setSelectedClass(item)}}}>
        <div className="class-date"><strong>{date.toLocaleDateString('nn-NO',{day:'2-digit'})}</strong><span>{date.toLocaleDateString('nn-NO',{month:'short'})}</span></div>
        <div className="class-info"><div className="class-card-top"><span>{item.type}</span>{item.cancelled_at?<span className="booking-cancelled">Avlyst</span>:!item.published?<span className="booking-draft">Utkast</span>:null}<span><Clock3 size={13}/> {date.toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</span></div><h4>{item.title}</h4><p>{item.description||'Gruppetime i GarasjeGym'}</p><small><Users size={13}/> {attendeeCount==null?'Tal på påmelde ukjent':attendeeCount+'/'+item.capacity+' påmelde'}{staff&&guestState(item.coach_notes).marks.length>0?' + '+guestState(item.coach_notes).marks.length+' gjester':''} · {item.duration_minutes} min</small><small><UserRound size={13}/> {instructorNameFor(item.instructor_id)}</small>{item.wod_ids?.length>0&&<small>Program: {item.wod_ids.map(id=>wods.find(w=>w.id===id)?.name).filter(Boolean).join(" + ")}</small>}</div>
        <div className="class-action" onClick={event=>event.stopPropagation()} onKeyDown={event=>event.stopPropagation()}>{live&&<span className="booking-confirmed"><Radio size={13}/> {live.status==='paused'?'Pause':'Live'}</span>}{staff&&!live&&!finishedSession&&!item.cancelled_at&&item.published&&date<=new Date()&&<>{item.wod_ids?.length?<small>{item.wod_ids.length} WOD-ar startar i rekkjefølgja frå programmet</small>:<select aria-label={'WOD for '+item.title} value={selectedWod[item.id]||''} onChange={e=>setSelectedWod(v=>({...v,[item.id]:e.target.value}))}><option value="">Start utan WOD</option>{wods.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}</select>}<button className="secondary-button" disabled={busy==='live-'+item.id} onClick={()=>startLive(item)}><Play size={14}/> Start fellesøkt</button></>}{staff&&live&&<><button className="secondary-button" disabled={busy==='live-'+live.id} onClick={()=>setLiveStatus(live,live.status==='paused'?'active':'paused')}>{live.status==='paused'?<Play size={14}/>:<Pause size={14}/>} {live.status==='paused'?'Start igjen':'Pause'}</button><button className="secondary-button" disabled={busy==='live-'+live.id} onClick={()=>setLiveStatus(live,'finished')}><Square size={13}/> Avslutt</button></>}{item.cancelled_at?<span className="booking-cancelled">Avlyst</span>:item.published===false?<span className="booking-draft">Utkast</span>:!bookingAvailability.mine?<span>Påmeldingsstatus ukjend</span>:booking?<><span className="booking-confirmed">{booking.status==='waitlist'?'På venteliste':booking.status==='pending'?'Ventande':'Påmeld'}</span>{!live&&!finishedSession&&date>new Date()&&<button type="button" className="secondary-button" disabled={busy===item.id} onClick={()=>cancel(item)}>{booking.status==='waitlist'?'Forlat ventelista':'Meld meg av'}</button>}</>:live||finishedSession||date<=new Date()?<span>Påmeldinga er stengd</span>:<button className="primary-button" disabled={busy===item.id||date<new Date()} onClick={()=>book(item)}>{busy===item.id?'Vent …':full?'Venteliste':'Meld på'}</button>}</div>
        {(live||finishedSession)&&staff&&<div className="live-session-results"><strong>Resultat frå deltakarar</strong>{(sessionResults[(live||finishedSession).id]||[]).length?sessionResults[(live||finishedSession).id].map(result=><div className="live-result-row" key={result.id}><b>{memberNames[result.member_id]||'Medlem'} · {result.title}</b><span>{battleHistory(result.result_data?.group_calorie_battle)?.line||[result.score_rounds!=null?`${result.score_rounds} rundar`:'',result.score_reps!=null?`${result.score_reps} reps`:'',result.score_time_seconds!=null?Math.floor(result.score_time_seconds/60)+':'+String(Math.round(result.score_time_seconds%60)).padStart(2,'0'):'',result.score_load_kg!=null?result.score_load_kg+' kg':'',result.score_calories!=null?result.score_calories+' cal':'',result.score_distance!=null?result.score_distance+' '+(result.score_unit||'m'):''].filter(Boolean).join(' · ')||'Resultat registrert'}{resultSetSummary(result)&&<small>{resultSetSummary(result)}</small>}</span></div>):<small>Ingen har registrert resultat enno.</small>}<div className="class-attendee-list"><b>Status for påmelde</b>{attendance.filter(row=>row.class_id===item.id&&['confirmed','pending'].includes(row.status)).map(row=>{const tracked=live||finishedSession;const memberLogs=(sessionResults[tracked.id]||[]).filter(result=>result.member_id===row.member_id);const warmupDone=(sessionCompletions[tracked.id]||[]).filter(result=>result.member_id===row.member_id);const doneIds=new Set([...memberLogs.map(result=>result.source_wod_id),...warmupDone.map(result=>result.wod_id)].filter(Boolean));const total=getLiveWodIds(tracked).length;return <span key={row.member_id}>{memberNames[row.member_id]||'Medlem'} · {doneIds.size}/{total} WOD-ar registrert</span>})}</div></div>}{(live||(!staff&&finishedSession))&&(()=>{const liveSession=live||finishedSession;return <div className="live-session-banner"><Radio size={15}/><span><strong>{liveSession.session_title}</strong> · {liveSession.status==='paused'?'Instruktøren har sett økta på pause':liveSession.status==='finished'?'Gruppetreninga er avslutta – registrer resultat':'Felles gruppetrening er starta'} · {new Date(liveSession.started_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}{liveSession.wod_id&&<><br/><b>Aktiv WOD {Number(liveSession.active_wod_index||0)+1}/{getLiveWodIds(liveSession).length}: {wods.find(w=>w.id===liveSession.wod_id)?.name||'Felles WOD'}</b> · {liveSession.timer_format}</>}{staff&&getLiveWodIds(liveSession).length>1&&<div className="live-wod-switcher"><b>Byt felles WOD</b>{getLiveWodIds(liveSession).map((id,index)=><button type="button" key={id} className={index===Number(liveSession.active_wod_index||0)?'selected':''} disabled={busy==='wod-'+liveSession.id||index===Number(liveSession.active_wod_index||0)} onClick={()=>setActiveWod(live,index)}>{index+1}. {wods.find(w=>w.id===id)?.name||'WOD '+(index+1)}</button>)}</div>}{liveSession.timer_format&&(()=>{const part=getComposedAmrapClock(liveSession,clockNow);if(part)return <GroupClassAmrapClock part={part} paused={liveSession.status==='paused'} canStart={staff&&part.canAdvance} busy={!!busy} onStart={()=>startNextAmrapPart(liveSession)}/>;const elapsed=groupClassElapsed(liveSession,clockNow);const settings={...(liveSession.timer_settings||{}),duration_seconds:liveSession.timer_settings?.workout_schema?.duration_seconds??liveSession.timer_settings?.workout_schema?.time_cap_seconds??liveSession.timer_settings?.duration_seconds??liveSession.timer_duration_seconds};const liveClock=getGroupClassLiveTimer({format:liveSession.timer_format,elapsed,settings});const timerStateLabel=liveClock.isComplete?'Ferdig':liveSession.timer_status==='running'?'Går':liveSession.timer_status==='paused'?'Pause':'Klar';const stationCircuit=settings.workout_schema?.station_circuit;if(liveClock.kind==='station'&&stationCircuit){const stations=stationCircuit.stations||[],count=liveClock.stations,formatLoad=station=>station.load_label||(station.load_kg?station.load_kg+' kg':'');return <><br/><b>Felles klokke: {String(Math.floor(elapsed/60)).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</b> · {timerStateLabel}<br/><b>{liveClock.phase} · Runde {liveClock.round}/{liveClock.rounds} · ROTASJON {liveClock.station}/{count}</b><br/>{liveClock.phaseRemaining}s att før neste felles signal · {String(Math.floor(liveClock.remainingTotal/60)).padStart(2,'0')}:{String(liveClock.remainingTotal%60).padStart(2,'0')} att totalt<br/><div className="live-station-board" style={{'--station-count':count}}>{stations.map((station,i)=><div className="live-station-row" key={i}><b>{station.station_number||i+1}</b><span>{station.exercise_name}</span><small>{station.reps?station.reps+' reps':'Fri innsats'}{station.height_cm?' · '+station.height_cm+' cm':''}{formatLoad(station)?' · '+formatLoad(station):''}{station.equipment?' · '+station.equipment:''}</small>{station.description&&<p>{station.description}</p>}{station.coach_note&&<em>{station.coach_note}</em>}</div>)}</div><small>Kvar gruppe startar på si eiga stasjon. Alle flyttar éin stasjon fram ved felles signal.</small></>} const finitePhase=['interval','emom','countdown'].includes(liveClock.kind);const showElapsedPhase=liveClock.kind==='elapsed'&&liveSession.timer_status==='running';return <><br/><b>Felles klokke: {String(Math.floor(elapsed/60)).padStart(2,'0')}:{String(elapsed%60).padStart(2,'0')}</b> · {timerStateLabel}{finitePhase&&<><br/><b>{liveClock.phase}</b>{liveClock.phaseRemaining!==null?' · '+liveClock.phaseRemaining+'s att':''}{liveClock.round!==null?' · Runde '+liveClock.round+(liveClock.rounds?'/'+liveClock.rounds:''):''}{liveClock.kind==='interval'&&liveClock.slotsPerRound>1?' · Intervall '+liveClock.slot+'/'+liveClock.slotsPerRound:''}</>}{showElapsedPhase&&<><br/>FOR TIME</>}</>})()}{resultButtons(item,liveSession,booking)}</span></div>})()}
      </article>
    })}</div>}
    {editClass&&<div className="modal-backdrop" role="presentation" onClick={()=>{if(!actionLock.current&&!createLock.current)setEditClass(null)}}><form className="booking-create class-detail-modal" role="dialog" aria-modal="true" aria-label="Rediger gruppetime" onSubmit={saveClassEdits} onClick={event=>event.stopPropagation()}><div className="training-heading"><div><span className="section-kicker">ADMINISTRASJON</span><h3>Rediger gruppetime</h3></div><button type="button" className="secondary-button" disabled={Boolean(busy)} onClick={()=>setEditClass(null)}>Avbryt endringar</button></div>{error&&<p role="alert" className="auth-error">{error}</p>}<label>Namn<input required value={editClass.title} onChange={e=>setEditClass(v=>({...v,title:e.target.value}))}/></label><div className="engine-fields"><div className="gg-class-type-choice"><strong>Type</strong><DnaChoice label="Gruppetime-type" value={editClass.type||'Gruppetime'} disabled={Boolean(busy)} onChange={type=>setEditClass(v=>({...v,type}))} options={[...new Set([...classTypes,...(editClass.type?[editClass.type]:[])])].map(value=>({value,label:value}))}/></div><label>Dato og tid<DnaDateTimeInput type="datetime-local" required value={editClass.starts_at} onChange={e=>setEditClass(v=>({...v,starts_at:e.target.value}))}/></label></div><div className="engine-fields"><label>Varigheit (min)<input type="number" min="5" max="300" value={editClass.duration_minutes} onChange={e=>setEditClass(v=>({...v,duration_minutes:e.target.value}))}/></label><label>Plassar totalt<input type="number" min="1" max="100" value={editClass.capacity} onChange={e=>setEditClass(v=>({...v,capacity:e.target.value}))}/></label></div><GuestSeats total={editClass.capacity} count={editClass.guestCount} change={guestCount=>setEditClass(v=>({...v,guestCount}))}/><label className="inline-check"><input type="checkbox" checked={editClass.published!==false} onChange={e=>setEditClass(v=>({...v,published:e.target.checked}))}/> Publisert for medlemmar</label><label>Instruktør<select value={editClass.instructor_id||''} onChange={e=>setEditClass(v=>({...v,instructor_id:e.target.value||null}))}><option value="">Ikkje tildelt</option>{instructors.map(person=><option key={person.id} value={person.id}>{person.display_name||'Instruktør'}</option>)}</select></label><label>Praktisk informasjon<textarea rows="2" value={editClass.description||''} onChange={e=>setEditClass(v=>({...v,description:e.target.value}))}/></label><label>Oppvarming<textarea rows="2" value={editClass.prep_text||''} onChange={e=>setEditClass(v=>({...v,prep_text:e.target.value}))}/></label><label>Hovuddel<textarea rows="3" value={editClass.main_text||''} onChange={e=>setEditClass(v=>({...v,main_text:e.target.value}))}/></label><label>Avslutning<textarea rows="2" value={editClass.finish_text||''} onChange={e=>setEditClass(v=>({...v,finish_text:e.target.value}))}/></label><label>Interne instruktørnotat<textarea rows="2" value={editClass.coach_notes||''} onChange={e=>setEditClass(v=>({...v,coach_notes:e.target.value}))}/></label>{programme(editClass.wod_ids||[],ids=>setEditClass(v=>({...v,wod_ids:ids})),editClass.duration_minutes,true)}<WodPicker wods={wods} selectedIds={editClass.wod_ids||[]} onChange={ids=>setEditClass(v=>({...v,wod_ids:ids}))} title="WOD-ar for timen" hint="Søk og vel fleire WOD-ar frå PT-biblioteket."/><div className="engine-fields"><button className="primary-button" disabled={busy==='edit-'+editClass.id}>{busy==='edit-'+editClass.id?'Lagrar …':'Lagra endringar'}</button>{!editClass.cancelled_at&&new Date(editClass.starts_at)>new Date()&&!liveSessions.some(session=>session.class_id===editClass.id)&&<button type="button" className="secondary-button" disabled={busy==='cancel-'+editClass.id} onClick={()=>cancelClass(editClass)}>Avlys gruppetime</button>}<button type="button" className="secondary-button" disabled={busy==='delete-'+editClass.id} onClick={()=>deleteClass(editClass)}>Slett time</button></div></form></div>}
    {selectedClass&&(()=>{
      const item=classes.find(row=>row.id===selectedClass.id)||selectedClass
      const guests=guestState(item.coach_notes)
      const booking=mine.find(x=>x.class_id===item.id&&['confirmed','pending','waitlist'].includes(x.status))
      const live=liveSessions.find(x=>x.class_id===item.id&&['active','paused'].includes(x.status))
      const finishedSession=liveSessions.find(x=>x.class_id===item.id&&x.status==='finished')
      const roster=staff&&bookingAvailability.attendance?[
        ...attendance.filter(r=>r.class_id===item.id&&r.status==='confirmed'&&r.attendance_status!=='absent')
          .sort((a,b)=>String(a.id).localeCompare(String(b.id))).map((r,i)=>memberNames[r.member_id]||'Medlem '+(i+1)),
        ...[...guests.marks].flatMap((v,i)=>v==='–'?[]:[guestNames[guestKey(item.id,i)]?.trim()||'Gjest '+(i+1)])
      ]:null
      return <GroupClassDetails onCopy={staff&&!showCreate&&!editClass&&!busy?()=>copyClass(item):null} roster={roster} guestNotes={guests.notes} guestList={staff&&guests.marks&&<div className="class-attendee-list">
          <b>Gjester · {[...guests.marks].filter(v=>v==='x').length} av {guests.marks.length} møtt</b>
          {[...guests.marks].map((mark,i)=><div key={i} className="class-attendance-row">
            <input aria-label={'Kallenamn for gjest '+(i+1)} maxLength={26} style={{minWidth:0,width:'52%'}} placeholder={'Gjest '+(i+1)} value={guestNames[guestKey(item.id,i)]||''} onChange={e=>{const name=e.target.value;setGuestNames(v=>({...v,[guestKey(item.id,i)]:name}))}}/> 
            <select aria-label={'Oppmøte gjest '+(i+1)} value={mark} disabled={!!busy||!!item.cancelled_at} onChange={e=>markGuest(item,i,e.target.value)}>
              <option value="?">Reservert</option><option value="x">Møtt</option><option value="–">Fråvær</option>
            </select></div>)}<small>Kallenamn gjeld berre medan timeoversikta er open. Oppmøte blir lagra på gjesteplassen.</small>
        </div>} resultActions={resultButtons(item,live||finishedSession,booking)} key={item.id} item={item} booking={booking} bookingKnown={bookingAvailability.mine} onRetryBookingInfo={()=>load(true)} feedback={bookingFeedback?.classId===item.id?bookingFeedback:null} attendeeCount={attendeeCountFor(item.id)}
        instructor={instructorNameFor(item.instructor_id)} staff={staff} busy={busy} live={live} finishedSession={finishedSession} wods={wods}
        onClose={()=>setSelectedClass(null)} onOpenWod={onOpenWod} onBook={()=>book(item)} onCancelBooking={()=>cancel(item)}
        onEdit={()=>{setSelectedClass(null);setEditClass({...item,originalNotes:item.coach_notes,coach_notes:guests.notes,capacity:Number(item.capacity)+guests.marks.length,guestCount:guests.marks.length,marks:guests.marks,starts_at:toLocalDateTimeInput(item.starts_at),wod_ids:item.wod_ids||[]})}}
        onCancelClass={()=>cancelClass(item)} onDelete={()=>deleteClass(item)}
        clockNow={clockNow} boardError={error} onBoardStart={()=>startLive(item)} onBoardStatus={status=>live&&setLiveStatus(live,status)}
        onStartLive={()=>{setSelectedClass(null);startLive(item)}}
        attendanceList={staff&&bookingAvailability.attendance?attendance.filter(row=>row.class_id===item.id).map(row=><div className="class-attendance-row" key={row.id}><span>{memberNames[row.member_id]||'Medlem'} · {row.status==='waitlist'?'Venteliste':row.attendance_status==='present'?'Møtt':row.attendance_status==='absent'?'Fråvær':row.status==='pending'?'Ventande':'Påmeld'}</span>{['confirmed','pending'].includes(row.status)&&<div className="class-attendance-actions"><button type="button" className="secondary-button" disabled={busy==='attendance-'+row.id} onClick={()=>markAttendance(row,'present')}>Møtt</button><button type="button" className="secondary-button" disabled={busy==='attendance-'+row.id} onClick={()=>markAttendance(row,'absent')}>Fråvær</button><button type="button" className="text-button" disabled={busy==='attendance-'+row.id||!row.attendance_status} onClick={()=>markAttendance(row,null)}>Nullstill</button></div>}</div>):null}/>
    })()}
    <FlowConfirmDialog dialog={confirmation.dialog} onClose={confirmation.finish}/>
  </div>
}
