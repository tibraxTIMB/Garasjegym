import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {matchActivity,measuredAssignments,buildEnrichment,protectedEvidence,runEnrichment,verifyEnrichment,fingerprint} from './eisenbruecke/e03-e06-sync.mjs'
import {openJournal} from './eisenbruecke/local-journal.mjs'
import {createLocalBridge,createGarminTransport} from './eisenbruecke/local-bridge.mjs'
import {makeGarminEnrichmentJob} from '../../v2/src/lib/eisenbrueckeJob.js'
const t=1796370000,owner='10000000-0000-4000-8000-000000000001'
const job={schemaVersion:1,owner,logId:'log-a',title:'Rosenrot',source:'handgelenk',individual:true,startedAtEpoch:t,timerSeconds:540,sets:[
 {setId:'sq',exerciseId:'squat',exercise:'Back squat',reps:6,kg:60,fitCategory:'squat',fitSubtype:'barbellBackSquat'},
 {setId:'row',exerciseId:'ring',exercise:'Ring row',reps:9,kg:null,fitCategory:'row',fitSubtype:'ringRow'}]}
const iso=n=>new Date((t+n)*1000).toISOString()
const activity={activityId:1234,activityName:'GG Rosenrot',startTimeGMT:iso(0),duration:540,elapsedDuration:560,activityType:{typeKey:'strength_training'},averageHR:145,maxHR:178,calories:140}
const details={metricDescriptors:[{key:'directHeartRate',metricsIndex:0}],activityDetailMetrics:[{metrics:[145]},{metrics:[178]}]}
const catalogue={SQUAT:['BARBELL_BACK_SQUAT'],ROW:['RING_ROW']}
const original={activityId:1234,exerciseSets:[
 {setType:'ACTIVE',startTime:iso(10),duration:25,messageIndex:0,exercises:[]},
 {setType:'REST',startTime:iso(35),duration:20,messageIndex:1,exercises:[]},
 {setType:'ACTIVE',startTime:iso(55),duration:30,messageIndex:2,exercises:[]}]}
