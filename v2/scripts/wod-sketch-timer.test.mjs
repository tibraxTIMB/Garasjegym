import test from 'node:test'
import assert from 'node:assert/strict'
import { mainPartFromDraft, singleDraftFromPart } from '../src/lib/naturalWodComposition.js'
import { compositeAuthoringEmomIssue, updateBuilderCompositeEmom } from '../src/lib/builderEmomTiming.js'
import { compileMatrix } from '../src/lib/emomMatrix.js'
import {
  compositeBlockForTimer, compositeTimerConfig, compositeTotalSeconds,
  plannedFixedEmomSets, validateCompositeBlocks,
} from '../src/lib/compositeWod.js'
import { architectSections, architectCardItem, hydrateArchitectLevels } from '../src/lib/wodArchitect.js'
import { partWorkPatch } from '../src/lib/partWorkIntent.js'
import { timerInstruction } from '../src/lib/partInstruction.js'
import { cardDose, cardParts } from '../src/lib/wodCard.js'
import { getGroupClassLiveTimer } from '../src/lib/groupClassLiveTimer.js'
import { getFixedSlotTimerState } from '../src/lib/timerClock.js'
import { applySharedReps, inheritRxDoseFields } from '../src/lib/wodReps.js'
import { addWodSortOrder, moveWodItemToKey } from '../src/lib/wodOrdering.js'
import { captureWodPlan, historicalPlan } from '../src/lib/memberWodHistory.js'
import { previousWod } from '../src/lib/ptLogHistory.js'

const persisted = value => JSON.parse(JSON.stringify(value))
const live = ({ format, timerSettings }, elapsed) =>
  getGroupClassLiveTimer({ format, settings: timerSettings, elapsed })

test('8 × 90 s EMOM retains all, rotating and custom assignments across preview, timer and planned results', () => {
  const draft = mainPartFromDraft({ format:'EMOM', emomEverySeconds:60, emomTotalSeconds:480 })
  const part = updateBuilderCompositeEmom(draft, { emomIntervalSeconds:90 })
  assert.equal(compositeAuthoringEmomIssue(part), '')
  assert.ok(compositeAuthoringEmomIssue({ ...part, minutes:11 }))
  const pattern = compileMatrix([['x'], ['y'], ['x'], ['x','y']], 2, 90, ['x','y'])
  assert.equal(pattern.issue, '')
  const items = ['x','y'].map(key => ({ block_id:part.id, exercise_name:key,
    reps:10, minute_slot:pattern.slots[key] }))
  for (const [emomLayout, expected] of [['all',[8,8]], ['rotate',[4,4]], ['legacy',[6,4]]]) {
    const block = persisted(compositeBlockForTimer({ ...part, emomLayout, items }))
    const timer = compositeTimerConfig(block)
    const rows = timer.timerSettings.workout_schema.items
    const preview = architectSections([block], [], { composite:true })[0]
    assert.equal(preview.time, '12:00')
    assert.equal(preview.seconds, timer.timerSettings.duration_seconds)
    assert.equal(timer.timerSettings.rounds, 8)
    assert.deepEqual(rows.map(row => plannedFixedEmomSets(row, [block], 'rx', false, rows).sets.length), expected)
    for (const [elapsed, round, remaining] of [[0,1,90],[89,1,1],[90,2,90],[719,8,1],[720,8,0]]) {
      const state = live(timer, elapsed)
      assert.deepEqual([state.round, state.phaseRemaining, state.isComplete], [round, remaining, elapsed >= 720])
    }
  }
})

test('class EMOM honours exact seconds over stale minutes, including sub-15-second periods and legacy formats', () => {
  for (const seconds of [5, 10, 14, 90, 3600]) {
    const interval = { work_every_seconds:seconds, work_every_minutes:1 }
    const state = getGroupClassLiveTimer({ format:'EMOM', settings:{ workout_schema:{ interval } }, elapsed:seconds })
    assert.deepEqual([state.cycleSeconds,state.round,state.phaseRemaining], [seconds,2,seconds])
  }
  assert.equal(getGroupClassLiveTimer({ format:'EMOM 3' }).cycleSeconds, 180)
  assert.equal(getGroupClassLiveTimer({ format:'E1.25MOM' }).cycleSeconds, 75)
})

test('4 stations × 3 rounds at 40/20 give 11:40 in the editor and both clocks, with no extra transition', () => {
  const part = mainPartFromDraft({ format:'Stasjonssirkel', stationWork:40, stationTransition:20, stationCount:4, stationRounds:3 })
  const initial = ['Sykkel','Boks','Roing','Golv'].map(name => ({ name, key:name, blockId:part.id }))
  const order = moveWodItemToKey(initial, 'Roing', 'Boks')
  const items = addWodSortOrder(order.map(architectCardItem))
  const timer = compositeTimerConfig(persisted({ ...part, items }))
  const circuit = timer.timerSettings.workout_schema.station_circuit
  const preview = architectSections([part], order, { composite:true })[0]
  assert.equal(preview.time, '11:40')
  assert.equal(timer.timerSettings.duration_seconds, 700)
  assert.deepEqual(circuit.stations.map(x => x.exercise_name), ['Sykkel','Roing','Boks','Golv'])
  assert.equal(singleDraftFromPart(part, items).stationCount, '4')
  for (let elapsed=0; elapsed<=701; elapsed++) {
    const personal = getFixedSlotTimerState({ elapsed, workSeconds:40, restSeconds:20,
      rounds:3, slotsPerRound:4, transitionLabel:'BYTE / ROTASJON' })
    const group = live(timer, elapsed)
    assert.deepEqual([group.phase,group.phaseRemaining,group.round,group.station,group.remainingTotal],
      [personal.phase,personal.phaseRemaining,personal.currentRound,personal.currentSlot,Math.max(700-elapsed,0)])
  }
})

