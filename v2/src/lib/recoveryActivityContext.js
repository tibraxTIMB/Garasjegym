// Calendar-day union only: same date does not prove same session. Never add
// Garmin and GG session totals, durations, distance or load across sources.
import {daysBefore} from './lifePerformance.js'
const labels={running:'Løping',cycling:'Sykling',rowing:'Roing',swimming:'Symjing',strength:'Styrke',fitness:'Kondisjon / fitness',walking:'Gange / tur',mobility:'Mobilitet',other:'Anna aktivitet'}
const training=new Set(['running','cycling','rowing','swimming','strength','fitness'])
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const validDuration=v=>typeof v==='number'&&Number.isFinite(v)&&v>=1&&v<=86400
export function recoveryActivityContext(history,health,today,mechanical=null){
 const source=health?.sources?.activities
 if(!validDate(today)||health?.status!=='read-only'||health.fetchedDay!==today||!['available','partial'].includes(source)||!Array.isArray(health.activities))return {status:'unavailable',combinedDays:null,garminDays:null,groups:[]}
 const from=daysBefore(today,6),ggDays=new Set(),garminDays=new Set(),allGarminDates=new Set(),runningDates=new Set(),byKind=new Map()
 const ggKnown=Array.isArray(history?.logs),ggComplete=ggKnown&&history.partial!==true
 if(ggKnown)for(const log of history.logs)if(log?.id&&validDate(log.workout_date)&&log.workout_date>=from&&log.workout_date<=today)ggDays.add(log.workout_date)
 let partial=source==='partial'||health.activities.length>50
 for(const a of health.activities.slice(0,50)){
  if(!validDate(a?.date)||!Object.hasOwn(labels,a.kind)||!validDuration(a.durationSeconds)){partial=true;continue}
  if(a.date>today){partial=true;continue}
  if(a.date<from)continue
  allGarminDates.add(a.date)
  if(training.has(a.kind))garminDays.add(a.date)
  if(a.kind==='running')runningDates.add(a.date)
  if(!byKind.has(a.kind))byKind.set(a.kind,{kind:a.kind,label:labels[a.kind],count:0,seconds:0,dates:new Set()})
  const g=byKind.get(a.kind);g.count++;g.seconds+=a.durationSeconds;g.dates.add(a.date)
 }
 const groups=[...byKind.values()].map(({dates,...g})=>({...g,days:dates.size})).sort((a,b)=>b.seconds-a.seconds||a.kind.localeCompare(b.kind))
 const union=ggKnown?new Set([...ggDays,...garminDays]):null
 // Running can establish a running-day occurrence, not individual steps,
 // ground reaction force, or any ligament/tendon stress. GG jump/run
 // occurrences are combined by calendar date only, never added as sessions.
 const ggImpact=mechanical&&mechanical.status!=='unavailable'?new Set(mechanical.profiles.find(p=>p.key==='impact')?.recentDates||[]):null
 const impact=ggImpact?new Set([...ggImpact,...runningDates]):null
 const newRunDays=ggImpact?[...runningDates].filter(d=>!ggImpact.has(d)).length:null
 return {status:partial?'partial':'available',garminDays:garminDays.size,garminActivityDays:allGarminDates.size,ggDays:ggKnown?ggDays.size:null,combinedDays:union?.size??null,
  // Garmin on same calendar day could be another session. No exact matching.
  overlapDays:ggComplete?[...garminDays].filter(d=>ggDays.has(d)).length:null,
  garminOnlyDays:ggComplete?[...garminDays].filter(d=>!ggDays.has(d)).length:null,
  historyComplete:ggComplete,impactDays:impact?.size??null,impactRecentDays:impact?[...impact].filter(d=>d>=daysBefore(today,2)).length:null,newRunDays,garminRunDays:runningDates.size,groups}
}
