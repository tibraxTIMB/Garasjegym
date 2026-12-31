import {runDaily} from './core.mjs'

const env=(name:string)=>Deno.env.get(name)||''
const answer=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})
async function equalSecret(a:string,b:string){
 if(b.length<32||!a||a.length>1024)return false
 const hash=async(s:string)=>new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
 const [x,y]=await Promise.all([hash(a),hash(b)])
 let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i]
 return diff===0
}
async function jsonBody(response:Response,max=262144){
 const media=response.headers.get('content-type')||''
 if(!media.toLowerCase().includes('application/json'))throw Error('Invalid resource type')
 const reader=response.body?.getReader()
 if(!reader)throw Error('Empty resource')
 const pieces:Uint8Array[]=[];let size=0
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max)throw Error('Resource exceeds size limit');pieces.push(value)}}finally{await reader.cancel().catch(()=>{})}
 const bytes=new Uint8Array(size);let offset=0;for(const p of pieces){bytes.set(p,offset);offset+=p.length}
 return JSON.parse(new TextDecoder().decode(bytes))
}
Deno.serve(async(req:Request)=>{
 if(req.method!=='POST')return answer({status:'method_not_allowed'},405)
 if(!await equalSecret(req.headers.get('x-gg-crossfit-cron')||'',env('GG_CF_CRON_SECRET')))return answer({status:'unauthorized'},401)
 // Permission reference is an operator-held record of express authorization;
 // no HTML scraping, newsletter copying, provider guessing, or browser fallback.
 const enabled=env('GG_CF_ENABLED')==='true'&&env('GG_CF_PERMISSION_REF').trim().length>0&&env('GG_CF_FEED_URL').trim().length>0
 if(!enabled)return answer({status:'disabled'})
 const api=env('SUPABASE_URL').replace(/\/$/,'')
 const service=env('SUPABASE_SERVICE_ROLE_KEY')
 if(!api||!service)return answer({status:'configuration_error'},503)
 const rest=async(path:string,init:RequestInit={})=>{
  const response=await fetch(api+'/rest/v1/'+path,{...init,headers:{apikey:service,Authorization:'Bearer '+service,'content-type':'application/json',...(init.headers as Record<string,string>||{})},redirect:'error',signal:AbortSignal.timeout(10000)})
  if(!response.ok)throw Error('GarasjeGym storage request failed')
  return response
 }
 try{
  const result=await runDaily({
   enabled,published:env('GG_CF_PUBLISH')==='true',
   readReceipt:async(date:string)=>(await (await rest('gg_crossfit_import_days?select=source_date&source_date=eq.'+date)).json())[0],
   fetchDaily:async(date:string)=>{
    const url=new URL(env('GG_CF_FEED_URL'))
    if(url.protocol!=='https:'||url.username||url.password||url.hash)throw Error('Invalid configured feed URL')
    url.searchParams.set('date',date)
    const upstream=await fetch(url,{headers:{Accept:'application/json',...(env('GG_CF_FEED_TOKEN')?{Authorization:'Bearer '+env('GG_CF_FEED_TOKEN')}:{})},redirect:'error',signal:AbortSignal.timeout(12000)})
    if([204,404].includes(upstream.status))return null
    if(!upstream.ok)throw Error('Authorized provider not reachable')
    return await jsonBody(upstream)
   },
   readCatalog:async()=>{
    // Page the existing catalogue rather than silently losing matches beyond the API limit.
    const all=[]
    for(let from=0;from<10000;from+=500){
     const q=await rest('exercises?select=id,name,category,body_area,equipment,is_active&is_active=eq.true&order=id.asc&limit=500&offset='+from)
     const page=await q.json();all.push(...page)
     if(page.length<500)return all
    }
    throw Error('Catalogue exceeds import limit')
   },
   insertRows:async(rows:unknown[])=>{await rest('wods?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(rows)})},
   recordReceipt:async(row:unknown)=>{await rest('gg_crossfit_import_days?on_conflict=source_date',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify(row)})}
  })
  console.info('CrossFit daily import',result.status,result.date)
  return answer(result)
 }catch{
  // Avoid emitting provider payloads, credentials or user data to logs.
  console.error('CrossFit daily import: source or validation/storage error; retry window remains open')
  return answer({status:'review_or_retry'},422)
 }
})
