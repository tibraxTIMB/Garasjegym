import test from 'node:test';import assert from 'node:assert/strict';import {openBridgeStore} from './bridge-store.mjs';import {createBridge} from './bruecke.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const wod=n=>({id:id(n),name:'WOD '+n,format:'AMRAP',timer_settings:{workout_schema:{duration_seconds:120,items:[{exercise_id:id(999),exercise_name:'Bench',reps:5,load_kg:50}]}}});
test('bounded pages, no silent four-plan truncation, independent member access and revoke',async()=>{
 const store=openBridgeStore(':memory:');
 try{
 const repo={verifyMember:async s=>({id:s,active:true}),isActiveMember:async()=>true,listOwnAvailableWods:async member=>Array.from({length:member==='A'?13:2},(_,i)=>({kind:'library',wod:wod((member==='A'?1:100)+i)})),saveOwnWorkoutAtomic:async()=>{throw Error('must not save')}};
 const bridge=createBridge({repository:repo,store});
 const a=await bridge.pair((await bridge.enroll('A')).code),b=await bridge.pair((await bridge.enroll('B')).code);
 let offset=0;const seen=[];
 do{const p=await bridge.plans(a.token,{day:'2026-12-02',offset});assert.ok(p.plans.length<=4);assert.ok(new TextEncoder().encode(JSON.stringify(p.plans)).length<=24000);seen.push(...p.plans);offset=p.nextOffset;}while(offset!==null);
 assert.equal(seen.length,13);assert.equal(new Set(seen.map(x=>x.wodId)).size,13);
 assert.equal((await bridge.plans(b.token,{day:'2026-12-02'})).plans.length,2);
 await assert.rejects(()=>bridge.save(b.token,{attemptId:'1-1',planId:seen[0].planId}),/Unknown issued plan/);
 await assert.rejects(()=>bridge.plans(a.token,{day:'2026-12-02',offset:-1}),/offset/);
 assert.deepEqual(await bridge.handle({action:'revoke',token:a.token}),{revoked:true});
 await assert.rejects(()=>bridge.plans(a.token,{day:'2026-12-02'}),/unavailable/);
 assert.equal((await bridge.plans(b.token,{day:'2026-12-02'})).plans.length,2);
 }finally{store.close()}
});
