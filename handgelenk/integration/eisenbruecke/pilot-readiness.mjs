// B11: official read-only readiness check for a single measured watch job.
// No unofficial authentication, write, import or activity deletion.
import {validateJob,matchActivity,fingerprint} from './e03-e06-sync.mjs'
const validNum=n=>typeof n==='number'&&Number.isFinite(n)
export async function inspectPilot({reader,job}){
 validateJob(job)
 if(job.identitySource!=='watch')return {status:'needs-watch-identity'}
 const found=matchActivity(job,await reader.list(job))
 if(found.status!=='matched')return {status:found.status}
 const detail=await reader.get(found.activityId)
 if(matchActivity(job,[detail]).status!=='matched'||String(detail?.activityId)!==found.activityId)return {status:'activity-changed'}
 const summary=detail.summaryDTO??detail
 if(!validNum(summary.elapsedDuration)||summary.elapsedDuration<job.timerSeconds-10||summary.elapsedDuration>86400)return {status:'missing-elapsed-time'}
 const baselineKeys=['duration','elapsedDuration','averageHR','maxHR','calories','trainingEffect','anaerobicTrainingEffect','activityTrainingLoad']
 if(baselineKeys.some(key=>!validNum(summary[key])))return {status:'incomplete-baseline'}
 const measured=job.sets.map(s=>s.timing)
 if(measured.some(t=>!Number.isInteger(t?.offset_seconds)||!Number.isInteger(t?.duration_seconds)||t.offset_seconds<0||t.duration_seconds<1||t.duration_seconds>3600))return {status:'needs-measured-set-timing'}
 let end=0
 for(const t of [...measured].sort((a,b)=>a.offset_seconds-b.offset_seconds)){
  if(t.offset_seconds<end||t.offset_seconds+t.duration_seconds>summary.elapsedDuration+1)return {status:'invalid-set-timing'}
  end=t.offset_seconds+t.duration_seconds
 }
 return {status:'ready-for-manual-pilot-review',activityId:found.activityId,sets:job.sets.length,jobDigest:fingerprint(job),baselineDigest:fingerprint(detail)}
}
