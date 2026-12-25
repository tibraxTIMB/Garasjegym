// Follow calendar mornings, not 24-hour intervals. Freeze each reference
// before the session so its own response cannot shift the baseline.
import {daysBefore} from './lifePerformance.js'
const median=a=>{
 const x=a.filter(Number.isFinite).sort((a,b)=>a-b),n=x.length
 return n?(x[Math.floor((n-1)/2)]+x[Math.floor(n/2)])/2:null
}
const kinds={running:'Løping',cycling:'Sykling',rowing:'Roing',swimming:'Symjing',strength:'Styrke',fitness:'Kondisjon'}
const keys=['hrvMs','restingBpm','sleepSeconds']
export function recoveryPath(report,history){
 const rows=report.rows
 const sessions=rows.flatMap((r,i)=>{
  if(!r.training)return []
  const logs=(history?.logs||[]).filter(l=>l.id&&l.workout_date===r.date)
  const formats=[...new Set(logs.map(l=>l.format).filter(Boolean))]
  const activities=[...new Set((r.kinds||[]).map(k=>kinds[k]).filter(Boolean))]
  const method=report.coverage?.ggComplete===false?null:logs.length===1&&logs[0].result_data?.completed===true&&formats.length===1?'GG · '+formats[0]
    :!logs.length&&activities.length===1&&r.garminComplete?'Garmin · '+activities[0]:null
  const before=rows.slice(Math.max(0,i-28),i)
  const baseline=Object.fromEntries(keys.map(k=>{
   const x=before.map(d=>d[k]).filter(Number.isFinite)
   return [k,x.length>=14?median(x):null]
  }))
  const follow=[1,2,3].map(lag=>{
   const target=rows[i+lag],between=rows.slice(i+1,i+lag)
   const mixed=between.some(x=>x.training===true),gap=between.some(x=>x.training==null)
   const delta=Object.fromEntries(keys.map(k=>[k,Number.isFinite(target?.[k])&&baseline[k]!=null?target[k]-baseline[k]:null]))
   return {lag,date:daysBefore(r.date,-lag),target,delta,mixed,gap}
  })
  return [{date:r.date,method,baseline,follow,formats,activities,
   title:logs.map(l=>l.title||l.format||'Økt').join(' + ')||activities.join(' + ')||'Garmin-økt',
   partial:logs.some(l=>l.result_data?.completed===false)}]
 }).reverse()
 const methods=[...new Set(sessions.map(s=>s.method).filter(Boolean))].map(label=>{
  const group=sessions.filter(s=>s.method===label)
  return {label,count:group.length,lags:[0,1,2].map(j=>Object.fromEntries(keys.map(k=>{
   const x=group.map(s=>s.follow[j]).filter(f=>!f.mixed&&!f.gap).map(f=>f.delta[k]).filter(Number.isFinite)
   return [k,{n:x.length,delta:x.length>=4?median(x):null}]
  })))}
 })
 return {sessions,methods}
}
