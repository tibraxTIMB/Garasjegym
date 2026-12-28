/** RX owns the default rep count. A level only diverges after an explicit override. */
export function hasIndependentReps(levels, level) {
  if (level === 'rx') return false
  const rx = String(levels?.rx?.reps ?? '')
  const dose = levels?.[level]
  if (!dose) return false
  if (dose.repsOverride === true) return true
  if (dose.repsOverride === false) return false
  // Old saved WODs had no flag; keep their deliberately different reps.
  return dose.reps != null && dose.reps !== '' && String(dose.reps) !== rx
}

export function applySharedReps(levels, reps) {
  const nextReps = String(reps)
  const source = levels || {}
  const result = { ...source, rx: { ...(source.rx || {}), reps: nextReps } }
  for (const level of ['intermediate', 'scaled', 'foundation']) {
    const dose = source[level]
    if (dose && !hasIndependentReps(source, level)) {
      result[level] = { ...dose, reps: nextReps }
    }
  }
  return result
}

/** Forward an RX dose change only to Scaled/Foundation fields still matching RX.
 * Explicitly different dose values are never overwritten. Reps use applySharedReps.
 */
export function inheritRxDoseFields(levels,patch){
 const source=levels||{},rx=source.rx||{},next={...source,rx:{...rx,...patch}}
 const keys=Object.keys(patch).filter(k=>!['reps','repsOverride','variant','instruction'].includes(k))
 // A mode switch is atomic; within a matching mode, unchanged fields still inherit.
 const loadFields=new Set(['loadMode','loadKg','loadKgMen','loadKgWomen','implementCount','percent1rm','rir','rirRange'])
 const switching=Object.hasOwn(patch,'loadMode')&&String(patch.loadMode??'')!==String(rx.loadMode??'')
 const sameLoad=dose=>String(dose.loadMode??'')===String(rx.loadMode??'')&&(!switching||[...loadFields].every(key=>String(dose[key]??'')===String(rx[key]??'')))
 for(const id of ['scaled','foundation']){
  const dose=source[id]
  if(!dose)continue
  const inherited={}
  for(const key of keys)if((!loadFields.has(key)||sameLoad(dose))&&String(dose[key]??'')===String(rx[key]??''))inherited[key]=patch[key]
  if(Object.keys(inherited).length)next[id]={...dose,...inherited}
 }
 return next
}

/** The direct warmup editor may keep identical legacy levels in sync, but
 * must not copy explicitly level-specific notes or overwrite distinct doses. */
export function matchingPrepDoseLevels(levels,patch){
 const source=levels||{},rx=source.rx||{}
 if(Object.hasOwn(patch,'variant')||Object.hasOwn(patch,'instruction'))return []
 const fields=new Set(['sets','reps','durationSeconds','distanceMeters','calories','loadMode','loadKg','loadKgMen','loadKgWomen','implementCount','percent1rm','rir','rirRange','heightCm','heightCmMen','heightCmWomen',...Object.keys(patch).filter(k=>k!=='repsOverride')])
 return Object.entries(source).filter(([key,d])=>key!=='rx'&&d&&!d.repsOverride&&[...fields].every(field=>String(d[field]??'')===String(rx[field]??''))).map(([key])=>key)
}
