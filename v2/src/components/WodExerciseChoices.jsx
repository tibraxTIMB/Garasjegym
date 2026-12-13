import {useState} from 'react'
import './wod-exercise-notes.css'

const loads=[['none','Fri'],['kg','Kg'],['rir','RIR'],['percent','% 1RM'],['bodyweight','Kroppsvekt']]
const units=[['min','Min'],['s','Sek'],['m','Meter'],['cal','Cal']]
export default function WodExerciseChoices({name,dose={},hasLoad=false,rowUnit,sideOptions=[],sideMode='',timed=false,repsMode='fixed',onDose,onUnit,onItem}){
 const [open,setOpen]=useState(null)
 const choices=[
  ...(hasLoad?[{id:'load',label:'Belastning',value:dose.loadMode||'none',options:loads,change:value=>onDose({loadMode:value})}]:[]),
  ...(rowUnit?[{id:'unit',label:'Måleining',value:rowUnit,options:units,change:onUnit}]:[]),
  ...(sideOptions.length?[{id:'side',label:'Side',value:sideMode,options:sideOptions.map(o=>[o.value,o.label]),change:value=>onItem({sideMode:value})}]:[]),
  ...(timed?[{id:'reps',label:'Reps',value:repsMode,options:[['fixed','Fast'],['amrap','Maks']],change:value=>onItem({repsMode:value})}]:[])
 ]
 if(!choices.length)return null
 const current=choices.find(c=>c.id===open)
 return <div className="gg-wod-exercise-choices"><div className="gg-wod-choice-chips">{choices.map(c=><button key={c.id} type="button" aria-label={name+' · '+c.label} aria-expanded={open===c.id} onClick={()=>setOpen(v=>v===c.id?null:c.id)}><span>{c.label}</span><strong>{c.options.find(([id])=>id===c.value)?.[1]||'Vel'}</strong></button>)}</div>{current&&<div className="gg-wod-choice-panel" role="group" aria-label={name+' · vel '+current.label.toLowerCase()}>{current.options.map(([id,label])=><button key={id} type="button" aria-pressed={current.value===id} onClick={()=>{if(current.value!==id)current.change(id);setOpen(null)}}>{label}</button>)}</div>}</div>
}
