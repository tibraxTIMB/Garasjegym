import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useState} from 'react'
import {parseRoundReps} from '../lib/roundReps.js'
import './round-reps.css'
export default function RoundRepControl({sequence=[],onApply}){
 const [expanded,setExpanded]=useState(false),[draft,setDraft]=useState('')
 const parsed=parseRoundReps(draft)
 return <section className="gg-round-reps"><button type="button" className="secondary-button gg-round-toggle" aria-expanded={expanded} onClick={()=>{setDraft(sequence.join('-'));setExpanded(v=>!v)}}>Reps per runde · {sequence.length?sequence.join('–'):'Fast dosering'} {expanded?'−':'+'}</button>{expanded&&<div className="gg-round-body"><div className="gg-round-options">{['21-15-9','15-12-9','10-8-6','3-6-9-12'].map(p=><button type="button" key={p} aria-pressed={draft===p} onClick={()=>setDraft(p)}>{p}</button>)}</div><FloatingLabelInput label="Eige mønster" hint="T.d. 21-15-9" type="text" inputMode="text" value={draft} onChange={e=>setDraft(e.target.value)}/><small>Same mønster for alle reps-øvingane i delen. Ei runde omfattar alle øvingane. Ladder blir For Time.</small>{parsed.length>0&&<small>{parsed.length} rundar · {parsed.join(' → ')} reps per øving</small>}<button type="button" className="primary-button" disabled={!parsed.length} onClick={()=>{if(onApply(parsed)!==false)setExpanded(false)}}>Bruk mønster</button></div>}</section>
}
