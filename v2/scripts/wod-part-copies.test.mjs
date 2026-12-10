import test from 'node:test'
import assert from 'node:assert/strict'
import {wodPartCopies} from '../src/lib/wodPartCopies.js'
import {validateCompositeBlocks} from '../src/lib/compositeWod.js'

const emom={id:'a',title:'A',format:'EMOM',minutes:16,emomIntervalSeconds:240,emomLayout:'rotate',instruction:'Kontrollert',transitionMode:'timed',transitionSeconds:30}
const forTime={id:'b',title:'B',format:'For Time',minutes:4,rounds:3,instruction:'Ikkje skund deg.'}
const item=(id,name,sort_order)=>({block_id:id,exercise_name:name,sort_order,levels:{rx:{reps:'1'},scaled:{reps:'0.5',repsOverride:true}}})
test('isolates two selected parts, timing, dose and private ownership without modifying their sources',()=>{
 const items=[item('a','Clean',1),item('b','Burpee',2),item('a','Jerk',3)]
 const blocks=[emom,forTime]
 const snapshot=structuredClone({items,blocks})
 const [a,b]=wodPartCopies({parts:[{blockIds:['a'],partLabel:'A'},{blockIds:['b'],partLabel:'B'}],blocks,items,name:'Fire gonger fire',userId:'owner',prescription:'scaled',intensity:2})
 assert.deepEqual({items,blocks},snapshot)
 assert.equal(a.timer_settings.duration_seconds,960)
 assert.equal(a.timer_settings.work_seconds,240)
 assert.equal(a.timer_settings.rounds,4)
 assert.equal(a.timer_settings.workout_schema.emom_layout,'rotate')
 assert.equal(a.timer_settings.workout_schema.custom_instructions,'Kontrollert')
 assert.equal(a.timer_settings.workout_schema.prescription,'scaled')
 assert.deepEqual(a.timer_settings.workout_schema.items.map(x=>[x.exercise_name,x.block_id,x.sort_order,x.levels.scaled.reps]),[['Clean',null,1,'0.5'],['Jerk',null,2,'0.5']])
 assert.equal(a.is_published,false)
 assert.equal(a.created_by,'owner')
 assert.equal(Object.hasOwn(a,'id'),false)
 assert.equal(b.timer_settings.workout_schema.items[0].exercise_name,'Burpee')
 assert.equal(b.timer_settings.workout_schema.time_cap_seconds,240)
 assert.equal(b.timer_settings.workout_schema.planned_for_time_rounds,3)
})
test('grouped warmup is one independent row and retains only internal pauses',()=>{
 const blocks=[{...emom,warmup_group:'prep',warmup_source_wod_id:'old',transitionSeconds:30},{...forTime,warmup_group:'prep',warmup_source_wod_id:'old',transitionMode:'timed',transitionSeconds:60}]
 const items=[item('a','Clean',1),item('b','Burpee',2)]
 const [copy]=wodPartCopies({parts:[{blockIds:['a','b'],partLabel:'0',warmup_group:'prep',title:'Oppvarming'}],blocks,items,name:'Namnet',userId:'owner'})
 const s=copy.timer_settings.workout_schema
 assert.equal(copy.format,'Samansett økt')
 assert.equal(copy.timer_settings.duration_seconds,1230)
 assert.equal(s.composite_blocks[0].transitionSeconds,30)
 assert.equal(s.composite_blocks[1].transitionSeconds,0)
 assert(s.composite_blocks.every(b=>!b.warmup_source_wod_id))
 assert.equal(blocks[1].transitionSeconds,60)
})
test('validation admits one selected part without changing the normal composite minimum',()=>{
 const rows=[{...item('a','Clean',1),blockId:'a'}]
 assert.match(validateCompositeBlocks([emom],rows),/2–8/)
 assert.equal(validateCompositeBlocks([{...emom,transitionMode:'manual'}],rows,{minimumParts:1}),'')
 assert.match(validateCompositeBlocks([emom],[],{minimumParts:1}),/legg til minst/)
})

test('a timed maximum-row copy keeps distance as its primary score; ordinary AMRAP keeps rounds and reps',()=>{
 const blocks=[{id:'r',format:'AMRAP',minutes:4,scoreMode:'distance'},{id:'a',format:'AMRAP',minutes:4}]
 const items=[{...item('r','Row',1),row_unit:'s',row_value:240,meters:null},item('a','Front Squat',2)]
 const [row,other]=wodPartCopies({parts:[{blockIds:['r'],partLabel:'A'},{blockIds:['a'],partLabel:'B'}],blocks,items,name:'Fire gonger fire',userId:'owner'})
 assert.equal(row.timer_settings.duration_seconds,240)
 assert.equal(row.timer_settings.workout_schema.row_amrap_max_distance,true)
 assert.deepEqual(row.timer_settings.workout_schema.wod_engine.scoring,{type:'distance',fields:['distance']})
 assert.equal(row.timer_settings.workout_schema.items[0].meters,null)
 assert.equal(other.timer_settings.workout_schema.row_amrap_max_distance,undefined)
 assert.equal(other.timer_settings.workout_schema.wod_engine.scoring.type,'rounds_reps')
})
