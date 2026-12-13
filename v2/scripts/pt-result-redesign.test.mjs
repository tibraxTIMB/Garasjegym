import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ptPartCompletion,ptIsAmrapPart,ptPartScore,ptRoundSplits,ptReviewHighlights,ptPrescribedWorkContext} from '../src/lib/ptWodReview.js'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')

test('nine-minute E3MOM manually stopped at 7:36 can mean work done, not a failed WOD',()=>{
 const partial={format:'E3MOM',duration_seconds:540,elapsed:456,completed:true,phase:'FULLFØRT'}
 assert.equal(ptPartCompletion(partial).kind,'manual')
 assert.equal(ptPartCompletion(partial).label,'Manuelt vidare')
 assert.match(ptPartCompletion(partial).detail,/7:36/)
 assert.match(ptPartCompletion(partial).detail,/9:00/)
 assert.match(ptPartCompletion(partial).detail,/siste arbeidssett/)
 assert.equal(ptPartCompletion({...partial,phase:'PÅGÅR'}).kind,'early')
 assert.equal(ptPartCompletion({...partial,elapsed:540}).kind,'done')
 assert.equal(ptPartCompletion({...partial,completed:false}).kind,'unknown')
 assert.equal(ptPartCompletion({...partial,time_cap_reached:true}).kind,'timed')
})

test('composite AMRAP highlights and round times stay scoped to the relevant part',()=>{
 const result={format:'Samansett økt',result_data:{elapsed_seconds:936,split_seconds:[999],block_summary:[
  {id:'a',title:'Del A',format:'E3MOM',elapsed:456,duration_seconds:540,completed:true,laps:[]},
  {id:'b',title:'Del B',format:'AMRAP',elapsed:480,duration_seconds:480,roundsCompleted:2,extra_reps:20,completed:true,laps:[96,143]}
 ]}}
 const parts=result.result_data.block_summary
 assert.equal(ptIsAmrapPart(parts[0]),false)
 assert.equal(ptIsAmrapPart(parts[1]),true)
 assert.equal(ptPartScore(parts[1]),'2 rundar + 20 reps')
 assert.deepEqual(ptRoundSplits(result,parts[0]),[])
 assert.deepEqual(ptRoundSplits(result,parts[1]),[96,143])
 assert.deepEqual(ptReviewHighlights(result).map(x=>x.value),['15:36','2 rundar + 20 reps'])
 assert.equal(ptPartCompletion(parts[1]).kind,'done')
})

test('missing round times and exercise measurements are never inferred',()=>{
 assert.deepEqual(ptRoundSplits({result_data:{split_seconds:[90]}},{laps:[]}),[])
 assert.deepEqual(ptRoundSplits({result_data:{}},{laps:[null,-1,'',100]}),[100])
 const screen=read('../src/components/PTWodReview.jsx')
 assert.match(screen,/Rundetider er ikkje registrerte/)
 assert.match(screen,/er WOD-oppsettet utgangspunktet/)
 assert.match(screen,/Ingen separate settmålingar/)
 assert.match(screen,/Registrert · sett/)
 assert.doesNotMatch(screen,/reps ikkje registrerte/)
 assert.doesNotMatch(screen,/\.from\('workout_logs'\)/)
})

test('mobile-first review puts outcome and feedback before optional details',()=>{
 const screen=read('../src/components/PTWodReview.jsx')
 const css=read('../src/components/pt-client-followup.css')
 assert.ok(screen.indexOf('ptreview-metrics')<screen.indexOf('ptreview-blocks'))
 assert.ok(screen.indexOf('ptreview-metrics')<screen.indexOf('ptreview-next-action'))
 assert.ok(screen.indexOf('ptreview-next-action')<screen.indexOf('ptreview-evidence'))
 assert.match(screen,/Skriv minst 5 teikn for å kunna senda/)
 assert.match(screen,/ptreview-feedback-panel/)
 assert.match(screen,/Gje tilbakemelding/)
 assert.match(screen,/<details className="ptreview-disclosure"/)
 assert.doesNotMatch(screen,/defaultOpen/)
 assert.match(screen,/Kladd · ikkje sendt/)
 assert.match(screen,/history-pending/)
 assert.match(screen,/ptreview-dose/)
 assert.match(screen,/ptreview-client-rank/)
 assert.match(css,/ptreview-disclosure>summary/)
 assert.match(css,/@media\(max-width:600px\)/)
})