const assignments=[{slot:0,setId:'sq'},{slot:2,setId:'row'}]
const deep=x=>JSON.parse(JSON.stringify(x))
test('E03 only one exact existing GG activity; missing, ambiguous, non-strength and changed names stop',()=>{
 assert.equal(matchActivity(job,[activity]).activityId,'1234')
 assert.equal(matchActivity(job,[{...activity,activityName:'Other'}]).status,'not-found')
 assert.equal(matchActivity(job,[activity,{...activity,activityId:2}]).status,'ambiguous')
 assert.equal(matchActivity(job,[{...activity,activityType:{typeKey:'training'}}]).status,'needs-strength-type')
 assert.equal(matchActivity(job,[{...activity,startTimeGMT:iso(60)}]).status,'not-found')
 assert.equal(matchActivity(job,[{...activity,duration:700}]).status,'not-found')
})
test('E04 preserves rests and original timing, exact kg to grams, explicit slot correspondence and wire catalogue',()=>{
 const next=buildEnrichment(job,'1234',original,catalogue,assignments)
 assert.deepEqual(next.exerciseSets[1],original.exerciseSets[1])
 assert.equal(next.exerciseSets[0].weight,60000)
 assert.equal(next.exerciseSets[2].weight,null)
 assert.equal(next.exerciseSets[0].exercises[0].name,'BARBELL_BACK_SQUAT')
 assert.equal(next.exerciseSets[2].startTime,original.exerciseSets[2].startTime)
 assert.equal(original.exerciseSets[0].repetitionCount,undefined)
 assert.throws(()=>buildEnrichment(job,'1234',original,catalogue,[assignments[0],assignments[0]]),/duplicate/)
 assert.throws(()=>buildEnrichment(job,'1234',original,{},assignments),/catalogue/)
 assert.throws(()=>buildEnrichment(job,'1234',{exerciseSets:[]},catalogue,assignments),/timing|measured set times/)
 const times=[{setId:'sq',offsetSeconds:10,durationSeconds:25,timingConfirmed:true},{setId:'row',offsetSeconds:55,durationSeconds:30,timingConfirmed:true}]
 assert.equal(buildEnrichment(job,'1234',{exerciseSets:[]},catalogue,times).exerciseSets.length,2)
 assert.throws(()=>buildEnrichment(job,'1234',{exerciseSets:[]},catalogue,[times[0],{...times[1],offsetSeconds:20}]),/overlapping/)
 assert.throws(()=>buildEnrichment(job,'1234',{exerciseSets:[]},catalogue,[times[0],{...times[1],timingConfirmed:false}]),/Missing/)
})
test('E05 no green check from HTTP alone; compare native exercises, weight, rests, time and HR series',()=>{
 const e=protectedEvidence(activity,details),expected=buildEnrichment(job,'1234',original,catalogue,assignments)
 assert.equal(verifyEnrichment(expected,deep(expected),e,e),true)
 const changed=deep(expected);changed.exerciseSets[0].exercises[0].name=''
 assert.equal(verifyEnrichment(expected,changed,e,e),false)
 assert.equal(verifyEnrichment(expected,expected,e,protectedEvidence({...activity,calories:139},details)),false)
 assert.equal(verifyEnrichment(expected,expected,e,protectedEvidence(activity,{...details,activityDetailMetrics:[{metrics:[140]}]})),false)
 assert.throws(()=>protectedEvidence(activity,{metricDescriptors:[{key:'speed'}],activityDetailMetrics:[{}]}),/heart-rate/)
})
function fixture(root){
 let sets=deep(original),writes=0,failAfterWrite=false
 const transport={catalogue,list:async()=>[activity],get:async()=>activity,details:async()=>details,sets:async()=>deep(sets),write:async(id,value)=>{writes++;assert.equal(id,'1234');sets=deep(value);if(failAfterWrite)throw Error('lost acknowledgement')}}
 return {transport,journal:openJournal(root,100),writes:()=>writes,loseAck:()=>{failAfterWrite=true},edit:()=>{sets.exerciseSets[0].weight=1}}
}
test('E06 explicit review, durable no-duplicate reservation, restart reconciliation, conflicting job and uncertain outcome',async()=>{
 const root=mkdtempSync(join(tmpdir(),'gg-eisen-'));let f
 try{
  f=fixture(root);const run=(extra={})=>runEnrichment({job,transport:f.transport,journal:f.journal,assignments,...extra})
  assert.throws(()=>openJournal(root,100),/EEXIST/)
  const preview=await run();assert.equal(preview.status,'preview');assert.equal(f.writes(),0)
  const wrong=await run({approvedFingerprint:'0'.repeat(64)});assert.equal(wrong.status,'preview');assert.equal(f.writes(),0)
  f.loseAck();assert.equal((await run({approvedFingerprint:preview.approval})).status,'write-uncertain');assert.equal(f.writes(),1)
  f.journal.close();f.journal=openJournal(root,100)
  assert.equal((await run()).status,'verified-existing');assert.equal(f.writes(),1)
  assert.equal((await run({job:{...job,logId:'other'}})).status,'conflict')
  f.edit();assert.equal((await run({approvedFingerprint:preview.approval})).status,'uncertain-or-edited');assert.equal(f.writes(),1)
 }finally{f?.journal.close();rmSync(root,{recursive:true,force:true})}
})
test('E06 normal write and readback succeeds exactly once, and changed source does not rewrite',async()=>{
 const root=mkdtempSync(join(tmpdir(),'gg-eisen-'));const f=fixture(root)
 try{
  const run=extra=>runEnrichment({job,transport:f.transport,journal:f.journal,assignments,...extra})
  const p=await run({});assert.equal((await run({approvedFingerprint:p.approval})).status,'verified')
  assert.equal((await run({})).status,'verified-existing')
  assert.equal((await run({job:{...job,sets:job.sets.map((s,i)=>i?{...s,reps:10}:s)}})).status,'changed-result-review')
  assert.equal(f.writes(),1)
 }finally{f.journal.close();rmSync(root,{recursive:true,force:true})}
})
test('E03 compile job from actual watch log and reject nonindividual/unmapped results',()=>{
 const preview={log:{id:'log-a',title:'Rosenrot',fit_evidence:{source:'handgelenk',watchIndividual:true,nativeRecording:{saved:true,start_epoch:t},activityMetrics:{timer_milliseconds:540000}}},rows:[{id:'sq',exerciseId:'squat',exercise:'Back squat',number:1,reps:6,kg:60,mapping:{category:'squat',subtype:'barbellBackSquat'}}]}
 assert.equal(makeGarminEnrichmentJob(preview,{owner,confirmed:true}).startedAtEpoch,t)
 assert.throws(()=>makeGarminEnrichmentJob(preview,{owner,confirmed:false}),/Stadfest/)
 assert.throws(()=>makeGarminEnrichmentJob({...preview,rows:[{...preview.rows[0],problem:'unknown'}]},{owner,confirmed:true}),/Kontroller/)
 assert.throws(()=>makeGarminEnrichmentJob({...preview,log:{...preview.log,fit_evidence:{...preview.log.fit_evidence,team:true}}},{owner,confirmed:true}),/Stadfest/)
})
test('E06 adapter paginates bounded date search and only exposes in-place write methods',async()=>{
 const calls=[]
 const fake={searchActivities:async q=>{calls.push(q);return q.start===0?Array.from({length:50},(_,i)=>({activityId:i+1})):[]}}
 const tr=createGarminTransport(fake,catalogue)
 assert.equal((await tr.list(job)).length,50);assert.equal(calls.length,2);assert.equal(calls[1].start,50);assert.equal(tr.upload,undefined);assert.equal(tr.delete,undefined)
})
test('E06 loopback refuses wrong origin, wrong secret, wrong owner and unapproved writes',async()=>{
 const root=mkdtempSync(join(tmpdir(),'gg-eisen-'));const f=fixture(root),code='a'.repeat(64),b=createLocalBridge({transport:f.transport,journal:f.journal,owner,code})
 try{
  await new Promise((resolve,reject)=>{b.server.once('error',reject);b.server.once('listening',resolve);b.listen()})
  const request=(headers,body)=>fetch('http://127.0.0.1:47839/v1/enrich',{method:'POST',headers:{Origin:'https://tibraxtimb.github.io','Content-Type':'application/json','X-GG-Bridge':code,...headers},body:JSON.stringify(body)})
  assert.equal((await request({Origin:'https://other.invalid'},{job})).status,403)
  assert.equal((await request({'X-GG-Bridge':'b'.repeat(64)},{job})).status,403)
  assert.equal((await request({},{job:{...job,owner:'other'}})).status,403)
  assert.equal((await request({},{job,assignments,approvedFingerprint:'a'.repeat(64)})).status,403)
  assert.equal((await request({},{job,assignments})).status,200)
  assert.equal(f.writes(),0)
 }finally{await new Promise(r=>b.server.close(r));f.journal.close();rmSync(root,{recursive:true,force:true})}
})

