import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const marker='    function tap(x,y) {',end='    function swipe(direction) {';
const body=source.slice(source.indexOf(marker)+marker.length,source.indexOf(end)).trim().slice(0,-1);
const geometry=source.slice(source.indexOf('function hgRect(id)'),source.indexOf('class Uhrwerk {'));
const hgHit=vm.runInNewContext(geometry+';hgHit');
const tap=vm.runInNewContext('(function(x,y){with(this){'+body+'}})',{Ui:{requestUpdate(){}},minValue:Math.min,idiv:(a,b)=>Math.trunc(a/b),hgHit});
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
