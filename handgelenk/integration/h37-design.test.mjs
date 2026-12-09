import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const ctx=vm.createContext({minValue:Math.min,maxValue:Math.max,tickDelta:(a,b)=>a-b,M:{sqrt:Math.sqrt},Ui:{requestUpdate(){}},Sys:{getTimer:()=>10000}});
function method(src,name){const from=src.indexOf('    function '+name+'('),begin=src.indexOf('{',from);assert.ok(from>=0,name);let depth=1,end=begin+1;while(depth){if(src[end]==='{')depth++;else if(src[end]==='}')depth--;end++;}
 const args=src.slice(src.indexOf('(',from)+1,src.indexOf(')',from));
 const body=src.slice(begin+1,end-1).replaceAll('.toNumber()','').replace(/"([A-Za-z]+)"=>/g,'"$1":');
 return vm.runInContext('(function('+args+'){with(this){'+body+'}})',ctx);}
const fraction=method(face,'phaseFraction'),rest=method(face,'phaseRest'),half=method(face,'focusHalf');
test('ring follows the displayed countdown: AMRAP, EMOM, interval work/rest, prep and stop',()=>{
 const e={mode:0,state:1,prep:false,elapsed:()=>30000,limit:()=>60000,every:60,work:20,rest:10};
 assert.equal(fraction(e,0),.5);e.mode=1;e.elapsed=()=>75000;assert.equal(fraction(e,0),.75);
 e.mode=2;e.elapsed=()=>10000;assert.equal(fraction(e,0),.5);assert.equal(rest(e,0),false);
 e.elapsed=()=>25000;assert.equal(fraction(e,0),.5);assert.equal(rest(e,0),true);
 e.state=2;assert.equal(rest(e,0),true);assert.equal(fraction(e,0),.5);
 e.prep=true;e.prepMillis=3000;e.prepUntil=2000;assert.equal(fraction(e,500),.5);
 e.prep=false;e.state=3;assert.equal(fraction(e,0),0);
});
test('countdown geometry bounded across 30000 synthetic states',()=>{
 for(let i=0;i<30000;i++){
  const e={mode:i%7,state:i%4,prep:i%11===0,prepMillis:3000,prepUntil:3000,every:15+(i%28)*15,work:5+i%90,rest:i%61,elapsed:()=>i*113,limit:()=>i%3===0?0:60000};
  const f=fraction(e,i%5000);assert.ok(Number.isFinite(f)&&f>=0&&f<=1);
 }
});
test('focus marks fit circular inner safe area at all used row heights',()=>{
 for(const y of [79,127,175,129,163,197,66,105,144,183,126,154,182,210,224]){
  const h=half(y),dy=y-130;
  assert.ok(Math.hypot(h,dy)<=115);assert.ok(h>=16);
 }
});
test('START pauses and LAP registers from every active data page',()=>{
 const select=method(app,'select'),back=method(app,'back');
 for(const screen of [2,3,11,16,26,27]){
  let paused=0,laps=0,checkpoints=0;
  const v={screen,engine:{state:1,prep:false,mode:0,toggle(){this.state=2},registerLap(){return true}},program:{active:false},fit:{pause(){paused++},lap(){laps++}},sessionId:'local',storageOk:true,clearSetTiming(){},captureActivityTotals(){},checkpoint(){checkpoints++},vibrate(){},pauseChoice:2};
  v.back=back.bind(v);select.call(v);assert.equal(v.screen,19);assert.equal(v.engine.state,2);assert.equal(paused,1);assert.equal(laps,0);assert.equal(checkpoints,1);assert.equal(v.pauseChoice,0);
  v.screen=screen;v.engine.state=1;back.call(v);assert.equal(v.screen,2);assert.equal(v.engine.state,1);assert.equal(laps,1);assert.equal(paused,1);
 }
});
test('connection returns to origin instead of forcing entry through settings',()=>{
 const back=method(app,'back');
 for(const from of [6,22,0,12]){const v={screen:24,connectionFrom:from};back.call(v);assert.equal(v.screen,from);}
});

test('Garmin native totals retain the last valid value and distinguish unavailable calories from zero',()=>{
 const source=readFileSync(new URL('../source/Pulswerk.mc',import.meta.url),'utf8');
 const read=method(source,'readTotals'),v={average:null,maximum:null,calories:null,recordedMillis:null,trainingEffect:null,valid:x=>x!=null&&x>0&&x<255};
 read.call(v,null);assert.equal(v.calories,null);
 read.call(v,{averageHeartRate:135,maxHeartRate:167,calories:0,timerTime:42000,trainingEffect:2.8});
 assert.equal(v.calories,0);assert.equal(v.average,135);assert.equal(v.maximum,167);
 read.call(v,{averageHeartRate:null,maxHeartRate:null,calories:122,timerTime:600000,trainingEffect:null});
 assert.equal(v.calories,122);assert.equal(v.recordedMillis,600000);assert.equal(v.trainingEffect,2.8);
 read.call(v,{averageHeartRate:null,maxHeartRate:null,calories:null,timerTime:null,trainingEffect:null});
 assert.equal(v.calories,122);assert.equal(v.average,135);
 assert.match(app,/captureActivityTotals\(\);fit.pause\(\)/);
 assert.match(app,/"activityCalories"=>pulswerk.calories/);
});
test('review detail navigation never saves or discards by itself',()=>{
 const open=method(app,'openReviewDetails'),close=method(app,'closeReviewDetails');
 const v={screen:20,reviewReady:true,saveIntent:false,reviewPage:1,reviewChoice:1};
 open.call(v);assert.equal(v.screen,29);assert.equal(v.reviewPage,0);assert.equal(v.saveIntent,false);
 close.call(v);assert.equal(v.screen,20);assert.equal(v.reviewChoice,1);
 v.saveIntent=true;open.call(v);assert.equal(v.screen,20);
});

