import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {normalizeWorkoutNote,splitWorkoutNote,formatWorkoutSeconds,formatWorkoutSet,optionalNumber,buildWorkoutReport,reportRepTotals,reportPartLabels,compactPartResult,compactExerciseResult,compactExerciseLoad} from '../src/lib/workoutDetail.js'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')

test('saved literal newline sequences display as real note paragraphs',()=>{
 const raw='Jamn intensitet · teknisk kvalitet\\nTimer: AMRAP · 04:00 · FERDIG\\nMellomtider: 1: 00:02, 2: 00:03'
 assert.equal(normalizeWorkoutNote(raw).split('\n').length,3)
 assert.deepEqual(splitWorkoutNote(raw),{
  personal:'Jamn intensitet · teknisk kvalitet',
  system:['Timer: AMRAP · 04:00 · FERDIG','Mellomtider: 1: 00:02, 2: 00:03']
 })
})

test('exercise result formatting includes height and keeps missing measurements hidden',()=>{
 assert.equal(formatWorkoutSet({reps:4,load_kg:24,height_cm:null,time_text:null,time_seconds:null}),'4 reps · 24 kg')
 assert.equal(formatWorkoutSet({reps:4,load_kg:null,height_cm:60,time_text:null,time_seconds:null}),'4 reps · 60 cm')
 assert.equal(formatWorkoutSet({reps:null,load_kg:null,height_cm:null,time_text:null,time_seconds:125}),'02:05')
 assert.equal(formatWorkoutSeconds(13),'00:13')
})

test('optional result fields accept empty input and refuse negative or invalid numbers',()=>{
 assert.equal(optionalNumber(''),null)
 assert.equal(optionalNumber('12,5'),12.5)
 assert.throws(()=>optionalNumber('-1'))
 assert.throws(()=>optionalNumber('abc'))
})

test('workout dialog keeps history read-only, with notes and corrections behind a menu',()=>{
 const component=read('../src/components/WorkoutDetail.jsx')
 const app=read('../src/App.jsx')
 const styles=read('../src/components/workout-detail.css')
 assert.match(component,/> Tilbake<\/button>/)
 assert.match(component,/Fleire val for økta/)
 assert.match(component,/Rediger notat/)
 assert.match(component,/onClick=\{\(\)=>beginEdit\('correction'\)\}[^\n]*?> Rett resultat<\/button>/)
 assert.match(component,/editMode==='note'\?\[\]:exercises\.flatMap/)
 assert.match(component,/Lagre endringar/)
 assert.match(component,/\.eq\('member_id',memberId\)/)
 assert.match(component,/from\('workout_sets'\)\.update/)
 assert.match(app,/workout_sets\(id,set_number,reps,load_kg,height_cm,time_text,time_seconds\)/)
 assert.match(app,/<WorkoutDetail workout=\{selectedWorkout\}/)
 assert.match(app,/navigateTo\('mi-historikk'\)/)
 assert.match(styles, /@media\(max-width:660px\)/)
})

test('ACTA assigns AMRAP to its saved part and calculates only fixed ordered repetitions',()=>{
 const parts=[{id:'a',title:'Oppvarming',warm:true,items:[]},{id:'e',title:'AMRAP',format:'AMRAP',items:[{exercise_name:'Double DB Hang Squat Clean',levels:{rx:{reps:4}}},{exercise_name:'Broad Jump',levels:{rx:{reps:2}}}]}]
 const workout={score_rounds:4,score_reps:3,exercises:[{id:'x',exercise_name:'Double DB Hang Squat Clean',workout_sets:[]}],result_data:{prescription_level:'rx',flow_completion:[{id:'a',status:'done'}],block_summary:[{id:'e',format:'AMRAP',roundsCompleted:4,extra_reps:3}],exercise_results:[{block_id:'e',exercise_name:'Double DB Hang Squat Clean'}]}}
 const report=buildWorkoutReport(workout,parts)
 assert.equal(report.showOverall,false)
 assert.equal(report.sections[0].status.status,'done')
 assert.equal(report.sections[1].rows[0].id,'x')
 assert.deepEqual(reportRepTotals(report.sections[1],report.sections[1].score,'rx').map(x=>x.reps),[19,8])
 assert.equal(reportRepTotals(report.sections[1],{roundsCompleted:4,extra_reps:6},'rx'),null)
 assert.equal(reportRepTotals(report.sections[1],report.sections[1].score,null),null)
 assert.equal(reportRepTotals({items:[{reps:4,is_complex:true}]},report.sections[1].score,'rx'),null)
 const ambiguous=buildWorkoutReport({...workout,result_data:{...workout.result_data,block_summary:[]}},[...parts,{id:'f',format:'AMRAP',items:[]}])
 assert.equal(ambiguous.showOverall,true)
 assert.equal(ambiguous.sections[1].score,null)
})
test('Android Back stays within the app; quick menu has a visible and long-press entry',()=>{
 const app=read('../src/App.jsx'), nav=read('../src/components/AppMobileNavigation.jsx'),detail=read('../src/components/WorkoutDetail.jsx')
 assert.match(app,/ggBackGuard/)
 assert.match(app,/addEventListener\('popstate',onPop\)/)
 assert.match(app,/gg:workout-back/)
 assert.match(app,/Opna hurtigmeny/)
 assert.match(app,/timerSnapshot.sessionOpen/)
 assert.match(nav,/onPointerDown=/)
 assert.match(nav,/550/)
 assert.match(nav,/long.current=false;return/)
 assert.match(detail,/gg:workout-back/)
})

import {suggestedEmomSets,mergeSavedExerciseCorrections} from '../src/lib/workoutCorrections.js'
test('Samspel never receives inferred individual EMOM correction sets',()=>{
 const schema={duration_seconds:600,interval:{work_every_seconds:60},items:[{exercise_name:'Squat',reps:5}]}
 const log={format:'EMOM',result_data:{completed:true,samspel:{main_track:'double_emom'}}}
 assert.equal(suggestedEmomSets(log,schema,{exercise_name:'Squat'},0),null)
 assert.match(read('../src/components/WorkoutDetail.jsx'),/Lagresultat krev eiga korrigering av utøvarbidrag/)
 assert.match(read('../src/components/WorkoutDetail.jsx'),/const report=isSamspel\?null:/)
})

import {samspelCorrectionDraft,samspelCorrectionPatch} from '../src/lib/workoutCorrections.js'
test('team corrections preserve identity, clock and completion and refuse inconsistent plan state',()=>{
 const original={id:'w',score_rounds:3,result_data:{completed:true,elapsed_seconds:600,samspel:{version:2,mode:'parallel_round_swap',main_track:'relay',participant_count:2,switch_rule:'manual',individual_scores:true,participant_results:[{slot:1,rounds:1,extra_reps:0},{slot:2,rounds:2,extra_reps:0}]}}}
 const draft=samspelCorrectionDraft(original)
 assert.equal(draft[1].rounds,'1')
 draft[1].rounds='3'
 const {patch}=samspelCorrectionPatch(original,draft)
 assert.equal(patch.score_rounds,5)
 assert.equal(patch.result_data.completed_rounds,5)
 assert.equal(patch.result_data.elapsed_seconds,600)
 assert.equal(original.score_rounds,3)
 assert.equal(patch.result_data.samspel.participant_results[0].rounds,3)
 assert.ok(samspelCorrectionPatch(original,{...draft,2:{rounds:'',reps:'0'}}).issue)
 const recovery={result_data:{completed:true,samspel:{version:2,mode:'parallel_round_swap',main_track:'recovery',participant_count:2,switch_rule:'fixed',duration_seconds:600,individual_scores:true,participant_results:[{slot:1,quality_status:'done'},{slot:2,quality_status:'done'}]}}}
 assert.ok(samspelCorrectionPatch(recovery,{1:{quality:'partial'},2:{quality:'done'}}).issue)
 assert.ok(samspelCorrectionPatch(recovery,samspelCorrectionDraft(recovery)).patch)
 assert.match(read('../src/components/WorkoutDetail.jsx'),/\.eq\('result_data',JSON\.stringify\(workout\.result_data\)\)/)
})


