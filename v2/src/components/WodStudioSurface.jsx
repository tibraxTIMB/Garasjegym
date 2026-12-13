import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useState,useRef} from 'react'
import {Clock,ChevronDown,RefreshCw} from 'lucide-react'
import {clampWodDuration} from '../lib/wodTimeDial.js'
import './wod-studio-v2.css'

// Presentation only: all changes go through the existing builder's controlled state.
export function StudioFormatPicker({format,onFormat,formats,primary,renderIcon,label}){
 const [more,setMore]=useState(false)
 const extra=formats.filter(f=>!primary.includes(f))
 const options=more?formats:[...primary.filter(f=>formats.includes(f)),...extra.filter(f=>f===format)]
 return <section className="gg-studio-setup" aria-label="Namn og format">
  <h3>Format</h3>
  <div className="gg-sixstep-formats gg-studio-formats" role="group" aria-label="Vel format">{options.map(f=><button type="button" key={f} aria-pressed={format===f} onClick={()=>onFormat(f)}><span className="gg-format-glyph" aria-hidden="true">{renderIcon(f)}</span><strong>{label(f)}</strong></button>)}</div>
  {extra.length>0&&<button type="button" className="gg-studio-more" aria-expanded={more} onClick={()=>setMore(v=>!v)}>{more?'Færre format':'Fleire format'} <ChevronDown size={16} aria-hidden="true"/></button>}
 </section>
}
export function StudioNameField({name,onName,onSuggest}){
 return <div className="gg-studio-name"><FloatingLabelInput label="WOD-namn" value={name} onChange={e=>onName(e.target.value)} maxLength={120} placeholderText="Namn på WOD"/><button type="button" aria-label="Foreslå namn" onClick={onSuggest}><RefreshCw size={18}/></button></div>
}
export function StudioClockField({label,value,onChange,unit='min',maximum=600,includeFourMinutes=false}){
 const [open,setOpen]=useState(false)
 const presets=(unit==='sek'?[20,30,40,45,60,90]:[...(includeFourMinutes?[4]:[]),5,10,12,15,20,30,45]).filter(n=>n<=maximum)
 const choose=n=>onChange(String(n))
 return <div className="gg-compact-time gg-studio-clock-field">
  <div className="gg-studio-clock-row">
   <div className="gg-lean-time-value"><span>{label} ({unit})</span><button type="button" aria-label={label+' · endra tid'} aria-expanded={open} onClick={()=>setOpen(v=>!v)}>{value||'–'}</button></div>
   <button type="button" className="gg-studio-clock-toggle" aria-label={open?'Ferdig med klokke':'Still med klokke'} title={open?'Lukk klokke':'Still med klokke'} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Clock size={19} aria-hidden="true"/></button>
  </div>
  {open&&<div className="gg-studio-clock-editor" role="group" aria-label={label+' · klokke'}>
   <div className="gg-compact-time-presets" role="group" aria-label={'Hurtigval i '+unit}>{presets.map(n=><button type="button" key={n} aria-pressed={Number(value)===n} onClick={()=>choose(n)}>{n}</button>)}</div>
   <label className="gg-studio-clock-number">Eige tal ({unit})<input type="number" inputMode="numeric" min="1" max={maximum} step="1" value={value} onChange={e=>onChange(e.target.value)} onBlur={()=>{if(value!==''&&Number.isFinite(Number(value)))onChange(String(clampWodDuration(value,maximum)))}}/></label><label className="gg-studio-clock-slider">Finjuster <input type="range" min="1" max={maximum} value={Math.max(1,Math.min(maximum,Number(value)||1))} onChange={e=>choose(e.target.value)}/></label>
  </div>}
 </div>
}
// Optional touch shortcut, never the only way to act. Native scrolling remains vertical.
export function useStudioSwipe(onSwipe){
 const start=useRef(null)
 return {
  onPointerDown:e=>{if(e.pointerType!=='touch'||!e.isPrimary||e.target.closest('button,input,select,textarea,summary,a'))return;start.current={id:e.pointerId,x:e.clientX,y:e.clientY}},
  onPointerUp:e=>{const s=start.current;start.current=null;if(!s||s.id!==e.pointerId)return;const dx=e.clientX-s.x,dy=e.clientY-s.y;if(Math.abs(dx)>=64&&Math.abs(dx)>Math.abs(dy)*1.7)onSwipe(dx<0?-1:1)},
  onPointerCancel:()=>{start.current=null}
 }
}
export function StudioExerciseRow({children,onSwipe,...props}){
 const gesture=useStudioSwipe(onSwipe)
 return <div {...props} {...gesture}>{children}</div>
}
