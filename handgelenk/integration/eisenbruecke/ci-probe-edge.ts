import {verifyProbeToken,safeFailure} from './ci-probe-auth.mjs'
import {createPersonalReader} from './personal-reader.mjs'
import {probeActivity} from './cloud-probe.mjs'
const exactCommit='__DEPLOY_SHA__'
const deadline=__DEPLOY_DEADLINE__
let busy=false,used=false
Deno.serve(async(req:Request)=>{
 const reply=(status:number,body:object)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}})
 if(req.method!=='POST'||Date.now()>deadline)return reply(403,{status:'closed'})
 const auth=req.headers.get('authorization')??''
 if(!auth.startsWith('Bearer ')||!await verifyProbeToken(auth.slice(7),exactCommit))return reply(403,{status:'forbidden'})
 if(used||busy)return reply(429,{status:'already-run'})
 const key=Deno.env.get('GG_GARMIN_PERSONAL_KEY'),id=Deno.env.get('GG_GARMIN_CLOUD_PILOT_ID')
 if(Deno.env.get('GG_GARMIN_CLOUD_ENABLED')!=='true'||!key||!id)return reply(503,{status:'disabled'})
 used=true;busy=true
 try{
  const r=await probeActivity({reader:createPersonalReader({apiKey:key}),activityId:id})
  return reply(200,{status:'official-read-verified',writes:0})
 }catch(e){return reply(422,safeFailure(e))}
 finally{busy=false}
})
