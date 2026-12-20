import test from 'node:test'
import assert from 'node:assert/strict'
import { getGroupClassLiveTimer } from '../src/lib/groupClassLiveTimer.js'

test('E1MOM displays work and rest phases, not a generic minute marker', () => {
  const settings = { work_seconds: 45, rest_seconds: 15 }
  assert.deepEqual(
    (({kind,phase,phaseRemaining,round})=>({kind,phase,phaseRemaining,round}))(getGroupClassLiveTimer({format:'E1MOM',elapsed:48,settings})),
    {kind:'emom',phase:'KVILE',phaseRemaining:12,round:1}
  )
  assert.equal(getGroupClassLiveTimer({format:'E1MOM',elapsed:60,settings}).round,2)
})

test('fractional EMOM intervals use their configured cycle length', () => {
  const settings = { work_seconds: 45, rest_seconds: 15 }
  const state = getGroupClassLiveTimer({format:'E1.25MOM',elapsed:65,settings})
  assert.equal(state.cycleSeconds,75)
  assert.equal(state.phase,'VENTAR')
  assert.equal(state.phaseRemaining,10)
  assert.equal(state.round,1)
})

test('EMOM duration reports remaining class workout time when configured', () => {
  const state = getGroupClassLiveTimer({format:'E2MOM',elapsed:125,settings:{workout_schema:{duration_seconds:600}}})
  assert.equal(state.round,2)
  assert.equal(state.remainingTotal,475)
})

test('station circuit has no transition after the final station', () => {
  const state = getGroupClassLiveTimer({
    format:'Stasjonssirkel',elapsed:4*45+3*15,
    settings:{workout_schema:{station_circuit:{station_count:2,rounds:2,work_seconds:45,transition_seconds:15}}}
  })
  assert.equal(state.phase,'FERDIG')
  assert.equal(state.phaseRemaining,0)
  assert.equal(state.remainingTotal,0)
  assert.equal(state.round,2)
  assert.equal(state.station,2)
  assert.equal(state.isComplete,true)
})

test('invalid timer settings safely fall back to sensible class defaults', () => {
  const state = getGroupClassLiveTimer({format:'E3MOM',elapsed:30,settings:{work_seconds:0,rest_seconds:-1}})
  assert.equal(state.cycleSeconds,180)
  assert.equal(state.phase,'ARBEID')
  assert.equal(state.phaseRemaining,150)
})


test('EMOM stops and does not begin another round after its configured duration', () => {
  const state = getGroupClassLiveTimer({
    format:'E1.25MOM',
    elapsed:150,
    settings:{work_seconds:45,rest_seconds:15,workout_schema:{duration_seconds:150}}
  })
  assert.equal(state.phase,'FERDIG')
  assert.equal(state.phaseRemaining,0)
  assert.equal(state.remainingTotal,0)
  assert.equal(state.round,2)
  assert.equal(state.rounds,2)
  assert.equal(state.isComplete,true)
})

test('Tabata ends after the final work block without an extra rest period', () => {
  const state = getGroupClassLiveTimer({
    format:'Tabata',
    elapsed:230,
    settings:{work_seconds:20,rest_seconds:10,rounds:8,workout_schema:{structure:'interval',interval_exercise_count:1}}
  })
  assert.equal(state.phase,'FERDIG')
  assert.equal(state.phaseRemaining,0)
  assert.equal(state.remainingTotal,0)
  assert.equal(state.round,8)
  assert.equal(state.isComplete,true)
})

test('multi-exercise intervals report rounds by complete exercise slots', () => {
  const state = getGroupClassLiveTimer({
    format:'Intervall',
    elapsed:170,
    settings:{work_seconds:20,rest_seconds:10,rounds:2,workout_schema:{structure:'interval',interval_exercise_count:3}}
  })
  assert.equal(state.phase,'FERDIG')
  assert.equal(state.round,2)
  assert.equal(state.rounds,2)
  assert.equal(state.slot,3)
  assert.equal(state.remainingTotal,0)
})

test('AMRAP and countdown show zero and FERDIG after their time cap', () => {
  const state = getGroupClassLiveTimer({
    format:'AMRAP',
    elapsed:600,
    settings:{workout_schema:{time_cap_seconds:600}}
  })
  assert.equal(state.phase,'FERDIG')
  assert.equal(state.phaseRemaining,0)
  assert.equal(state.remainingTotal,0)
  assert.equal(state.isComplete,true)
})


