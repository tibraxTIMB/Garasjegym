import test from 'node:test'
import assert from 'node:assert/strict'
import {createBridge} from './bruecke.mjs'
import {createDualwerk} from './dualwerk.mjs'
import {openDualwerkStore} from './dualwerk-store.mjs'
import {openBridgeStore} from './bridge-store.mjs'
import pilot from '../nativwerk/pilot.json' with {type:'json'}
import {randomUUID} from 'node:crypto'
const wod={id:'00000000-0000-4000-8000-000000000001',name:'Bench press',format:'Strength',timer_settings:{workout_schema:{items:[{exercise_id:pilot.steps[0].exerciseId,exercise_name:'Bench press',sets:3,reps:5,load_kg:22.5}]}}}
test('exact merged overlay supports guarded pause/resume and native receipt independently, no result write',async()=>{
 let now=Date.parse('2026-12-04T12:00:00Z')
 const store=openBridgeStore(':memory:'),relayStore=openDualwerkStore(':memory:')
 const repository={verifyMember:async id=>({id,active:true}),isActiveMember:async()=>true,listOwnAvailableWods:async()=>[{kind:'daily',wod}],saveOwnWorkoutAtomic:()=>{throw Error('no workout writes')}}
 const cfg={repository,store,clock:()=>now,nativeReceiptEnabled:true,dualwerk:createDualwerk({store:relayStore,enabled:true,clock:()=>now})}
 const bridge=createBridge({...cfg,controlEnabled:true})
 try{
  const a=await bridge.pair((await bridge.enroll('A')).code),b=await bridge.pair((await bridge.enroll('B')).code)
  const plan=(await bridge.plans(a.token,{day:'2026-12-04'})).plans[0],attemptId='1796370000-1'
  const body=snapshot=>({attemptId,planId:plan.planId,snapshot})
  const snap={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work',elapsedMs:1000,displaySeconds:59,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause']}
  const watch=(action,body)=>bridge.handle({action,token:a.token,body})
  const off=createBridge(cfg)
  await assert.rejects(()=>off.handle({action:'dualPublish',token:a.token,body:body(snap)}),/Fjernstyring/)
  let session=(await watch('dualPublish',body(snap))).session
  const command={sessionId:session.id,revision:1,commandId:randomUUID(),action:'pause'}
  await assert.rejects(()=>off.memberDualwerk('A',command,'dualCommand'),/Fjernstyring/)
  await assert.rejects(()=>bridge.memberDualwerk('B',command,'dualCommand'),/Session unavailable/)
  await assert.rejects(()=>bridge.memberDualwerk('A',{...command,action:'register'},'dualCommand'),/Action no longer available/)
  await assert.rejects(()=>watch('dualPublish',body({...snap,seq:2,revision:2,allowed:['pause','register']})),/Round confirmation requires AMRAP/)
  await bridge.memberDualwerk('A',command,'dualCommand')
  now+=1000
  const heartbeat={...snap,seq:2,capturedAtEpoch:now/1000,elapsedMs:2000,displaySeconds:58}
  const delivery=(await watch('dualPublish',body(heartbeat))).session.delivery
  assert.equal(delivery.id,command.commandId)
  assert.equal((await watch('dualPublish',body(heartbeat))).session.delivery,undefined)
  const paused={...heartbeat,seq:3,revision:3,state:'paused',phaseKey:'0:pause',direction:'hold',allowed:['resume']}
  const ack={...body(paused),commandId:command.commandId,outcome:'applied'}
  assert.equal((await watch('dualAck',ack)).session.snapshot.state,'paused')
  assert.equal((await watch('dualAck',ack)).session.command.status,'applied')
  const resume={sessionId:session.id,revision:3,commandId:randomUUID(),action:'resume'}
  await bridge.memberDualwerk('A',resume,'dualCommand')
  now+=1000
  const beat={...paused,seq:4,capturedAtEpoch:now/1000}
  assert.equal((await watch('dualPublish',body(beat))).session.delivery.id,resume.commandId)
  const resumed={...beat,seq:5,revision:5,state:'running',phaseKey:'0:work',direction:'down',allowed:['pause']}
  assert.equal((await watch('dualAck',{...body(resumed),commandId:resume.commandId,outcome:'applied'})).session.snapshot.state,'running')
  const t=now/1000
  const receipt={version:1,state:'launch-intent',deviceId:a.deviceId,planId:plan.planId,attemptId:plan.planId+'-'+t,launchEpoch:t,workoutDate:'2026-12-04',restSeconds:60,workoutName:'GG '+plan.planId.slice(0,12)}
  assert.equal((await watch('nativeReceipt',receipt)).received,true)
  assert.equal(store.getNativeLaunch(a.deviceId,receipt.attemptId).ownerId,'A')
  assert.equal((await bridge.memberDualwerk('B',{},'dualStatus')).session,null)
  await bridge.handle({action:'revoke',token:a.token})
  await assert.rejects(()=>watch('dualPublish',body({...resumed,seq:6})),/unavailable/)
 }finally{relayStore.close();store.close()}
})

