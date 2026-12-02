import test from 'node:test'
import assert from 'node:assert/strict'
import {compactDoseRows,doseKeyAllowed} from '../src/lib/compactDoseRows.js'
import {flowKeyValue} from '../src/lib/flowKeypad.js'
const row=(ex,dose,metric=null,fields={})=>({ex:{key:'a',name:'Test',...ex},dose,metric,fields})
test('shared reps and independent male/female weight, decimal input',()=>{
 const [r]=compactDoseRows([row({}, {reps:'12',loadMode:'kg',loadKgMen:'20',loadKgWomen:'15'},null,{load:true})],'rx')
 assert.deepEqual(r.cells.map(x=>x.id),['reps','men','women'])
 assert.deepEqual(r.cells[1].patch('22.5'),{loadMode:'kg',loadKgMen:'22.5',loadKg:''})
 assert.deepEqual(r.cells[2].patch('12.5'),{loadMode:'kg',loadKgWomen:'12.5',loadKg:''})
 assert.equal(flowKeyValue('20','1',{decimal:true,fresh:true}),'1')
 assert.equal(flowKeyValue('12',',',{decimal:true}),'12.')
 assert.equal(doseKeyAllowed('2001',r.cells[1]),false)
})
test('metric and load semantics are unchanged',()=>{
 assert.deepEqual(compactDoseRows([row({}, {durationSeconds:'30'},'time')],'rx')[0].cells.map(x=>x.id),['time'])
 assert.deepEqual(compactDoseRows([row({}, {reps:'8',loadMode:'rir',rirRange:'2–4'},null,{load:true})],'rx')[0].cells.map(x=>x.id),['reps'])
 const [r]=compactDoseRows([row({rowUnit:'min',rowValue:'2'}, {},'rowing')],'rx')
 assert.equal(r.cells[0].kind,'row');assert.equal(r.cells[0].patch('2.5').durationSeconds,'150')
 const [s]=compactDoseRows([row({rowUnit:'min'}, {durationSeconds:'90'},'rowing')],'scaled')
 assert.equal(s.cells[0].value,'1.5');assert.deepEqual(s.cells[0].patch('2'),{durationSeconds:'120'})
})
test('AMRAP intervals, pauses and repeated occurrences preserve structure',()=>{
 const i=row({repsMode:'amrap'}, {reps:''});i.timed=true
 assert.equal(compactDoseRows([i],'rx')[0].cells.length,0)
 assert.equal(compactDoseRows([row({is_rest:true,pauseSeconds:'40'},{})],'rx')[0].cells[0].kind,'item')
 assert.deepEqual(compactDoseRows([row({key:'first'},{reps:'10'}),row({key:'second'},{reps:'15'})],'rx').map(x=>x.key),['first','second'])
})

import {prepAlternativeOptions,choosePrepAlternative} from '../src/lib/prepAlternatives.js'
test('KLARWERK warmup cardio alternative changes identity but not schedule or source',()=>{
 const row={prep_choice_id:'one',exercise_id:'r',exercise_name:'Row',equipment:'Romaskin',block_id:'prep',sort_order:1,work_seconds:240,levels:{rx:{durationSeconds:'240'}},prep_alternatives:[{exercise_id:'j',exercise_name:'Jump rope',equipment:'Hoppetau'}]}
 const main={exercise_id:'s',exercise_name:'Front squat',block_id:'main',sort_order:2,levels:{rx:{sets:'3',reps:'5'}}}
 const blocks=[{id:'prep',title:'Oppvarming',warmup_group:'a',format:'Nedteljing',duration_seconds:240,flowPurpose:'prep',flowReporting:'done',items:[row]},{id:'main',title:'Styrke',format:'Strength',items:[main]}]
 const schema={items:[row,main],composite_blocks:blocks,wod_engine:{blocks},duration_seconds:240}
 const wod={id:'w',name:'Introkurs',format:'Samansett',timer_settings:{duration_seconds:240,workout_schema:schema}}
 const before=JSON.stringify(wod)
 assert.deepEqual(prepAlternativeOptions(row).map(x=>x.exercise_id),['r','j'])
 const next=choosePrepAlternative(wod,'one','j');const out=next.wod.timer_settings.workout_schema
 assert.equal(next.row.exercise_name,'Jump rope');assert.equal(next.row.levels.rx.durationSeconds,'240');assert.equal(next.wod.id,'w');assert.equal(out.wod_engine.blocks[0].duration_seconds,240);assert.equal(out.wod_engine.blocks[0].items[0].exercise_id,'j');assert.deepEqual(out.items[1],main);assert.equal(JSON.stringify(wod),before)
 assert.equal(choosePrepAlternative(next.wod,'one','r').row.exercise_id,'r')
 assert.throws(()=>choosePrepAlternative(wod,'one','missing'))
 assert.throws(()=>choosePrepAlternative({...wod,timer_settings:{workout_schema:{...schema,samspel:{enabled:true}}}},'one','j'))
})
