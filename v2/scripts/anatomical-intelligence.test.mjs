import assert from 'node:assert/strict'
import {anatomyForExercise,summarizeMuscleExposure,MUSCLES,documentedExerciseRows,muscleExerciseEvidence,historyAnatomyExercises,plannedAnatomyRows,workoutAnatomyExercises} from '../src/lib/anatomicalIntelligence.js'
assert.equal(MUSCLES.length,20)
assert.equal(anatomyForExercise(' BENKPRESS '),anatomyForExercise('bench press'))
assert.equal(anatomyForExercise('unknown'),null)
assert.notEqual(anatomyForExercise('deadlift'),anatomyForExercise('rdl'))
const result=summarizeMuscleExposure([{exerciseName:'bench press',completed:true},{exerciseName:'bench press',completed:false},{exerciseName:'unknown',completed:true}])
assert.equal(result.classifiedSets,1)
assert.equal(result.unclassifiedSets,1)
assert.equal(result.roles.chest.primary,1)
assert.equal(result.roles.front_deltoids.secondary,1)
assert.equal(result.roles.rotator_cuff.stabilizing,1)
assert.equal(result.roles.calves.primary,0)
assert.deepEqual(result.unclassified,['unknown'])
assert.equal(summarizeMuscleExposure([]).classifiedSets,0)
console.log('Anatomical intelligence assertions passed')

const rows=documentedExerciseRows([
 {exercise_name:'bench press',workout_sets:[{reps:8,load_kg:50},{load_kg:50},{reps:0},{time_seconds:30}]},
 {exercise_name:'deadlift',sets:[{reps:5}]},
 {exercise_name:'plank',sets:[{time_seconds:20}]}
])
assert.equal(rows.length,4)
assert.equal(summarizeMuscleExposure(rows).classifiedSets,4)
assert.deepEqual([...muscleExerciseEvidence(rows).get('chest').primary],['bench press'])
assert.deepEqual([...muscleExerciseEvidence(rows).get('spinal_erectors').stabilizing],['deadlift'])
assert.deepEqual(documentedExerciseRows([{exercise_name:'bench press',sets:[{load_kg:50},{time_seconds:0},{reps:null}]}]),[])
console.log('Documented exercise evidence assertions passed')

assert.ok(anatomyForExercise('Row').primary.includes('quadriceps'))
assert.ok(anatomyForExercise('Barbell Row').primary.includes('lats'))
assert.ok(!anatomyForExercise('Barbell Row').primary.includes('quadriceps'))
assert.ok(anatomyForExercise('Wall Sit').primary.includes('quadriceps'))
assert.ok(anatomyForExercise('Plank').primary.includes('abdominals'))
assert.equal(anatomyForExercise('Ankle rocks').mode,'mobility')
assert.ok(anatomyForExercise('Band external rotation').primary.includes('rotator_cuff'))
console.log('Catalogue variant and isometric role assertions passed')

import {BODY_REGIONS,muscleMapRole} from '../src/lib/anatomyMap.js'
const mapKeys=Object.values(BODY_REGIONS).flat().map(([muscle])=>muscle)
assert.deepEqual([...new Set(mapKeys)].sort(),MUSCLES.filter(k=>!['abductors','hip_flexors','rotator_cuff'].includes(k)).sort())
for(const side of Object.values(BODY_REGIONS)){
 assert.equal(new Set(side.map(([muscle])=>muscle)).size,side.length)
 assert.ok(side.every(([,d])=>d.startsWith('M')))
}
assert.equal(muscleMapRole({primary:1,secondary:2,stabilizing:3}),'primary')
assert.equal(muscleMapRole({primary:0,secondary:2,stabilizing:3}),'secondary')
assert.equal(muscleMapRole({stabilizing:3}),'stabilizing')
assert.equal(muscleMapRole(undefined),'none')
console.log('Muscle map coverage and role assertions passed')

const today=new Date(2026,10,26,12)
const ex={exercise_name:'Bench Press',workout_sets:[{reps:5}]}
const recent={id:'a',workout_date:'2026-11-20',workout_exercises:[ex]}
const older={id:'b',workout_date:'2026-11-13',workout_exercises:[ex]}
const old={id:'c',workout_date:'2026-10-28',workout_exercises:[ex]}
const teamLog={...recent,id:'d',result_data:{samspel:{team_score:true}}}
const future={...recent,id:'e',workout_date:'2026-11-27'}
const input=[recent,recent,older,old,teamLog,future]
assert.equal(historyAnatomyExercises(input,7,today).length,1)
assert.equal(historyAnatomyExercises(input,14,today).length,2)
assert.equal(historyAnatomyExercises(input,30,today).length,3)
assert.deepEqual(historyAnatomyExercises(input,3,today),[])
assert.deepEqual(historyAnatomyExercises([{...recent,result_data:{wod_engine:{participation:'partner'}}}],7,today),[])
assert.deepEqual(historyAnatomyExercises([{...recent,result_data:{flow_completion_only:true}}],7,today),[])
assert.deepEqual(documentedExerciseRows([{exercise_name:'Bench Press',sets:[{reps:2,complex_status:'partial'},{reps:1,complex_status:'failed'},{reps:Infinity}]}]),[])
console.log('Personal anatomy window and completed evidence checks passed')

