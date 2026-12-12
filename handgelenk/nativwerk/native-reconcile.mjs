// N11C: orchestrate an owner-scoped, read-only reconciliation.
import {findNativeCandidates} from './native-launch.mjs'
import {prepareNativeImport} from './native-import.mjs'
const validId=id=>typeof id==='string'&&/^[1-9][0-9]{0,19}$/.test(id)
const stop=(status,reason)=>({status,reason,writes:0,autoImport:false})
const stamp=a=>{
 const s=a?.startTimeGMT??a?.summaryDTO?.startTimeGMT
 return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(s)?Date.parse(s.replace(' ','T')+(/(?:Z|[+-]\d\d:\d\d)$/.test(s)?'':'Z'))/1000:NaN
}
const type=a=>a?.activityType?.typeKey??a?.activityTypeDTO?.typeKey
const name=a=>a?.activityName??a?.summaryDTO?.activityName
const safeId=v=>typeof v==='string'?v:Number.isSafeInteger(v)?String(v):''
/** All dependencies are trusted server adapters, never request-body data.
 * loadReceipt must enforce owner scoping; readerForOwner must use only that owner's
 * verified Garmin account binding, not a shared Personal API key.
 * getExistingLinks must include older HANDGELENK results where identities are known.
 */
export function createNativeReconciler({loadReceipt,readerForOwner,getExistingLinks,enabled=false}={}){
 return async function reconcile({verifiedOwnerId,attemptId,selectedActivityId=null,selectionConfirmed=false}={}){
  if(enabled!==true)return stop('disabled','feature-gate')
  if(typeof verifiedOwnerId!=='string'||!verifiedOwnerId||typeof attemptId!=='string'||!/^[a-f0-9]{32}-[0-9]{9,10}$/.test(attemptId))return stop('review-required','invalid-request')
  if(selectedActivityId!==null&&(!validId(selectedActivityId)||selectionConfirmed!==true))return stop('review-required','explicit-selection-required')
  const receipt=await loadReceipt(verifiedOwnerId,attemptId)
  if(!receipt||receipt.ownerId!==verifiedOwnerId||receipt.attemptId!==attemptId||receipt.plan?.planId!==receipt.planId)return stop('review-required','receipt-unavailable')
  const validation=findNativeCandidates(receipt,[],{verifiedDeviceId:receipt.deviceId})
  if(validation.status!=='not-found')return stop('review-required','invalid-receipt')
  const existing=await getExistingLinks(verifiedOwnerId)
  if(!Array.isArray(existing)||existing.some(x=>x?.ownerId!==verifiedOwnerId))return stop('review-required','invalid-link-scope')
  if(existing.some(x=>x.attemptId===attemptId))return stop('already-linked','existing-attempt')
  const reader=await readerForOwner(verifiedOwnerId)
  if(!reader)return stop('review-required','garmin-account-not-bound')
  let activities
  try{activities=await reader.list({startedAtEpoch:receipt.launchEpoch})}
  catch{return stop('review-required','garmin-activity-list-unavailable')}
  if(!Array.isArray(activities)||activities.length>500)return stop('review-required','invalid-activity-list')
  const linked=new Set(existing.map(x=>x.activityId))
  const plausible=new Map()
  for(const a of activities){
   const id=safeId(a?.activityId),start=stamp(a)
   if(!validId(id)||linked.has(id)||type(a)!=='strength_training'||start<receipt.launchEpoch-5||start>receipt.launchEpoch+600||!Number.isFinite(start))continue
   const candidate={activityId:id,name:typeof name(a)==='string'?name(a).slice(0,120):'',startedAtEpoch:start,exactWorkoutName:name(a)===receipt.workoutName}
   // Conflicting duplicate upstream metadata is not a unique candidate.
   if(plausible.has(id)&&JSON.stringify(plausible.get(id))!==JSON.stringify(candidate))return stop('review-required','conflicting-activity-metadata')
   plausible.set(id,candidate)
  }
  const candidates=[...plausible.values()].sort((a,b)=>Number(b.exactWorkoutName)-Number(a.exactWorkoutName)||a.startedAtEpoch-b.startedAtEpoch||a.activityId.localeCompare(b.activityId))
  if(selectedActivityId===null){
   const exact=candidates.filter(c=>c.exactWorkoutName)
   return {status:!candidates.length?'awaiting-garmin-sync':candidates.length>1?'ambiguous':exact.length===1?'candidate-review':'renamed-candidate-review',candidates,writes:0,autoImport:false}
  }
  if(!plausible.has(selectedActivityId))return stop('review-required','selection-no-longer-eligible')
  const binding={ownerId:verifiedOwnerId,activityId:selectedActivityId,attemptId,planId:receipt.planId,selectionConfirmed:true,launchEpoch:receipt.launchEpoch,workoutDate:receipt.workoutDate,restSeconds:receipt.restSeconds}
  const preview=await prepareNativeImport({reader,binding,watchPlan:receipt.plan,existing})
  return {...preview,autoImport:false}
 }
}
