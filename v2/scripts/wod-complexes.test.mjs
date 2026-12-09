import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COMPLEX_EXERCISES,
  formatComplexSequence,
  isValidComplexExercise,
} from '../src/lib/wodComplexes.js';

test('built-in library contains multiple equipment-based complex exercises', () => {
  assert.equal(COMPLEX_EXERCISES.length, 7);
  assert.deepEqual(
    [...new Set(COMPLEX_EXERCISES.map(item => item.complex_family))].sort(),
    ['barbell', 'dumbbell', 'kettlebell', 'landmine'],
  );
});

test('every preset is a valid composite exercise with at least two movements', () => {
  for (const exercise of COMPLEX_EXERCISES) {
    assert.equal(exercise.category, 'Complex');
    assert.equal(isValidComplexExercise(exercise), true, exercise.name);
    assert.ok(exercise.complex_steps.length >= 2);
    assert.ok(exercise.complex_steps.every(step => step.reps > 0));
  }
});

test('Bear Complex keeps the complete five-movement sequence in order', () => {
  const bear = COMPLEX_EXERCISES.find(item => item.name === 'Bear Complex');
  assert.deepEqual(
    bear.complex_steps.map(step => step.name),
    ['Power clean', 'Front squat', 'Push press', 'Back squat', 'Push press'],
  );
});

test('Armor Building Complex preserves the 2-1-3 prescription', () => {
  const armor = COMPLEX_EXERCISES.find(item => item.name === 'Armor Building Complex');
  assert.deepEqual(armor.complex_steps.map(step => step.reps), [2, 1, 3]);
});

test('sequence formatter keeps movement order and individual reps', () => {
  assert.equal(
    formatComplexSequence([
      { name: 'Power clean', reps: 1 },
      { name: 'Front squat', reps: 2 },
      { name: 'Push press', reps: 1 },
    ]),
    '1. 1 × Power clean → 2. 2 × Front squat → 3. 1 × Push press',
  );
});

test('invalid composite definitions are rejected', () => {
  assert.equal(isValidComplexExercise(null), false);
  assert.equal(isValidComplexExercise({ is_complex: true, complex_steps: [] }), false);
  assert.equal(isValidComplexExercise({
    is_complex: true,
    complex_steps: [{ name: 'Clean', reps: 0 }, { name: 'Squat', reps: 1 }],
  }), false);
});

import {plannedComplexCycles,confirmWeightedComplexSets} from '../src/lib/wodComplexes.js'
test('quick complex confirmation uses programmed cycles but never confirms blank or failed attempts',()=>{
 const sets=[{load_kg:'40',reps:''},{load_kg:'',reps:''},{load_kg:'65',reps:'0',complex_status:'partial'},{load_kg:'70',reps:'0',complex_status:'failed'},{load_kg:'50',reps:'1',complex_status:'complete'}]
 const cycles=plannedComplexCycles({prescription_levels:{rx:{reps:'2'}}})
 assert.equal(cycles,2)
 assert.deepEqual(confirmWeightedComplexSets(sets,cycles),[{load_kg:'40',reps:'2',complex_status:'complete'},...sets.slice(1)])
 assert.equal(plannedComplexCycles({levels:{rx:{reps:''}}}),1)
})

import {buildCustomComplex,canAddComplex} from '../src/lib/wodComplexes.js'
test('a complex is a local movement, not a required separate workout format',()=>{
 const source=[{exercise_id:'a',name:'Front squat',reps:2},{exercise_id:'b',name:'Push press',reps:1},{exercise_id:'a',name:'Front squat',reps:3}];const original=JSON.stringify(source);const result=buildCustomComplex(source);assert.equal(result.id,null);assert.equal(result.is_complex,true);assert.deepEqual(result.complex_steps,source);assert.equal(JSON.stringify(source),original);for(const format of ['Strength','EMOM','E3MOM','AMRAP','Complex'])assert.equal(canAddComplex(format),true);for(const format of ['Tabata','Stasjonssirkel','Death By',undefined])assert.equal(canAddComplex(format),false);assert.throws(()=>buildCustomComplex(source.slice(0,1)));})

import {compositeTimerConfig,plannedFixedEmomSets} from '../src/lib/compositeWod.js'

test('Sehnsucht Zeit E2MOM keeps a three-movement custom complex in one slot',()=>{
 const moves=[['power','Power clean'],['hang','Hang clean'],['jerk','Jerk']].map(([exercise_id,name])=>({exercise_id,name,reps:1}))
 const localComplex={...buildCustomComplex(moves),block_id:'a',reps:1}
 const block={id:'a',format:'EMOM',minutes:16,emomIntervalSeconds:120,emomLayout:'all',items:[localComplex]}
 const {timerSettings}=compositeTimerConfig(block)
 const schema=timerSettings.workout_schema
 assert.equal(schema.interval.work_every_seconds,120)
 assert.equal(timerSettings.rounds,8)
 assert.equal(schema.items.length,1)
 assert.deepEqual(schema.items[0].complex_steps,moves)
 assert.equal(schema.items[0].minute_slot,'1,2,3,4,5,6,7,8')
 assert.equal(schema.items[0].reps,1) // one cycle, containing three individual reps
 assert.match(formatComplexSequence(schema.items[0].complex_steps),/1 × Power clean.*1 × Hang clean.*1 × Jerk/)
 assert.equal(plannedFixedEmomSets(schema.items[0],[block]).sets.length,8)
})

test('same E2MOM duration keeps explicit alternating three-row work distinct',()=>{
 const items=['Power clean','Hang clean','Jerk'].map(exercise_name=>({exercise_name,block_id:'a',reps:1}))
 const block={id:'a',format:'EMOM',minutes:16,emomIntervalSeconds:120,items}
 for(const [layout,slots,setCounts] of [['all','1,2,3,4,5,6,7,8',[8,8,8]],['rotate',null,[3,3,2]]]){
  const part={...block,emomLayout:layout}
  const {timerSettings}=compositeTimerConfig(part)
  const compiled=timerSettings.workout_schema.items
  assert.equal(timerSettings.rounds,8)
  assert.deepEqual(compiled.map(i=>i.exercise_name),items.map(i=>i.exercise_name))
  assert.deepEqual(compiled.map(i=>i.minute_slot),[slots,slots,slots])
  assert.deepEqual(compiled.map(item=>plannedFixedEmomSets(item,[part],'rx',false,compiled).sets.length),setCounts)
 }
})
