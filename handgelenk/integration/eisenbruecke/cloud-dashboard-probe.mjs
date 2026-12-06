// Project-admin dashboard diagnostic only. Exact server-held default secret or legacy service key required.
// Ordinary authenticated user requests continue through the owner-only handler.
import {timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
export function createDashboardProbe({enabled,serviceKey,secretKey='',reader,pilotId,probe,now=Date.now}){
 let busy=false,last=-Infinity
 const send=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
 return async req=>{
  if(req.method!=='POST')return null
  const diagnostic=new URL(req.url).searchParams.get('diagnostic')==='garmin-read'
  const key=Buffer.from(req.headers.get('authorization')??''),expected=Buffer.from('Bearer '+serviceKey)
  const apiKey=Buffer.from(req.headers.get('apikey')??''),expectedSecret=Buffer.from(secretKey)
  const authorized=(!!serviceKey&&key.length===expected.length&&timingSafeEqual(key,expected))||(/^sb_secret_/.test(secretKey)&&apiKey.length===expectedSecret.length&&timingSafeEqual(apiKey,expectedSecret))
  if(!authorized)return diagnostic?send(403,{status:'forbidden'}):null
  if(!enabled||!reader||!/^[1-9][0-9]{0,19}$/.test(pilotId??''))return send(503,{status:'disabled',mode:'read-only',writes:0})
  if(busy||now()-last<30000)return send(429,{status:'try-later',mode:'read-only',writes:0})
  busy=true;last=now()
  try{
   const r=await probe({reader,activityId:pilotId})
   return send(200,{status:r.status,mode:'read-only',sensorRecords:r.sensorRecords,nativeSets:r.nativeSets,writes:0})
  }catch(e){
   const status=e?.garminStatus;
   const stage=['authentication','activity','download','archive'].includes(e?.garminStage)?e.garminStage:'validation';
   // Never return upstream bodies, tokens, identifiers or exception messages.
   const transient=Number.isInteger(status)&&status>=500&&status<=599;
   return send(transient?503:422,{status:transient?'garmin-upstream-unavailable':'garmin-read-failed',stage,...(Number.isInteger(status)&&status>=400&&status<=599?{upstreamStatus:status}:{}),mode:'read-only',writes:0});
  }
  finally{busy=false}
 }
}