import {EXERCISE_MUSCLE_PROFILES} from '../src/lib/exerciseMuscleProfiles.js'
for(const name of Object.keys(EXERCISE_MUSCLE_PROFILES)){
 const profile=anatomyForExercise(name)
 assert.ok(profile)
 const groups=[...profile.primary,...profile.secondary,...profile.stabilizing]
 assert.equal(new Set(groups).size,groups.length)
 assert.ok(groups.every(k=>MUSCLES.includes(k)))
}
console.log('Canonical catalogue coverage checks passed')

const planned=plannedAnatomyRows([{name:'Bench Press'},{is_rest:true,name:'Pause'},{name:'Complex',complex_steps:[{name:'Power Clean',reps:2},{name:'Push Jerk',reps:1}]},'Unknown'])
assert.deepEqual(planned.map(x=>x.exerciseName),['Bench Press','Power Clean','Push Jerk','Unknown'])
assert.equal(summarizeMuscleExposure(planned).classifiedSets,3)
assert.equal(summarizeMuscleExposure(planned).unclassifiedSets,1)
const onlySnapshot={id:'snap',workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Bench Press',sets:[{reps:5},{reps:0}]}]}}
assert.equal(documentedExerciseRows(historyAnatomyExercises([onlySnapshot],7,today)).length,1)
assert.deepEqual(historyAnatomyExercises([{...onlySnapshot,result_data:{...onlySnapshot.result_data,samspel:{team_score:true}}}],7,today),[])
assert.deepEqual(plannedAnatomyRows([{name:'Rest'},null,{is_rest:true,name:'Push Jerk'}]),[])
console.log('Shared planned and historical role checks passed')

const loggedErg={exercise_name:'Row',meters:1200,sets:[{reps:null,time_seconds:null}]}
assert.equal(documentedExerciseRows([loggedErg]).length,1)
assert.equal(documentedExerciseRows([{...loggedErg,sets:[{time_seconds:60}]}]).length,1)
assert.deepEqual(documentedExerciseRows([{exercise_name:'Row',meters:0,sets:[]}]),[])
assert.deepEqual(documentedExerciseRows([{exercise_name:'Back Squat',sets:[{reps:4,flow_status:'skipped'}]}]),[])
assert.equal(documentedExerciseRows(workoutAnatomyExercises({exercises:[ex]})).length,1)
const ergLog={workout_exercises:[{exercise_name:'Row',workout_sets:[]}],result_data:{exercise_results:[loggedErg]}}
assert.equal(documentedExerciseRows(workoutAnatomyExercises(ergLog)).length,1)
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises({...ergLog,result_data:{exercise_results:[{...loggedErg,exercise_name:'Bike'}]}})),[])
assert.deepEqual(workoutAnatomyExercises({...ergLog,result_data:{...ergLog.result_data,samspel:{team_score:true}}}),[])
assert.equal(anatomyForExercise('constructor'),null)
console.log('Nine performed-report and measured erg evidence checks passed')

const custom={exercise_name:'Mitt kompleks',is_complex:true,complex_family:'custom',complex_steps:[{name:'Power Clean'},{name:'Push Jerk'}],sets:[{reps:2,complex_status:'complete'},{reps:1,complex_status:'partial'}]}
assert.deepEqual(documentedExerciseRows([custom]).map(r=>r.exerciseName),['Power Clean','Push Jerk'])
assert.equal(documentedExerciseRows([{exercise_name:'Plank',sets:[{flow_status:'done'}]}])[0].evidenceKind,'confirmed')
const complexLog={workout_exercises:[{exercise_name:'Mitt kompleks',sort_order:1,workout_sets:[{set_number:1,reps:2},{set_number:2,reps:1}]}],result_data:{exercise_results:[custom]}}
assert.equal(documentedExerciseRows(workoutAnatomyExercises(complexLog)).length,2)
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises({...complexLog,workout_exercises:[{exercise_name:'Mitt kompleks',sort_order:1,workout_sets:[{set_number:1,reps:0}]}]})),[])
assert.equal(documentedExerciseRows(workoutAnatomyExercises({workout_exercises:[{exercise_name:'Bench Press',sort_order:2,workout_sets:[{reps:5}]}],result_data:{exercise_results:[custom,{exercise_name:'Bench Press',sets:[{reps:5}]}]}})).length,1)
console.log('Completed complex and corrected evidence assertions passed')

assert.deepEqual(workoutAnatomyExercises({...recent,result_data:{participation_verified:'unknown'}}),[])
const correctedSkipped={workout_exercises:[{exercise_name:'Bench Press',workout_sets:[{reps:8}]}],result_data:{exercise_results:[{exercise_name:'Bench Press',sets:[{reps:5,flow_status:'skipped'}]}]}}
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises(correctedSkipped)),[])

