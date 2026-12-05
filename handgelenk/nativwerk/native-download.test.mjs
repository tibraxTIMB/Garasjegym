import {encodeWorkout} from './workout-fit.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import {createNativeDownloadHandler} from './native-download.mjs'
import {createBridge} from '../integration/bruecke.mjs'
import {openBridgeStore} from '../integration/bridge-store.mjs'
import pilot from './pilot.json' with {type:'json'}
const now=()=>Date.parse('2026-12-04T12:00:00Z')
const wod={id:'00000000-0000-4000-8000-000000000001',name:'Bench press',format:'Strength',timer_settings:{workout_schema:{items:[{exercise_id:pilot.steps[0].exerciseId,exercise_name:'Bench press',sets:3,reps:5,load_kg:22.5}]}}}
const url=id=>'https://example.invalid/native-fit?planId='+id+'&day=2026-12-04&level=rx&variant=common&offset=0&restSeconds=60'
test('real bridge: scoped, current plan only; revoked watch and foreign plan blocked',async()=>{
 const store=openBridgeStore(':memory:')
 try{
  const repository={verifyMember:async id=>({id,active:true}),isActiveMember:async()=>true,listOwnAvailableWods:async id=>id==='A'?[{kind:'daily',wod}]:[],saveOwnWorkoutAtomic:()=>{throw Error('no saves')}}
  const bridge=createBridge({repository,store,clock:now})
  const a=await bridge.pair((await bridge.enroll('A')).code),b=await bridge.pair((await bridge.enroll('B')).code)
  const p=(await bridge.plans(a.token,{day:'2026-12-04'})).plans[0]
  assert.ok(p)
  const h=createNativeDownloadHandler({bridge,enabled:true,clock:now})
  const request=(token,uri=url(p.planId))=>new Request(uri,{headers:{Authorization:'Bearer '+token}})
  const good=await h(request(a.token));assert.equal(good.status,200);assert.equal(good.headers.get('Cache-Control'),'private, no-store')
  assert.equal(Buffer.from(await good.arrayBuffer()).toString('ascii',8,12),'.FIT')
  assert.equal((await h(request(b.token))).status,404)
  assert.equal((await h(new Request(url(p.planId)))).status,401)
  assert.equal((await h(request(a.token,url(p.planId)+'&restSeconds=1'))).status,400)
  assert.equal((await h(request(a.token,url(p.planId).replace('2026-12-04','2020-01-01')))).status,400)
  assert.equal((await createNativeDownloadHandler({bridge,clock:now})(request(a.token))).status,503)
  await bridge.handle({action:'revoke',token:a.token})
  assert.equal((await h(request(a.token))).status,403)
 }finally{store.close()}
})
test('unsupported plan never yields binary content',async()=>{
 const id='a'.repeat(32),bridge={plans:async()=>({plans:[{planId:id,format:'AMRAP'}]})}
 const h=createNativeDownloadHandler({bridge,enabled:true,clock:now})
 const r=await h(new Request(url(id),{headers:{Authorization:'Bearer '+'x'.repeat(43)}}))
 assert.equal(r.status,422);assert.equal((await r.arrayBuffer()).byteLength,0)
})

test('FIT planned weights accept exact centi-kilograms despite floating point representation',()=>{
 const plan=kg=>({...pilot,steps:[{...pilot.steps[0],kg}]})
 for(const kg of [1.1,2.55,20.1,22.5,0,655.34])assert.ok(encodeWorkout(plan(kg)).length>14)
 for(const kg of [-0.01,1.111,655.35,Infinity,NaN,'1.1'])assert.throws(()=>encodeWorkout(plan(kg)),/Unsupported strength step/)
 const a=encodeWorkout(plan(1.1)),b=encodeWorkout(plan(1.10))
 assert.deepEqual(a,b)
})
