import {useState} from 'react'
import {DnaKeyMatrix} from './DesignDNA.jsx'
import {sharedPartDosePatch} from '../lib/sharedPartDose.js'
import './shared-part-dose.css'
export default function SharedPartDose({level,count,allowSets,onApply}){
 const [open,setOpen]=useState(false),[values,setValues]=useState({reps:'',sets:''}),[active,setActive]=useState(null)
 const patch=sharedPartDosePatch(values,allowSets)
 function press(key){if(!active)return;setValues(old=>{const value=old[active]||'';return {...old,[active]:key==='clear'?'':key==='backspace'?value.slice(0,-1):/^\d$/.test(key)&&value.length<5?value+key:value}})}
 const close=()=>{setOpen(false);setActive(null);setValues({reps:'',sets:''})}
 return <section className="gg-shared-dose-control"><button type="button" className="secondary-button gg-shared-dose-toggle" aria-expanded={open} onClick={()=>{if(open)close();else setOpen(true)}}>Felles dosering <small>{count} øvingar · {level==='rx'?'RX':level==='scaled'?'Scaled':'Foundation'}</small></button>{open&&<div className="gg-shared-dose-body"><div className="gg-shared-dose-fields">{(allowSets?['sets','reps']:['reps']).map(field=><button type="button" key={field} className={'gg-shared-dose-field'+(active===field?' active':'')} aria-label={field==='sets'?'Felles sett':'Felles reps'} onClick={()=>setActive(field)}><small>{field==='sets'?'Sett':'Reps'}</small><strong>{values[field]||'–'}</strong></button>)}</div>{active&&<DnaKeyMatrix onKey={press} onPrevious={()=>setActive(allowSets?'sets':null)} onNext={()=>setActive(active==='sets'?'reps':null)} previousDisabled={!allowSets||active==='sets'} last={active==='reps'}/>}<small>Endrar berre utfylte felt. RX-reps følgjer òg nivå utan eigne reps. Individuelle dosar kan justerast etterpå.</small><button type="button" className="primary-button" disabled={!patch} onClick={()=>{if(onApply(values)!==false)close()}}>Bruk på {count} øvingar</button></div>}</section>
}
