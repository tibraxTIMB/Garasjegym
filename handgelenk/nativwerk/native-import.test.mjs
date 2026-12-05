import test from 'node:test'
import assert from 'node:assert/strict'
import {previewNativeImport,prepareNativeImport} from './native-import.mjs'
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
test('rejects invalid identity, exercise mapping, zero sets, surplus sets and overlap',()=>{
 for(const input of [{binding:{...binding,selectionConfirmed:false}},{binding:{...binding,planId:'b'.repeat(32)}},{binding:{...binding,launchEpoch:binding.launchEpoch-1000}},{rows:[session]},{rows:[session,set(10,4,20,999),...rows.slice(3)]},{rows:[...rows,set(190,5,20)]},{rows:[session,set(10,4,20),set(15,5,20)]}]){
  const r=previewNativeImport({binding,watchPlan,rows,...input})
  assert.equal(r.status,'review-required');assert.equal(r.writes,0)
 }
})
test('partial recording previews only observed sets; missing load stays unknown',()=>{
 const partial=previewNativeImport({binding,watchPlan,rows:rows.slice(0,-1)})
 assert.equal(partial.status,'native-import-preview');assert.equal(partial.writes,0)
 assert.equal(partial.partial,true);assert.equal(partial.plannedSetCount,3);assert.equal(partial.performedSetCount,2)
 assert.deepEqual(partial.performed.map(s=>[s.reps,s.loadKg]),[[4,22.5],[5,25]])
 const unknown=previewNativeImport({binding,watchPlan,rows:[session,set(10,4,null),...rows.slice(3)]})
 assert.equal(unknown.status,'native-import-preview');assert.equal(unknown.writes,0)
 assert.equal(unknown.partial,false);assert.equal(unknown.unknownLoadCount,1)
 assert.equal(unknown.performed[0].loadKg,null)
})
test('existing activity or attempt is blocked before another download',async()=>{
 let reads=0;const reader={get:async()=>{reads++;return {activityId:123}}}
 for(const existing of [[{ownerId:'owner-a',activityId:'123'}],[{ownerId:'owner-a',attemptId:'launch-a'}]]){
  const r=await prepareNativeImport({reader,binding,watchPlan,existing});assert.equal(r.status,'already-linked-or-conflict')
 }
 assert.equal(reads,0)
 const r=await prepareNativeImport({reader:{get:async()=>({activityId:124})},binding,watchPlan,existing:[]});assert.equal(r.reason,'activity-identity-mismatch')
})