import {engineSwapConfig} from '../src/lib/samspel.js'
import {samspelCorrectionFields} from '../src/lib/workoutCorrections.js'
test('composite Engine Swap corrections preserve clock, other parts and linked completion',()=>{
 const config={...engineSwapConfig(60,600),metric:'calories',team_score:true,participant_results:[{slot:1,completed_intervals:5,erg_value:40},{slot:2,completed_intervals:5,erg_value:30}]}
 const engine={block_id:'engine',title:'Del B',samspel:config,elapsed:600,completed:true,distance:null,calories:70}
 const other={block_id:'quality',title:'Del 0',completed:true}
 const log={id:'w',score_rounds:9,result_data:{completed:true,elapsed_seconds:900,manual_entry:false,assignment_id:'pt',samspel_blocks:[other,engine],block_summary:[{id:'quality',completed:true},{id:'engine',format:'EMOM',elapsed:600,completed:true,samspel:config,calories:70}],block_results:{1:{elapsed:600}}}}
 const draft=samspelCorrectionDraft(log),key=JSON.stringify(['engine',1])
 assert.equal(samspelCorrectionFields(log).length,4)
 assert.equal(samspelCorrectionFields(log)[0].groupLabel,'Del B · Utøvar 1')
 assert.equal(draft[key].erg,'40')
 const changed={...draft,[key]:{...draft[key],erg:'50'}}
 const {patch}=samspelCorrectionPatch(log,changed)
 assert.equal(patch.result_data.samspel_blocks[1].calories,80)
 assert.equal(patch.result_data.block_summary[1].calories,80)
 assert.equal(patch.result_data.block_summary[1].samspel.participant_results[0].erg_value,50)
 assert.equal(patch.result_data.samspel_blocks[0],other)
 assert.equal(patch.result_data.block_results,log.result_data.block_results)
 assert.equal(patch.result_data.assignment_id,'pt')
 assert.equal(patch.result_data.elapsed_seconds,900)
 assert.equal(patch.result_data.completed,true)
 assert.equal(patch.score_rounds,undefined)
 assert.equal(log.result_data.samspel_blocks[1].calories,70)
 assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],intervals:'4'}}).issue)
 assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],erg:''}}).issue)
 assert.ok(samspelCorrectionPatch({...log,result_data:{...log.result_data,block_summary:[]}},draft).issue)
 const partialConfig={...config,participant_results:[{slot:1,completed_intervals:0,erg_value:20},{slot:2,completed_intervals:1,erg_value:0}]}
 const partial={...log,result_data:{...log.result_data,completed:false,samspel_blocks:[{...engine,elapsed:60,completed:false,samspel:partialConfig}],block_summary:[{id:'engine',completed:false,samspel:partialConfig,elapsed:60}]}}
 const pd=samspelCorrectionDraft(partial),k2=JSON.stringify(['engine',2])
 assert.ok(samspelCorrectionPatch(partial,pd).patch)
 assert.ok(samspelCorrectionPatch(partial,{...pd,[k2]:{...pd[k2],erg:'1'}}).issue)
})


import {doubleEmomConfig} from '../src/lib/samspel.js'
test('composite Double EMOM corrections keep separate tracks and historical clock',()=>{
 for(const rule of ['fixed','time']){
  const config={...doubleEmomConfig(60,600),switch_rule:rule,tracks:['Push-up','Air squat'],team_score:true,participant_results:[{slot:1,track_a_intervals:1,track_b_intervals:0},{slot:2,track_a_intervals:0,track_b_intervals:1}]}
  const part={block_id:'double',title:'Del B',samspel:config,elapsed:60,completed:false,distance:null,calories:null}
  const other={block_id:'quality',completed:true}
  const log={score_rounds:7,result_data:{completed:false,elapsed_seconds:300,manual_entry:false,assignment_id:'pt',samspel_blocks:[other,part],block_summary:[{id:'quality',completed:true},{id:'double',elapsed:60,completed:false,samspel:config}],block_results:{1:{elapsed:60}}}}
  const draft=samspelCorrectionDraft(log),key=JSON.stringify(['double',1])
  assert.equal(samspelCorrectionFields(log).length,4)
  assert.equal(samspelCorrectionFields(log)[0].label,'Spor A · Push-up')
  assert.equal(draft[key].trackA,'1')
  const changed={...draft,[key]:{...draft[key],trackA:'0'}}
  const {patch}=samspelCorrectionPatch(log,changed)
  assert.equal(patch.result_data.samspel_blocks[1].samspel.participant_results[0].track_a_intervals,0)
  assert.equal(patch.result_data.block_summary[1].samspel.participant_results[0].track_a_intervals,0)
  assert.equal(patch.result_data.samspel_blocks[0],other)
  assert.equal(patch.result_data.block_results,log.result_data.block_results)
  assert.equal(patch.result_data.assignment_id,'pt')
  assert.equal(patch.result_data.completed,false)
  assert.equal(patch.score_rounds,undefined)
  assert.equal(config.participant_results[0].track_a_intervals,1)
  assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],trackB:'1'}}).issue)
  assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],trackA:''}}).issue)
  for(const altered of [{elapsed:120},{samspel:{...config,tracks:['Air squat','Push-up']}},{samspel:{...config,switch_rule:rule==='fixed'?'time':'fixed'}}]){
   const conflict={...log,result_data:{...log.result_data,block_summary:[log.result_data.block_summary[0],{...log.result_data.block_summary[1],...altered}]}}
   assert.equal(samspelCorrectionFields(conflict).length,0)
   assert.ok(samspelCorrectionPatch(conflict,draft).issue)
  }
 }
})


import {ironTwinsConfig} from '../src/lib/samspel.js'
test('composite Iron Twins corrections retain separate sets and historical evidence',()=>{
 const config={...ironTwinsConfig(),exercise_name:'Bench press',planned_sets:2,duration_seconds:720,team_score:true,participant_results:[{slot:1,exercise_name:'Bench press',strength_sets:[{set_number:1,reps:5,load_kg:50,rir:2},{set_number:2,reps:5,load_kg:55,rir:null}]},{slot:2,exercise_name:'Bench press',strength_sets:[{set_number:1,reps:5,load_kg:40,rir:3}]}]}
 const part={block_id:'iron',title:'Del B',samspel:config,elapsed:300,completed:false,distance:null,calories:null}
 const other={block_id:'quality',completed:true}
 const log={score_load_kg:null,result_data:{completed:false,elapsed_seconds:400,assignment_id:'pt',samspel_blocks:[other,part],block_summary:[{id:'quality',completed:true},{id:'iron',format:'Strength',elapsed:300,completed:false,samspel:config}],block_results:{1:{elapsed:300}}}}
 const draft=samspelCorrectionDraft(log),key=JSON.stringify(['iron',1]),key2=JSON.stringify(['iron',2])
 assert.equal(samspelCorrectionFields(log).length,12)
 assert.equal(draft[key]['load-0'],'50')
 assert.equal(draft[key]['rir-1'],'')
 const changed={...draft,[key]:{...draft[key],'load-0':'52.5','rir-0':'1'}}
 const {patch}=samspelCorrectionPatch(log,changed)
 assert.equal(patch.result_data.samspel_blocks[1].samspel.participant_results[0].strength_sets[0].load_kg,52.5)
 assert.equal(patch.result_data.block_summary[1].samspel.participant_results[0].strength_sets[0].rir,1)
 assert.equal(patch.result_data.samspel_blocks[1].samspel.participant_results[1].strength_sets.length,1)
 assert.equal(patch.result_data.samspel_blocks[0],other)
 assert.equal(patch.result_data.block_results,log.result_data.block_results)
 assert.equal(patch.result_data.assignment_id,'pt')
 assert.equal(patch.result_data.completed,false)
 assert.equal(patch.score_load_kg,undefined)
 assert.equal(config.participant_results[0].strength_sets[0].load_kg,50)
 assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],'rir-0':'11'}}).issue)
 assert.ok(samspelCorrectionPatch(log,{...draft,[key2]:{...draft[key2],'reps-1':'5','load-1':'40'}}).issue)
 assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{...draft[key],'load-0':''}}).issue)
 for(const altered of [{elapsed:301},{samspel:{...config,exercise_name:'Squat'}},{samspel:{...config,planned_sets:3}}]){
  const conflict={...log,result_data:{...log.result_data,block_summary:[log.result_data.block_summary[0],{...log.result_data.block_summary[1],...altered}]}}
  assert.equal(samspelCorrectionFields(conflict).length,0)
  assert.ok(samspelCorrectionPatch(conflict,draft).issue)
 }
 const zero={...log,result_data:{...log.result_data,samspel_blocks:[{...part,elapsed:0}],block_summary:[{id:'iron',completed:false,elapsed:0,samspel:config}]}}
 assert.ok(samspelCorrectionPatch(zero,samspelCorrectionDraft(zero)).issue)
 const manual={...zero,result_data:{...zero.result_data,manual_entry:true}}
 assert.ok(samspelCorrectionPatch(manual,samspelCorrectionDraft(manual)).patch)
})