test('E07 three bench sets use watch-measured time automatically, preserve rest and block ambiguity',async()=>{
 const timed={...job,identitySource:'watch',sets:[0,1,2].map(i=>({setId:'bench-'+i,exerciseId:'bench',exercise:'Bench press',reps:6,kg:50,fitCategory:'benchPress',fitSubtype:'barbellBenchPress',timing:{offset_seconds:10+i*90,duration_seconds:20}}))};
 const original={activityId:1234,exerciseSets:[]};
 const pairs={BENCH_PRESS:['BARBELL_BENCH_PRESS']};
 const auto=measuredAssignments(timed,original);assert.equal(auto.length,3);
 const expected=buildEnrichment(timed,'1234',original,pairs,auto);
 assert.deepEqual(expected.exerciseSets.map(s=>[s.repetitionCount,s.weight,s.duration]),[[6,50000,20],[6,50000,20],[6,50000,20]]);
 assert.equal(measuredAssignments({...timed,identitySource:'athlete-confirmed'},original),null);
 assert.equal(measuredAssignments({...timed,sets:timed.sets.map((s,i)=>i===1?{...s,timing:null}:s)},original),null);
 assert.equal(measuredAssignments({...timed,sets:timed.sets.map((s,i)=>i===1?{...s,timing:{offset_seconds:15,duration_seconds:20}}:s)},original),null);
 let written=0,current=original;
 const transport={catalogue:pairs,list:async()=>[activity],get:async()=>activity,details:async()=>details,sets:async()=>deep(current),write:async(id,p)=>{written++;current=p}};
 const root=mkdtempSync(join(tmpdir(),'gg-bench-')),journal=openJournal(root,100);
 try{const preview=await runEnrichment({job:timed,transport,journal});assert.equal(preview.status,'preview');assert.equal(preview.automatic,true);assert.equal(written,0);
 assert.equal((await runEnrichment({job:timed,transport,journal,approvedFingerprint:preview.approval})).status,'verified');assert.equal(written,1);
 assert.equal((await runEnrichment({job:timed,transport,journal})).status,'verified-existing');assert.equal(written,1);
 }finally{journal.close();rmSync(root,{recursive:true,force:true})}
});

