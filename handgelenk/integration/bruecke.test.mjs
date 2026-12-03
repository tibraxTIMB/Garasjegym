import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWatchPlan,makeWatchPayload} from './minimalwerk.mjs';
import {createBridge} from './bruecke.mjs';
const id='00000000-0000-4000-8000-000000000001',ex='00000000-0000-4000-8000-000000000002';
const item={exercise_id:ex,exercise_name:'Bench press',reps:5,load_kg:50,sets:3};
const wod={id,name:'Synthetic EMOM',format:'E1.25MOM',timer_settings:{workout_schema:{duration_seconds:225,interval:{work_every_seconds:75},items:[item]}}};
test('exact second EMOM, immutable original, fail closed partner/complex',()=>{
 const before=JSON.stringify(wod),p=compileWatchPlan(wod);assert.equal(p.parts[0].every,75);assert.equal(p.parts[0].slots,3);assert.equal(JSON.stringify(wod),before);
 assert.throws(()=>compileWatchPlan({...wod,timer_settings:{workout_schema:{...wod.timer_settings.workout_schema,wod_engine:{participation:'partner'}}}}),/individual/);
 assert.throws(()=>compileWatchPlan({...wod,timer_settings:{workout_schema:{...wod.timer_settings.workout_schema,items:[{...item,is_complex:true}]}}}),/Complex/);
});
test('prescription never equals actual, confirmed results only, unknown load retained',()=>{
 const p={...compileWatchPlan(wod),planId:'a'};
 const result={planId:'a',parts:[{id:'main',elapsed:225,status:'time_cap',sets:[]}]};
 const opt={saveToken:id,workoutDate:'2026-11-01'};
 assert.throws(()=>makeWatchPayload(p,result,opt),/No measured/);
 result.parts[0].sets=[{key:'0-0',reps:4,kg:null,confirmed:true}];
 const payload=makeWatchPayload(p,result,opt);assert.deepEqual(payload.exercises[0].sets,[{reps:4,load_kg:null}]);assert.equal(payload.result_data.participation_verified,'individual');
 result.parts[0].sets[0].confirmed=false;assert.throws(()=>makeWatchPayload(p,result,opt),/confirmed/);
});
test('multi-part warmup is excluded from measurements and order preserved',()=>{
 const p=compileWatchPlan({id,name:'Synthetic session',format:'Samansett økt',timer_settings:{workout_schema:{items:[{...item,block_id:'w'},{...item,block_id:'a'}],composite_blocks:[{id:'w',title:'Warmup',format:'AMRAP',minutes:2,warmup_group:'w',transitionMode:'manual'},{id:'a',format:'AMRAP',minutes:5}]}}});
 assert.equal(p.parts.length,2);assert.equal(p.parts[0].warm,true);
 p.planId='b';const r={planId:'b',parts:[{id:'w',elapsed:120,status:'time_cap',sets:[]},{id:'a',elapsed:300,status:'time_cap',sets:[],rounds:4,extra:2}]};
 const out=makeWatchPayload(p,r,{saveToken:id,workoutDate:'2026-11-01'});assert.equal(out.exercises.length,1);assert.equal(out.score_rounds,4);assert.equal(out.score_reps,2);
});
test('one-time pairing, revocation, scoped plans, idempotent save and conflicting retry',async()=>{
 let time=1000,calls=0;const pairs=new Map(),devices=new Map(),plans=new Map(),attempts=new Map();
 const store={issuePair:async(k,v)=>pairs.set(k,v),consumePair:async(k,v)=>{const p=pairs.get(k);if(!p||p.expires<=v.now)return null;pairs.delete(k);const d={...v,memberId:p.memberId};devices.set(v.tokenHash,d);return d;},findDevice:async k=>devices.get(k),putPlan:async(d,k,p)=>plans.set(d+':'+k,p),getPlan:async(d,k)=>plans.get(d+':'+k),claimAttempt:async(d,a,h)=>{const k=d+':'+a,old=attempts.get(k);if(old&&old.digest!==h)return null;if(old)return old;const v={digest:h};attempts.set(k,v);return v;},ackAttempt:async(d,a,h,logId)=>{attempts.get(d+':'+a).logId=logId;}};
 const repository={verifyMember:async s=>s==='valid'?{id:'member-A',active:true}:null,isActiveMember:async m=>m==='member-A',listOwnAvailableWods:async m=>{assert.equal(m,'member-A');return [{kind:'daily',wod}];},saveOwnWorkoutAtomic:async(m,p)=>{assert.equal(m,'member-A');assert.ok(p.save_token);calls++;return 'saved-log';}};
 const bridge=createBridge({repository,store,clock:()=>time});
 await assert.rejects(()=>bridge.enroll('bad'),/membership/);
 const e=await bridge.enroll('valid'),device=await bridge.pair(e.code);await assert.rejects(()=>bridge.pair(e.code),/used/);
 const l=await bridge.plans(device.token,{day:'2026-11-01'});const p=l.plans[0];
 const r={attemptId:'123-1',planId:p.planId,workoutDate:'2026-11-01',parts:[{id:'main',elapsed:225,status:'time_cap',sets:[{key:'0-0',reps:5,kg:50,confirmed:true}]}]};
 assert.equal((await bridge.save(device.token,r)).logId,'saved-log');assert.equal((await bridge.save(device.token,r)).logId,'saved-log');assert.equal(calls,1);
 r.parts[0].sets[0].reps=6;await assert.rejects(()=>bridge.save(device.token,r),/changed/);
 time+=91*86400000;await assert.rejects(()=>bridge.plans(device.token,{day:'2026-11-01'}),/unavailable/);
});

test('valid device contact renews without pairing, expired or revoked devices never renew',async()=>{let now=1000000,touches=0;const d={id:'device',memberId:'member',expires:now+1000,revoked:false};const store={findDevice:async()=>d,touchDevice:async(k,id,m)=>{assert.equal(id,'device');assert.equal(m,'member');touches++;d.lastSeen=now;d.expires=now+90*86400000;return true;}};const b=createBridge({store,repository:{isActiveMember:async()=>true},clock:()=>now});assert.equal((await b.handle({action:'status',token:'a'.repeat(43),body:{}})).deviceId,'device');assert.equal(touches,1);now+=1000;await b.handle({action:'status',token:'a'.repeat(43),body:{}});assert.equal(touches,1);d.revoked=true;await assert.rejects(()=>b.handle({action:'status',token:'a'.repeat(43),body:{}}));d.revoked=false;now=d.expires+1;await assert.rejects(()=>b.handle({action:'status',token:'a'.repeat(43),body:{}}));assert.equal(touches,1);});
