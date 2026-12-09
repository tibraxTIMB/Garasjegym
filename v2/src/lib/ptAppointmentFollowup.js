// An elapsed appointment is not evidence of attendance or a completed workout.
export function ptAppointmentState(s,now=Date.now()){
 if(!s)return 'unknown'
 if(s.status==='cancelled'||s.status==='completed')return s.status
 if(!['planned','published'].includes(s.status))return s.status
 const end=Date.parse(s.starts_at)+Number(s.duration_minutes)*60000
 if(!Number.isFinite(end))return 'unknown'
 if(end>now)return Date.parse(s.starts_at)>now?'upcoming':'ongoing'
 if(s.workout_log_id||s.completed_at||s.attendance_status!=='scheduled')return 'review-results'
 return 'needs-closure'
}
export async function cancelElapsedAppointment(client,session,note,now=Date.now()){
 if(ptAppointmentState(session,now)!=='needs-closure'||!session.id||!session.updated_at)throw Error('Avtalen kan ikkje avklarast frå denne statusen. Oppdater oversikta.')
 const message=String(note||'').trim()
 if(!message||message.length>1000)throw Error('Skriv ei kort melding om kvifor timen utgjekk (maks 1000 teikn).')
 // Existing staff/assigned-coach RLS and history/notification triggers remain authoritative.
 // Compare-and-set protects against a simultaneous reschedule or linked result.
 const result=await client.from('pt_sessions').update({status:'cancelled',cancellation_note:message})
  .eq('id',session.id).eq('status',session.status).eq('updated_at',session.updated_at)
  .eq('starts_at',session.starts_at).eq('duration_minutes',session.duration_minutes)
  .eq('attendance_status','scheduled').is('completed_at',null).is('workout_log_id',null)
  .select('id,status,cancellation_note').maybeSingle()
 if(result.error)throw result.error
 if(result.data?.id!==session.id||result.data.status!=='cancelled'||result.data.cancellation_note!==message)throw Error('Avlysinga vart ikkje stadfesta. Avtalen kan ha blitt endra. Oppdater før nytt forsøk.')
 return result.data
}

// Past unanswered suggested times are a display-only archive, not a refusal.
export function isExpiredPtRequest(row,now=Date.now()){
 if(!row||row.status!=='pending'||row.pt_session_id||row.archived_at)return false
 const dates=[row.preferred_at,row.alternative_at].filter(Boolean).map(Date.parse)
 return dates.length>0&&dates.every(d=>Number.isFinite(d)&&d<now)
}

/** Select the next relevant appointment without changing training eligibility. */
export function nextCoachAppointment(rows=[],{now=Date.now(),hasTrainingAction=false}={}){
 const day=value=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value))
 const today=day(now)
 return rows.filter(s=>{
  const start=Date.parse(s?.starts_at)
  if(!Number.isFinite(start)||!(Number(s.duration_minutes)>0))return false
  const state=ptAppointmentState(s,now)
  return state==='ongoing'||state==='upcoming'&&(!hasTrainingAction||day(start)===today)
 }).sort((a,b)=>Date.parse(a.starts_at)-Date.parse(b.starts_at))[0]||null
}

/** One primary action, with the later confirmed appointment still visible as context. */
export function coachAppointmentOverview(rows=[],{clientId,now=Date.now(),hasTrainingAction=false}={}){
 const scoped=clientId?rows.filter(s=>s?.client_id===clientId):[]
 const primary=nextCoachAppointment(scoped,{now,hasTrainingAction})
 return {primary,later:!primary&&hasTrainingAction?nextCoachAppointment(scoped,{now}):null}
}

const osloAppointmentTime=new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
export function coachAppointmentLabel(s){
 return osloAppointmentTime.format(new Date(s.starts_at))+' · '+s.duration_minutes+' min'
}
