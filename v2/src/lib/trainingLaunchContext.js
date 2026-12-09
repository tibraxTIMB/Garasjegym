const normalizeId = value => {
  if (typeof value !== 'string') return null
  const normalized = value.trim()
  return normalized || null
}

/**
 * Empty context for a workout started outside a PT assignment/program session.
 * Use a factory so every workout starts with its own state object.
 */
export const emptyTrainingLaunchContext = () => ({
  assignmentId: null,
  programSessionId: null,
})

/**
 * Preserve the PT link that launched a workout. The database RPC validates
 * ownership, WOD matching and that only one PT link is completed per log.
 */
export function captureTrainingLaunchContext({
  launchAssignmentId = null,
  launchProgramSessionId = null,
  launchPTAppointmentId = null,
} = {}) {
  // A verified appointment is a display origin, not another save link.
  const ptAppointmentId = normalizeId(launchPTAppointmentId)
  return {
    ...(ptAppointmentId ? { ptAppointmentId } : {}),
    assignmentId: normalizeId(launchAssignmentId),
    programSessionId: normalizeId(launchProgramSessionId),
  }
}

/** Use the active draft, not the transient navigation request. */
export function trainingTimerOrigin(context, { classSessionId = null, hasWod = false } = {}) {
  if (normalizeId(classSessionId)) return 'GRUPPETIME'
  if (normalizeId(context?.ptAppointmentId)) return 'PT-TIME'
  if (normalizeId(context?.assignmentId)) return 'TILDELT FRÅ PT'
  if (normalizeId(context?.programSessionId)) return 'FRÅ TRENINGSPLANEN'
  return hasWod ? 'EIGEN WOD' : 'EIGA ØKT'
}