assert.deepEqual(workoutAnatomyExercises({...ergLog,result_data:{...ergLog.result_data,samspel:{main_track:'quality',participant_results:[{slot:1,quality_status:'done',erg_value:500}]}}}),[])

import {trainingDistribution,movementPatterns,distributionRange} from '../src/lib/trainingDistribution.js'
const distributionNow=new Date(2026,11,8,12)
const distributionLog=(id,date,exercises,extra={})=>({id,workout_date:date,workout_exercises:exercises,result_data:{participation_verified:'individual',...extra}})
const actual=name=>({exercise_name:name,workout_sets:[{reps:5},{reps:5}]})
const pressDays=['2026-11-16','2026-11-20','2026-11-24','2026-11-28','2026-12-02','2026-12-08']
const pressLogs=pressDays.map((date,i)=>distributionLog('press-'+i,date,[actual('Bench Press'),actual('Push Up')]))
const report=trainingDistribution([...pressLogs,pressLogs[0]],{now:distributionNow})
assert.equal(report.sessions.length,6)
assert.equal(report.muscles.chest.sessions.length,6)
assert.equal(report.patterns.horizontalPush.sessions.length,6)
assert.equal(report.tip.press,6)
assert.equal(report.tip.pull,0)
assert.equal(trainingDistribution(pressLogs,{now:distributionNow,partial:true}).tip,null)
assert.equal(trainingDistribution(pressLogs.slice(0,3),{now:distributionNow}).tip,null)
assert.equal(trainingDistribution(pressLogs,{now:distributionNow,days:7}).tip,null)
assert.deepEqual(movementPatterns('Row'),['erg'])
assert.deepEqual(movementPatterns('Pendlay row'),['horizontalPull'])
assert.deepEqual(movementPatterns('Thruster'),['squat','verticalPush'])
assert.deepEqual(movementPatterns('Unknown row variant'),[])
assert.deepEqual(distributionRange(7,distributionNow),{from:'2026-12-02',to:'2026-12-08'})
const unverified=distributionLog('team','2026-12-08',[actual('Bench Press')],{participation_verified:'team'})
const skipped=distributionLog('skip','2026-12-08',[{exercise_name:'Bench Press',workout_sets:[{reps:5,flow_status:'skipped'}]}])
const empty=distributionLog('empty','2026-12-08',[{exercise_name:'Bench Press',workout_sets:[{load_kg:80}]}])
const uncertain=trainingDistribution([...pressLogs,unverified,skipped,empty],{now:distributionNow})
assert.equal(uncertain.sessions.length,6)
assert.equal(uncertain.excluded,1)
assert.equal(uncertain.unavailable,2)
assert.equal(uncertain.tip,null)
const unmapped=trainingDistribution([...pressLogs,distributionLog('unknown','2026-12-08',[actual('Unknown exercise')])],{now:distributionNow})
assert.equal(unmapped.tip,null)
assert.equal(unmapped.unknown.length,1)
assert.equal(trainingDistribution([{...pressLogs[0],result_data:{}}],{coach:true,now:distributionNow}).sessions.length,0)
assert.equal(trainingDistribution([distributionLog('future','2026-12-09',[actual('Bench Press')])],{now:distributionNow}).sessions.length,0)
console.log('KÖRPERWERK unique sessions, exact movement groups, uncertainty and conservative tips passed')

const partialLog=distributionLog('partial','2026-12-08',[actual('Bench Press'),{exercise_name:'Pull Up',workout_sets:[{}]}])
const partialReport=trainingDistribution([...pressLogs,partialLog],{now:distributionNow})
assert.equal(partialReport.partialSessions,1)
assert.equal(partialReport.tip,null)
assert.equal(partialReport.patterns.verticalPull.sessions.length,0)
const skippedErg=distributionLog('skipped-erg','2026-12-08',[{exercise_name:'Row',meters:500,workout_sets:[{flow_status:'skipped'}]}])
assert.equal(trainingDistribution([skippedErg],{now:distributionNow}).patterns.erg.sessions.length,0)

 // Regression from 8 December member screenshots: every reported name must resolve.
const reportedNames=['BR Reverse Lunge','Cluster','Snatch','Hang Squat Snatch','Power Clean']
for(const name of reportedNames){assert.ok(anatomyForExercise(name)?.primary.length,name+' missing muscles');assert.ok(movementPatterns(name).length,name+' missing patterns')}
assert.deepEqual(movementPatterns('BR Reverse Lunge'),['unilateral'])
assert.deepEqual(movementPatterns('Cluster'),['squat','verticalPush','olympic'])
assert.deepEqual(movementPatterns('Power Clean'),['olympic'])
assert.deepEqual(movementPatterns('Hang Squat Snatch'),['squat','olympic'])
assert.deepEqual(movementPatterns('Snatch'),['olympic'])
assert.deepEqual(movementPatterns('Unknown snatch variant'),[])
const screenshotReport=trainingDistribution([distributionLog('regression','2026-12-08',reportedNames.map(actual))],{now:distributionNow})
assert.deepEqual(screenshotReport.unknown,[])
assert.deepEqual(screenshotReport.unmapped,[])
assert.equal(screenshotReport.patterns.olympic.sessions.length,1)
assert.equal(screenshotReport.patterns.unilateral.sessions.length,1)
assert.equal(screenshotReport.patterns.verticalPush.sessions.length,1)
assert.equal(screenshotReport.patterns.verticalPull.sessions.length,0)
console.log('Five screenshot names and Olympic movement distribution regressions passed')

