// Retrospective, individual and explainable. No clinical cutoffs or tissue-readiness estimates.
// All baselines and candidate predictions use only days strictly before the target day.
export const adaptiveMetrics = {
 hrvMs:{label:'HRV',unit:'ms',direction:-1,floor:3,min:1,max:300},
 restingBpm:{label:'Kvilepuls',unit:'bpm',direction:1,floor:2,min:20,max:250},
 sleepSeconds:{label:'Søvn',unit:'min',direction:-1,floor:1800,min:0,max:86400},
 stress:{label:'Stress',unit:'',direction:1,floor:4,min:0,max:100}
}
const median = v => {
 const a=v.filter(Number.isFinite).sort((a,b)=>a-b),n=a.length
 return n?n%2?a[(n-1)/2]:(a[n/2-1]+a[n/2])/2:null
}
const mean = v=>v.length?v.reduce((s,x)=>s+x,0)/v.length:null
const valid=(v,k)=>typeof v==='number'&&Number.isFinite(v)&&v>=adaptiveMetrics[k].min&&v<=adaptiveMetrics[k].max
const clean=(r,k)=>valid(r?.[k],k)?r[k]:null
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const dayDiff=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000
function baseline(rows,i,k){
 const v=rows.slice(Math.max(0,i-28),i).filter(r=>dayDiff(r.date,rows[i].date)<=28).map(r=>clean(r,k)).filter(Number.isFinite)
 if(v.length<14)return {n:v.length,center:null,scale:null}
 const center=median(v),scale=Math.max(adaptiveMetrics[k].floor,1.4826*median(v.map(x=>Math.abs(x-center))))
 return {n:v.length,center,scale}
}
function trainingGroup(rows,i){
 if(i<3||dayDiff(rows[i-3].date,rows[i].date)!==3)return null
 const prev=rows.slice(i-3,i).map(r=>r.training)
 return prev.every(v=>typeof v==='boolean')?(prev.filter(Boolean).length>=2?'frequent':'less-frequent'):null
}
function metricDay(rows,i,k){
 const value=clean(rows[i],k),b=baseline(rows,i,k),delta=Number.isFinite(value)&&Number.isFinite(b.center)?value-b.center:null
 const adverse=delta===null?null:delta/b.scale*adaptiveMetrics[k].direction
 return {...b,value,delta,tone:adverse===null?'unknown':adverse>=2.5?'red':adverse>=1.5?'orange':'green'}
}
// A retrospective, expanding-origin check of the adaptive load-conditioned median
// residual vs the same day's simple historical median. No future samples or tuning
// against the test observations. Compare only identical days and never claim Firstbeat superiority.
function validate(days,k){
 const prior=[],tests=[]
 for(const d of days){
  const m=d.metrics[k]
  if(d.group&&m.center!==null){
   const samples=prior.filter(x=>x.group===d.group).slice(-28)
   if(samples.length>=5&&m.value!==null){
    const estimate=Math.min(adaptiveMetrics[k].max,Math.max(adaptiveMetrics[k].min,m.center+median(samples.map(x=>x.residual))))
    tests.push({date:d.date,observed:m.value,baseline:m.center,estimate})
   }
   if(m.delta!==null)prior.push({group:d.group,residual:m.delta})
  }
 }
 const n=tests.length
 if(n<8)return {n,baselineMae:null,adaptiveMae:null,better:null,tests}
 const baselineMae=mean(tests.map(t=>Math.abs(t.observed-t.baseline)))
 const adaptiveMae=mean(tests.map(t=>Math.abs(t.observed-t.estimate)))
 return {n,baselineMae,adaptiveMae,better:adaptiveMae<baselineMae,tests}
}
function localProfiles(report,rows){
 const finish=rows.length-1, recent=rows.slice(Math.max(0,finish-7),finish)
 const prior=[1,2,3].map(w=>rows.slice(Math.max(0,finish-7*(w+1)),Math.max(0,finish-7*w))).filter(a=>a.length===7)
 // Complete individual GG logs are required for a relative frequency colour.
 // Unrecorded external sessions still remain unknown. Green means only no observed rise.
 const adequate=report.coverage?.ggComplete===true&&!report.coverage?.localPartial&&recent.length===7&&prior.length>=2&&[recent,...prior].every(a=>a.filter(r=>r.gg>0).length>=2)
 return (report.exposures||[]).map(e=>{
  const has=r=>Array.isArray(r.exposure?.[e.key])&&r.exposure[e.key].length>0
  const count=a=>a.filter(has).length
  const recentDays=count(recent),reference=prior.map(count),typical=adequate?median(reference):null
  const increase=typical===null?null:recentDays-typical
  const tone=increase===null?'unknown':increase>=2&&recentDays>Math.max(...reference)?'red':increase>=1?'orange':'green'
  return {key:e.key,label:e.label,recentDays,typical,tone,today:has(rows.at(-1))}
 }).sort((a,b)=>b.recentDays-a.recentDays||a.label.localeCompare(b.label,'nn'))
}
function lagResponse(rows,days,exposures){
 // Compare morning deviations after documented GG exposure vs another individually
 // documented GG training day (not rest). Other concurrent training is not controlled.
 return exposures.map(e=>{
  const exposure=r=>r.exposure?.[e.key]?.length>0
  const individuallyDocumented=r=>r.gg>0&&Object.values(r.exposure||{}).some(a=>Array.isArray(a)&&a.length)
  const lags=[1,2,3].map(lag=>{
   const exposed=[],other=[]
   for(let i=lag;i<rows.length;i++){
    const earlier=rows[i-lag]
    if(dayDiff(earlier.date,rows[i].date)!==lag||!individuallyDocumented(earlier))continue
    const d=days[i]
    if(d.metrics.hrvMs.delta===null&&d.metrics.restingBpm.delta===null)continue
    ;(exposure(earlier)?exposed:other).push(d)
   }
   const metrics=Object.fromEntries(['hrvMs','restingBpm'].map(k=>{
    const a=exposed.map(d=>d.metrics[k].delta).filter(Number.isFinite),b=other.map(d=>d.metrics[k].delta).filter(Number.isFinite)
    return [k,{exposedN:a.length,otherN:b.length,exposed:a.length>=4&&b.length>=4?median(a):null,other:a.length>=4&&b.length>=4?median(b):null}]
   }))
   return {lag,metrics}
  })
  return {key:e.key,label:e.label,lags}
 })
}
export function recoveryAdaptiveAnalysis(report){
 if(!report||!Array.isArray(report.rows)||!report.rows.length||report.rows.length>56)return null
 const rows=report.rows
 if(rows.some((r,i)=>!dateOK(r?.date)||i>0&&dayDiff(rows[i-1].date,r.date)!==1))return null
 const days=rows.map((r,i)=>({date:r.date,training:r.training===true?true:r.training===false?false:null,gg:r.gg,garmin:r.garminTraining,garminMinutes:r.garminMinutes,group:trainingGroup(rows,i),metrics:Object.fromEntries(Object.keys(adaptiveMetrics).map(k=>[k,metricDay(rows,i,k)]))}))
 const profiles=localProfiles(report,rows)
 const responses=lagResponse(rows,days,profiles)
 const validation=Object.fromEntries(['hrvMs','restingBpm'].map(k=>[k,validate(days,k)]))
 return {days,profiles,responses,validation}
}
