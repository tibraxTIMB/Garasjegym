// Runs ONLY in the dedicated disposable PostgreSQL workflow.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {createWatchCandidate} from './supabase-watch-adapter.mjs'
import {createNativeReconciler} from '../nativwerk/native-reconcile.mjs'
import {createNativePgRepository} from '../nativwerk/native-pg-repository.mjs'
import {saveNativeImport,buildNativeSave} from '../nativwerk/native-save.mjs'
import {fitCRC,scanFit} from './eisenbruecke/b19-fit.mjs'
import pilot from '../nativwerk/pilot.json' with {type:'json'}
import catalogue from './eisenbruecke/e01-catalogue.json' with {type:'json'}
const pg=q=>execFileSync('psql',['-X','-h','127.0.0.1','-U','postgres','-d','gg_watch_fixture','-v','ON_ERROR_STOP=1','-qAt','-c',q],{encoding:'utf8'}).trim()
const owner='10000000-0000-4000-8000-000000000001',other='10000000-0000-4000-8000-000000000002',sid='20000000-0000-4000-8000-000000000001'
const issuer='https://fixture.invalid/auth/v1',origin='https://fixture.invalid'
const token='e30.'+Buffer.from(JSON.stringify({sub:owner,iss:issuer,session_id:sid,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+600})).toString('base64url')+'.fixture'
const client={auth:{getUser:async t=>t===token?{data:{user:{id:owner}}}:{error:{message:'fixture auth'}}},async rpc(name,{p_request}){
 assert.ok(['gg_watch_edge_query','gg_watch_pairing_query','gg_watch_sync_query','gg_watch_identity_query','gg_watch_native_receipt','gg_watch_native_result'].includes(name))
 const encoded=Buffer.from(JSON.stringify(p_request)).toString('base64')
 try{const raw=pg("SET ROLE service_role; SELECT public."+name+"(convert_from(decode('"+encoded+"','base64'),'UTF8')::jsonb);");return {data:raw?JSON.parse(raw):null}}catch{return {error:{message:'fixture RPC rejected'}}}
}}
const handler=createWatchCandidate({client,issuer,enabled:true,saveEnabled:true,nativeEnabled:true,nativeReceiptEnabled:true,allowedOrigins:[origin]})
const call=async(action,body,auth,member=false)=>{const r=await handler(new Request(origin+'/functions/v1/garasjegym-watch'+(member?'/member':''),{method:'POST',headers:{'Content-Type':'application/json',...(auth?{Authorization:'Bearer '+auth}:{}),...(member?{Origin:origin}:{})},body:JSON.stringify({action,body})}));const data=await r.json();assert.equal(r.status,200,JSON.stringify(data));return data}
const exerciseId=pilot.steps[0].exerciseId,m=catalogue.rows.find(r=>r.exerciseId===exerciseId).mapping
const wodId='30000000-0000-4000-8000-000000000099',day=new Date().toISOString().slice(0,10)
const settings={workout_schema:{items:[{exercise_id:exerciseId,exercise_name:'Bench press',sets:2,reps:5,load_kg:20}]}}
pg("INSERT INTO public.wods(id,name,format,is_published,timer_settings) VALUES ('"+wodId+"','Native bench fixture','Strength',true,convert_from(decode('"+Buffer.from(JSON.stringify(settings)).toString('base64')+"','base64'),'UTF8')::jsonb)")
const code=await call('enroll',{},token,true),watch=await call('pair',{code:code.code})
const page=await call('plans',{day,inbox:true},watch.token)
const plan=page.plans.find(p=>p.wodId===wodId);assert.ok(plan,'issued native strength plan')
const download=await handler(new Request(origin+'/functions/v1/garasjegym-watch/native-fit?'+new URLSearchParams({planId:plan.planId,day,level:'rx',variant:'common',offset:'0',restSeconds:'60'}),{headers:{Authorization:'Bearer '+watch.token}}))
assert.equal(download.status,200);const fit=Buffer.from(await download.arrayBuffer());assert.equal(fitCRC(fit),0);assert.ok(scanFit(fit).some(r=>r.global===27))
const launchEpoch=Math.floor(Date.now()/1000),attemptId=plan.planId+'-'+launchEpoch
const body={version:1,state:'launch-intent',deviceId:watch.deviceId,planId:plan.planId,attemptId,launchEpoch,workoutDate:day,restSeconds:60,workoutName:'GG '+plan.planId.slice(0,12)}
const ack=await call('nativeReceipt',body,watch.token);assert.equal(ack.received,true);assert.deepEqual(await call('nativeReceipt',body,watch.token),ack)
const store=createNativePgRepository({client}),receipt=await store.loadReceipt(owner,attemptId);assert.equal(receipt.plan.planId,plan.planId);assert.equal(await store.loadReceipt(other,attemptId),null)
const activityId='987654321',start=launchEpoch-631065600+10
const le=(n,len)=>{const b=Buffer.alloc(len);b.writeUIntLE(n,0,len);return b}
const def=(l,g,fields)=>Buffer.from([64|l,0,0,g&255,g>>8,fields.length,...fields.flat()])
const msg=(l,...b)=>Buffer.concat([Buffer.from([l]),...b])
function fixture(start){
 const set=(offset,reps,kg)=>msg(2,le(1,1),le(20000,4),le(start+offset,4),le(reps,2),le(kg*16,2),le(m.categoryCode,2),le(m.subtypeCode,2))
 const body=Buffer.concat([def(0,0,[[0,1,0]]),msg(0,le(4,1)),def(1,18,[[2,4,134],[5,1,0],[6,1,0],[7,4,134],[8,4,134]]),msg(1,le(start,4),le(10,1),le(20,1),le(120000,4),le(110000,4)),def(2,225,[[5,1,0],[0,4,134],[6,4,134],[3,2,132],[4,2,132],[7,2,132],[8,2,132]]),set(5,4,22.5),set(85,6,25),def(3,20,[[3,1,2]]),msg(3,le(120,1))])
 const h=Buffer.alloc(14);h[0]=14;h[1]=32;h.writeUInt32LE(body.length,4);h.write('.FIT',8);h.writeUInt16LE(fitCRC(h.subarray(0,12)),12);const b=Buffer.concat([h,body]);return Buffer.concat([b,le(fitCRC(b),2)])
}