import {strengthExpansion} from '../src/lib/strengthExpansion.js'
import {exerciseMuscleProfile} from '../src/lib/exerciseMuscleProfiles.js'
const classificationNames=[...new Set([...Object.keys(EXERCISE_MUSCLE_PROFILES),...strengthExpansion.map(e=>e.name)])]
for(const name of classificationNames){
 const p=exerciseMuscleProfile(name)
 assert.ok(p,name+' missing muscle profile')
 if(p.mode!=='mobility')assert.ok(movementPatterns(name).length,name+' missing movement classification')
}
console.log('Entire static muscle catalogue has movement classification or intentional mobility exemption')

import {frequencySessionRows} from '../src/lib/exerciseFrequency.js'
const freqLog={id:'log-1',title:'Same title',workout_date:'2026-12-08'}
const freqPlan={id:'plan-1',kind:'plan',logId:'log-1',date:'2026-12-08',title:'Same title'}
const freqActual={id:'log-1',kind:'log',log:freqLog,date:'2026-12-08',title:'Same title'}
const freqUnlinked={...freqPlan,id:'plan-2',logId:null}
const freqRows=frequencySessionRows({planned:[freqPlan,freqUnlinked],performed:[freqActual]})
assert.equal(freqRows.length,2)
const linked=freqRows.find(r=>r.key==='log:log-1')
assert.equal(linked.planned.length,1)
assert.equal(linked.performed.length,1)
assert.equal(linked.log,freqLog)
assert.equal(freqRows.find(r=>r.key==='plan:plan-2').performed.length,0)
assert.equal(frequencySessionRows({planned:[{...freqPlan,logId:null}],performed:[freqActual]}).length,2)
console.log('Exercise frequency linked display rows retain independent evidence')


// Regression: partner Buy-in + AMRAP with actual individual reps and distance.
const shared={id:'shared-today',workout_date:'2026-12-17',format:'Samansett økt',result_data:{
 participation_verified:'partner',team_score:true,score_scope:'team',shared_cap_seconds:1500,buy_in:{block_id:'a',planned_team_meters:880,team_meters:880,personal_meters:440},
 exercise_results:[{exercise_name:'Shuttle Run',block_id:'a',meters:880,sets:[]},{exercise_name:'Thruster',block_id:'b',sets:[{reps:10}]},{exercise_name:'Push Press',block_id:'b',sets:[{reps:5}]},{exercise_name:'Sit-up',block_id:'b',sets:[{reps:0}]}]
},workout_exercises:[{exercise_name:'Shuttle Run',sort_order:1,workout_sets:[]},{exercise_name:'Thruster',sort_order:2,workout_sets:[{reps:10}]},{exercise_name:'Push Press',sort_order:3,workout_sets:[{reps:5}]},{exercise_name:'Sit-up',sort_order:4,workout_sets:[{reps:0}]}]}
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises(shared)).map(r=>r.exerciseName),['Shuttle Run','Thruster','Push Press'])
const noPersonal={...shared,result_data:{...shared.result_data,buy_in:{...shared.result_data.buy_in,personal_meters:null},exercise_results:shared.result_data.exercise_results.map(ex=>({...ex,sets:[]}))},workout_exercises:shared.workout_exercises.map(ex=>({...ex,workout_sets:[]}))}
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises(noPersonal)),[])
assert.equal(trainingDistribution([shared],{now:new Date(2026,11,17,12)}).sessions.length,1)
assert.equal(trainingDistribution([shared],{now:new Date(2026,11,17,12),coach:true}).sessions.length,0)
const soloComposite={id:'solo',format:'Samansett økt',result_data:{participation_verified:'individual',prescription_level:'rx',
 report_parts:[{id:'a',format:'AMRAP',items:[{exercise_name:'Air Squat',reps:10},{exercise_name:'Push Up',reps:10}]},{id:'b',format:'AMRAP',items:[{exercise_name:'Pull Up',reps:5},{exercise_name:'Deadlift',reps:5}]}],
 block_summary:[{id:'a',roundsCompleted:2,extra_reps:3},{id:'b',roundsCompleted:0,extra_reps:2}],
 exercise_results:[{block_id:'a',exercise_name:'Air Squat',sets:[{reps:10}]},{block_id:'a',exercise_name:'Push Up',sets:[]},{block_id:'b',exercise_name:'Pull Up',sets:[]},{block_id:'b',exercise_name:'Deadlift',sets:[]}]}}
