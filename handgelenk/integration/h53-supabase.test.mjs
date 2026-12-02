import test from 'node:test';import assert from 'node:assert/strict';import {createSupabaseWatchAdapter,createWatchCandidate} from './supabase-watch-adapter.mjs';import {readFileSync} from 'node:fs';
const id='00000000-0000-4000-8000-000000000001',session='00000000-0000-4000-8000-000000000002',device='00000000-0000-4000-8000-000000000003',hash='a'.repeat(64),issuer='https://fixture.invalid/auth/v1',clock=()=>1000000;
const makeJwt=claims=>'e30.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.sig';
test('real-shaped auth and device adapter rejects unverified or inactive sessions and never accepts caller-supplied member as auth',async()=>{
 const calls=[];let verified=true,active=true;
 const client={auth:{getUser:async()=>verified?{data:{user:{id}}}:{error:{}}},rpc:async(name,args)=>{assert.equal(name,'gg_watch_edge_query');calls.push(args.p_request);return {data:args.p_request.op==='catalogue'?[]:active}}};
 const a=createSupabaseWatchAdapter({client,issuer,clock});const claims={sub:id,iss:issuer,session_id:session,role:'authenticated',aud:'authenticated',exp:2000};
 assert.deepEqual(await a.repository.verifyMember(makeJwt(claims)),{id,active:true});
 assert.deepEqual(calls[0],{op:'session',member:id,session});
 verified=false;assert.equal(await a.repository.verifyMember(makeJwt(claims)),null);verified=true;
 assert.equal(await a.repository.verifyMember(makeJwt({...claims,sub:device})),null);
 active=false;assert.equal(await a.repository.verifyMember(makeJwt(claims)),null);active=true;
 await assert.rejects(()=>a.repository.listOwnAvailableWods(id,'2026-12-02',{}),/Unbound device/);
 await a.repository.listOwnAvailableWods(id,'2026-12-02',{id:device,tokenHash:hash});
 assert.deepEqual(calls.at(-1),{op:'catalogue',member:id,device,tokenHash:hash,day:'2026-12-02'});
 await a.repository.saveOwnWorkoutAtomic(id,{save_token:session},{device:{id:device,tokenHash:hash},planId:'p',attemptId:'1-1',digest:hash,assignmentId:null});
 assert.equal(calls.at(-1).op,'save');assert.equal(calls.at(-1).member,id);assert.equal(calls.at(-1).tokenHash,hash);
});
test('candidate disabled by default and cross-origin member requests rejected before auth',async()=>{
 assert.equal((await createWatchCandidate()(new Request('https://fixture.invalid/member'))).status,503);
 const h=createWatchCandidate({client:{rpc(){throw Error('unexpected')},auth:{getUser(){throw Error('unexpected')}}},issuer,enabled:true,allowedOrigins:['https://trusted.invalid']});
 assert.equal((await h(new Request('https://fixture.invalid/member',{method:'OPTIONS',headers:{Origin:'https://evil.invalid'}}))).status,403);
 const ok=await h(new Request('https://fixture.invalid/member',{method:'OPTIONS',headers:{Origin:'https://trusted.invalid'}}));assert.equal(ok.status,204);assert.equal(ok.headers.get('Access-Control-Allow-Origin'),'https://trusted.invalid');
});
test('SQL is service-only and scoped, UI is disabled by default and not configurable by user URL',()=>{
 const sql=readFileSync(new URL('./watch-pg-candidate.sql',import.meta.url),'utf8'),ui=readFileSync(new URL('../../v2/src/components/GarminWatchSettings.jsx',import.meta.url),'utf8');
 for(const name of ['pairs','devices','plans','attempts'])assert.match(sql,new RegExp('ALTER TABLE gg_watch_private\\.'+name+' ENABLE ROW LEVEL SECURITY'));
 assert.match(sql,/REVOKE ALL ON FUNCTION public.gg_watch_edge_query\(jsonb\) FROM PUBLIC,anon,authenticated/);
 assert.match(sql,/a.member_id=m AND a.status IN/);assert.match(sql,/row_value->>'memberId'<>m::text/);assert.match(sql,/SET LOCAL ROLE authenticated;\s+log_id_value:=public.save_workout_with_pt_links\(v,assignment_value,NULL\);\s+SET LOCAL ROLE service_role;/);
 assert.match(ui,/VITE_GG_WATCH_ENABLED==='true'/);assert.match(ui,/VITE_SUPABASE_URL/);assert.match(ui,/redirect:'error'/);
});
