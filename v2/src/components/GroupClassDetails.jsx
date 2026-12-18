import { CalendarDays, ChevronDown, ChevronRight, ClipboardList, Clock3, Dumbbell, Play, Radio, Settings2, UserRound, Users, X } from 'lucide-react'
import {useState} from 'react'
import {platformStationPeople} from '../lib/platformStudio.js'
import './group-class-details.css'

function StationSheet({wod,roster}){
 const [part,setPart]=useState(0),[round,setRound]=useState(0)
 const plan=wod.timer_settings?.workout_schema?.platform_studio
 const phase=plan?.phases?.[part]
 if(!phase?.stations?.length||!Array.isArray(roster)||!Number.isInteger(+plan.people)||+plan.people<2||+plan.people>8)return null
 const turns=Number(phase.rotations)||1
 return <details className="gg-group-disclosure">
  <summary>Stasjonsfordeling · {wod.name}</summary>
  <p>Påmelde og gjester utan registrert fråvær. Fordelinga følgjer oppmøtelista.</p>
  {roster.length!==Number(plan.people)&&<p role="alert">{roster.length} deltakarar · planen har {plan.people} plassar. Tilpass oppmøtet eller vel ei anna økt.</p>}
  {plan.phases.length>1&&<label>Del<select value={part} onChange={e=>{setPart(Number(e.target.value));setRound(0)}}>{plan.phases.map((p,i)=><option key={i} value={i}>{i+1}. {p.name}</option>)}</select></label>}
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
   <button type="button" className="secondary-button" disabled={!round} onClick={()=>setRound(round-1)}>Førre</button>
   <strong>{round+1} / {turns}</strong>
   <button type="button" className="secondary-button" disabled={round+1>=turns} onClick={()=>setRound(round+1)}>Neste</button>
  </div>
  {phase.stations.map((st,j)=><div key={j} className="gg-group-program-part">
    <strong>{j+1}. {st.name} · {platformStationPeople(plan,phase,j,round).map(i=>roster[i]||'Ledig').join(' + ')||'Ledig'}</strong>
    <small>{st.equipment} · {st.seconds||phase.seconds} s</small>
    <p>{st.items?.map(x=>x.exercise_name).join(' · ')}</p>
  </div>)}
  {roster.length>plan.people&&<p role="alert">Utan stasjon · {roster.slice(Number(plan.people)).join(', ')}</p>}
 </details>
}