const compositeRows=documentedExerciseRows(workoutAnatomyExercises(soloComposite))
assert.deepEqual(compositeRows.map(x=>[x.exerciseName,x.evidenceKind]),[['Air Squat','measured'],['Push Up','score'],['Pull Up','score']])
assert.equal(summarizeMuscleExposure(compositeRows).classifiedSets,3)
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises({...soloComposite,result_data:{...soloComposite.result_data,participation_verified:'team'}})),[])
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises({...soloComposite,result_data:{...soloComposite.result_data,flow_completion:[{id:'b',status:'skipped'}]}})).map(x=>x.exerciseName),['Air Squat','Push Up'])
assert.ok(anatomyForExercise('Shuttle runs')?.primary.includes('quadriceps'))
for(const name of ['DB Push Press','DDB Bent Over Row','Burpees','Thrusters','Sit-ups','Box Jump Overs'])assert.ok(anatomyForExercise(name),name)
console.log('Composite, shared Buy-in, partial rounds and personal exposure regressions passed')

import {readFileSync} from 'node:fs'
const manifest=JSON.parse(readFileSync(new URL('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json',import.meta.url),'utf8'))
for(const exercise of manifest.exercises.filter(e=>e.is_active!==false))assert.ok(anatomyForExercise(exercise.name),'Missing profile: '+exercise.name)
assert.ok(anatomyForExercise('Reverse lunges')?.primary.includes('quadriceps'))
assert.deepEqual(movementPatterns('Shuttle runs'),['conditioning'])


import {muscleWorkSummary} from '../src/lib/anatomicalIntelligence.js'
import {exerciseAnatomyEvidence,ANATOMY_SOURCES} from '../src/lib/exerciseMuscleProfiles.js'
for(const name of ['Bench Press','Deadlift','RDL','Front Squat','Back Squat','Strict Press','Push Press','Push Jerk','Split Jerk','Row']){
 const evidence=exerciseAnatomyEvidence(name)
 assert.equal(evidence.status,'source-linked-qualitative',name)
 assert.ok(evidence.reference.url.startsWith('https://'))
 assert.ok(evidence.actions.length)
}
assert.equal(exerciseAnatomyEvidence('Barbell Row').status,'provisional')
assert.equal(exerciseAnatomyEvidence('Unknown exercise'),null)
assert.equal(exerciseAnatomyEvidence('Bench Press').reference,ANATOMY_SOURCES.bench)
const work=muscleWorkSummary([
 {exercise_name:'Bench Press',sets:[{reps:8,load_kg:50,rir:2},{reps:6,load_kg:50,rir:1},{reps:6,load_kg:50,flow_status:'skipped'},{reps:4,load_kg:55,planned_fields:['reps']},{reps:5,load_kg:50,planned_fields:['load_kg']}]},
 {exercise_name:'Row',meters:500,work_seconds:120,sets:[]},
 {exercise_name:'Plank',sets:[{time_seconds:30}]},
 {exercise_name:'Back Squat',sets:[],anatomy_score_confirmed:true},
 {exercise_name:'Lateral Burpee Over Barbell',sets:[{reps:10}]},
 {exercise_name:'Unknown exercise',sets:[{reps:1}]}
])
const bench=work.exerciseRows.find(r=>r.name==='Bench Press')
assert.equal(bench.sets,3);assert.equal(bench.reps,19);assert.equal(bench.loadedSets,2);assert.equal(bench.loggedKgReps,700);assert.equal(bench.rirCount,2)
assert.equal(work.primarySets.chest,3);assert.equal(work.primarySets.quadriceps,0)
assert.equal(work.exerciseRows.find(r=>r.name==='Row').meters,500)
assert.equal(work.exerciseRows.find(r=>r.name==='Row').seconds,120)
assert.equal(work.exerciseRows.find(r=>r.name==='Plank').seconds,30)
assert.equal(work.exerciseRows.find(r=>r.name==='Back Squat').confirmedOnly,1)
assert.deepEqual(work.unknown,['Unknown exercise'])
assert.deepEqual(documentedExerciseRows([{exercise_name:'Bench Press',sets:[{reps:true}]}]),[])
const complexWork=muscleWorkSummary([custom])
assert.equal(complexWork.exerciseRows.every(r=>r.complexOccurrences>0&&r.sets===0&&r.loggedKgReps===0),true)
console.log('KÖRPERWERK source provenance and separated dose assertions passed')

assert.equal(exerciseAnatomyEvidence('Reverse lunges').status,'source-linked-qualitative')
assert.equal(exerciseAnatomyEvidence('Ski Erg').status,'source-linked-qualitative')
assert.equal(exerciseAnatomyEvidence('RowErg').reference,ANATOMY_SOURCES.row)
assert.ok(anatomyForExercise('SkiErg').secondary.includes('hip_flexors'))
assert.ok(anatomyForExercise('Front Squat').stabilizing.includes('upper_back'))
assert.deepEqual(documentedExerciseRows([{exercise_name:'Bench Press',sets:[{reps:8,planned_fields:['reps']}]}]),[])
assert.equal(muscleWorkSummary([{exercise_name:'Plank',sets:[{time_seconds:30,planned_fields:['time_seconds']}],work_seconds:20}]).exerciseRows[0].seconds,20)


