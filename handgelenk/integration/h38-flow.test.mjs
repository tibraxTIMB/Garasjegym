import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
const ctx=vm.createContext({Ui:{requestUpdate(){}},maxValue:Math.max,minValue:Math.min,Sys:{getTimer:()=>10000}});
function method(src,name){const from=src.indexOf('    function '+name+'('),begin=src.indexOf('{',from);assert.ok(from>=0,name);let depth=1,end=begin+1;while(depth){if(src[end]==='{')depth++;else if(src[end]==='}')depth--;end++;}
const args=src.slice(src.indexOf('(',from)+1,src.indexOf(')',from));return vm.runInContext('(function('+args+'){with(this){'+src.slice(begin+1,end-1)+'}})',ctx);}
test('home routes unpaired, playable and unsupported daily plans independently; command opens separately',()=>{
 const home=method(app,'homeAction');const actions=[];
 const v={homeChoice:0,screen:22,programIndex:0,bridge:{busy:false,count:()=>0,restoreFirst(){},validUrl:()=>false,token:null,homeDailyUnavailable:()=>false,recommendedIndex:()=>1},selectPlan:()=>actions.push('select'),openWods:()=>actions.push('library'),openCommand:()=>actions.push('command'),connectionFrom:6,connectionChoice:2};
 home.call(v);assert.equal(v.screen,24);assert.equal(v.connectionFrom,22);assert.equal(v.connectionChoice,0);
 v.bridge.token='paired';v.bridge.validUrl=()=>true;v.bridge.count=()=>2;
 home.call(v);assert.equal(v.programIndex,1);assert.deepEqual(actions,['select']);
 v.bridge.homeDailyUnavailable=()=>true;home.call(v);assert.deepEqual(actions,['select','library']);
 v.bridge.busy=true;home.call(v);assert.deepEqual(actions,['select','library']);
 v.bridge.busy=false;v.homeChoice=1;home.call(v);assert.deepEqual(actions,['select','library','command']);
});
test('preview explicitly starts countdown once, never on archive failure or already active countdown',()=>{
 const start=method(app,'startPreview');let calls=0;const v={screen:13,program:{active:false},engine:{state:0,prep:false},beginPlan(){v.screen=2;v.program.active=true;},select(){calls++;v.engine.prep=true;}};
 start.call(v);assert.equal(calls,1);start.call(v);assert.equal(calls,1);
 v.engine.prep=false;v.beginPlan=()=>{v.screen=8;v.program.active=false};start.call(v);assert.equal(calls,1);
});
test('library lists all plans, refresh and next page without wrapping or phantom entry',()=>{
 const max=method(app,'libraryMax'),label=method(app,'libraryLabel');const plans=[{title:'A'},{title:'B'}];
 const v={bridge:{count:()=>plans.length,morePlans:true,planAt:i=>plans[i]??null}};v.libraryMax=max.bind(v);
 assert.equal(v.libraryMax(),3);assert.deepEqual([-1,0,1,2,3,4].map(i=>label.call(v,i)),['','A','B','Hent økter','Neste side','']);
 v.bridge.morePlans=false;assert.equal(v.libraryMax(),2);assert.equal(label.call(v,3),'');
});
test('two-choice home shares touch and physical navigation and rejects all gaps',()=>{
 const tap=method(app,'tap'),adjust=method(app,'adjust');
 ctx.idiv=(a,b)=>Math.trunc(a/b);
 vm.runInContext(app.slice(app.indexOf('function hgRect(id)'),app.indexOf('class Uhrwerk {')),ctx);
 const opened=[];
 const v={screen:22,homeChoice:0,connectionFrom:6,connectionChoice:2,engine:{state:0},acceptGesture:()=>true,homeAction(){opened.push(this.homeChoice)}};
 for(let i=0;i<2;i++){assert.equal(v.homeChoice,i);adjust.call(v,1);}
 assert.equal(v.homeChoice,0);adjust.call(v,-1);assert.equal(v.homeChoice,1);
 for(const [x,y] of [[130,125],[130,190]])tap.call(v,x,y);
 assert.deepEqual(opened,[0,1]);
 for(const [x,y] of [[130,28],[130,55],[130,83],[130,160],[130,169],[130,210],[25,123],[235,150],[130,235]])tap.call(v,x,y);
 assert.deepEqual(opened,[0,1]);
 for(let y=0;y<260;y++)for(let x=0;x<260;x++){
  const expected=x>=40&&x<220&&y>=91&&y<159?0:x>=56&&x<204&&y>=170&&y<210?1:-1;
  assert.equal(ctx.hgHomeHit(x,y),expected);
 }
 assert.match(face,/homeTile\(dc,1,"Økter og logg"/);
});

test('page loop returns to timer when remote profile removes the active page',()=>{const step=method(app,'livePage');const v={screen:11,engine:{prep:false},dataPages:()=>{const a=[2,26];a.size=()=>a.length;return a},lapScroll:2,pulseZones:true};step.call(v,1);assert.equal(v.screen,2);assert.equal(v.lapScroll,0);assert.equal(v.pulseZones,false);step.call(v,1);assert.equal(v.screen,26);step.call(v,-1);assert.equal(v.screen,2);v.engine.prep=true;step.call(v,1);assert.equal(v.screen,2)});
