// GARMIN NATIV — read-only projection of saved GG results into FIT set fields.
// No GG changes, FIT file encoding, credentials, network access or upload.
// Only reviewed exercise mappings and evidenced actual set values may be exported.
// The separate encoder must preserve activity sensor data and message chronology.
import {isIndividualPerformance, isUsablePerformedSet, recordedSetsWithStatus, performanceSnapshot} from '../../v2/src/lib/performanceEvidence.js';
const number = (v) => typeof v === 'number' || (typeof v === 'string' && v.trim() !== '') ? Number(v) : NaN;
const finite = (v) => Number.isFinite(number(v)) && number(v) >= 0;
const norm = (v) => String(v ?? '').trim().toLowerCase();
const integer = (v) => finite(v) && Number.isInteger(number(v));
export function projectGarminSets(log, {approvedByExerciseId = {}, observedTiming = {}} = {}) {
  const sets = [], issues = [];
  const omit = (reason, exerciseId, setNumber) => issues.push({reason, exerciseId, setNumber});
  if (!isIndividualPerformance(log)) return {sets, issues:[{reason:'not_individual_measured_performance'}]};
  const rows = log?.exercises ?? log?.workout_exercises ?? [];
  if (!Array.isArray(rows)) throw new TypeError('Expected stored workout exercises');
  rows.forEach((ex, i) => {
    const id = ex.exercise_id;
    const snapshot = performanceSnapshot(log, ex, i);
    const matching = snapshot && norm(snapshot.exercise_name) === norm(ex.exercise_name);
    if (ex.is_rest || (matching && (snapshot.is_rest || snapshot.is_complex)) || ex.is_complex) {
      omit('rest_or_complex_requires_separate_projection', id, null); return;
    }
    const mapping = id && Object.hasOwn(approvedByExerciseId, id) ? approvedByExerciseId[id] : null;
    if (!mapping || mapping.approved !== true || !integer(mapping.categoryCode) ||
        !integer(mapping.exerciseCode) || number(mapping.categoryCode) >= 65534 ||
        number(mapping.exerciseCode) >= 65535) {
      omit('exercise_mapping_not_approved', id, null); return;
    }
    recordedSetsWithStatus(ex, snapshot).forEach((set,j) => {
      const n = set.set_number ?? j+1;
      if (!isUsablePerformedSet(set) || set.complex_status || !integer(set.reps) ||
          number(set.reps) < 1 || number(set.reps) >= 65535) {
        omit('not_plain_measured_repetition_set', id, n); return;
      }
      const timing = set.id && Object.hasOwn(observedTiming,set.id) ? observedTiming[set.id] : null;
      // FIT dateTime uses whole seconds since 1989-12-31 UTC. These must come
      // from real recorded set events, not scheduled EMOM slots or guessed times.
      if (!timing || !integer(timing.startTime) || !integer(timing.timestamp) ||
          timing.timestamp <= timing.startTime || !finite(timing.duration) ||
          timing.duration <= 0 || timing.duration > timing.timestamp-timing.startTime+1 ||
          timing.timestamp >= 4294967295) {
        omit('observed_set_timing_required', id, n); return;
      }
      const message = {setType:'active',startTime:number(timing.startTime),
        timestamp:number(timing.timestamp),duration:number(timing.duration),
        repetitions:number(set.reps),category:[number(mapping.categoryCode)],
        categorySubtype:[number(mapping.exerciseCode)]};
      if (set.load_kg != null && String(set.load_kg).trim() !== '') {
        if (!finite(set.load_kg) || number(set.load_kg)*16 >= 65535) {
          omit('weight_outside_fit_range', id,n); return;
        }
        message.weight=number(set.load_kg);
      }
      sets.push({sourceSetId:set.id,sourceExerciseId:id,message});
    });
  });
  sets.sort((a,b)=>a.message.startTime-b.message.startTime || a.message.timestamp-b.message.timestamp);
  return {sets:sets.map((s,i)=>({...s,message:{...s.message,messageIndex:i}})),issues};
}
// Explicitly do not reconstruct exercise chronology from AMRAP score alone.
// No inferred set count, rests, pulse, kg or calorie estimates are introduced.
// Unknown or unsupported records stay in GG and are included in issues.
