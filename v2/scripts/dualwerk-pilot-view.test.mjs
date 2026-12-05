import test from 'node:test';
import assert from 'node:assert/strict';
import {readDualwerkSession,dualwerkPresentation,dualwerkTerminal,dualwerkLaunchState} from '../src/lib/dualwerk-view.js';
const r={id:'test',title:'Eber Donner',partTitle:'EMOM',format:'EMOM',fresh:true,ageMs:500,canDetach:false,snapshot:{seq:2,revision:2,state:'running',displaySeconds:42,rounds:1,sets:3,pulse:142}};
test('UI rejects partial or invalid responses rather than unlocking mobile training',()=>{
 assert.equal(readDualwerkSession({session:null}),null);assert.equal(readDualwerkSession({session:r}),r);
 for(const x of [{},{session:{}},{session:{...r,ageMs:-1}},{session:{...r,snapshot:{...r.snapshot,displaySeconds:-1}}},{session:{...r,snapshot:{...r.snapshot,state:'unknown'}}}])assert.throws(()=>readDualwerkSession(x),/Invalid relay/);
});
test('UI hides stale and failed pulse without inventing timer or count values',()=>{
 assert.deepEqual(dualwerkPresentation(r,{now:10000,received:10000,failed:false}),{age:500,fresh:true,pulse:142});
 assert.deepEqual(dualwerkPresentation(r,{now:22000,received:10000,failed:false}),{age:12500,fresh:false,pulse:null});
 assert.equal(dualwerkPresentation(r,{now:10000,received:10000,failed:true}).pulse,null);
 assert.ok(dualwerkTerminal('detached'));assert.equal(r.snapshot.displaySeconds,42);
});

test('paired member chooses before local start; active watch always wins, unpaired member stays unchanged',()=>{
 assert.equal(dualwerkLaunchState({active:false,sawActive:false,paired:true}),'choice');
 assert.equal(dualwerkLaunchState({active:false,sawActive:false,paired:false}),'none');
 assert.equal(dualwerkLaunchState({active:true,sawActive:false,paired:false}),'active');
 assert.equal(dualwerkLaunchState({active:false,sawActive:true,paired:true}),'none');
});

import {dualwerkMonotonicNow,dualwerkDisplaySeconds} from '../src/lib/dualwerk-view.js'
import {readFileSync} from 'node:fs'
test('mobile clock uses monotonic local time and does not depend on wall-clock adjustments',()=>{
 const first=dualwerkMonotonicNow()
 const original=Date.now
 try{
  Date.now=()=>0
  const second=dualwerkMonotonicNow()
  Date.now=()=>Number.MAX_SAFE_INTEGER
  const third=dualwerkMonotonicNow()
  assert.ok(second>=first&&third>=second&&third-first<1000)
 }finally{Date.now=original}
 const source=readFileSync(new URL('../src/components/DualwerkView.jsx',import.meta.url),'utf8')
 assert.doesNotMatch(source,/Date\.now\(/)
 assert.match(source,/let lastPoll=-Infinity/)
 assert.match(source,/const receipt=dualwerkMonotonicNow\(\);setCurrent\(next\);setReceived\(receipt\);setNow\(receipt\)/)
 const snapshot={...r,snapshot:{...r.snapshot,direction:'down'}}
 assert.equal(dualwerkDisplaySeconds(snapshot,{now:2200,received:1000,failed:false}),41)
 assert.equal(dualwerkDisplaySeconds(snapshot,{now:900,received:1000,failed:false}),42)
})
