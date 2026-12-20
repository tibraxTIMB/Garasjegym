const finitePositive = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : fallback
}

const finiteNonNegative = (value, fallback) => {
  const number = Number(value)
  return Number.isFinite(number) && number >= 0 ? number : fallback
}

/**
 * Derive the instructor-facing live class clock from the persisted timer snapshot.
 * Finite formats stop at their actual final work second; no final rest is added.
 */
export function getGroupClassLiveTimer({ format = '', elapsed = 0, settings = {} } = {}) {
  const seconds = Math.max(0, Math.floor(Number(elapsed) || 0))
  const schema = settings?.workout_schema || {}
  const station = schema?.station_circuit

  if (format === 'Stasjonssirkel' || schema?.structure === 'station_circuit') {
    const count = Math.max(2, Math.min(8, Math.floor(Number(station?.station_count) || station?.stations?.length || 2)))
    const work = Math.max(1, Math.floor(finitePositive(station?.work_seconds ?? settings?.work_seconds, 45)))
    const transition = Math.max(0, Math.floor(finiteNonNegative(station?.transition_seconds ?? settings?.rest_seconds, 15)))
    const rounds = Math.max(1, Math.floor(Number(station?.rounds ?? settings?.rounds) || 3))
    const slots = rounds * count
    const slotLength = work + transition
    const totalSeconds = work * slots + transition * Math.max(0, slots - 1)
    const isComplete = seconds >= totalSeconds
    const slot = isComplete ? slots - 1 : Math.min(slots - 1, Math.floor(seconds / slotLength))
    const within = isComplete ? work : seconds - slot * slotLength
    const isTransition = !isComplete && slot < slots - 1 && within >= work
    return {
      kind: 'station',
      phase: isComplete ? 'FERDIG' : isTransition ? 'BYTE / ROTASJON' : 'ARBEID',
      phaseRemaining: isComplete ? 0 : Math.max(0, (isTransition ? slotLength : work) - within),
      remainingTotal: Math.max(0, totalSeconds - seconds),
      round: isComplete ? rounds : Math.floor(slot / count) + 1,
      rounds,
      station: isComplete ? count : slot % count + 1,
      stations: count,
      isComplete,
    }
  }

  const emomMatch = String(format).trim().toUpperCase().match(/^E(\d+(?:\.\d+)?)MOM$/)
  if (emomMatch || ['EMOM', 'EMOM 1', 'EMOM 2'].includes(format)) {
    const configuredEvery = Number(schema?.interval?.work_every_minutes)
    const everyMinutes = Math.max(0.25, Math.min(60,
      finitePositive(configuredEvery, Number(emomMatch?.[1]) || (format === 'EMOM 2' ? 2 : 1))))
    const cycle = Math.round(everyMinutes * 60)
    const work = Math.max(1, Math.min(cycle, finitePositive(
      settings?.work_seconds ?? schema?.interval?.work_seconds, cycle)))
    const rest = Math.max(0, Math.min(cycle - work, finiteNonNegative(
      settings?.rest_seconds ?? schema?.interval?.rest_seconds, 0)))
    const duration = Math.max(0, Number(schema?.duration_seconds) || Number(schema?.time_cap_seconds) || Number(settings?.duration_seconds) || 0)
    const isComplete = duration > 0 && seconds >= duration
    const within = seconds % cycle
    const phase = isComplete ? 'FERDIG' : within < work ? 'ARBEID' : within < work + rest ? 'KVILE' : 'VENTAR'
    const phaseRemaining = isComplete ? 0 : phase === 'ARBEID' ? work - within
      : phase === 'KVILE' ? work + rest - within : cycle - within
    const remainingTotal = duration ? Math.max(0, duration - seconds) : null
    const rounds = duration ? Math.ceil(duration / cycle) : null
    return {
      kind: 'emom',
      phase,
      // A partial final cycle ends at the class deadline, not the usual phase boundary.
      phaseRemaining: Math.max(0, remainingTotal === null ? phaseRemaining : Math.min(phaseRemaining, remainingTotal)),
      remainingTotal,
      round: rounds ? (isComplete ? rounds : Math.min(rounds, Math.floor(seconds / cycle) + 1)) : Math.floor(seconds / cycle) + 1,
      rounds,
      cycleSeconds: cycle,
      isComplete,
    }
  }

  const intervalFormat = ['Tabata', 'Intervall', 'Row Intervals', 'Intervall / Tabata'].includes(format)
    || schema?.structure === 'interval'
  if (intervalFormat) {
    const work = Math.max(1, Math.floor(finitePositive(schema?.interval?.work_seconds ?? settings?.work_seconds, 20)))
    const rest = Math.max(0, Math.floor(finiteNonNegative(schema?.interval?.rest_seconds ?? settings?.rest_seconds, 10)))
    const rounds = Math.max(1, Math.floor(Number(settings?.rounds ?? schema?.rounds) || 8))
    const slotsPerRound = Math.max(1, Math.floor(Number(schema?.interval_exercise_count)
      || (Array.isArray(schema?.items) ? schema.items.filter(item => !item?.is_rest).length : 0)
      || 1))
    const slots = rounds * slotsPerRound
    const cycle = work + rest
    const totalSeconds = work * slots + rest * Math.max(0, slots - 1)
    const isComplete = seconds >= totalSeconds
    const slot = isComplete ? slots - 1 : Math.min(slots - 1, Math.floor(seconds / cycle))
    const within = isComplete ? work : seconds - slot * cycle
    const isRest = !isComplete && slot < slots - 1 && within >= work
    return {
      kind: 'interval',
      phase: isComplete ? 'FERDIG' : isRest ? 'KVILE' : 'ARBEID',
      phaseRemaining: isComplete ? 0 : Math.max(0, (isRest ? cycle : work) - within),
      remainingTotal: Math.max(0, totalSeconds - seconds),
      round: isComplete ? rounds : Math.floor(slot / slotsPerRound) + 1,
      rounds,
      slot: slot % slotsPerRound + 1,
      slotsPerRound,
      isComplete,
    }
  }

  if (['AMRAP', 'Nedteljing'].includes(format)) {
    const duration = Math.max(0, Number(schema?.time_cap_seconds) || Number(schema?.duration_seconds) || Number(settings?.duration_seconds) || 0)
    const remaining = duration ? Math.max(0, duration - seconds) : null
    const isComplete = duration > 0 && seconds >= duration
    return {
      kind: 'countdown',
      phase: isComplete ? 'FERDIG' : 'TID ATT',
      phaseRemaining: remaining,
      remainingTotal: remaining,
      round: null,
      rounds: null,
      isComplete,
    }
  }

  return { kind: 'elapsed', phase: 'PÅGÅR', phaseRemaining: null, remainingTotal: null, round: null, rounds: null, isComplete: false }
}

