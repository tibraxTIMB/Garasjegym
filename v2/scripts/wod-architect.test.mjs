import test from 'node:test'
import assert from 'node:assert/strict'
import {architectCardItem,architectDose,architectSections,architectDoseIssue,hydrateArchitectLevels} from '../src/lib/wodArchitect.js'
import {cardDose,cardParts} from '../src/lib/wodCard.js'
import {flowReporting} from '../src/lib/workoutFlow.js'
import {readFileSync} from 'node:fs'
test('builder dose and persisted card use the same format for strength',()=>{
 const row={key:'x',name:'Markløft',blockId:'b',levels:{rx:{sets:'3',reps:'5',loadMode:'rir',rirRange:'4–6'}}}
 assert.equal(architectDose(row),'3 × 5 · RIR 4–6')
 assert.equal(architectDose(row),cardDose(architectCardItem(row),'rx',true))
})
test('ordinary movements with empty complex steps remain ordinary and can use time instead of reps',()=>{
 const row={name:'Dead bug',is_complex:false,complex_steps:[],levels:{rx:{reps:'8'}}}
 assert.equal(architectCardItem(row).is_complex,false)
 assert.equal(architectDoseIssue(row),null)
 assert.equal(architectDoseIssue({name:'Hold',levels:{rx:{reps:'',durationSeconds:'45'}}},{metric:'time'}),null)
 assert.match(architectDoseIssue({name:'Hold',levels:{rx:{reps:''}}},{metric:'time'}),/varigheit/)
})
test('interval max reps does not require a prescribed fixed rep target',()=>{
 const row={name:'Thruster',repsMode:'amrap',levels:{rx:{reps:''}}}
 assert.equal(architectDoseIssue(row,{timed:true}),null)
 assert.match(architectDose(row),/Maks reps/)
})
test('section ordering and reporting follow shared Flow and card semantics',()=>{
 const blocks=[{id:'a',title:'Oppvarming',format:'Eigen økt',minutes:8,flowPurpose:'prep'},{id:'b',title:'AMRAP',format:'AMRAP',minutes:8,flowPurpose:'perform'}]
 const items=[{name:'Bird dog',blockId:'a'},{name:'Thruster',blockId:'b'}]
 const live=architectSections(blocks,items,{composite:true})
 const saved=cardParts({format:'Samansett økt',timer_settings:{workout_schema:{composite_blocks:blocks,items:items.map(architectCardItem)}}})
 assert.deepEqual(live.map(p=>p.id),saved.map(p=>p.id))
 assert.deepEqual(live.map(p=>p.reporting),saved.map(p=>p.reporting))
 assert.equal(live[0].reporting,'done')
 assert.equal(live[1].reporting,flowReporting(blocks[1]))
})
test('legacy set prescription hydrates without guessing a complex or losing load',()=>{
 const d=hydrateArchitectLevels({sets:[{reps:5,load_mode:'kg',load_kg:30},{reps:5,load_mode:'kg',load_kg:30}]},{rx:{reps:'',sets:'',loadMode:'none'}})
 assert.equal(d.rx.reps,'5');assert.equal(d.rx.sets,'2');assert.equal(d.rx.loadKg,'30')
})
test('PT copy is private, scoped and preserves original WOD and program title',()=>{
 const studio=readFileSync(new URL('../src/components/PTStudio.jsx',import.meta.url),'utf8')
 assert.match(studio,/copyMode planContext=\{planEditor\}/)
 assert.match(studio,/ctx\.clientId!==clientId/)
 assert.match(studio,/eq\('wod_id',ctx\.wodId\)\.eq\('status','planned'\)/)
 assert.match(studio,/is_published:false/)
 assert.match(studio,/update\(\{wod_id:draftId,workout_snapshot:snapshot\}\)/)
})

