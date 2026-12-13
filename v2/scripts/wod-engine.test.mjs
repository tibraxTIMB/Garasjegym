import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegacyCompatibleBlock,
  createWodEngineConfig,
  emomPrescribedSetCount,
  formatParticipation,
  normalizeWodEngine,
  parseIntervalNotation,
  scoreForWodFormat,
  scoreForWodPart,
} from '../src/lib/wodEngine.js';

test('WOD format automatically selects the matching result type', () => {
  for (const [format, expected] of [
    ['AMRAP', 'rounds_reps'], ['For Time', 'time'], ['Chipper', 'time'],
    ['Strength', 'load'], ['Superset', 'load'], ['Complex', 'load'],
    ['Ladder', 'time'], ['Death By', 'rounds_reps'], ['Row Intervals', 'distance'],
    ['Tabata', 'reps'], ['E2MOM', 'reps'], ['Eigen økt', 'reps'],
  ]) {
    assert.deepEqual(scoreForWodFormat(format), { type: expected, fields: [expected] }, format);
  }
  assert.equal(scoreForWodFormat('Couplet', 'AMRAP').type, 'rounds_reps');
  assert.equal(scoreForWodFormat('Triplet', 'For Time').type, 'time');
  assert.equal(scoreForWodFormat('Triplet', 'Open').type, 'reps');
});

test('partner configuration defaults to two athletes and free split', () => {
  const config = createWodEngineConfig({ participation: 'partner' });
  assert.equal(config.participant_count, 2);
  assert.equal(config.collaboration, 'free_split');
  assert.equal(formatParticipation(config), 'PARTNER · 2 UTØVARAR');
});

test('team configuration clamps participant count and supports synchronized work', () => {
  const config = createWodEngineConfig({ participation: 'team', partnerCount: 50, collaboration: 'synchronized' });
  assert.equal(config.participant_count, 30);
  assert.equal(config.collaboration, 'synchronized');
});

test('individual mode cannot accidentally retain partner collaboration', () => {
  const config = createWodEngineConfig({ participation: 'individual', collaboration: 'you_go_i_go' });
  assert.equal(config.collaboration, 'solo');
  assert.equal(config.participant_count, 1);
});

test('supports fractional EMOM intervals such as E1.25MOM', () => {
  assert.deepEqual(parseIntervalNotation('E1.25MOM'), {
    source: 'E1.25MOM', intervalSeconds: 75, intervalMinutes: 1.25,
  });
  assert.equal(parseIntervalNotation('E0MOM'), null);
  assert.equal(parseIntervalNotation('E99MOM'), null);
});

test('legacy WOD data is normalized to one executable block without losing items', () => {
  const schema = normalizeWodEngine({ format: 'AMRAP', duration_seconds: 780, items: [{ exercise_name: 'Wallball' }] });
  assert.equal(schema.blocks.length, 1);
  assert.equal(schema.blocks[0].format, 'AMRAP');
  assert.equal(schema.blocks[0].duration_seconds, 780);
  assert.equal(schema.blocks[0].items[0].exercise_name, 'Wallball');
});

test('block model preserves independent scoring fields', () => {
  const engine = createWodEngineConfig({ participation: 'partner', scoreType: 'multi', scoreFields: ['rounds_reps', 'distance'] });
  const block = buildLegacyCompatibleBlock({ format: 'Partner EMOM35', items: [], engine });
  assert.deepEqual(block.scoring.fields, ['rounds_reps', 'distance']);
});

import {parseRoundReps,sharedRoundReps,repsAtRound,applyRoundReps} from '../src/lib/roundReps.js';
import {applySharedReps} from '../src/lib/wodReps.js';
import {compositeBlockForTimer,compositeTimerConfig} from '../src/lib/compositeWod.js';
test('Fran: complete both exercises before reducing reps',()=>{
 const rows=['Thruster','Pull-up'].map(exercise_name=>applyRoundReps({exercise_name,levels:{rx:{reps:'10',loadKg:'30'},scaled:{reps:'10',loadKg:'20'}}},parseRoundReps('21–15–9'),applySharedReps));
 assert.deepEqual(sharedRoundReps(rows),[21,15,9]);
 assert.deepEqual([0,1,2].flatMap(i=>rows.map(r=>[r.exercise_name,Number(repsAtRound(r.levels.rx.reps,i))])),[['Thruster',21],['Pull-up',21],['Thruster',15],['Pull-up',15],['Thruster',9],['Pull-up',9]]);
 assert.equal(rows[0].levels.rx.loadKg,'30');
 assert.equal(rows[0].levels.scaled.loadKg,'20');
 assert.equal(repsAtRound(rows[0].levels.rx.reps,3,{cycle:true}),'21');
 const config=compositeTimerConfig({id:'a',format:'For Time',minutes:10,rounds:3,items:rows});
 assert.equal(config.timerSettings.workout_schema.planned_for_time_rounds,3);
 assert.deepEqual(config.timerSettings.workout_schema.round_rep_sequence,[21,15,9]);
});
test('round patterns support increasing and custom sequences, reject malformed and inconsistent targets',()=>{
 assert.deepEqual(parseRoundReps('3-6-9-12'),[3,6,9,12]);
 assert.deepEqual(parseRoundReps('21-0-9'),[]);
 assert.deepEqual(parseRoundReps('21-15-'),[]);
 assert.deepEqual(sharedRoundReps([{reps:'21-15-9'},{reps:'10'}]),[]);
 assert.equal(repsAtRound('7',3,{cycle:true}),'7');
});

