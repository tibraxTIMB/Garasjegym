import {useEffect,useId,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {loadMemberAppointment} from '../lib/memberAppointment.js'
import './member-appointment.css'

const osloDateTime=new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',weekday:'long',day:'numeric',month:'long',hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
export default function MemberAppointmentDialog({memberId,appointmentId,onClose}){
 const dialog=useRef(null),labelId=useId()
 const [view,setView]=useState({appointment:null,error:false})
 useEffect(()=>{
  const el=dialog.current
  el.showModal()
  return ()=>{if(el.open)el.close()}
 },[])
 useEffect(()=>{
  let live=true
  loadMemberAppointment(supabase,memberId,appointmentId).then(appointment=>{
   if(live)setView({appointment,error:false})
  }).catch(()=>{if(live)setView({appointment:null,error:true})})
  return ()=>{live=false}
 },[memberId,appointmentId])
 const {appointment,error}=view
 return <dialog ref={dialog} className="gg-member-appointment" aria-labelledby={labelId} onCancel={event=>{event.preventDefault();onClose()}}>
   <span className="section-kicker">MI AVTALE</span>
   <h2 id={labelId}>{appointment?.title||'PT-time'}</h2>
   {appointment?<dl>
     <div><dt>Tidspunkt</dt><dd><time dateTime={appointment.startsAt}>{osloDateTime.format(new Date(appointment.startsAt))}</time></dd></div>
     <div><dt>Varigheit</dt><dd>{appointment.minutes} min</dd></div>
     <div><dt>Status</dt><dd>{appointment.status}</dd></div>
   </dl>:error?<p role="alert">PT-timen er ikkje tilgjengeleg.</p>:<p role="status">Hentar PT-timen …</p>}
   <button type="button" className="primary-button" onClick={onClose} autoFocus>Lukk</button>
 </dialog>
}
