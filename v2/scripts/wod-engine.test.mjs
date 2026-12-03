import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildLegacyCompatibleBlock,
  createWodEngineConfig,
  formatParticipation,
  normalizeWodEngine,
  parseIntervalNotation,
  scoreForWodFormat,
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
import {compositeTimerConfig} from '../src/lib/compositeWod.js';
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
