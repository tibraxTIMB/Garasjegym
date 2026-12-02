import test from 'node:test';import assert from 'node:assert/strict';import {createServer} from 'node:http';import {Readable} from 'node:stream';import {createBridge,createHttpHandler} from './bruecke.mjs';import {openBridgeStore} from './bridge-store.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const wod=n=>({id:id(n),name:'Synthetic '+n,format:'AMRAP',timer_settings:{workout_schema:{duration_seconds:120,items:[{exercise_id:id(999),exercise_name:'Bench',reps:5,load_kg:50}]}}});
test('real localhost HTTP reference transport: scoped plan, retry, revoke and expiry',async()=>{
 const store=openBridgeStore(':memory:');let now=1000000;const writes=new Map(),active=new Set(['A','B']);const b=createBridge({store,clock:()=>now,repository:{verifyMember:async s=>active.has(s)?{id:s,active:true}:null,isActiveMember:async m=>active.has(m),listOwnAvailableWods:async m=>[{kind:'daily',wod:wod(m==='A'?1:2)}],saveOwnWorkoutAtomic:async(m,p)=>{const k=m+':'+p.save_token;if(!writes.has(k))writes.set(k,id(800+writes.size));return writes.get(k);}}});
 const h=createHttpHandler(b);const s=createServer(async(req,res)=>{try{const response=await h(new Request('http://localhost'+req.url,{method:req.method,headers:req.headers,body:Readable.toWeb(req),duplex:'half'}));res.writeHead(response.status,Object.fromEntries(response.headers));res.end(await response.text());}catch(e){res.writeHead(500);res.end();}});
 await new Promise((ok,no)=>{s.once('error',no);s.listen(0,'127.0.0.1',ok);});
 const url='http://127.0.0.1:'+s.address().port;
 const call=async(action,body={},token=null)=>{const r=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify({action,body})});return {status:r.status,data:await r.json()};};
 try{
 const code=(await b.enroll('A')).code;const a=await call('pair',{code});assert.equal(a.status,200);assert.equal((await call('pair',{code})).status,401);
 const other=(await call('pair',{code:(await b.enroll('B')).code})).data;
 const plans=await call('plans',{day:'2026-12-02'},a.data.token);assert.equal(plans.status,200);const plan=plans.data.plans[0];assert.equal(plan.wodId,id(1));assert.equal((await call('plans',{day:'2026-12-02'},other.token)).data.plans[0].wodId,id(2));
 const result={attemptId:'123-1',planId:plan.planId,workoutDate:'2026-12-02',parts:[{id:'main',elapsed:120,status:'time_cap',sets:[],rounds:3,extra:1,splits:[]}]};
 assert.equal((await call('save',result,other.token)).status,409);const saved=await call('save',result,a.data.token);assert.equal(saved.status,200);assert.deepEqual(await call('save',result,a.data.token),saved);assert.equal(writes.size,1);
 assert.equal((await call('revoke',{},a.data.token)).status,200);assert.equal((await call('status',{},a.data.token)).status,403);assert.equal((await call('status',{},other.token)).status,200);now+=91*86400000;assert.equal((await call('status',{},other.token)).status,403);
 }finally{await new Promise(ok=>s.close(ok));store.close();}
});
