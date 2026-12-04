// N11A: receipt-assisted search only; no automatic binding or import.
export function findNativeCandidates(receipt,activities,{verifiedDeviceId}={}){
 const out=(status,candidates=[])=>({status,candidates,autoImport:false,writes:0})
 if(!receipt||receipt.version!==1||receipt.state!=='launch-intent'||!verifiedDeviceId||receipt.deviceId!==verifiedDeviceId||!/^[a-f0-9]{32}$/.test(receipt.planId??'')||!Number.isInteger(receipt.launchEpoch)||receipt.launchEpoch<946684800||receipt.launchEpoch>4102444800||receipt.attemptId!==receipt.planId+'-'+receipt.launchEpoch||receipt.workoutName!=='GG '+receipt.planId.slice(0,12)||!Array.isArray(activities))return out('invalid-receipt')
 const ids=new Set()
 for(const a of activities){
  const id=String(a?.activityId??''),name=a?.activityName??a?.summaryDTO?.activityName,type=a?.activityType?.typeKey??a?.activityTypeDTO?.typeKey
  const raw=a?.startTimeGMT??a?.summaryDTO?.startTimeGMT
  const time=typeof raw==='string'&&/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}/.test(raw)?Date.parse(raw.replace(' ','T')+(/(?:Z|[+-]\d\d:\d\d)$/.test(raw)?'':'Z'))/1000:NaN
  if(/^[1-9][0-9]{0,19}$/.test(id)&&name===receipt.workoutName&&type==='strength_training'&&time>=receipt.launchEpoch-5&&time<=receipt.launchEpoch+600)ids.add(id)
 }
 return out(ids.size===0?'not-found':ids.size===1?'candidate-review':'ambiguous',[...ids])
}
