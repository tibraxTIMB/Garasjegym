import test from 'node:test'
import assert from 'node:assert/strict'
import {createNativeReconciler} from './native-reconcile.mjs'
import {fitCRC} from '../integration/eisenbruecke/b19-fit.mjs'
import pilot from './pilot.json' with {type:'json'}
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}
const owner='00000000-0000-4000-8000-000000000001',device='00000000-0000-4000-8000-000000000002',planId='a'.repeat(32),launchEpoch=Date.parse('2026-12-04T12:00:00Z')/1000,start=launchEpoch-631065600+10
const exerciseId=pilot.steps[0].exerciseId,m=catalogue.rows.find(r=>r.exerciseId===exerciseId).mapping
const plan={version:1,planId,wodId:'00000000-0000-4000-8000-000000000003',title:'Bench',format:'Strength',level:'rx',variant:'common',parts:[{id:'main',title:'Bench',format:'Strength',mode:6,warm:false,transition:0,items:[{id:exerciseId,key:'0-0',name:'Bench press',sets:2,reps:5,kg:20,slot:''}]}]}
const receipt={version:1,state:'launch-intent',ownerId:owner,deviceId:device,planId,attemptId:planId+'-'+launchEpoch,launchEpoch,workoutDate:'2026-12-04',restSeconds:60,workoutName:'GG '+planId.slice(0,12),plan}
const activity={activityId:123,activityName:receipt.workoutName,activityType:{typeKey:'strength_training'},startTimeGMT:new Date((launchEpoch+10)*1000).toISOString()}
const le=(n,len)=>{const b=Buffer.alloc(len);b.writeUIntLE(n,0,len);return b}
const def=(l,g,fields)=>Buffer.from([64|l,0,0,g&255,g>>8,fields.length,...fields.flat()])
const msg=(l,...b)=>Buffer.concat([Buffer.from([l]),...b])
function fixture(){
 const set=(offset,reps,kg)=>msg(2,le(1,1),le(20000,4),le(start+offset,4),le(reps,2),le(kg*16,2),le(m.categoryCode,2),le(m.subtypeCode,2))
 const body=Buffer.concat([def(0,0,[[0,1,0]]),msg(0,le(4,1)),def(1,18,[[2,4,134],[5,1,0],[6,1,0],[7,4,134],[8,4,134]]),msg(1,le(start,4),le(10,1),le(20,1),le(120000,4),le(110000,4)),def(2,225,[[5,1,0],[0,4,134],[6,4,134],[3,2,132],[4,2,132],[7,2,132],[8,2,132]]),set(5,4,22.5),set(85,6,25),def(3,20,[[3,1,2]]),msg(3,le(120,1))])
 const h=Buffer.alloc(14);h[0]=14;h[1]=32;h.writeUInt32LE(body.length,4);h.write('.FIT',8);h.writeUInt16LE(fitCRC(h.subarray(0,12)),12);const b=Buffer.concat([h,body]);return Buffer.concat([b,le(fitCRC(b),2)])
}
const args={verifiedOwnerId:owner,attemptId:receipt.attemptId}
function setup({activities=[activity],existing=[],bound=true,outage=null}={}){
 const calls={list:0,get:0,download:0}
 const run=createNativeReconciler({enabled:true,loadReceipt:async(o,a)=>o===owner&&a===receipt.attemptId?receipt:null,getExistingLinks:async()=>existing,readerForOwner:async o=>bound&&o===owner?{list:async()=>{calls.list++;if(outage==='list')throw Error('unstable external service');return activities},get:async id=>{calls.get++;if(outage==='get')throw Error('unstable external service');return {activityId:id}},downloadOriginal:async()=>{calls.download++;return fixture()}}:null})
 return {run,calls,restore:()=>{outage=null}}
}
test('automatic read-only discovery waits, handles renamed or ambiguous activities, never auto-imports',async()=>{
 for(const [activities,status] of [[[],'awaiting-garmin-sync'],[[activity],'candidate-review'],[[{...activity,activityName:'Strength'}],'renamed-candidate-review'],[[activity,{...activity,activityId:124}],'ambiguous']]){
  const {run,calls}=setup({activities});const r=await run(args);assert.equal(r.status,status);assert.equal(r.autoImport,false);assert.equal(r.writes,0);assert.equal(calls.download,0)
 }
})
test('explicit owner selection yields original FIT preview with actual weights/reps',async()=>{
 const {run,calls}=setup({activities:[{...activity,activityName:'Strength'}]})
 const r=await run({...args,selectedActivityId:'123',selectionConfirmed:true})
 assert.equal(r.status,'native-import-preview');assert.equal(r.autoImport,false);assert.equal(r.originalSHA256.length,64);assert.deepEqual(r.performed.map(s=>[s.reps,s.loadKg]),[[4,22.5],[6,25]]);assert.equal(calls.download,1)
})
test('wrong owner, unbound account, linked attempt, unconfirmed or stale selection never download',async()=>{
 for(const [opts,input] of [[{}, {...args,verifiedOwnerId:'other'}],[{bound:false},args],[{existing:[{ownerId:owner,attemptId:receipt.attemptId,activityId:'123'}]},args],[{}, {...args,selectedActivityId:'123'}],[{}, {...args,selectedActivityId:'124',selectionConfirmed:true}],[{existing:[{ownerId:owner,activityId:'123'}]}, {...args,selectedActivityId:'123',selectionConfirmed:true}]]){
  const {run,calls}=setup(opts);const r=await run(input);assert.notEqual(r.status,'native-import-preview');assert.equal(calls.download,0)
 }
})

test('Garmin list outage is retryable but never presented as awaiting sync',async()=>{
 const {run,calls}=setup({outage:'list'})
 const r=await run(args)
 assert.deepEqual(r,{status:'review-required',reason:'garmin-activity-list-unavailable',writes:0,autoImport:false})
 assert.deepEqual(calls,{list:1,get:0,download:0})
})
test('Garmin detail outage never falls through to downloading or importing',async()=>{
 const {run,calls}=setup({outage:'get'})
 const r=await run({...args,selectedActivityId:'123',selectionConfirmed:true})
 assert.deepEqual(r,{status:'review-required',reason:'garmin-activity-detail-unavailable',writes:0,autoImport:false})
 assert.deepEqual(calls,{list:1,get:1,download:0})
})

test('a new explicit request recovers after Garmin comes back without persisting a false link',async()=>{
 const {run,calls,restore}=setup({outage:'get'})
 const choice={...args,selectedActivityId:'123',selectionConfirmed:true}
 assert.equal((await run(choice)).writes,0)
 restore()
 const r=await run(choice)
 assert.equal(r.status,'native-import-preview')
 assert.equal(r.writes,0)
 assert.equal(r.autoImport,false)
 assert.deepEqual(r.performed.map(s=>[s.reps,s.loadKg]),[[4,22.5],[6,25]])
 assert.deepEqual(calls,{list:2,get:2,download:1})
})

test('a linked legacy integer Garmin ID is not shown as a new candidate',async()=>{
 const {run,calls}=setup({existing:[{ownerId:owner,activityId:123}]})
 const list=await run(args)
 assert.deepEqual(list.candidates,[])
 const r=await run({...args,selectedActivityId:'123',selectionConfirmed:true})
 assert.equal(r.reason,'selection-no-longer-eligible')
 assert.equal(calls.get,0)
 assert.equal(calls.download,0)
})
