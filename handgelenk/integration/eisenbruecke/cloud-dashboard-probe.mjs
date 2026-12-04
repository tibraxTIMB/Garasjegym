// Project-admin dashboard diagnostic only. Exact server-held service key required.
// Ordinary authenticated user requests continue through the owner-only handler.
import {timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
export function createDashboardProbe({enabled,serviceKey,reader,pilotId,probe,now=Date.now}){
 let busy=false,last=-Infinity
 const send=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
 return async req=>{
  if(req.method!=='POST')return null
  const diagnostic=new URL(req.url).searchParams.get('diagnostic')==='garmin-read'
  const key=Buffer.from(req.headers.get('authorization')??''),expected=Buffer.from('Bearer '+serviceKey)
  const authorized=!!serviceKey&&key.length===expected.length&&timingSafeEqual(key,expected)
  if(!authorized)return diagnostic?send(403,{status:'forbidden'}):null
  if(!enabled||!reader||!/^[1-9][0-9]{0,19}$/.test(pilotId??''))return send(503,{status:'disabled',mode:'read-only',writes:0})
  if(busy||now()-last<30000)return send(429,{status:'try-later',mode:'read-only',writes:0})
  busy=true;last=now()
  try{
   const r=await probe({reader,activityId:pilotId})
   return send(200,{status:r.status,mode:'read-only',sensorRecords:r.sensorRecords,nativeSets:r.nativeSets,writes:0})
  }catch{return send(422,{status:'garmin-read-failed',mode:'read-only',writes:0})}
  finally{busy=false}
 }
}
