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
 for(const id of [0,1]){const [x,y,w,h]=rect(id);assert.ok(w>=44&&h>=40);for(const xx of [x,x+w])for(const yy of [y,y+h])assert.ok(Math.hypot(xx-130,yy-130)<=127.5);for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){assert.equal(hit(id,xx,yy),true);assert.equal(hit(1-id,xx,yy),false);}}
 assert.equal(hit(0,156,205),false);assert.equal(hit(1,156,205),false);
});

function sourceMethod(src,name,context){const start=src.indexOf('    function '+name+'(');assert.ok(start>=0,name);const begin=src.indexOf('{',start);let d=1,end=begin+1;while(d){if(src[end]==='{')d++;else if(src[end]==='}')d--;end++;}return vm.runInNewContext('(function('+src.slice(src.indexOf('(',start)+1,src.indexOf(')',start))+'){with(this){'+src.slice(begin+1,end-1).replace(/"([A-Za-z]+)"=>/g,'"$1":')+'}})',context);}
test('VIVOWERK exercise and dose holds open safe destinations without recording',()=>{
 const src=read('../source/HandgelenkApp.mc'),hold=sourceMethod(src,'liveHold',{Ui:{requestUpdate(){}}});
 for(const mode of [0,1,2,3,4,5,6])for(const warm of [true,false])for(const active of [true,false]){
 const actions=[];const x={prefs:{touchRequired:true},touchTraining:true,screen:2,engine:{state:1,prep:false,mode},program:{active,part:()=>({warm})},acceptGesture:()=>true,openLiveOverview:()=>actions.push('overview'),openCommand:()=>actions.push('menu'),openStrength:()=>actions.push('editor'),back:()=>{throw Error('LAP')},select:()=>{throw Error('confirm')}};
 assert.equal(hold.call(x,130,151),true);assert.deepEqual(actions,active?['overview']:[]);actions.length=0;
 assert.equal(hold.call(x,130,173),true);
 assert.deepEqual(actions,active?(!warm&&[1,2,3,6].includes(mode)?['menu']:['overview']):mode===6?['editor']:[]);
 actions.length=0;assert.equal(hold.call(x,100,205),false);assert.deepEqual(actions,[]);
 x.engine.prep=true;assert.equal(hold.call(x,130,151),false);x.engine.prep=false;x.prefs.touchRequired=false;assert.equal(hold.call(x,130,173),false);assert.deepEqual(actions,[]);
 }
});
test('release tap after hold is suppressed only nearby and within time window',()=>{
 const fn=sourceMethod(read('../source/HandgelenkApp.mc'),'suppressHoldTap',{tickDelta:(a,b)=>a-b});
 const make=()=>({lastHoldTick:1000,lastHoldX:130,lastHoldY:173});
 const a=make();assert.equal(fn.call(a,134,175,1550),true);assert.equal(fn.call(a,134,175,1600),false);
 const b=make();assert.equal(fn.call(b,200,210,1150),false);assert.equal(fn.call(b,130,173,1701),false);assert.equal(b.lastHoldTick,null);
 assert.equal(fn.call(make(),130,173,999),false);
});

