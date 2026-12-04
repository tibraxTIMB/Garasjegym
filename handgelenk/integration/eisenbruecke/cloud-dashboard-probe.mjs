// Project-admin dashboard diagnostic only. Exact server-held service key required;
// no role claims decoded from unverified tokens, no activity data or secret returned.
import {timingSafeEqual} from 'node:crypto'
import {Buffer} from 'node:buffer'
export function createDashboardProbe({enabled,serviceKey,reader,pilotId,probe}){
 let used=false
 const send=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}})
 return async req=>{
  if(req.method!=='POST'||new URL(req.url).searchParams.get('diagnostic')!=='garmin-read')return null
  const key=req.headers.get('authorization')??'',expected='Bearer '+serviceKey
  if(!serviceKey||key.length!==expected.length||!timingSafeEqual(Buffer.from(key),Buffer.from(expected)))return send(403,{status:'forbidden'})
  if(!enabled||!reader||!/^[1-9][0-9]{0,19}$/.test(pilotId??''))return send(503,{status:'disabled'})
  if(used)return send(429,{status:'try-later'})
  used=true
  try{
   const r=await probe({reader,activityId:pilotId})
   return send(200,{status:r.status,mode:'read-only',sensorRecords:r.sensorRecords,nativeSets:r.nativeSets,writes:0})
  }catch{return send(422,{status:'garmin-read-failed',mode:'read-only',writes:0})}
 }
}
