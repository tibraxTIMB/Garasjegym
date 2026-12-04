// N10B: prepare GG's existing atomic workout payload from verified FIT evidence.
// Server-side only. Never accept an import preview or owner from a browser.
import {createHash} from 'node:crypto'
import {makeWatchPayload} from '../integration/minimalwerk.mjs'
const sha=x=>createHash('sha256').update(x).digest('hex')
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x)
const token=(owner,activity)=>{const h=sha('gg-native-v1:'+owner+':'+activity).slice(0,32).split('');h[12]='5';h[16]=((parseInt(h[16],16)&3)|8).toString(16);const s=h.join('');return s.slice(0,8)+'-'+s.slice(8,12)+'-'+s.slice(12,16)+'-'+s.slice(16,20)+'-'+s.slice(20)}
export function buildNativeSave(preview,plan,{verifiedOwnerId}={}){
 if(preview?.status!=='native-import-preview'||preview.writes!==0||!uuid(verifiedOwnerId)||preview.ownerId!==verifiedOwnerId||!/^[1-9][0-9]{0,19}$/.test(preview.activityId??'')||typeof preview.attemptId!=='string'||!preview.attemptId||preview.attemptId.length>120||!/^[a-f0-9]{64}$/.test(preview.originalSHA256??'')||!/^[a-f0-9]{32}$/.test(preview.planId??'')||preview.planId!==plan?.planId||preview.wodId!==plan.wodId||preview.level!==plan.level||!uuid(plan.wodId))throw Error('Unverified native evidence')
 if(plan.format!=='Strength'||plan.parts?.length!==1||plan.parts[0].format!=='Strength'||plan.parts[0].mode!==6||plan.parts[0].warm!==false||plan.engine?.participation&&plan.engine.participation!=='individual')throw Error('Unsupported native plan')
 const date=Date.parse(preview.workoutDate+'T00:00:00Z')
 if(!/^\d{4}-\d{2}-\d{2}$/.test(preview.workoutDate??'')||!Number.isFinite(date)||new Date(date).toISOString().slice(0,10)!==preview.workoutDate||!Number.isInteger(preview.startedAtEpoch)||Math.abs(preview.startedAtEpoch*1000-date)>2*86400000||!Number.isFinite(preview.elapsedSeconds)||preview.elapsedSeconds<=0||preview.elapsedSeconds>86400||!Number.isFinite(preview.timerSeconds)||preview.timerSeconds<=0||preview.timerSeconds>preview.elapsedSeconds)throw Error('Invalid native session')
 const part=plan.parts[0],performed=preview.performed,sets=[],timings=[];let pos=0,lastEnd=0
 if(!Array.isArray(performed)||performed.length<1||performed.length>40||!Array.isArray(part.items)||!part.items.length)throw Error('Missing native sets')
 for(const item of part.items){
  if(!uuid(item.id)||!Number.isInteger(item.sets)||item.sets<1||item.sets>40||typeof item.key!=='string'||!item.key)throw Error('Invalid issued exercise')
  const itemTimings=[]
  for(let i=0;i<item.sets;i++){
   const a=performed[pos++]
   if(!a||a.exerciseId!==item.id||!Number.isInteger(a.reps)||a.reps<1||a.reps>2000||!Number.isFinite(a.loadKg)||a.loadKg<0||a.loadKg>1000||!Number.isInteger(a.offsetSeconds)||a.offsetSeconds<lastEnd||!Number.isFinite(a.durationSeconds)||a.durationSeconds<=0||a.offsetSeconds+a.durationSeconds>preview.elapsedSeconds+1)throw Error('Invalid actual set')
   lastEnd=a.offsetSeconds+a.durationSeconds
   sets.push({key:item.key,reps:a.reps,kg:a.loadKg,confirmed:true})
   itemTimings.push({offset_seconds:a.offsetSeconds,duration_seconds:a.durationSeconds})
  }
  timings.push(itemTimings)
 }
 if(pos!==performed.length)throw Error('Unexpected actual sets')
 const saveToken=token(verifiedOwnerId,preview.activityId)
 const result={planId:plan.planId,parts:[{id:part.id,elapsed:Math.ceil(preview.elapsedSeconds),status:'completed',sets,splits:[]}]}
 const payload=makeWatchPayload(plan,result,{saveToken,workoutDate:preview.workoutDate})
 // Keep recorded native identity separate from HANDGELENK's own recording identity.
 payload.result_data.source='garmin_native'
 payload.result_data.garmin_native={activity_id:preview.activityId,plan_id:preview.planId,attempt_id:preview.attemptId,original_sha256:preview.originalSHA256,start_epoch:preview.startedAtEpoch,elapsed_seconds:preview.elapsedSeconds,timer_seconds:preview.timerSeconds}
 payload.result_data.exercise_results.forEach((r,i)=>r.sets.forEach((s,j)=>{s.garmin_timing=timings[i][j]}))
 const digest=sha(JSON.stringify(payload))
 return {ownerId:verifiedOwnerId,activityId:preview.activityId,attemptId:preview.attemptId,saveToken,digest,payload}
}
// Adapter must atomically claim both identities, detect legacy links, and save
// the workout in the same transaction. Never split reservation and GG save.
export async function saveNativeImport({preview,plan,verifiedOwnerId,repository,enabled=false}){
 if(enabled!==true)return {status:'disabled'}
 const request=buildNativeSave(preview,plan,{verifiedOwnerId})
 if(typeof repository?.saveNativeWorkoutAtomic!=='function')throw Error('Atomic native repository required')
 const result=await repository.saveNativeWorkoutAtomic(request)
 if(!['saved','already-saved','conflict','review-required'].includes(result?.status))throw Error('Unknown transaction outcome; reconcile before retry')
 if(['saved','already-saved'].includes(result.status)&&!uuid(result.logId))throw Error('Missing GG log acknowledgement')
 return result
}
