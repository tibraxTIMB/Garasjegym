import test from 'node:test'
import assert from 'node:assert/strict'
import {probeActivity} from './probe-activity.mjs'
import {fitCRC} from './b19-fit.mjs'
const h=Buffer.alloc(14);h[0]=14;h[1]=32;h.write('.FIT',8)
const body=Buffer.from([0x40,0,0,18,0,1,5,1,0,0,10,0x41,0,0,20,0,1,3,1,2,1,70])
h.writeUInt32LE(body.length,4);h.writeUInt16LE(fitCRC(h.subarray(0,12)),12)
const prefix=Buffer.concat([h,body]),crc=Buffer.alloc(2);crc.writeUInt16LE(fitCRC(prefix))
const fit=Buffer.concat([prefix,crc])
test('B19J2 account probe verifies official identity and original FIT digest without writing',async()=>{
 let downloads=0
 const reader={get:async id=>({activityId:Number(id)}),downloadOriginal:async()=>{downloads++;return fit},write:async()=>{throw Error('must not write')}}
 const r=await probeActivity({reader,activityId:'123',referenceFit:fit})
 assert.equal(r.status,'official-read-verified');assert.equal(r.originalMatchesReference,true);assert.equal(r.sensorRecords,1);assert.equal(r.nativeSets,0);assert.equal(r.writes,0);assert.equal(downloads,1)
 assert.equal((await probeActivity({reader,activityId:'123',referenceFit:Buffer.from('other')})).originalMatchesReference,false)
 await assert.rejects(probeActivity({reader:{...reader,get:async()=>({activityId:124})},activityId:'123'}),/identity/)
 await assert.rejects(probeActivity({reader,activityId:'../123'}),/Invalid/)
 assert.equal(downloads,2)
})
