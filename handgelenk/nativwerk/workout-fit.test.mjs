import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {encodeWorkout} from './workout-fit.mjs'
const require=createRequire(new URL('../../v2/package.json',import.meta.url))
const {Decoder,Stream}=await import(import.meta.resolve?require.resolve('@garmin/fitsdk'):require.resolve('@garmin/fitsdk'))
const plan=JSON.parse(readFileSync(new URL('./pilot.json',import.meta.url)))
test('N02 workout FIT is not an activity and matches every planned set/rest',()=>{
 const bytes=encodeWorkout(plan);assert.deepEqual(Buffer.from(bytes),readFileSync(new URL('./pilot.fit',import.meta.url)))
 const d=new Decoder(Stream.fromByteArray(Array.from(bytes)));assert.equal(d.checkIntegrity(),true)
 const r=d.read({convertTypesToStrings:false,convertDateTimesToDates:false});assert.deepEqual(r.errors,[])
 assert.equal(r.messages.fileIdMesgs[0].type,5);assert.equal(r.messages.workoutMesgs[0].sport,10);assert.equal(r.messages.workoutMesgs[0].subSport,20);assert.equal(r.messages.workoutMesgs[0].numValidSteps,5)
 assert.equal(r.messages.sessionMesgs,undefined);assert.equal(r.messages.setMesgs,undefined)
 const steps=r.messages.workoutStepMesgs;assert.equal(steps.length,5)
 for(const [i,s] of steps.entries()){
  const p=plan.steps[i];assert.equal(s.messageIndex,i);assert.equal(s.targetType,2)
  if(p.kind==='set'){assert.equal(s.durationType,29);assert.equal(s.durationValue,p.reps);assert.equal(s.exerciseCategory,0);assert.equal(s.exerciseName,1);assert.equal(s.exerciseWeight,p.kg);assert.equal(s.intensity,0)}
  else{assert.equal(s.durationType,0);assert.equal(s.durationValue,p.seconds*1000);assert.equal(s.intensity,1)}
 }
})
test('N02 refuses unsupported modes, ambiguous exercises, fractional-cent weights, bad rests and team plans',()=>{
 for(const p of [{...plan,format:'amrap'},{...plan,individual:false},{...plan,steps:[{...plan.steps[0],exerciseId:'unknown'}]},{...plan,steps:[{...plan.steps[0],kg:20.001}]},{...plan,steps:[plan.steps[1]]}])assert.throws(()=>encodeWorkout(p))
})

test('prescribed hundredths survive Garmin FIT without floating-point truncation',()=>{
 const weights=[0,1.1,4.1,20.01,20.06,35.16,453.5]
 const bytes=encodeWorkout({...plan,steps:weights.map(kg=>({...plan.steps[0],kg}))})
 const d=new Decoder(Stream.fromByteArray(Array.from(bytes)));assert.equal(d.checkIntegrity(),true)
 const r=d.read({convertTypesToStrings:false,convertDateTimesToDates:false});assert.deepEqual(r.errors,[])
 assert.deepEqual(r.messages.workoutStepMesgs.map(s=>s.exerciseWeight),weights)
 for(const kg of [-0.01,20.001,20.010001,655.35,Infinity,NaN,'20.01']){
   assert.throws(()=>encodeWorkout({...plan,steps:[{...plan.steps[0],kg}]}))
 }
})