// Quality round 03: distinguish performed repetitions, timed holds and actual RIR.
for(const name of ['Push-ups','Kettlebell Swing','KB Swing','Box Step-up','Step-up','Hip Thrust','Plank','Side Plank']){
 const evidence=exerciseAnatomyEvidence(name)
 assert.equal(evidence.status,'source-linked-qualitative',name)
 assert.ok(evidence.references.every(r=>r?.url.startsWith('https://')),name)
}
assert.equal(exerciseAnatomyEvidence('KB Swing').references.length,2)
assert.equal(anatomyForExercise('KB Swing'),anatomyForExercise('Kettlebell Swing'))
assert.equal(exerciseAnatomyEvidence('TRX Push-up').status,'provisional')
const mixedUnits=muscleWorkSummary([
 {exercise_name:'Bench Press',sets:[{time_seconds:20},{reps:8,load_kg:40,rir:2,planned_fields:['rir']}]},
 {exercise_name:'KB Swing',sets:[{reps:10,load_kg:16}]},
 {exercise_name:'Kettlebell Swing',sets:[{reps:5,load_kg:16}]}
])
const pressWork=mixedUnits.exerciseRows.find(r=>r.name==='Bench Press')
assert.equal(pressWork.sets,2)
assert.equal(pressWork.repSets,1)
assert.equal(pressWork.timedSets,1)
assert.equal(pressWork.rirCount,0)
assert.equal(mixedUnits.primarySets.chest,1)
assert.equal(mixedUnits.exerciseRows.length,2)
assert.equal(mixedUnits.exerciseRows.find(r=>r.name==='KB Swing').reps,15)
assert.deepEqual(documentedExerciseRows([{...custom,sets:[{reps:2,complex_status:'complete',planned_fields:['reps']}]}]),[])
console.log('Quality round 03: variant evidence and unit separation passed')

// Round 04: exact variants and conservative evidence scope.
for(const name of ['Pull-ups','Strict Pull-up','Chin-ups','Cycling'])assert.equal(exerciseAnatomyEvidence(name).status,'source-linked-qualitative',name)
for(const name of ['Ring Rows','TRX Row','BikeErg'])assert.equal(exerciseAnatomyEvidence(name).status,'related-variant-evidence',name)
assert.equal(exerciseAnatomyEvidence('Air Bike').status,'provisional')
assert.ok(anatomyForExercise('Air Bike').secondary.includes('chest'))
assert.ok(!anatomyForExercise('BikeErg').secondary.includes('chest'))
assert.equal(anatomyForExercise('Pull-ups'),anatomyForExercise('Pull-up'))
assert.deepEqual(documentedExerciseRows([{exercise_name:'Pull-up',sets:[{reps:1.5}]}]),[])
assert.deepEqual(documentedExerciseRows([{...custom,sets:[{reps:1.5,complex_status:'complete'}]}]),[])
console.log('Quality round 04: direct vs related sources and valid rep evidence passed')

assert.ok(anatomyForExercise('Chin-up').secondary.includes('chest'))
assert.ok(anatomyForExercise('Pull-up').secondary.includes('chest'))


