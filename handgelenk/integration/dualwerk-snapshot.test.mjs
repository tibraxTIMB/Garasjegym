// Execute the actual snapshot method with an injected timer, plan and sensor.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const start=src.indexOf('    function dualSnapshot(now,terminalState){');
const stop=src.indexOf('    function reviewWireResult(){',start);
assert.ok(start>=0&&stop>start);
const body=src.slice(start+'    function dualSnapshot(now,terminalState){'.length,stop).trim().slice(0,-1).replace(/"([^"]+)"=>/g,'"$1":');
const ctx=vm.createContext({Time:{now:()=>({value:()=>1796370000})},tickDelta:(a,b)=>a-b,idiv:(a,b)=>Math.floor(a/b),minValue:Math.min,maxValue:Math.max});
vm.runInContext('String.prototype.equals=function(v){return this.toString()===v}; Number.prototype.toNumber=function(){return Math.trunc(this.valueOf())}',ctx);
const snapshot=vm.runInContext('(function(now,terminalState){with(this){'+body+'}})',ctx);
function fixture(){
 const x=vm.runInContext('({sessionId:"a",bridge:{dualAttempt:"a",dualAccepted:4},screen:2,reviewReady:false,saveIntent:false,transitionUntil:0,pulse:142,pulswerk:{lastSample:59000},engine:{state:1,mode:1,prep:false,every:60,work:20,rest:10,elapsed:()=>60000,displaySeconds:()=>60,lapCount:()=>3},program:{active:true,finished:false,partIndex:0,partRecorded:false,rounds:0,plan:{planId:"p"},part(){return {warm:false,roundGoal:null}},totalSets:()=>3},sessionWorkSeconds:()=>60})',ctx);
 return x;
}
const snap=(x,now=60000,end=null)=>JSON.parse(JSON.stringify(snapshot.call(x,now,end))).snapshot;
test('actual EMOM phase key follows elapsed slot, not visible data page; sets are not rounds',()=>{
 const x=fixture();const a=snap(x);assert.equal(a.rounds,0);assert.equal(a.sets,3);assert.equal(a.phaseKey,'0:running:1:work');assert.equal(a.pulse,142);
 x.screen=11;assert.equal(snap(x).phaseKey,a.phaseKey);
 x.engine.elapsed=()=>120000;assert.equal(snap(x).phaseKey,'0:running:2:work');
});
test('actual interval phase and stale pulse; review uses workout duration',()=>{
 const x=fixture();x.engine.mode=2;x.engine.elapsed=()=>25000;
 assert.equal(snap(x).phaseKey,'0:running:0:rest');assert.equal(snap(x,62000).pulse,null);
 x.screen=14;x.transitionUntil=65000;x.engine.state=3;assert.equal(snap(x).displaySeconds,5);
 x.screen=15;x.program.finished=false;x.sessionWorkSeconds=()=>195;assert.equal(snap(x).state,'review');assert.equal(snap(x).displaySeconds,195);
});
test('AMRAP rounds, no warmup rounds, and For Time only explicit round goals',()=>{
 const x=fixture();x.engine.mode=0;assert.equal(snap(x).rounds,3);
 x.program.part=()=>({warm:true});assert.equal(snap(x).rounds,0);
 x.engine.mode=4;x.program.part=()=>({warm:false,roundGoal:null});assert.equal(snap(x).rounds,0);
 x.program.part=()=>({warm:false,roundGoal:3});assert.equal(snap(x).rounds,3);
 x.program.partRecorded=true;x.program.rounds=2;assert.equal(snap(x).rounds,2);
});
