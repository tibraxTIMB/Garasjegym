// N09: opt-in authenticated binary workout delivery, not an activity upload.
import {encodeWorkout} from './workout-fit.mjs'
import {prepareNativeWatchPlan} from './watch-plan-fit.mjs'
const fail=(status)=>new Response(null,{status,headers:{'Cache-Control':'private, no-store'}})
export function createNativeDownloadHandler({bridge,enabled=false,clock=Date.now}={}){
 return async req=>{
  if(enabled!==true)return fail(503)
  if(req.method!=='GET')return fail(405)
  const auth=req.headers.get('Authorization')||''
  if(!/^Bearer [A-Za-z0-9_-]{43}$/.test(auth))return fail(401)
  const q=new URL(req.url).searchParams
  const names=['planId','day','level','variant','offset','restSeconds']
  if([...q.keys()].some(k=>!names.includes(k))||names.some(k=>q.getAll(k).length!==1))return fail(400)
  const planId=q.get('planId'),day=q.get('day'),level=q.get('level'),variant=q.get('variant'),offset=q.get('offset'),rest=q.get('restSeconds')
  if(!/^[a-f0-9]{32}$/.test(planId)||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!['rx','scaled','foundation'].includes(level)||!['common','men','women'].includes(variant)||!/^\d{1,4}$/.test(offset)||!/^\d{1,4}$/.test(rest)||Number(rest)>1800)return fail(400)
  const date=Date.parse(day+'T00:00:00Z'),now=clock()
  if(!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==day||Math.abs(date-now)>2*86400000)return fail(400)
  try{
   // Rebuild the current authorized page, rather than serving a stale cached plan
   // or looking up an arbitrary WOD ID. Revoked watches and changed plans fail.
   const page=await bridge.plans(auth.slice(7),{day,level,variant,offset:Number(offset),inbox:true})
   const plan=page.plans.find(p=>p.planId===planId)
   if(!plan)return fail(404)
   const result=prepareNativeWatchPlan(plan,{createdFit:Math.floor(date/1000)-631065600,restSeconds:Number(rest)})
   if(result.status!=='native-preview-ready')return fail(422)
   // Bind the persisted content to this exact issued plan, not its display title.
   const fit=encodeWorkout({...result.plan,name:'GG '+planId.slice(0,12)})
   return new Response(fit,{status:200,headers:{'Content-Type':'application/octet-stream','Content-Disposition':'attachment; filename="gg-workout.fit"','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
  }catch(e){return fail([400,401,403,404,409,429,503].includes(e?.status)?e.status:503)}
 }
}
