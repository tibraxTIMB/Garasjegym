// Trusted server adapter only; no public import endpoint, no Garmin write.
export function createNativePgRepository({client}){
 if(typeof client?.rpc!=='function')throw Error('Trusted service RPC required')
 async function rpc(name,p_request){
  const {data,error}=await client.rpc(name,{p_request})
  if(error)throw Error('Native persistence unavailable')
  return data
 }
 return {
  loadReceipt:(owner,attemptId)=>rpc('gg_watch_native_receipt',{op:'load',member:owner,attemptId}),
  getExistingLinks:ownerId=>rpc('gg_watch_native_result',{op:'links',ownerId}),
  saveNativeWorkoutAtomic:request=>rpc('gg_watch_native_result',{...request,op:'save'})
 }
}
