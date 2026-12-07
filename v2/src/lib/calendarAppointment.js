export function appointmentLocalInput(date){
 if(!Number.isFinite(date?.getTime()))return ''
 return new Date(date.getTime()-date.getTimezoneOffset()*60000).toISOString().slice(0,16)
}
export function appointmentDuration(start,end){
 const ms=new Date(end).getTime()-new Date(start).getTime()
 return Number.isFinite(ms)&&ms>=300000?Math.round(ms/60000):60
}
export function appointmentEnd(start,minutes){
 const time=new Date(start).getTime()
 const n=Number(minutes)
 return Number.isFinite(time)&&Number.isInteger(n)&&n>0?appointmentLocalInput(new Date(time+n*60000)):''
}
export function shiftAppointmentStart(nextStart,previousStart,previousEnd){
 return appointmentEnd(nextStart,appointmentDuration(previousStart,previousEnd))
}

/** Only group a customer's own accessible, active assignments with an actual PT session.
 * Missing, cancelled or foreign sessions are not treated as confirmed appointments.
 */
export function linkedAppointmentWods(appointments=[],assignments=[],memberId){
 const sessions=new Map(appointments.filter(s=>s.client_id===memberId&&['planned','published'].includes(s.status)&&Number.isFinite(Date.parse(s.starts_at))).map(s=>[s.id,s]))
 const grouped=new Map(),attached=new Set()
 for(const a of assignments){
  if(!a.id||a.member_id!==memberId||!sessions.has(a.linked_session_id)||!['assigned','in_progress'].includes(a.status)||!a.wods?.id||attached.has(a.id))continue
  const rows=grouped.get(a.linked_session_id)||[]
  rows.push({id:a.id,wodId:a.wods.id,title:a.wods.name||'Treningsøkt',coachNote:a.coach_note||''})
  grouped.set(a.linked_session_id,rows);attached.add(a.id)
 }
 return {grouped,attached}
}