import {youGoIGoConfig} from '../src/lib/samspel.js'
test('composite relay correction preserves time, swaps and independent extra reps',()=>{
 for(let count=2;count<=8;count++){
  const config={...youGoIGoConfig(),participant_count:count,duration_seconds:600,team_score:true,manual_swaps:[20,60],participant_results:Array.from({length:count},(_,i)=>({slot:i+1,rounds:2,extra_reps:i}))}
  const part={block_id:'relay',title:'Del B',samspel:config,elapsed:200,completed:false,relay_rounds:count*2,distance:null,calories:null}
  const other={block_id:'quality',completed:true}
  const log={score_rounds:9,result_data:{completed:false,elapsed_seconds:300,assignment_id:'pt',samspel_blocks:[other,part],block_summary:[{id:'quality',completed:true},{id:'relay',format:'AMRAP',elapsed:200,completed:false,samspel:config,relay_rounds:count*2,roundsCompleted:null,extra_reps:null}],block_results:{1:{elapsed:200,samspel_swaps:[20,60]}}}}
  const draft=samspelCorrectionDraft(log),key=JSON.stringify(['relay',1])
  assert.equal(samspelCorrectionFields(log).length,count*2)
  assert.equal(draft[key].rounds,'2')
  const changed={...draft,[key]:{rounds:'3',reps:'7'}}
  const {patch}=samspelCorrectionPatch(log,changed)
  assert.equal(patch.result_data.samspel_blocks[1].relay_rounds,count*2+1)
  assert.equal(patch.result_data.block_summary[1].relay_rounds,count*2+1)
  assert.equal(patch.result_data.samspel_blocks[1].samspel.participant_results[0].extra_reps,7)
  assert.equal(patch.result_data.samspel_blocks[1].samspel.manual_swaps,config.manual_swaps)
  assert.equal(patch.result_data.samspel_blocks[0],other)
  assert.equal(patch.result_data.block_results,log.result_data.block_results)
  assert.equal(patch.result_data.assignment_id,'pt')
  assert.equal(patch.result_data.completed,false)
  assert.equal(patch.score_rounds,undefined)
  assert.equal(patch.result_data.block_summary[1].extra_reps,null)
  assert.equal(part.relay_rounds,count*2)
  assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{rounds:'',reps:'0'}}).issue)
  assert.ok(samspelCorrectionPatch(log,{...draft,[key]:{rounds:'9007199254740991',reps:'0'}}).issue)
  const conflict={...log,result_data:{...log.result_data,block_summary:[log.result_data.block_summary[0],{...log.result_data.block_summary[1],relay_rounds:99}]}}
  assert.equal(samspelCorrectionFields(conflict).length,0)
  assert.ok(samspelCorrectionPatch(conflict,draft).issue)
  const manual={...log,result_data:{...log.result_data,manual_entry:true,samspel_blocks:[{...part,completed:true,elapsed:null}],block_summary:[{id:'relay',completed:true,elapsed:null,samspel:config,relay_rounds:count*2}]}}
  assert.equal(samspelCorrectionPatch(manual,samspelCorrectionDraft(manual)).patch.result_data.samspel_blocks[0].completed,true)
 }
})

import {teamChipperConfig,teamChipperProgress} from '../src/lib/samspel.js'
test('composite Chipper corrections preserve clock and reconcile both progress snapshots',()=>{
 for(let count=2;count<=8;count++){
 const config={...teamChipperConfig(),participant_count:count,duration_seconds:600,targets:[{exercise_name:'Squat',target_reps:40}],participant_results:Array.from({length:count},(_,i)=>({slot:i+1,chipper_reps:[i<2?20:0]}))}
 const progress=teamChipperProgress(config,config.participant_results)
 const part={block_id:'chip',title:'Chipper',samspel:config,elapsed:200,completed:true,chipper_progress:progress}
 const summary={...part,id:'chip',format:'Chipper'}
 const log={score_rounds:9,result_data:{assignment_id:'pt',samspel_blocks:[part],block_summary:[summary]}}
 const draft=samspelCorrectionDraft(log),a=JSON.stringify(['chip',1]),b=JSON.stringify(['chip',2])
 assert.equal(samspelCorrectionFields(log).length,count)
 const changed={...draft,[a]:{'chipper-0':'21'},[b]:{'chipper-0':'19'}}
 for(const manual of [false,true]){
 const {patch}=samspelCorrectionPatch({...log,result_data:{...log.result_data,manual_entry:manual}},changed)
 assert.equal(patch.result_data.samspel_blocks[0].samspel.participant_results[0].chipper_reps[0],21)
 assert.equal(patch.result_data.block_summary[0].chipper_progress[0].reps,40)
 assert.equal(patch.result_data.samspel_blocks[0].elapsed,200)
 assert.equal(patch.result_data.assignment_id,'pt')
 assert.equal(patch.score_rounds,undefined)
 }
 assert.ok(samspelCorrectionPatch(log,{...draft,[a]:{'chipper-0':'19'}}).issue)
 assert.ok(samspelCorrectionPatch(log,{...draft,[a]:{'chipper-0':'21'}}).issue)
 assert.ok(samspelCorrectionPatch(log,{...draft,[a]:{'chipper-0':''}}).issue)
 for(const altered of [{elapsed:201},{chipper_progress:[]},{samspel:{...config,targets:[{exercise_name:'Squat',target_reps:41}]}}]){
 const conflict={...log,result_data:{...log.result_data,block_summary:[{...summary,...altered}]}}
 assert.equal(samspelCorrectionFields(conflict).length,0)
 assert.ok(samspelCorrectionPatch(conflict,draft).issue)
 }
 }
})

