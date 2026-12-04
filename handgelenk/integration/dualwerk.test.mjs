import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createDualwerk} from './dualwerk.mjs';
import {openDualwerkStore} from './dualwerk-store.mjs';
const plan={planId:'a'.repeat(32),title:'Eber Donner',parts:[{title:'EMOM',format:'EMOM'},{title:'Fran',format:'For Time'}]};
const a={id:'00000000-0000-4000-8000-000000000001',memberId:'A'},b={id:'00000000-0000-4000-8000-000000000002',memberId:'B'};
const snapshot=(over={})=>({seq:1,revision:1,state:'running',partIndex:0,phaseKey:'0:1',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause','register'],...over});
const body=(over={})=>({attemptId:'1796370000-1',planId:plan.planId,snapshot:snapshot(),...over});
function fixture(fn){const store=openDualwerkStore(':memory:');let now=10000;try{return fn(createDualwerk({store,enabled:true,clock:()=>now}),ms=>{now+=ms},store)}finally{store.close()}}
test('DU01 owner isolation, one active watch, immutable attempt binding',()=>fixture((r)=>{
 const aa=r.publish(a,body(),plan).session,bb=r.publish(b,body(),plan).session;
 assert.notEqual(aa.id,bb.id);assert.equal(r.status('A').session.deviceId,a.id);
 assert.equal(r.status('C').session,null);
 assert.throws(()=>r.publish({...b,memberId:'A'},body(),plan),/mismatch/);
 assert.throws(()=>r.publish(a,body({attemptId:'1796370000-2'}),plan),/mismatch/);
 assert.throws(()=>r.publish(a,body(),{...plan,planId:'b'.repeat(32)}),/issued plan/);
}));
test('DU02 command delivered once, applied only by watch acknowledgement, no optimistic count',()=>fixture(r=>{
 const s=r.publish(a,body(),plan).session;const cmd={sessionId:s.id,commandId:randomUUID(),revision:1,action:'register'};
 assert.equal(r.queue('A',cmd).session.snapshot.sets,0);assert.equal(r.queue('A',cmd).session.command.status,'pending');
 assert.throws(()=>r.queue('B',cmd),/unavailable/);
 const c=r.take(a,body()).command;assert.equal(c.id,cmd.commandId);assert.equal(r.take(a,body()).command,null);
 assert.throws(()=>r.queue('A',{...cmd,commandId:randomUUID()}),/acknowledgement/);
 const ack={...body({snapshot:snapshot({seq:2,revision:2,sets:1,elapsedMs:2000,displaySeconds:58})}),commandId:c.id,outcome:'applied'};
 assert.equal(r.acknowledge(a,ack,plan).session.snapshot.sets,1);assert.equal(r.acknowledge(a,ack,plan).session.command.status,'applied');
 assert.throws(()=>r.queue('A',{...cmd,commandId:randomUUID()}),/no longer/);
}));
test('DU03 expired commands and phase changes never deliver; stale pulse hidden',()=>fixture((r,advance)=>{
 let s=r.publish(a,body(),plan).session;
 const command=(revision)=>({sessionId:s.id,commandId:randomUUID(),revision,action:'pause'});
 r.queue('A',command(1));advance(4000);assert.equal(r.take(a,body()).command,null);
 r.queue('A',command(1));s=r.publish(a,body({snapshot:snapshot({seq:2,revision:2,phaseKey:'0:2',elapsedMs:60000})}),plan).session;
 assert.equal(s.command.status,'obsolete');assert.equal(r.take(a,body()).command,null);
 advance(13000);const stale=r.status('A').session;assert.equal(stale.fresh,false);assert.equal(stale.snapshot.pulse,null);assert.deepEqual(stale.snapshot.allowed,[]);
 assert.throws(()=>r.queue('A',command(2)),/stale/);
}));
test('DU04 replay and monotonic snapshots; no second recording or automatic takeover',()=>fixture((r,advance)=>{
 r.publish(a,body(),plan);advance(14000);assert.equal(r.publish(a,body(),plan).session.fresh,false);
 assert.throws(()=>r.publish(a,body({snapshot:snapshot({seq:2,sets:1})}),plan),/Revision/);
 r.publish(a,body({snapshot:snapshot({seq:2,revision:2,state:'saved',direction:'hold',allowed:[],elapsedMs:1000})}),plan);
 assert.throws(()=>r.publish(a,body({snapshot:snapshot({seq:3,revision:3})}),plan),/ended/);
 assert.ok(r.publish(a,body({attemptId:'1796370010-2'}),plan).session.fresh);
}));
test('disabled relay fails closed',()=>{const store=openDualwerkStore(':memory:');try{assert.throws(()=>createDualwerk({store}).status('A'),/ikkje aktivert/)}finally{store.close()}});

test('DU12 old command IDs cannot be replayed after a later command replaces them',()=>fixture(r=>{
 const session=r.publish(a,body(),plan).session;
 const first={sessionId:session.id,commandId:randomUUID(),revision:1,action:'pause'};
 r.queue('A',first);r.take(a,body());
 r.acknowledge(a,{...body({snapshot:snapshot({seq:2})}),commandId:first.commandId,outcome:'rejected'},plan);
 const second={...first,commandId:randomUUID()};r.queue('A',second);r.take(a,body());
 r.acknowledge(a,{...body({snapshot:snapshot({seq:3})}),commandId:second.commandId,outcome:'rejected'},plan);
 assert.throws(()=>r.queue('A',first),/already used/);
}));
test('DU12 previously closed attempts cannot be reopened by delayed initial snapshot',()=>fixture(r=>{
 r.publish(a,body(),plan);
 const close=snapshot({seq:2,revision:2,state:'saved',direction:'hold',allowed:[]});
 r.publish(a,body({snapshot:close}),plan);
 const next={attemptId:'1796370010-2'};
 r.publish(a,body(next),plan);r.publish(a,body({...next,snapshot:close}),plan);
 assert.throws(()=>r.publish(a,body(),plan),/Old attempt/);
}));

test('stale capture never refreshes pulse or action eligibility merely because retransmitted',()=>{const store=openDualwerkStore(':memory:');let now=1796370000000;try{const r=createDualwerk({store,clock:()=>now,enabled:true});r.publish(a,body({snapshot:snapshot({capturedAtEpoch:1796370000})}),plan);now+=20000;const session=r.publish(a,body({snapshot:snapshot({seq:2,revision:2,capturedAtEpoch:1796370000})}),plan).session;assert.equal(session.fresh,false);assert.equal(session.snapshot.pulse,null);assert.deepEqual(session.snapshot.allowed,[]);assert.throws(()=>r.queue('A',{sessionId:session.id,commandId:randomUUID(),revision:1,action:'pause'}),/stale/)}finally{store.close()}});

test('DU12 terminal receipt survives response loss, cannot close another workout, and blocks delayed initial publish',()=>fixture(r=>{
 const end=body({snapshot:snapshot({state:'saved',direction:'hold',allowed:[],elapsedMs:1000})});
 r.publish(a,body(),plan);assert.equal(r.close(a,end,plan).closed,true);assert.equal(r.close(a,end,plan).closed,true);
 assert.equal(r.status('A').session.snapshot.state,'saved');
 const next=body({attemptId:'1796370010-2'});r.publish(a,next,plan);
 assert.equal(r.close(a,end,plan).closed,true);assert.equal(r.status('A').session.attemptId,next.attemptId);
 assert.throws(()=>r.publish(a,body(),plan),/mismatch/);
}));
test('DU12 close arriving before initial publish creates terminal tombstone, not a live workout',()=>fixture(r=>{
 const end=body({snapshot:snapshot({state:'discarded',direction:'hold',allowed:[]})});
 assert.equal(r.close(a,end,plan).closed,true);assert.throws(()=>r.publish(a,body(),plan),/conflict/);
}));
test('DU12 stale display detachment is explicit, owner scoped, race checked and never reopens',()=>fixture((r,advance)=>{
 const s=r.publish(a,body(),plan).session;const d={sessionId:s.id,revision:1,confirmed:true};
 assert.throws(()=>r.detach('B',d),/unavailable/);assert.throws(()=>r.detach('A',d),/still in contact/);
 advance(121000);assert.equal(r.status('A').session.canDetach,true);assert.throws(()=>r.detach('A',{...d,confirmed:false}),/Confirm/);
 r.publish(a,body({snapshot:snapshot({seq:2,revision:2})}),plan);
 assert.throws(()=>r.detach('A',d),/changed/);advance(121000);
 assert.equal(r.detach('A',{...d,revision:2}).session.snapshot.state,'detached');
 assert.throws(()=>r.publish(a,body({snapshot:snapshot({seq:3,revision:3})}),plan),/ended/);
}));
test('DU12 stale initial capture fails closed',()=>fixture((r)=>{assert.throws(()=>r.publish(a,body({snapshot:snapshot({capturedAtEpoch:1796370000})}),plan),/Initial snapshot stale/)}));

test('DU12 interrupted marker preserves later measured relay data and never closes a different attempt',()=>fixture(r=>{
 const marker=body({snapshot:snapshot({state:'interrupted',direction:'hold',allowed:[],elapsedMs:0})});
 r.publish(a,body(),plan);
 r.publish(a,body({snapshot:snapshot({seq:2,revision:2,partIndex:1,phaseKey:'1:1',elapsedMs:120000,sets:3,rounds:1})}),plan);
 assert.equal(r.close(a,marker,plan).closed,true);
 const final=r.status('A').session.snapshot;
 assert.equal(final.state,'interrupted');assert.equal(final.partIndex,1);assert.equal(final.elapsedMs,120000);assert.equal(final.sets,3);assert.equal(final.pulse,null);
 const next=body({attemptId:'1796370020-2'});r.publish(a,next,plan);r.close(a,marker,plan);
 assert.equal(r.status('A').session.attemptId,next.attemptId);assert.equal(r.status('A').session.snapshot.state,'running');
}));

test('mobile shows rounds only for issued round-based parts',()=>fixture(r=>{
 const issued={...plan,parts:[{title:'EMOM',format:'EMOM',mode:1},{title:'Fran',format:'For Time',mode:4,roundGoal:3}]};
 assert.equal(r.publish(a,body(),issued).session.roundsRelevant,false);
 assert.equal(r.publish(a,body({snapshot:snapshot({seq:2,revision:2,partIndex:1})}),issued).session.roundsRelevant,true);
}));
