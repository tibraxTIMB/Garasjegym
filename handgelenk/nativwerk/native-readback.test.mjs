import test from 'node:test'
import assert from 'node:assert/strict'
import {inspectNativeRows,readNativeActivity} from './native-readback.mjs'
import plan from './pilot.json' with {type:'json'}
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}
const mapping=catalogue.rows.find(r=>r.exerciseId===plan.steps[0].exerciseId).mapping
const row=(global,fields,le=true)=>({global,le,fields:new Map(fields.map(([id,v,n])=>{const b=Buffer.alloc(n);if(le)b.writeUIntLE(v,0,n);else b.writeUIntBE(v,0,n);return [id,b]}))})
const session=row(18,[[5,10,1],[6,20,1]])
const set=(kg,start,reps=5,category=mapping.categoryCode)=>row(225,[[5,1,1],[0,20000,4],[6,start,4],[3,reps,2],[4,kg===null?65535:kg*16,2],[7,category,2],[8,mapping.subtypeCode,2],[9,1,2]])
const rest=row(225,[[5,0,1],[0,60000,4]])
test('native strength audit compares real native fields, never writes',()=>{
 const r=inspectNativeRows([session,row(20,[[3,120,1]]),set(20,100),rest,set(22.5,180),rest,set(25,260)],plan)
 assert.equal(r.status,'native-sets-match-plan');assert.equal(r.writes,0);assert.equal(r.activeSets,3);assert.equal(r.restSets,2);assert.equal(r.heartRateRecords,1)
})
test('different actual performance is review, never rewritten to plan',()=>{
 const r=inspectNativeRows([session,set(20,100,4),set(null,110),set(25,260,5,999)],plan)
 assert.equal(r.status,'native-sets-present-review');assert.ok(r.differences.includes('set-1-reps'));assert.ok(r.differences.includes('set-2-kg'));assert.ok(r.differences.includes('set-2-overlap'));assert.ok(r.differences.includes('set-3-category'));assert.equal(r.active[1].kg,null)
})
test('absent SET data and incorrect activity classification are not successful',()=>{
 assert.equal(inspectNativeRows([session],plan).status,'no-native-active-sets')
 assert.equal(inspectNativeRows([row(18,[[5,1,1],[6,0,1]])],plan).status,'not-single-strength-session')
})
test('readback refuses mismatched ID without downloading',async()=>{
 let called=0;await assert.rejects(readNativeActivity({activityId:'123',plan,reader:{get:async()=>({activityId:124}),downloadOriginal:async()=>{called++}}}),/identity mismatch/);assert.equal(called,0)
})

test('readback rejects coercible and unsafe request IDs before consulting Garmin',async()=>{
 let lookups=0
 const reader={get:async()=>{lookups++;return {activityId:'123'}},downloadOriginal:async()=>{throw Error('unexpected download')}}
 for(const activityId of [['123'],{toString:()=> '123'},9007199254740992,123n,'001']){
  await assert.rejects(readNativeActivity({activityId,plan,reader}),/Invalid activity ID/)
 }
 assert.equal(lookups,0)
})
test('readback requires an exact detail ID and preserves long decimal IDs',async()=>{
 let downloads=0
 const read=(activityId,detailId)=>readNativeActivity({activityId,plan,reader:{
  get:async id=>{assert.equal(id,String(activityId));return {activityId:detailId}},
  downloadOriginal:async id=>{assert.equal(id,String(activityId));downloads++;throw Error('fixture download reached')},
 }})
 await assert.rejects(read('123',['123']),/identity mismatch/)
 await assert.rejects(read('9007199254740992',9007199254740992),/identity mismatch/)
 assert.equal(downloads,0)
 await assert.rejects(read(123,'123'),/fixture download reached/)
 await assert.rejects(read('9007199254740993','9007199254740993'),/fixture download reached/)
 assert.equal(downloads,2)
})
