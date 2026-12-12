import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import vm from 'node:vm'

const code=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
const method=code.slice(code.indexOf('    function launchNativeWorkout('),code.indexOf('    var nativeReceiptPending='))
 .replaceAll(' as L.Array','').replaceAll(' as L.Dictionary','').replaceAll('=>',':')
const hintMethod=code.slice(code.indexOf('    function nativeWorkoutHint('),code.indexOf('    function nativeWorkoutEligible('))
const id='a'.repeat(32),device='device-one',now=1796385600
const prior={attemptId:'older-intent',deviceId:device,state:'launch-intent'}
function fixture({mode,failRollback=false,existing=[prior]}={}){
 let calls=0,writes=0,storage=structuredClone(existing),updates=0
 const fit={toIntent(){if(mode==='intent')throw Error('intent unavailable');return 'native-strength'}}
 const ctx=vm.createContext({
  L:{
   Array,
   // A Monkey C String has value semantics; JS instanceof String omits primitives.
   Dictionary:{[Symbol.hasInstance]:v=>Object.prototype.toString.call(v)==='[object Object]'},
   String:{[Symbol.hasInstance]:v=>typeof v==='string'},
  },Time:{now:()=>({value:()=>now})},
  App:{Storage:{getValue:key=>{assert.equal(key,'hgNativeLaunch1');return storage===null?null:vm.runInContext(JSON.stringify(storage),ctx)},setValue:(key,value)=>{
   assert.equal(key,'hgNativeLaunch1');writes++;if(failRollback&&writes===2)throw Error('storage unavailable');storage=structuredClone(value)
  },deleteValue:key=>{assert.equal(key,'hgNativeLaunch1');writes++;storage=null}}},
  Ui:{requestUpdate(){updates++}},Sys:{exitTo(x){assert.equal(x,'native-strength');calls++;if(mode==='exit')throw Error('exit unavailable')}},
 })
 vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(v){this.push(v)};String.prototype.equals=function(v){return this==v};String.prototype.find=String.prototype.indexOf',ctx)
 // Monkey C Array instanceof is per runtime; use this VM's constructor.
 ctx.L.Array=vm.runInContext('Array',ctx)
 const f=vm.runInContext('(function(p){with(this){'+method.slice(method.indexOf('{')+1,method.lastIndexOf('}'))+'}})',ctx)
 const hint=vm.runInContext('(function(p){with(this){'+hintMethod.slice(hintMethod.indexOf('{')+1,hintMethod.lastIndexOf('}'))+'}})',ctx)
 const view={busy:false,nativeResponseCurrent:()=>true,nativeRequestedId:{equals:x=>x===id},
  nativeWorkoutReady:p=>p?.planId===id&&view.nativeWorkout!==null&&view.nativePlanId===id,
  nativeWorkoutEligible:()=>true,nativeWorkout:fit,nativePlanId:id,deviceId:device,endpoint:'https://example.invalid',day:()=>'2026-12-04',status:''}
 return {run:()=>f.call(view,vm.runInContext('({planId:'+JSON.stringify(id)+'})',ctx)),hint:(planId=id)=>hint.call(view,{planId}),view,fit,result:()=>({calls,writes,storage,updates})}
}
test('synchronous native launch failures restore the same workout and leave older receipts intact',()=>{
 for(const mode of ['intent','exit']){
  const t=fixture({mode});t.run();t.run()
  assert.equal(t.view.nativeWorkout,t.fit)
  assert.equal(t.view.nativePlanId,id)
  assert.equal(t.view.status,'Garmin: prøv start igjen')
  assert.deepEqual(t.result().storage,[prior])
  assert.equal(t.result().calls,mode==='intent'?0:2)
 }
 const t=fixture({mode:'exit',existing:null});t.run();assert.equal(t.result().storage,null)
})
test('an accepted native intent remains pending, not marked as a completed workout',()=>{
 const t=fixture();t.run()
 assert.equal(t.result().calls,1);assert.equal(t.view.nativeWorkout,null)
 assert.deepEqual(t.result().storage.map(r=>r.state),['launch-intent','launch-intent'])
 assert.equal(t.result().storage[1].planId,id)
})
test('failed receipt rollback does not report a safe retry',()=>{
 const t=fixture({mode:'exit',failRollback:true});t.run()
 assert.equal(t.view.nativeWorkout,null)
 assert.equal(t.view.status,'Garmin: kvittering ventar')
 assert.equal(t.result().storage.length,2)
})

test('same-instant launch never opens Garmin twice or overwrites the pending receipts',()=>{
 const duplicate={...prior,attemptId:id+'-'+now}
 const t=fixture({existing:[null,prior,duplicate]});t.run()
 assert.equal(t.result().calls,0)
 assert.equal(t.result().writes,0)
 assert.equal(t.view.status,'Garmin: start registrert')
 assert.deepEqual(t.result().storage,[null,prior,duplicate])
})
test('failed Garmin open rolls back without discarding an older unreadable row',()=>{
 const previous=[null,{state:'unknown-future-format'},prior]
 const t=fixture({mode:'exit',existing:previous});t.run()
 assert.equal(t.result().calls,1)
 assert.equal(t.result().writes,2)
 assert.equal(t.view.status,'Garmin: prøv start igjen')
 assert.deepEqual(t.result().storage,previous)
})


test('strength preview shows an explicit retry only while the restored workout can be opened again',()=>{
 for(const mode of ['intent','exit']){
  const t=fixture({mode})
  assert.equal(t.hint(),'Garmin klar · meny')
  t.run()
  assert.equal(t.view.nativeWorkout,t.fit)
  assert.equal(t.hint(),'Prøv Garmin igjen · meny')
  assert.equal(t.hint('another-plan'),'Garmin styrke · meny')
  assert.deepEqual(t.result().storage,[prior])
 }
 const blocked=fixture({mode:'exit',failRollback:true})
 blocked.run()
 assert.notEqual(blocked.hint(),'Prøv Garmin igjen · meny')
 const accepted=fixture()
 accepted.run()
 assert.notEqual(accepted.hint(),'Prøv Garmin igjen · meny')
})
