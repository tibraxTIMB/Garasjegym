// Eligibility for the authoring control only. Never infer a prescribed count
// from a name, or rewrite a saved prescription when a catalogue entry changes.
const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase()
  .replace(/['’]/g, '').replace(/&/g, ' and ').replace(/[^a-z0-9æøå]+/g, ' ').trim()

const db = /\b(?:dumb ?bells?|dbs?|manual(?:ar|er|ane|ene)?|h[åa]ndvekter)\b/
const kb = /\b(?:kettle ?bells?|kbs?)\b/
const incompatible = /\b(?:bb|barbells?|vektstong|vektstang|stong|stang|ez|landmine|trx|kabel|cable|medisinball|medicine ball|plate|vektskive|strikk|band|maskin|machine)\b/
const single = /\b(?:(?:single|one|1) (?:arm|hand|db|kb|dumbbell|kettlebell)|einarms?|enarms?|einsidig|unilateral|goblet|suitcase)\b/
const farmer = /^farmers? (?:carry|carries|walks?|holds?)$/
const devil = /^(?:devils? press(?:es)?|man ?makers?)$/

// Match whole movement names. A kettlebell or a dumbbell in the equipment
// list alone is insufficient (e.g. a goblet squat, pullover or hand switch).
const shared = [
  /^(?:(?:strict|floor|shoulder|push|overhead|military) )?press(?:es)?$/,
  /^(?:(?:hang|power|squat|hang squat) )?cleans?(?: and (?:press|jerk)| squat and press)?$/,
  /^(?:front|front rack|rack|bulgarian split|split) squats?$/,
  /^(?:(?:front rack|rack|walking|reverse|front rack reverse|overhead) )?lunges?$/,
  /^(?:thrusters?|(?:push |power )?jerks?|(?:gorilla|renegade|bent over) rows?)$/,
  /^(?:(?:romanian |sumo )?deadlifts?(?: markløft)?|rdl|markløft|rumensk markløft)$/,
  /^(?:weighted )?(?:box )?step (?:ups?|overs?)$/,
  /^(?:utfall|bakoverutfall|skulderpress|frontbøy|brystpress|front rack carry|rack carry|overhead carry)$/
]
const dumbbellOnly = [
  /^(?:(?:incline|decline|flat) )?(?:bench |chest |arnold )?press(?:es)?(?: flat)?$/,
  /^(?:(?:alternating|incline|seated) )?(?:biceps? |hammer |reverse )?curls?$/,
  /^(?:lateral|front|calf) raises?$/,
  /^(?:(?:rear delt|reverse|chest|incline) )?(?:fly|flyes|flies)$/,
  /^(?:chest supported|upright) rows?$/,
  /^(?:skull crushers?|triceps? kickbacks?|shrugs?|squats?|benkpress|sidehev|bicepscurl|tåhev)$/
]

export function canChooseTwoWeights(ex = {}) {
  if (!ex || ex.is_rest || ex.is_complex) return false
  const name = normalize(ex.name || ex.exercise_name)
  const gear = normalize(ex.equipment)
  if (!name || incompatible.test(name) || single.test(name) || single.test(gear)) return false
  const namedDB = db.test(name), namedKB = kb.test(name)
  // e.g. "Push Press" with "Vektstong / manualar" remains ambiguous.
  if (incompatible.test(gear) && !namedDB && !namedKB) return false
  const hasDB = db.test(gear), hasKB = kb.test(gear)
  if (gear && ((!hasDB && !hasKB) || (namedDB && !hasDB) || (namedKB && !hasKB))) return false
  const isDB = namedDB || (!namedKB && hasDB)
  const isKB = namedKB || (!namedDB && hasKB)
  const pairNamed = /\b(?:double|dual|two|2x?|to) (?:dbs?|kbs?|dumbbells?|kettlebells?|manualar|manualer)\b/.test(name)
  const movement = name.replace(/^(?:double|dual|two|2x?|to) /, '')
    .replace(db, '').replace(kb, '').replace(/\b(?:med|with)\b/g, '').replace(/\s+/g, ' ').trim()
  // A right/left lunge or step-up can still use both hands.
  const oneSide = /^(?:right|left|høgre|høyre|venstre)$/.test(normalize(ex.sideMode || ex.side_mode))
  if (oneSide && !/lunge|step |split squat|utfall/.test(movement)) return false
  if (farmer.test(movement)) return true
  if (devil.test(movement)) return isDB || (!gear && !namedKB)
  if (!isDB && !isKB) return false
  // The catalogue's ordinary snatches, swings and plain DB row are single.
  if (pairNamed && /^(?:snatches|snatch|swings?|rows?|ground to overhead)$/.test(movement)) return true
  return shared.some(rule => rule.test(movement)) || (isDB && dumbbellOnly.some(rule => rule.test(movement)))
}
