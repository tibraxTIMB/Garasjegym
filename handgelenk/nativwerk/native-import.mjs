// N10: read-only native result reconciliation. No database or Garmin mutation.
import {createHash} from 'node:crypto'
import {scanFit} from '../integration/eisenbruecke/b19-fit.mjs'
import {inspectNativeRows} from './native-readback.mjs'
import {prepareNativeWatchPlan} from './watch-plan-fit.mjs'
const epoch=631065600
const validId=id=>typeof id==='string'&&/^[1-9][0-9]{0,19}$/.test(id)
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
 if(existing.some(x=>x.ownerId===binding.ownerId&&(x.activityId===binding.activityId||x.attemptId===binding.attemptId)))return {status:'already-linked-or-conflict',writes:0}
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
 // A shortened recording is acceptable only as an exact exercise prefix.
 // Keep all structural/timing checks; never fabricate the omitted suffix.
 if(!audit.active.length||audit.active.length>planned.length||audit.differences.some(d=>d!=='set-count'&&!/^set-\d+-(reps|kg)$/.test(d)))return stop('exercise-sequence-or-timing-mismatch')
 const performed=[]
 for(let i=0;i<audit.active.length;i++){
  const a=audit.active[i],p=planned[i]
  if(!whole(a.reps,1,2000)||(a.kg!==null&&(!Number.isFinite(a.kg)||a.kg<0||a.kg>1000))||
   a.start===null||!Number.isFinite(a.durationSeconds)||a.durationSeconds<=0||
   a.start<start||a.start+a.durationSeconds>start+elapsed/1000+1)return stop('missing-or-invalid-performed-set')
  performed.push({exerciseId:p.exerciseId,reps:a.reps,loadKg:a.kg,offsetSeconds:a.start-start,durationSeconds:a.durationSeconds})
 }
 return {status:'native-import-preview',writes:0,ownerId:binding.ownerId,activityId:binding.activityId,attemptId:binding.attemptId,planId:binding.planId,
  workoutDate:binding.workoutDate,wodId:watchPlan.wodId,level:watchPlan.level,startedAtEpoch:start+epoch,elapsedSeconds:elapsed/1000,timerSeconds:timer/1000,
  heartRateRecords:audit.heartRateRecords,performed,plannedSetCount:planned.length,performedSetCount:performed.length,partial:performed.length<planned.length,unknownLoadCount:performed.filter(s=>s.loadKg===null).length,planDifferences:audit.differences}
}
export async function prepareNativeImport({reader,binding,watchPlan,existing}){
 if(!validId(binding?.activityId)||binding.selectionConfirmed!==true)return stop('trusted-selection-required')
 if(Array.isArray(existing)&&existing.some(x=>x.ownerId===binding.ownerId&&(x.activityId===binding.activityId||x.attemptId===binding.attemptId)))return {status:'already-linked-or-conflict',writes:0}
 const detail=await reader.get(binding.activityId)
 if(String(detail?.activityId)!==binding.activityId)return stop('activity-identity-mismatch')
 const bytes=await reader.downloadOriginal(binding.activityId)
 const preview=previewNativeImport({binding,watchPlan,existing,rows:scanFit(bytes,{readOnly:true})})
 if(preview.status!=='native-import-preview')return preview
 return {...preview,originalSHA256:createHash('sha256').update(bytes).digest('hex')}
}
