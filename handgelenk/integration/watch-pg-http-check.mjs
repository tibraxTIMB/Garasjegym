// Executed only in the dedicated disposable PostgreSQL workflow.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createWatchCandidate} from './supabase-watch-adapter.mjs';
const pg=(query)=>execFileSync('psql',['-X','-h','127.0.0.1','-U','postgres','-d','gg_watch_fixture','-v','ON_ERROR_STOP=1','-qAt','-c',query],{encoding:'utf8'}).trim();
const a='10000000-0000-4000-8000-000000000001',b='10000000-0000-4000-8000-000000000002';
const sidA='20000000-0000-4000-8000-000000000001',sidB='20000000-0000-4000-8000-000000000002';
const issuer='https://fixture.invalid/auth/v1',origin='https://fixture.invalid';
const makeToken=(id,sid)=>'e30.'+Buffer.from(JSON.stringify({sub:id,iss:issuer,session_id:sid,role:'authenticated',aud:'authenticated',exp:Math.floor(Date.now()/1000)+600})).toString('base64url')+'.fixture';
const ta=makeToken(a,sidA),tb=makeToken(b,sidB);
const sessions=new Map([[ta,a],[tb,b]]);
const client={
 auth:{getUser:async token=>sessions.has(token)?{data:{user:{id:sessions.get(token)}}}:{error:{message:'invalid fixture auth'}}},
 async rpc(name,{p_request}){
  assert.ok(['gg_watch_edge_query','gg_watch_pairing_query','gg_watch_sync_query'].includes(name));
  const encoded=Buffer.from(JSON.stringify(p_request)).toString('base64');
  try{
   const raw=pg("SET ROLE service_role; SELECT public."+name+"(convert_from(decode('"+encoded+"','base64'),'UTF8')::jsonb);");
   return {data:raw?JSON.parse(raw):null};
  }catch{return {error:{message:'fixture RPC rejected'}}}
 }
};
const handler=createWatchCandidate({client,issuer,enabled:true,saveEnabled:true,allowedOrigins:[origin]});
const call=async(action,body={},token=null,member=false)=>{
 const req=new Request(origin+'/functions/v1/garasjegym-watch'+(member?'/member':''),{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{}),...(member?{Origin:origin}:{})},body:JSON.stringify({action,body})});
 const r=await handler(req);return {status:r.status,data:await r.json()};
};
async function enroll(token){
 const code=await call('enroll',{},token,true);assert.equal(code.status,200,JSON.stringify(code));
 const paired=await call('pair',{code:code.data.code});assert.equal(paired.status,200,JSON.stringify(paired));
 assert.equal((await call('pair',{code:code.data.code})).status,401);
 return paired.data;
}
const challenge=await call('pairStart');assert.equal(challenge.status,200,JSON.stringify(challenge));assert.match(challenge.data.code,/^[A-F0-9]{12}$/);assert.equal(challenge.data.pollToken.length,43);
assert.equal((await call('pairPoll',{pollToken:challenge.data.pollToken})).data.pending,true);
assert.equal((await call('claimCode',{code:challenge.data.code},null,true)).status,401);
assert.equal((await call('claimCode',{code:'000000000000'},ta,true)).status,404);
const claim=await call('claimCode',{code:challenge.data.code},ta,true);assert.deepEqual(claim,{status:200,data:{claimed:true}});
assert.equal((await call('claimCode',{code:challenge.data.code},tb,true)).status,404);
assert.equal((await call('pairPoll',{pollToken:'z'.repeat(43)})).status,404);
const polled=await call('pairPoll',{pollToken:challenge.data.pollToken});assert.equal(polled.status,200);assert.equal(polled.data.token,challenge.data.pollToken);
assert.equal((await call('pairPoll',{pollToken:challenge.data.pollToken})).data.deviceId,polled.data.deviceId);
const da=polled.data,db=await enroll(tb);
const day='2026-12-02';
const pa=await call('plans',{day},da.token),pb=await call('plans',{day},db.token);
assert.equal(pa.status,200,JSON.stringify(pa));assert.equal(pb.status,200,JSON.stringify(pb));
assert.ok(pa.data.plans.some(p=>p.kind==='daily'&&p.title==='Shared daily'));
assert.ok(!pa.data.plans.some(p=>p.title==='B private'));
assert.ok(!pb.data.plans.some(p=>p.title==='A private'));
const plan=pb.data.plans.find(p=>p.title==='B private'&&p.kind==='assigned');
assert.ok(plan,JSON.stringify(pb));assert.equal(plan.scheduledTime,'20:00');
const mine=pa.data.plans.find(p=>p.title==='A private'&&p.kind==='assigned');assert.ok(mine);
assert.equal((await call('sendWod',{wodId:mine.wodId},tb,true)).status,404);
assert.equal((await call('sendWod',{wodId:mine.wodId},null,true)).status,401);
const queued=await call('sendWod',{wodId:mine.wodId},ta,true);assert.equal(queued.status,200,JSON.stringify(queued));assert.equal(queued.data.queued,1);
const inbox=await call('plans',{day,inbox:true},da.token);assert.equal(inbox.status,200,JSON.stringify(inbox));assert.equal(inbox.data.plans[0].wodId,mine.wodId);assert.equal(inbox.data.plans[0].sent,true);
assert.equal((await call('plans',{day,inbox:true},db.token)).data.plans.some(p=>p.sent),false);
assert.equal((await call('received',{deliveryId:queued.data.deliveryId},db.token)).data.received,false);
assert.equal((await call('received',{deliveryId:queued.data.deliveryId},da.token)).data.received,true);
assert.equal((await call('history',{},null)).status,401);
const result={attemptId:'222-1',planId:plan.planId,workoutDate:day,parts:[{id:'main',elapsed:120,status:'completed',sets:[{key:'0-0',confirmed:true,reps:5,kg:50},{key:'0-0',confirmed:true,reps:5,kg:50}],splits:[]}]};
assert.equal((await call('save',result,da.token)).status,409);
const saved=await call('save',result,db.token);assert.equal(saved.status,200,JSON.stringify(saved));
assert.deepEqual(await call('save',result,db.token),saved);
assert.equal((await call('save',{...result,parts:[{...result.parts[0],elapsed:119}]},db.token)).status,409);
assert.equal(pg("SELECT count(*) FROM public.workout_logs WHERE member_id='"+b+"'"),'1');
assert.equal(pg("SELECT status FROM public.pt_wod_assignments WHERE member_id='"+b+"'"),'completed');
assert.equal(pg("SELECT count(*) FROM public.workout_sets s JOIN public.workout_exercises e ON e.id=s.workout_exercise_id JOIN public.workout_logs l ON l.id=e.workout_log_id WHERE l.member_id='"+b+"'"),'2');
const hb=await call('history',{offset:0},db.token),ha=await call('history',{offset:0},da.token);
assert.equal(hb.status,200,JSON.stringify(hb));assert.ok(hb.data.rows.some(x=>x.id===saved.data.logId));assert.ok(!ha.data.rows.some(x=>x.id===saved.data.logId));
assert.equal((await call('history',{offset:-1},db.token)).status,400);
assert.equal((await call('revokeDevice',{deviceId:db.deviceId},ta,true)).status,404);
assert.equal((await call('revokeDevice',{deviceId:db.deviceId},tb,true)).status,200);
assert.equal((await call('status',{},db.token)).status,403);
assert.equal((await call('status',{},da.token)).status,200);
console.log('WATCH HTTP + POSTGRES CONTRACT PASSED (synthetic Auth, real database and atomic save)');