const activity={activityId,activityName:body.workoutName,activityType:{typeKey:'strength_training'},startTimeGMT:new Date((launchEpoch+10)*1000).toISOString()}
const reader={list:async()=>[activity],get:async()=>({activityId}),downloadOriginal:async()=>fixture(start)}
const reconcile=createNativeReconciler({enabled:true,loadReceipt:store.loadReceipt,getExistingLinks:store.getExistingLinks,readerForOwner:async id=>id===owner?reader:null})
const args={verifiedOwnerId:owner,attemptId};assert.equal((await reconcile(args)).status,'candidate-review')
const preview=await reconcile({...args,selectedActivityId:activityId,selectionConfirmed:true});assert.equal(preview.status,'native-import-preview');assert.deepEqual(preview.performed.map(s=>[s.reps,s.loadKg]),[[4,22.5],[6,25]])
const saveArgs={preview,plan:receipt.plan,verifiedOwnerId:owner,repository:store,enabled:true}
const saved=await saveNativeImport(saveArgs);assert.equal(saved.status,'saved')
assert.deepEqual(await saveNativeImport(saveArgs),{status:'already-saved',logId:saved.logId})
const request=buildNativeSave(preview,receipt.plan,{verifiedOwnerId:owner})
assert.equal((await store.saveNativeWorkoutAtomic({...request,digest:'f'.repeat(64)})).status,'conflict')
assert.equal(pg("SELECT count(*) FROM public.workout_logs WHERE id='"+saved.logId+"' AND member_id='"+owner+"'"),'1')
assert.equal(pg("SELECT string_agg(s.reps::text||'x'||s.load_kg::text,',' ORDER BY s.set_number) FROM public.workout_sets s JOIN public.workout_exercises e ON e.id=s.workout_exercise_id WHERE e.workout_log_id='"+saved.logId+"'"),'4x22.5,6x25')
assert.equal((await store.getExistingLinks(other)).length,0)
assert.equal((await reconcile(args)).status,'already-linked')
const history=await call('history',{},watch.token);assert.ok(history.rows.some(r=>r.id===saved.logId))
console.log('NATIVWERK ROUND TRIP PASSED: pairing, plan, FIT, receipt, discovery, original FIT, atomic GG save, repeat, conflict, owner isolation, history')
