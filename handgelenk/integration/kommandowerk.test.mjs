import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const code=source.slice(source.indexOf('    function commandOptions()'),source.indexOf('    function acceptGesture()'));
const Ui={KEY_START:1,KEY_ENTER:2,KEY_ESC:3,KEY_LAP:4,KEY_MENU:5,KEY_UP:6,KEY_DOWN:7,requestUpdate(){}};
const ctx=vm.createContext({Ui,Sys:{getTimer:()=>123},hgMeasuredStrengthProfile:()=>true,maxValue:Math.max,minValue:Math.min,idiv:(a,b)=>Math.trunc(a/b)});
vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(x){this.push(x)};String.prototype.equals=function(x){return this==x};',ctx);
const methods={};
// Extract actual Monkey C methods with balanced braces.
for(const name of ['nativeCommandEligible','commandOptions','closeCommand','commandValid','openCommand','commandWindow','commandAdjust','commandSelect','commandTap']){
 const body=name==='nativeCommandEligible'?source:code;
 const from=body.indexOf('    function '+name+'('),begin=body.indexOf('{',from);
 assert.ok(from>=0&&begin>=0,`Missing method: ${name}`);
 let depth=1,end=begin+1;while(depth){if(body[end]==='{')depth++;else if(body[end]==='}')depth--;end++;}
 const args=body.slice(body.indexOf('(',from)+1,body.indexOf(')',from));
 methods[name]=vm.runInContext('(function('+args+'){with(this){'+body.slice(begin+1,end-1)+'}})',ctx);
}
function view(screen=22,state=0){
 const v={...methods,tryNativeCommand:()=>false,sessionId:null,fit:{needsSave:()=>false},programIndex:0,journal:{pendingCount:()=>0},canCorrectLastSet:()=>false,bridge:{busy:false,dualEnabled:()=>false,planAt:()=>null,nativeWorkoutEligible:()=>false,nativeWorkoutReady:()=>false},pageChoice:0,screen,pulseZones:false,engine:{state,prep:false,mode:1,lapCount:()=>0},program:{active:false},commandOpen:false,commandChoice:0,commandFrom:0,commandState:0,commandPrep:false,discarding:false,archiveFault:false,homeChoice:0,helpFrom:0,prefRow:0,field:0,editField:0,resultField:0,lapScroll:0,pauseChoice:0,connectionChoice:0,acceptGesture:()=>true,canDeleteHistory:()=>false,dataPageProfile:()=>"local"};
 // Monkey C implicit self calls require bound JS methods.
 for(const key of Object.keys(methods))v[key]=methods[key].bind(v);
 return v;
}
test('default is non-mutating return across all contexts',()=>{
 for(let s=0;s<=28;s++)for(let state=0;state<=3;state++){
  const v=view(s,state);v.openCommand();
  if(v.commandOpen){assert.equal(v.commandChoice,0);v.commandSelect();assert.equal(v.commandOpen,false);assert.equal(v.screen,s);assert.equal(v.engine.state,state);}
 }
});
test('MENU does not register lap, pause or change timer; explicit pause only',()=>{
 const v=view(2,1);let paused=0;v.select=()=>{paused++;v.engine.state=2};
 v.openCommand();assert.equal(paused,0);assert.ok(!Array.from(v.commandOptions()).includes('FORKAST'));
 v.commandChoice=Array.from(v.commandOptions()).indexOf('Pause');v.commandSelect();assert.equal(paused,1);
 v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Pausemeny');v.commandSelect();assert.equal(v.screen,19);
});
test('automatic timer transition invalidates old menu and prevents stale action',()=>{
 const v=view(2,1);let paused=0;v.select=()=>paused++;
 v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Pause');v.screen=20;v.engine.state=3;
 v.commandSelect();assert.equal(paused,0);assert.equal(v.commandOpen,false);assert.equal(v.screen,20);
});
test('preparation, transition, destructive confirmation and save stay exclusive',()=>{
 for(const s of [4,5,10,14,18,20,23]){const v=view(s);v.openCommand();assert.equal(v.commandOpen,false);}
 const v=view(2);v.engine.prep=true;v.openCommand();assert.equal(v.commandOpen,false);
});
test('field navigation wraps without saving a set or starting a workout',()=>{
 const v=view(17,1);v.editField=2;v.openCommand();v.commandAdjust(1);v.commandSelect();assert.equal(v.editField,0);
 v.openCommand();v.commandAdjust(-1);v.commandSelect();assert.equal(v.editField,2);
});
test('physical input goes to the overlay before the underlying START, LAP or directional actions',()=>{
 const delegate=source.slice(source.indexOf('class HandgelenkDelegate'));
 const onKey=delegate.slice(delegate.indexOf('function onKey('),delegate.indexOf('    function onTap('));
 const input=vm.runInContext('(function(view,event){'+onKey.slice(onKey.indexOf('{')+1,onKey.lastIndexOf('}'))+'})',ctx);
 const trace=[], make=commandOpen=>({commandOpen,closeCommand(){trace.push('close')},
  commandSelect(){trace.push('choose')},commandAdjust(v){trace.push('menu:'+v)},
  primaryPress(tick){trace.push('primary:'+tick)},cancelPrimary(){},primaryEligible(){return false;},
  openCommand(){trace.push('open')},adjust(v){trace.push('adjust:'+v)},back(){trace.push('back');return true;}});
 const cases=[
  [true,Ui.KEY_START,'choose'],[true,Ui.KEY_ENTER,'choose'],[true,Ui.KEY_LAP,'close'],
  [true,Ui.KEY_ESC,'close'],[true,Ui.KEY_MENU,'close'],[true,Ui.KEY_UP,'menu:-1'],[true,Ui.KEY_DOWN,'menu:1'],
  [false,Ui.KEY_START,'primary:123'],[false,Ui.KEY_LAP,'back'],[false,Ui.KEY_MENU,'open'],
  [false,Ui.KEY_UP,'adjust:-1'],[false,Ui.KEY_DOWN,'adjust:1']
 ];
 for(const [open,key,action] of cases){
  trace.length=0;
  assert.equal(input(make(open),{getKey:()=>key}),true);
  assert.deepEqual(trace,[action]);
 }
});

