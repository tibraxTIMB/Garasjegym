import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {buildNativeSave,saveNativeImport} from './native-save.mjs'
import {openNativeSaveStore} from './native-save-store.mjs'
import pilot from './pilot.json' with {type:'json'}
const owner='00000000-0000-4000-8000-000000000001',exerciseId=pilot.steps[0].exerciseId,planId='a'.repeat(32)
const plan={version:1,planId,wodId:'00000000-0000-4000-8000-000000000002',title:'Bench',format:'Strength',level:'rx',parts:[{id:'main',title:'Bench',format:'Strength',mode:6,warm:false,seconds:0,items:[{id:exerciseId,key:'0-0',name:'Bench press',sets:2,reps:5,kg:20}]}]}
const preview={status:'native-import-preview',writes:0,ownerId:owner,activityId:'123',attemptId:'launch-a',planId,wodId:plan.wodId,level:'rx',originalSHA256:'b'.repeat(64),workoutDate:'2026-12-04',startedAtEpoch:Date.parse('2026-12-04T12:00:00Z')/1000,elapsedSeconds:120,timerSeconds:110,performed:[{exerciseId,reps:4,loadKg:22.5,offsetSeconds:5,durationSeconds:20},{exerciseId,reps:6,loadKg:25,offsetSeconds:85,durationSeconds:20}]}
test('existing GG workout payload uses actual sets and preserves measured chronology',()=>{
 const r=buildNativeSave(preview,plan,{verifiedOwnerId:owner})
 assert.equal(r.payload.result_data.source,'garmin_native')
 assert.equal(r.payload.result_data.completed,true)
 assert.deepEqual(r.payload.exercises[0].sets,[{reps:4,load_kg:22.5},{reps:6,load_kg:25}])
 assert.equal(r.payload.result_data.exercise_results[0].sets[1].garmin_timing.offset_seconds,85)
 assert.equal(r.saveToken,buildNativeSave({...preview,attemptId:'other'},plan,{verifiedOwnerId:owner}).saveToken)
 assert.throws(()=>buildNativeSave(preview,plan,{verifiedOwnerId:'other'}))
 assert.throws(()=>buildNativeSave({...preview,performed:preview.performed.slice(0,1)},plan,{verifiedOwnerId:owner}))
})
test('durable atomic fixture: repeat, identity conflict, changed data, restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'gg-native-'));let store=openNativeSaveStore(join(dir,'test.db'))
 const save=(p,enabled=true)=>saveNativeImport({preview:p,plan,verifiedOwnerId:owner,repository:store,enabled})
 try{
  assert.equal((await save(preview,false)).status,'disabled');assert.equal(store.count(),0)
  const first=await save(preview);assert.equal(first.status,'saved')
  assert.deepEqual(await save(preview),{status:'already-saved',logId:first.logId})
  assert.equal((await save({...preview,attemptId:'other'})).status,'conflict')
  assert.equal((await save({...preview,activityId:'456'})).status,'conflict')
  assert.equal((await save({...preview,originalSHA256:'c'.repeat(64)})).status,'conflict')
  store.close();store=openNativeSaveStore(join(dir,'test.db'))
  assert.deepEqual(await save(preview),{status:'already-saved',logId:first.logId});assert.equal(store.count(),1)
 }finally{store.close();rmSync(dir,{recursive:true,force:true})}
})