test('B07 preflight endpoint uses same origin, code, owner and never writes even in pilot mode',async()=>{
 const root=mkdtempSync(join(tmpdir(),'gg-preflight-'));const f=fixture(root),code='a'.repeat(64),b=createLocalBridge({transport:f.transport,journal:f.journal,owner,code,allowWrites:true,authorizeWrite:async()=>true})
 try{
  await new Promise((resolve,reject)=>{b.server.once('error',reject);b.server.once('listening',resolve);b.listen()})
  const request=(body,headers={})=>fetch('http://127.0.0.1:47839/v1/preflight',{method:'POST',headers:{Origin:'https://tibraxtimb.github.io','Content-Type':'application/json','X-GG-Bridge':code,...headers},body:JSON.stringify(body)})
  assert.equal((await request({jobs:[job]},{Origin:'https://other.invalid'})).status,403)
  assert.equal((await request({jobs:[job],approvedFingerprint:code})).status,403)
  const response=await request({jobs:[job,{...job,owner:'other',logId:'b'}]})
  assert.equal(response.status,200)
  const result=await response.json()
  assert.equal(result.mode,'read-only')
  assert.deepEqual(result.results.map(x=>x.status),['review-slots','invalid-job'])
  assert.equal(f.writes(),0)
 }finally{await new Promise(r=>b.server.close(r));f.journal.close();rmSync(root,{recursive:true,force:true})}
})

test('BRUECKE preserves training effect, load and all observed baseline summary metrics',()=>{
 const summaryDTO={startTimeGMT:activity.startTimeGMT,duration:activity.duration,elapsedDuration:560,averageHR:124,maxHR:169,minHR:58,calories:172,bmrCalories:28,trainingEffect:2,anaerobicTrainingEffect:2.1,activityTrainingLoad:40.6,moderateIntensityMinutes:11,vigorousIntensityMinutes:6,steps:218,differenceBodyBattery:-4}
 const full={...activity,summaryDTO},before=protectedEvidence(full,details)
 for(const k of ['minHR','trainingEffect','anaerobicTrainingEffect','activityTrainingLoad','bmrCalories','moderateIntensityMinutes','vigorousIntensityMinutes','steps','differenceBodyBattery']){
  const after=protectedEvidence({...full,summaryDTO:{...summaryDTO,[k]:summaryDTO[k]+1}},details)
  assert.equal(verifyEnrichment(original,original,before,after),false,k)
 }
});
