import assert from 'node:assert/strict'
import {readWorkoutSubmission,rememberWorkoutSubmission,clearWorkoutSubmission,workoutSubmissionConflict,workoutSaveFingerprint,saveWorkoutDraft,restoreWorkoutDraft} from '../src/lib/workoutDraft.js'
const map=new Map(),storage={getItem:k=>map.get(k)||null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}
const draft={mode:'active',saveToken:'token-a',items:[{sets:[{reps:5}]}],participantScores:{1:{rounds:'2'}},timerSnapshot:{elapsed:60,savedAt:1},resultSetIndex:0,resultSummary:true}
const fingerprint=workoutSaveFingerprint(draft)
assert.equal(readWorkoutSubmission('a','token-a',storage),null)
assert.equal(rememberWorkoutSubmission('a','token-a',fingerprint,storage),true)
const receipt=readWorkoutSubmission('a','token-a',storage)
assert.equal(receipt.fingerprint,fingerprint)
assert.equal(readWorkoutSubmission('b','token-a',storage),null)
assert.equal(readWorkoutSubmission('a','token-b',storage),null)
assert.equal(workoutSubmissionConflict(receipt,'token-a',fingerprint),false)
assert.equal(workoutSubmissionConflict(receipt,'token-a',workoutSaveFingerprint({...draft,items:[{sets:[{reps:6}]}]})),true)
assert.equal(workoutSubmissionConflict(receipt,'token-a',workoutSaveFingerprint({...draft,participantScores:{1:{rounds:'3'}}})),true)
assert.equal(workoutSaveFingerprint({...draft,resultSetIndex:2,flowDetailed:true,resultSummary:false,timerSnapshot:{elapsed:60,savedAt:2}}),fingerprint)
assert.equal(saveWorkoutDraft('a',draft,storage),true)
assert.equal(readWorkoutSubmission('a','token-a',storage).fingerprint,fingerprint)
assert.equal(restoreWorkoutDraft('a',storage).saveToken,'token-a')
clearWorkoutSubmission('a','token-b',storage)
assert.equal(readWorkoutSubmission('a','token-a',storage).fingerprint,fingerprint)
clearWorkoutSubmission('a','token-a',storage)
assert.equal(readWorkoutSubmission('a','token-a',storage),null)
assert.equal(restoreWorkoutDraft('a',storage).saveToken,'token-a')
assert.equal(rememberWorkoutSubmission('a','token-a',fingerprint,{setItem(){throw Error('quota')}}),false)
console.log('16 workout submission checks passed')

const frozen={...draft,timerSnapshot:{elapsed:60,phase:'FULLFØRT',roundsCompleted:2,laps:[25,30],ghost_target:60,samspel_swaps:[20,40],remaining:0,displayTime:0,running:false}}
const stable=workoutSaveFingerprint(frozen)
assert.equal(workoutSaveFingerprint({...frozen,timerSnapshot:{...frozen.timerSnapshot,restored:true,savedAt:99,remaining:2,displayTime:2,samspel_roles:['AMRAP','Sykkel'],samspel_next_switch:null,currentRound:3}}),stable)
for(const patch of [{elapsed:59},{phase:'PAUSE'},{roundsCompleted:3},{laps:[25,31]},{ghost_target:61},{samspel_swaps:[21,40]},{block_results:{a:{elapsed:60}}}])assert.notEqual(workoutSaveFingerprint({...frozen,timerSnapshot:{...frozen.timerSnapshot,...patch}}),stable)
assert.notEqual(workoutSaveFingerprint({...frozen,participantScores:{'station-1':{erg:'120'}}}),stable)
console.log('9 final snapshot fingerprint checks passed')

