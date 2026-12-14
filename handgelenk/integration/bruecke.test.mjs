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


test('mixed ladder with fixed companion movements preserves ten rounds and cap, including partial results',()=>{
 const row=(i,name,reps)=>({exercise_id:ex,exercise_name:name,sort_order:i,block_id:'b',levels:{rx:{reps,loadMode:'none'}}});
 const items=[{...item,block_id:'a',sort_order:1},row(2,'Cluster','1-2-3-4-5-6-7-8-9-10'),row(3,'Burpee','3'),row(4,'Sit-up','5')];
 const w={id,name:'Mixed ladder regression',format:'Samansett økt',timer_settings:{workout_schema:{items,composite_blocks:[{id:'a',format:'Strength',minutes:17},{id:'b',format:'For Time',minutes:14,rounds:10}]}}};
 const p=compileWatchPlan(w);p.planId='mixed';const b=p.parts[1];
 assert.equal(b.seconds,840);assert.equal(b.roundGoal,10);assert.deepEqual(b.items[0].roundReps,[1,2,3,4,5,6,7,8,9,10]);assert.deepEqual(b.items.slice(1).map(x=>x.reps),[3,5]);
 const opt={saveToken:id,workoutDate:'2026-12-07'},result={planId:'mixed',parts:[{id:'a',elapsed:120,status:'incomplete',sets:[]},{id:'b',elapsed:840,status:'time_cap',sets:[],rounds:4,splits:[60,130,205,290]}]};
 const out=makeWatchPayload(p,result,opt);assert.equal(out.result_data.block_summary[1].roundsCompleted,4);assert.equal(out.result_data.completed,false);assert.ok(out.exercises.every(x=>x.sets.length===0));
 result.parts[1].status='completed';assert.throws(()=>makeWatchPayload(p,result,opt),/Incomplete prescribed/);
 result.parts[1].rounds=10;result.parts[1].elapsed=700;result.parts[1].splits=Array.from({length:10},(_,i)=>(i+1)*70);assert.equal(makeWatchPayload(p,result,opt).result_data.block_summary[1].roundsCompleted,10);
 const bad=structuredClone(w);bad.timer_settings.workout_schema.items[2].levels.rx.reps='3-4';assert.throws(()=>compileWatchPlan(bad),/Incompatible/);
});

test('short pairing requires explicit capability and server opt-in; legacy stays available',async()=>{
 const claims=[],starts=[];
 const store={
  startChallenge:async(...args)=>{starts.push(['legacy',...args]);return true},
  startShortChallenge:async(...args)=>{starts.push(['short',...args]);return true},
  claimChallenge:async(...args)=>{claims.push(['legacy',...args]);return true},
  claimShortChallenge:async(...args)=>{claims.push(['short',...args]);return true}
 };
 const repository={verifyMember:async s=>s==='valid'?{id,active:true}:null,isActiveMember:async m=>m===id};
 const off=createBridge({store,repository}),on=createBridge({store,repository,shortPairingEnabled:true});
 const request={action:'pairStart',body:{physicalId:'watch-test-unsupported',codeFormat:'digits6'}};
 const legacy=await off.handle(request);assert.match(legacy.code,/^[0-9A-F]{12}$/);assert.equal(legacy.expiresInSeconds,600);
 await assert.rejects(()=>off.claimCode('valid','123456'),/Invalid pairing code/);
 const short=await on.handle(request);assert.match(short.code,/^[0-9]{6}$/);assert.equal(short.expiresInSeconds,300);assert.match(short.pollToken,/^[A-Za-z0-9_-]{43}$/);
 assert.equal(starts.at(-1)[0],'short');assert.notEqual(starts.at(-1)[2],short.code);
 await assert.rejects(()=>on.claimCode('invalid',short.code),/Active membership/);
 await on.claimCode('valid',short.code);assert.equal(claims.at(-1)[0],'short');assert.equal(claims.at(-1)[1],starts.at(-1)[2]);
 const old=await on.handle({action:'pairStart',body:{}});assert.match(old.code,/^[0-9A-F]{12}$/);
 await on.claimCode('valid',old.code);assert.equal(claims.at(-1)[0],'legacy');
})


test('unsupported daily is identified separately from executable library plans',async()=>{
 const now=1000000,device={id:'device',memberId:'member',expires:now+100000,revoked:false};
 const invalid={...wod,name:'Unsupported daily',timer_settings:{workout_schema:{...wod.timer_settings.workout_schema,wod_engine:{participation:'partner'}}}};
 const b=createBridge({clock:()=>now,store:{findDevice:async()=>device,putPlan:async()=>{}},repository:{isActiveMember:async()=>true,listOwnAvailableWods:async()=>[{kind:'daily',wod:invalid},{kind:'library',wod}]}});
 const response=await b.plans('a'.repeat(43),{day:'2026-12-13'});
 assert.equal(response.plans.length,1);
 assert.equal(response.plans[0].kind,'library');
 assert.equal(response.unsupported.length,1);
 assert.equal(response.unsupported[0].kind,'daily');
 assert.equal(response.unsupported[0].title,'Unsupported daily');
 assert.match(response.unsupported[0].reason,/individual/);
});