test('group class result action keeps class context and bypasses timer for completed workouts', async () => {
  const {readFileSync}=await import('node:fs')
  const training=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
  const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
  const booking=readFileSync(new URL('../src/components/Booking.jsx',import.meta.url),'utf8')
  assert.match(training,/forResult:launchClassResult/)
  assert.match(training,/setManualEntry\(forResult\)/)
  assert.match(training,/clearPlannedResults=forResult\|\|wod\?\.format===COMPOSITE_FORMAT/)
  assert.match(training,/reps: clearPlannedResults \? ''/)
  assert.match(app,/setLaunchClassResult\(true\)/)
  assert.match(app,/else\{setScheduleTab\('booking'\);navigateTo\('timeplan'\)\}/)
  assert.match(booking,/focusedClassMissing/)
})

test('composed 4×4 AMRAP stops each part at zero until explicit advance; final completion is not session finish',async()=>{
  const {getComposedAmrapClock,nextComposedAmrapPatch}=await import('../src/lib/groupClassLiveTimer.js')
  const start=Date.parse('2026-12-10T10:00:00Z')
  let session={status:'active',timer_status:'running',timer_format:'Samansett økt',timer_started_at:new Date(start).toISOString(),timer_elapsed_seconds:0,timer_settings:{duration_seconds:960,workout_schema:{composite_blocks:Array.from({length:4},()=>({format:'AMRAP',minutes:4,duration_seconds:240}))}}}
  const original=structuredClone(session.timer_settings)
  let time=start
  for(let n=0;n<4;n++){
    assert.equal(getComposedAmrapClock(session,time).remaining,240)
    assert.equal(getComposedAmrapClock(session,time+239000).remaining,1)
    assert.equal(nextComposedAmrapPatch(session,time+239000),null)
    time+=252000
    const done=getComposedAmrapClock(session,time)
    assert.deepEqual([done.index,done.elapsed,done.remaining,done.canAdvance],[n,240,0,n<3])
    const next=nextComposedAmrapPatch(session,time)
    if(n===3){assert.equal(next,null);assert.equal(session.status,'active')}
    else {assert.equal(next.timer_elapsed_seconds,0);session={...session,...next}}
  }
  assert.deepEqual(session.timer_settings.workout_schema,original.workout_schema)
  assert.equal(getComposedAmrapClock({...session,timer_format:'AMRAP'},time),null)
  assert.equal(getComposedAmrapClock({...session,timer_settings:{...session.timer_settings,group_live_part_index:-1}},time),null)
  const paused={...session,status:'paused',timer_status:'paused',timer_started_at:null,timer_elapsed_seconds:119}
  assert.equal(getComposedAmrapClock(paused,time).remaining,121)
  assert.equal(nextComposedAmrapPatch(paused,time),null)
})


test('EMOM final partial cycle never promises time beyond the class deadline', () => {
  const settings = { work_seconds:45, rest_seconds:15, workout_schema:{duration_seconds:140} }
  for (const [elapsed,phase,remaining] of [[119,'KVILE',1],[130,'ARBEID',10],[139,'ARBEID',1],[140,'FERDIG',0],[155,'FERDIG',0]]) {
    const state=getGroupClassLiveTimer({format:'E1MOM',elapsed,settings})
    assert.equal(state.phase,phase)
    assert.equal(state.phaseRemaining,remaining)
    assert.ok(state.phaseRemaining<=state.remainingTotal)
  }
  for(const [duration,elapsed,phase] of [[110,105,'KVILE'],[140,135,'VENTAR']]) {
    const state=getGroupClassLiveTimer({format:'E1.25MOM',elapsed,settings:{work_seconds:25,rest_seconds:15,workout_schema:{duration_seconds:duration}}})
    assert.equal(state.phase,phase)
    assert.equal(state.phaseRemaining,5)
  }
  const uncapped=getGroupClassLiveTimer({format:'E1MOM',elapsed:130,settings:{work_seconds:45,rest_seconds:15}})
  assert.equal(uncapped.phaseRemaining,35)
  assert.equal(uncapped.remainingTotal,null)
})
