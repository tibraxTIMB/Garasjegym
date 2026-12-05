// Cross-version contract. Read only the exact materialized edge overlay and use an in-memory relay store.
import assert from 'node:assert/strict'
import test from 'node:test'
import path from 'node:path'
import {pathToFileURL} from 'node:url'
import {readDualwerkSession,dualwerkPresentation,dualwerkDisplaySeconds} from '../src/lib/dualwerk-view.js'
const root=process.env.HEILWERK_NATIVE_OVERLAY
assert.ok(root,'An exact isolated native overlay is required')
const load=p=>import(pathToFileURL(path.join(root,p)).href)
const {createDualwerk}=await load('handgelenk/integration/dualwerk.mjs')
const {openDualwerkStore}=await load('handgelenk/integration/dualwerk-store.mjs')
const actor={id:'00000000-0000-4000-8000-000000000001',memberId:'synthetic-owner'}
const plan={planId:'a'.repeat(32),title:'HEILWERK',parts:[{title:'EMOM',format:'EMOM',mode:0},{title:'Fran',format:'For Time',mode:4,roundGoal:3}]}
test('actual edge relay and mobile presentation agree on ownership, phase, pause and freshness',()=>{
 const store=openDualwerkStore(':memory:')
 let now=1796370000000
 try{
  const relay=createDualwerk({store,enabled:true,clock:()=>now})
  const base={seq:1,revision:1,capturedAtEpoch:Math.floor(now/1000),state:'running',partIndex:0,phaseKey:'0:1',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:[]}
  const body=snapshot=>({attemptId:'1796370000-1',planId:plan.planId,snapshot})
  const publish=s=>readDualwerkSession(relay.publish(actor,body(s),plan))
  let r=publish(base)
  assert.equal(r.partTitle,'EMOM')
  assert.equal(readDualwerkSession(relay.status('other-owner')),null)
  assert.equal(dualwerkDisplaySeconds(r,{now:now+1200,received:now,failed:false}),59)
  assert.equal(dualwerkDisplaySeconds(r,{now:now+1000,received:now,failed:true}),60)
  now+=2000
  const paused={...base,seq:2,revision:2,capturedAtEpoch:Math.floor(now/1000),state:'paused',direction:'hold',elapsedMs:2000,displaySeconds:58}
  r=publish(paused)
  assert.equal(dualwerkDisplaySeconds(r,{now:now+2000,received:now,failed:false}),58)
  now+=2000
  const fran={...base,seq:3,revision:3,capturedAtEpoch:Math.floor(now/1000),partIndex:1,phaseKey:'1:1',elapsedMs:0,direction:'up',displaySeconds:0}
  r=publish(fran)
  assert.equal(r.partTitle,'Fran')
  assert.equal(dualwerkDisplaySeconds(r,{now:now+1300,received:now,failed:false}),1)
  now+=13000
  r=readDualwerkSession(relay.status(actor.memberId))
  assert.equal(r.fresh,false)
  assert.equal(dualwerkPresentation(r,{now,received:now,failed:false}).pulse,null)
  assert.equal(dualwerkDisplaySeconds(r,{now,received:now,failed:false}),0)
  assert.throws(()=>relay.publish(actor,body(paused),plan),/Old snapshot|Revision|reversed/)
  const final={...fran,seq:4,revision:4,capturedAtEpoch:Math.floor(now/1000),state:'saved',direction:'hold',elapsedMs:13000,displaySeconds:13,pulse:null}
  assert.equal(relay.close(actor,body(final),plan).closed,true)
  assert.equal(relay.close(actor,body(final),plan).closed,true)
  r=readDualwerkSession(relay.status(actor.memberId))
  assert.equal(r.snapshot.state,'saved')
  assert.equal(dualwerkPresentation(r,{now,received:now,failed:false}).fresh,false)
 }finally{store.close()}
})
test('default-off edge relay cannot create a session',()=>{
 const store=openDualwerkStore(':memory:')
 try{assert.throws(()=>createDualwerk({store}).status(actor.memberId),/ikkje aktivert/)}
 finally{store.close()}
})

