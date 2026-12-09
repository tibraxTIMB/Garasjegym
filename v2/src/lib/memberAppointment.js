// Appointment details are purpose-limited, even if policies permit other reads.
const fields='id,client_id,title,starts_at,duration_minutes,status'
const statuses={planned:'Planlagd',published:'Planlagd',completed:'Gjennomført',cancelled:'Avlyst'}
const unavailable=()=>new Error('PT-timen er ikkje tilgjengeleg.')
const validId=id=>typeof id==='string'&&id.length>0
export async function loadMemberAppointment(db,memberId,appointmentId){
 if(!validId(memberId)||!validId(appointmentId))throw unavailable()
 const {data,error}=await db.from('pt_sessions').select(fields).eq('id',appointmentId).eq('client_id',memberId).maybeSingle()
 if(error||!data||data.id!==appointmentId||data.client_id!==memberId||!Object.hasOwn(statuses,data.status)||
    typeof data.starts_at!=='string'||!Number.isFinite(Date.parse(data.starts_at))||
    !Number.isFinite(data.duration_minutes)||data.duration_minutes<=0)throw unavailable()
 return {title:typeof data.title==='string'&&data.title.trim()?data.title.trim():'PT-time',
  startsAt:data.starts_at,minutes:data.duration_minutes,status:statuses[data.status]}
}