test('box strength backoff and fixed-dose DT compile without artificial reps or duplicate WOD',()=>{
 const lift={...item,block_id:'a',side_mode:'both',reps:null,levels:{rx:{reps:'6',sets:'1',loadMode:'rir',rirRange:'1-2'}}};
 const back={...lift,levels:{rx:{reps:'',sets:'1',maxReps:true,loadMode:'rir',rirRange:'1-2',instruction:'Maks reps, 15 % lettare enn toppsettet'}}};
 const items=[lift,back,...[12,9,6].map(reps=>({...item,block_id:'b',sets:null,reps,levels:{rx:{reps:String(reps),loadMode:'kg',loadKgMen:'70',loadKgWomen:'48'}}}))];
 const w={id,name:'Box test',format:'Samansett økt',timer_settings:{workout_schema:{items,composite_blocks:[{id:'a',format:'Strength',minutes:17},{id:'b',format:'For Time',minutes:15,rounds:5}]}}};
 const before=JSON.stringify(w),p=compileWatchPlan(w,{variant:'men'});p.planId='box';
 assert.equal(JSON.stringify(w),before);
 assert.equal(p.parts[0].items[1].reps,null);assert.equal(p.parts[0].items[1].maxReps,true);assert.equal(p.parts[0].items[1].sets,1);
 assert.equal(p.parts[1].roundGoal,5);assert.equal(p.parts[1].seconds,900);assert.deepEqual(p.parts[1].items.map(x=>x.reps),[12,9,6]);assert.deepEqual(p.parts[1].items.map(x=>x.kg),[70,70,70]);
 const actual={planId:'box',parts:[{id:'a',elapsed:600,status:'completed',sets:[{key:'0-0',confirmed:true,reps:6,kg:40},{key:'0-1',confirmed:true,reps:11,kg:34}]}]};
 const result=makeWatchPayload(p,actual,{saveToken:id,workoutDate:'2026-12-14'});
 assert.deepEqual(result.exercises[1].sets,[{reps:11,load_kg:34}]);
 const bad=structuredClone(w);delete bad.timer_settings.workout_schema.items[1].levels.rx.maxReps;
 assert.throws(()=>compileWatchPlan(bad),/Strength requires/);
});

test('row intervals retain exact work/rest timing and elapsed time without invented reps, meters or calories',()=>{
 const rowing={...item,exercise_name:'Row',sets:null,reps:null,load_kg:null,meters:250};
 const w={id,name:'Row test',format:'Row Intervals',timer_settings:{workout_schema:{items:[rowing],duration_seconds:150,rounds:3,interval:{work_seconds:40,rest_seconds:15}}}};
 const p=compileWatchPlan(w);p.planId='row';
 assert.equal(p.parts[0].mode,3);assert.equal(p.parts[0].slots,3);assert.equal(p.parts[0].seconds,150);assert.equal(p.parts[0].items[0].distanceMeters,250);
 const result=makeWatchPayload(p,{planId:'row',parts:[{id:'main',elapsed:150,status:'completed',sets:[],splits:[40,95]}]},{saveToken:id,workoutDate:'2026-12-14'});
 assert.equal(result.result_data.elapsed_seconds,150);
 assert.equal(result.result_data.block_summary[0].completed,true);
 assert.equal(result.result_data.completed,false);
 assert.deepEqual(result.exercises[0].sets,[]);
 assert.equal(result.score_reps,null);assert.equal(result.score_time_seconds,null);
 assert.throws(()=>compileWatchPlan({...w,timer_settings:{workout_schema:{...w.timer_settings.workout_schema,duration_seconds:165}}}),/Ambiguous/);
});
test('individual station circuit uses explicit rotation, measured open reps and exact total duration',()=>{
 const stations=[{...item,sets:null,reps:null,reps_mode:'amrap'},{...item,sets:null,reps:8}];
 const w={id,name:'Station test',format:'Stasjonssirkel',timer_settings:{workout_schema:{items:stations,duration_seconds:225,station_circuit:{rotation:'all_rotate_together',station_count:2,work_seconds:45,transition_seconds:15,rounds:2}}}};
 const p=compileWatchPlan(w);p.planId='station';
 assert.equal(p.parts[0].slots,4);assert.equal(p.parts[0].seconds,225);assert.equal(p.parts[0].includeFinalRest,false);assert.equal(p.parts[0].items[0].maxReps,true);assert.equal(p.parts[0].items[0].reps,null);
 const result=makeWatchPayload(p,{planId:'station',parts:[{id:'main',elapsed:225,status:'completed',sets:[{key:'0-0',confirmed:true,reps:11,kg:null},{key:'0-1',confirmed:true,reps:8,kg:50}],splits:[40,100]}]},{saveToken:id,workoutDate:'2026-12-14'});
 assert.deepEqual(result.exercises.map(x=>x.sets),[[{reps:11,load_kg:null}],[{reps:8,load_kg:50}]]);
 assert.equal(result.result_data.completed,false);
 for(const circuit of [{...w.timer_settings.workout_schema.station_circuit,station_count:3},{...w.timer_settings.workout_schema.station_circuit,rotation:'partner'}]){
  assert.throws(()=>compileWatchPlan({...w,timer_settings:{workout_schema:{...w.timer_settings.workout_schema,station_circuit:circuit}}}),/Station circuit/);
 }
});
