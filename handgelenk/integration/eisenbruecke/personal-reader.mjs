import {Buffer} from 'node:buffer'
// Official Personal API. Server or local process only; no keys in browser or logs.
import {extractOriginalFit} from './original-fit-zip.mjs'
function readFailure(stage,code,status=null){return Object.assign(Error(code+(status==null?'':' ('+status+')')),{garminStage:stage,garminCode:code,garminStatus:status})}
const MAX_ARCHIVE=32*1024*1024
const BASE='https://personal.connectapi.garmin.com'
const TOKEN='/personalapitoken-service/personal-api/personal-api-key/token'
const SEARCH='/activitylist-service/activities/search/activities'
const validId=id=>/^[1-9][0-9]{0,19}$/.test(String(id))
const day=n=>new Date(n*1000).toISOString().slice(0,10)
/** @param {{apiKey?: string, fetcher?: typeof fetch, now?: () => number}} [options] */
export function createPersonalReader({apiKey,fetcher=fetch,now=Date.now}={}){
 if(typeof apiKey!=='string'||!apiKey.trim()||/\s/.test(apiKey))throw Error('Missing local Personal API key')
 let token=null,expires=0,pending=null
 async function request(path,authorization,method='GET',accept='*/*'){
  const stage=path===TOKEN?'authentication':path.startsWith('/download-service/')?'download':'activity'
  try{return await fetcher(BASE+path,{method,headers:{Authorization:authorization,Accept:accept},redirect:'error',signal:AbortSignal.timeout(30000)})}
  catch(e){throw readFailure(stage,e?.name==='TimeoutError'||e?.name==='AbortError'?'upstream-timeout':'upstream-network-error')}
 }
 async function authenticate(){
  if(token&&now()<expires)return token
  if(!pending)pending=(async()=>{
   let r=await request(TOKEN,'ApiKey '+apiKey,'POST')
   // One bounded retry for transient upstream 5xx only; never retry rejected keys or throttling.
   if([500,502,503,504].includes(r.status)){
    await r.body?.cancel();
    await new Promise(resolve=>setTimeout(resolve,1000));
    r=await request(TOKEN,'ApiKey '+apiKey,'POST');
   }
   if(!r.ok)throw readFailure('authentication','http-error',r.status)
   const raw=(await r.text()).trim()
   if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(raw))throw readFailure('authentication','unexpected-token')
   let exp
   try{exp=JSON.parse(Buffer.from(raw.split('.')[1],'base64url').toString()).exp}catch{throw readFailure('authentication','unexpected-token')}
   if(!Number.isFinite(exp)||exp*1000<=now()+30000)throw readFailure('authentication','expired-token')
   token=raw;expires=Math.min(exp*1000,now()+86400000)-30000
   return token
  })().finally(()=>{pending=null})
  return pending
 }
 async function response(path,accept='*/*'){
  let used=await authenticate(),r=await request(path,'Bearer '+used,'GET',accept)
  if(r.status===401){if(token===used){token=null;expires=0}used=await authenticate();r=await request(path,'Bearer '+used,'GET',accept)}
  if(!r.ok)throw readFailure(path.startsWith('/download-service/')?'download':'activity','http-error',r.status)
  return r
 }
 async function get(path){const r=await response(path,'application/json');return r.status===204?null:r.json()}
 async function downloadOriginal(id){
  if(!validId(id))throw Error('Invalid Garmin activity ID')
  const r=await response('/download-service/files/activity/'+id,'application/zip, application/x-zip-compressed, application/octet-stream')
  if(!r.body||Number(r.headers.get('content-length'))>MAX_ARCHIVE)throw Error('Original archive exceeds safe bounds')
  const chunks=[];let bytes=0;const stream=r.body.getReader()
  try{while(true){const {value,done}=await stream.read();if(done)break;bytes+=value.length;if(bytes>MAX_ARCHIVE){await stream.cancel();throw Error('Original archive exceeds safe bounds')}chunks.push(Buffer.from(value))}}finally{stream.releaseLock()}
  try{return extractOriginalFit(Buffer.concat(chunks))}catch{throw readFailure('archive','invalid-original-zip')}
 }
 return Object.freeze({
  downloadOriginal,
  async list(job){
   const start=job?.startedAtEpoch
   if(!Number.isInteger(start)||start<946684800||start>4102444800)throw Error('Invalid workout date')
   const rows=[]
   for(let offset=0;offset<500;offset+=50){
    const q=new URLSearchParams({start:String(offset),limit:'50',startDate:day(start-86400),endDate:day(start+86400)})
    const page=await get(SEARCH+'?'+q)
    if(page===null)return rows
    if(!Array.isArray(page)||page.length>50)throw Error('Unexpected Personal API activity list')
    rows.push(...page)
    if(page.length<50)return rows
   }
   throw Error('Personal API search exceeds safe bounds')
  },
  async get(id){if(!validId(id))throw Error('Invalid Garmin activity ID');return get('/activity-service/activity/'+id)}
 })
}