test('AMRAP round command requires one actual round increment, is idempotent and cannot create a strength set',async()=>{
 let now=1796370000000
 const storage=openDualwerkStore(':memory:')
 const relay=createDualwerk({store:storage,enabled:true,clock:()=>now})
 const actor={id:randomUUID(),memberId:'fixture-amrap'}
 const plan={planId:'a'.repeat(32),title:'AMRAP',parts:[{title:'AMRAP',format:'AMRAP',mode:0,warm:false}]}
 const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot})
 const initial={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work',elapsedMs:1000,displaySeconds:59,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause','register']}
 try{
  const session=(await relay.publish(actor,body(initial),plan)).session
  const commandId=randomUUID()
  await relay.queue(actor.memberId,{sessionId:session.id,revision:1,commandId,action:'register'})
  assert.equal((await relay.take(actor,body(initial))).command.id,commandId)
  assert.equal((await relay.take(actor,body(initial))).command,null)
  const ack=snapshot=>({...body(snapshot),commandId,outcome:'applied'})
  const next={...initial,seq:2,revision:2}
  await assert.rejects(async()=>relay.acknowledge(actor,ack({...next,sets:1}),plan),/Applied action lacks result/)
  await assert.rejects(async()=>relay.acknowledge(actor,ack({...next,rounds:2}),plan),/Applied action lacks result/)
  const actual=ack({...next,rounds:1})
  assert.equal((await relay.acknowledge(actor,actual,plan)).session.snapshot.rounds,1)
  assert.equal((await relay.acknowledge(actor,actual,plan)).session.snapshot.rounds,1)
 }finally{storage.close()}
})

test('common finish and next controls require exact watch transition across every supported engine mode',async()=>{
 const now=1796370000000
 for(const [mode,format] of [[0,'AMRAP'],[1,'EMOM'],[2,'Tabata'],[3,'Interval'],[4,'For Time'],[4,'Chipper'],[5,'Eigen økt'],[6,'Strength']]){
  const store=openDualwerkStore(':memory:')
  try{
   const relay=createDualwerk({store,enabled:true,clock:()=>now})
   const actor={id:randomUUID(),memberId:'fixture-'+format}
   const plan={planId:'b'.repeat(32),title:'Composite',parts:[{title:format,format,mode,warm:mode===5},{title:'Next',format:'Strength',mode:6,warm:false}]}
   const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot})
   const snap={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work',elapsedMs:1000,displaySeconds:59,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause','finish']}
   const session=(await relay.publish(actor,body(snap),plan)).session
   const send=async(action,revision,snapshot)=>{const commandId=randomUUID();await relay.queue(actor.memberId,{sessionId:session.id,revision,commandId,action});assert.equal((await relay.take(actor,body(snapshot))).command.id,commandId);return commandId}
   const finish=await send('finish',1,snap)
   const ack=(snapshot,commandId)=>({...body(snapshot),commandId,outcome:'applied'})
   const ended={...snap,seq:2,revision:2,state:'transition',phaseKey:'0:change',direction:'hold',allowed:['next']}
   await assert.rejects(async()=>relay.acknowledge(actor,ack({...ended,sets:1},finish),plan),/Applied action lacks result/)
   assert.equal((await relay.acknowledge(actor,ack(ended,finish),plan)).session.snapshot.state,'transition')
   const next=await send('next',2,ended)
   const prep={...ended,seq:3,revision:3,partIndex:1,phaseKey:'1:prep',allowed:[]}
   await assert.rejects(async()=>relay.acknowledge(actor,ack({...prep,partIndex:0},next),plan),/Applied action lacks result/)
   assert.equal((await relay.acknowledge(actor,ack(prep,next),plan)).session.snapshot.partIndex,1)
   assert.equal((await relay.acknowledge(actor,ack(prep,next),plan)).session.snapshot.partIndex,1)
   await assert.rejects(async()=>relay.publish(actor,body({...prep,seq:4,revision:4,allowed:['next']}),plan),/No next part/)
  }finally{store.close()}
 }
})