test('compact ACTA uses Del 0 for prep and stable letter sequence for work',()=>{
 assert.deepEqual(reportPartLabels([{warm:true},{format:'EMOM'},{format:'Intervall'}]),['0','A','B'])
 assert.deepEqual(reportPartLabels([{warm:true},{purpose:'prep'},{format:'Strength'}]),['0.1','0.2','A'])
})
test('Eber Donner summary uses four recorded sets, not two weight-only rows',()=>{
 const row={exercise_name:'Deadlift',workout_sets:[...Array.from({length:4},()=>({reps:5,load_kg:50})),{reps:null,load_kg:50},{reps:null,load_kg:50}]}
 const actual=compactExerciseResult(row)
 assert.equal(actual.text,'4 × 5 @ 50 kg')
 assert.equal(actual.sets,4)
 assert.equal(actual.reps,20)
 assert.equal(actual.volume,1000)
 const interval={format:'Intervall',rows:[{exercise_name:'Sumo Deadlift High Pull',workout_sets:[{load_kg:20,reps:null}]},{exercise_name:'Thruster',workout_sets:[{load_kg:20,reps:null}]}]}
 assert.equal(compactPartResult(interval),'SDHP · 20 kg / Thruster · 20 kg')
 assert.equal(compactExerciseResult(interval.rows[0]).sets,null)
 assert.equal(compactExerciseResult(interval.rows[0]).volume,null)
})
test('compact ACTA preserves measured zero AMRAP score and separates skipped results',()=>{
 assert.equal(compactPartResult({format:'AMRAP',score:{roundsCompleted:0,extra_reps:0}}),'0 rundar + 0 reps')
 assert.equal(compactExerciseResult({exercise_name:'Deadlift',workout_sets:[{reps:5,load_kg:50,flow_status:'skipped'}]}).text,'Ikkje registrert')
 const ui=read('../src/components/WorkoutDetail.jsx')
 assert.match(ui,/<summary className="acta-summary">/)
 assert.match(ui,/className="acta-aux"/)
 assert.match(ui,/reportPartLabels\(report.sections\)/)
 assert.match(ui,/historicalPRDisplay/)
 assert.match(ui,/Fullført med tilpassing/)
})

