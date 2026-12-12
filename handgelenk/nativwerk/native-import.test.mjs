import test from 'node:test'
import assert from 'node:assert/strict'
import {fitCRC} from '../integration/eisenbruecke/b19-fit.mjs'
import {nativeActivityId,previewNativeImport,prepareNativeImport} from './native-import.mjs'
import pilot from './pilot.json' with {type:'json'}
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}
const start=1165320000,exerciseId=pilot.steps[0].exerciseId
const mapping=catalogue.rows.find(r=>r.exerciseId===exerciseId).mapping
const planId='a'.repeat(32)
const watchPlan={version:1,planId,wodId:'fixture',title:'Bench',format:'Strength',level:'rx',variant:'common',parts:[{format:'Strength',mode:6,warm:false,transition:0,items:[{id:exerciseId,sets:3,reps:5,kg:20,slot:''}]}]}
const binding={ownerId:'owner-a',activityId:'123',attemptId:'launch-a',planId,selectionConfirmed:true,launchEpoch:start+631065600,workoutDate:'2026-12-04',restSeconds:60}
const row=(global,fields)=>({global,le:true,fields:new Map(fields.map(([id,v,n])=>{const b=Buffer.alloc(n);b.writeUIntLE(v,0,n);return [id,b]}))})
const session=row(18,[[2,start,4],[5,10,1],[6,20,1],[7,210000,4],[8,200000,4]])
const set=(offset,reps,kg,category=mapping.categoryCode)=>row(225,[[5,1,1],[0,20000,4],[6,start+offset,4],[3,reps,2],[4,kg===null?65535:kg*16,2],[7,category,2],[8,mapping.subtypeCode,2]])
const rows=[session,row(20,[[3,120,1]]),set(10,4,22.5),set(90,5,25),set(170,6,20)]
test('actual performed values are imported into preview, not copied from prescription',()=>{
 const r=previewNativeImport({binding,watchPlan,rows})
 assert.equal(r.status,'native-import-preview');assert.equal(r.writes,0)
 assert.deepEqual(r.performed.map(s=>[s.reps,s.loadKg,s.offsetSeconds]),[[4,22.5,10],[5,25,90],[6,20,170]])
 assert.equal(r.heartRateRecords,1);assert.equal(r.elapsedSeconds,210);assert.equal(r.timerSeconds,200)
})
test('never guesses missing sets, mappings or activity identity',()=>{
 for(const input of [{binding:{...binding,selectionConfirmed:false}},{binding:{...binding,planId:'b'.repeat(32)}},{binding:{...binding,launchEpoch:binding.launchEpoch-1000}},{rows:rows.slice(0,-1)},{rows:[session,set(10,4,20,999),...rows.slice(3)]},{rows:[session,set(10,4,null),...rows.slice(3)]}])assert.equal(previewNativeImport({binding,watchPlan,rows,...input}).status,'review-required')
})
test('existing activity or attempt is blocked before another download',async()=>{
 let reads=0;const reader={get:async()=>{reads++;return {activityId:123}}}
 for(const existing of [[{ownerId:'owner-a',activityId:'123'}],[{ownerId:'owner-a',activityId:123}],[{ownerId:'owner-a',attemptId:'launch-a'}]]){
  const r=await prepareNativeImport({reader,binding,watchPlan,existing});assert.equal(r.status,'already-linked-or-conflict')
 }
 assert.equal(reads,0)
 const r=await prepareNativeImport({reader:{get:async()=>({activityId:124})},binding,watchPlan,existing:[]});assert.equal(r.reason,'activity-identity-mismatch')
})

test('missing or unsupported original FIT fails closed instead of crashing or importing prescribed sets',async()=>{
 for(const downloadOriginal of [async()=>Buffer.from('not FIT'),async()=>{throw Error('unavailable')}]) {
  const r=await prepareNativeImport({binding,watchPlan,existing:[],reader:{get:async()=>({activityId:123}),downloadOriginal}})
  assert.deepEqual(r,{status:'review-required',reason:'original-fit-unavailable-or-unsupported',writes:0})
 }
})

