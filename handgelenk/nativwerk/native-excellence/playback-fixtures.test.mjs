import test from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {makePlayback,expectedSamples,scenarios} from './playback-fixtures.mjs'
const require=createRequire(new URL('../../../v2/package.json',import.meta.url))
const {Decoder,Stream}=await import(require.resolve('@garmin/fitsdk'))
for(const kind of scenarios)test('official Garmin FIT round-trip: synthetic '+kind+' pulse and missing samples',()=>{
 const bytes=makePlayback(kind)
 assert.deepEqual(bytes,makePlayback(kind),'deterministic input')
 const decoder=new Decoder(Stream.fromByteArray(Array.from(bytes)))
 assert.equal(decoder.checkIntegrity(),true)
 const {messages,errors}=decoder.read({convertTypesToStrings:false,convertDateTimesToDates:false})
 assert.deepEqual(errors,[])
 assert.equal(messages.fileIdMesgs.length,1)
 assert.equal(messages.fileIdMesgs[0].type,4)
 assert.equal(messages.sessionMesgs.length,1)
 assert.equal(messages.sessionMesgs[0].sport,10)
 assert.equal(messages.sessionMesgs[0].subSport,kind==='strength'?20:26)
 assert.equal(messages.sessionMesgs[0].totalTimerTime,120)
 assert.equal(messages.recordMesgs.length,120)
 const samples=expectedSamples(kind),first=messages.recordMesgs[0].timestamp
 for(const [i,r] of messages.recordMesgs.entries()){
  assert.equal(r.timestamp,first+i)
  assert.equal(r.heartRate??null,samples[i].heartRate)
 }
 assert.equal(messages.recordMesgs.filter(r=>r.heartRate==null).length,10)
 assert.equal(messages.recordMesgs.filter(r=>r.heartRate===0).length,0)
 assert.equal(messages.setMesgs,undefined,'sensor fixtures must not claim native performed sets')
 assert.equal(messages.workoutMesgs,undefined)
})
test('unknown playback scenario fails closed',()=>assert.throws(()=>makePlayback('unknown')))