test('timed strength immediate second press preserves the active set and does not log',()=>{
 const src=read('../source/HandgelenkApp.mc');let now=10000;let calls=0;const fn=sourceMethod(src,'timedSetAction',{Sys:{getTimer:()=>now},Time:{now:()=>({value:()=>Math.floor(now/1000)})},tickDelta:(a,b)=>a-b,Ui:{requestUpdate(){}}});
 const x={engine:{state:1},program:{totalSets:()=>0,remainingSets:()=>3,quickEligible:()=>true},timedStrength:()=>true,setStartEpoch:null,setStartTick:null,setTiming:null,startedAt:1,vibrate(){},confirmPlanSet(){calls++}};
 fn.call(x);assert.equal(x.setStartTick,10000);now=10200;fn.call(x);assert.equal(calls,0);assert.equal(x.setStartTick,10000);
 now=12500;fn.call(x);assert.equal(calls,1);assert.equal(x.setStartTick,null);assert.equal(x.setTiming.durationSeconds,2);
});
test('explicit work confirmation is distinct from phase vibration, and pause offers touch menu',()=>{
 const a=read('../source/HandgelenkApp.mc'),f=read('../source/Zifferblatt.mc');assert.match(a,/cue==8/);assert.match(a,/screen=2;vibrate\(storageOk\?8:3\)/);assert.match(f,/v\.prefs\.touchRequired\)\{button\(dc,66,206,128,30,"Meir"/);
});

test('all settings and data-page touch rectangles have large disjoint circular targets',()=>{
 const a=read('../source/HandgelenkApp.mc');const geo=a.slice(a.indexOf('function hgRect(id)'),a.indexOf('class Uhrwerk {'));
 const {rect,hit}=vm.runInNewContext(geo+';({rect:hgSettingRect,hit:hgSettingHit})');
 for(let i=0;i<3;i++){const [x,y,w,h]=rect(i);assert.equal(h,42);for(const xx of [x,x+w])for(const yy of [y,y+h])assert.ok(Math.hypot(xx-130,yy-130)<=127.5);for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)assert.equal(hit(xx,yy),i);}
 assert.equal(hit(130,103),-1);assert.equal(hit(130,151),-1);
});
test('new local display snapshot retains exact actual sets and maps name within its own part',()=>{
 const src=read('../source/HandgelenkApp.mc');
 // Run full source method in one realm with native compatibility shims.
 const begin=src.indexOf('    function historySetsSnapshot(){');const stop=src.indexOf('    function resultSnapshot',begin);
 const body=src.slice(begin+'    function historySetsSnapshot(){'.length,stop).trim().slice(0,-1);
 const ctx=vm.createContext({});vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(x){this.push(x)};String.prototype.equals=function(x){return this==x}',ctx);
 const snapshot=vm.runInContext('(function(){with(this){'+body+'}})',ctx);
 const x=vm.runInContext('({program:{active:true,plan:{parts:[{id:"a",items:[{key:"same",name:"Benkpress"}]},{id:"b",items:[{key:"same",name:"Roing"}]}]},results:[{id:"a",sets:[{key:"same",reps:4,kg:25,confirmed:true},{key:"same",reps:5,kg:99,confirmed:false}]}],partIndex:1,partRecorded:false,rows:[{key:"same",reps:8,kg:null,confirmed:true}]}})',ctx);
 assert.deepEqual(JSON.parse(JSON.stringify(snapshot.call(x))),[["Benkpress",4,25],["Roing",8,null]]);
 x.program.partRecorded=true;assert.deepEqual(JSON.parse(JSON.stringify(snapshot.call(x))),[["Benkpress",4,25]]);
});

// The physical controls are the primary route during hard training. Both models
// execute the same action handler; simulate the actual event codes at the delegate.
test('VIVOWERK V11 physical keys reach start pause and registration on both hardware profiles',()=>{
 const src=read('../source/HandgelenkApp.mc');
 const Ui={KEY_ENTER:1,KEY_START:2,KEY_ESC:3,KEY_LAP:4,KEY_MENU:5,KEY_UP:6,KEY_DOWN:7};
 const fn=sourceMethod(src,'onKey',{Ui});
 for(const profile of [{name:'vivoactive4',select:Ui.KEY_ENTER,lap:Ui.KEY_ESC},{name:'fenix7pro',select:Ui.KEY_START,lap:Ui.KEY_LAP}]){
  for(const screen of [2,3,11,16,26,27,7,17,19]){
   const actions=[];const view={screen,commandOpen:false,select:()=>actions.push('start/pause/confirm'),back:()=>{actions.push('back/lap');return true;},openCommand:()=>actions.push('menu')};
   const press=key=>fn.call({view},{getKey:()=>key});
   assert.equal(press(profile.select),true,profile.name);assert.equal(press(profile.lap),true,profile.name);assert.equal(press(Ui.KEY_MENU),true,profile.name);
   assert.deepEqual(actions,['start/pause/confirm','back/lap','menu'],profile.name+' '+screen);
  }
 }
 const actions=[];const view={commandOpen:true,commandSelect:()=>actions.push('choose'),closeCommand:()=>actions.push('close'),select:()=>{throw Error('underlying action')},back:()=>{throw Error('underlying LAP')}};
 assert.equal(fn.call({view},{getKey:()=>Ui.KEY_ENTER}),true);
 assert.equal(fn.call({view},{getKey:()=>Ui.KEY_ESC}),true);assert.deepEqual(actions,['choose','close']);
});
test('VIVOWERK V11 sweat-safe pause correction opens menu, never invokes undo or finish by a stray tap',()=>{
 const a=read('../source/HandgelenkApp.mc');
 const fn=sourceMethod(a,'tap',{Ui:{requestUpdate(){}}});
 const run=(x,y,touchRequired=true)=>{const events=[];const v={screen:19,engine:{state:2},prefs:{touchRequired},touchTraining:true,acceptGesture:()=>true,pauseChoice:0,pauseOptions:()=>({size:()=>3}),pauseAction(){events.push('pause-action:'+this.pauseChoice)},openCommand(){events.push('menu')},undoLast(){throw Error('implicit undo')},finishRecording(){throw Error('implicit save')}};fn.call(v,x,y);return events;};
 assert.deepEqual(run(130,221),['menu']);
 assert.deepEqual(run(130,221,false),[]);
 assert.deepEqual(run(130,200),[]);
 assert.deepEqual(run(20,221),[]);
 assert.deepEqual(run(130,85),['pause-action:0']);
 assert.deepEqual(run(130,175),['pause-action:2']);
});
