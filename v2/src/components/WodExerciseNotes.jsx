import {useState} from 'react'
import {MessageSquare,SlidersHorizontal} from 'lucide-react'
import './wod-exercise-notes.css'

// One level-specific set of optional fields, usable inside either editor.
export default function WodExerciseNotes({name,level,dose={},tempo=false,onChange}){
 const [open,setOpen]=useState(false)
 const current=[tempo&&dose.tempo?'Tempo '+dose.tempo:'',dose.variant?'Variant: '+dose.variant:'',dose.instruction?'Instruksjon: '+dose.instruction:''].filter(Boolean)
 return <div className="gg-wod-exercise-notes">
  <button type="button" className="gg-wod-exercise-notes-toggle" aria-label={'Instruksjon og variant · '+name} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><MessageSquare size={15}/><span>{open?'Skjul instruksjon og variant':current.length?current.join(' · '):'Instruksjon / variant'+(tempo?' / tempo':'')}</span><SlidersHorizontal size={14}/></button>
  {open&&<div className="gg-wod-exercise-notes-fields"><small>{level==='rx'?'RX':level==='scaled'?'Scaled':'Foundation'} · berre denne øvinga</small>{tempo&&<label>Tempo<input type="text" value={dose.tempo||''} onChange={e=>onChange({tempo:e.target.value})} placeholder="T.d. 3–1–1–0"/></label>}<label>Alternativ øving / variant<input type="text" value={dose.variant||''} onChange={e=>onChange({variant:e.target.value})} placeholder="Valfri skalering av rørsla"/></label><label>Instruksjon til øvinga<textarea rows="2" value={dose.instruction||''} onChange={e=>onChange({instruction:e.target.value})} placeholder="Teknikk, krav og gjennomføring …"/></label><button type="button" onClick={()=>setOpen(false)}>Ferdig</button></div>}
 </div>
}
