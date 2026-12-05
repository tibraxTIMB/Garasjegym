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
  await assert.rejects(()=>bridge.memberDualwerk('A',{...command,action:'register'},'dualCommand'),/Fjernstyring/)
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
