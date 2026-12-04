import {createServer} from 'node:http'
import {randomBytes,timingSafeEqual} from 'node:crypto'
import {runEnrichment,validateJob} from './e03-e06-sync.mjs'
import {prepareFit} from './b19-fit.mjs'
import {preflightJobs} from './preflight.mjs'
const ORIGIN='https://tibraxtimb.github.io'
const MAX_BODY=256*1024
export function createGarminTransport(garmin,catalogue){
 return {catalogue,
  async list(job){
   const day=n=>new Date(n*1000).toISOString().slice(0,10)
   const startDate=day(job.startedAtEpoch-86400),endDate=day(job.startedAtEpoch+86400),rows=[]
   for(let start=0;start<500;start+=50){
    const page=await garmin.searchActivities({start,limit:50,startDate,endDate})
    if(!Array.isArray(page)||page.length>50)throw Error('Unexpected Garmin activity response')
    rows.push(...page)
    if(page.length<50)return rows
   }
   throw Error('Activity search exceeded safe bounds')
  },
  get:id=>garmin.getActivity(id),details:id=>garmin.getActivityDetails(id,2000,4000),
  sets:id=>garmin.getActivityExerciseSets(id),write:(id,payload)=>garmin.setActivityExerciseSets(id,payload)
 }
}
// Single GG owner per running process. No cookies, no public listener or arbitrary URL proxy.
export function createLocalBridge({transport,journal,owner,code=randomBytes(32).toString('hex'),allowWrites=false,authorizeWrite=async()=>false,personalReader=null,personalOnly=false,beforeWrite=null}){
 if(!/^[a-f0-9-]{36}$/i.test(owner)||!/^[a-f0-9]{64}$/.test(code))throw Error('Invalid local bridge identity')
 let busy=false
 const server=createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  const respond=(status,data)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data))}
  if(req.headers.host!=='127.0.0.1:47839'||req.headers.origin!==ORIGIN||!(personalOnly?['/v1/fit-candidate']:['/v1/enrich','/v1/preflight','/v1/fit-candidate']).includes(req.url))return respond(403,{error:'forbidden'})
  res.setHeader('Access-Control-Allow-Origin',ORIGIN);res.setHeader('Vary','Origin')
  if(req.method==='OPTIONS'){
   res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Allow-Headers','Content-Type, X-GG-Bridge')
   if(req.headers['access-control-request-private-network']==='true')res.setHeader('Access-Control-Allow-Private-Network','true')
   res.statusCode=204;return res.end()
  }
  const presented=req.headers['x-gg-bridge']
  if(req.method!=='POST'||typeof presented!=='string'||!/^[a-f0-9]{64}$/.test(presented)||!timingSafeEqual(Buffer.from(presented),Buffer.from(code)))return respond(403,{error:'forbidden'})
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']??''))return respond(415,{error:'invalid-content-type'})
  if(busy)return respond(409,{error:'busy'})
  busy=true
  try{
   const chunks=[];let total=0
   for await(const chunk of req){total+=chunk.length;if(total>MAX_BODY){respond(413,{error:'body-too-large'});return}chunks.push(chunk)}
   const request=JSON.parse(Buffer.concat(chunks).toString('utf8'))
   if(req.url==='/v1/fit-candidate'){
    if(!personalReader||request.approvedFingerprint!=null)return respond(403,{error:'personal-reader-required'})
    const job=validateJob(request.job)
    if(job.owner!==owner)return respond(403,{error:'wrong-owner'})
    const {fit,...result}=await prepareFit({reader:personalReader,downloadOriginal:id=>personalReader.downloadOriginal(id),job})
    return respond(200,{...result,logId:job.logId,mode:'read-only',...(fit?{fitBase64:fit.toString('base64')}:{})})
   }
   if(req.url==='/v1/preflight'){
    if(request.approvedFingerprint!=null)return respond(403,{error:'writes-disabled'})
    return respond(200,await preflightJobs({jobs:request.jobs,owner,transport,journal}))
   }
   const job=validateJob(request.job)
   if(job.owner!==owner)return respond(403,{error:'wrong-owner'})
   let approvedFingerprint=null
   if(request.approvedFingerprint!=null){
    if(!allowWrites||typeof beforeWrite!=='function'||!/^[a-f0-9]{64}$/.test(request.approvedFingerprint))return respond(403,{error:'writes-disabled'})
    if(!await authorizeWrite())return respond(403,{error:'garmin-consent-not-confirmed'})
    approvedFingerprint=request.approvedFingerprint
   }
   const result=await runEnrichment({job,transport,journal,assignments:request.assignments,approvedFingerprint,beforeWrite})
   respond(200,result)
  }catch(e){
   // Never expose upstream errors (which may contain account details) or secrets to browser.
   console.error('EISENBRÜCKE blocked a request; inspect local state. No automatic retry.')
   respond(422,{error:'validation-or-upstream-error'})
  }finally{busy=false}
 })
 server.requestTimeout=30000;server.headersTimeout=10000;server.keepAliveTimeout=1000
 return {server,code,listen:()=>server.listen(47839,'127.0.0.1')}
}