test('disabled training touch cannot execute a live command',()=>{
 const v=view(2,1);v.touchTraining=false;let paused=0;v.select=()=>paused++;
 v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Pause');
 v.commandTap(130,110);assert.equal(paused,0);assert.equal(v.commandOpen,true);
});

test('centrally managed pages cannot be edited from the local settings shortcut',()=>{const v=view(6);v.dataPageProfile=()=> 'focus';assert.ok(!Array.from(v.commandOptions()).includes('Datasider'));v.dataPageProfile=()=> 'local';assert.ok(Array.from(v.commandOptions()).includes('Datasider'));});

test('the separate native pilot never appears in the production connection menu',()=>{
 for(const busy of [true,false])for(const cachedPilot of [null,{}]){
  const v=view(24,0);
  v.bridge.busy=busy;v.bridge.nativePilot=cachedPilot;
  v.journal.pendingCount=()=>1;
  const entries=Array.from(v.commandOptions());
  assert.ok(!entries.some(x=>x.startsWith('Native:')||x.startsWith('Garmin:')));
  assert.ok(entries.includes('Hent økter')&&entries.includes('Sjekk kontakt')&&entries.includes('Send resultat'));
 }
});

test('private native action is explicit, only on idle library and never starts on download',()=>{
 const v=view(12,0);let downloads=0,launches=0;v.bridge.planAt=()=>({planId:'fixture'});v.bridge.nativeWorkoutEligible=()=>true;v.bridge.nativeWorkoutReady=()=>false;v.bridge.downloadNativeWorkout=()=>downloads++;v.bridge.launchNativeWorkout=()=>launches++;
 v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Garmin: hent (60s kvile)');v.commandSelect();assert.equal(downloads,1);assert.equal(launches,0);
 v.bridge.nativeWorkoutReady=()=>true;v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Garmin: start styrke');v.commandSelect();assert.equal(launches,1);
 v.engine.state=1;assert.ok(!Array.from(v.commandOptions()).some(x=>x.startsWith('Garmin:')));
});

test('preview native path uses selected immutable plan and does not start normal workout',()=>{
 const v=view(13,0),p={planId:'preview'};v.program.plan=p;v.bridge.nativeWorkoutEligible=x=>x===p;let downloaded=null,launched=null;
 v.bridge.downloadNativeWorkout=x=>downloaded=x;v.bridge.launchNativeWorkout=x=>launched=x;
 v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Garmin: hent (60s kvile)');v.commandSelect();assert.equal(downloaded,p);assert.equal(launched,null);
 v.bridge.nativeWorkoutReady=x=>x===p;v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Garmin: start styrke');v.commandSelect();assert.equal(launched,p);
 v.sessionId='pending';assert.ok(!Array.from(v.commandOptions()).some(x=>x.startsWith('Garmin:')));
});

test('history deletion is explicit and unavailable for pending results',()=>{const v=view(9);let requested=0;v.requestHistoryDelete=()=>requested++;assert.ok(!Array.from(v.commandOptions()).includes('Slett lokal kopi'));v.canDeleteHistory=()=>true;v.openCommand();v.commandChoice=Array.from(v.commandOptions()).indexOf('Slett lokal kopi');v.commandSelect();assert.equal(requested,1);});