test('E2MOM complex runs all three movements in every 120-second interval',()=>{
 const movements=['Power Clean','Hang Clean','Jerk'].map(exercise_name=>({exercise_name,reps:'1'}));
 const planned={id:'clean',format:'E2MOM',minutes:10,emomIntervalSeconds:120,emomLayout:'all',items:movements};
 const block=compositeBlockForTimer(planned);
 assert.equal(block.duration_seconds,600);
 assert.equal(block.interval.work_every_seconds,120);
 assert.deepEqual(block.items.map(i=>[i.exercise_name,i.reps,i.minute_slot]),
  [['Power Clean','1','1,2,3,4,5'],['Hang Clean','1','1,2,3,4,5'],['Jerk','1','1,2,3,4,5']]);
 assert.deepEqual(block.items.map((item,exerciseIndex)=>emomPrescribedSetCount({format:block.format,
  interval:block.interval,durationSeconds:block.duration_seconds,minuteSlot:item.minute_slot,exerciseIndex,exerciseCount:3})),[5,5,5]);
 assert.deepEqual(movements.map(item=>item.minute_slot),[undefined,undefined,undefined]);
 const restored={...planned,rounds:5,session_duration_seconds:240,session_timer_settings:{workout_schema:{format:'E2MOM',duration_seconds:240}},
  session_preserve_items:true,items:movements.map(i=>({...i,minute_slot:'1,2'}))};
 assert.equal(compositeBlockForTimer(restored).duration_seconds,240,'A planned five rounds must not replace actual timer duration');
 assert.deepEqual(compositeBlockForTimer(restored).items.map(i=>i.minute_slot),['1,2','1,2','1,2']);
});


test('For Time keeps time as default and a rowing AMRAP may explicitly score distance',()=>{
 assert.deepEqual(scoreForWodPart('For Time','For Time','auto'),{type:'time',fields:['time']})
 assert.deepEqual(scoreForWodPart('AMRAP','For Time','auto'),{type:'rounds_reps',fields:['rounds_reps']})
 assert.deepEqual(scoreForWodPart('AMRAP','For Time','distance'),{type:'distance',fields:['distance']})
 assert.deepEqual(scoreForWodPart('For Time','For Time','calories'),{type:'calories',fields:['calories']})
 assert.deepEqual(scoreForWodPart('For Time','For Time','none'),{type:'time',fields:['time']})
 const builder=readFileSync(new URL('../src/components/WodBuilder.jsx',import.meta.url),'utf8')
 assert.match(builder,/const previousDefault=scoreForWodFormat/)
 assert.ok(builder.includes("scoreForWodPart(block.format,block.combinationMode||'For Time',block.scoreMode)"))
 assert.ok(builder.includes('syncRowPrescription(x):x'))
})

import {matrixFromSlots,matrixPattern,compileMatrix} from '../src/lib/emomMatrix.js'
test('Matrix repeats absolute slots and derives time on add/remove, preserving grouped exercises and rests',()=>{const keys=['a','b','c','d'];let seq=[['a'],['b'],['c','d'],['a']];let p=compileMatrix(seq,2,60,keys);assert.equal(p.total,480);assert.deepEqual(p.slots,{a:'1,4,5,8',b:'2,6',c:'3,7',d:'3,7'});assert.deepEqual(matrixFromSlots(keys.map(key=>({key,minuteSlot:p.slots[key]})),8,'legacy'),{sequence:seq,repeat:2});seq=[...seq,[]];assert.equal(compileMatrix(seq,2,45,keys).total,450);assert.equal(compileMatrix(seq.slice(0,-1),2,45,keys).total,360);assert.ok(compileMatrix([['a']],1,60,keys).issue);assert.ok(compileMatrix(seq,2,0,keys).issue);assert.deepEqual(matrixPattern(keys,'anchor'),[['a'],['b'],['a'],['c'],['a'],['d']]);assert.deepEqual(matrixPattern(keys,'odd-even'),[['a'],['b','c','d']])})
