import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBridge} from './bruecke.mjs';
import {openBridgeStore} from './bridge-store.mjs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('VIVOWERK target profiles preserve complete touch access on two-button watch',()=>{
 const j=read('../monkey.jungle'),a=read('../source/HandgelenkApp.mc'),p=read('../source/HgPrefs.mc');
 assert.match(j,/fenix7pro\.sourcePath = source;source-fenix7pro/);
 assert.match(j,/vivoactive4\.sourcePath = source;source-vivoactive4/);
 assert.match(read('../source-vivoactive4/HgInputProfile.mc'),/return true/);
 assert.match(read('../source-fenix7pro/HgInputProfile.mc'),/return false/);
 assert.match(a,/prefs\.touchRequired=hgTouchFirst\(\)/);
 assert.match(p,/if\(touchRequired\)\{touch=true;return;\}/);
});
test('both member identities independently pair, receive full prescribed sets, save actual reps and reject foreign plans',async()=>{
 const store=openBridgeStore(':memory:');
 const ids={A:'00000000-0000-4000-8000-000000000001',B:'00000000-0000-4000-8000-000000000002'};
 const exercise='00000000-0000-4000-8000-000000000003';
 const saved=[];
 const clock=()=>Date.parse('2026-12-04T18:00:00Z');
 try{
 const bridge=createBridge({store,clock,saveEnabled:true,repository:{
 verifyMember:async s=>s==='session-A'?{id:'A',active:true,role:'admin'}:s==='session-B'?{id:'B',active:true,role:'member'}:null,
 isActiveMember:async m=>m==='A'||m==='B',
 listOwnAvailableWods:async m=>[{kind:'assigned',assignmentId:ids[m],wod:{id:ids[m],name:'Own '+m,format:'Strength',timer_settings:{workout_schema:{items:[{exercise_id:exercise,exercise_name:'Bench press',reps:5,sets:2,load_kg:m==='A'?50:25}]}}}}],
 saveOwnWorkoutAtomic:async(m,p,o)=>{saved.push({m,p,o});return ids[m];}
 }});
 const a=await bridge.pair((await bridge.enroll('session-A')).code),b=await bridge.pair((await bridge.enroll('session-B')).code);
 const pa=(await bridge.plans(a.token,{day:'2026-12-04'})).plans[0],pb=(await bridge.plans(b.token,{day:'2026-12-04'})).plans[0];
 assert.equal(pa.parts[0].items[0].kg,50);assert.equal(pb.parts[0].items[0].kg,25);
 assert.equal(pb.parts[0].items[0].sets,2);assert.equal(pb.parts[0].items[0].reps,5);
 const result=p=>({attemptId:'1000-1',planId:p.planId,workoutDate:'2026-12-04',parts:[{id:'main',elapsed:120,status:'completed',sets:[{key:'0-0',reps:4,kg:22.5,confirmed:true},{key:'0-0',reps:5,kg:25,confirmed:true}]}]});
 await assert.rejects(()=>bridge.save(a.token,result(pb)),/Unknown issued plan/);
 for(const [d,p,m] of [[a,pa,'A'],[b,pb,'B']]){
 const r=result(p);assert.equal((await bridge.save(d.token,r)).logId,ids[m]);assert.equal((await bridge.save(d.token,r)).logId,ids[m]);}
 assert.equal(saved.length,2);
 assert.equal(saved[1].m,'B');assert.deepEqual(saved[1].p.exercises[0].sets,[{reps:4,load_kg:22.5},{reps:5,load_kg:25}]);
 assert.equal(saved[1].o.assignmentId,ids.B);
 assert.notEqual(saved[0].p.save_token,saved[1].p.save_token);
 }finally{store.close();}
});
