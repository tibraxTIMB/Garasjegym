import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readOfflineLibrary,writeOfflineLibrary} from '../src/lib/offlineTraining.js'
import {previousExerciseResult} from '../src/lib/previousResult.js'
import {muscleProfile} from '../src/lib/muscleProfile.js'
import {saveWorkoutDraft,restoreWorkoutDraft} from '../src/lib/workoutDraft.js'
test('offline library only contains published non-archived WODs, same member and fresh data',()=>{const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.equal(writeOfflineLibrary('a',[{id:1,is_published:true},{id:2,is_published:false},{id:3,is_published:true,is_archived:true}],[{id:4}],s,1000),true);assert.deepEqual(readOfflineLibrary('a',s,1000).wods.map(w=>w.id),[1]);assert.equal(readOfflineLibrary('b',s,1000),null);assert.equal(readOfflineLibrary('a',s,1000+8*86400000),null)})
test('offline result draft preserves stable save token and explicit review state',()=>{const m=new Map(),s={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)};assert.equal(saveWorkoutDraft('a',{mode:'active',saveToken:'stable',finishOpen:true,reviewedResults:{x:true}},s),true);assert.equal(restoreWorkoutDraft('a',s).saveToken,'stable');assert.equal(restoreWorkoutDraft('a',s).reviewedResults.x,true);assert.equal(restoreWorkoutDraft('b',s),null);assert.equal(saveWorkoutDraft('a',{}, {setItem(){throw Error('quota')}}),false)})
test('previous result excludes wrong ID, missing values and unrecorded exercise',()=>{const logs=[{workout_date:'2026-11-01',workout_exercises:[{exercise_id:'x',exercise_name:'Bench press',workout_sets:[{reps:3,load_kg:50}]},{exercise_id:'y',exercise_name:'Bench press',workout_sets:[{load_kg:90}]}]}];assert.equal(previousExerciseResult(logs,{exercise_id:'x',exercise_name:'Bench press'}).summary,'3 reps × 50 kg');assert.equal(previousExerciseResult(logs,{exercise_id:'z',exercise_name:'Bench press'}),null)})
test('muscle map is conservative, no invented mapping of unknown movements or pause',()=>{const p=muscleProfile([{name:'Bench press'},{name:'Deadlift'},{name:'Unknown movement'},{name:'Pause',is_rest:true}]);assert.equal(p.known,2);assert.equal(p.total,3);assert.ok(p.primary.includes('chest'));assert.ok(p.primary.includes('hamstrings'));assert.ok(!p.secondary.includes('chest'))})

test('WOD item identifiers are not exercise identifiers',()=>{assert.equal(previousExerciseResult([{workout_date:'2026-11-01',workout_exercises:[{exercise_id:'exercise',exercise_name:'Bench press',workout_sets:[{reps:4,load_kg:45}]}]}],{id:'wod-item',name:'Bench press'}).summary,'4 reps × 45 kg')})

test('muscle map classifies specific variants and each complex step, without false chest on handstand push-up',()=>{
 const hspu=muscleProfile([{name:'Handstand Push-up'}]);assert.ok(hspu.primary.includes('frontDelts'));assert.ok(hspu.primary.includes('triceps'));assert.ok(!hspu.primary.includes('chest'))
 const complex=muscleProfile([{exercise_name:'2 PC + 1 PJ',complex_steps:[{exercise_id:'pc',name:'Power Clean',reps:2},{exercise_id:'pj',name:'Push Jerk',reps:1}]}]);assert.equal(complex.total,2);assert.equal(complex.known,2);assert.ok(complex.primary.includes('quads'));assert.ok(complex.primary.includes('frontDelts'))
 const mixed=muscleProfile([{name:'Row'},{name:'KB Swing'},{name:'Burpee over barbell'},{name:'Unknown movement'}]);assert.equal(mixed.known,3);assert.equal(mixed.total,4);assert.ok(mixed.primary.includes('lats'));assert.ok(mixed.primary.includes('glutes'))
 assert.equal(muscleProfile([{name:'Barbell Row'}]).primary[0],'lats')
})

