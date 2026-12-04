// C01-C06: separate, single-owner, read-only cloud boundary.
// No Garmin write/import/delete methods, no incoming key, no persisted fitness data.
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const MAX=128*1024
export function createCloudHandler({enabled=false,owner,origin,pilotId,authenticate,reader,probe,prepare}){
 let busy=false,lastStart=0
 return async(req)=>{
  const requestOrigin=req.headers.get('origin')
  const headers={'Cache-Control':'no-store','Content-Type':'application/json','Vary':'Origin'}
  if(requestOrigin===origin&&origin)headers['Access-Control-Allow-Origin']=origin
  const send=(status,body)=>new Response(JSON.stringify(body),{status,headers})
  if(!origin||requestOrigin!==origin)return send(403,{status:'forbidden'})
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}})
  if(req.method!=='POST')return send(405,{status:'method-not-allowed'})
  if(!enabled||!UUID.test(owner??'')||!reader)return send(503,{status:'disabled'})
  const auth=req.headers.get('authorization')??''
  if(!/^Bearer [A-Za-z0-9._-]{20,4096}$/.test(auth))return send(401,{status:'unauthorized'})
  let user
  try{user=await authenticate(auth.slice(7))}catch{return send(401,{status:'unauthorized'})}
  if(!user||user.id!==owner||user.is_anonymous===true)return send(403,{status:'forbidden'})
  if(!/^application\/json(?:;|$)/i.test(req.headers.get('content-type')??''))return send(415,{status:'invalid-content-type'})
  if(Number(req.headers.get('content-length'))>MAX)return send(413,{status:'too-large'})
  let body
  try{
   const stream=req.body?.getReader();if(!stream)return send(400,{status:'invalid-request'})
   const parts=[];let n=0
   try{while(true){const {value,done}=await stream.read();if(done)break;n+=value.length;if(n>MAX){await stream.cancel();return send(413,{status:'too-large'})}parts.push(value)}}finally{stream.releaseLock()}
   const raw=new Uint8Array(n);let pos=0;for(const part of parts){raw.set(part,pos);pos+=part.length}
   body=JSON.parse(new TextDecoder().decode(raw))
  }catch{return send(400,{status:'invalid-request'})}
  if(!body||typeof body!=='object'||Array.isArray(body))return send(400,{status:'invalid-request'})
  if(body.action==='status'&&Object.keys(body).length===1)return send(200,{status:'configured',mode:'read-only',writes:0})
  if(body.action==='probe'){
   if(Object.keys(body).length!==1||!/^[1-9][0-9]{0,19}$/.test(pilotId??''))return send(400,{status:'pilot-not-configured'})
  }else if(body.action==='prepare'){
   if(Object.keys(body).some(k=>!['action','job'].includes(k))||body.job?.owner!==owner)return send(403,{status:'forbidden'})
  }else return send(400,{status:'invalid-action'})
  // Per-isolate throttle only, not a distributed rate limit. No scheduler.
  if(busy||Date.now()-lastStart<5000)return send(429,{status:'try-later'})
  busy=true;lastStart=Date.now()
  try{
   if(body.action==='probe'){
    const r=await probe({reader,activityId:pilotId})
    return send(200,{status:r.status,mode:'read-only',writes:0,activityId:r.activityId,sensorRecords:r.sensorRecords,nativeSets:r.nativeSets,originalSHA256:r.originalSHA256})
   }
   const r=await prepare({reader,job:body.job,downloadOriginal:id=>reader.downloadOriginal(id)})
   if(r.status!=='local-review-required')return send(200,{status:r.status,mode:'read-only',writes:0})
   // Deliberately do not return FIT bytes, raw samples or keys to the browser.
   return send(200,{status:'cloud-candidate-verified',mode:'read-only',writes:0,activityId:r.activityId,activeSets:r.report.activeSets,restSets:r.report.restSets,repetitions:r.report.repetitions,originalSHA256:r.report.originalSHA256,candidateSHA256:r.report.candidateSHA256})
  }catch{return send(422,{status:'validation-or-upstream-error',mode:'read-only',writes:0})}
  finally{busy=false}
 }
}