import {samspelConfig,samspelIssue,samspelRoles,samspelScoring,samspelResultIssue} from '../src/lib/samspel.js'
const parallel={version:1,mode:'parallel_round_swap',task:'row',metric:'distance'}
test('Samspel uses the same AMRAP clock and round count for role rotation and undo',()=>{
 assert.deepEqual(samspelRoles(parallel,0),['Romaskin','AMRAP'])
 assert.deepEqual(samspelRoles(parallel,1),['AMRAP','Romaskin'])
 assert.deepEqual(samspelRoles(parallel,2),['Romaskin','AMRAP'])
 assert.deepEqual(samspelRoles(parallel,1),['AMRAP','Romaskin'])
 assert.deepEqual(samspelScoring(parallel,{}),{type:'multi',fields:['rounds_reps','distance']})
 assert.equal(samspelConfig({}),null)
 assert.deepEqual(samspelConfig({samspel:parallel}),parallel)
})
test('unsupported combinations and incomplete results have actionable errors',()=>{
 assert.equal(samspelIssue(parallel,{format:'AMRAP',participation:'partner',items:[{name:'Thruster'}]}),null)
 assert.match(samspelIssue(parallel,{format:'EMOM',participation:'partner'}),/AMRAP/)
 assert.match(samspelIssue(parallel,{format:'AMRAP',participation:'individual'}),/deltakarar|partnarar/)
 assert.match(samspelResultIssue(parallel,''),/distanse/)
 assert.equal(samspelResultIssue(parallel,'0'),null)
 assert.equal(samspelResultIssue(parallel,'2740'),null)
 assert.ok(samspelResultIssue(parallel,'-1'))
})

import {deriveBenchmarkRecords} from '../src/lib/prMetrics.js'
test('Samspel team score never becomes an individual benchmark record',()=>{
 const log={id:'team',source_wod_id:'w',format:'AMRAP',score_rounds:7,score_reps:3,result_data:{samspel:{...parallel,team_score:true}}}
 assert.deepEqual(deriveBenchmarkRecords([log],['w']),[])
})

test('common legacy load is visible in the three-level editor without changing separate prescriptions',()=>{
 const levels=hydrateArchitectLevels({load_mode:'kg',load_kg:30,levels:{scaled:{loadMode:'kg',loadKgMen:'20',loadKgWomen:'15'},foundation:{loadMode:'kg',loadKg:'10'},intermediate:{loadMode:'kg',loadKg:'25'}}},{rx:{loadMode:'none',loadKgMen:'',loadKgWomen:''}})
 assert.equal(levels.rx.loadKgMen,'30');assert.equal(levels.rx.loadKgWomen,'30')
 assert.equal(levels.scaled.loadKgMen,'20');assert.equal(levels.scaled.loadKgWomen,'15')
 assert.equal(levels.foundation.loadKgMen,'10');assert.equal(levels.foundation.loadKgWomen,'10')
 assert.deepEqual(levels.intermediate,{loadMode:'kg',loadKg:'25'})
})

test('standalone PT EMOM summary displays the authored interval, not a default minute',()=>{
 const items=[{key:'x',name:'Clean complex',blockId:'a',is_complex:true}]
 const [e2]=architectSections([],items,{format:'EMOM',seconds:360,emomIntervalSeconds:120})
 assert.equal(e2.label,'E2MOM')
 assert.equal(e2.time,'6:00')
 assert.deepEqual(e2.group,items)
 const [fraction]=architectSections([],items,{format:'EMOM',seconds:270,emomIntervalSeconds:90})
 assert.equal(fraction.label,'EMOM · 1:30')
 assert.equal(fraction.time,'4:30')
 const [composite]=architectSections([{id:'a',format:'EMOM',minutes:9,emomIntervalSeconds:180}],items,{composite:true,format:'Samansett økt',emomIntervalSeconds:120})
 assert.equal(composite.label,'E3MOM')
 assert.equal(composite.time,'9:00')
})