test('HANDGELENK after-entry keeps timer values and permits athlete-confirmed variants and sets',()=>{
 const component=read('../src/components/WorkoutDetail.jsx')
 assert.match(component,/canAfterEntry\?<button[^>]+onClick=\{\(\)=>beginEdit\('correction',true\)\}/)
 assert.match(component,/Fullfør resultatregistrering/)
 assert.match(component,/sequence=parseRoundReps\(draft\.reps\)/)
 assert.match(component,/sequence\.length\?sequence\[i\]:reps/)
 assert.match(component,/actualExerciseSnapshot\(ex,snapshot,choice,draft\.standard/)
 assert.match(component,/from\('workout_exercises'\)\.update\(\{exercise_id:change\.choice\.id/)
 assert.match(component,/completion_confirmed_by_athlete:true/)
 assert.match(component,/const patch=afterEntry\?\{note:/)
 assert.match(component,/if\(substitutions\.length\)patch\.result_data\.prescription_level='scaled'/)
})

import {wodHistoryResults,reportUsesRoundScore,reportPartTiming} from '../src/lib/workoutDetail.js'
test('after-entry AMRAP shows saved minutes beside the format without inventing recorded time',()=>{
 const parts=[{id:'a',format:'Strength',seconds:900},{id:'b',format:'AMRAP',seconds:480}]
 const summary={id:'b',format:'AMRAP',manual_entry:true,elapsed:0,completed:false,roundsCompleted:5,extra_reps:2}
 const log={format:'Samansett økt',result_data:{manual_entry:true,completed:true,elapsed_seconds:0,report_parts:parts,block_summary:[summary]}}
 const [strength,amrap]=buildWorkoutReport(log,parts).sections
 assert.deepEqual(reportPartTiming(amrap,true),{elapsed:'',amrapDuration:'8 min'})
 assert.deepEqual(reportPartTiming(strength,true),{elapsed:'',amrapDuration:''})
 assert.equal(compactPartResult(amrap),'5 rundar + 2 reps')
 assert.deepEqual(wodHistoryResults(log),[{id:'b',label:'Del B · AMRAP · 8 min',result:'5 rundar + 2 reps'}])
 assert.equal(summary.elapsed,0)
 assert.equal(log.result_data.elapsed_seconds,0)
})
test('actual time wins and a newer WOD, invalid plan or other format cannot supply historical AMRAP minutes',()=>{
 const p={format:'AMRAP',seconds:480}
 assert.deepEqual(reportPartTiming({...p,score:{elapsed:305,shortened:true}},true),{elapsed:'05:05',amrapDuration:''})
 assert.deepEqual(reportPartTiming(p,false),{elapsed:'',amrapDuration:''})
 for(const seconds of [null,0,-10,'bad',Infinity])assert.equal(reportPartTiming({...p,seconds},true).amrapDuration,'')
 for(const format of ['Strength','For Time','Ladder','Death By'])assert.deepEqual(reportPartTiming({format,seconds:480,score:{elapsed:0}},true),{elapsed:'',amrapDuration:''})
 assert.equal(reportPartTiming({...p,seconds:510},true).amrapDuration,'08:30')
 assert.equal(reportPartTiming({format:'Triplet',score:{combination_mode:'AMRAP',duration_seconds:600}},false).amrapDuration,'10 min')
 assert.equal(reportPartTiming({...p,warm:true},true).amrapDuration,'')
})

test('Ubøyelege Sturm history renders saved calories, AMRAP and max reps, never placeholder zero rounds',()=>{const log={score_rounds:5,score_reps:2,result_data:{report_parts:[{id:'w',warm:true},{id:'a',title:'Del A',format:'AMRAP'},{id:'b',title:'Del B',format:'AMRAP'},{id:'c',title:'Del C',format:'AMRAP'}],block_summary:[{id:'w',scoreMode:'none',roundsCompleted:0},{id:'a',scoreMode:'calories',roundsCompleted:0,extra_reps:0},{id:'b',scoreMode:'auto',roundsCompleted:5,extra_reps:2},{id:'c',scoreMode:'reps',roundsCompleted:0,extra_reps:0}],block_primary_results:[{block_id:'a',type:'calories',value:138,unit:'cal'},{block_id:'c',type:'reps',value:16,unit:'reps'}]}};assert.deepEqual(wodHistoryResults(log).map(r=>[r.id,r.result]),[['a','138 cal'],['b','5 rundar + 2 reps'],['c','16 reps']]);assert.equal(reportUsesRoundScore({format:'AMRAP',score:log.result_data.block_summary[1],main:log.result_data.block_primary_results[0]}),false);log.result_data.block_primary_results[0].value=null;assert.equal(wodHistoryResults(log)[0].result,'Ikkje registrert');assert.deepEqual(wodHistoryResults({score_calories:0}).map(r=>r.result),['0 cal']);assert.deepEqual(wodHistoryResults({score_rounds:5,score_reps:2}).map(r=>r.result),['5 rundar · 2 reps']);assert.deepEqual(wodHistoryResults({}),[]);assert.match(read('../src/components/WodCard.jsx'),/onClick=\{\(\)=>onOpenWorkout\(l\)\}/);assert.match(read('../src/components/WodLibrary.jsx'),/setExpanded\(null\);onOpenWorkout\(log,\(\)=>setExpanded\(id\)\)/);})

// Exercise the actual submit handler, not a duplicate of its logic. Fake the DB at the boundary.
test('individual composite correction saves historical block summary and set edits without lexical shadowing',async()=>{
 const component=read('../src/components/WorkoutDetail.jsx');const start=component.indexOf(' async function save(event){'),end=component.indexOf('  }finally{setSaving(false)}',start);assert.ok(start>=0&&end>start);const handler=component.slice(start,end+'  }finally{setSaving(false)}'.length)+'\n }';
 const writes=[],errors=[],saved=[];const data={completed:false,completion_status:'partial',block_summary:[{id:'a',completed:true,elapsed:100},{id:'b',completed:false,elapsed:80}],exercise_results:[{exercise_name:'Cluster',block_id:'b',sets:[{reps:3,load_kg:20,flow_status:'skipped',rir:1}]}]};const workout={id:'log',result_data:data};
 const ex={id:'ex',sort_order:1,exercise_name:'Cluster',workout_sets:[{id:'set',set_number:1,reps:3,load_kg:20,height_cm:null,time_seconds:null,time_text:null}]};
 const supabase={from(table){return {update(patch){const filters=[];writes.push({table,patch,filters});const q={eq(...pair){filters.push(pair);return q},select(){return q},async maybeSingle(){return {data:{id:'set'}}},async single(){return {data:{id:'log',...patch}}}};return q}}}};
 const ctx={removal:null,saving:false,setError:x=>{if(x)errors.push(x)},setNotice:()=>{},setSaving:()=>{},isSynchron:false,isSamspel:false,editMode:'correction',afterEntry:false,form:{title:'Destructio Gradualis',workout_date:'2026-12-07',note:'',system:[],score_unit:''},optionalNumber:x=>x==null||x===''?null:Number(x),exercises:[ex],setDrafts:{set:{reps:'4',load_kg:'20',height_cm:'',time_seconds:'',time_text:''}},initialSetValues:x=>x,mergeSavedExerciseCorrections,addedSets:{},variantDraft:{},confirmedParts:{},workout,data,memberId:'member',supabase,setEditing:()=>{},setEditMode:()=>{},onSaved:x=>saved.push(x)};
 const save=Function(...Object.keys(ctx),handler+'\nreturn save')(...Object.values(ctx));await save({preventDefault(){}});
 assert.deepEqual(errors,[]);assert.equal(writes.length,2);assert.equal(writes[0].table,'workout_sets');assert.deepEqual(writes[0].patch,{reps:4});assert.deepEqual(writes[0].filters,[['id','set'],['workout_exercise_id','ex']]);assert.equal(writes[1].table,'workout_logs');assert.deepEqual(writes[1].patch.result_data.block_summary,data.block_summary);assert.deepEqual(writes[1].patch.result_data.exercise_results[0].sets[0],{reps:4,load_kg:20,flow_status:'skipped',rir:1});assert.equal(writes[1].patch.result_data.completed,false);assert.equal(saved.length,1);assert.equal(data.exercise_results[0].sets[0].reps,3);
});

test('result corrections retain direct input and optional shared GG keypad',()=>{const ui=read('../src/components/WorkoutDetail.jsx'),pad=read('../src/components/ResultInputPad.jsx');assert.doesNotMatch(ui,/type="number"/);assert.match(ui,/ResultInputContext.Provider/);assert.match(ui,/inputPad.custom&&inputPad.active&&<ResultInputPad/);assert.match(ui,/onValueChange=\{value=>setField\(set.id,field,value\)\}/);assert.match(pad,/type="text" inputMode=\{pad\?\.custom\?\x27none\x27/);assert.match(pad,/\[custom,setCustom\]=useState\(false\)/);assert.match(ui,/floatingLabel=\{label\}/);assert.match(pad,/DnaKeyMatrix/);assert.match(pad,/flowNavigationIndex\(list,element,delta,same\)/);assert.match(pad,/flowAcceptValue\(e.target.value/);assert.match(pad,/getClientRects\(\).length>0/);assert.match(pad,/onValueChange\(value\)/)});

import {watchAfterEntryComplete} from '../src/lib/watchAfterEntry.js'
test('watch after-entry preserves the same row and never completes an absent planned result',async()=>{
 const component=read('../src/components/WorkoutDetail.jsx')
 const start=component.indexOf(' async function save(event){')
 const ending='  }finally{setSaving(false)}'
 const end=component.indexOf(ending,start)
 assert.ok(start>=0&&end>start)
 const handler=component.slice(start,end+ending.length)+'\n }'
 const memberId='member-fixture',logId='watch-log-fixture',sourceWodId='original-wod-fixture'
 const first={id:'a',completed:false,elapsed:100,roundsCompleted:1}
 const second={id:'b',completed:true,elapsed:80,roundsCompleted:2}
 const engine={blocks:[{id:'w',warmup_group:'warm',format:'For Time'},{id:'a',format:'AMRAP',transitionMode:'timed',transitionSeconds:25},{id:'b',format:'AMRAP'}]}
 const ex={id:'ex-a',exercise_name:'Air squat',workout_sets:[{id:'set',reps:5,load_kg:null,height_cm:null,time_seconds:null,time_text:null}]}
 async function saveFixture(rows){
  const data={source:'handgelenk',version:3,format:'Samansett økt',completed:false,completion_status:'incomplete',wod_engine:engine,block_summary:rows,
   exercise_results:[{block_id:'a',exercise_name:'Air squat',sets:[{reps:5,load_kg:null}]}]}
  const original=JSON.stringify(data)
  const workout={id:logId,source_wod_id:sourceWodId,format:data.format,result_data:data}
  const writes=[],errors=[],saved=[]
  const supabase={from(table){return {update(patch){const filters=[];writes.push({table,patch,filters});const q={eq(...args){filters.push(args);return q},select(){return q},async single(){return {data:{id:logId,...patch}}}};return q}}}}
  const ctx={watchAfterEntryComplete,removal:null,saving:false,setError:x=>{if(x)errors.push(x)},setNotice:()=>{},setSaving:()=>{},isSynchron:false,isSamspel:false,
   editMode:'correction',afterEntry:true,form:{title:'Testøkt',workout_date:'2026-12-08',note:'',system:[],score_unit:'m'},
   optionalNumber,exercises:[ex],setDrafts:{},initialSetValues:x=>x,mergeSavedExerciseCorrections,addedSets:{},variantDraft:{},confirmedParts:{a:true},
   workout,data,memberId,supabase,setEditing:()=>{},setEditMode:()=>{},onSaved:x=>saved.push(x)}
  await Function(...Object.keys(ctx),handler+'\nreturn save')(...Object.values(ctx))({preventDefault(){}})
  assert.deepEqual(errors,[])
  assert.equal(writes.length,1)
  assert.equal(writes[0].table,'workout_logs')
  assert.deepEqual(writes[0].filters,[['id',logId],['member_id',memberId]])
  assert.equal(saved[0].id,logId)
  assert.equal(workout.source_wod_id,sourceWodId)
  assert.equal('source_wod_id' in writes[0].patch,false)
  assert.equal(JSON.stringify(data),original)
  assert.equal(writes[0].patch.result_data.wod_engine,engine)
  return writes[0].patch.result_data
 }
 const missing=await saveFixture([first])
 assert.equal(missing.completed,false)
 assert.equal(missing.completion_status,'incomplete')
 assert.deepEqual(missing.block_summary.map(b=>b.id),['a'])
 assert.equal(missing.block_summary[0].completion_confirmed_by_athlete,true)
 const full=await saveFixture([first,second])
 assert.equal(full.completed,true)
 assert.equal(full.completion_status,'completed')
 assert.deepEqual(full.block_summary.map(b=>b.id),['a','b'])
})

test('watch completion requires exact unique result IDs; explicit prep is optional',()=>{
 const a={id:'a',completed:true},b={id:'b',completed:true}
 const format='Samansett økt'
 const receipt={source:'handgelenk',version:3,format,wod_engine:{blocks:[
  {id:'warm',flowPurpose:'prep'},{id:'a',transitionMode:'timed'},{id:'b'}
 ]}}
 const can=(rows,source=receipt)=>watchAfterEntryComplete(source,rows,format)
 assert.equal(can([a,b]),true)
 assert.equal(can([{id:'warm',completed:false},a,b]),true)
 assert.equal(can([a]),false)
 assert.equal(can([a,{...b,completed:false}]),false)
 assert.equal(can([a,a,b]),false)
 assert.equal(can([a,b,{id:'unplanned',completed:true}]),false)
 assert.equal(can([a,b],{...receipt,wod_engine:{blocks:[{id:'a'},{id:'a'},{id:'b'}]}}),false)
 assert.equal(can([a,b],{...receipt,wod_engine:null}),false)
 assert.equal(can([a,b],{...receipt,version:2}),false)
 assert.equal(can([{id:'warm',completed:true}],{...receipt,wod_engine:{blocks:[{id:'warm',warmup_group:'yes'}]}}),false)
 const single={source:'handgelenk',version:3,format:'For Time',wod_engine:null}
 assert.equal(watchAfterEntryComplete(single,[{id:'main',completed:true}],single.format),true)
 assert.equal(watchAfterEntryComplete(single,[{id:'main',completed:true},a],single.format),false)
 assert.equal(watchAfterEntryComplete(single,[{id:'legacy-unknown',completed:true}],single.format),false)
})

test('saved ACTA corrections update the exact sparse exercise slot and retain timer, skipped evidence and RIR',()=>{
 const data={block_summary:[{id:'a',elapsed:240},{id:'c',elapsed:141}],exercise_results:[
  {exercise_name:'Air squat',block_id:'a',sets:[{reps:5,flow_status:'skipped'}]},
  {exercise_name:'Step-up',block_id:'b',sets:[{reps:4}]},
  {exercise_name:'Box jump',block_id:'c',sets:[{set_number:3,reps:4,rir:2,flow_status:'skipped',height_cm:50},{set_number:1,reps:2,rir:0,height_cm:50}]},
 ]}
 const before=structuredClone(data)
 const exercises=[{id:'box',sort_order:3,exercise_name:'Box jump'},{id:'air',sort_order:1,exercise_name:'Air squat'}]
 const after=mergeSavedExerciseCorrections(data.exercise_results,exercises,[{exerciseId:'box',number:3,values:{height_cm:75}}],[],[])
 assert.deepEqual(after[0],data.exercise_results[0])
 assert.deepEqual(after[1],data.exercise_results[1])
 assert.equal(after[2].block_id,'c')
 assert.deepEqual(after[2].sets,[{set_number:1,reps:2,rir:0,height_cm:50},{set_number:3,reps:4,rir:2,flow_status:'skipped',height_cm:75}])
 assert.deepEqual(data,before)
})

test('first explicitly measured box height adds no invented repetitions to an empty saved exercise',()=>{
 const snapshot=[{exercise_name:'Box jump',block_id:'c',sets:[]}]
 const result=mergeSavedExerciseCorrections(snapshot,[{id:'box',sort_order:1,exercise_name:'Box jump'}],[],[
  {workout_exercise_id:'box',set_number:1,height_cm:60,reps:null,load_kg:null}
 ],[])
 assert.deepEqual(result,[{exercise_name:'Box jump',block_id:'c',sets:[{height_cm:60,reps:null,load_kg:null}]}])
 assert.deepEqual(snapshot[0].sets,[])
 // Save RPC omits all-null relational rows, but the historical snapshot keeps their ordinal and status.
 const emptyHistorical=[{...snapshot[0],sets:[{reps:null,height_cm:null,flow_status:'skipped'}]}]
 const corrected=mergeSavedExerciseCorrections(emptyHistorical,[{id:'box',sort_order:1,exercise_name:'Box jump'}],[],[
  {workout_exercise_id:'box',set_number:1,height_cm:60,reps:null}
 ],[])
 assert.deepEqual(corrected[0].sets,[{reps:null,height_cm:60,flow_status:'skipped'}])
 assert.throws(()=>mergeSavedExerciseCorrections([{...snapshot[0],sets:[{height_cm:75}]}],[{id:'box',sort_order:1,exercise_name:'Box jump'}],[],[
  {workout_exercise_id:'box',set_number:1,height_cm:60,reps:null}
 ],[]),/Ingen endringar vart sende/)
})

test('saved ACTA corrections refuse ambiguous exercise identity or mixed/duplicate set identities',()=>{
 const known={id:'x',sort_order:2,exercise_name:'Box jump'},edit=[{exerciseId:'x',number:1,values:{height_cm:60}}]
 const snapshots=sets=>[{exercise_name:'Box jump',block_id:'a',sets:[]},{exercise_name:'Box jump',block_id:'c',sets}]
 assert.throws(()=>mergeSavedExerciseCorrections(snapshots([]),[{...known,sort_order:null}],edit,[],[]),/Ingen endringar vart sende/)
 assert.throws(()=>mergeSavedExerciseCorrections(snapshots([{set_number:1},{set_number:1}]),[known],edit,[],[]),/Ingen endringar vart sende/)
 assert.throws(()=>mergeSavedExerciseCorrections(snapshots([{set_number:1},{reps:4}]),[known],edit,[],[]),/Ingen endringar vart sende/)
 assert.throws(()=>mergeSavedExerciseCorrections(snapshots([]),[{...known,exercise_name:'Burpee'}],edit,[],[]),/Ingen endringar vart sende/)
 assert.equal(mergeSavedExerciseCorrections(undefined,[known],edit,[],[]),undefined)
})

import {performedCorrectionRevision,isLaterCorrectionRevision,performedEmomCorrectionParts,performedEmomCorrectionPatch,performedEmomCorrectionReadback} from '../src/lib/workoutCorrections.js'
function savedEmomCorrectionFixture(custom=false){
 const emomSteps=[{name:'Power Clean',reps:1},{name:'Hang Clean',reps:1},{name:'Jerk',reps:1}]
 const recorded=number=>({id:'set-'+number,set_number:number,reps:1,load_kg:25})
 const exerciseRows=custom?[
  {id:'complex',sort_order:1,exercise_name:'Registrert trestegskompleks',workout_sets:[recorded(1),recorded(2),recorded(3)]}
 ]:[
  {id:'power',sort_order:1,exercise_name:'Power Clean',workout_sets:[recorded(1),recorded(2)]},
  {id:'hang',sort_order:2,exercise_name:'Hang Clean',workout_sets:[]},
  {id:'jerk',sort_order:3,exercise_name:'Jerk',workout_sets:[recorded(1)]}
 ]
 const box={id:'box',sort_order:exerciseRows.length+1,exercise_name:'Box jump',workout_sets:[{id:'box-set',set_number:1,reps:2,height_cm:60}]}
 const snapshotRows=exerciseRows.map(e=>({block_id:'a',exercise_name:e.exercise_name,sets:structuredClone(e.workout_sets),
  ...(custom?{is_complex:true,complex_family:'custom',complex_steps:emomSteps}:{}),
 }))
 return {id:'saved-composite',format:'Samansett økt',source_wod_id:'original',exercises:[...exerciseRows,box],result_data:{
  elapsed_seconds:341,split_seconds:[240],completed:false,completion_status:'incomplete',
  block_primary_results:[{block_id:'c',type:'time',value:101}],
  block_summary:[{id:'a',format:'EMOM',elapsed:240,roundsCompleted:2,completed:false},{id:'c',format:'For Time',elapsed:101,completed:false}],
  report_parts:[{id:'a',format:'EMOM',formatLabel:'E2MOM',title:'Testdel A',intervalSeconds:120,seconds:240,rounds:5,items:emomSteps},{id:'c',title:'Del C',format:'For Time'}],
  wod_program_snapshot:{format:'Samansett økt',source_wod_id:'original'},
  pr_victories:[{name:'Markløft',load_kg:50}],
  complex_results:custom?[{block_id:'a',name:exerciseRows[0].exercise_name,steps:emomSteps,attempts:3,completed:3,best_load_kg:25}]:[],
  exercise_results:[...snapshotRows,{block_id:'c',exercise_name:'Box jump',sets:[{reps:2,height_cm:60}]}],
 }}
}
test('ACTA records an explicit performed E2MOM complex without changing three sets, 240s or the original WOD',()=>{
 for(const custom of [false,true]){
  const log=savedEmomCorrectionFixture(custom),before=structuredClone(log)
  const [part]=performedEmomCorrectionParts(log)
  assert.deepEqual([part.id,part.intervalSeconds,part.elapsed,part.measuredSets],['a',120,240,3])
  const steps=part.choices.map(option=>({choice:option.id,reps:'1'}))
  assert.ok(performedEmomCorrectionPatch(log,{blockId:'a',steps}).issue)
  const correction=performedEmomCorrectionPatch(log,{blockId:'a',steps,confirmed:true})
  assert.deepEqual(Object.keys(correction.patch),['result_data'])
  const {performed_emom_corrections,...unchanged}=correction.patch.result_data
  assert.deepEqual(unchanged,before.result_data);assert.deepEqual(log,before)
  const reread={...log,result_data:correction.patch.result_data}
  assert.deepEqual(performedEmomCorrectionReadback(reread)[0].steps.map(s=>[s.exercise_name,s.reps]),[
   ['Power Clean',1],['Hang Clean',1],['Jerk',1]])
  // PostgreSQL JSONB may return keys in a different order.
  const old=reread.result_data.performed_emom_corrections.parts[0]
  old.steps=old.steps.map(step=>Object.fromEntries(Object.entries(step).reverse()))
  assert.deepEqual(performedEmomCorrectionPatch(reread,{blockId:'a',steps,confirmed:true}),{unchanged:true})
  const reordered=performedEmomCorrectionPatch(reread,{blockId:'a',steps:[steps[1],steps[0],steps[2]],confirmed:true})
  assert.equal(reordered.patch.result_data.performed_emom_corrections.parts.length,1)
  assert.equal(reordered.patch.result_data.performed_emom_corrections.parts[0].steps[0].exercise_name,'Hang Clean')
 }
})
test('ACTA refuses ambiguous historical identity, impossible doses, missing actual evidence or team data',()=>{
 const log=savedEmomCorrectionFixture(),[p]=performedEmomCorrectionParts(log)
 const steps=p.choices.map(c=>({choice:c.id,reps:1}))
 const draft={blockId:'a',steps,confirmed:true}
 for(const change of [
  x=>x.exercises[0].sort_order=2,
  x=>x.exercises[0].exercise_name='A different movement',
  x=>x.exercises[0].id=x.exercises[1].id,
  x=>x.result_data.report_parts.push({...x.result_data.report_parts[0]}),
  x=>x.result_data.block_summary.push({...x.result_data.block_summary[0]}),
  x=>x.result_data.block_summary[0].elapsed=0,
  x=>x.result_data.block_summary[0].format='E3MOM',
  x=>x.result_data.participation_verified='team',
  x=>x.exercises.slice(0,3).forEach(e=>e.workout_sets=[]),
  x=>x.result_data.performed_emom_corrections={version:99,parts:[]},
 ]){
  const candidate=structuredClone(log);change(candidate)
  assert.ok(performedEmomCorrectionPatch(candidate,draft).issue)
 }
 for(const reps of ['',-1,'1.5',0,10000]){
  assert.ok(performedEmomCorrectionPatch(log,{...draft,steps:[{...steps[0],reps},steps[1]]}).issue)
 }
 assert.ok(performedEmomCorrectionPatch(log,{...draft,steps:[steps[0],steps[0]]}).issue)
 assert.ok(performedEmomCorrectionPatch(log,{...draft,steps:[steps[0],{choice:'unknown exercise',reps:1}]}).issue)
 const corrected=performedEmomCorrectionPatch(log,draft)
 const withCorrection={...log,result_data:corrected.patch.result_data}
 withCorrection.exercises[0].exercise_name='Unmatched movement'
 assert.deepEqual(performedEmomCorrectionReadback(withCorrection),[])
})

test('performed ACTA correction requires a valid owner and preserves exact server stamp microseconds',()=>{
 const token='2026-12-09T12:00:00.123456+00:00'
 assert.equal(performedCorrectionRevision({member_id:'member',updated_at:token},'member'),token)
 assert.equal(performedCorrectionRevision({member_id:'other',updated_at:token},'member'),null)
 assert.equal(performedCorrectionRevision({updated_at:token},null),null)
 for(const updated_at of [null,'',0,'infinity','2026-12-09','2026-12-09T12:00:00.123456','2026-13-09T12:00:00.123456+00:00','2026-12-09T12:00:00.1234568+00:00']){
  assert.equal(performedCorrectionRevision({member_id:'member',updated_at},'member'),null)
 }
 assert.equal(isLaterCorrectionRevision('2026-12-09T12:00:00.123457+00:00',token),true)
 assert.equal(isLaterCorrectionRevision('2026-12-09T14:00:00.123457+02:00',token),true)
 assert.equal(isLaterCorrectionRevision('2026-12-09T12:00:00.123455+00:00',token),false)
 assert.equal(isLaterCorrectionRevision('2026-12-09T14:00:00.123456+02:00',token),false)
 assert.equal(isLaterCorrectionRevision(null,token),false)
 const ui=read('../src/components/WorkoutDetail.jsx'),app=read('../src/App.jsx')
 const save=ui.slice(ui.indexOf("if(editMode==='performed'){"),ui.indexOf("if(editMode==='team'){",ui.indexOf("if(editMode==='performed'){")))
 assert.match(save,/\.eq\('id',workout\.id\)\.eq\('member_id',memberId\)\.eq\('updated_at',performedBasis\.updatedAt\)/)
 assert.doesNotMatch(save,/\.eq\('result_data'/)
 assert.match(app,/select\('id,member_id,updated_at,title,source_wod_id,[^']+'\)\.eq\('id',log\.id\)\.eq\('member_id',session\.user\.id\)/)
})

test('compact load readback distinguishes recorded and derived volume',()=>{
 const row=(exercise_name,...workout_sets)=>({exercise_name,workout_sets})
 assert.deepEqual(compactExerciseLoad(row('Deadlift',{reps:10,load_kg:35},{reps:10,load_kg:40})),[{value:750,unit:'kg volum',calculated:false}])
 assert.deepEqual(compactExerciseLoad(row('Deadlift',{load_kg:40}),20),[{value:800,unit:'kg volum',calculated:true}])
 assert.deepEqual(compactExerciseLoad(row('Deadlift',{load_kg:35},{load_kg:40}),20),[])
 assert.deepEqual(compactExerciseLoad(row('Deadlift',{reps:10,load_kg:40},{reps:10})),[])
 assert.deepEqual(compactExerciseLoad(row('Box step-up',{reps:20,height_cm:50})),[{value:10,unit:'m nominell oppstiging',calculated:false}])
 assert.deepEqual(compactExerciseLoad(row('Box jump over',{reps:20,height_cm:50})),[])
})

import {exerciseDisplayLabel} from '../src/lib/exerciseDisplayName.js'
test('legacy barbell lunge labels preserve rack and direction without changing movement identity',()=>{
 assert.equal(exerciseDisplayLabel('BR Reverse Lunge'),'Barbell Lunges · Bakre rack · steg bakover')
 assert.equal(exerciseDisplayLabel('Front Rack Reverse Lunges'),'Barbell Lunges · Fremre rack · steg bakover')
 assert.equal(exerciseDisplayLabel('Barbell Reverse Lunge'),'Barbell Lunges · Steg bakover')
 assert.equal(exerciseDisplayLabel('Barbell Lunge'),'Barbell Lunges')
 for(const name of ['Walking lunge','Dumbbell Reverse Lunge','Reverse Lunge','Deadlift'])assert.equal(exerciseDisplayLabel(name),name)
 assert.notEqual(exerciseDisplayLabel('Back Rack Lunge'),exerciseDisplayLabel('Front Rack Lunge'))
})

import {deathByConfirmedTotals} from '../src/lib/workoutDetail.js'
test('Death By sums the arithmetic progression of saved confirmed rounds only',()=>{
 const item={exercise_name:'Wall Ball Shot'},part={id:'b',format:'Death By',items:[item]}
 const score={roundsCompleted:3,death_by_failed_round:4,extra_reps:5,elapsed:180}
 assert.deepEqual(deathByConfirmedTotals(part,score,{start:6,step:6}),[{name:'Wall Ball Shot',reps:36}])
 assert.deepEqual(deathByConfirmedTotals(part,{roundsCompleted:0},{start:6,step:6}),[{name:'Wall Ball Shot',reps:0}])
 assert.equal(deathByConfirmedTotals(part,score,null),null)
 assert.equal(deathByConfirmedTotals(part,{elapsed:180},{start:6,step:6}),null)
 assert.equal(deathByConfirmedTotals({...part,items:[item,item]},score,{start:6,step:6}),null)
 const log={format:'Samansett økt',result_data:{report_parts:[part],block_summary:[{id:'b',...score}],wod_program_snapshot:{version:1,blocks:[{...part,ladderStart:6,ladderStep:6}]}},exercises:[{exercise_name:'Wall Ball Shot',workout_sets:[{load_kg:9}]}]}
 const r=buildWorkoutReport(log,[part]);assert.deepEqual(r.sections[0].deathByTotals,[{name:'Wall Ball Shot',reps:36}]);assert.equal(compactPartResult(r.sections[0]),'3 rundar · 36 reps');assert.equal(r.showOverall,false)
 assert.deepEqual(compactExerciseLoad(log.exercises[0],36),[{value:324,unit:'kg volum',calculated:true}])
 assert.equal(wodHistoryResults(log)[0].result,'3 rundar · 36 reps')
 assert.equal(buildWorkoutReport({...log,result_data:{...log.result_data,wod_program_snapshot:null}},[part]).sections[0].deathByTotals,null)
})

test('mixed format report never promotes unrelated round and extra-rep placeholders',()=>{
 const ui=read('../src/components/WorkoutDetail.jsx')
 assert.match(ui,/const relevantRoundScore=workout\.format!=='Samansett økt'&&/)
 assert.match(ui,/report\.sections\.filter\(p=>!p\.warm&&p\.purpose!=='prep'\)\.length<=1/)
 const parts=[{id:'a',format:'EMOM',items:[]},{id:'b',format:'Death By',items:[{exercise_name:'Wall Ball Shot'}]}]
 const log={format:'Samansett økt',score_rounds:0,score_reps:0,result_data:{report_parts:parts,block_summary:[{id:'a',roundsCompleted:8},{id:'b',roundsCompleted:3}]}}
 assert.equal(buildWorkoutReport(log,parts).showOverall,false)
})

test('ACTA offers performed complex correction for eligible composite logs with primary or complex results',()=>{
 const ui=read('../src/components/WorkoutDetail.jsx')
 assert.match(ui,/\{!!performedParts\.length&&<button type="button" onClick=\{beginPerformed\}/)
 assert.match(ui,/const performedParts=performedRevision\?performedEmomCorrectionParts\(workout\):\[\]/)
 for(const custom of [false,true]){
  const log=savedEmomCorrectionFixture(custom)
  assert.ok(log.result_data.block_primary_results.length)
  const [part]=performedEmomCorrectionParts(log)
  assert.equal(part.id,'a')
  const correction=performedEmomCorrectionPatch(log,{blockId:part.id,steps:part.choices.map(c=>({choice:c.id,reps:1})),confirmed:true})
  assert.deepEqual(correction.patch.result_data.block_primary_results,log.result_data.block_primary_results)
  assert.deepEqual(correction.patch.result_data.complex_results,log.result_data.complex_results)
  assert.deepEqual(correction.patch.result_data.block_summary,log.result_data.block_summary)
 }
})

test('Death By manual correction includes explicitly recorded partial round, not legacy placeholder',()=>{const part={id:'b',format:'Death By',items:[{exercise_name:'Wall Ball Shot'}]},ladder={start:5,step:5};assert.deepEqual(deathByConfirmedTotals(part,{roundsCompleted:3,death_by_extra_reps:11},ladder),[{name:'Wall Ball Shot',reps:41}]);assert.deepEqual(deathByConfirmedTotals(part,{roundsCompleted:3,manual_score_correction:{extra_reps:11}},ladder),[{name:'Wall Ball Shot',reps:41}]);assert.equal(deathByConfirmedTotals(part,{roundsCompleted:3,death_by_extra_reps:20},ladder),null);assert.deepEqual(deathByConfirmedTotals(part,{roundsCompleted:3,extra_reps:11},ladder),[{name:'Wall Ball Shot',reps:30}])})

import {suggestedCompletedRoundSets} from '../src/lib/workoutCorrections.js'
test('clock DT round evidence recovers a missing ordinal without replacing weight or reading current WOD',()=>{
 const exercise={id:'e',exercise_id:'clean',exercise_name:'Hang Power Clean',sort_order:1,workout_sets:[2,3,4,5].map(set_number=>({set_number,reps:9,load_kg:30}))}
 const workout={format:'Samansett økt',result_data:{source:'handgelenk',participation_verified:'individual',prescription_level:'rx',exercise_results:[{block_id:'b',exercise_name:exercise.exercise_name,sets:exercise.workout_sets}],block_summary:[{id:'b',completed:true,roundsCompleted:5}],wod_engine:{participation:'individual',blocks:[{id:'b',format:'For Time',rounds:'5',items:[{exercise_id:'clean',exercise_name:exercise.exercise_name,levels:{rx:{reps:'9-9-9-9-9'}},side_mode:'none'}]}]}}}
 assert.deepEqual(suggestedCompletedRoundSets(workout,[exercise],exercise),[{set_number:1,reps:9}]);assert.equal(exercise.workout_sets.length,4)
 const incomplete={...workout,result_data:{...workout.result_data,block_summary:[{id:'b',completed:false,roundsCompleted:4}]}};assert.equal(suggestedCompletedRoundSets(incomplete,[exercise],exercise),null)
})


import {sharedBuyInReceipt,personalBuyInPatch} from '../src/lib/watchAfterEntry.js'
test('shared Buy-in personal distance never overwrites team distance, score, time or unknown evidence',()=>{
 const data={source:'handgelenk',participation_verified:'partner',team_score:true,score_scope:'team',elapsed_seconds:1500,block_summary:[{id:'a',completed:true}],buy_in:{block_id:'a',planned_team_meters:880,team_meters:880,personal_meters:null}}
 const copy=JSON.stringify(data)
 assert.equal(sharedBuyInReceipt(data).personal_meters,null)
 for(const [input,value] of [['440',440],['418,5',418.5],['0',0],['',null]]){
  assert.deepEqual(personalBuyInPatch(data,input),{result_data:{...data,buy_in:{...data.buy_in,personal_meters:value}}})
 }
 assert.equal(JSON.stringify(data),copy)
 for(const input of ['-1','881','NaN','Infinity','0x10','1e2'])assert.throws(()=>personalBuyInPatch(data,input))
 assert.equal(sharedBuyInReceipt({...data,participation_verified:'individual'}),null)
 assert.equal(sharedBuyInReceipt({...data,buy_in:{...data.buy_in,team_meters:300}}),null)
 const partial={...data,buy_in:{...data.buy_in,team_meters:null}}
 assert.equal(personalBuyInPatch(partial,'220').result_data.buy_in.team_meters,null)
})

test('round breakdown requires explicit matching round data and retains the measured total',async()=>{
 const {roundSummary,roundMeasure}=await import('../src/lib/roundSummary.js')
 const row={exercise_name:'Row',measurement_rounds:3,per_round_value:400,row_value:1200,row_unit:'m'}
 const reps={exercise_name:'Squat',measurement_rounds:3,sets:Array(3).fill({reps:10,load_kg:5})}
 const summary=roundSummary([row,reps])
 assert.deepEqual(summary.columns[0].values,['400 m','400 m','400 m'])
 assert.equal(summary.columns[1].total,'30 rep')
 assert.equal(summary.volume,150)
 assert.equal(roundMeasure({...row,row_value:400}),null)
 assert.equal(roundSummary([{meters:1200},reps]),null)
 assert.equal(roundSummary([row,{...reps,block_id:'other'}]),null)
})