for (const format of ['Intervall','Tabata','Row Intervals']) {
  test(format + ' only plays the last rest when explicitly programmed', () => {
    const part = mainPartFromDraft({ format, workSeconds:20, restSeconds:10, rounds:8, intervalExerciseCount:1 })
    const items = [{ block_id:part.id, exercise_name:'Row' }]
    for (const includeFinalRest of [false, true]) {
      const timer = compositeTimerConfig({ ...part, items, includeFinalRest })
      const end = includeFinalRest ? 240 : 230
      assert.equal(timer.timerSettings.duration_seconds, end)
      assert.equal(live(timer, 230).phase, includeFinalRest ? 'KVILE' : 'FERDIG')
      assert.equal(live(timer, end).isComplete, true)
    }
  })
}

test('RX inheritance and independent Scaled/Foundation targets survive the timer, edit, log and PT comparison', () => {
  const rx = { reps:'3', loadMode:'kg', loadKgMen:'10', loadKgWomen:'10' }
  const previous = { rx, scaled:{ ...rx, loadKgMen:'5', loadKgWomen:'5' },
    foundation:{ ...rx, reps:'2', repsOverride:true, loadMode:'bodyweight' } }
  const levels = inheritRxDoseFields(applySharedReps(previous, '6'), { loadKgMen:'12', loadKgWomen:'12' })
  const item = architectCardItem({ blockId:'a', name:'Devil Press', equipment:'Manualar', levels })
  const block = compositeBlockForTimer({ id:'a', format:'EMOM', minutes:12, emomIntervalSeconds:90, items:[item] })
  const timer = compositeTimerConfig(block)
  const wod = { id:'w1', name:'Gandalf', format:timer.format, timer_settings:timer.timerSettings }
  const saved = persisted(captureWodPlan(wod))
  const target = cardParts(wod)[0].items[0]
  const reopened = hydrateArchitectLevels(persisted(target), previous)
  for (const [level, reps, label] of [['rx',6,'6 reps · 12 kg'], ['scaled',6,'6 reps · 5 kg'], ['foundation',2,'2 reps']]) {
    const plan = historicalPlan({ result_data:{ wod_program_snapshot:saved, prescription_level:level } })
    assert.equal(plan.wodId, wod.id)
    assert.equal(plan.level, level)
    const logged = plan.parts[0].items[0]
    assert.equal(cardDose(logged, level), label)
    assert.equal(cardDose({ ...target, levels:reopened }, level), label)
    assert.equal(plannedFixedEmomSets(logged, [block], level).reps, reps)
    const log = { source_wod_id:plan.wodId, format:plan.frame.format, level, status:'completed', elapsed:720 }
    const same = { ...log, workout_date:'2026-01-01' }
    const other = { ...log, workout_date:'2026-01-02', level:level === 'rx' ? 'scaled' : 'rx' }
    assert.equal(previousWod([other, same], { ...log, workout_date:'2026-01-03' }), same)
  }
})

test('composed For Time and AMRAP retain formation, time caps, coach instructions and the timed break once', () => {
  const first = mainPartFromDraft({ format:'For Time', timeCap:10, rounds:3 })
  const a = { ...first, ...partWorkPatch(first, 'together', 4), transitionMode:'timed', transitionSeconds:45,
    instruction:'Løft samstundes.', items:[{ block_id:'a', exercise_name:'Thruster' }] }
  const b = { ...mainPartFromDraft({ format:'AMRAP', timeCap:20 }), id:'b', title:'Del B',
    items:[{ block_id:'b', exercise_name:'Burpee' }] }
  const blocks = persisted([a,b])
  assert.equal(validateCompositeBlocks(blocks, blocks.flatMap(x => x.items)), '')
  assert.equal(compositeTotalSeconds(blocks), 1845)
  const [one,two] = blocks.map(compositeTimerConfig)
  const schema = one.timerSettings.workout_schema
  assert.equal(schema.time_cap_seconds, 600)
  assert.equal(schema.planned_for_time_rounds, 3)
  assert.equal(schema.wod_engine.participant_count, 4)
  assert.equal(schema.wod_engine.collaboration, 'synchronized')
  assert.equal(timerInstruction(schema), a.instruction)
  assert.equal(live(two, 1199).remainingTotal, 1)
  assert.equal(live(two, 1200).phase, 'FERDIG')
})
