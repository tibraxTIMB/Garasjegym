import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {resolveMuskelMappings,prepareMuskelCandidate,auditMuskelReadback} from './muskelwerk.mjs';
const require=createRequire(new URL('../../v2/package.json',import.meta.url));
const sdk=await import(require.resolve('@garmin/fitsdk'));
const bench='f976afd6-921b-4521-99be-2bd78cc40c1a',ring='16f19c08-e90f-44e2-89a6-896d39b1e65e',thruster='74cba308-a17e-4b85-bda1-f88f93fcbcc5';
const row=(id,name,sets=[])=>({exercise_id:id,exercise_name:name,workout_sets:sets});
test('M02 exact bench and ring row; ambiguous thruster never silently substituted',()=>{
 const log={workout_exercises:[row(bench,'Bench press'),row(ring,'Ring row'),row(thruster,'Thruster')]};
 const r=resolveMuskelMappings(log,{sdk});
 assert.deepEqual(r.approvedByExerciseId[bench],{approved:true,categoryCode:0,exerciseCode:1});
 assert.deepEqual(r.approvedByExerciseId[ring],{approved:true,categoryCode:23,exerciseCode:44});
 assert.equal(r.approvedByExerciseId[thruster],undefined);
 const review={approved:true,name:'Thruster',equipment:'Vektstong',reviewedBy:'fixture reviewer',categoryCode:28,subtypeCode:79};
 const reviewed=resolveMuskelMappings(log,{sdk,reviews:{[thruster]:review}});
 assert.equal(reviewed.approvedByExerciseId[thruster]?.exerciseCode,79);
 assert.equal(resolveMuskelMappings(log,{sdk,reviews:{[thruster]:{...review,subtypeCode:999}}}).approvedByExerciseId[thruster],undefined);
 assert.equal(resolveMuskelMappings({workout_exercises:[row(bench,'Bench press'),row(bench,'Different exercise')]},{sdk}).approvedByExerciseId[bench],undefined);
});
const start=1100000000,end=start+60;
function original(){
 const e=new sdk.Encoder(),M=sdk.Profile.MesgNum;
 e.onMesg(M.FILE_ID,{type:'activity',manufacturer:'development',product:1,timeCreated:start});
 e.onMesg(M.EVENT,{timestamp:start,event:'timer',eventType:'start'});
 for(let i=0;i<=60;i+=5)e.onMesg(M.RECORD,{timestamp:start+i,heartRate:120});
 e.onMesg(M.EVENT,{timestamp:end,event:'timer',eventType:'stopAll'});
 e.onMesg(M.LAP,{messageIndex:0,timestamp:end,startTime:start,totalElapsedTime:60,totalTimerTime:60,event:'lap',eventType:'stop',sport:'training',subSport:'strengthTraining'});
 e.onMesg(M.SESSION,{messageIndex:0,timestamp:end,startTime:start,totalElapsedTime:60,totalTimerTime:60,sport:'training',subSport:'strengthTraining',firstLapIndex:0,numLaps:1});
 e.onMesg(M.ACTIVITY,{timestamp:end,totalTimerTime:60,numSessions:1,type:'manual',event:'activity',eventType:'stop'});
 return e.close();
}
const log={id:'synthetic-only',result_data:{participation_verified:'individual'},workout_exercises:[row(bench,'Bench press',[{id:'s1',set_number:1,reps:5,load_kg:22.5}]),row(ring,'Ring row',[{id:'s2',set_number:1,reps:8,load_kg:null}])]};
const options={sdk,originalNotImported:true,activityStartFit:start,activityEndFit:end,observedTiming:{s1:{startTime:start+5,timestamp:start+15,duration:10},s2:{startTime:start+25,timestamp:start+40,duration:15}}};
test('M03 original unchanged; native sets with correct codes, measured reps and unknown load',()=>{
 const src=original(),copy=src.slice(),r=prepareMuskelCandidate(src,log,options);
 assert.deepEqual(src,copy);assert.equal(r.manifest.rows.length,2);assert.equal(r.manifest.rows[0].kg,22.5);
 assert.equal(r.manifest.rows[1].kg,null);assert.equal(r.manifest.rows[1].subtype,44);
 assert.equal(r.manifest.uploadAllowed,false);
 assert.throws(()=>prepareMuskelCandidate(src,log,{...options,originalNotImported:false}),/not already/);
 assert.throws(()=>prepareMuskelCandidate(src,log,{...options,observedTiming:{}}),/No valid/);
});
test('M04 synthetic roundtrip cannot certify actual Connect UI; mismatch rejected',()=>{
 const r=prepareMuskelCandidate(original(),log,options);
 const x={sdk,manifest:r.manifest,exportedFit:r.bytes,activityId:'123'};
 assert.equal(auditMuskelReadback(x).status,'native-readback-matches-ui-unverified');
 assert.equal(auditMuskelReadback({...x,exportedFit:original()}).status,'readback-mismatch');
 assert.equal(auditMuskelReadback({...x,observation:{activityId:'999',exerciseNamesVisible:true,muscleMapVisible:true}}).observedByUser,false);
 assert.equal(auditMuskelReadback({...x,observation:{activityId:'123',exerciseNamesVisible:true,muscleMapVisible:true}}).status,'native-readback-matches-user-reports-muscle-map');
});
