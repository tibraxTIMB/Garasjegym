// Trusted server adapter; optimistic compare-and-swap protects across edge isolates.
// No browser can access this RPC. No live credentials or deployment in the candidate.
export function createDualwerkPgStore(client){
 if(typeof client?.rpc!=='function')throw Error('Trusted server required');
 const rpc=async body=>{const {data,error}=await client.rpc('gg_watch_dualwerk_query',{p_request:body});if(error)throw Object.assign(Error('Samkøyrd trening ikkje tilgjengeleg'),{status:503});return data};
 return {async mutate(member,fn,device=null){
  const scope={member,...(device?{device:device.id,tokenHash:device.tokenHash}:{})};
  for(let i=0;i<4;i++){
   const prior=await rpc({op:'read',...scope});
   if(!prior||!Number.isSafeInteger(prior.version))throw Object.assign(Error('Invalid relay scope'),{status:403});
   const {row,value}=fn(prior.row?structuredClone(prior.row):null);
   // Read-only requests are allowed to return without a needless write.
   if(JSON.stringify(row)===JSON.stringify(prior.row))return value;
   if(await rpc({op:'cas',...scope,version:prior.version,row})===true)return value;
  }
  throw Object.assign(Error('Økta vart oppdatert. Prøv att.'),{status:409});
 }};
}