test('selecting a PT result shows it alone instead of unrelated next-step blocks',()=>{
 const parent=read('../src/components/PTStudio.jsx')
 const list=read('../src/components/PTClientWods.jsx')
 assert.match(parent,/setFocusedPtReview\(key\);setTab\('wodar'\)/)
 assert.match(parent,/clientRank=\{selectedRank\}/)
 assert.match(list,/ptfollow-fullreview/)
 assert.match(parent,/initialReview=\{focusedPtReview\}/)
 assert.match(list,/onReviewClosed/)
 assert.match(list,/clientRank=\{clientRank\}/)
 assert.match(list,/row.member_id===clientId/)
 assert.doesNotMatch(list,/\.from\('workout_logs'\)/)
})

test('prescribed AMRAP and E3MOM movements count as WOD work unless athlete reported a deviation',()=>{
 const schema={composite_blocks:[{id:'a',format:'E3MOM',emomIntervalSeconds:180,minutes:9}],
  items:[
   {block_id:'a',exercise_name:'Strict press',reps:5,levels:{rx:{reps:'5'}}},
   {block_id:'b',exercise_name:'Burpee Over Dumbbell',reps:4,levels:{rx:{reps:'4'}}}
  ]}
 const base={format:'Samansett økt',result_data:{prescription_level:'rx',completed:true,block_summary:[
  {id:'a',format:'E3MOM',duration_seconds:540,elapsed:456,completed:true,phase:'FULLFØRT'},
  {id:'b',format:'AMRAP',duration_seconds:480,elapsed:480,completed:true}
 ]}}
 const press={block_id:'a',exercise_name:'Strict press',sets:[{load_kg:7.5,reps:null}]}
 const pressContext=ptPrescribedWorkContext(base,schema,press)
 assert.equal(pressContext.kind,'assumed')
 assert.match(pressContext.text,/3 planlagde intervall × 5 reps/)
 assert.match(pressContext.text,/ikkje ei måling/)
 const burpee={block_id:'b',exercise_name:'Burpee Over Dumbbell',sets:[{reps:null,load_kg:null}]}
 assert.equal(ptPrescribedWorkContext(base,schema,burpee).kind,'assumed')
 assert.match(ptPrescribedWorkContext(base,schema,burpee).text,/AMRAP/)
 assert.equal(ptPrescribedWorkContext(base,schema,{...press,sets:[{reps:4}]}).kind,'deviation')
 const incomplete={...base,result_data:{...base.result_data,block_summary:[{...base.result_data.block_summary[0],completed:false},base.result_data.block_summary[1]]}}
 assert.equal(ptPrescribedWorkContext(incomplete,schema,press).kind,'unconfirmed')
 // Derivation is read-only: neither the original result nor its sparse set receives invented reps.
 assert.equal(press.sets[0].reps,null)
 assert.equal(base.result_data.block_summary[0].elapsed,456)
})

test('EMOM prescription follows saved minute slots and standalone rotation',()=>{
 const multi={format:'EMOM',result_data:{completed:true,prescription_level:'rx'}}
 const schema={duration_seconds:600,interval:{work_every_seconds:60},items:[
  {exercise_name:'Strict press',reps:5,levels:{rx:{reps:'5'}}},
  {exercise_name:'Push Press',reps:3,levels:{rx:{reps:'3'}}}
 ]}
 assert.match(ptPrescribedWorkContext(multi,schema,{exercise_name:'Strict press',sets:[]}).text,/5 planlagde intervall × 5 reps/)
 assert.match(ptPrescribedWorkContext(multi,schema,{exercise_name:'Push Press',sets:[]}).text,/5 planlagde intervall × 3 reps/)
 const specific={...schema,items:[{...schema.items[0],minute_slot:'1, 4, 7'},schema.items[1]]}
 assert.match(ptPrescribedWorkContext(multi,specific,{exercise_name:'Strict press',sets:[]}).text,/3 planlagde intervall × 5 reps/)
})

