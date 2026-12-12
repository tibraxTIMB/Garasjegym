// N10: read-only native result reconciliation. No database or Garmin mutation.
import {createHash} from 'node:crypto'
import {scanOriginalFit} from '../integration/eisenbruecke/b19-fit.mjs'
import {inspectNativeRows} from './native-readback.mjs'
import {prepareNativeWatchPlan} from './watch-plan-fit.mjs'
const epoch=631065600
const validId=id=>typeof id==='string'&&/^[1-9][0-9]{0,19}$/.test(id)
// Some trusted Garmin/legacy adapters return safe integers; never coerce
// arrays, objects or unsafe numbers that may represent a different activity.
export function nativeActivityId(value){
 if(validId(value))return value
 return Number.isSafeInteger(value)&&value>0?String(value):null
}
const matchesExisting=(entry,binding)=>entry?.ownerId===binding.ownerId&&
 (nativeActivityId(entry.activityId)===binding.activityId||entry.attemptId===binding.attemptId)
const whole=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const read=(row,id,size)=>{
 const b=row.fields.get(id);if(!b||b.length!==size)return null
 const v=row.le?b.readUIntLE(0,size):b.readUIntBE(0,size)
 return v===2**(8*size)-1?null:v
}
const stop=reason=>({status:'review-required',reason,writes:0})
// Binding must come from a trusted, owner-scoped launch/selection record, not a
// caller's claimed owner. Explicit activity selection is required until hardware
// proves a unique durable workout identity in the recorded FIT.
export function previewNativeImport({binding,watchPlan,rows,existing=[]}){
 if(!binding||!validId(binding.activityId)||binding.selectionConfirmed!==true||
  typeof binding.ownerId!=='string'||!binding.ownerId||typeof binding.attemptId!=='string'||!binding.attemptId||
  !/^[a-f0-9]{32}$/.test(binding.planId??'')||binding.planId!==watchPlan?.planId||
  !whole(binding.launchEpoch,946684800,4102444800)||!/^\d{4}-\d{2}-\d{2}$/.test(binding.workoutDate??''))return stop('trusted-selection-required')
 if(!Array.isArray(existing))return stop('invalid-reconciliation-history')
 if(existing.some(x=>matchesExisting(x,binding)))return {status:'already-linked-or-conflict',writes:0}
 const prepared=prepareNativeWatchPlan(watchPlan,{createdFit:binding.launchEpoch-epoch,restSeconds:binding.restSeconds})
 if(prepared.status!=='native-preview-ready')return stop('unsupported-plan')
 const sessions=rows.filter(r=>!r.definition&&r.global===18)
 if(sessions.length!==1)return stop('single-session-required')
 const session=sessions[0],start=read(session,2,4),elapsed=read(session,7,4),timer=read(session,8,4)
 if(start===null||elapsed===null||timer===null||timer<=0||timer>elapsed||elapsed>86400000||
  start+epoch<binding.launchEpoch-5||start+epoch>binding.launchEpoch+600)return stop('launch-session-mismatch')
 const audit=inspectNativeRows(rows,prepared.plan)
 if(!['native-sets-match-plan','native-sets-present-review'].includes(audit.status))return stop(audit.status)
 const planned=prepared.plan.steps.filter(s=>s.kind==='set')
 if(audit.active.length!==planned.length||audit.differences.some(d=>!/^set-\d+-(reps|kg)$/.test(d)))return stop('exercise-sequence-or-timing-mismatch')
 const performed=[]
 for(let i=0;i<planned.length;i++){
  const a=audit.active[i],p=planned[i]
  if(!whole(a.reps,1,2000)||!Number.isFinite(a.kg)||a.kg<0||a.kg>1000||
   a.start===null||!Number.isFinite(a.durationSeconds)||a.durationSeconds<=0||
   a.start<start||a.start+a.durationSeconds>start+elapsed/1000+1)return stop('missing-or-invalid-performed-set')
  performed.push({exerciseId:p.exerciseId,reps:a.reps,loadKg:a.kg,offsetSeconds:a.start-start,durationSeconds:a.durationSeconds})
 }
 return {status:'native-import-preview',writes:0,ownerId:binding.ownerId,activityId:binding.activityId,attemptId:binding.attemptId,planId:binding.planId,
  workoutDate:binding.workoutDate,wodId:watchPlan.wodId,level:watchPlan.level,startedAtEpoch:start+epoch,elapsedSeconds:elapsed/1000,timerSeconds:timer/1000,
  heartRateRecords:audit.heartRateRecords,performed,planDifferences:audit.differences}
}
export async function prepareNativeImport({reader,binding,watchPlan,existing}){
 if(!validId(binding?.activityId)||binding.selectionConfirmed!==true)return stop('trusted-selection-required')
 if(Array.isArray(existing)&&existing.some(x=>matchesExisting(x,binding)))return {status:'already-linked-or-conflict',writes:0}
 let detail
 try{detail=await reader.get(binding.activityId)}catch{return stop('garmin-activity-detail-unavailable')}
 if(nativeActivityId(detail?.activityId)!==binding.activityId)return stop('activity-identity-mismatch')
 let bytes,rows
 try{
  bytes=await reader.downloadOriginal(binding.activityId)
  rows=scanOriginalFit(bytes)
 }catch{return stop('original-fit-unavailable-or-unsupported')}
 const ids=rows.filter(r=>!r.definition&&r.global===0)
 if(ids.length!==1||read(ids[0],0,1)!==4)return stop('original-not-activity-fit')
 const preview=previewNativeImport({binding,watchPlan,existing,rows})
 if(preview.status!=='native-import-preview')return preview
 return {...preview,originalSHA256:createHash('sha256').update(bytes).digest('hex')}
}
