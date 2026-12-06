import test from 'node:test';
import assert from 'node:assert/strict';
import {readDualwerkSession,dualwerkPresentation,dualwerkTerminal} from '../../v2/src/lib/dualwerk-view.js';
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

import {watchTimerLabel} from '../../v2/src/lib/dualwerk-view.js';
test('Watch indicator distinguishes confirmed mirror, stale and local authority',()=>{
 assert.match(watchTimerLabel('linked'),/tilkopla/);
 assert.match(watchTimerLabel('stale'),/Mista kontakt/);
 assert.match(watchTimerLabel('local'),/Berre mobil/);
 assert.equal(dualwerkPresentation(r,{now:23001,received:10000,failed:false}).fresh,false);
});

import {dualwerkActions,dualwerkPending,dualwerkCommandBody} from '../../v2/src/lib/dualwerk-view.js';
test('controls only offered by current watch phase; no optimistic actions or stale commands',()=>{
 const x={...r,snapshot:{...r.snapshot,allowed:['pause','register','finish','set','resume']}};
 const c={now:10000,received:10000,failed:false,request:null};
 const id='10000000-0000-4000-8000-000000000000';
 assert.deepEqual(dualwerkActions(x,c),['pause','register']);
 assert.deepEqual(dualwerkCommandBody(x,c,'pause',id),{sessionId:x.id,revision:2,commandId:id,action:'pause'});
 assert.equal(dualwerkCommandBody(x,c,'finish',id),null);
 assert.equal(dualwerkCommandBody(x,{...c,now:30000},'pause',id),null);
 assert.deepEqual(dualwerkActions({...x,snapshot:{...x.snapshot,state:'paused'}},c),['resume']);
 const request={id,sessionId:x.id,revision:2,uncertain:true};
 assert.ok(dualwerkPending(x,request));
 assert.deepEqual(dualwerkActions(x,{...c,request}),[]);
 assert.equal(dualwerkPending({...x,command:{id,status:'applied'}},request),false);
 assert.equal(dualwerkPending({...x,snapshot:{...x.snapshot,revision:3}},request),false);
 assert.ok(dualwerkPending({...x,command:{id,status:'delivered'}},request));
 assert.deepEqual(dualwerkActions({...x,command:{id,status:'pending'}},c),[]);
});

test('short labels describe actual session state without transport jargon',()=>{
 assert.equal(watchTimerLabel('linked'),'Mobil og klokke · tilkopla');
 assert.equal(watchTimerLabel('local'),'Berre mobil');
 assert.equal(watchTimerLabel('stale'),'Mista kontakt med klokka');
});