// Only composed AMRAP blocks are opted into the shared part clock. Other
// compositions still use the existing class controls until their transitions
// (open-ended blocks, timed breaks and mixed formats) are explicitly supported.
function composedAmrapPlan(session) {
  const parts = session?.timer_settings?.workout_schema?.composite_blocks
  if (session?.timer_format !== 'Samansett økt' || !Array.isArray(parts) || parts.length < 2 || parts.length > 8) return null
  const plan = parts.map((part,index) => ({
    name: 'Del ' + String.fromCharCode(65+index),
    duration: Number(part?.duration_seconds ?? Number(part?.minutes)*60),
    format: part?.format,
  }))
  if (parts.some((part,index) => part?.warmup_group || (part?.transitionMode === 'timed' && index < parts.length-1))) return null
  return plan.every(p => p.format === 'AMRAP' && Number.isInteger(p.duration) && p.duration >= 1 && p.duration <= 10800) ? plan : null
}

export function groupClassElapsed(session, now = Date.now()) {
  const started = Date.parse(session?.timer_started_at)
  return Math.max(0, Number(session?.timer_elapsed_seconds)||0)
    + (Number.isFinite(started) ? Math.max(0, Math.floor((now-started)/1000)) : 0)
}

export function getComposedAmrapClock(session, now = Date.now()) {
  const plan = composedAmrapPlan(session)
  if (!plan) return null
  const rawIndex = session.timer_settings.group_live_part_index ?? 0
  if (!Number.isInteger(rawIndex) || rawIndex < 0 || rawIndex >= plan.length) return null
  const part = plan[rawIndex]
  const elapsed = Math.min(part.duration,groupClassElapsed(session,now))
  const remaining = part.duration-elapsed
  return {
    index:rawIndex, count:plan.length, name:part.name, elapsed, remaining,
    canAdvance:session.status==='active' && session.timer_status==='running' && remaining===0 && rawIndex<plan.length-1,
    isComplete:remaining===0, isFinal:rawIndex===plan.length-1,
  }
}

export function nextComposedAmrapPatch(session, now = Date.now()) {
  const part = getComposedAmrapClock(session,now)
  if (!part?.canAdvance) return null
  return {
    timer_settings:{...session.timer_settings,group_live_part_index:part.index+1},
    timer_elapsed_seconds:0, timer_started_at:new Date(now).toISOString(), timer_status:'running',
  }
}