test('native SET arrays accept one aligned exercise code pair, never a multi-exercise guess',()=>{
 const coded=(a,b,le=true)=>{
  const result=set(10,4,22.5)
  // The outer SET definition specifies byte order for scalar fields as well.
  if(!le){for(const [id,bytes] of result.fields)result.fields.set(id,Buffer.from(bytes).reverse());result.le=false}
  for(const [id,values] of [[7,a],[8,b]]){
   const bytes=Buffer.alloc(values.length*2)
   values.forEach((v,i)=>le?bytes.writeUInt16LE(v,i*2):bytes.writeUInt16BE(v,i*2))
   result.fields.set(id,bytes)
  }
  return result
 }
 const c=mapping.categoryCode,s=mapping.subtypeCode,invalid=0xffff
 const read=first=>previewNativeImport({binding,watchPlan,rows:[session,first,...rows.slice(3)]})
 for(const first of [coded([c,invalid],[s,invalid]),coded([invalid,c],[invalid,s],false)]){
  const result=read(first)
  assert.equal(result.status,'native-import-preview')
  assert.deepEqual(result.performed[0],{exerciseId,reps:4,loadKg:22.5,offsetSeconds:10,durationSeconds:20})
 }
 for(const first of [coded([c,invalid],[invalid,s]),coded([c,c],[s,s]),coded([c,invalid],[s]),coded([invalid,invalid],[invalid,invalid]),coded([c,invalid],[s,99])]){
  assert.equal(read(first).reason,'exercise-sequence-or-timing-mismatch')
 }
})

test('official SDK encoded strength FIT with padded exercise codes preserves performed data in read-only import',async()=>{
 const {createRequire}=await import('node:module')
 const require=createRequire(new URL('../../v2/package.json',import.meta.url))
 const {Encoder,Decoder,Stream,Profile}=await import(require.resolve('@garmin/fitsdk'))
 const enc=new Encoder(),n=Profile.MesgNum
 enc.onMesg(n.FILE_ID,{type:4,timeCreated:start})
 enc.onMesg(n.SESSION,{startTime:start,sport:10,subSport:20,totalElapsedTime:210,totalTimerTime:200})
 const actual=[[10,4,22.5],[90,5,25],[170,6,20]]
 for(const [offset,repetitions,weight] of actual)enc.onMesg(n.SET,{startTime:start+offset,duration:20,repetitions,weight,setType:1,category:[mapping.categoryCode,0xffff],categorySubtype:[mapping.subtypeCode,0xffff]})
 const bytes=Buffer.from(enc.close())
 const decoder=new Decoder(Stream.fromByteArray(Array.from(bytes)))
 assert.equal(decoder.checkIntegrity(),true)
 assert.deepEqual(decoder.read({convertTypesToStrings:false,convertDateTimesToDates:false}).errors,[])
 const header=Buffer.from(bytes.subarray(0,12));header[0]=12
 const legacy=Buffer.concat([header,bytes.subarray(14,-2),Buffer.alloc(2)])
 legacy.writeUInt16LE(fitCRC(legacy.subarray(0,-2)),legacy.length-2)
 for(const file of [bytes,legacy]){
  assert.equal(new Decoder(Stream.fromByteArray(file)).checkIntegrity(),true)
  const result=await prepareNativeImport({reader:{get:async()=>({activityId:123}),downloadOriginal:async()=>file},binding,watchPlan,existing:[]})
  assert.equal(result.status,'native-import-preview')
  assert.equal(result.writes,0)
  assert.deepEqual(result.performed.map(s=>[s.offsetSeconds,s.reps,s.loadKg]),actual)
 }
})

test('activity details cannot match by coercing an unsupported identity type',async()=>{
 let downloads=0
 const reader={get:async()=>({activityId:['123']}),downloadOriginal:async()=>{downloads++;throw Error('unexpected')}}
 const r=await prepareNativeImport({reader,binding,watchPlan,existing:[]})
 assert.equal(r.reason,'activity-identity-mismatch')
 assert.equal(downloads,0)
})
test('canonical Garmin identity preserves long decimal strings but refuses rounded numbers',()=>{
 assert.equal(nativeActivityId(123),'123')
 assert.equal(nativeActivityId('9007199254740993'),'9007199254740993')
 for(const id of [9007199254740992,'001','1e2',['123'],{},null,0,-1,1.5])assert.equal(nativeActivityId(id),null)
})
