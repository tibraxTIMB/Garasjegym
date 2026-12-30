import {useState} from 'react'
import {ChevronDown,TrendingUp,TrendingDown} from 'lucide-react'
import {amrapLadderLabel,amrapLadderReps,makeAmrapLadder,readAmrapLadder} from '../lib/amrapLadder.js'
import './amrap-ladder-control.css'

function preview(plan){
 return Array.from({length:5},(_,index)=>amrapLadderReps(plan,index)).join(' → ')
}

export function AmrapLadderReview({items}){
 if(!items.some(item=>item.amrap_ladder))return null
 let plan
 try{plan=readAmrapLadder(items)}catch{return <small role="alert">Kontroller AMRAP-stigen før lagring.</small>}
 return <div className="gg-rep-ladder-review">
  <strong>AMRAP-stige · {amrapLadderLabel(plan)}</strong>
  <span>{preview(plan)} … reps per øving</span>
 </div>
}

export default function AmrapLadderControl({plan,issue,onApply}){
 const [open,setOpen]=useState(false)
 const [direction,setDirection]=useState('up')
 const [start,setStart]=useState('2')
 const [step,setStep]=useState('2')
 const [edited,setEdited]=useState(false)
 function toggle(){
  setDirection(plan?.direction||'up')
  setStart(String(plan?.start??2))
  setStep(String(plan?.step??2))
  setEdited(false)
  setOpen(!open)
 }
 function choose(value){
  setDirection(value)
  if(!edited&&!plan)setStart(value==='up'?'2':'10')
 }
 let draft=null,message=''
 try{draft=makeAmrapLadder(Number(start),Number(step),direction)}catch(e){message=e.message}
 const minimum=draft&&direction==='down'?amrapLadderReps(draft,draft.start):null
 const Icon=plan?.direction==='down'?TrendingDown:TrendingUp
 const field=(label,value,write)=><label><span>{label}</span>
  <input aria-label={label} type="text" inputMode="numeric" autoComplete="off" maxLength={4}
   value={value} onChange={e=>{if(/^\d*$/.test(e.target.value))write(e.target.value)}}
   onFocus={e=>e.target.select()} onKeyDown={e=>{if(e.key==='Enter')e.preventDefault()}}/>
 </label>
 return <section className="gg-rep-ladder" data-active={!!plan}>
  <button className="gg-rep-ladder-toggle" type="button" aria-label="AMRAP-stige" aria-expanded={open} onClick={toggle}>
   <Icon size={18} aria-hidden="true"/><strong>AMRAP-stige</strong>
   <span>{issue?'Kontroller':plan?amrapLadderLabel(plan):'Stigande / fallande'}</span>
   <ChevronDown size={16} aria-hidden="true"/>
  </button>
  {issue&&<small role="alert">{issue}</small>}
  {open&&<div className="gg-rep-ladder-edit">
   {!issue&&<>
    <div className="gg-rep-ladder-pair" role="group" aria-label="Retning">
     <button type="button" aria-pressed={direction==='up'} onClick={()=>choose('up')}>Stigande</button>
     <button type="button" aria-pressed={direction==='down'} onClick={()=>choose('down')}>Fallande</button>
    </div>
    <div className="gg-rep-ladder-pair">
     {field('Startreps',start,value=>{setStart(value);setEdited(true)})}
     {field('Endring per runde',step,setStep)}
    </div>
    {draft?<div aria-live="polite" className="gg-rep-ladder-sample">
     <strong>{preview(draft)} …</strong>
     <small>Erstattar reps på alle øvingar og nivå. {minimum?'Held fram med '+minimum+(minimum===1?' rep':' reps')+' til tida er ute.':'Aukar kvar runde til tida er ute.'}</small>
    </div>:<small role="alert">{message}</small>}
    <button type="button" className="gg-rep-ladder-apply" disabled={!draft} onClick={()=>{if(onApply(draft))setOpen(false)}}>Bruk stige</button>
   </>}
   {plan&&<>
    <button type="button" onClick={()=>{if(onApply(null))setOpen(false)}}>Fjern stige</button>
    {!issue&&<small>Fjernar du stigen, blir startreps brukt i kvar runde.</small>}
   </>}
  </div>}
 </section>
}