import {inheritRxDoseFields,applySharedReps} from '../src/lib/wodReps.js'
test('RX changes only reach unchanged Scaled and Foundation dose fields',()=>{
 const levels={rx:{reps:'10',loadMode:'kg',loadKgMen:'40',loadKgWomen:'30',heightCm:'60'},scaled:{reps:'10',loadMode:'kg',loadKgMen:'30',loadKgWomen:'30',heightCm:'60'},foundation:{reps:'8',repsOverride:true,loadMode:'kg',loadKgMen:'20',loadKgWomen:'20',heightCm:'50'}}
 const snapshot=structuredClone(levels)
 const updated=inheritRxDoseFields(levels,{loadKgMen:'45',loadKgWomen:'35',heightCm:'70'})
 assert.deepEqual(levels,snapshot,'do not mutate the original prescription')
 assert.equal(updated.rx.loadKgMen,'45')
 assert.equal(updated.scaled.loadKgMen,'30','keep explicitly adjusted Scaled weight')
 assert.equal(updated.scaled.loadKgWomen,'35','inherit only weight still matching RX')
 assert.equal(updated.scaled.heightCm,'70','same as RX, so inherited')
 assert.equal(updated.foundation.loadKgMen,'20')
 assert.equal(updated.foundation.heightCm,'50')
 const rep=applySharedReps(updated,'12')
 assert.equal(rep.scaled.reps,'12')
 assert.equal(rep.foundation.reps,'8','explicit Foundation reps never overwritten')
})

import {rowingDosePatch,syncRowPrescription} from '../src/lib/rowingPrescription.js'
test('500 m becomes a single 4-minute rowing target with no ghost distance at any level',()=>{
 const old={name:'Row',equipment:'Romaskin',rowUnit:'m',rowValue:'500',meters:'500',reps:'',levels:{rx:{reps:'',distanceMeters:'500',durationSeconds:'',calories:''},scaled:{reps:'',distanceMeters:'350',durationSeconds:'',calories:''},foundation:{reps:'',distanceMeters:'500',durationSeconds:'',calories:''}}}
 const updated=syncRowPrescription({...old,rowUnit:'min',rowValue:'4'},old)
 assert.equal(old.levels.rx.distanceMeters,'500','do not mutate old WOD')
 assert.deepEqual(rowingDosePatch('min','4'),{reps:'',distanceMeters:'',calories:'',durationSeconds:'240'})
 assert.equal(updated.meters,'')
 assert.deepEqual(['rx','scaled','foundation'].map(l=>updated.levels[l].distanceMeters),['','',''])
 assert.deepEqual(['rx','scaled','foundation'].map(l=>updated.levels[l].durationSeconds),['240','240','240'])
 for(const level of ['rx','scaled','foundation']){
  assert.equal(architectDose(updated,level),'4:00',level)
  assert.ok(!architectDose(updated,level).includes('500 m'),level)
 }
 const modified=syncRowPrescription({...updated,rowValue:'5'},updated)
 assert.equal(modified.levels.rx.durationSeconds,'300')
 assert.equal(modified.levels.scaled.durationSeconds,'300','inherited dose follows RX')
 assert.equal(modified.levels.foundation.durationSeconds,'300','inherited dose follows RX')
 const alternative={...modified,levels:{...modified.levels,scaled:{...modified.levels.scaled,durationSeconds:'180'}}}
 const changed=syncRowPrescription({...alternative,rowValue:'6'},alternative)
 assert.equal(changed.levels.scaled.durationSeconds,'180','explicit Scaled override is retained in same unit')
 assert.equal(changed.levels.foundation.durationSeconds,'360')
 const persisted=architectCardItem({...updated,levels:{...updated.levels,rx:{...updated.levels.rx,distanceMeters:'500'}}})
 assert.equal(persisted.levels.rx.distanceMeters,'','repair older cached metric while previewing')
 assert.equal(cardDose(persisted,'rx',true),'4:00')
})
