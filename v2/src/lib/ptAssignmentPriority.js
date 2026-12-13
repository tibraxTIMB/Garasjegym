import {osloDate} from './ptFlow.js'

function scheduledDay(row) {
 const value=row.scheduled_date
 return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)?value:null
}

function scheduledTime(row) {
 return /^(?:[01]\d|2[0-3]):[0-5]\d/.test(row.scheduled_time||'')?row.scheduled_time.slice(0,5):'24:00'
}

/** Keep open work actionable: underway, scheduled soonest, undated, then overdue. */
export function orderOpenPtAssignments(rows, today=osloDate()) {
 function key(row) {
   const day=scheduledDay(row)
   const bucket=row.status==='in_progress'?0:day===null?2:day>=today?1:3
   return {bucket,day:day||'',time:scheduledTime(row)}
 }
 return rows.map(row=>({row,...key(row)})).sort((a,b)=>
   a.bucket-b.bucket||
   (a.bucket===3?b.day.localeCompare(a.day):a.day.localeCompare(b.day))||
   a.time.localeCompare(b.time)
 ).map(({row})=>row)
}
