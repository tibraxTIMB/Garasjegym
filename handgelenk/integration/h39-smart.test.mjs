import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const app=read('HandgelenkApp'),local=read('EisenLog'),plan=read('Planwerk'),face=read('Zifferblatt');
const ctx=vm.createContext({Ui:{requestUpdate(){}},maxValue:Math.max,minValue:Math.min,Sys:{getTimer:()=>10000}});
vm.runInContext('Array.prototype.size=function(){return this.length};String.prototype.equals=function(x){return this==x};Array.prototype.add=function(x){this.push(x)};',ctx);
function method(src,name){const from=src.indexOf('    function '+name+'('),begin=src.indexOf('{',from);assert.ok(from>=0,name);let depth=1,end=begin+1;while(depth){if(src[end]==='{')depth++;else if(src[end]==='}')depth--;end++;}
const args=src.slice(src.indexOf('(',from)+1,src.indexOf(')',from));return vm.runInContext('(function('+args+'){with(this){'+src.slice(begin+1,end-1)+'}})',ctx);}
function sized(a){a.size=()=>a.length;return a;}
test('repeat requires same confirmed exercise, reps, known load and capacity',()=>{
 const repeat=method(local,'repeatEligible');
 for(let i=0;i<10000;i++){
  const load=i%9===0?-1:i%150;const rows=sized(i%7===0?[]:[[i%12,5,load,1]]);
  const v={rows,exercise:i%3===0?99:i%12,reps:i%5===0?6:5,load};
  assert.equal(repeat.call(v),rows.length>0&&load>=0&&v.exercise===i%12&&v.reps===5);
 }
 assert.equal(repeat.call({rows:sized(Array(60).fill([0,5,0,1])),exercise:0,reps:5,load:0}),false);
});
test('local LAP records only on active explicit repeat, otherwise opens editor',()=>{
 const action=method(app,'localSetAction');let save=0,edit=0;
 const v={engine:{state:1,prep:false},strength:{repeatEligible:()=>true},confirmStrength(){save++},openStrength(){edit++}};
 action.call(v);assert.equal(save,1);v.strength.repeatEligible=()=>false;action.call(v);assert.equal(edit,1);
 v.engine.prep=true;action.call(v);v.engine.prep=false;v.engine.state=2;action.call(v);assert.equal(save+edit,2);
});
test('undo restores only last confirmed local set or safe defaults',()=>{
 const restore=method(local,'restoreLast');const v={rows:sized([[3,7,42,1]]),exercise:9,reps:1,load:4};
 restore.call(v);assert.deepEqual([v.exercise,v.reps,v.load],[3,7,42]);v.rows=sized([]);restore.call(v);assert.deepEqual([v.exercise,v.reps,v.load],[0,5,-1]);
});
test('next exercise shown only for prescribed strength progression',()=>{
 const next=method(plan,'nextName'),remaining=method(plan,'remainingSets');
 const p={mode:6,warm:false,items:sized([{key:'a',name:'Bench',sets:3},{key:'b',name:'Row',sets:2}])};
 const v={ex:0,part:()=>p,currentItem:()=>p.items[v.ex],countFor:()=>2};
 assert.equal(next.call(v),'Row');assert.equal(remaining.call(v),1);v.ex=1;assert.equal(next.call(v),null);p.mode=1;assert.equal(next.call(v),null);assert.equal(remaining.call(v),null);
});
test('explicit edit access and capacity guards remain in real source',()=>{
 assert.match(app,/opts.add\("Endre sett"\)/);assert.match(app,/choice.equals\("Endre sett"\).*engine.state==1/);
 assert.match(app,/strength.rows.size\(\)>=60 \|\| !engine.registerLap/);
 assert.match(app,/program.totalSets\(\)>=60\|\|program.part\(\)\["warm"\]/);
 assert.match(face,/function liveLapAction\(v,e,now\)/);assert.match(face,/repeatEligible\(\)\?"Same sett":"Sett"/);assert.match(face,/next!=null&&remaining==1/);
});
