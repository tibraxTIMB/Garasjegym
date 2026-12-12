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

function clockFixture({wall=1796385600,tick=0,rows=[{attemptId:"native-attempt",deviceId:"watch",url:"fixture"}]}={}){
 const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 const block=source.slice(source.indexOf('var nativeReceiptPending'),source.indexOf('function downloadNativePilot('))
 // Execute the actual watch callback with only Monkey C's collection/method syntax adapted.
 const js=block.replace(/\.toLong\(\)/g,'').replace(/(\d+)[lL]\b/g,'$1')
  .replace(/L\.Array/g,'Array').replace(/\s+as L\.Dictionary/g,'').replace(/\.size\(\)/g,'.length')
  .replace(/L\.Dictionary/g,'Object')
  .replace(/(r\["\w+"\]) instanceof L\.String/g,'typeof $1==="string"').replace(/\.length\(\)/g,'.length')
  .replace(/(r\["\w+"\]|pending|deviceId|endpoint)\.equals\(([^)]+)\)/g,'eq($1,$2)')
  .replace(/\.add\(/g,'.push(')
  .replace('method(:nativeReceiptDone)','null')
 const fake={wall,tick,submissions:[]}
 const newClock=new Function('App','Time','Sys','request','Ui','eq',`
  var busy=false,token='fake-paired',deviceId='watch',endpoint='fixture',authDenied=false,status='';
  ${js}
  return {syncNativeReceipt,nativeReceiptDone,block(v){busy=v;}};
 `)
 let saved=rows
 const execution=newClock({Storage:{getValue(key){assert.equal(key,'hgNativeLaunch1');return saved},setValue(key,value){assert.equal(key,'hgNativeLaunch1');saved=value}}},
   {now(){return {value(){return fake.wall}}}}, {getTimer(){return fake.tick}},
   (action,value)=>{fake.submissions.push([action,value.attemptId]);return true},{requestUpdate(){}},(a,b)=>{assert.notEqual(a,null);assert.notEqual(a,undefined);return a===b})
 return {...execution,fake,stored:()=>saved}
}
test('wall-clock corrections cannot delay or accelerate native strength receipt retry',()=>{
 const c=clockFixture()
 c.syncNativeReceipt()
 assert.deepEqual(c.fake.submissions,[['nativeReceipt','native-attempt']])
 c.fake.wall+=86400;c.fake.tick=59999;c.syncNativeReceipt()
 assert.equal(c.fake.submissions.length,1,'no extra transmission after a forward wall jump')
 c.fake.wall-=172800;c.fake.tick=60000;c.syncNativeReceipt()
 assert.equal(c.fake.submissions.length,2,'receipt retry continues after wall clock moves backwards')
 c.fake.tick=120000;c.block(true);c.syncNativeReceipt()
 assert.equal(c.fake.submissions.length,2,'existing busy gate still prevents transmission')
})
test('periodic signed system-timer wrap preserves the one-minute receipt interval',()=>{
 const c=clockFixture({tick:2147483600})
 c.syncNativeReceipt()
 c.fake.tick=-2147483600;c.syncNativeReceipt()
 assert.equal(c.fake.submissions.length,1)
 c.fake.tick=-2147423696;c.syncNativeReceipt()
 assert.equal(c.fake.submissions.length,2)
})

test('an unreadable receipt cannot block a later actual strength receipt or its acknowledgement',()=>{
 const foreign={attemptId:'other',deviceId:'different-watch',url:'fixture'}
 const malformed={deviceId:'watch',url:'fixture'}
 const valid={attemptId:'native-attempt',deviceId:'watch',url:'fixture'}
 const recovery=clockFixture({rows:[null,malformed,foreign,valid,27]})
 recovery.syncNativeReceipt()
 assert.deepEqual(recovery.fake.submissions,[['nativeReceipt','native-attempt']])
 recovery.nativeReceiptDone(200,{received:true,attemptId:'mismatch',deviceId:'watch'})
 assert.deepEqual(recovery.stored(),[null,malformed,foreign,valid,27])
 recovery.fake.tick=60000;recovery.syncNativeReceipt()
 recovery.nativeReceiptDone(200,{received:true,attemptId:'native-attempt',deviceId:'watch'})
 assert.deepEqual(recovery.stored(),[null,malformed,foreign,27])
 recovery.fake.tick=120000;recovery.syncNativeReceipt()
 assert.equal(recovery.fake.submissions.length,2)
})

