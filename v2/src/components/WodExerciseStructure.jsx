import {useState} from 'react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {PartNumberField} from './WodPartTiming.jsx'
import './wod-exercise-notes.css'

// Only the actual format's structural options; no second copy of ordinary dosage.
export default function WodExerciseStructure({exercise,manualSlot=false,superset=false,rest=false,onChange}){
 const [open,setOpen]=useState(false)
 if(!manualSlot&&!superset&&!rest)return null
 const summary=[manualSlot?'Intervall '+(exercise.minuteSlot||'roter'):null,superset?'Gruppe '+(exercise.group||'A'):null,rest?'Pause '+(exercise.restSeconds===''||exercise.restSeconds==null?'–':exercise.restSeconds+' s'):null].filter(Boolean).join(' · ')
 return <div className="gg-wod-exercise-structure">
  <button type="button" className="gg-wod-exercise-notes-toggle" aria-label={'Oppsett · '+exercise.name} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span>{summary}</span><span aria-hidden="true">{open?'−':'+'}</span></button>
  {open&&<div className="gg-wod-structure-fields">
   {manualSlot&&<div><FloatingLabelInput label="Intervallnummer / oppgåve" hint="Tomt = roter" value={exercise.minuteSlot||''} onChange={e=>onChange({minuteSlot:e.target.value})}/><div className="gg-wod-structure-presets" role="group" aria-label="Intervallnummer">{['','1','2','3','4','5','6'].map(v=><button type="button" key={v} aria-pressed={String(exercise.minuteSlot||'')===v} onClick={()=>onChange({minuteSlot:v})}>{v||'Roter'}</button>)}</div></div>}
   {superset&&<div><FloatingLabelInput label="Supersett-gruppe" value={exercise.group??'A'} maxLength={2} onChange={e=>onChange({group:e.target.value.toUpperCase().slice(0,2)})}/><div className="gg-wod-structure-presets" role="group" aria-label="Supersett-gruppe">{['A','B','C','D'].map(v=><button type="button" key={v} aria-pressed={(exercise.group||'A')===v} onClick={()=>onChange({group:v})}>{v}</button>)}</div></div>}
   {rest&&<PartNumberField label="Pause etter øving (sek)" min={0} max={100000} presets={[0,15,30,45,60,90,120]} allowEmpty value={exercise.restSeconds??''} onChange={v=>onChange({restSeconds:v})}/>}
  </div>}
 </div>
}
