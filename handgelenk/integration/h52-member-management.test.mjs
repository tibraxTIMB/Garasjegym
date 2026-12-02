import test from 'node:test';import assert from 'node:assert/strict';import {createBridge,createMemberHttpHandler} from './bruecke.mjs';import {openBridgeStore} from './bridge-store.mjs';
test('member management can revoke a lost device without its token; cross-member identities cannot be accessed',async()=>{
 const store=openBridgeStore(':memory:');let now=1000000;const active=new Set(['A','B']);
 try{
 const bridge=createBridge({store,clock:()=>now,repository:{verifyMember:async s=>s==='session-A'?{id:'A',active:true}:s==='session-B'?{id:'B',active:true}:null,isActiveMember:async m=>active.has(m)}});
 const h=createMemberHttpHandler(bridge);
 const call=async(action,token,body={})=>{const r=await h(new Request('https://synthetic.invalid',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{},body:JSON.stringify({action,body})}));return {status:r.status,data:await r.json()};};
 assert.equal((await call('enroll',null)).status,401);
 const issued=await call('enroll','session-A');assert.equal(issued.status,200);
 const sameCode=await Promise.allSettled([bridge.pair(issued.data.code),bridge.pair(issued.data.code)]);
 assert.equal(sameCode.filter(x=>x.status==='fulfilled').length,1);const a=sameCode.find(x=>x.status==='fulfilled').value;
 const b=await bridge.pair((await call('enroll','session-B')).data.code);
 const listed=await call('devices','session-A');assert.equal(listed.status,200);assert.equal(listed.data.devices.length,1);assert.equal(listed.data.devices[0].deviceId,a.deviceId);assert.ok(!JSON.stringify(listed.data).includes('token'));assert.ok(!JSON.stringify(listed.data).includes('memberId'));
 assert.equal((await call('devices',a.token)).status,403);
 assert.equal((await call('revokeDevice','session-B',{deviceId:a.deviceId})).status,404);
 assert.equal((await call('revokeDevice','session-A',{deviceId:a.deviceId})).status,200);
 await assert.rejects(()=>bridge.handle({action:'status',token:a.token}),/unavailable/);
 assert.equal((await bridge.handle({action:'status',token:b.token})).authenticated,true);
 active.delete('B');assert.equal((await call('enroll','session-B')).status,403);assert.equal((await call('devices','session-B')).status,403);
 }finally{store.close();}
});
test('unused expired code and expired device are refused',async()=>{
 const store=openBridgeStore(':memory:');let now=1000000;try{
 const bridge=createBridge({store,clock:()=>now,repository:{verifyMember:async()=>({id:'A',active:true}),isActiveMember:async()=>true}});
 const old=await bridge.enroll('A');now+=600001;await assert.rejects(()=>bridge.pair(old.code),/Expired/);
 const d=await bridge.pair((await bridge.enroll('A')).code);now+=90*86400000;
 await assert.rejects(()=>bridge.handle({action:'status',token:d.token}),/unavailable/);
 }finally{store.close();}
});