import {cardParts,cardDose,cardTone,loggedMuscleExposure} from '../src/lib/wodCard.js'
test('full WOD card preserves fractional EMOM and complex doses',()=>{const p=cardParts({format:'Samansett økt',timer_settings:{workout_schema:{items:[{block_id:'a',exercise_name:'Power Clean + Push Jerk',is_complex:true,complex_steps:[{name:'Power Clean',reps:2},{name:'Push Jerk',reps:1}],levels:{rx:{reps:'1'}},percent_1rm_min:85,percent_1rm_max:95,reference_rm:'Clean & Jerk'}],composite_blocks:[{id:'a',title:'Del A – Clean + Jerk',format:'EMOM',emomIntervalSeconds:75,minutes:3.75}]}}});assert.equal(p[0].seconds,225);assert.equal(p[0].formatLabel,'E1.25MOM');assert.equal(cardTone(p[0]),'emom');assert.match(cardDose(p[0].items[0]),/2 × Power Clean \+ 1 × Push Jerk/);assert.match(cardDose(p[0].items[0]),/85–95 % 1RM Clean & Jerk/)})
test('history heat counts only recorded successful work within local date window',()=>{const now=new Date(2026,10,25,12);const logs=[{workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Bench press',sets:[{reps:5}]},{exercise_name:'Deadlift',sets:[{reps:0}]},{exercise_name:'Power Clean',sets:[{reps:3,complex_status:'failed'}]}]}},{workout_date:'2026-11-17',result_data:{exercise_results:[{exercise_name:'Deadlift',sets:[{reps:5}]}]}}];const seven=loggedMuscleExposure(logs,7,now);assert.equal(seven.counts.chest,1);assert.equal(seven.counts.hamstrings,0);assert.equal(seven.sessions,1);assert.equal(loggedMuscleExposure(logs,30,now).counts.hamstrings,1)})

import {exerciseMuscleProfile} from '../src/lib/exerciseMuscleProfiles.js'
import {readFileSync as muscleRead} from 'node:fs'
test('all versioned catalogue exercises have explicit anatomical roles',()=>{const data=JSON.parse(muscleRead(new URL('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json',import.meta.url),'utf8'));for(const e of data.exercises){assert.ok(exerciseMuscleProfile(e.name),e.name)}})
test('clean, jerk, deadlift, mobility and unknown movements have distinct roles',()=>{const clean=exerciseMuscleProfile('Power Clean'),jerk=exerciseMuscleProfile('Push Jerk'),dead=exerciseMuscleProfile('Banded Clean Deadlift');assert.ok(!clean.primary.includes('frontDelts'));assert.ok(jerk.primary.includes('triceps'));assert.ok(dead.primary.includes('quads'));assert.ok(dead.stabilizers.includes('lowerBack'));assert.equal(exerciseMuscleProfile('Cat-cow').mode,'mobility');assert.equal(exerciseMuscleProfile('Unreviewed mystery clean'),null);assert.equal(muscleProfile([{name:'Cat-cow'}]).primary.length,0)})
test('heatmap counts unique sessions rather than multiplying movements or sets',()=>{const now=new Date(2026,10,25,12);const log={id:'a',workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Bench Press',sets:[{reps:4},{reps:6}]},{exercise_name:'Push-up',sets:[{reps:5}]}]}};const out=loggedMuscleExposure([log,log],7,now);assert.equal(out.counts.chest,1);assert.equal(out.byMode.strength.chest,1);assert.equal(out.sessions,1);assert.equal(out.loggedSessions,1)})

test('unknown and unrecorded movements block confident absence advice',()=>{const result=loggedMuscleExposure([{workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Bench Press',sets:[{reps:5}]},{exercise_name:'Deadlift',sets:[{reps:null}]}]}}],7,new Date(2026,10,25,12));assert.equal(result.incomplete,1);assert.equal(result.counts.hamstrings,0)})

test('jerk profiles retain leg drive and substantial shoulder involvement',()=>{for(const name of ['Push Jerk','Split Jerk','Power Jerk','Alternating Dumbbell Push Jerk']){const p=exerciseMuscleProfile(name);for(const group of ['quads','glutes','frontDelts','sideDelts','triceps'])assert.ok(p.primary.includes(group),name+' '+group);assert.ok(p.stabilizers.includes('rotatorCuff'))}})

import {exerciseGrades,muscleGradeSummary,rankedMuscles,MUSCLE_REGIONS,EXERCISE_MUSCLE_GRADES} from '../src/lib/muscleGrades.js'
test('all 230 exercise names have explicit ordinal grades and no extra muscle groups',()=>{assert.equal(Object.keys(EXERCISE_MUSCLE_GRADES).length,230);const keys=Object.values(MUSCLE_REGIONS).flat();assert.equal(keys.length,20);assert.equal(new Set(keys).size,20);for(const grades of Object.values(EXERCISE_MUSCLE_GRADES))for(const [key,value] of Object.entries(grades)){assert.ok(keys.includes(key));assert.ok(Number.isInteger(value)&&value>=1&&value<=4)}assert.equal(exerciseGrades('unreviewed clean'),null);assert.deepEqual(exerciseGrades('Cat-cow'),{})})
test('static demands can be high, variants differ, and repeated movements do not inflate planned grades',()=>{assert.equal(exerciseGrades('Deadlift').lowerBack,4);assert.equal(exerciseGrades('Farmer Carry').abs,3);assert.equal(exerciseGrades('Leg Press').lowerBack,undefined);assert.equal(exerciseGrades('Back Squat').lowerBack,3);assert.equal(exerciseGrades('Push Jerk').frontDelts,3);assert.equal(exerciseGrades('Strict Press').frontDelts,4);const x=muscleGradeSummary([{name:'Push Jerk'},{name:'Push Jerk'},{name:'Power Clean'}]);assert.equal(x.grades.frontDelts,3);assert.equal(x.details.frontDelts.length,1);assert.equal(rankedMuscles(x,'Skuldrer')[0].grade,3)})
test('heatmap counts strong static work once per session and keeps modes separate',()=>{const log={id:'c',workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Farmer Carry',sets:[{time_seconds:30},{time_seconds:20}]},{exercise_name:'Deadlift',sets:[{reps:4}]}]}};const x=loggedMuscleExposure([log,log],7,new Date(2026,10,25,12));assert.equal(x.highCounts.lowerBack,1);assert.equal(x.byModeGrade.stability.abs,1);assert.equal(x.byModeGrade.strength.lowerBack,1);assert.equal(x.involvementCounts.obliques,1)})

import {percentPrescription,personalWeightSuggestion} from '../src/lib/personalDose.js'
test('personal percentage suggestions require a matching actual single and respect cross-exercise reference',()=>{const item={name:'Power Clean + Push Jerk',is_complex:true,reference_rm:'Clean & Jerk',percent_1rm_min:85,percent_1rm_max:95};const logs=[{workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Clean and Jerk',sets:[{reps:1,load_kg:80},{reps:2,load_kg:90},{reps:1,load_kg:100,complex_status:'failed'}]},{exercise_name:'Power Clean',sets:[{reps:1,load_kg:120}]}]}}];const x=personalWeightSuggestion(item,'rx',logs);assert.equal(x.minKg,68);assert.equal(x.maxKg,76);assert.equal(x.baseKg,80);assert.equal(personalWeightSuggestion(item,'rx',[]).available,false);assert.equal(percentPrescription(item,'scaled'),null);assert.equal(percentPrescription({...item,levels:{rx:{loadMode:'kg'}}},'rx'),null)})

import {copiedWeekConfirmed,copyWodPart,copyProgramWeekRows,nextCoachSession} from '../src/lib/programReuse.js'
test('copying an exercise block creates independent identities and preserves original',()=>{const item={key:'x',blockId:'a',levels:{rx:{reps:'3'}}},b={id:'a',title:'Styrke',source_wod_id:'origin'};const x=copyWodPart(b,[item],'b',()=> 'y');assert.equal(x.items[0].key,'y');assert.equal(x.items[0].blockId,'b');assert.equal(x.block.source_wod_id,null);x.items[0].levels.rx.reps='4';assert.equal(item.levels.rx.reps,'3')})
test('week reuse copies programming without dates, completion or other members',()=>{const rows=[{id:'s',program_id:'p',week_no:1,day_no:2,sequence_no:1,status:'completed',scheduled_date:'2026-11-25',completed_at:'x',wod_id:'w',title:'Strength'},{program_id:'other',week_no:1,sequence_no:5}];const x=copyProgramWeekRows('p',rows,1,2);assert.equal(x.length,1);assert.equal(x[0].status,'planned');assert.equal(x[0].scheduled_date,null);assert.equal(x[0].completed_at,undefined);assert.equal(x[0].sequence_no,2);assert.throws(()=>copyProgramWeekRows('p',rows,1,1));assert.equal(nextCoachSession([{status:'completed'},{status:'planned',title:'Next'}]).title,'Next')})
test('week reuse ignores cancelled and archived work without reusing sequence numbers',()=>{
 const plan=(sequence_no,status,extra={})=>({program_id:'p',week_no:1,day_no:3,sequence_no,status,title:'Step '+sequence_no,...extra})
 const source=[plan(1,'completed',{workout_log_id:'old',flow_approved:true,workout_snapshot:{pt_equivalent:{id:'old'},schedule_time:'18:10'}}),plan(2,'cancelled'),plan(3,'planned',{archived_at:'yesterday'}),plan(4,'planned',{program_id:'another'})]
 const [only,...rest]=copyProgramWeekRows('p',source,1,2)
 assert.deepEqual(rest,[])
 assert.equal(only.sequence_no,4)
 assert.equal(only.status,'planned')
 assert.equal(only.workout_log_id,undefined)
 assert.equal(only.flow_approved,undefined)
 assert.deepEqual(only.workout_snapshot,{schedule_time:'18:10'})
 assert.throws(()=>copyProgramWeekRows('p',[source[1]],1,2),/Ingen økter/)
})

test('week copy requires every new row on the exact plan, date and sequence',()=>{
 const planned=[{program_id:'p',week_no:2,day_no:3,sequence_no:4,scheduled_date:'2026-12-16'},{program_id:'p',week_no:2,day_no:4,sequence_no:5,scheduled_date:'2026-12-17'}]
 const [a,b]=planned.map((row,i)=>({...row,id:'new'+i,status:'planned',workout_log_id:null}))
 assert.equal(copiedWeekConfirmed(planned,[b,a]),true)
 for(const receipt of [null,[],[a],[a,a],[a,{...b,id:a.id}],[a,{...b,program_id:'other'}],[a,{...b,week_no:3}],[a,{...b,day_no:7}],[a,{...b,scheduled_date:null}],[a,{...b,status:'completed'}],[a,{...b,workout_log_id:'historical'}]]) assert.equal(copiedWeekConfirmed(planned,receipt),false)
})


import {trainingActivity,validWeeklyGoal,arenaBlockContext} from '../src/lib/trainingActivity.js'
test('personal activity summary uses local calendar week and excludes future/duplicate rows',()=>{const x=trainingActivity([{id:'a',workout_date:'2026-11-23'},{id:'a',workout_date:'2026-11-23'},{id:'b',workout_date:'2026-11-22'},{id:'c',workout_date:'2026-11-26'}],new Date(2026,10,25,12));assert.equal(x.week,1);assert.equal(x.month,2);assert.equal(x.activeWeeks,2);assert.equal(validWeeklyGoal('3'),3);assert.equal(validWeeklyGoal('8'),null);assert.equal(validWeeklyGoal(''),null)})
test('arena displays prepared timer only, with composite part context',()=>{assert.equal(arenaBlockContext({sessionOpen:true,sessionPrepared:false}),null);const a=arenaBlockContext({sessionOpen:true,sessionPrepared:true,active_block_index:1,block_summary:[{title:'Warmup'},{title:'Clean',format:'EMOM'},{title:'Metcon'}]});assert.equal(a.part,2);assert.equal(a.next,'Metcon');assert.equal(a.format,'EMOM')})

test('muscle history includes logged set count independently of session frequency',()=>{const x=loggedMuscleExposure([{id:'a',workout_date:'2026-11-25',result_data:{exercise_results:[{exercise_name:'Farmer Carry',sets:[{time_seconds:30},{time_seconds:25},{time_seconds:0}]}]}}],7,new Date(2026,10,25,12));assert.equal(x.highCounts.abs,1);assert.equal(x.highSetCounts.abs,2);assert.equal(x.highSetCountsByMode.stability.abs,2)})

test('information and interactive filters are semantically distinct',()=>{const library=readFileSync(new URL('../src/components/WodLibrary.jsx',import.meta.url),'utf8');const card=readFileSync(new URL('../src/components/WodCard.jsx',import.meta.url),'utf8');const map=readFileSync(new URL('../src/components/AnatomyEvidence.jsx',import.meta.url),'utf8');const planned=readFileSync(new URL('../src/components/MuscleMap.jsx',import.meta.url),'utf8');assert.match(library,/staff&&!w.is_published&&<EyeOff/);assert.match(library,/<select aria-label="Kategori" value=\{catalogCat\}/);assert.match(card,/\[7,14,30\]\.map\(n=>/);assert.match(card,/historyAnatomyExercises\(logs,days\)/);assert.match(map,/Fargeforklaring, ikkje filter/);assert.match(map,/aria-pressed=\{selected===muscle\}/);assert.match(planned,/AnatomyEvidence exercises=\{items\}/);assert.doesNotMatch(planned,/muscleGradeSummary/)})

import {flowPurpose,flowReporting,flowItemGroup,clearFlowItem,flowCompletionRows} from '../src/lib/workoutFlow.js'
test('FLOW treats preparation independently of EMOM format and retains reporting EMOM',()=>{assert.equal(flowReporting({format:'EMOM',title:'Finn arbeidsvekt'}),'done');assert.equal(flowReporting({format:'EMOM',title:'Banded Clean Deadlift'}),'sets');assert.equal(flowReporting({format:'EMOM',title:'Finn arbeidsvekt',flowReporting:'sets'}),'sets');assert.equal(flowPurpose({title:'Del A – Felles oppvarming'}),'prep');assert.equal(flowReporting({format:'AMRAP'}),'score');assert.equal(flowItemGroup({warmup_phase:'movement_rehearsal'},{library_category:'warmup'},'EMOM').id,'warmup-build')})
test('completion does not create measured lifts and persists separately from scores',()=>{const x=clearFlowItem({prescribed_sets_prefilled:true,rowValue:'12',sets:[{reps:'4',load_kg:'50',height_cm:'30',complex_status:'complete'}]});assert.equal(x.prescribed_sets_prefilled,false);assert.equal(x.sets[0].reps,'');assert.equal(x.sets[0].load_kg,'');assert.equal(x.rowValue,'');assert.deepEqual(flowCompletionRows({'flow:a':{title:'Oppvarming',status:'done'},a:{rounds:'4'}}),[{id:'a',title:'Oppvarming',status:'done'}])})

import {deriveBenchmarkRecords} from '../src/lib/prMetrics.js'
import {hasMeasuredFlowSet} from '../src/lib/workoutFlow.js'
test('FLOW completion-only preparation cannot become a benchmark record',()=>{const log={id:'log',source_wod_id:'w',format:'For Time',score_time_seconds:25,result_data:{flow_completion_only:true,completed:true}};assert.equal(deriveBenchmarkRecords([log],['w']).length,0);const composite={id:'c',source_wod_id:'w',format:'Samansett økt',result_data:{flow_completion:[{id:'p',status:'done'}],block_summary:[{id:'p',format:'For Time',completed:true,elapsed:30},{id:'q',format:'AMRAP',completed:true,roundsCompleted:3,extra_reps:2}]}};assert.equal(deriveBenchmarkRecords([composite],['w']).length,1);assert.equal(hasMeasuredFlowSet({reps:'4'},true),false);assert.equal(hasMeasuredFlowSet({reps:'4',load_kg:'60'},true),true);assert.equal(flowReporting({format:'EMOM'},{library_category:'flow_build'}),'done')})

import {sessionQueueCheck} from '../src/lib/sessionQueueCheck.js'
test('session queue checks actual ordered sources and reuses execution builder',()=>{
 const a={id:'a'},b={id:'b'};let called=0;const build=rows=>{called++;return {session_wod_ids:rows.map(x=>x.id)}}
 assert.equal(sessionQueueCheck([],[],build).ok,false)
 assert.equal(sessionQueueCheck(['a','b'],[a],build).ok,false)
 assert.equal(sessionQueueCheck(['a','b'],[b,a],build).ok,false)
 assert.equal(sessionQueueCheck(['a'],[{...a,is_archived:true}],build).ok,false)
 assert.equal(called,0)
 assert.deepEqual(sessionQueueCheck(['b','a'],[b,a],build),{ok:true,session:{session_wod_ids:['b','a']}})
 assert.deepEqual(sessionQueueCheck(['a'],[a],()=>{throw Error('Unsupported')}),{ok:false,issue:'Unsupported'})
})