import {ptTeamResult,ptTeamSummary,ptResultSummary} from '../src/lib/ptWodReview.js'
test('PT Samspel review keeps team evidence separate from individual prescription',()=>{
 const s={version:2,mode:'parallel_round_swap',main_track:'chipper',participant_count:2,switch_rule:'fixed',individual_scores:true,targets:[{exercise_name:'Squat',target_reps:10}],participant_results:[{slot:1,chipper_reps:[3]},{slot:2,chipper_reps:[6]}]}
 const log={format:'Chipper',score_load_kg:99,score_time_seconds:120,result_data:{samspel:s,participation_verified:'individual',completed:false,elapsed_seconds:120}}
 assert.equal(ptTeamResult(log),true)
 assert.equal(ptTeamSummary(log).find(x=>x.label==='Felles øvingsmål').value,'0 / 1')
 assert.equal(ptResultSummary(log).some(x=>x.label==='Tungaste løft'),false)
 assert.equal(ptReviewHighlights(log).find(x=>x.label==='Status').value,'Delvis / ikkje stadfesta')
 assert.equal(ptPrescribedWorkContext({...log,format:'EMOM'},{items:[{exercise_name:'Squat',reps:5}]},{exercise_name:'Squat',sets:[]}).kind,'unconfirmed')
 assert.equal(ptTeamResult({result_data:{wod_engine:{participation:'partner'}}}),true)
 assert.equal(ptTeamResult({result_data:{wod_engine:{participation:'individual'}}}),false)
})

import {ptSessionMuscleItems} from '../src/lib/ptWodReview.js'
test('team muscle profile uses saved exercise names without attributing individual work',()=>{
 const result={result_data:{participation_verified:'team',exercise_results:[{exercise_name:'Wall Ball',sets:[]}],samspel:{targets:[{exercise_name:'Row',target_reps:2000},{exercise_name:'Wall Ball'}]}}}
 assert.deepEqual(ptSessionMuscleItems(result).map(x=>x.exercise_name),['Wall Ball','Row'])
 assert.equal(result.result_data.exercise_results[0].sets.length,0)
 assert.deepEqual(ptSessionMuscleItems(null),[])
 assert.deepEqual(ptSessionMuscleItems({result_data:{samspel_blocks:[{samspel:{targets:[{exercise_name:'Squat'}]}}]}}).map(x=>x.exercise_name),['Squat'])
 const screen=read('../src/components/PTWodReview.jsx')
 assert.doesNotMatch(screen,/WOD-lista|Lagresultat · ikkje grunnlag/)
 assert.match(screen,/planned compact/)
 assert.match(screen,/individualMuscle/)
 const prep=read('../src/components/PTPreparation.jsx'),inventory=read('../src/components/GarageInventory.jsx')
 assert.doesNotMatch(prep,/InventoryNotes|EquipmentPreparation|Lastmeister/)
 assert.match(inventory,/\{row.notes\}/)
})

import {recordedTeamChipperProgress} from '../src/lib/ptWodReview.js'
test('saved shared totals are used without assigning reps to individual athletes',()=>{
 const targets=[{exercise_name:'Row',target_reps:1000,unit:'m'},{exercise_name:'Box Step-up',target_reps:50,unit:'reps'}]
 const s={version:2,mode:'parallel_round_swap',main_track:'chipper',participant_count:2,switch_rule:'fixed',individual_scores:true,team_totals_only:true,targets,team_totals:targets.map(t=>({...t,reps:t.target_reps}))}
 const log={format:'Chipper',score_time_seconds:1487,result_data:{samspel:s,completed:true}}
 assert.equal(ptTeamSummary(log).find(x=>x.label==='Felles øvingsmål').value,'2 / 2')
 assert.equal(ptTeamSummary(log).find(x=>x.label==='Medgått tid').value,'24:47')
 assert.equal(recordedTeamChipperProgress({...s,team_totals:undefined}),null)
 assert.equal(recordedTeamChipperProgress({...s,team_totals:[{...s.team_totals[0],reps:null},s.team_totals[1]]}),null)
 assert.equal(ptTeamResult({result_data:{synchron_result:{version:1}}}),true)
 assert.equal(ptSessionMuscleItems({result_data:{report_parts:[{items:targets}]}}).length,2)
})

test('replay uses current published source and opens new session entry with selected client',()=>{
 const client=read('../src/components/PTClientWods.jsx'),entry=read('../src/components/LibraryTrainingEntry.jsx'),review=read('../src/components/PTWodReview.jsx')
 assert.match(client,/wods\.find\(w=>w\.id===sourceId&&!w\.is_archived&&w\.is_published===true\)/)
 assert.match(client,/initialMemberId=\{clientId\}/)
 assert.match(entry,/Tidlegare resultat og tildelingar blir ikkje endra/)
 assert.match(review,/onClick=\{onReplayPlan\}/)
})