test('performed-set command carries actual reps and quarter-kg, is target-bound and never duplicates',async()=>{
 const now=1796370000000,store=openDualwerkStore(':memory:');try{
 const relay=createDualwerk({store,clock:()=>now,enabled:true}),actor={id:randomUUID(),memberId:'set-owner'}
 const plan={planId:'c'.repeat(32),title:'Strength',parts:[{title:'Strength',format:'Strength',mode:6,warm:false,items:[{key:'0-0',name:'Bench press'},{key:'0-1',name:'Row'}]}]}
 const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot})
 const initial={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work:set0',elapsedMs:2000,displaySeconds:2,direction:'up',rounds:0,sets:0,pulse:142,allowed:['pause','set'],setTarget:'0-0'}
 const session=(await relay.publish(actor,body(initial),plan)).session
 assert.equal(session.setExercise,'Bench press')
 const command={sessionId:session.id,revision:1,commandId:randomUUID(),action:'set',set:{key:'0-0',reps:4,kgQuarter:90}}
 await assert.rejects(async()=>relay.queue(actor.memberId,{...command,set:{...command.set,reps:0}}),/Invalid performed set/)
 await assert.rejects(async()=>relay.queue(actor.memberId,{...command,set:{...command.set,key:'0-1'}}),/Exercise changed/)
 await relay.queue(actor.memberId,command);await relay.queue(actor.memberId,command)
 await assert.rejects(async()=>relay.queue(actor.memberId,{...command,set:{...command.set,reps:5}}),/Command identity conflict/)
 const delivery=(await relay.take(actor,body(initial))).command;assert.deepEqual(delivery.set,command.set)
 assert.equal((await relay.take(actor,body(initial))).command,null)
 const ack={...body({...initial,seq:2,revision:2,sets:1}),commandId:command.commandId,outcome:'applied'}
 assert.equal((await relay.acknowledge(actor,ack,plan)).session.snapshot.sets,1)
 assert.equal((await relay.acknowledge(actor,ack,plan)).session.snapshot.sets,1)
 }finally{store.close()}
})