test('phone and tablet read the same owner-scoped attempt with independent local clocks',()=>{
 const store=openDualwerkStore(':memory:');let now=1796370000000
 try{
  const relay=createDualwerk({store,enabled:true,clock:()=>now})
  const snapshot={seq:1,revision:1,capturedAtEpoch:Math.floor(now/1000),state:'running',partIndex:0,phaseKey:'0:1',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:[]}
  const body={attemptId:'1796370000-1',planId:plan.planId,snapshot}
  const started=readDualwerkSession(relay.publish(actor,body,plan))
  const phone=readDualwerkSession(relay.status(actor.memberId))
  now+=2000
  const pad=readDualwerkSession(relay.status(actor.memberId))
  assert.equal(phone.id,started.id);assert.equal(pad.id,phone.id);assert.equal(pad.attemptId,phone.attemptId);assert.equal(pad.deviceId,phone.deviceId)
  assert.equal(dualwerkDisplaySeconds(phone,{now:2150,received:150,failed:false}),58)
  assert.equal(dualwerkDisplaySeconds(pad,{now:80000,received:80000,failed:false}),58)
  assert.equal(readDualwerkSession(relay.status('another-member')),null)
  assert.equal(relay.close(actor,{...body,snapshot:{...snapshot,state:'saved',direction:'hold',elapsedMs:2000,pulse:null}},plan).closed,true)
  assert.equal(readDualwerkSession(relay.status(actor.memberId)).snapshot.state,'saved')
 }finally{store.close()}
})

test('two athletes can train the same WOD simultaneously without mixing pulse, progress or closure',()=>{
 const store=openDualwerkStore(':memory:');let now=1796370000000
 const second={id:'00000000-0000-4000-8000-000000000002',memberId:'synthetic-second-owner'}
 try{
  const relay=createDualwerk({store,enabled:true,clock:()=>now})
  const snapshot={seq:1,revision:1,capturedAtEpoch:Math.floor(now/1000),state:'running',partIndex:0,phaseKey:'0:1',elapsedMs:0,displaySeconds:60,direction:'down',rounds:0,sets:0,pulse:142,allowed:[]}
  const body=s=>({attemptId:'1796370000-1',planId:plan.planId,snapshot:s})
  const a=readDualwerkSession(relay.publish(actor,body(snapshot),plan))
  const b=readDualwerkSession(relay.publish(second,body({...snapshot,pulse:158}),plan))
  assert.notEqual(a.id,b.id)
  assert.equal(readDualwerkSession(relay.status(actor.memberId)).snapshot.pulse,142)
  assert.equal(readDualwerkSession(relay.status(second.memberId)).snapshot.pulse,158)
  now+=2000
  const paused={...snapshot,seq:2,revision:2,capturedAtEpoch:Math.floor(now/1000),state:'paused',direction:'hold',elapsedMs:2000,displaySeconds:58}
  relay.publish(actor,body(paused),plan)
  assert.equal(readDualwerkSession(relay.status(second.memberId)).snapshot.state,'running')
  assert.throws(()=>relay.publish({...actor,memberId:second.memberId},body(paused),plan),/Active session mismatch/)
  const final={...paused,seq:3,revision:3,state:'saved',pulse:null}
  assert.equal(relay.close(actor,body(final),plan).closed,true)
  assert.equal(relay.close(actor,body(final),plan).closed,true)
  assert.equal(readDualwerkSession(relay.status(actor.memberId)).snapshot.state,'saved')
  assert.equal(readDualwerkSession(relay.status(second.memberId)).snapshot.state,'running')
  assert.equal(readDualwerkSession(relay.status(second.memberId)).snapshot.pulse,158)
 }finally{store.close()}
})
