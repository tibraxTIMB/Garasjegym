// C01-C06: separately packaged Supabase Edge Function. Disabled by default.
import {createDashboardProbe} from './cloud-dashboard-probe.mjs'
import {createCloudHandler} from './cloud-handler.mjs'
import {createPersonalReader} from './personal-reader.mjs'
import {probeActivity} from './cloud-probe.mjs'
import {prepareFit} from './b19-fit.mjs'
const env=(name:string)=>Deno.env.get(name)??''
const enabled=env('GG_GARMIN_CLOUD_ENABLED')==='true'
const owner=env('GG_GARMIN_CLOUD_OWNER'),origin=env('GG_GARMIN_CLOUD_ORIGIN')
// Gateway legacy JWT check off for this function only; both paths authorize in code.
function defaultKey(name:string):string{try{const value=JSON.parse(env(name)).default;return typeof value==='string'?value:''}catch{return ''}}
const url=env('SUPABASE_URL'),anon=defaultKey('SUPABASE_PUBLISHABLE_KEYS')||env('SUPABASE_ANON_KEY')
let reader: ReturnType<typeof createPersonalReader> | null=null
if(enabled&&env('GG_GARMIN_PERSONAL_KEY')){try{reader=createPersonalReader({apiKey:env('GG_GARMIN_PERSONAL_KEY')})}catch{/* fail closed */}}
async function authenticate(jwt:string){
 if(!url||!anon)return null
 const res=await fetch(url+'/auth/v1/user',{headers:{Authorization:'Bearer '+jwt,apikey:anon},redirect:'error',signal:AbortSignal.timeout(10000)})
 if(!res.ok)return null
 return res.json()
}
const handle=createCloudHandler({enabled,owner,origin,pilotId:env('GG_GARMIN_CLOUD_PILOT_ID'),authenticate,reader,probe:probeActivity,prepare:prepareFit})
const diagnostic=createDashboardProbe({enabled,serviceKey:env('SUPABASE_SERVICE_ROLE_KEY'),secretKey:defaultKey('SUPABASE_SECRET_KEYS'),reader,pilotId:env('GG_GARMIN_CLOUD_PILOT_ID'),probe:probeActivity})
Deno.serve(async(req:Request)=>(await diagnostic(req))??handle(req))
