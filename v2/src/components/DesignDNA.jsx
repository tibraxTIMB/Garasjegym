import {useRef} from 'react'
import {useUiEngine} from './UiEngineContext.js'
import {ArrowLeft,ArrowRight,ArrowDown,Check,Delete} from 'lucide-react'
import {DNA_NUMBER_KEYS,shouldDismissSheet} from '../lib/designDNA.js'
import './design-dna.css'

// One visual key matrix for builder and results. Each host retains its domain validation.
export function DnaKeyMatrix({onKey,onPrevious,onNext,onSame,previousDisabled=false,last=false,decimal=false,time=false,negative=false,pattern=false,feedback,preventFocus=false,nextLabel=null,nextAriaLabel=null,wideNext=false}){
 const engine=useUiEngine()
 const Key=engine?.KeyButton||'button'
 const protect=preventFocus?e=>e.preventDefault():undefined
 const keyButton=(key,label,disabled=false)=> <Key type="button" key={key} disabled={disabled} data-feedback={feedback?.key===key?feedback.kind:undefined} aria-label={key==='backspace'?'Slett siste siffer':key==='clear'?'Tøm felt':undefined} onPointerDown={protect} onClick={()=>onKey(key)}>{label}</Key>
 return <div className="gg-dna-keys" role="group" aria-label="Numerisk tastatur">
  {DNA_NUMBER_KEYS.map(key=>key==='previous'?<Key key={key} type="button" aria-label="Førre felt" disabled={previousDisabled} onPointerDown={protect} onClick={onPrevious}><ArrowLeft size={20}/></Key>:key==='same'?<Key key={key} type="button" aria-label="Neste felt av same type" disabled={!onSame} onPointerDown={protect} onClick={onSame}><ArrowDown size={20}/></Key>:key==='next'?<Key key={key} type="button" className={'gg-dna-next'+(wideNext?' gg-dna-next-wide':'')} aria-label={nextAriaLabel||(last?'Ferdig':'Neste talfelt')} onPointerDown={protect} onClick={onNext}>{nextLabel?<><span>{nextLabel}</span>{last?<Check size={20}/>:<ArrowRight size={20}/>}</>:last?<Check size={20}/>:<ArrowRight size={20}/>}</Key>:key==='separator'?keyButton(pattern?'-':time?':':',',pattern?'−':time?':':',',!pattern&&!time&&!decimal):key==='reset'?keyButton(negative?'-':'clear',negative?'−':'C'):keyButton(key,key==='backspace'?<Delete size={19}/>:key))}
 </div>
}
export function DnaWeightSteps({onStep,feedback}){
 const engine=useUiEngine()
 const Key=engine?.KeyButton||'button'
 return <div className="gg-flow-weight-steps gg-dna-weight-steps">{[-5,-2.5,2.5,5].map(n=><Key key={n} type="button" aria-label={(n>0?'Auk':'Reduser')+' med '+Math.abs(n)+' kg'} data-feedback={feedback?.key===n?feedback.kind:undefined} onPointerDown={e=>e.preventDefault()} onClick={()=>onStep(n)}>{n>0?'+':''}{String(n).replace('.',',')}</Key>)}</div>
}
export function DnaChoice({label,value,options,onChange,disabled=false}){
 const engine=useUiEngine()
 const Control=engine?.ChoiceButton||'button'
 return <div className="gg-dna-choice" role="group" aria-label={label}>{options.map(option=><Control key={option.value} type="button" aria-pressed={value===option.value} disabled={disabled||option.disabled} onClick={()=>onChange(option.value)}>{option.label}</Control>)}</div>
}
export function DnaSheetHandle({onClose}){
 const start=useRef(null),ignoreClick=useRef(false)
 return <button type="button" className="gg-dna-sheet-handle" aria-label="Lukk valark" onClick={e=>{if(e.detail!==0&&ignoreClick.current){ignoreClick.current=false;return}onClose()}} onPointerDown={e=>{if(!e.isPrimary)return;ignoreClick.current=false;start.current={id:e.pointerId,x:e.clientX,y:e.clientY};e.currentTarget.setPointerCapture?.(e.pointerId)}} onPointerUp={e=>{const s=start.current;start.current=null;if(!s||s.id!==e.pointerId)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;ignoreClick.current=Math.hypot(dx,dy)>12;if(shouldDismissSheet(dx,dy))onClose()}} onPointerCancel={()=>{start.current=null;ignoreClick.current=true}} onLostPointerCapture={()=>{start.current=null}}><span aria-hidden="true"/></button>
}
export function DnaDateTimeInput({type,...props}){
 return <input {...props} type={type} className={'gg-dna-date-time '+(props.className||'')}/>
}
