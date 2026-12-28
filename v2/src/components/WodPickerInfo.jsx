import {useState} from 'react'
import {Info, Star, ExternalLink} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {exerciseMuscleProfile, DETAILED_MUSCLE_LABELS} from '../lib/exerciseMuscleProfiles.js'
import {formatComplexSequence} from '../lib/wodComplexes.js'
import ExerciseMark from './ExerciseMark.jsx'
import './wod-picker-sketch.css'

function muscleLabels(keys) {
  return (keys || []).map(key => DETAILED_MUSCLE_LABELS[key]).filter(Boolean).join(', ')
}

function ExerciseFavorite({owner, name, favorite, setFavorites}) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(false)
  async function toggle() {
    if (saving) return
    setSaving(true)
    setError(false)
    try {
      const row = {user_id:owner, exercise_name:name}
      const table = supabase.from('exercise_favorites')
      const result = favorite
        ? await table.delete().eq('user_id', owner).eq('exercise_name', name)
        : await table.upsert(row, {onConflict:'user_id,exercise_name', ignoreDuplicates:true})
      if (result.error) throw result.error
      setFavorites(previous => favorite
        ? previous.filter(entry => entry !== name)
        : [...new Set([...previous, name])])
    } catch {
      setError(true)
    } finally {
      setSaving(false)
    }
  }
  return <>
    <button type="button" onClick={toggle} disabled={saving} aria-pressed={favorite}>
      <Star size={16} fill={favorite?'currentColor':'none'} aria-hidden="true"/>
      {saving ? 'Lagrar …' : favorite ? 'Fjern frå favorittar' : 'Legg til i favorittar'}
    </button>
    {error && <span role="alert">Kunne ikkje endra favoritten. Prøv igjen.</span>}
  </>
}

function ExerciseFacts({exercise, owner, favorite, setFavorites}) {
  const profile = exerciseMuscleProfile(exercise.name)
  const primary = muscleLabels(profile?.primary)
  const mobility = muscleLabels(profile?.mobilityTargets)
  const groups = [
    ['Utstyr', exercise.equipment],
    ['Kroppsområde', exercise.body_area],
    ['Rørsle', exercise.movement_pattern],
    [mobility ? 'Mobilitet' : 'Hovudmusklar', mobility || primary],
    ['Medverkande musklar', muscleLabels(profile?.secondary)],
    ['Stabilisering', muscleLabels(profile?.stabilizers)]
  ].filter(([,value]) => value)
  return <div className="gg-picker-facts">
    <div className="gg-motion-detail__preview">
      <ExerciseMark exercise={exercise} size={72}/>
      <div><strong>{exercise.name}</strong><span>{exercise.category}</span></div>
    </div>
    {exercise.is_complex && <p className="wod-complex-sequence">{formatComplexSequence(exercise.complex_steps)}</p>}
    {exercise.description
      ? <div><b>Teknikk</b><p>{exercise.description}</p></div>
      : !exercise.is_complex && <p>Ingen teknikkskildring er lagra.</p>}
    <dl>{groups.map(([title, value]) => <div key={title}><dt>{title}</dt><dd>{value}</dd></div>)}</dl>
    {exercise.video_url && /^https?:\/\//i.test(exercise.video_url) &&
      <a href={exercise.video_url} target="_blank" rel="noreferrer">Sjå video <ExternalLink size={15}/></a>}
    {owner && <ExerciseFavorite owner={owner} name={exercise.name} favorite={favorite} setFavorites={setFavorites}/>}
  </div>
}

// Keep the long catalogue light. Only mount the anatomy, preview and actions on demand.
export default function WodPickerInfo(props) {
  const [expanded, setExpanded] = useState(false)
  return <details name="gg-exercise-picker-info" className="gg-picker-exercise-info gg-motion-detail"
    onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary aria-label={'Vis rørsle og info om '+props.exercise.name}>
      <Info size={18} aria-hidden="true"/> Rørsle og info
    </summary>
    {expanded && <ExerciseFacts {...props}/>}
  </details>
}
