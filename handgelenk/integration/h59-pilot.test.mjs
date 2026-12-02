import test from 'node:test';import assert from 'node:assert/strict';import {createWatchCandidate} from './supabase-watch-adapter.mjs';
const member='00000000-0000-4000-8000-000000000001',device='00000000-0000-4000-8000-000000000002',issuer='https://fixture.invalid/auth/v1',token='a'.repeat(43);
test('pilot is fail closed before result claim or write, with authenticated status',async()=>{
 const calls=[];const client={auth:{getUser:async()=>null},rpc:async(_n,{p_request:r})=>{calls.push(r.op);if(r.op==='findDevice')return {data:{id:device,memberId:member,expires:Date.now()+600000}};if(r.op==='active')return {data:true};throw Error('Unexpected write or lookup')}};
 const h=createWatchCandidate({client,issuer,enabled:true});
 const call=async(action)=>{const r=await h(new Request('https://fixture.invalid',{method:'POST',headers:{Authorization:'Bearer '+token},body:JSON.stringify({action,body:{attemptId:'1-1'}})}));return {status:r.status,data:await r.json()}};
 assert.deepEqual(await call('status'),{status:200,data:{authenticated:true,deviceId:device,saveEnabled:false}});
 assert.deepEqual(await call('save'),{status:503,data:{error:'Result sync disabled; keep local result'}});
 assert.deepEqual(calls,['findDevice','active','findDevice','active']);
});