test('repeat START after leaving results details does not save a workout',()=>{
 const select=method(app,'select'),open=method(app,'openReviewDetails'),close=method(app,'closeReviewDetails');
 let saves=0,discards=0;
 const v={screen:20,reviewReady:true,saveIntent:false,reviewPage:0,reviewChoice:1,
  canReviewSets:()=>false, reviewSaveAction:()=>saves++,askDiscard:()=>discards++,
  openReviewDetails(){open.call(this);}, closeReviewDetails(){close.call(this);}};
 select.call(v);assert.equal(v.screen,29);
 select.call(v);assert.equal(v.screen,20);
 select.call(v);assert.equal(v.screen,29);
 assert.equal(saves,0);assert.equal(discards,0);
 select.call(v);v.reviewChoice=0;select.call(v);
 assert.equal(saves,1);assert.equal(discards,0);
});

test('batch after-entry changes only the selected completed exercise, never timer or splits',()=>{
 const source=readFileSync(new URL('../source/Planwerk.mc',import.meta.url),'utf8');
 vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(v){this.push(v)};String.prototype.equals=function(v){return this==v}',ctx);
 const add=method(source,'addReviewSets'),parts=method(source,'reviewPartIndices'),roundScore=method(source,'usesRoundScore');
 const v=vm.runInContext('({active:true,finished:true,plan:{parts:[{id:"w",warm:true,items:[{key:"warm"}]},{id:"a",warm:false,items:[{key:"sq"},{key:"row"}]},{id:"b",warm:false,items:[{key:"thr"}]}]},results:[{id:"w",elapsed:240,sets:[]},{id:"a",elapsed:540,status:"completed",splits:[180,360,540],sets:[{key:"sq",reps:6,kg:60,confirmed:true}]},{id:"b",elapsed:470,sets:[]}],totalSets(){return this.results.reduce((n,r)=>n+r.sets.length,0)}})',ctx);
 v.usesRoundScore=roundScore;
 assert.deepEqual(Array.from(parts.call(v)),[1,2]);
 assert.equal(add.call(v,0,0,5,240,1),false);
 assert.equal(add.call(v,1,1,6,240,3),true);
 assert.equal(add.call(v,1,0,6,280,1),true);
 assert.equal(v.results[1].sets.length,5);
 assert.equal(v.results[1].sets[1].key,'row');
 assert.equal(v.results[1].sets[1].kg,60);
 assert.equal(v.results[1].sets[4].kg,70);
 assert.equal(v.results[1].elapsed,540);
 assert.deepEqual(Array.from(v.results[1].splits),[180,360,540]);
 assert.equal(add.call(v,1,0,0,280,1),false);
 assert.equal(add.call(v,1,0,6,280,56),false);
 assert.equal(v.results[2].sets.length,0);
});

test('E07 LAP marks real work interval before result confirmation, clears on interruption',()=>{
 let epoch=1796370000,tick=10000,confirmed=0,observed=null;
 ctx.Time={now:()=>({value:()=>epoch})};ctx.Sys={getTimer:()=>tick};
 const action=method(app,'timedSetAction'),clear=method(app,'clearSetTiming');
 const v={engine:{state:1},program:{totalSets:()=>0,remainingSets:()=>3,quickEligible:()=>true},timedStrength:()=>true,startedAt:epoch-10,setStartEpoch:null,setStartTick:null,setTiming:null,vibrate(){},confirmPlanSet(){confirmed++;observed=this.setTiming;clear.call(this)}};
 action.call(v);assert.equal(v.setStartEpoch,epoch);assert.equal(confirmed,0);
 epoch+=25;tick+=25000;action.call(v);assert.deepEqual({...observed},{offsetSeconds:10,durationSeconds:25});assert.equal(confirmed,1);
 action.call(v);clear.call(v);assert.equal(v.setStartEpoch,null);assert.equal(v.setTiming,null);
 action.call(v);epoch+=40;tick+=1000;action.call(v);assert.equal(observed,null);
 assert.match(app,/pausedPage=screen;clearSetTiming\(\);captureActivityTotals/);
 assert.match(app,/if\(screen==17\)\{clearSetTiming\(\);program.cancelEdit/);
});
