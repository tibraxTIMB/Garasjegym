// B19I: an explicitly approved in-place pilot must have independent official
// read evidence and an immutable local original FIT backup. Never imports/deletes.
import {createHash} from 'node:crypto'
import {openSync,writeFileSync,fsyncSync,closeSync,readFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {inspectPilot} from './pilot-readiness.mjs'
import {buildFitCandidate,mapMeasuredSets} from './b19-fit.mjs'
import {fingerprint,measuredAssignments} from './e03-e06-sync.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
export function createPilotSafetyGate({reader,backupRoot}){
 if(!reader||typeof reader.downloadOriginal!=='function'||typeof backupRoot!=='string'||!backupRoot)throw Error('Official reader and private backup location required')
 return async({job,activityId,expected,before,assignments})=>{
  const checked=await inspectPilot({reader,job})
  if(checked.status!=='ready-for-manual-pilot-review'||checked.activityId!==String(activityId)||checked.jobDigest!==fingerprint(job))throw Error('Official activity evidence mismatch')
  const sorted=mapMeasuredSets(job)
  // Explicit user approval is not a substitute for measured set evidence.
  const measured=measuredAssignments(job,{exerciseSets:[]})
  if(!measured||sorted.length!==job.sets.length||!Array.isArray(assignments)||assignments.length!==sorted.length)throw Error('Measured timing required')
  const active=expected?.exerciseSets?.filter(s=>s.setType==='ACTIVE')
  if(!Array.isArray(active)||active.length!==sorted.length)throw Error('Wrong set count')
  for(let i=0;i<sorted.length;i++){
   const s=sorted[i],a=active[i],stamp=Date.parse(a.startTime+(/(?:Z|[+-]\d\d:\d\d)$/.test(a.startTime)?'':'Z'))/1000
   if(stamp!==job.startedAtEpoch+s.start||a.duration!==s.duration||a.repetitionCount!==s.reps||a.weight!==(s.kg==null?null:Math.round(s.kg*1000)))throw Error('Proposal differs from measured sets')
  }
  const original=await reader.downloadOriginal(activityId),sha=hash(original)
  // Reuse the proven candidate validator: exact watch summary, FIT session
  // identity, sensor series, mapping and measured timeline. Never upload it.
  const {report}=buildFitCandidate(original,job,{expectedOriginalSHA256:sha})
  if(report.activeSets!==active.length||before?.summary?.activityId!==String(activityId))throw Error('Backup activity mismatch')
  mkdirSync(backupRoot,{recursive:true,mode:0o700})
  const file=join(backupRoot,String(activityId)+'-'+sha+'.fit')
  let fd
  try{fd=openSync(file,'wx',0o600);writeFileSync(fd,original);fsyncSync(fd)}catch(e){if(e.code!=='EEXIST')throw e;if(hash(readFileSync(file))!==sha)throw Error('Existing backup differs')}finally{if(fd!==undefined)closeSync(fd)}
  if(hash(readFileSync(file))!==sha)throw Error('Backup integrity failed')
  return {originalSHA256:sha,baselineDigest:checked.baselineDigest,candidateSHA256:report.candidateSHA256}
 }
}
