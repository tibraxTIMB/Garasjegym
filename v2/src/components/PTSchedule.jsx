import {DnaChoice,DnaDateTimeInput} from './DesignDNA.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useEffect,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {CalendarDays,ChevronLeft,ChevronRight,Plus,X,Clock3} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import WodPicker from './WodPicker.jsx'
import PTPreparation from './PTPreparation.jsx'
import {matchingPlanSessions} from '../lib/ptPreparationHistory.js'
import {addDays,osloDay,weekStart,slotDate,dateSlot,validDate,validTime,planDate,planTime,calendarEntries,entriesForDay,makePlanRows,makeDirectRows,canMovePlan,canMoveDirect,appointmentTime} from '../lib/ptSchedule.js'
import './pt-schedule.css'

const STATUS={planned:'Planlagd',assigned:'Tildelt',in_progress:'Påbegynt',completed:'Utført',done:'Utført',ready:'Klar',review:'Til vurdering',locked:'Låst',published:'Avtalt',booked:'Påmeld'}
const KIND={plan:'Programøkt',assignment:'Tildelt WOD',appointment:'PT-avtale',class:'Gruppetime'}
const fmt=d=>validDate(d)?new Date(d+'T12:00:00Z').toLocaleDateString('nn-NO',{timeZone:'UTC',weekday:'short',day:'numeric',month:'short'}):''
export function PTWeekCalendar({calendarKey,program,plan=[],assignments=[],appointments=[],classes=[],onAdd,onOpen,onMove,onMoveAssignment,canOpen=()=>true,initialDate,compact=false}){
 const storageKey=calendarKey?'gg:calendar:'+calendarKey:null
 const [remembered]=useState(()=>{try{const d=storageKey&&sessionStorage.getItem(storageKey);return d&&validDate(d)?d:null}catch{return null}})
 const [start,setStart]=useState(()=>weekStart(initialDate||remembered||osloDay()))
 const dragging=useRef(null)
 function movable(e){return e.kind==='plan'?!!onMove&&canMovePlan(e.row):e.kind==='assignment'&&!!onMoveAssignment&&canMoveDirect(e.row)}
 function target(date){
   return {onDragOver:event=>{if(dragging.current)event.preventDefault()},onDrop:event=>{
     const entry=dragging.current
     dragging.current=null
     if(!entry||!movable(entry)||entry.date===date)return
     event.preventDefault()
     const row={...entry.row,dropDate:date}
     if(entry.kind==='plan')onMove(row)
     else onMoveAssignment(row)
   }}
 }
 const entries=useMemo(()=>calendarEntries({program,plan,assignments,appointments,classes}),[program,plan,assignments,appointments,classes])
 const days=Array.from({length:7},(_,i)=>addDays(start,i))
 const [pickedDay,setPickedDay]=useState(initialDate||remembered)
 const [scope,setScope]=useState('week')
 const today=osloDay()
 const populated=days.find(day=>entries.some(entry=>entry.date===day))
 const selected=days.includes(pickedDay)?pickedDay:days.includes(today)?today:populated||days[0]
 useEffect(()=>{try{if(storageKey)sessionStorage.setItem(storageKey,selected)}catch{}},[storageKey,selected])
 const undated=entries.filter(e=>!e.date)
 const overdue=entries.filter(e=>e.dueDate&&e.dueDate<osloDay()&&['assigned','in_progress'].includes(e.status))
 const tasks=entries.filter(e=>e.kind==='assignment'||e.kind==='plan')
 const active=tasks.filter(e=>!['completed','done','cancelled','skipped'].includes(e.status))
 const late=active.filter(e=>e.dueDate&&e.dueDate<today)
 const groups=[['week','Veke',entries.filter(e=>days.includes(e.date))],['open','Aktive',active],['late','Over frist',late],['review','Vurdering',active.filter(e=>e.status==='review')],['done','Utførte',tasks.filter(e=>['done','completed'].includes(e.status))]]
 const rows=[...groups.find(([key])=>key===scope)[2]].sort((a,b)=>{
   const date=e=>scope==='done'?e.row.completed_at||e.date||'':e.dueDate||e.date||'9999'
   return date(a).localeCompare(date(b))*(scope==='done'?-1:1)
 })
 function card(e){return <article draggable={movable(e)} onDragStart={ev=>{if(!movable(e))return;dragging.current=e;ev.dataTransfer.setData('text/plain','Flytt økt');ev.dataTransfer.effectAllowed='move'}} onDragEnd={()=>{dragging.current=null}} className={'gg-schedule-entry gg-schedule-'+e.kind} key={e.key}>
  <div className="gg-schedule-copy"><small>{e.time&&e.time+' · '}{e.deadline?'Frist':KIND[e.kind]}{e.minutes?' · '+e.minutes+' min':''}</small><strong>{e.title}</strong>{scope!=='week'&&<small>{e.date?fmt(e.date):'Utan dato'}{e.dueDate&&e.dueDate<today&&active.includes(e)?' · Over frist':''}</small>}<small>{STATUS[e.status]||e.status}{!e.deadline&&e.dueDate?' · Frist '+fmt(e.dueDate):''}</small></div>
  <div className="gg-schedule-actions">{onOpen&&canOpen(e)&&<button type="button" className="secondary-button" onClick={()=>onOpen(e)} aria-label={'Opna '+e.title}>Opna</button>}{onMoveAssignment&&e.kind==='assignment'&&canMoveDirect(e.row)&&<button type="button" className="text-button" onClick={()=>onMoveAssignment(e.row)} aria-label={'Flytt '+e.title}>Flytt</button>}{onMove&&e.kind==='plan'&&canMovePlan(e.row)&&<button type="button" className="text-button" onClick={()=>onMove(e.row)} aria-label={'Flytt '+e.title}>Flytt</button>}</div>
 </article>}
 return <section className={'gg-schedule'+(compact?' gg-schedule-compact':'')} aria-label="Treningskalender">
  <div className="gg-schedule-head"><h3><CalendarDays size={18}/> Treningskalender</h3><button type="button" className="text-button" onClick={()=>{setScope("week");setStart(weekStart(today));setPickedDay(today)}}>I dag</button></div>
  {onAdd&&<div style={{display:'flex',gap:5,flexWrap:'wrap'}} role="group" aria-label="Kalender og tildelingar">
    {groups.map(([key,label,list])=><button key={key} type="button" className={scope===key?'primary-button':'secondary-button'} style={{minHeight:42,padding:'6px 10px',flex:'1 0 auto'}} aria-pressed={scope===key} onClick={()=>setScope(key)}>{label} · {list.length}</button>)}
  </div>}
  {scope!=='week'?<div><small>Programøkter og tildelte WOD-ar · alle datoar</small>{rows.length?rows.map(card):<p role="status">Ingen økter i dette utvalet.</p>}</div>:<>
  <div className="gg-schedule-week"><button type="button" className="secondary-button" aria-label="Førre veke" onClick={()=>setStart(addDays(start,-7))}><ChevronLeft size={18}/></button><strong>{fmt(start)} – {fmt(addDays(start,6))}</strong><button type="button" className="secondary-button" aria-label="Neste veke" onClick={()=>setStart(addDays(start,7))}><ChevronRight size={18}/></button></div>
  {compact&&<div className="gg-schedule-day-picker" role="group" aria-label="Vel dag i kalenderen">{days.map(date=><button key={date} {...target(date)} type="button" aria-label={fmt(date)+' · '+entriesForDay(entries,date).length+' avtalar og økter'} aria-current={date===today?'date':undefined} aria-pressed={date===selected} onClick={()=>setPickedDay(date)}><span>{fmt(date).split(' ')[0]}</span><b>{Number(date.slice(-2))}</b>{entries.some(entry=>entry.date===date)&&<small style={{fontSize:11}}>{entriesForDay(entries,date).length}</small>}</button>)}</div>}
  <div className="gg-schedule-days">{(compact?[selected]:days).map(date=><div key={date} {...target(date)} className={'gg-schedule-day'+(date===osloDay()?' today':'')}><div className="gg-schedule-date"><strong>{fmt(date)}</strong>{onAdd&&<button type="button" className="text-button" aria-label={'Legg til økt '+date} onClick={()=>onAdd(date)}><Plus size={17}/></button>}</div><div>{entriesForDay(entries,date).map(card)}{!entriesForDay(entries,date).length&&<small className="gg-schedule-empty">Ingen økter</small>}</div></div>)}</div>
  {!!overdue.length&&<details><summary>Passerte fristar ({overdue.length})</summary>{overdue.map(card)}</details>}
  {!!undated.length&&<details><summary>Utan dato ({undated.length})</summary>{undated.map(card)}</details>}
  </>}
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
  if(lock.current)return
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
     if(!eligible.some(a=>a.id===appointmentId))throw Error('Vel ein eksisterande PT-avtale.')
     const {data:fresh,error:pe}=await supabase.from('pt_sessions').select('id,client_id,status,starts_at').eq('id',appointmentId).eq('client_id',clientId).in('status',['planned','published']).maybeSingle()
     if(pe||!fresh||new Date(fresh.starts_at)<=new Date())throw pe||Error('PT-avtalen er ikkje lenger tilgjengeleg. Oppdater planen.')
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
   const {data:inserted,error:e}=await supabase.from(table).insert(rows).select('id')
   if(e||!Array.isArray(inserted)||inserted.length!==rows.length)throw e||Error('Lagringa vart ikkje stadfesta. Kontroller planen før du prøver igjen.')
   onSaved?.(rows.length,mode)
  }catch(e){setError(e.message||'Kunne ikkje lagra tildelinga.')}finally{lock.current=false;setBusy(false)}
 }
 return <ScheduleModal label={'Tildel WOD til '+clientName} choosing={choose}>
  <header className="gg-schedule-head"><div><h3>Tildel WOD</h3><small>Mottakar: <b>{clientName}</b></small></div><button type="button" className="icon-button" aria-label="Lukk tildeling" disabled={busy} onClick={onClose}><X size={20}/></button></header>
  {choose?<WodPicker compact wods={wods} usage={usage} selectedIds={ids} multiple onChange={v=>{setIds(v);if(v.length)setChoose(false)}} onCancel={onClose} title="Vel ein eller fleire WOD-ar" hint="Gjenbruk frå biblioteket – ingen kopiar."/>:<>
   <div className="gg-schedule-selection"><strong>{chosen.map(w=>w.name).join(' · ')}</strong><button type="button" className="text-button" disabled={busy} onClick={()=>setChoose(true)}>Endra val</button></div>
   {chosen.map(wod=><div key={wod.id} className="gg-assignment-prep">{chosen.length>1&&<strong>{wod.name}</strong>}<PTPreparation session={{workout_snapshot:wod,estimated_minutes:wod.duration_minutes,coach_note:note}}/>{(usage?.[wod.id]?.assigned||usage?.[wod.id]?.planned||usage?.[wod.id]?.completed)?<small role="status">Sjekk tidlegare tildelingar og planøkter før du tildeler denne WOD-en på nytt.</small>:null}</div>)}
   {!!matches.length&&<div className="gg-assignment-prep" role="group" aria-label="Mogleg dobbelttildeling"><strong>Mogleg dobbelttildeling</strong>{matches.map(({wod,session})=><small key={wod.id+session.id}>{session.title} · {session.status==='completed'?'Gjennomført':'I treningsplanen'}</small>)}<label><input type="checkbox" checked={repeatConfirmed} onChange={e=>setRepeatConfirmed(e.target.checked)}/> Dette er ei planlagd gjentaking</label></div>}
   {!initialAppointmentId&&<section aria-label="Når og korleis?"><DnaChoice label="Tildelingstype" value={mode} disabled={busy} onChange={setMode} options={[{value:'free',label:'Valfri dag'},{value:'deadline',label:'Innan dato'},...(standaloneReady?[{value:'scheduled',label:'Dato og klokkeslett'}]:[]),{value:'appointment',label:'Eksisterande PT-avtale'},...(program?[{value:'plan',label:'Treningsplan'}]:[])]}/></section>}
   {mode==='deadline'&&<label>Frist<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>}{mode==='scheduled'&&<><div className="gg-schedule-fields"><label>Planlagd dato<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/></label><label>Klokkeslett (valfritt)<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div><small>Planlagd eigentrening. Dette opprettar ikkje ein PT-avtale eller låser starten.</small></>}
   {mode==='appointment'&&<label>PT-avtale<select value={appointmentId} disabled={!!initialAppointmentId||busy} onChange={e=>setAppointmentId(e.target.value)}><option value="">Vel dato og klokkeslett</option>{eligible.map(a=><option key={a.id} value={a.id}>{fmt(osloDay(a.starts_at))} kl. {appointmentTime(a.starts_at)} · {a.title}</option>)}</select>{!eligible.length&&<small>Ingen framtidige PT-avtalar. Opprett avtalen i PT-timar først.</small>}</label>}
   {mode==='plan'&&program&&<><strong>{program.title}</strong><div className="gg-schedule-fields"><FloatingLabelInput label="Programveke" type="number" min="1" max={program.weeks||52} value={week} onChange={e=>setSlot(e.target.value,day)}/><div className="gg-fw-choice-field"><strong>Dag i programveka</strong><DnaChoice label="Dag i programveka" value={day} disabled={busy} onChange={d=>setSlot(week,d)} options={[1,2,3,4,5,6,7].map(d=>({value:String(d),label:String(d)}))}/></div></div><div className="gg-schedule-fields"><label>Dato{program.start_date?<DnaDateTimeInput type="date" value={date} onChange={e=>setPlanDate(e.target.value)}/>:<DnaDateTimeInput type="date" value={date} onChange={e=>setDate(e.target.value)}/>}</label><label>Klokkeslett (valfritt)<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div><small>Programdag 1 er startdatoen for kvar programveke. Klokkeslett er planlagt trening, ikkje ei PT-booking.</small></>}
   <FloatingLabelInput multiline label="PT-notat (valfritt)" rows={2} value={note} onChange={e=>setNote(e.target.value)}/>
   <div className="gg-schedule-selection"><small>{chosen.length} WOD-ar · {clientName} · {mode==='plan'?'Treningsplan':mode==='deadline'?'Frist '+date:mode==='scheduled'?date+(time?' kl. '+time:''):mode==='appointment'?'PT-avtale':'Valfri dag'}</small></div>
   <button type="button" className="primary-button" disabled={busy||!chosen.length||(matches.length>0&&!repeatConfirmed)} onClick={save}>{busy?'Lagrar …':'Stadfest tildeling'}</button>
  </>}
  {error&&<p role="alert" className="auth-error">{error}</p>}
 </ScheduleModal>
}
export function PTMoveDialog({program,session,clientId,onClose,onSaved}){
 const [date,setDate]=useState(()=>session.dropDate||planDate(program,session)),[time,setTime]=useState(()=>planTime(session)),[week,setWeek]=useState(String(session.week_no||1)),[day,setDay]=useState(String(session.day_no||1)),[busy,setBusy]=useState(false),[error,setError]=useState('')
 const lock=useRef(false)
 const changeDate=d=>{setDate(d);const s=dateSlot(program,d);if(s){setWeek(String(s.week));setDay(String(s.day))}}
 useEffect(()=>{if(session.dropDate)changeDate(session.dropDate)},[session.dropDate])
 const changeSlot=(w,d)=>{setWeek(w);setDay(d);if(program.start_date)setDate(slotDate(program,Number(w),Number(d)))}
 async function save(){
  if(lock.current)return
  lock.current=true;setBusy(true);setError('')
  try{
   if(!canMovePlan(session)||program.client_id!==clientId)throw Error('Berre framtidige, ikkje påbegynte økter kan flyttast.')
   if(!Number.isInteger(Number(week))||Number(week)<1||Number(week)>Math.min(Number(program.weeks)||52,52)||!Number.isInteger(Number(day))||Number(day)<1||Number(day)>7)throw Error('Vel ein dag innanfor planen.')
   if(date&&!validDate(date)||time&&(!date||!validTime(time))||program.start_date&&slotDate(program,Number(week),Number(day))!==date)throw Error('Dato og programdag må samsvara.')
   if(!date&&program.flow_unlock_mode==='date')throw Error('Datostyrt plan krev dato.')
   const {data:fresh,error:fe}=await supabase.from('pt_program_sessions').select('id,program_id,status,archived_at,workout_log_id,workout_snapshot,updated_at').eq('id',session.id).eq('program_id',program.id).single()
   if(fe||!canMovePlan(fresh)||fresh.updated_at!==session.updated_at)throw Error('Økta er endra. Opna planen på nytt.')
   const snapshot={...fresh.workout_snapshot};delete snapshot.schedule_time;if(time)snapshot.schedule_time=time
   const {data,error:e}=await supabase.from('pt_program_sessions').update({week_no:Number(week),day_no:Number(day),scheduled_date:date||null,workout_snapshot:snapshot}).eq('id',session.id).eq('program_id',program.id).eq('status','planned').eq('updated_at',fresh.updated_at).is('workout_log_id',null).is('archived_at',null).select('id').maybeSingle()
   if(e||!data)throw e||Error('Økta vart ikkje flytta.')
   onSaved?.()
  }catch(e){setError(e.message||'Kunne ikkje flytta økta.')}finally{lock.current=false;setBusy(false)}
 }
 return <ScheduleModal label="Flytt planøkt"><header className="gg-schedule-head"><div><h3>Flytt økt</h3><small>{session.title}</small></div><button className="icon-button" aria-label="Avbryt flytting" disabled={busy} onClick={onClose}><X size={18}/></button></header><div className="gg-schedule-fields"><FloatingLabelInput label="Programveke" type="number" min="1" max={program.weeks||52} value={week} onChange={e=>changeSlot(e.target.value,day)}/><div className="gg-fw-choice-field"><strong>Dag i programveka</strong><DnaChoice label="Dag i programveka" value={day} disabled={busy} onChange={d=>changeSlot(week,d)} options={[1,2,3,4,5,6,7].map(d=>({value:String(d),label:String(d)}))}/></div><label>Dato<DnaDateTimeInput type="date" value={date} onChange={e=>changeDate(e.target.value)}/></label><label>Klokkeslett<DnaDateTimeInput type="time" value={time} onChange={e=>setTime(e.target.value)}/></label></div>{error&&<p className="auth-error" role="alert">{error}</p>}<button className="primary-button" disabled={busy} onClick={save}>{busy?'Lagrar …':'Lagre tidspunkt'}</button></ScheduleModal>
}

export function PTDirectMoveDialog({assignment,clientId,onClose,onSaved}){
 const [date,setDate]=useState(assignment.dropDate||assignment.scheduled_date||assignment.due_date||osloDay()),[time,setTime]=useState(String(assignment.scheduled_time||'').slice(0,5)),[busy,setBusy]=useState(false),[error,setError]=useState('')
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
