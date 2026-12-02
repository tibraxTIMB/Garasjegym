import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {openBridgeStore} from './bridge-store.mjs';
import {createBridge,createHttpHandler} from './bruecke.mjs';
test('1000 network failure and retry cases including 500 durable store reopen cycles',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'hg-test-')),path=join(dir,'bridge.sqlite');
 let store=openBridgeStore(path);let failMode=0;
 const records=new Map(),wod={id:'00000000-0000-4000-8000-000000000001',name:'Synthetic',format:'AMRAP',timer_settings:{workout_schema:{duration_seconds:120,items:[{exercise_id:'00000000-0000-4000-8000-000000000002',exercise_name:'Bench press',reps:5,sets:1,load_kg:50}]}}};
 const repository={verifyMember:async s=>s==='test'?{id:'synthetic-user',active:true}:null,isActiveMember:async id=>id==='synthetic-user',listOwnAvailableWods:async id=>{assert.equal(id,'synthetic-user');return [{kind:'daily',wod}];},saveOwnWorkoutAtomic:async(id,p)=>{
  assert.equal(id,'synthetic-user');
  if(failMode===1){failMode=0;throw Object.assign(Error('Simulated precommit disconnect'),{status:503});}
  const log=records.get(p.save_token)??'log-'+records.size;records.set(p.save_token,log);
  if(failMode===2){failMode=0;throw Object.assign(Error('Simulated lost commit response'),{status:503});}return log;
 }};
 let bridge=createBridge({repository,store});const code=await bridge.enroll('test'),device=await bridge.pair(code.code);
 const p=(await bridge.plans(device.token,{day:'2026-12-01'})).plans[0];
 const call=(handler,r)=>handler(new Request('https://local.invalid',{method:'POST',headers:{Authorization:'Bearer '+device.token,'Content-Type':'application/json'},body:JSON.stringify({action:'save',body:r})}));
 try{
  for(let i=0;i<1000;i++){
   const r={attemptId:'123-'+(i+1),planId:p.planId,workoutDate:'2026-12-01',parts:[{id:'main',elapsed:120,status:'time_cap',rounds:3,extra:1,sets:[],splits:[20,40,60]}]};
   failMode=i%2+1;
   const first=await call(createHttpHandler(bridge),r);assert.equal(first.status,503);
   if(i%2===0){store.close();store=openBridgeStore(path);bridge=createBridge({repository,store});}
   const second=await call(createHttpHandler(bridge),r);assert.equal(second.status,200);const result=await second.json();
   const again=await call(createHttpHandler(bridge),r);assert.deepEqual(await again.json(),result);
   assert.equal(records.size,i+1);
  }
 }finally{store.close();rmSync(dir,{recursive:true,force:true});}
});
