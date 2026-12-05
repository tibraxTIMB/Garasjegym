import test from 'node:test'
import assert from 'node:assert/strict'
import {makePhysicalPilot,auditPhysicalPilot} from './physical-pilot.mjs'
import {scanFit,fitCRC} from '../integration/eisenbruecke/b19-fit.mjs'
import pilot from './pilot.json' with {type:'json'}
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}
const m=catalogue.rows.find(r=>r.exerciseId===pilot.steps[0].exerciseId).mapping
const start=1165320000
const le=(n,len)=>{const b=Buffer.alloc(len);b.writeUIntLE(n,0,len);return b}
const def=(l,g,fields)=>Buffer.from([64|l,0,0,g&255,g>>8,fields.length,...fields.flat()])
const msg=(l,...b)=>Buffer.concat([Buffer.from([l]),...b])
function fixture(reps=[5,4,3],category=m.categoryCode){
 const sets=reps.map((n,i)=>msg(2,le(1,1),le(20000,4),le(start+10+i*80,4),le(n,2),le([20,22.5,25][i]*16,2),le(category,2),le(m.subtypeCode,2)))
 const body=Buffer.concat([def(0,0,[[0,1,0]]),msg(0,le(4,1)),def(1,18,[[2,4,134],[5,1,0],[6,1,0],[7,4,134],[8,4,134]]),msg(1,le(start,4),le(10,1),le(20,1),le(210000,4),le(200000,4)),def(2,225,[[5,1,0],[0,4,134],[6,4,134],[3,2,132],[4,2,132],[7,2,132],[8,2,132]]),...sets])
 const h=Buffer.alloc(14);h[0]=14;h[1]=32;h.writeUInt32LE(body.length,4);h.write('.FIT',8);h.writeUInt16LE(fitCRC(h.subarray(0,12)),12);const b=Buffer.concat([h,body]);return Buffer.concat([b,le(fitCRC(b),2)])
}
test('physical pilot file is workout instructions, never an activity',()=>{
 const {fit}=makePhysicalPilot(1796370000)
 const rows=scanFit(fit).filter(r=>!r.definition)
 assert.equal(rows.find(r=>r.global===0).fields.get(0)[0],5)
 assert.equal(rows.filter(r=>r.global===27).length,5)
 assert.equal(rows.filter(r=>r.global===225).length,0)
 assert.equal(auditPhysicalPilot(fit).status,'review-required')
})
test('native original activity must contain actual 5/4/3 reps and 20/22.5/25 kg, not planned 5/5/5',()=>{
 const r=auditPhysicalPilot(fixture())
 assert.equal(r.status,'expected-test-values-present')
 assert.equal(r.originalSHA256.length,64)
 assert.equal(r.garminConnectMuscleMap,'requires-visible-confirmation')
 assert.equal(r.productionApproved,false)
 assert.equal(auditPhysicalPilot(fixture([5,5,5])).status,'review-required')
 assert.equal(auditPhysicalPilot(fixture([5,4,3],999)).status,'review-required')
 const corrupt=fixture();corrupt[20]^=1;assert.throws(()=>auditPhysicalPilot(corrupt),/Invalid FIT/)
})

test('physical pilot accepts short standard header with valid file CRC',()=>{
 const original=fixture();const header=Buffer.from(original.subarray(0,12));header[0]=12
 const prefix=Buffer.concat([header,original.subarray(14,-2)]);const shortened=Buffer.concat([prefix,le(fitCRC(prefix),2)])
 assert.equal(auditPhysicalPilot(shortened).status,'expected-test-values-present')
})
