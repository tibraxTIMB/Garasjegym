import {createWatchCandidate} from './supabase-watch-adapter.mjs';
const origin='https://fixture.invalid';
const assert=(value,message)=>{if(!value)throw Error(message)};
const post=(path,body,headers={})=>new Request(origin+path,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body)});
Deno.test('enabled route fails closed without valid member or watch credentials',async()=>{
 let rpcCalls=0,authCalls=0;
 const client={rpc:async()=>{rpcCalls++;return {data:null}},auth:{getUser:async()=>{authCalls++;return {error:{message:'Invalid synthetic session'}}}}};
 const h=createWatchCandidate({client,issuer:origin+'/auth/v1',enabled:true,allowedOrigins:[origin]});
 assert((await h(post('/member',{action:'enroll'}))).status===401,'missing member token');
 assert((await h(post('/member',{action:'enroll'},{Authorization:'Bearer e30.e30.invalid',Origin:origin}))).status===403,'unverified member');
 assert(authCalls===1,'member credential verification');
 assert((await h(post('/member',{action:'enroll'},{Authorization:'Bearer e30.e30.invalid',Origin:'https://untrusted.invalid'}))).status===403,'disallowed origin');
 assert(authCalls===1,'origin rejected before auth');
 assert((await h(post('/',{action:'status'}))).status===401,'missing watch token');
 assert((await h(post('/',{action:'status'},{Authorization:'Bearer '+'x'.repeat(43)}))).status===403,'unknown watch token');
 assert(rpcCalls===1,'only hashed watch credential lookup');
 const preflight=await h(new Request(origin+'/member',{method:'OPTIONS',headers:{Origin:origin}}));
 assert(preflight.status===204&&preflight.headers.get('Access-Control-Allow-Origin')===origin,'exact origin allowed');
 assert((await h(post('/',{action:'pair',body:{code:'bad'}}))).status===401,'invalid pairing code');
});

Deno.test('pilot authenticates a registered device but rejects save before any result mutation',async()=>{
 const token='x'.repeat(43),device='00000000-0000-4000-8000-000000000004',member='00000000-0000-4000-8000-000000000005';
 const ops=[];const client={rpc:async(_name,args)=>{const op=args.p_request.op;ops.push(op);if(op==='findDevice')return {data:{id:device,memberId:member,expires:Date.now()+600000}};if(op==='active')return {data:true};throw Error('Unexpected RPC '+op)},auth:{getUser:async()=>{throw Error('Unexpected member auth')}}};
 const h=createWatchCandidate({client,issuer:origin+'/auth/v1',enabled:true,allowedOrigins:[origin]});
 const headers={Authorization:'Bearer '+token};const status=await h(post('/',{action:'status'},headers));assert(status.status===200,'status accepted');assert((await status.json()).saveEnabled===false,'pilot reports save disabled');
 const save=await h(post('/',{action:'save',body:{attemptId:'1-1'}},headers));assert(save.status===503,'save blocked');assert((await save.json()).error.includes('keep local result'),'explicit retryable message');assert(ops.join(',')==='findDevice,active,findDevice,active','no claim, plan lookup, or save RPC');
});
