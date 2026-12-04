import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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

// Run the actual swipe implementation against both hardware profiles, not an invented UI.
test('Vivoactive data pages use vertical gestures; right swipe returns to timer without LAP',()=>{
 const a=read('../source/HandgelenkApp.mc');
 const start=a.indexOf('    function swipe(direction) {'),end=a.indexOf('    function hold(x,y)',start);
 const raw=a.slice(start+'    function swipe(direction) {'.length,end).trim().slice(0,-1);
 const Ui={SWIPE_UP:1,SWIPE_DOWN:2,SWIPE_LEFT:3,SWIPE_RIGHT:4,requestUpdate(){}};
 const swipe=vm.runInNewContext('(function(direction){with(this){'+raw+'}})',{Ui});
 for(const screen of [2,3,11,16,26,27]){
  const actions=[];const x={screen,engine:{state:1,prep:false},prefs:{touchRequired:true},touchTraining:true,acceptGesture:()=>true,livePage:d=>actions.push(d),lapScroll:2,pulseZones:true,back:()=>{throw Error('unexpected LAP')}};
  swipe.call(x,Ui.SWIPE_UP);swipe.call(x,Ui.SWIPE_DOWN);assert.deepEqual(actions,[1,-1]);
  swipe.call(x,Ui.SWIPE_RIGHT);assert.equal(x.screen,2);assert.equal(x.lapScroll,0);assert.equal(x.pulseZones,false);assert.deepEqual(actions,[1,-1]);
  x.prefs.touchRequired=false;swipe.call(x,Ui.SWIPE_RIGHT);assert.equal(actions.at(-1),-1);
  x.engine.prep=true;swipe.call(x,Ui.SWIPE_UP);assert.equal(actions.length,3);
 }
});
test('full touch buttons have disjoint visible safe targets',()=>{
 const a=read('../source/HandgelenkApp.mc');const geo=a.slice(a.indexOf('function hgRect(id)'),a.indexOf('class Uhrwerk {'));
 const {rect,hit}=vm.runInNewContext(geo+';({rect:hgRect,hit:hgHit})');
 for(const id of [0,1]){const [x,y,w,h]=rect(id);assert.ok(w>=44&&h>=34);for(const xx of [x,x+w])for(const yy of [y,y+h])assert.ok(Math.hypot(xx-130,yy-130)<=127.5);for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){assert.equal(hit(id,xx,yy),true);assert.equal(hit(1-id,xx,yy),false);}}
 assert.equal(hit(0,151,205),false);assert.equal(hit(1,151,205),false);
});
