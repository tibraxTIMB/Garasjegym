import {daysBefore} from './lifePerformance.js'

export const WEEK_PHASES = ['Etablering','Bygging','Lettare veke']
export const DAY_KINDS = {open:'Ikkje planlagt',strength:'Styrke',endurance:'Kondisjon',light:'Roleg aktivitet',rest:'Kvile'}
export function mondayOf(date) {
  const weekday = new Date(date+'T12:00:00Z').getUTCDay()
  return daysBefore(date,(weekday+6)%7)
}
export function newWeek(today) {
  return {start:mondayOf(today),phase:'',days:{},review:{}}
}
export function setWeekDay(week,date,kind) {
  if(!Object.hasOwn(DAY_KINDS,kind)||date<week.start||date>daysBefore(week.start,-6))return week
  if((week.days[date]||'open')===kind)return week
  const review={...week.review};delete review[date]
  return {...week,days:{...week.days,[date]:kind},review}
}
export function confirmWeekDay(week,date,value,today) {
  if(date>today||date<week.start||date>daysBefore(week.start,-6)||!week.days[date]||week.days[date]==='open'||!['followed','adapted',''].includes(value))return week
  return {...week,review:{...week.review,[date]:value}}
}
export function weekRows(week,{today,history}) {
  return Array.from({length:7},(_,i)=>{
    const date=daysBefore(week.start,-i)
    const count=history?.logs?.filter(l=>l.workout_date===date).length??null
    return {date,kind:week.days[date]||'open',review:date<=today?(week.review[date]||''):'',future:date>today,
      count:date>today?null:count,partial:!!history?.partial}
  })
}
export function weekSummary(rows) {
  return {planned:rows.filter(r=>r.kind!=='open').length,
    rest:rows.filter(r=>r.kind==='rest').length,
    light:rows.filter(r=>r.kind==='light').length,
    training:rows.filter(r=>r.kind==='strength'||r.kind==='endurance').length,
    followed:rows.filter(r=>r.review==='followed').length,
    adapted:rows.filter(r=>r.review==='adapted').length}
}