import {restoreWorkoutRetry,rememberWorkoutRetry,clearWorkoutRetry} from '../src/lib/workoutDraft.js'
assert.equal(restoreWorkoutRetry('a',draft,storage),null)
assert.equal(rememberWorkoutRetry('a','wrong-token',fingerprint,storage),false)
assert.equal(rememberWorkoutRetry('a','token-a',fingerprint,storage),true)
assert.equal(restoreWorkoutRetry('a',restoreWorkoutDraft('a',storage),storage),fingerprint)
assert.equal(restoreWorkoutRetry('b',draft,storage),null)
assert.equal(restoreWorkoutRetry('a',{...restoreWorkoutDraft('a',storage),items:[{sets:[{reps:7}]}]},storage),null)
assert.equal(restoreWorkoutRetry('a',{...restoreWorkoutDraft('a',storage),mode:'home'},storage),null)
assert.equal(restoreWorkoutRetry('a',{...restoreWorkoutDraft('a',storage),saveToken:'token-b'},storage),null)
clearWorkoutRetry('a','token-b',storage)
assert.equal(restoreWorkoutRetry('a',restoreWorkoutDraft('a',storage),storage),fingerprint)
for(const invalid of [{memberId:'b'},{version:2},{memberId:null},{version:null}])assert.equal(restoreWorkoutRetry('a',{...restoreWorkoutDraft('a',storage),...invalid},storage),null)
assert.equal(restoreWorkoutRetry('a',draft,storage),null)
clearWorkoutRetry('a','token-a',storage)
assert.equal(restoreWorkoutRetry('a',draft,storage),null)
assert.equal(rememberWorkoutRetry('a','token-a',fingerprint,{getItem(){throw Error('storage disabled')}}),false)
console.log('16 persistent workout retry checks passed')

 
// An ambiguous network response must never allow a different result to
// replace the original pending receipt for the same member and save token.
const journey={mode:'active',saveToken:'fran-synthetic',items:[{exercise_name:'Thruster',sets:[{reps:21,load_kg:20},{reps:15,load_kg:20},{reps:9,load_kg:20}]},{exercise_name:'Pull-up',sets:[{reps:21},{reps:15},{reps:9}]}],timerSnapshot:{elapsed:420,phase:'FULLFØRT',running:false},scoreTime:'7:00'}
const confirmed=workoutSaveFingerprint(journey)
assert.equal(saveWorkoutDraft('fixture-athlete',journey,storage),true)
assert.equal(rememberWorkoutSubmission('fixture-athlete',journey.saveToken,confirmed,storage),true)
assert.equal(rememberWorkoutSubmission('fixture-athlete',journey.saveToken,confirmed,storage),true)
const edited=workoutSaveFingerprint({...journey,scoreTime:'6:59'})
assert.equal(rememberWorkoutSubmission('fixture-athlete',journey.saveToken,edited,storage),false)
assert.equal(readWorkoutSubmission('fixture-athlete',journey.saveToken,storage).fingerprint,confirmed)
assert.equal(workoutSubmissionConflict(readWorkoutSubmission('fixture-athlete',journey.saveToken,storage),journey.saveToken,edited),true)
assert.equal(readWorkoutSubmission('other-athlete',journey.saveToken,storage),null)
assert.equal(rememberWorkoutSubmission('fixture-athlete',journey.saveToken,confirmed,{getItem:()=>null,setItem:()=>{}}),false)
assert.equal(rememberWorkoutSubmission('fixture-athlete',journey.saveToken,confirmed,{getItem(){throw Error('storage unavailable')},setItem(){}}),false)
clearWorkoutSubmission('fixture-athlete',journey.saveToken,storage)
assert.equal(readWorkoutSubmission('fixture-athlete',journey.saveToken,storage),null)
console.log('synthetic Fran submission receipt checks passed')

// Separate members keep their own receipts even when save tokens coincide.
assert.equal(rememberWorkoutSubmission('fixture-a','shared-token','a-result',storage),true)
assert.equal(rememberWorkoutSubmission('fixture-b','shared-token','b-result',storage),true)
assert.equal(readWorkoutSubmission('fixture-a','shared-token',storage).fingerprint,'a-result')
assert.equal(readWorkoutSubmission('fixture-b','shared-token',storage).fingerprint,'b-result')
assert.equal(rememberWorkoutSubmission('fixture-a','shared-token','edited-a',storage),false)
clearWorkoutSubmission('fixture-a','shared-token',storage)
assert.equal(readWorkoutSubmission('fixture-b','shared-token',storage).fingerprint,'b-result')
import {readFileSync} from 'node:fs'
const trainingSource=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
assert.match(trainingSource,/\[submissionRef.current,readWorkoutSubmission\(memberId,saveToken\)\]\.some/)
assert.match(trainingSource,/if\(conflictingSubmission\(\)\)\{stopConflictingSubmission\(\);return\}\s+const receiptProtected=rememberWorkoutSubmission/)
assert.match(trainingSource,/if\(!receiptProtected\)\{\s+setDraftProtected\(false\)\s+if\(conflictingSubmission\(\)\)\{stopConflictingSubmission\(\);return\}/)
console.log('Separate member receipts and late conflict guards passed')
