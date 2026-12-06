import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const marker='    function tap(x,y) {',end='    function swipe(direction) {';
const body=source.slice(source.indexOf(marker)+marker.length,source.indexOf(end)).trim().slice(0,-1);
const geometry=source.slice(source.indexOf('function hgRect(id)'),source.indexOf('class Uhrwerk {'));
const hgHit=vm.runInNewContext(geometry+';hgHit');
const tap=vm.runInNewContext('(function(x,y){with(this){'+body+'}})',{Ui:{requestUpdate(){}},minValue:Math.min,idiv:(a,b)=>Math.trunc(a/b),hgHit,hgSimpleProfile:()=>true,hgHomeHit:vm.runInNewContext(geometry+';hgHomeHit')});
test('20000 actual touch-handler routes on training screen: guarded actions only',()=>{
 for(let i=0;i<20000;i++){
  const x=(i*71)%260,y=(i*137+Math.floor(i/260))%260;
  const state=i%4,prep=i%7===0,touchTraining=i%3===0;
  let lap=0,start=0;
  const v={screen:2,engine:{state,prep},touchTraining,acceptGesture:()=>i%11!==0,back(){lap++},select(){start++}};
  tap.call(v,x,y);
  let a=0,b=0;
  if(i%11!==0&&prep){b=Number(touchTraining&&y>=188&&y<218&&x>=65&&x<195);}
  if(i%11!==0&&!prep){
   if(state===1){a=Number(touchTraining&&y>=186&&y<226&&x>=50&&x<154);b=Number(touchTraining&&y>=186&&y<226&&x>=158&&x<210);}
   else if(y>=177&&y<211&&x>=47&&x<213)b=1;
   else if((state===0||state===2)&&y>=213&&y<239&&x>=78&&x<182)a=1;
  }
  assert.equal(lap,a);assert.equal(start,b);
 }
});

test('Venu single start and back touch regions never overlap or invoke native activity',()=>{
 for(const [x,y,expected] of [[130,142,'start'],[130,198,'back'],[130,173,'none'],[130,234,'none'],[30,142,'none']]){
  let actual='none';const v={screen:13,engine:{state:0,prep:false},acceptGesture:()=>true,choosePlanStart(){actual='start'},back(){actual='back'}};
  tap.call(v,x,y);assert.equal(actual,expected);
 }
});
test('Venu pause and finish touch controls select only the intended action, with no hidden more menu',()=>{
 for(const [count,y,expected] of [[3,84,0],[3,130,1],[3,175,2],[2,84,0],[2,130,-1],[2,175,1],[3,216,-1]]){
  let actual=-1;const v={screen:19,engine:{state:2,prep:false},prefs:{touchRequired:true},pauseChoice:0,acceptGesture:()=>true,pauseOptions:()=>Object.assign(Array(count).fill('action'),{size:()=>count}),pauseAction(){actual=this.pauseChoice},openCommand(){throw Error('unexpected menu')}};
  tap.call(v,130,y);assert.equal(actual,expected);
 }
 for(const [y,expected] of [[144,0],[176,1],[208,2],[128,-1],[224,-1]]){
  let actual=-1;const v={screen:20,engine:{state:3,prep:false},reviewChoice:0,acceptGesture:()=>true,select(){actual=this.reviewChoice}};
  tap.call(v,130,y);assert.equal(actual,expected);
 }
});

test('Venu editor swipes navigate focus without modifying or recording values',()=>{
 const at=source.indexOf('    function swipe(direction) {'),begin=source.indexOf('{',at);let end=begin+1,depth=1;
 while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}
 const Ui={SWIPE_UP:1,SWIPE_DOWN:2,SWIPE_LEFT:3,SWIPE_RIGHT:4,requestUpdate(){}};
 let simple=true;
 const swipe=vm.runInNewContext('(function(direction){with(this){'+source.slice(begin+1,end-1)+'}})',{Ui,hgSimpleProfile:()=>simple});
 for(const screen of [7,15,17,21,30,31]){
  for(const extra of [0,5]){
   let returned=0;const illegal=()=>{throw Error('gesture must not modify or record values')};
   const v={screen,engine:{state:1,prep:false},touchTraining:true,acceptGesture:()=>true,editField:0,resultField:0,reviewField:0,
    program:{maxExtra:()=>extra},strength:{adjust:illegal},adjust:illegal,reviewAdjust:illegal,select:illegal,recordPart:illegal,
    back(){returned++;return true;}};
   const field=screen===15?'resultField':screen>=30?'reviewField':'editField';
   const count=screen===15?(extra>0?2:1):screen===30?2:3;
   swipe.call(v,Ui.SWIPE_LEFT);assert.equal(v[field],0);
   swipe.call(v,Ui.SWIPE_UP);assert.equal(v[field],1%count);
   swipe.call(v,Ui.SWIPE_DOWN);assert.equal(v[field],0);
   swipe.call(v,Ui.SWIPE_DOWN);assert.equal(v[field],count-1);
   swipe.call(v,Ui.SWIPE_RIGHT);assert.equal(returned,1);assert.equal(v[field],count-1);
   v.engine.prep=true;swipe.call(v,Ui.SWIPE_RIGHT);assert.equal(returned,1);
  }
 }
 // Other model profiles preserve their established horizontal editor controls.
 simple=false;let deltas=[];
 const v={screen:17,engine:{state:1,prep:false},touchTraining:true,acceptGesture:()=>true,editField:0,adjust:d=>deltas.push(d)};
 swipe.call(v,Ui.SWIPE_LEFT);swipe.call(v,Ui.SWIPE_RIGHT);assert.deepEqual(deltas,[1,-1]);
});
