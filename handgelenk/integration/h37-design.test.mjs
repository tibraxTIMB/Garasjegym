import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const ctx=vm.createContext({minValue:Math.min,maxValue:Math.max,M:{sqrt:Math.sqrt},Ui:{requestUpdate(){}},Sys:{getTimer:()=>10000}});
function method(src,name){const from=src.indexOf('    function '+name+'('),begin=src.indexOf('{',from);assert.ok(from>=0,name);let depth=1,end=begin+1;while(depth){if(src[end]==='{')depth++;else if(src[end]==='}')depth--;end++;}
 const args=src.slice(src.indexOf('(',from)+1,src.indexOf(')',from));
 const body=src.slice(begin+1,end-1).replaceAll('.toNumber()','');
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
  const v={screen,engine:{state:1,prep:false,mode:0,toggle(){this.state=2},registerLap(){return true}},program:{active:false},fit:{pause(){paused++},lap(){laps++}},sessionId:'local',checkpoint(){checkpoints++},vibrate(){},pauseChoice:2};
  v.back=back.bind(v);select.call(v);assert.equal(v.screen,19);assert.equal(v.engine.state,2);assert.equal(paused,1);assert.equal(laps,0);assert.equal(checkpoints,1);assert.equal(v.pauseChoice,0);
  v.screen=screen;v.engine.state=1;back.call(v);assert.equal(v.screen,2);assert.equal(v.engine.state,1);assert.equal(laps,1);assert.equal(paused,1);
 }
});
test('connection returns to origin instead of forcing entry through settings',()=>{
 const back=method(app,'back');
 for(const from of [6,22,0,12]){const v={screen:24,connectionFrom:from};back.call(v);assert.equal(v.screen,from);}
});