export default function GroupClassDetails({item,booking,bookingKnown=true,onRetryBookingInfo,feedback,attendeeCount,instructor,live,finishedSession,staff,busy,wods,
 roster,guestNotes=item.coach_notes,guestList,resultActions,onClose,onOpenWod,onBook,onCancelBooking,onEdit,onCancelClass,onDelete,onStartLive,attendanceList}){
 const date=new Date(item.starts_at)
 const future=date>new Date()
 const program=(item.wod_ids||[]).map(id=>wods.find(w=>w.id===id)).filter(Boolean)
 const textProgram=[['Oppvarming',item.prep_text],['Hovuddel',item.main_text],['Avslutning',item.finish_text]].filter(([,text])=>text)
 const selfStatus=booking?.status==='waitlist'?'Du står på venteliste':booking?.status==='pending'?'Påmeldinga ventar':'Du er påmeld'
 const kind=item.type&&item.type!=='Gruppetime'?item.type:'Gruppetime'
 return <div className="modal-backdrop" role="presentation" onClick={onClose}>
  <section className="booking-create class-detail-modal gg-group-sheet" role="dialog" aria-modal="true" aria-label="Detaljar om gruppetime" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
   <header className="gg-group-sheet-head"><div><span className="section-kicker">{kind}</span><h3>{item.title}</h3>
     <span className="gg-group-date"><CalendarDays size={15} aria-hidden="true"/>{date.toLocaleDateString('nn-NO',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · {date.toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</span></div>
    <button type="button" className="gg-group-close" aria-label="Lukk" onClick={onClose}><X size={20}/></button>
   </header>
   <div className="gg-group-facts" aria-label="Om timen" role="group">
    <span><Clock3 size={16} aria-hidden="true"/>{item.duration_minutes} min</span>
    <span><Users size={16} aria-hidden="true"/>{attendeeCount==null?'Tal på påmelde ukjent':attendeeCount+'/'+item.capacity+' påmelde'}</span>
    {item.instructor_id&&<span><UserRound size={16} aria-hidden="true"/>{instructor}</span>}
   </div>
   {item.cancelled_at&&<p className="auth-error" role="status">Gruppetimen er avlyst. {item.cancellation_note||''}</p>}
   {!item.published&&!item.cancelled_at&&<p className="booking-draft">Kladd · ikkje synleg for medlemmar</p>}
   {item.description&&<p className="gg-group-description">{item.description}</p>}
   {(program.length>0||textProgram.length>0)&&<section className="gg-group-program" aria-label="Økta">
    <h4><ClipboardList size={16} aria-hidden="true"/> Program for timen</h4>
    {program.map(w=>!onOpenWod?<details key={w.id} className="gg-group-disclosure">
     <summary>{w.name} · {w.format}{w.duration_minutes?' · '+w.duration_minutes+' min':''}</summary>
     <p style={{whiteSpace:'pre-line'}}>{typeof w.movements==='string'&&w.movements.trim()||w.timer_settings?.workout_schema?.items?.map(x=>x.exercise_name).filter(Boolean).join(' · ')||'Ingen øvingar er førte opp.'}</p>
     {typeof w.notes==='string'&&w.notes&&<p>{w.notes}</p>}
    </details>:<button type="button" className="gg-group-wod-link" key={w.id} onClick={()=>onOpenWod?.(w.id,live?.id||finishedSession?.id||null)} aria-label={'Opne WOD-kortet: '+w.name}>
     <Dumbbell size={18} aria-hidden="true"/><span><strong>{w.name}</strong><small>{w.format}{w.duration_minutes?' · '+w.duration_minutes+' min':''}</small></span><ChevronRight size={17} aria-hidden="true"/>
    </button>)}
    {textProgram.length>0&&<details className="gg-group-disclosure"><summary>Oppvarming og resten av programmet <ChevronDown size={16} aria-hidden="true"/></summary>
     {textProgram.map(([label,text])=><div className="gg-group-program-part" key={label}><strong>{label}</strong><p>{text}</p></div>)}
    </details>}
   </section>}
   {live&&<p className="gg-group-live" role="status"><Radio size={15} aria-hidden="true"/> Gruppetimen er {live.status==='paused'?'pausa':'i gang'}</p>}
   {!live&&finishedSession&&<p className="gg-group-live"><Radio size={15} aria-hidden="true"/> Gruppetimen er avslutta</p>}
   {resultActions}
   {feedback&&<p className={feedback.error?'auth-error':'auth-message'} role={feedback.error?'alert':'status'}>{feedback.error||feedback.notice}</p>}
   {!item.cancelled_at&&<div className="gg-group-booking">
    {!bookingKnown?<span role="status">Påmeldingsstatus ukjend</span>:booking?<><span className="booking-confirmed">{selfStatus}</span>{future&&<button type="button" className="secondary-button" disabled={busy===item.id} onClick={onCancelBooking}>{booking.status==='waitlist'?'Forlat ventelista':'Meld deg av'}</button>}</>
    :item.published&&<button type="button" className="primary-button" disabled={!future||busy===item.id} onClick={onBook}>{!future?'Påmeldinga er stengd':attendeeCount!=null&&attendeeCount>=item.capacity?'Meld på venteliste':'Meld på denne timen'}</button>}
   </div>}
   {(!bookingKnown||attendeeCount==null)&&onRetryBookingInfo&&<button type="button" className="secondary-button" onClick={onRetryBookingInfo}>Prøv igjen</button>}
   {staff&&!live&&!item.cancelled_at&&!future&&<button type="button" className="primary-button" onClick={onStartLive}><Play size={16}/> Start gruppetimen</button>}
   {staff&&<details className="gg-group-disclosure"><summary>Deltakarar og oppmøte · {attendeeCount??'–'} påmelde{guestList?' + gjester':''}</summary>
    <div className="class-attendee-list"><b>Medlemmer og venteliste</b>{attendanceList??<small>Oppmøtelista er ikkje tilgjengeleg.</small>}</div>
    {guestList}
   </details>}
   {staff&&program.map(w=><StationSheet key={w.id} wod={w} roster={roster}/>)}
   {staff&&<details className="gg-group-disclosure gg-group-admin">
    <summary><Settings2 size={17} aria-hidden="true"/> Administrasjon <ChevronDown size={16} aria-hidden="true"/></summary>
    {guestNotes&&<div className="gg-group-program-part"><strong>Interne instruktørnotat</strong><p>{guestNotes}</p></div>}

    <div className="gg-group-admin-actions">
     <button type="button" className="secondary-button" onClick={onEdit}>Rediger gruppetime</button>
     {!item.cancelled_at&&future&&!live&&<button type="button" className="secondary-button" onClick={onCancelClass}>Avlys gruppetime</button>}
     <button type="button" className="secondary-button" onClick={onDelete}>Slett gruppetime</button>
    </div>
   </details>}
  </section>
 </div>
}
