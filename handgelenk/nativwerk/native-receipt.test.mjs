import test from 'node:test'
import assert from 'node:assert/strict'
import {createBridge} from '../integration/bruecke.mjs'
import {openBridgeStore} from '../integration/bridge-store.mjs'
import {readFileSync} from 'node:fs'
import pilot from './pilot.json' with {type:'json'}
const now=()=>Date.parse('2026-12-04T12:00:00Z')
const wod={id:'00000000-0000-4000-8000-000000000001',name:'Bench press',format:'Strength',timer_settings:{workout_schema:{items:[{exercise_id:pilot.steps[0].exerciseId,exercise_name:'Bench press',sets:3,reps:5,load_kg:22.5}]}}}
test('receipt is scoped to issued device, immutable and idempotently acknowledged',async()=>{
 const store=openBridgeStore(':memory:')
 try{
  const repository={verifyMember:async id=>({id,active:true}),isActiveMember:async()=>true,listOwnAvailableWods:async id=>id==='A'?[{kind:'daily',wod}]:[],saveOwnWorkoutAtomic:()=>{throw Error('no workout saves')}}
  const bridge=createBridge({repository,store,clock:now,nativeReceiptEnabled:true})
  const a=await bridge.pair((await bridge.enroll('A')).code),b=await bridge.pair((await bridge.enroll('B')).code)
  const plan=(await bridge.plans(a.token,{day:'2026-12-04'})).plans[0]
  const t=now()/1000,body={version:1,state:'launch-intent',deviceId:a.deviceId,planId:plan.planId,attemptId:plan.planId+'-'+t,launchEpoch:t,workoutDate:'2026-12-04',restSeconds:60,workoutName:'GG '+plan.planId.slice(0,12)}
  const send=(token,body)=>bridge.handle({action:'nativeReceipt',token,body})
  const first=await send(a.token,body);assert.equal(first.received,true);assert.deepEqual(await send(a.token,body),first)
  assert.equal(store.getNativeLaunch(a.deviceId,body.attemptId).ownerId,'A')
  await assert.rejects(()=>send(b.token,body),/Invalid launch/)
  await assert.rejects(()=>send(b.token,{...body,deviceId:b.deviceId}),/Unknown or unsupported/)
  await assert.rejects(()=>send(a.token,{...body,restSeconds:90}),/conflict/)
  await assert.rejects(()=>createBridge({repository,store,clock:now}).handle({action:'nativeReceipt',token:a.token,body}),/unavailable/)
  await bridge.handle({action:'revoke',token:a.token});await assert.rejects(()=>send(a.token,body),/unavailable/)
 }finally{store.close()}
})
test('watch retains receipt until matching acknowledgement, not just HTTP success',()=>{
 const s=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 const f=s.slice(s.indexOf('function nativeReceiptDone('),s.indexOf('function downloadNativePilot('))
 assert.match(f,/if\(code!=200\)/);assert.match(f,/pending\.equals\(data\["attemptId"\]\)/);assert.match(f,/deviceId\.equals\(data\["deviceId"\]\)/)
 assert.ok(f.indexOf('pending.equals(data["attemptId"])')<f.indexOf('App.Storage.setValue("hgNativeLaunch1",keep)'))
})
