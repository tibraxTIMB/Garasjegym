// E03–E06: pure, fail-closed enrichment of an EXISTING activity. No import/create/delete.
import {createHash} from 'node:crypto'
const fail=m=>{throw Error(m)}
const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x
export const fingerprint=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex')
const clone=x=>JSON.parse(JSON.stringify(x))
const idOf=a=>String(a?.activityId??'')
const stamp=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(s)?Date.parse(s.replace(' ','T')+(/(?:Z|[+-]\d\d:\d\d)$/.test(s)?'':'Z')):NaN
const typeOf=a=>a?.activityType?.typeKey??a?.activityTypeDTO?.typeKey
const nameOf=a=>a?.activityName??a?.summaryDTO?.activityName
const startOf=a=>stamp(a?.startTimeGMT??a?.summaryDTO?.startTimeGMT)
const durationOf=a=>a?.duration??a?.summaryDTO?.duration
const validId=id=>/^[1-9]\d{0,19}$/.test(String(id))
export function validateJob(job){
 if(job?.schemaVersion!==1||!job.logId||!job.title||job.source!=='handgelenk'||job.individual!==true||!whole(job.startedAtEpoch,946684800,4102444800)||!Number.isFinite(job.timerSeconds)||job.timerSeconds<=0||job.timerSeconds>86400||!Array.isArray(job.sets)||!job.sets.length||job.sets.length>240)fail('Missing confirmed workout identity or measured individual sets')
 if(new Set(job.sets.map(s=>s.setId)).size!==job.sets.length)fail('Duplicate GG sets')
 for(const s of job.sets){
  if(!s.setId||!s.exerciseId||!whole(s.reps,1,2000)||s.kg!=null&&(!Number.isFinite(s.kg)||s.kg<0||s.kg>1000||Math.abs(s.kg*1000-Math.round(s.kg*1000))>1e-7)||!s.fitCategory||!s.fitSubtype)fail('Invalid performed set')
 }
 return job
}
// E03. No "closest match". Only one candidate, exact title and narrow start/timer tolerances.
// Explicitly named generic training may be found, but cannot be silently converted to strength.
export function matchActivity(job,activities){
 validateJob(job)
 const matches=activities.filter(a=>validId(idOf(a))&&nameOf(a)==='GG '+job.title&&Math.abs(startOf(a)/1000-job.startedAtEpoch)<=15&&Number.isFinite(durationOf(a))&&Math.abs(durationOf(a)-job.timerSeconds)<=10)
 const unique=[...new Map(matches.map(a=>[idOf(a),a])).values()]
 if(unique.length!==1)return {status:unique.length?'ambiguous':'not-found',candidates:unique.map(idOf)}
 const a=unique[0]
 return {status:typeOf(a)==='strength_training'?'matched':'needs-strength-type',activityId:idOf(a)}
}
const wireKey=s=>s.replace(/([a-z0-9])([A-Z])/g,'$1_$2').replace(/([A-Z])([A-Z][a-z])/g,'$1_$2').toUpperCase()
export function resolveWireExercise(s,catalogue){
 const category=wireKey(s.fitCategory),name=wireKey(s.fitSubtype)
 if(!Array.isArray(catalogue?.[category])||!catalogue[category].includes(name))fail('Garmin Connect catalogue has no verified name: '+category+'/'+name)
 return {category,name}
}
const timing=s=>({startTime:s.startTime,duration:s.duration,setType:s.setType,messageIndex:s.messageIndex??null})
const metrics=a=>{
 const d=a?.summaryDTO??a
 return {activityId:idOf(a),name:nameOf(a),type:typeOf(a),start:startOf(a),duration:durationOf(a),elapsed:d.elapsedDuration??null,averageHR:d.averageHR??null,maxHR:d.maxHR??null,calories:d.calories??null,minHR:d.minHR??null,trainingEffect:d.trainingEffect??null,anaerobicTrainingEffect:d.anaerobicTrainingEffect??null,activityTrainingLoad:d.activityTrainingLoad??null,bmrCalories:d.bmrCalories??null,moderateIntensityMinutes:d.moderateIntensityMinutes??null,vigorousIntensityMinutes:d.vigorousIntensityMinutes??null,steps:d.steps??null,differenceBodyBattery:d.differenceBodyBattery??null}
}
export function protectedEvidence(activity,details){
 if(!activity||!validId(idOf(activity))||!Number.isFinite(startOf(activity))||!Number.isFinite(durationOf(activity)))fail('Missing activity evidence')
 // A real series is required before claiming preservation. Use both samples and metric definitions.
 if(!Array.isArray(details?.activityDetailMetrics)||!details.activityDetailMetrics.length||!Array.isArray(details?.metricDescriptors)||!details.metricDescriptors.length||!details.metricDescriptors.some(d=>/heart.?rate|heart_rate/i.test(String(d.key??d.metricKey??d.name??''))))fail('Cannot verify heart-rate time series')
 return {summary:metrics(activity),series:fingerprint([details.metricDescriptors,details.activityDetailMetrics])}
}
// E04: preserve the entire original native structure and times. The GG result groups sets
// by exercise, not chronology, so a user must confirm the one-to-one correspondence.
// No native slots -> block rather than fabricate timestamps. No silent dropping of rests.
export function buildEnrichment(job,activityId,original,catalogue,assignments,nativeElapsed=job.timerSeconds){
 validateJob(job)
 if(!validId(activityId)||!Array.isArray(original?.exerciseSets)||!Array.isArray(assignments))fail('Missing native sets or confirmed assignment')
 if(original.activityId!=null&&String(original.activityId)!==String(activityId))fail('Wrong activity payload')
 const elapsed=Number.isFinite(nativeElapsed)&&nativeElapsed>=job.timerSeconds-10&&nativeElapsed<=86400?nativeElapsed:job.timerSeconds
 const active=original.exerciseSets.map((s,i)=>({s,i})).filter(x=>x.s.setType==='ACTIVE')
 // A recording with NO native sets can be enriched only with explicitly confirmed measured timings.
 if(original.exerciseSets.length===0){
  if(assignments.length!==job.sets.length)fail('Exact set timings required')
  const map=new Map(job.sets.map(s=>[s.setId,s])),seen=new Set(),next=clone(original),aid=Number(activityId)
  if(!Number.isSafeInteger(aid))fail('Unsupported activity ID')
  let lastEnd=0
  next.activityId=aid
  next.exerciseSets=assignments.map((a,i)=>{
   const s=map.get(a.setId)
   if(!s||seen.has(a.setId)||a.timingConfirmed!==true||!whole(a.offsetSeconds,0,86400)||!whole(a.durationSeconds,1,86400)||a.offsetSeconds<lastEnd||a.offsetSeconds+a.durationSeconds>elapsed+1)fail('Missing, overlapping or out-of-session measured set times')
   seen.add(a.setId);lastEnd=a.offsetSeconds+a.durationSeconds
   const e=resolveWireExercise(s,catalogue)
   return {activityId:aid,setType:'ACTIVE',startTime:new Date((job.startedAtEpoch+a.offsetSeconds)*1000).toISOString().replace(/Z$/,''),duration:a.durationSeconds,messageIndex:i,wktStepIndex:null,exercises:[{activityId:aid,...e}],repetitionCount:s.reps,weight:s.kg==null?null:Math.round(s.kg*1000)}
  })
  return next
 }
 if(active.length!==job.sets.length||assignments.length!==active.length)fail('Native set count differs; exact timing/order not established')
 const bySet=new Map(job.sets.map(s=>[s.setId,s]))
 const allowed=new Set(active.map(x=>x.i)),used=new Set(),usedSlots=new Set()
 const next=clone(original)
 const aid=Number(activityId)
 if(!Number.isSafeInteger(aid))fail('Unsupported activity ID')
 next.activityId=aid
 for(const a of assignments){
  const s=bySet.get(a?.setId),i=a?.slot
  if(!s||!allowed.has(i)||used.has(s.setId)||usedSlots.has(i))fail('Invalid or duplicate slot assignment')
  const old=next.exerciseSets[i]
  if(!Number.isFinite(stamp(old.startTime))||!Number.isFinite(old.duration)||old.duration<=0)fail('Native set timing missing')
  const start=stamp(old.startTime)/1000
  if(start<job.startedAtEpoch-15||start+old.duration>job.startedAtEpoch+elapsed+15)fail('Set outside plausible session')
  const e=resolveWireExercise(s,catalogue)
  // Preserve original set metadata and timing, including rest intervals.
  next.exerciseSets[i]={...old,activityId:aid,exercises:[{activityId:aid,...e}],repetitionCount:s.reps,weight:s.kg==null?null:Math.round(s.kg*1000)}
  used.add(s.setId);usedSlots.add(i)
 }
 return next
}
// E07: only exact, watch-measured timing from a single strength exercise is
// eligible for automatic assignment. No slot-count guessing or invented times.
export function measuredAssignments(job,original){
 if(job.identitySource!=='watch'||!Array.isArray(original?.exerciseSets)||!job.sets.every(s=>s.timing&&whole(s.timing.offset_seconds,0,86400)&&whole(s.timing.duration_seconds,1,3600))||new Set(job.sets.map(s=>s.exerciseId)).size!==1)return null
 const sorted=[...job.sets].sort((a,b)=>a.timing.offset_seconds-b.timing.offset_seconds)
 let end=0
 for(const s of sorted){if(s.timing.offset_seconds<end)return null;end=s.timing.offset_seconds+s.timing.duration_seconds;if(end>86400)return null}
 if(original.exerciseSets.length===0)return sorted.map(s=>({setId:s.setId,offsetSeconds:s.timing.offset_seconds,durationSeconds:s.timing.duration_seconds,timingConfirmed:true}))
 const active=original.exerciseSets.map((s,i)=>({s,i})).filter(x=>x.s.setType==='ACTIVE')
 if(active.length!==sorted.length)return null
 const used=new Set(),out=[]
 for(const set of sorted){
  const options=active.filter(({s})=>Math.abs(stamp(s.startTime)/1000-(job.startedAtEpoch+set.timing.offset_seconds))<=2&&Math.abs(s.duration-set.timing.duration_seconds)<=2)
  if(options.length!==1||used.has(options[0].i))return null
  used.add(options[0].i);out.push({slot:options[0].i,setId:set.setId})
 }
 return out
}
const performed=s=>({timing:timing(s),reps:s.repetitionCount??null,weight:s.weight??null,exercises:(s.exercises??[]).map(e=>({category:e.category??null,name:e.name??null}))})
export function setEvidence(payload){
 if(!Array.isArray(payload?.exerciseSets))fail('Missing Garmin set response')
 return payload.exerciseSets.map(performed)
}
// E05: compare persisted structured data and sensor evidence after PUT, not just HTTP status.
export function verifyEnrichment(expected,actual,before,after){
 return fingerprint(setEvidence(expected))===fingerprint(setEvidence(actual))&&fingerprint(before)===fingerprint(after)
}
// E06: a durable journal must reserve both GG log and Garmin activity. Never blindly retry a
// write with unknown outcome. Reconciliation performs only reads, and never creates a new activity.
export async function runEnrichment({job,transport,journal,assignments,approvedFingerprint=null,beforeWrite=null}){
 validateJob(job)
 const found=matchActivity(job,await transport.list(job))
 if(found.status!=='matched')return found
 const id=found.activityId
 const read=async()=>{const activity=await transport.get(id),details=await transport.details(id);if(idOf(activity)!==id||typeOf(activity)!=='strength_training')fail('Activity identity/type changed');return {activity,details,sets:await transport.sets(id)}}
 const prior=await journal.lookup(job.logId,id)
 if(prior){
  if(prior.logId!==job.logId||prior.activityId!==id)return {status:'conflict',activityId:id}
  const fresh=await read(),evidence=protectedEvidence(fresh.activity,fresh.details)
  if(prior.jobDigest!==fingerprint(job))return {status:'changed-result-review',activityId:id}
  const verified=verifyEnrichment(prior.expected,fresh.sets,prior.before,evidence)
  if(verified){await journal.finish(prior,'verified');return {status:'verified-existing',activityId:id}}
  return {status:'uncertain-or-edited',activityId:id}
 }
 const current=await read(),before=protectedEvidence(current.activity,current.details)
 if(matchActivity(job,[current.activity]).status!=='matched')return {status:'activity-changed',activityId:id}
 const automatic=!Array.isArray(assignments)?measuredAssignments(job,current.sets):null;
 if(automatic)assignments=automatic;
 if(!Array.isArray(assignments))return {status:'review-slots',activityId:id,slots:current.sets?.exerciseSets?.map((s,i)=>({slot:i,...performed(s)}))??[]}
 const expected=buildEnrichment(job,id,current.sets,transport.catalogue,assignments,before.summary.elapsed??job.timerSeconds)
 const approval=fingerprint({job,activityId:id,original:current.sets,expected,before})
 if(approvedFingerprint!==approval)return {status:'preview',activityId:id,approval,automatic:!!automatic,sets:setEvidence(expected)}
 // Re-read after review. Refuse a concurrent user edit. A durable reservation stores the backup
 // BEFORE the first write. The adapter must disable automatic HTTP write retries.
 const latest=await read()
 if(fingerprint(latest.sets)!==fingerprint(current.sets)||fingerprint(protectedEvidence(latest.activity,latest.details))!==fingerprint(before))return {status:'activity-changed',activityId:id}
 let backup=null
 if(beforeWrite){try{backup=await beforeWrite({job,activityId:id,expected,before,assignments})}catch{return {status:'pilot-safety-blocked',activityId:id}}}
 // Recheck after any slow original-download/backup step, before reservation.
 if(beforeWrite){const fresh=await read();if(fingerprint(fresh.sets)!==fingerprint(current.sets)||fingerprint(protectedEvidence(fresh.activity,fresh.details))!==fingerprint(before))return {status:'activity-changed',activityId:id}}
 const entry={logId:job.logId,activityId:id,jobDigest:fingerprint(job),original:current.sets,expected,before,approval,status:'pending',...(backup?{backup}:{})}
 if(!await journal.reserve(entry))return {status:'conflict',activityId:id}
 try{await transport.write(id,expected)}catch{return {status:'write-uncertain',activityId:id}}
 try{const saved=await read();if(!verifyEnrichment(expected,saved.sets,before,protectedEvidence(saved.activity,saved.details)))return {status:'verification-failed',activityId:id};await journal.finish(entry,'verified');return {status:'verified',activityId:id}}catch{return {status:'write-uncertain',activityId:id}}
}
