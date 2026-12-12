// Integration rehearsal only: synthetic FIT and a private, temporary SQLite fixture.
// This cannot prove watch firmware, Connect muscle maps or production persistence.
import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {DatabaseSync} from 'node:sqlite'
import {createNativeReconciler} from './native-reconcile.mjs'
import {saveNativeImport} from './native-save.mjs'
import {openNativeSaveStore} from './native-save-store.mjs'
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}

const {Encoder,Decoder,Stream,Profile}=await import(createRequire(new URL('../../v2/package.json',import.meta.url)).resolve('@garmin/fitsdk'))
const owner='00000000-0000-4000-8000-000000000001',device='00000000-0000-4000-8000-000000000002'
const planId='f'.repeat(32),workoutDate='2026-12-04'
const launchEpoch=Date.parse(workoutDate+'T12:00:00Z')/1000
const attemptId=planId+'-'+launchEpoch
// Long FIT activity identifier kept as a string, never passed through floating point.
const activityId='9007199254740993'
const selected={verifiedOwnerId:owner,attemptId,selectedActivityId:activityId,selectionConfirmed:true}
const exact=name=>catalogue.rows.find(r=>r.status==='exact'&&r.name===name)
const bench=exact('Bench press')??catalogue.rows.find(r=>r.status==='exact'&&r.mapping.subtype==='barbellBenchPress')
const squat=exact('Air squat')
const items=[{id:bench.exerciseId,key:'0-0',name:bench.name,sets:2,reps:5,kg:20,slot:''},
 {id:squat.exerciseId,key:'0-1',name:squat.name,sets:1,reps:8,kg:0,slot:''}]
const plan={version:1,planId,wodId:'00000000-0000-4000-8000-000000000003',title:'Fixture strength',format:'Strength',level:'rx',variant:'common',
 parts:[{id:'main',title:'Strength',format:'Strength',mode:6,warm:false,transition:0,items}]}
const receipt={version:1,state:'launch-intent',ownerId:owner,deviceId:device,planId,attemptId,launchEpoch,workoutDate,restSeconds:60,workoutName:'GG '+planId.slice(0,12),plan}
const activity={activityId,activityName:receipt.workoutName,activityType:{typeKey:'strength_training'},startTimeGMT:new Date((launchEpoch+10)*1000).toISOString()}
const sets=[[bench,5,20,4],[bench,4,22.5,54],[squat,9,0,105]]

function recording(replaceLast=false){
 const start=launchEpoch+10-631065600,n=Profile.MesgNum,enc=new Encoder()
 enc.onMesg(n.FILE_ID,{type:4,timeCreated:start})
 enc.onMesg(n.SESSION,{startTime:start,sport:10,subSport:20,totalElapsedTime:150,totalTimerTime:145})
 sets.forEach(([exercise,reps,kg,offset],i)=>{
  const m=(replaceLast&&i===2?bench:exercise).mapping
  enc.onMesg(n.SET,{startTime:start+offset,duration:19.75,repetitions:reps,weight:kg,setType:1,
   category:[m.categoryCode,0xffff],categorySubtype:[m.subtypeCode,0xffff]})
 })
 enc.onMesg(n.RECORD,{timestamp:start+9,heartRate:120})
 const bytes=Buffer.from(enc.close())
 const decode=new Decoder(Stream.fromByteArray(bytes))
 assert.equal(decode.checkIntegrity(),true)
 assert.deepEqual(decode.read({convertTypesToStrings:false,convertDateTimesToDates:false}).errors,[])
 return bytes
}
function rehearsal({replaceLast=false}={}){
 let downloads=0,details=0
 const fixture=recording(replaceLast)
 const reconcile=createNativeReconciler({enabled:true,
  loadReceipt:async (o,a)=>o===owner&&a===attemptId?receipt:null,
  getExistingLinks:async()=>[],
  readerForOwner:async o=>o===owner?{
   list:async()=>[activity],
   get:async id=>{assert.equal(id,activityId);details++;return activity},
   downloadOriginal:async id=>{assert.equal(id,activityId);downloads++;return fixture},
  }:null,
 })
 return {reconcile,downloads:()=>downloads,details:()=>details}
}
test('selected Garmin original stores exact exercise groups, changed reps, zero load and chronology only once',async()=>{
 const {reconcile,downloads,details}=rehearsal()
 const review=await reconcile({verifiedOwnerId:owner,attemptId})
 assert.equal(review.status,'candidate-review')
 assert.deepEqual(review.candidates.map(c=>c.activityId),[activityId])
 assert.equal(review.autoImport,false)
 assert.equal(details(),0)
 assert.equal(downloads(),0)
 const preview=await reconcile(selected)
 assert.equal(preview.status,'native-import-preview')
 assert.equal(preview.writes,0)
 assert.equal(preview.heartRateRecords,1)
 assert.equal(downloads(),1)
 assert.deepEqual(preview.performed.map(x=>[x.exerciseId,x.reps,x.loadKg,x.offsetSeconds]),sets.map(([e,r,w,t])=>[e.exerciseId,r,w,t]))
 const dir=mkdtempSync(join(tmpdir(),'gg-native-roundtrip-')),path=join(dir,'fixture.db')
 let db=openNativeSaveStore(path)
 const save=(enabled)=>saveNativeImport({preview,plan,verifiedOwnerId:owner,repository:db,enabled})
 try{
  assert.equal((await save(false)).status,'disabled')
  assert.equal(db.count(),0)
  const saved=await save(true)
  assert.equal(saved.status,'saved')
  db.close()
  db=openNativeSaveStore(path)
  assert.deepEqual(await save(true),{status:'already-saved',logId:saved.logId})
  assert.equal(db.count(),1)
  const readback=new DatabaseSync(path,{readOnly:true})
  try{
   const {payload}=readback.prepare('SELECT payload FROM fixture_logs WHERE id=?').get(saved.logId)
   const log=JSON.parse(payload)
   assert.deepEqual(log.exercises.map(x=>x.sets),[[{reps:5,load_kg:20},{reps:4,load_kg:22.5}],[{reps:9,load_kg:0}]])
   assert.deepEqual(log.result_data.exercise_results.map(x=>x.sets.map(s=>s.garmin_timing)),[
    [{offset_seconds:4,duration_seconds:19.75},{offset_seconds:54,duration_seconds:19.75}],
    [{offset_seconds:105,duration_seconds:19.75}],
   ])
   assert.equal(log.result_data.garmin_native.activity_id,activityId)
  }finally{readback.close()}
 }finally{db.close();rmSync(dir,{recursive:true,force:true})}
})
test('an original with a different exercise classification stays in review, never in storage',async()=>{
 const {reconcile,downloads}=rehearsal({replaceLast:true})
 const review=await reconcile(selected)
 assert.equal(downloads(),1)
 assert.deepEqual(review,{status:'review-required',reason:'exercise-sequence-or-timing-mismatch',writes:0,autoImport:false})
 let called=0
 await assert.rejects(saveNativeImport({preview:review,plan,verifiedOwnerId:owner,enabled:true,
  repository:{saveNativeWorkoutAtomic:async()=>{called++;return {status:'saved'}}}}),/Unverified native evidence/)
 assert.equal(called,0)
})
