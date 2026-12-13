import {createContext,useContext,useEffect,useRef,useState} from 'react'
import {DnaKeyMatrix} from './DesignDNA.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {flowAcceptValue,flowKeyValue,flowNavigationIndex,flowHaptic} from '../lib/flowKeypad.js'

export const ResultInputContext=createContext(null)
export function useResultInputPad(editing){
 const [active,setActive]=useState(null),[custom,setCustom]=useState(false),fresh=useRef(true),activeRef=useRef(null)
 function close(){const element=activeRef.current?.element;activeRef.current=null;setActive(null);if(element===document.activeElement)element.blur()}
 function activate(target){
  if(activeRef.current?.element===target.element){activeRef.current=target;return}
  fresh.current=true;activeRef.current=target;setActive(target)
 }
 function fields(){return Array.from(activeRef.current?.element.closest('form')?.querySelectorAll('[data-gg-result-number]')||[]).filter(el=>!el.disabled&&el.getClientRects().length>0)}
 function move(delta,same=false){
  const list=fields(),element=activeRef.current?.element,index=flowNavigationIndex(list,element,delta,same)
  if(index===null){if(delta===1&&!same)close();return}
  flowHaptic('next');list[index].focus({preventScroll:true});list[index].scrollIntoView({block:'nearest',inline:'nearest'})
 }
 function preset(value){const target=activeRef.current;if(!target?.element.isConnected||!target.pattern)return;fresh.current=false;target.onValueChange(value);flowHaptic('tap')}
 function key(k){
  const target=activeRef.current
  if(!target?.element.isConnected){close();return}
  const value=flowKeyValue(target.element.value,k,{decimal:target.decimal,negative:target.negative,pattern:target.pattern,fresh:fresh.current})
  fresh.current=false;target.onValueChange(value);flowHaptic('tap')
 }
 useEffect(()=>{if(!editing&&activeRef.current)close()},[editing])
 useEffect(()=>{if(custom&&active?.element.isConnected)active.element.scrollIntoView({block:'nearest',inline:'nearest'})},[active,custom])
 useEffect(()=>{if(activeRef.current&&!activeRef.current.element.isConnected)close()})
 return {active,custom,toggleCustom:()=>{close();setCustom(v=>!v)},activate,close,move,key,preset,fields,onFormFocus:e=>{if(activeRef.current&&!e.target.matches('[data-gg-result-number]'))close()},hardwareEdit:()=>{fresh.current=false}}
}
export function ResultNumberInput({value,onValueChange,decimal=false,negative=false,pattern=false,field,floatingLabel,...props}){
 const pad=useContext(ResultInputContext)
 const activate=element=>pad?.activate({element,onValueChange,decimal,negative,pattern,label:props['aria-label']||'Tal'})
 const Input=floatingLabel?FloatingLabelInput:'input'
 const labelProps=floatingLabel?{label:floatingLabel,accessibleLabel:props['aria-label']||floatingLabel}:{}
 return <Input {...props} {...labelProps} type="text" inputMode={pad?.custom?'none':pattern||negative?'text':decimal?'decimal':'numeric'} autoComplete="off" data-gg-result-number="" data-flow-field={field||undefined} value={value??''} onFocus={e=>activate(e.currentTarget)} onClick={e=>activate(e.currentTarget)} onChange={e=>{const next=flowAcceptValue(e.target.value,{decimal,negative,pattern});if(next!==null){pad?.hardwareEdit();onValueChange(next)}}} onKeyDown={e=>{if(e.key==='Enter'||e.key==='Escape'){e.preventDefault();e.key==='Enter'?pad?.move(e.shiftKey?-1:1):pad?.close()}}}/>
}
export function ResultInputPad({pad}){
 const a=pad.active,list=pad.fields(),index=list.indexOf(a.element)
 return <aside className="gg-result-inputpad" aria-label="GG talpanel">
  <div className="gg-result-pad-heading"><span><small>GG INPUTPAD</small><strong>{a.label}</strong></span><button type="button" className="secondary-button" onClick={pad.close}>Ferdig</button></div>
  {a.pattern&&<div className="gg-result-rep-presets" role="group" aria-label="Ferdige repmønster">{['21-15-9','10-8-6-4-2','1-2-3-4-5'].map(value=><button type="button" key={value} onPointerDown={e=>e.preventDefault()} onClick={()=>pad.preset(value)}>{value}</button>)}</div>}
  <DnaKeyMatrix onKey={pad.key} onPrevious={()=>pad.move(-1)} onNext={()=>pad.move(1)} onSame={list.slice(index+1).some(el=>a.element.dataset.flowField&&el.dataset.flowField===a.element.dataset.flowField)?()=>pad.move(1,true):undefined} previousDisabled={index<=0} last={index<0||index===list.length-1} decimal={a.decimal} negative={a.negative} pattern={a.pattern} preventFocus/>
 </aside>
}
