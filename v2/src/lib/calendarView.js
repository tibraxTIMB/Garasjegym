// Date-only database values are local calendar dates, not UTC instants.
export function localCalendarDay(value) {
 if (typeof value==='string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) return value
 const date=value instanceof Date?value:new Date(value)
 if (!Number.isFinite(date.getTime())) return ''
 return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
}

export function monthCalendarCells(year,month) {
 const offset=(new Date(year,month,1).getDay()+6)%7
 const days=new Date(year,month+1,0).getDate()
 const cells=[...Array(offset).fill(null),...Array.from({length:days},(_,i)=>new Date(year,month,i+1))]
 while(cells.length%7)cells.push(null)
 return cells
}

export function weekCalendarDays(value) {
 const start=new Date(value.getFullYear(),value.getMonth(),value.getDate())
 start.setDate(start.getDate()-(start.getDay()+6)%7)
 return Array.from({length:7},(_,i)=>new Date(start.getFullYear(),start.getMonth(),start.getDate()+i))
}

export function appointmentDuration(start,end){
 if(!start||!end)return null
 const minutes=(Date.parse(end)-Date.parse(start))/60000
 return Number.isInteger(minutes)&&minutes>=5&&minutes<=1440?minutes:null
}
export function appointmentEnd(start,minutes){
 if(!start||!Number.isInteger(minutes)||minutes<5||minutes>1440)return ''
 const instant=new Date(start)
 if(!Number.isFinite(instant.getTime()))return ''
 const end=new Date(instant.getTime()+minutes*60000)
 return new Date(end.getTime()-end.getTimezoneOffset()*60000).toISOString().slice(0,16)
}

// The primary key is chosen once by the caller. A dropped response after a
// committed insert must not let a second click create a second appointment.
export async function saveCalendarPtAppointment(request,{read,insert,retry=false}){
 const verify=row=>{
  if(!row||row.id!==request.id||row.created_by!==request.created_by||row.client_id!==request.client_id||row.title!==request.title||Date.parse(row.starts_at)!==Date.parse(request.starts_at)||row.duration_minutes!==request.duration_minutes||row.status!==request.status)throw Error('Avtalen samsvarar ikkje. Kontroller kalenderen før du lagar ein ny.')
  return row
 }
 const unconfirmed=()=>Error('Lagring er ikkje stadfesta. Kontroller same avtale før du lagar ein ny.')
 if(retry){
  const prior=await read(request.id)
  if(prior.error)throw unconfirmed()
  if(prior.data)return verify(prior.data)
 }
 // A lost insert response is not proof of rejection. Read the exact ID even
 // if the write returned an error; never upsert or change an existing row.
 const written=await insert(request)
 if(!written.error&&written.data)return verify(written.data)
 const receipt=await read(request.id)
 if(receipt.error||!receipt.data)throw unconfirmed()
 return verify(receipt.data)
}
