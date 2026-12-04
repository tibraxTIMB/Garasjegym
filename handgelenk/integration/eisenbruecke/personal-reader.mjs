import {Buffer} from 'node:buffer'
// Official Personal API. Server or local process only; no keys in browser or logs.
import {extractOriginalFit} from './original-fit-zip.mjs'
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
  const r=await fetcher(BASE+path,{method,headers:{Authorization:authorization,Accept:accept},redirect:'error',signal:AbortSignal.timeout(15000)})
  return r
 }
 async function authenticate(){
  if(token&&now()<expires)return token
  if(!pending)pending=(async()=>{
   const r=await request(TOKEN,'ApiKey '+apiKey,'POST')
   if(!r.ok)throw Error('Personal API authentication failed ('+r.status+')')
   const raw=(await r.text()).trim()
   if(!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(raw))throw Error('Unexpected Personal API token')
   let exp
   try{exp=JSON.parse(Buffer.from(raw.split('.')[1],'base64url').toString()).exp}catch{throw Error('Unexpected Personal API token')}
   if(!Number.isFinite(exp)||exp*1000<=now()+30000)throw Error('Expired Personal API token')
   token=raw;expires=Math.min(exp*1000,now()+86400000)-30000
   return token
  })().finally(()=>{pending=null})
  return pending
 }
 async function response(path,accept='*/*'){
  let used=await authenticate(),r=await request(path,'Bearer '+used,'GET',accept)
  if(r.status===401){if(token===used){token=null;expires=0}used=await authenticate();r=await request(path,'Bearer '+used,'GET',accept)}
  if(!r.ok)throw Error('Personal API read failed ('+r.status+')')
  return r
 }
 async function get(path){const r=await response(path);return r.status===204?null:r.json()}
 async function downloadOriginal(id){
  if(!validId(id))throw Error('Invalid Garmin activity ID')
  const r=await response('/download-service/files/activity/'+id,'application/zip, application/x-zip-compressed, application/octet-stream')
  if(!r.body||Number(r.headers.get('content-length'))>MAX_ARCHIVE)throw Error('Original archive exceeds safe bounds')
  const chunks=[];let bytes=0;const stream=r.body.getReader()
  try{while(true){const {value,done}=await stream.read();if(done)break;bytes+=value.length;if(bytes>MAX_ARCHIVE){await stream.cancel();throw Error('Original archive exceeds safe bounds')}chunks.push(Buffer.from(value))}}finally{stream.releaseLock()}
  return extractOriginalFit(Buffer.concat(chunks))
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
