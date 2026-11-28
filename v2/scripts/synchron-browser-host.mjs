// Isolated loopback server. No Supabase, live credentials or production data.
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {createSynchronDispatcher} from '../src/lib/synchronRuntime.js'
import {synchronOwnReservation,recordSynchronReceipt} from '../src/lib/synchronSeal.js'
const sid='12345678-1234-4234-8234-123456789012',pt='audit-pt',customer='audit-customer'
const wod={id:'audit-svart-motor',name:'Audit Svart Motor',format:'Chipper',is_published:true,timer_settings:{workout_schema:{time_cap_seconds:1200,items:[{exercise_id:'audit-wallball',exercise_name:'Wall Ball Shot',levels:{rx:{reps:80}}},{exercise_id:'audit-row',exercise_name:'Row',levels:{rx:{distanceMeters:2000}}}]}}}
let stored=null,creation=null
const attempts=[]
const logs=new Map(),tokens=new Map([[pt,randomUUID()],[customer,randomUUID()]])
const authenticate=async token=>({'fixture-pt':pt,'fixture-customer':customer}[token]||null)
const allowed=actor=>[pt,customer].includes(actor)
const host={
 authenticate,authorizeSession:async({actorId,sessionId})=>allowed(actorId)&&stored?.plan.id===sessionId,
 readCoachContext:async actor=>({canCoach:actor===pt,eligibleMemberIds:[customer]}),
 readWod:async(id,actor)=>id===wod.id&&actor===pt?wod:null,
 readCreation:async id=>id===sid?creation:null,
 createAtomic:async record=>{if(creation)return false;creation=record;stored=record.state;return true},
 read:async id=>id===sid?stored:null,
 compareAndSwap:async(id,rev,next,actor)=>{if(id!==sid||!allowed(actor)||stored?.revision!==rev)return false;stored=next;return true},
 now:()=>Date.now(),
 reservation:{workoutDate:()=> '2026-11-28',tokenForMember:(_state,id)=>tokens.get(id)},
 persistOwnResult:async(id,actor)=>{
  if(id!==sid||!allowed(actor))return {saved:false}
  const own=synchronOwnReservation(stored,actor)
  if(!own||own.payload.member_id!==actor)return {saved:false}
  const prior=logs.get(actor)
  if(prior)return {saved:true,workoutId:prior.workoutId,duplicate:true}
  const workoutId=randomUUID()
  const result=recordSynchronReceipt(stored,{memberId:actor,saveToken:own.saveToken,workoutId,expectedRevision:stored.revision})
  if(result.issue)return {saved:false}
  stored=result.state;logs.set(actor,{workoutId,payload:own.payload})
  return {saved:true,workoutId}
 }
}
const dispatch=createSynchronDispatcher(host)
const dose=(variant,loadKg)=>({variant,loadKg})
const request={wodId:wod.id,level:'rx',memberIds:[customer],leaderParticipates:true,sessionId:sid,doses:{'movement-1':{[pt]:dose('9 kg',9),[customer]:dose('6 kg',6)},'movement-2':{[pt]:dose('Romaskin',null),[customer]:dose('Romaskin',null)}}}
const created=await dispatch('fixture-pt',{op:'create',request})
if(created.sessionId!==sid)throw Error(JSON.stringify(created))
const server=createServer(async(req,res)=>{
 const send=(status,body)=>{res.writeHead(status,{'content-type':'application/json','cache-control':'no-store'});res.end(JSON.stringify(body))}
 try{
  if(req.method==='GET'&&req.url==='/report')return send(200,{revision:stored.revision,phase:stored.phase,stage:stored.stage,active:stored.active,events:stored.events,attempts,totals:stored.totals,logs:[...logs.entries()].map(([actor,row])=>({actor,...row})),invitations:creation.invitations})
  if(req.method!=='POST'||req.url!=='/dispatch')return send(404,{issue:'Unknown fixture route'})
  let body='';for await(const part of req){body+=part;if(body.length>65536)return send(413,{issue:'Too large'})}
  const token=String(req.headers.authorization||'').replace(/^Bearer /,'')
  if(!await authenticate(token))return send(401,{issue:'No access'})
  const request=JSON.parse(body),before=stored.revision,result=await dispatch(token,request)
  if(request.op!=='snapshot'){const entry={actor:await authenticate(token),op:request.op,command:request.command?.type,commandId:request.command?.id,before,after:stored.revision,stage:stored.stage,active:stored.active,issue:result.issue||null,duplicate:result.duplicate===true};attempts.push(entry);console.log('AUDIT ACTION',JSON.stringify(entry))}
  return send(200,result)
 }catch(e){return send(400,{issue:'Fixture request failed'})}
})
server.listen(4183,'127.0.0.1',()=>console.log('SYNCHRON AUDIT READY'))
