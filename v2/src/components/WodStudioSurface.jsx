import {useState,useRef} from 'react'
import {ChevronDown,RefreshCw} from 'lucide-react'
import {clampWodDuration,wodTimePresets,wodMinuteParts,wodMinutesFromParts} from '../lib/wodTimeDial.js'
import './wod-studio-v2.css'

// Presentation only: all changes go through the existing builder's controlled state.
export function StudioFormatPicker({name,onName,onSuggest,format,onFormat,formats,primary,renderIcon,label}){
 const [more,setMore]=useState(false)
 const extra=formats.filter(f=>!primary.includes(f))
 const options=more?formats:[...primary.filter(f=>formats.includes(f)),...extra.filter(f=>f===format)]
 return <section className="gg-studio-setup" aria-label="Namn og format">
  <div className="gg-studio-name"><label>WOD-namn<input aria-label="WOD-namn" value={name} onChange={e=>onName(e.target.value)} maxLength={120} placeholder="Namn på WOD"/></label><button type="button" aria-label="Foreslå namn" onClick={onSuggest}><RefreshCw size={18}/></button></div>
  <h3>Format</h3>
  <div className="gg-sixstep-formats gg-studio-formats" role="group" aria-label="Vel format">{options.map(f=><button type="button" key={f} aria-pressed={format===f} onClick={()=>onFormat(f)}><span className="gg-format-glyph" aria-hidden="true">{renderIcon(f)}</span><strong>{label(f)}</strong></button>)}</div>
  {extra.length>0&&<button type="button" className="gg-studio-more" aria-expanded={more} onClick={()=>setMore(v=>!v)}>{more?'Færre format':'Fleire format'} <ChevronDown size={16} aria-hidden="true"/></button>}
 </section>
}
export function StudioClockField({label,value,onChange,unit='min',maximum=600,precision=false}){
 const presets=wodTimePresets(unit,maximum)
 const choose=n=>onChange(String(clampWodDuration(n,maximum)))
 const parts=wodMinuteParts(value)
 function exact(m,s){const next=wodMinutesFromParts(m,s,maximum);if(next!==null)onChange(next)}
 if(precision&&unit==='min')return <div className="gg-compact-time gg-studio-clock-field"><strong>{label}</strong><div className="gg-time-fields-together gg-time-fields-pair"><label>Minutt<input type="number" inputMode="numeric" min="0" max={maximum} value={parts.minutes} onChange={e=>exact(e.target.value,parts.seconds)}/></label><label>Sekund<input type="number" inputMode="numeric" min="0" max="59" value={parts.seconds} onChange={e=>exact(parts.minutes,e.target.value)}/></label></div><div className="gg-compact-time-presets gg-time-direct-presets" role="group" aria-label={label+' · hurtigval'}>{presets.map(n=><button type="button" key={n} aria-pressed={parts.total===n*60} onClick={()=>exact(n,0)}>{n}</button>)}</div></div>
 return <div className="gg-compact-time gg-studio-clock-field">
  <div className="gg-studio-clock-row gg-time-direct">
   <label>{label} ({unit})<input type="number" inputMode="numeric" min="1" max={maximum} step="1" value={value} onChange={e=>onChange(e.target.value)} onBlur={()=>{if(value!==''&&Number.isFinite(Number(value)))choose(value)}}/></label>
   <button type="button" aria-label={label+' minus eitt '+unit} disabled={Number(value)<=1} onClick={()=>choose((Number(value)||2)-1)}>−</button>
   <button type="button" aria-label={label+' pluss eitt '+unit} disabled={Number(value)>=maximum} onClick={()=>choose((Number(value)||0)+1)}>+</button>
  </div>
  <div className="gg-compact-time-presets gg-time-direct-presets" role="group" aria-label={label+' · hurtigval'}>{presets.map(n=><button type="button" key={n} aria-pressed={Number(value)===n} onClick={()=>choose(n)}>{n}</button>)}</div>
 </div>
}
export function StudioNumberChoices({label,value,onChange,choices,min=1,max=100,unit=''}){
 const [draft,setDraft]=useState(null)
 function finish(){if(draft!==null&&draft.trim()!==''&&Number.isInteger(Number(draft))&&Number(draft)>=min&&Number(draft)<=max)onChange(draft);setDraft(null)}
 return <div className="gg-number-choices"><label>{label}{unit?' ('+unit+')':''}<input type="number" inputMode="numeric" min={min} max={max} step="1" value={draft??value} onFocus={()=>setDraft(String(value??''))} onChange={e=>setDraft(e.target.value)} onBlur={finish} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}}/></label><div className="gg-direct-choices" role="group" aria-label={label+' · hurtigval'}>{choices.filter(n=>n>=min&&n<=max).map(n=><button type="button" key={n} aria-pressed={Number(value)===n} onClick={()=>onChange(String(n))}>{n}</button>)}</div></div>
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
