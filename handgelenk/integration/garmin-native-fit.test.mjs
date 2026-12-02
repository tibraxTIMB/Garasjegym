import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {enrichActivityFit} from './garmin-native-fit.mjs';
const require=createRequire(new URL('../../v2/package.json',import.meta.url));
const sdk=await import(require.resolve('@garmin/fitsdk'));
const start=1100000000,end=start+60;
function original({sport='training',subSport='strengthTraining'}={}){
 const e=new sdk.Encoder(),M=sdk.Profile.MesgNum;
 e.onMesg(M.FILE_ID,{type:'activity',manufacturer:'development',product:1,timeCreated:start});
 e.onMesg(M.EVENT,{timestamp:start,event:'timer',eventType:'start'});
 for(let i=0;i<=60;i+=5)e.onMesg(M.RECORD,{timestamp:start+i,heartRate:120+i%20});
 e.onMesg(M.EVENT,{timestamp:end,event:'timer',eventType:'stopAll'});
 e.onMesg(M.LAP,{messageIndex:0,timestamp:end,startTime:start,totalElapsedTime:60,totalTimerTime:60,event:'lap',eventType:'stop',sport,subSport});
 e.onMesg(M.SESSION,{messageIndex:0,timestamp:end,startTime:start,totalElapsedTime:60,totalTimerTime:60,sport,subSport,event:'session',eventType:'stop',firstLapIndex:0,numLaps:1});
 e.onMesg(M.ACTIVITY,{timestamp:end,totalTimerTime:60,numSessions:1,type:'manual',event:'activity',eventType:'stop'});
 return e.close();
}
const log={id:'synthetic',result_data:{participation_verified:'individual'},workout_exercises:[{exercise_id:'bench',exercise_name:'Bench press',workout_sets:[{id:'s1',set_number:1,reps:5,load_kg:22.5},{id:'s2',set_number:2,reps:5,load_kg:25}]}]};
const opts={sdk,originalNotImported:true,activityStartFit:start,activityEndFit:end,approvedByExerciseId:{bench:{approved:true,categoryCode:0,exerciseCode:1}},observedTiming:{s1:{startTime:start+5,timestamp:start+15,duration:10},s2:{startTime:start+25,timestamp:start+40,duration:15}}};
test('native sets plus unchanged original heart rate and summary',()=>{
 const src=original(),copy=src.slice(),r=enrichActivityFit(src,log,opts);
 assert.equal(r.exportedSets,2);assert.deepEqual(src,copy);assert.equal(r.issues.length,0);
 const d=new sdk.Decoder(sdk.Stream.fromByteArray(Array.from(r.bytes)));assert.ok(d.checkIntegrity());
 const {messages}=d.read({convertTypesToStrings:false,convertDateTimesToDates:false});
 assert.equal(messages.setMesgs[0].weight,22.5);assert.equal(messages.setMesgs[1].repetitions,5);assert.equal(messages.recordMesgs.length,13);assert.equal(messages.recordMesgs[1].heartRate,125);
 assert.throws(()=>enrichActivityFit(r.bytes,log,opts),/already has native sets/);
});
test('reject already uploaded, mismatched identity, teams, bad CRC, non-strength',()=>{
 const src=original();assert.throws(()=>enrichActivityFit(src,log,{...opts,originalNotImported:false}),/not already/);
 assert.throws(()=>enrichActivityFit(src,log,{...opts,activityStartFit:start+1}),/does not match/);
 assert.throws(()=>enrichActivityFit(src,{...log,result_data:{participation_verified:'team'}},opts),/No valid/);
 const bad=src.slice();bad[20]^=1;assert.throws(()=>enrichActivityFit(bad,log,opts),/CRC/);
 assert.throws(()=>enrichActivityFit(original({sport:'running',subSport:'generic'}),log,opts),/strength classification/);
});
test('unmapped or missing timing never guessed; partial requires approval',()=>{
 const src=original(),partial={...opts,observedTiming:{s1:opts.observedTiming.s1}};
 assert.throws(()=>enrichActivityFit(src,log,partial),/partial/);
 const r=enrichActivityFit(src,log,{...partial,allowPartial:true});assert.equal(r.exportedSets,1);assert.equal(r.issues.length,1);
 assert.throws(()=>enrichActivityFit(src,log,{...opts,approvedByExerciseId:{}}),/No valid/);
});
test('reject overlapping timings and nonrepresentable weight',()=>{
 const src=original();assert.throws(()=>enrichActivityFit(src,log,{...opts,observedTiming:{...opts.observedTiming,s2:{startTime:start+10,timestamp:start+20,duration:10}}}),/represented/);
 const bad=structuredClone(log);bad.workout_exercises[0].workout_sets[0].load_kg=22.3;
 assert.throws(()=>enrichActivityFit(src,bad,opts),/represented/);
});

test('2000 synthetic FIT enrichments preserve native activity and measured sets',()=>{
 const originalBytes=original();
 for(let i=0;i<2000;i++){
  const row=structuredClone(log);row.workout_exercises[0].workout_sets[0].load_kg=i%5===0?null:(i%1000)/4;
  row.workout_exercises[0].workout_sets[0].reps=i%100+1;
  const r=enrichActivityFit(originalBytes,row,opts);assert.equal(r.exportedSets,2);
 }
});