import {workoutAnatomyPlanItems} from '../src/lib/anatomicalIntelligence.js'
import {MOBILITY_TARGETS} from '../src/lib/exerciseMuscleProfiles.js'
// Exact active-catalogue names, audited 2026-12-14. New names require an explicit profile.
const activeCatalogueNames=["90/90 hip switches","Ab Wheel Rollout","Active Hang","Adductor rock back","Air squat","Alternating Dumbbell Biceps Curl","Alternating Dumbbell Push Jerk","Ankle rocks","Back squat","Band external rotation","Band pull-apart","Band-assisted Pull-up","Banded Clean Deadlift","Banded lateral walk","Banded Snatch Deadlift","Bar-facing Burpee Over Barbell","Barbell Biceps Curl","Barbell Ground to Overhead","Barbell Rollout","Barbell Row","Bear Crawl","Beinhev på benk (Bench Leg Raise)","Bench press","Bench press – manualar, flat","Bike erg","Bird dog","Box Decline Push-up","Box Elevated Mountain Climber","Box Glute Bridge","Box Incline Push-up","Box jump","Box Jump Over","Box Pike Push-up","Box Squat","Box Step-up","BR Reverse Lunge","Broad Jump","Bulgarian split squat","Burpee","Burpee Box Jump Over","Burpee Broad Jump","Burpee Over Dumbbell","Burpee Pull-up","Burpee to Target","Burpees Over Bar Dbl. Hop","Cable Lateral Raise","Calf raise","Calf stretch","Cat-cow","Chest-supported Dumbbell Row","Chest-to-Bar Pull-up","Child's pose","Chin-up","Clean and Jerk","Clean Deadlift","Clean High Pull","Clean Pull","Cluster","Copenhagen Plank","Cossack squat","Couch stretch","Dead bug","Dead Hang","Deadlift","Deep squat hold","Devil Press","Dips","Dips Bar Incline Push-up","Dips Bar Inverted Row","Dips Bar Knee Raise","Dips Bar L-sit","Dips Bar Leg Raise","Dips Bar Shrugs","Dips Bar Support Hold","Dips Bar Supported Flutter Kicks","Dips Bar Tuck L-sit","Double Dumbbell Hang Squat Clean","Double Under","Downward dog","Dumbbell Arnold Press","Dumbbell Biceps Curl","Dumbbell Box Step-over","Dumbbell Floor Press","Dumbbell Front Raise","Dumbbell Front Squat","Dumbbell Hang Clean","Dumbbell Lateral Raise","Dumbbell Overhead Triceps Extension","Dumbbell Pullover","Dumbbell Push Press","Dumbbell Rear Delt Fly","Dumbbell Reverse Lunge","Dumbbell Romanian Deadlift","Dumbbell Shoulder Press","Dumbbell Skull Crusher","Dumbbell Snatch","Dumbbell Step-up","Dumbbell Thruster","Dumbbell Triceps Kickback","Dumbbell Upright Row","EZ Bar Biceps Curl","EZ Bar Skull Crusher","Farmer Carry","Flexed-arm Hang","FR Reverse Lunges","Front squat","Glute bridge","Goblet squat","Hammer Curl","Hamstring stretch","Handstand Push-up","Hang Power Clean","Hang Power Snatch","Hang Squat Clean","Hang Squat Snatch","Hanging Knee Circles","Hanging Knees to Chest","Hanging L-sit","Hanging Straight Leg Raise","Hanging Windshield Wipers","Heel slide","High Hang Clean","High Hang Snatch","Hip CARs","Hip flexor stretch","Hip thrust","Hollow hold","I-T-Y-W","Incline bench press – manualar","Incline bench press – stong","Incline Dumbbell Biceps Curl","ITYW + rygghev","Jefferson curl","Jogging","Jump rope","Kettlebell Around the World","Kettlebell Bottom-up Hold","Kettlebell Clean","Kettlebell Clean and Press","Kettlebell Clean Squat and Press","Kettlebell Dead-stop Swing","Kettlebell Figure 8","Kettlebell Floor Press","Kettlebell Front Rack Squat","Kettlebell Goblet Cossack Squat","Kettlebell Gorilla Row","Kettlebell Ground to Overhead","Kettlebell Halo","Kettlebell Hand-to-hand Swing","Kettlebell High Pull","Kettlebell markløft","Kettlebell Overhead March","Kettlebell Push Press","Kettlebell Reverse Lunge","Kettlebell Single-arm Row","Kettlebell Single-arm Swing","Kettlebell Single-leg Deadlift","Kettlebell Snatch","Kettlebell Suitcase Carry","Kettlebell Suitcase Deadlift","Kettlebell Swing","Kettlebell Thruster","Kettlebell Windmill","Landmine press","Landmine row","Landmine squat","Lat Pulldown","Lat stretch","Lateral Box Step-over","Lateral Burpee Over Barbell","Leg Press","Low lunge","Man Maker","Markløft med manualar","Markløft med medisinball","Medicine Ball Bear-hug Carry","Medicine Ball Bear-hug Squat","Medicine Ball Clean","Medicine Ball Dead Bug","Medicine Ball Ground to Overhead","Medicine Ball Halo","Medicine Ball Overhead Lunge","Medicine Ball Partner Chest Pass","Medicine Ball Partner Rotation Pass","Medicine Ball Partner Sit-up Pass","Medicine Ball Reverse Lunge","Medicine Ball Rotational Wall Throw","Medicine Ball Russian Twist","Medicine Ball Slam","Medicine Ball Squat","Medicine Ball Squat Hold","Medicine Ball Thruster","Medicine Ball Woodchopper","Mountain climber","Muscle Clean","Muscle Snatch","Negative Dips","Negative Pull-up","One-arm Dumbbell Row","Open book","Overhead Cable Triceps Extension","Overhead Squat","Pallof press","Pec doorway stretch","Pendlay Row","Pigeon stretch","Pilates Cat Stretch","Pilates Clam","Pilates Criss Cross","Pilates Double Leg Stretch","Pilates Hundred","Pilates Mermaid","Pilates Roll Up","Pilates Saw","Pilates Shoulder Bridge","Pilates Side Kick","Pilates Side Plank","Pilates Single Leg Stretch","Pilates Spine Stretch Forward","Pilates Swan Prep","Pilates Swimming","Plank","Plate Around the World","Plate Bear-hug Carry","Plate Bent-over Row","Plate Bus Driver","Plate Curl","Plate Front Raise","Plate Ground to Overhead","Plate Halo","Plate Overhead Carry","Plate Overhead Lunge","Plate Pinch Carry","Plate Pinch Hold","Plate Russian Twist","Plate Sit-up","Plate Squat to Overhead","Plate Thruster","Plate Woodchopper","Power Clean","Power Jerk","Power Snatch","Preacher EZ Bar Curl","Pull-up","Push Jerk","Push Press","Push-up","Quad set","Ring row","Romanian deadlift","Row","Russian twist","Scapular pull-ups","Scapular push-ups","Scapular retraction","Seated Box Knee Tuck","Shoulder CARs","Shoulder pass-through","Shuttle Run Box Jump","Side plank","Single Under","Single-leg balance","Single-leg glute bridge","Single-leg RDL","Sit-to-stand","Sit-up","SkiErg","Snatch","Snatch Balance","Snatch Pull","Split Jerk","Squat Clean","Squat Jerk","Standing Ab Wheel Rollout","Step-up","Strict press","Strict pull-up","Sumo Deadlift High Pull","Tall Clean","Tall Snatch","Thoracic rotation","Thread the needle","Thruster","Toes-to-Bar","Triceps Pushdown","TRX Assisted Pistol Squat","TRX Assisted Squat","TRX Atomic Push-up","TRX Biceps Curl","TRX Body Saw","TRX Chest Press","TRX Face Pull","TRX Fallout","TRX Hamstring Curl","TRX High Row","TRX Mountain Climber","TRX Pike","TRX Plank","TRX Push-up","TRX Reverse Fly","TRX Reverse Lunge","TRX Row","TRX Triceps Extension","TRX Y-Fly","Turkish Get-up","Walking lunge","Wall Ball Shot","Wall Sit","Wall slides","Weighted Box Step-up","World greatest stretch","Wrist circles","Wrist extension stretch","Wrist flexor stretch"]
assert.equal(activeCatalogueNames.length,314)
for(const name of activeCatalogueNames){assert.ok(anatomyForExercise(name),name+' missing muscle profile');const profile=anatomyForExercise(name);if(profile.mode==='mobility')assert.ok(profile.mobility.length,name+' missing mobility target')}
assert.ok(anatomyForExercise('FR Reverse Lunges').primary.includes('quadriceps'))
assert.ok(anatomyForExercise('FR Reverse Lunges').stabilizing.includes('front_deltoids'))
assert.deepEqual(movementPatterns('FR Reverse Lunges'),['unilateral'])
assert.equal(summarizeMuscleExposure(plannedAnatomyRows(['Calf stretch'])).roles.calves.mobility,1)
assert.equal(summarizeMuscleExposure(plannedAnatomyRows(['Calf stretch'])).roles.calves.primary,0)
assert.equal(muscleMapRole({mobility:1}),'mobility')
assert.equal(Object.keys(MOBILITY_TARGETS).length,34)
const boxRows=['FR Reverse Lunges','FR Reverse Lunges','Deadlift','Hang Power Clean','Push Jerk'].map((exercise_name,i)=>({exercise_name,sort_order:i+1,workout_sets:Array.from({length:i<2?1:5},()=>({reps:i===0?6:i===1?20:i===2?12:i===3?9:6}))}))
const boxLog={format:'Samansett økt',workout_exercises:boxRows,result_data:{participation_verified:'individual',source:'handgelenk',completed:true}}
const actualBox=summarizeMuscleExposure(documentedExerciseRows(workoutAnatomyExercises(boxLog)))
assert.equal(actualBox.classifiedSets,17);assert.deepEqual(actualBox.unclassified,[])
for(const format of ['AMRAP','EMOM','For Time','Tabata','Chipper','Intervall','Stasjonssirkel','Partner','Strength','Kondisjon','Mobilitet','Teknikk','Death By','Samansett økt']){
 const scoreOnly={format,result_data:{completed:true,wod_engine:{participation:format==='Partner'?'partner':'individual',blocks:[{id:'a',format,items:[{exercise_name:'Deadlift'},{exercise_name:'Push Jerk'}]}]}}}
 assert.equal(workoutAnatomyPlanItems(scoreOnly).items.length,2,format)
 assert.equal(documentedExerciseRows(workoutAnatomyExercises(scoreOnly)).length,0,format+' should not invent individual sets')
}
const sparse={workout_exercises:[{exercise_name:'Deadlift',sort_order:1,workout_sets:[{set_number:2,reps:5},{set_number:4,reps:5}]}],result_data:{exercise_results:[{exercise_name:'Deadlift',sets:[{set_number:2,reps:5,flow_status:'skipped'},{set_number:4,reps:5}]}]}}
assert.equal(documentedExerciseRows(workoutAnatomyExercises(sparse)).length,1)
console.log('KÖRPERWERK: 314 active catalogue names, mobility and score-only/actual regressions')

const storedPlanOnly={result_data:{wod_program_snapshot:{version:1,items:[{exercise_name:'Calf stretch'}]}}}
assert.equal(workoutAnatomyPlanItems(storedPlanOnly).items[0].exercise_name,'Calf stretch')
assert.deepEqual(documentedExerciseRows(workoutAnatomyExercises(storedPlanOnly)),[])
assert.equal(muscleMapRole({primary:1,mobility:1}),'primary')
assert.deepEqual([...muscleExerciseEvidence(plannedAnatomyRows(['Calf stretch'])).get('calves').mobility],['Calf stretch'])
