import {DnaChoice,DnaDateTimeInput} from './DesignDNA.jsx'
import {useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {CalendarDays,ChevronLeft,ChevronRight,Plus,X,Clock3} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import WodPicker from './WodPicker.jsx'
import PTPreparation from './PTPreparation.jsx'
import {matchingPlanSessions} from '../lib/ptPreparationHistory.js'
import {addDays,osloDay,weekStart,slotDate,dateSlot,validDate,validTime,planDate,planTime,calendarEntries,entriesForDay,makePlanRows,makeDirectRows,canMovePlan,canMoveDirect,appointmentTime,resolvePlanSlot,exactAssignmentReceipt} from '../lib/ptSchedule.js'
import './pt-schedule.css'

const STATUS={planned:'Planlagd',assigned:'Tildelt',in_progress:'Påbegynt',completed:'Utført',done:'Utført',ready:'Klar',review:'Til vurdering',locked:'Låst',published:'Avtalt',booked:'Påmeld'}
const KIND={plan:'Programøkt',assignment:'Tildelt WOD',appointment:'PT-avtale',class:'Gruppetime'}
const fmt=d=>validDate(d)?new Date(d+'T12:00:00Z').toLocaleDateString('nn-NO',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}):''
export function PTWeekCalendar({program,plan=[],assignments=[],appointments=[],classes=[],onAdd,onOpen,onMove,onMoveAssignment,planStatusLabel,canOpen=()=>true,initialDate,jumpTo}){
 const [start,setStart]=useState(()=>weekStart(initialDate||osloDay()))
 useEffect(()=>{if(validDate(jumpTo?.date))setStart(weekStart(jumpTo.date))},[jumpTo])
 const entries=useMemo(()=>calendarEntries({program,plan,assignments,appointments,classes}),[program,plan,assignments,appointments,classes])
 const days=Array.from({length:7},(_,i)=>addDays(start,i))
 const undated=entries.filter(e=>!e.date)
 const overdue=entries.filter(e=>e.dueDate&&e.dueDate<osloDay()&&['assigned','in_progress'].includes(e.status))
 function card(e){return <article className={'gg-schedule-entry gg-schedule-'+e.kind} key={e.key}>
  <div className="gg-schedule-copy"><small>{e.time&&e.time+' · '}{e.deadline?'Frist':KIND[e.kind]}{e.minutes?' · '+e.minutes+' min':''}</small><strong>{e.title}</strong><small>{(e.kind==='plan'&&planStatusLabel?.(e.row))||STATUS[e.status]||e.status}{!e.deadline&&e.dueDate?' · Frist '+fmt(e.dueDate):''}</small></div>
  <div className="gg-schedule-actions">{onOpen&&canOpen(e)&&<button type="button" className="secondary-button" onClick={()=>onOpen(e)} aria-label={'Opna '+e.title}>Opna</button>}{onMoveAssignment&&e.kind==='assignment'&&canMoveDirect(e.row)&&<button type="button" className="text-button" onClick={()=>onMoveAssignment(e.row)} aria-label={'Flytt '+e.title}>Flytt</button>}{onMove&&e.kind==='plan'&&canMovePlan(e.row)&&<button type="button" className="text-button" onClick={()=>onMove(e.row)} aria-label={'Flytt '+e.title}>Flytt</button>}</div>
 </article>}
 return <section className="gg-schedule" aria-label="Treningskalender">
  <div className="gg-schedule-head"><h3><CalendarDays size={18}/> Treningskalender</h3><button type="button" className="text-button" onClick={()=>setStart(weekStart(osloDay()))}>I dag</button></div>
  <div className="gg-schedule-week"><button type="button" className="secondary-button" aria-label="Førre veke" onClick={()=>setStart(addDays(start,-7))}><ChevronLeft size={18}/></button><strong>{fmt(start)} – {fmt(addDays(start,6))}</strong><button type="button" className="secondary-button" aria-label="Neste veke" onClick={()=>setStart(addDays(start,7))}><ChevronRight size={18}/></button></div>
  <div className="gg-schedule-days">{days.map(date=><div key={date} className={'gg-schedule-day'+(date===osloDay()?' today':'')}><div className="gg-schedule-date"><strong>{fmt(date)}</strong>{onAdd&&<button type="button" className="text-button" aria-label={'Legg til økt '+date} onClick={()=>onAdd(date)}><Plus size={17}/></button>}</div><div>{entriesForDay(entries,date).map(card)}{!entriesForDay(entries,date).length&&<small className="gg-schedule-empty">Ingen økter</small>}</div></div>)}</div>
  {!!overdue.length&&<details><summary>Passerte fristar ({overdue.length})</summary>{overdue.map(card)}</details>}
  {!!undated.length&&<details><summary>Utan dato ({undated.length})</summary>{undated.map(card)}</details>}
  <small>Datoar er i garasjen si tidssone (Oslo). Frist er ikkje ein avtale.</small>
 </section>
}
// Portal all schedule dialogs outside app-shell stacking contexts. Keep native
// select/keypad overlays above this layer; do not change assignment logic.
function ScheduleModal({label,choosing=false,children}){
 const dialog=useRef(null)
 useEffect(()=>{
  const previous=document.activeElement
  const oldOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  dialog.current?.focus({preventScroll:true})
  return()=>{document.body.style.overflow=oldOverflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true})}
 },[])
 return createPortal(<div className="pt2-modal-backdrop gg-schedule-backdrop"><section ref={dialog} tabIndex={-1} className={'pt2-modal gg-schedule-dialog'+(choosing?' gg-schedule-choosing':'')} role="dialog" aria-modal="true" aria-label={label}>{children}</section></div>,document.body)
}
export function PTScheduleDialog({clientId,clientName,program,existing=[],wods=[],usage=null,appointments=[],initialDate='',initialMode,initialWodId,initialAppointmentId,onClose,onSaved}){
 const [mode,setMode]=useState(initialAppointmentId?'appointment':initialMode||(program&&initialDate?'plan':'free'))
 const [date,setDate]=useState(initialDate||osloDay()),[time,setTime]=useState(''),[week,setWeek]=useState(()=>String(dateSlot(program,initialDate||osloDay())?.week||1)),[day,setDay]=useState(()=>String(dateSlot(program,initialDate||osloDay())?.day||1))
 const [appointmentId,setAppointmentId]=useState(initialAppointmentId||''),[ids,setIds]=useState(()=>wods.some(w=>w.id===initialWodId)?[initialWodId]:[]),[note,setNote]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[choose,setChoose]=useState(()=>!wods.some(w=>w.id===initialWodId))
 const lock=useRef(false)
 const [needsCheck,setNeedsCheck]=useState(false)
 const [repeatConfirmed,setRepeatConfirmed]=useState(false)
 const [standaloneReady,setStandaloneReady]=useState(false)
 useEffect(()=>{let live=true;supabase.from('pt_wod_assignments').select('scheduled_date,scheduled_time').limit(1).then(({error})=>{if(live)setStandaloneReady(!error)}).catch(()=>{if(live)setStandaloneReady(false)});return()=>{live=false}},[])
 const eligible=appointments.filter(a=>(!initialAppointmentId||a.id===initialAppointmentId)&&a.client_id===clientId&&['planned','published'].includes(a.status)&&a.starts_at&&osloDay(a.starts_at)>=osloDay())
 const chosen=ids.map(id=>wods.find(w=>w.id===id)).filter(Boolean),planSlotDate=slotDate(program,Number(week),Number(day))
 const matches=chosen.flatMap(w=>matchingPlanSessions(w,existing).map(s=>({wod:w,session:s})))
 useEffect(()=>setRepeatConfirmed(false),[ids,mode])
 const setPlanDate=d=>{setDate(d);const slot=dateSlot(program,d);if(slot){setWeek(String(slot.week));setDay(String(slot.day))}}
 const setSlot=(w,d)=>{setWeek(w);setDay(d);const next=slotDate(program,Number(w),Number(d));if(next)setDate(next)}
 useEffect(()=>{if(mode==='plan'&&program?.start_date&&planSlotDate)setDate(planSlotDate)},[mode,program?.id,planSlotDate])
 async function save(){
  if(lock.current||needsCheck)return
  lock.current=true;setBusy(true);setError('')
  try{
   const {data:{user},error:auth}=await supabase.auth.getUser();if(auth||!user)throw Error('Logg inn på nytt.')
   if(!ids.length||chosen.length!==ids.length)throw Error('Vel WOD-ar frå biblioteket.')
   if(matches.length&&!repeatConfirmed)throw Error('Stadfest at dette er ei planlagd gjentaking.')
   let rows,table
   if(mode==='plan'){
    const {data:p,error:pe}=await supabase.from('pt_programs').select('id,client_id,status,archived_at,start_date,weeks,flow_unlock_mode').eq('id',program?.id).eq('client_id',clientId).eq('status','active').is('archived_at',null).single()
    if(pe||!p)throw pe||Error('Planen er ikkje lenger aktiv.')
    const {data:s,error:se}=await supabase.from('pt_program_sessions').select('program_id,sequence_no').eq('program_id',p.id)
    if(se)throw se
    rows=makePlanRows({program:p,existing:s||[],wods:chosen,week:Number(week),day:Number(day),date:date||'',time,note,memberId:clientId})
    table='pt_program_sessions'
   }else{
    let appointment=null
    if(mode==='appointment'){
     const shown=eligible.find(a=>a.id===appointmentId)
     if(!shown)throw Error('Vel ein eksisterande PT-avtale.')
     const {data:fresh,error:pe}=await supabase.from('pt_sessions').select('id,client_id,status,starts_at').eq('id',appointmentId).eq('client_id',clientId).in('status',['planned','published']).maybeSingle()
     const start=Date.parse(fresh?.starts_at)
     if(pe||fresh?.id!==shown.id||fresh.client_id!==clientId||!['planned','published'].includes(fresh.status)||!(start>Date.now()))throw Error('PT-avtalen er ikkje lenger tilgjengeleg. Lukk tildelinga og opna avtalen på nytt.')
     if(start!==Date.parse(shown.starts_at))throw Error('Tidspunktet er endra sidan du opna tildelinga. Lukk tildelinga og opna avtalen på nytt.')
     appointment=fresh
    }
    if(mode==='deadline'&&!validDate(date))throw Error('Vel ein gyldig frist.')
    if(mode==='scheduled'&&(!standaloneReady||!validDate(date)))throw Error('Vel ein gyldig dato. Tidfesting må vera tilgjengeleg i databasen.')
    const {data:active,error:ae}=await supabase.from('pt_wod_assignments').select('id,wod_id').eq('member_id',clientId).in('status',['assigned','in_progress']).in('wod_id',ids)
    if(ae)throw ae
    if(active?.length)throw Error('Minst éin vald WOD er allereie aktivt tildelt. Bruk programøkter for planlagde gjentakingar.')
    rows=makeDirectRows({memberId:clientId,actorId:user.id,wods:chosen,deadline:mode==='deadline'?date:'',appointment,scheduleDate:mode==='scheduled'?date:'',scheduleTime:mode==='scheduled'?time:'',note})
    table='pt_wod_assignments'
   }
   const requested=rows.map(row=>({...row,id:crypto.randomUUID()}))
   try{
    const {data:inserted,error:insertError}=await supabase.from(table).insert(requested).select('id')
    if(insertError||!exactAssignmentReceipt(requested,inserted))throw Error('Unconfirmed assignment')
   }catch{
    setNeedsCheck(true)
    throw Error('Lagringa vart ikkje stadfesta. Lukk tildelinga og sjekk treningsplanen eller lista over tildelte WOD-ar før du prøver igjen.')
   }
   onSaved?.(rows.length,mode)
  }catch(e){setError(e.message||'Kunne ikkje lagra tildelinga.')}finally{lock.current=false;setBusy(false)}
 }
 return <ScheduleModal label={'Tildel WOD til '+clientName} choosing={choose}>
  <header className="gg-schedule-head"><div><h3>Tildel WOD</h3><small>Mottakar: <b>{clientName}</b></small></div><button type="button" className="icon-button" aria-label="Lukk tildeling" disabled={busy} onClick={()=>onClose?.(needsCheck)}><X size={20}/></button></header>
  {choose?<WodPicker compact wods={wods} usage={usage} selectedIds={ids} multiple onChange={v=>{setIds(v);if(v.length)setChoose(false)}} onCancel={()=>onClose?.(needsCheck)} title="Vel ein eller fleire WOD-ar" hint="Gjenbruk frå biblioteket – ingen kopiar."/>:<>
   <div className="gg-schedule-selection"><strong>{chosen.map(w=>w.name).join(' · ')}</strong><button type="button" className="text-button" disabled={busy} onClick={()=>setChoose(true)}>Endra val</button></div>
   {chosen.map(wod=><div key={wod.id} className="gg-assignment-prep">{chosen.length>1&&<strong>{wod.name}</strong>}<PTPreparation session={{workout_snapshot:wod,estimated_minutes:wod.duration_minutes,coach_note:note}}/>{(usage?.[wod.id]?.assigned||usage?.[wod.id]?.planned||usage?.[wod.id]?.completed)?<small role="status">Sjekk tidlegare tildelingar og planøkter før du tildeler denne WOD-en på nytt.</small>:null}</div>)}
   {!!matches.length&&<div className="gg-assignment-prep" role="group" aria-label="Mogleg dobbelttildeling"><strong>Mogleg dobbelttildeling</strong>{matches.map(({wod,session})=><small key={wod.id+session.id}>{session.title} · {session.status==='completed'?'Gjennomført':'I treningsplanen'}</small>)}<label><input type="checkbox" checked={repeatConfirmed} onChange={e=>setRepeatConfirmed(e.target.checked)}/> Dette er ei planlagd gjentaking</label></div>}
   {!initialAppointmentId&&<section aria-label="Når og korleis?"><DnaChoice label="Tildelingstype" value={mode} disabled={busy} onChange={setMode} options={[{value:'free',label:'Valfri dag'},{value:'deadline',label:'Innan dato'},...(standaloneReady?[{value:'scheduled',label:'Dato og klokkeslett'}]:[]),{value:'appointment',label:'Eksisterande PT-avtale'},...(program?[{value:'plan',label:'Treningsplan'}]:[])]}/></section>}
   {mode==='deadline'&&<label>Frist<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>}{mode==='scheduled'&&<><div className="gg-schedule-fields"><label>Planlagd dato<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Klokkeslett (valfritt)<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div><small>Planlagd eigentrening. Dette opprettar ikkje ein PT-avtale eller låser starten.</small></>}
   {mode==='appointment'&&<label>PT-avtale<select value={appointmentId} disabled={!!initialAppointmentId||busy} onChange={e=>setAppointmentId(e.target.value)}><option value="">Vel dato og klokkeslett</option>{eligible.map(a=><option key={a.id} value={a.id}>{fmt(osloDay(a.starts_at))} kl. {appointmentTime(a.starts_at)} · {a.title}</option>)}</select>{!eligible.length&&<small>Ingen framtidige PT-avtalar. Opprett avtalen i PT-timar først.</small>}</label>}
   {mode==='plan'&&program&&<><strong>{program.title}</strong><div className="gg-schedule-fields"><label>Programveke<input type="number" min="1" max={program.weeks||52} value={week} onChange={e=>setSlot(e.target.value,day)}/></label><div className="gg-fw-choice-field"><strong>Dag i programveka</strong><DnaChoice label="Dag i programveka" value={day} disabled={busy} onChange={d=>setSlot(week,d)} options={[1,2,3,4,5,6,7].map(d=>({value:String(d),label:String(d)}))}/></div></div><div className="gg-schedule-fields"><label>Dato{program.start_date?<DnaDateTimeInput type="date" value={date} onChange={e=>setPlanDate(e.target.value)}/>:<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/>}</label><label>Klokkeslett (valfritt)<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div><small>Programdag 1 er startdatoen for kvar programveke. Klokkeslett er planlagt trening, ikkje ei PT-booking.</small></>}
   <label>PT-notat (valfritt)<textarea rows={2} value={note} onChange={e=>setNote(e.target.value)}/></label>
   <div className="gg-schedule-selection"><small>{chosen.length} WOD-ar · {clientName} · {mode==='plan'?'Treningsplan':mode==='deadline'?'Frist '+date:mode==='scheduled'?date+(time?' kl. '+time:''):mode==='appointment'?'PT-avtale':'Valfri dag'}</small></div>
   <button type="button" className="primary-button" disabled={busy||needsCheck||!chosen.length||(matches.length>0&&!repeatConfirmed)} onClick={save}>{busy?'Lagrar …':'Stadfest tildeling'}</button>
  </>}
  {error&&<p role="alert" className="auth-error">{error}</p>}
 </ScheduleModal>
}
export function PTMoveDialog({program,session,clientId,clientName,onClose,onBack,moveEarlier,moveLater,onRefresh,onSaved}){
 const originalDate=planDate(program,session),originalTime=planTime(session)
 const originalWeek=Number(session.week_no)||1,originalDay=Number(session.day_no)||1
 const [date,setDate]=useState(originalDate),[time,setTime]=useState(originalTime),[week,setWeek]=useState(String(originalWeek)),[day,setDay]=useState(String(originalDay)),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const [stale,setStale]=useState(false)
 const lock=useRef(false),anchored=validDate(program.start_date)
 const conflict=()=>{setStale(true);throw Error('Økta er endra. Oppdater planen før du prøver igjen.')}
 const limit=Math.min(Number(program.weeks)||52,52)
 const dirty=date!==originalDate||time!==originalTime||Number(week)!==originalWeek||Number(day)!==originalDay
 const changeDate=value=>{setDate(value);setError('');const slot=anchored&&dateSlot(program,value);if(slot){setWeek(String(slot.week));setDay(String(slot.day))}}
 async function perform(action){
  if(lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{await action()}catch(e){setError(e.message||'Kunne ikkje flytta økta.')}finally{lock.current=false;setBusy(false)}
 }
 async function save(){
  if(!dirty)return
  await perform(async()=>{
   if(!canMovePlan(session)||program.client_id!==clientId||session.program_id!==program.id)throw Error('Berre planlagde økter utan resultat kan flyttast.')
   if(anchored&&!date)throw Error('Vel ein dato innanfor planen.')
   const target=resolvePlanSlot(program,{week:Number(week),day:Number(day),date,time})
   const {data:fresh,error:fe}=await supabase.from('pt_program_sessions').select('id,program_id,status,archived_at,workout_log_id,workout_snapshot,updated_at,scheduled_date,week_no,day_no').eq('id',session.id).eq('program_id',program.id).single()
   if(fe||!canMovePlan(fresh)||!fresh.updated_at||fresh.updated_at!==session.updated_at||fresh.scheduled_date!==session.scheduled_date||fresh.week_no!==session.week_no||fresh.day_no!==session.day_no||planTime(fresh)!==originalTime)conflict()
   // Legacy staff edits do not always advance updated_at. Guard the current
   // calendar fields too, and never write back an untouched workout snapshot.
   const version=new Date(Math.max(Date.now(),Date.parse(fresh.updated_at)+1)).toISOString()
   const patch={week_no:target.week,day_no:target.day,scheduled_date:target.date||null,updated_at:version}
   if(time!==originalTime){
    const snapshot={...fresh.workout_snapshot};delete snapshot.schedule_time;if(time)snapshot.schedule_time=time
    patch.workout_snapshot=snapshot
   }
   let query=supabase.from('pt_program_sessions').update(patch).eq('id',session.id).eq('program_id',program.id).eq('status','planned').eq('updated_at',fresh.updated_at).is('workout_log_id',null).is('archived_at',null)
   for(const field of ['week_no','day_no','scheduled_date'])query=fresh[field]==null?query.is(field,null):query.eq(field,fresh[field])
   if(originalTime)query=query.eq('workout_snapshot->>schedule_time',originalTime)
   else if(fresh.workout_snapshot?.schedule_time==null)query=query.is('workout_snapshot->>schedule_time',null)
   const {data,error:e}=await query.select('id').maybeSingle()
   if(e)throw e
   if(!data)conflict()
   onSaved?.(target.date)
  })
 }
 return <ScheduleModal label="Flytt planøkt">
  <header className="gg-schedule-head"><div><h3>Flytt økt</h3><small>{session.title}{clientName&&' · '+clientName}</small></div><button type="button" className="icon-button" aria-label="Avbryt flytting" disabled={busy} onClick={onClose}><X size={18}/></button></header>
  <div className="gg-schedule-fields">
   <label>Ny dato<DnaDateTimeInput type="date" value={date} min={anchored?program.start_date:undefined} max={anchored?slotDate(program,limit,7):undefined} disabled={busy} onChange={e=>changeDate(e.target.value)}/></label>
   <label>Klokkeslett (valfritt)<DnaDateTimeInput type="time" value={time} disabled={busy} onChange={e=>{setTime(e.target.value);setError('')}}/></label>
   {!anchored&&<><label>Programveke<input type="number" min="1" max={limit} value={week} disabled={busy} onChange={e=>setWeek(e.target.value)}/></label><div className="gg-fw-choice-field"><strong>Dag i programveka</strong><DnaChoice label="Dag i programveka" value={day} disabled={busy} onChange={setDay} options={[1,2,3,4,5,6,7].map(d=>({value:String(d),label:String(d)}))}/></div></>}
  </div>
  {anchored&&date===slotDate(program,Number(week),Number(day))&&date&&<small>{fmt(date)} · Veke {week}, dag {day}</small>}
  {error&&<p className="auth-error" role="alert">{error}</p>}
  {stale&&onRefresh?<button type="button" className="primary-button" disabled={busy} onClick={onRefresh}>Oppdater planen</button>:<button type="button" className="primary-button" disabled={busy||!dirty||stale} onClick={save}>{busy?'Lagrar …':'Lagre tidspunkt'}</button>}
  {(moveEarlier||moveLater)&&<details><summary>Endre rekkjefølgja same dag</summary><div className="pt2-inline-actions">{moveEarlier&&<button type="button" className="secondary-button" disabled={busy||dirty||stale} onClick={()=>perform(moveEarlier)}>Tidlegare same dag</button>}{moveLater&&<button type="button" className="secondary-button" disabled={busy||dirty||stale} onClick={()=>perform(moveLater)}>Seinare same dag</button>}</div></details>}
  {onBack&&<button type="button" className="secondary-button" disabled={busy} onClick={onBack}>Tilbake</button>}
 </ScheduleModal>
}

export function PTDirectMoveDialog({assignment,clientId,onClose,onSaved}){
 const [date,setDate]=useState(assignment.scheduled_date||assignment.due_date||osloDay()),[time,setTime]=useState(String(assignment.scheduled_time||'').slice(0,5)),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 async function save(){
  if(lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{
   if(assignment.member_id!==clientId||!canMoveDirect(assignment)||!validDate(date)||time&&!validTime(time))throw Error('Vel eit gyldig tidspunkt for ei ikkje påbegynt tildeling.')
   const {data:fresh,error:fe}=await supabase.from('pt_wod_assignments').select('*').eq('id',assignment.id).eq('member_id',clientId).maybeSingle()
   if(fe||!canMoveDirect(fresh)||fresh.updated_at!==assignment.updated_at)throw Error('Tildelinga er endra. Opna kalenderen på nytt.')
   let q=supabase.from('pt_wod_assignments').update({scheduled_date:date,scheduled_time:time||null}).eq('id',assignment.id).eq('member_id',clientId).eq('status','assigned').is('workout_log_id',null).is('linked_session_id',null)
   if(fresh.updated_at)q=q.eq('updated_at',fresh.updated_at)
   const {data,error:e}=await q.select('id').maybeSingle()
   if(e||!data)throw e||Error('Tidspunktet vart ikkje lagra.')
   onSaved?.()
  }catch(e){setError(e.message||'Kunne ikkje flytta tildelinga.')}finally{lock.current=false;setBusy(false)}
 }
 return <ScheduleModal label="Flytt tildelt WOD"><header className="gg-schedule-head"><div><h3>Flytt tildelt WOD</h3><small>{assignment.wods?.name||'Tildelt WOD'}</small></div><button type="button" className="icon-button" aria-label="Avbryt flytting" disabled={busy} onClick={onClose}><X size={18}/></button></header><div className="gg-schedule-fields"><label>Dato<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Klokkeslett<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>{assignment.due_date&&<small>Eksisterande frist blir ikkje endra: {assignment.due_date}</small>}{error&&<p className="auth-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy} onClick={save}>{busy?'Lagrar …':'Lagre tidspunkt'}</button></ScheduleModal>
}
