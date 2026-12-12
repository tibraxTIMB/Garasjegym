// Offline verification only. Never imports, uploads, logs into Garmin, or mutates a FIT file.
import {readFileSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {scanOriginalFit} from '../integration/eisenbruecke/b19-fit.mjs'
import {inspectNativeRows} from './native-readback.mjs'
import pilot from './pilot.json' with {type:'json'}

const limit=32*1024*1024
const stop=(reason)=>({status:'review-required',reason,connectMuscleMap:'not-checked'})
const uint=(row,i,n)=>{
 const b=row.fields.get(i)
 return b?.length===n?(row.le?b.readUIntLE(0,n):b.readUIntBE(0,n)):null
}

export function checkStrengthPilot(bytes,secondReps,secondKg){
 if(!Number.isInteger(secondReps)||secondReps<1||secondReps>2000||
  !Number.isFinite(secondKg)||secondKg<0||secondKg>453.5||!Number.isInteger(secondKg*16)||
  secondReps===5&&secondKg===22.5)return stop('record-a-deliberately-edited-second-set')
 let rows
 try{rows=scanOriginalFit(bytes).filter(r=>!r.definition)}catch{return stop('invalid-or-unsupported-original-fit')}
 const ids=rows.filter(r=>r.global===0)
 if(ids.length!==1||uint(ids[0],0,1)!==4)return stop('original-must-be-an-activity-fit-not-the-workout-file')
 const sessions=rows.filter(r=>r.global===18)
 if(sessions.length!==1)return stop('expected-one-activity-session')
 const start=uint(sessions[0],2,4),elapsed=uint(sessions[0],7,4)
 if(!start||start===0xffffffff||!elapsed||elapsed>86400000)return stop('invalid-session-bounds')
 const expected={...pilot,steps:pilot.steps.map((step,i)=>i===2?{...step,reps:secondReps,kg:secondKg}:step)}
 const audit=inspectNativeRows(rows,expected)
 if(audit.status==='not-single-strength-session')return stop('not-a-native-strength-session')
 const active=audit.active??[]
 const within=active.every(s=>Number.isFinite(s.start)&&s.start>=start&&s.durationSeconds>0&&s.start+s.durationSeconds<=start+elapsed/1000+1)
 const differences=[...(audit.differences??[])]
 if(!within)differences.push('set-outside-session')
 return {
  status:active.length===3&&within&&audit.status==='native-sets-match-plan'?'native-sets-verified':'review-required',
  reason:active.length===0?'no-native-active-sets':differences.length?'native-sets-differ':null,
  differences,sets:active.map(({category,subtype,reps,kg,durationSeconds})=>({category,subtype,reps,kg,durationSeconds})),
  heartRateSamples:audit.heartRateRecords,connectMuscleMap:'not-checked',
 }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [input,reps,kg,...extra]=process.argv.slice(2)
 if(!input||!reps||!kg||extra.length){console.error('Usage: node check-strength-pilot.mjs original.fit actualSecondSetReps actualSecondSetKg');process.exitCode=2}
 else{
  let report
  try{
   const stat=statSync(input)
   if(!stat.isFile()||!stat.size||stat.size>limit)throw Error('invalid input')
   report=checkStrengthPilot(readFileSync(input),Number(reps),Number(kg))
  }catch{report=stop('could-not-read-local-fit')}
  console.log(JSON.stringify(report,null,2))
  process.exitCode=report.status==='native-sets-verified'?0:1
 }
}
