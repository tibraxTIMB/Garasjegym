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