test('start reaches the native Garmin player despite an older unreadable receipt',()=>{
 const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 const launch=source.slice(source.indexOf('function launchNativeWorkout('),source.indexOf('var nativeReceiptPending'))
  .replace(/L\.Array/g,'Array').replace(/L\.Dictionary/g,'Object')
  .replace(/(old\["attemptId"\]) instanceof L\.String/g,'typeof $1==="string"')
  .replace(/ as (Array|Object)/g,'').replace(/\.size\(\)/g,'.length')
  .replace(/\.add\(/g,'.push(').replace(/old\["attemptId"\]\.equals\(attempt\)/g,'(old["attemptId"]===attempt)')
  .replace(/\{("version"=>.*?)\}\);/s,(_,fields)=>'{'+fields.replaceAll('=>',':')+'});')
 const old=[null,{attemptType:'unreadable'}],attempts=[]
 let saved=old
 const run=new Function('App','Time','Sys','Ui',`
  var nativeWorkout={toIntent(){return "native-strength"}};var nativePlanId="aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa";
  var endpoint="fixture",deviceId="watch",status="";
  var day=()=>"2026-12-04",nativeWorkoutReady=()=>true;
  ${launch}
  return launchNativeWorkout;
 `)({Storage:{getValue(){return saved},setValue(k,v){saved=v}}},{now(){return{value:()=>1796385600}}},
  {exitTo(v){attempts.push(v)}},{requestUpdate(){}})
 run({planId:'a'.repeat(32)})
 assert.deepEqual(attempts,['native-strength'])
 assert.deepEqual(saved.slice(0,2),old)
 assert.equal(saved[2].attemptId,'a'.repeat(32)+'-1796385600')
})

test('a rejected old intent does not starve a valid later receipt, and neither is silently discarded',()=>{
 for(const code of [400,409]){
  const old={attemptId:'old-native-attempt',deviceId:'watch',url:'fixture'}
  const valid={attemptId:'new-native-attempt',deviceId:'watch',url:'fixture'}
  const c=clockFixture({rows:[old,valid]})
  c.syncNativeReceipt()
  assert.deepEqual(c.fake.submissions,[['nativeReceipt',old.attemptId]])
  c.nativeReceiptDone(code,null)
  assert.deepEqual(c.stored(),[old,valid])
  c.fake.tick=59999;c.syncNativeReceipt()
  assert.equal(c.fake.submissions.length,1,'uses existing retry spacing')
  c.fake.tick=60000;c.syncNativeReceipt()
  assert.deepEqual(c.fake.submissions.at(-1),['nativeReceipt',valid.attemptId])
  c.nativeReceiptDone(200,{received:true,attemptId:valid.attemptId,deviceId:'watch'})
  assert.deepEqual(c.stored(),[old])
  c.fake.tick=120000;c.syncNativeReceipt()
  assert.deepEqual(c.fake.submissions.at(-1),['nativeReceipt',old.attemptId])
 }
})
test('a bridge outage leaves the original receipt first for retry',()=>{
 const old={attemptId:'old-native-attempt',deviceId:'watch',url:'fixture'}
 const next={attemptId:'new-native-attempt',deviceId:'watch',url:'fixture'}
 const c=clockFixture({rows:[old,next]})
 c.syncNativeReceipt();c.nativeReceiptDone(503,null)
 c.fake.tick=60000;c.syncNativeReceipt()
 assert.deepEqual(c.fake.submissions,[['nativeReceipt',old.attemptId],['nativeReceipt',old.attemptId]])
 assert.deepEqual(c.stored(),[old,next])
})
