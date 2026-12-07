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