test('lost command receipt requires fresh watch evidence and explicit recovery; never redelivers',async()=>{
 let now=1796370000000;const store=openDualwerkStore(':memory:');try{
 const relay=createDualwerk({store,enabled:true,clock:()=>now}),actor={id:randomUUID(),memberId:'recovery-owner'};
 const plan={planId:'d'.repeat(32),title:'AMRAP',parts:[{title:'AMRAP',format:'AMRAP',mode:0}]};
 const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot});
 const initial={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause']};
 const session=relay.publish(actor,body(initial),plan).session;
 const first={sessionId:session.id,revision:1,commandId:randomUUID(),action:'pause'};
 relay.queue(actor.memberId,first);assert.equal(relay.take(actor,body(initial)).command.id,first.commandId);
 const second={...first,commandId:randomUUID()};
 now+=5000;let beat={...initial,seq:2,capturedAtEpoch:now/1000,elapsedMs:5000,displaySeconds:55};relay.publish(actor,body(beat),plan);
 assert.throws(()=>relay.queue(actor.memberId,{...second,recoveryCommandId:first.commandId}),/Wait for watch acknowledgement/);
 now+=12000;beat={...beat,seq:3,capturedAtEpoch:now/1000,elapsedMs:17000,displaySeconds:43};
 assert.equal(relay.status(actor.memberId).session.command.recoverable,false);
 let current=relay.publish(actor,body({...beat,capturedAtEpoch:Math.floor(now/1000)-2}),plan).session;
 assert.equal(current.command.status,'uncertain');assert.equal(current.command.recoverable,false);
 beat={...beat,seq:4};current=relay.publish(actor,body(beat),plan).session;
 assert.equal(current.command.status,'uncertain');assert.equal(current.command.recoverable,true);
 assert.equal(relay.take(actor,body(beat)).command,null);
 assert.throws(()=>relay.queue(actor.memberId,second),/Confirm current watch status/);
 assert.throws(()=>relay.queue(actor.memberId,{...second,recoveryCommandId:randomUUID()}),/Confirm current watch status/);
 assert.equal(relay.queue(actor.memberId,{...second,recoveryCommandId:first.commandId}).session.command.id,second.commandId);
 assert.equal(relay.take(actor,body(beat)).command.id,second.commandId);
 assert.equal(relay.take(actor,body(beat)).command,null);
 assert.throws(()=>relay.acknowledge(actor,{...body({...beat,seq:5,revision:2,state:'paused',direction:'hold',allowed:['resume']}),commandId:first.commandId,outcome:'applied'},plan),/Unknown command/);
 }finally{store.close()}
});


test('late immutable watch acknowledgement settles uncertain delivery without replay or permitting changed action state',()=>{
 for(const outcome of ['applied','rejected']){
 let now=1796370000000;const store=openDualwerkStore(':memory:');try{
 const relay=createDualwerk({store,enabled:true,clock:()=>now}),actor={id:randomUUID(),memberId:'late-receipt-'+outcome};
 const plan={planId:'e'.repeat(32),title:'AMRAP',parts:[{title:'AMRAP',format:'AMRAP',mode:0}]};
 const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot});
 const initial={seq:1,revision:1,capturedAtEpoch:now/1000,state:'running',partIndex:0,phaseKey:'0:work',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:['pause']};
 const session=relay.publish(actor,body(initial),plan).session;
 const command={sessionId:session.id,revision:1,commandId:randomUUID(),action:'pause'};
 relay.queue(actor.memberId,command);assert.equal(relay.take(actor,body(initial)).command.id,command.commandId);
 const snapshot={...initial,seq:2,revision:outcome==='applied'?2:1,...(outcome==='applied'?{state:'paused',phaseKey:'0:pause',direction:'hold',allowed:['resume']}:{} )};
 const ack={...body(snapshot),commandId:command.commandId,outcome};
 now+=18000;assert.equal(relay.status(actor.memberId).session.command.status,'uncertain');
 assert.equal(relay.take(actor,body(initial)).command,null);
 assert.throws(()=>relay.acknowledge(actor,{...ack,commandId:randomUUID()},plan),/Unknown command/);
 if(outcome==='applied')assert.throws(()=>relay.acknowledge(actor,{...ack,snapshot:{...snapshot,state:'running',direction:'down',allowed:['pause']}},plan),/Applied action lacks result/);
 const settled=relay.acknowledge(actor,ack,plan).session;
 assert.equal(settled.command.status,outcome);assert.equal(settled.snapshot.seq,2);assert.equal(settled.fresh,false);
 assert.equal(relay.acknowledge(actor,ack,plan).session.command.status,outcome);
 const heartbeat={...snapshot,seq:3,capturedAtEpoch:now/1000};
 assert.equal(relay.publish(actor,body(heartbeat),plan).session.fresh,true);
 assert.equal(relay.take(actor,body(heartbeat)).command,null);
 }finally{store.close()}
 }
});
