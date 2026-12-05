// Offline physical acceptance aid: no network, no account token, no upload.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {encodeWorkout} from './workout-fit.mjs'
import {inspectNativeRows} from './native-readback.mjs'
import {scanFit} from '../integration/eisenbruecke/b19-fit.mjs'
import pilot from './pilot.json' with {type:'json'}
const sha=b=>createHash('sha256').update(b).digest('hex')
export function makePhysicalPilot(epochSeconds){
 if(!Number.isSafeInteger(epochSeconds)||epochSeconds<946684800||epochSeconds>4102444800)throw Error('Invalid creation time')
 const plan={...pilot,createdFit:epochSeconds-631065600}
 return {plan,fit:Buffer.from(encodeWorkout(plan))}
}
export function auditPhysicalPilot(original){
 const rows=scanFit(original,{readOnly:true})
 const report=inspectNativeRows(rows,pilot)
 const expected=[{reps:5,kg:20},{reps:4,kg:22.5},{reps:3,kg:25}]
 const sets=report.active??[]
 const match=sets.length===3&&sets.every((s,i)=>s.reps===expected[i].reps&&s.kg===expected[i].kg)
 const mappingAndTiming=Array.isArray(report.differences)&&report.differences.every(d=>/^set-\d+-(reps|kg)$/.test(d))
 return {kind:'offline-original-fit-audit',originalSHA256:sha(original),status:match&&mappingAndTiming?'expected-test-values-present':'review-required',nativeAudit:report,garminConnectMuscleMap:'requires-visible-confirmation',productionApproved:false}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const [action,file]=process.argv.slice(2)
 if(!file||!['workout','audit'].includes(action))throw Error('Usage: node physical-pilot.mjs workout NEW.fit | audit ORIGINAL.fit')
 if(action==='workout'){
  const {fit}=makePhysicalPilot(Math.floor(Date.now()/1000))
  writeFileSync(file,fit,{flag:'wx',mode:0o600})
  console.log('Native workout instructions only; not a recorded activity: '+sha(fit))
 }else{
  const report=auditPhysicalPilot(readFileSync(file))
  console.log(JSON.stringify(report,null,2))
  if(report.status!=='expected-test-values-present')process.exitCode=2
 }
}
