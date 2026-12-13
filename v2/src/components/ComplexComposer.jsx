import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useState} from 'react'
import {createPortal} from 'react-dom'
import {buildCustomComplex} from '../lib/wodComplexes.js'
const validReps=value=>/^\d+$/.test(String(value))&&Number(value)>=1&&Number(value)<=100
export default function ComplexComposer({exercises,onAdd,onClose}){
 const [query,setQuery]=useState(''),[steps,setSteps]=useState([]),[error,setError]=useState('')
 const catalog=exercises.filter(x=>x.id&&!x.is_complex&&!x.is_rest&&x.name)
 const results=catalog.filter(x=>x.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,12)
 const update=(i,patch)=>setSteps(old=>old.map((row,j)=>i===j?{...row,...patch}:row))
 function move(i,delta){setSteps(old=>{const next=old.slice(),j=i+delta;if(j<0||j>=next.length)return old;[next[i],next[j]]=[next[j],next[i]];return next})}
 function save(){try{const complex=buildCustomComplex(steps);onAdd({...complex,equipment:[...new Set(steps.map(x=>x.equipment).filter(Boolean))].join(' / ')})}catch(e){setError(e.message)}}
 return createPortal(<div className="gg-architect-issue-backdrop" onClick={onClose}><section role="dialog" aria-modal="true" aria-label="Lag eige kompleks" className="gg-architect-issue-sheet gg-compact-settings gg-lean-complex" onClick={e=>e.stopPropagation()}><header><strong>Lag eige kompleks</strong><button type="button" aria-label="Lukk kompleksbyggjaren" onClick={onClose}>×</button></header><p>Vel øvingane i rekkjefølgje. Desse blir éi samanhengande øving i denne delen.</p>
 {steps.map((row,i)=><div className="gg-lean-complex-step" key={row.key}><strong>{i+1}. {row.name}</strong><div className="gg-complex-step-controls"><div className="gg-complex-reps"><button type="button" aria-label={'Færre reps '+(i+1)} disabled={!validReps(row.reps)||Number(row.reps)<=1} onClick={()=>update(i,{reps:Number(row.reps)-1})}>−</button><FloatingLabelInput label="Reps" accessibleLabel={'Reps '+(i+1)} type="text" inputMode="numeric" autoComplete="off" maxLength={3} aria-invalid={!validReps(row.reps)} value={String(row.reps)} onChange={e=>update(i,{reps:e.target.value})}/><button type="button" aria-label={'Fleire reps '+(i+1)} disabled={!validReps(row.reps)||Number(row.reps)>=100} onClick={()=>update(i,{reps:Number(row.reps)+1})}>+</button></div><div className="gg-complex-order"><button type="button" aria-label={'Flytt opp '+(i+1)} disabled={i===0} onClick={()=>move(i,-1)}>↑</button><button type="button" aria-label={'Flytt ned '+(i+1)} disabled={i===steps.length-1} onClick={()=>move(i,1)}>↓</button><button type="button" className="gg-complex-remove" aria-label={'Fjern deløving '+(i+1)} onClick={()=>setSteps(old=>old.filter((_,j)=>j!==i))}>×</button></div></div></div>)}
 <FloatingLabelInput label="Søk vanlege øvingar" type="search" value={query} autoComplete="off" onChange={e=>setQuery(e.target.value)} hint="Front squat, clean …"/>
 <div className="gg-lean-complex-results">{results.map(x=><button key={x.id} type="button" disabled={steps.length>=12} onClick={()=>{setSteps(old=>[...old,{key:crypto.randomUUID(),exercise_id:x.id,name:x.name,equipment:x.equipment,reps:1}]);setQuery('');setError('')}}>+ {x.name}</button>)}</div>
 {steps.some(row=>!validReps(row.reps))&&<p role="alert" className="gg-complex-validation">Skriv eit heilt tal frå 1 til 100 reps.</p>}{error&&<p role="alert">{error}</p>}<button type="button" className="primary-button" disabled={steps.length<2||steps.some(row=>!validReps(row.reps))} onClick={save}>Legg til kompleks · {steps.length} øvingar</button></section></div>,document.body)
}
