import assert from 'node:assert/strict'
import test from 'node:test'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {checkStrengthPilot} from './check-strength-pilot.mjs'
const require=createRequire(new URL('../../v2/package.json',import.meta.url))
const {Encoder,Profile}=await import(require.resolve('@garmin/fitsdk'))
const start=1165320000
function activity({reps=4,kg=22.5,category=0,last=170,count=3,sport=10}={}){
 const e=new Encoder(),n=Profile.MesgNum
 e.onMesg(n.FILE_ID,{type:4,timeCreated:start})
 e.onMesg(n.SESSION,{startTime:start,totalElapsedTime:210,totalTimerTime:205,sport,subSport:20})
 const actual=[[10,5,20],[90,reps,kg],[last,5,25]].slice(0,count)
 for(const [offset,repetitions,weight] of actual)e.onMesg(n.SET,{startTime:start+offset,setType:1,duration:15,repetitions,weight,category:[category,0xffff],categorySubtype:[1,0xffff]})
 return Buffer.from(e.close())
}
test('verifies all three native sets including the deliberate rep or weight edit; never verifies Connect UI',()=>{
 for(const [reps,kg] of [[4,22.5],[5,23]]){
  const result=checkStrengthPilot(activity({reps,kg}),reps,kg)
  assert.equal(result.status,'native-sets-verified')
  assert.equal(result.connectMuscleMap,'not-checked')
  assert.deepEqual(result.sets.map(s=>[s.reps,s.kg]),[[5,20],[reps,kg],[5,25]])
 }
})
test('rejects missing or wrong sets, unedited expectations, misplaced sets, wrong classification, and the input workout file',()=>{
 for(const opts of [{reps:5},{category:4},{count:2},{last:205},{sport:1}])
  assert.equal(checkStrengthPilot(activity(opts),4,22.5).status,'review-required')
 assert.equal(checkStrengthPilot(activity({count:0}),4,22.5).reason,'no-native-active-sets')
 assert.equal(checkStrengthPilot(activity(),5,22.5).reason,'record-a-deliberately-edited-second-set')
 assert.equal(checkStrengthPilot(readFileSync(new URL('./pilot.fit',import.meta.url)),4,22.5).reason,'original-must-be-an-activity-fit-not-the-workout-file')
 const corrupt=activity();corrupt[32]^=1
 assert.equal(checkStrengthPilot(corrupt,4,22.5).reason,'invalid-or-unsupported-original-fit')
})
