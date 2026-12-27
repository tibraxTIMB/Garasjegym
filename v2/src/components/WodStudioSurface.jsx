import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useEffect,useState,useRef} from 'react'
import {Clock,ChevronDown,RefreshCw} from 'lucide-react'
import {clampWodDuration} from '../lib/wodTimeDial.js'
import './wod-studio-v2.css'

const popular=['AMRAP','For Time','EMOM','Stasjonssirkel']
const types={
 AMRAP:['#62e4c1','Fast tid','Gjer så mange rundar og ekstra repetisjonar du klarer innan tida går ut.'],
 'For Time':['#ffbd72','Fast mengd','Vel talet på rundar. Tida du brukar, er resultatet.'],
 EMOM:['#89c8ff','Fast start','Start på nytt ved kvart intervall. Resten av intervallet er kvile.'],
 Stasjonssirkel:['#d4afff','Byt stasjon','Vel arbeidstid, bytetid og rundar. Gå vidare når klokka gir signal.'],
 Chipper:['#ffbd72','Éin gjennomgang','Fullfør ei øving før du går vidare.'],
 Couplet:['#62e4c1','To øvingar','Veksla mellom to øvingar.'],
 Triplet:['#62e4c1','Tre øvingar','Gjer tre øvingar i fast rekkjefølgje.'],
 Ladder:['#62e4c1','Trapp','Endra repetisjonane for kvart trinn.'],
 'Death By':['#89c8ff','Aukande krav','Auk talet på repetisjonar til du ikkje rekk fleire innan intervallet.'],
 Intervall:['#89c8ff','Arbeid og kvile','Veksla mellom arbeidstid og kviletid.'],
 Tabata:['#89c8ff','Korte drag','Arbeid i 20 sekund og kvil i 10 sekund.'],
 'Row Intervals':['#89c8ff','Rodrag','Del roinga inn i drag med pause mellom.'],
 Strength:['#ffbd72','Sett og reps','Planlegg sett, repetisjonar og belastning.'],
 Superset:['#d4afff','Kopla sett','Gjer fleire øvingar etter kvarandre før du kviler.'],
 Complex:['#d4afff','Sekvens','Kombiner fleire rørsler i éin sekvens.'],
 'Eigen økt':['#c6d3ea','Fritt oppsett','Vel sjølv korleis økta skal gjennomførast.']
}
export function StudioFormatPicker({format,onFormat:selectFormat,formats,renderIcon,label}){
 const [more,setMore]=useState(false)
 const [help,setHelp]=useState('')
 const hold=useHoldMenu()
 function onFormat(f){setHelp('');if(format!==f)selectFormat(f)}
 const common=popular.filter(f=>formats.includes(f))
 const extra=formats.filter(f=>!common.includes(f))
 const options=[...common,...extra.filter(f=>more||f===format)]
 const info=help||format
 return <section className="gg-studio-setup" aria-label="Namn og format">
  <h3>Format</h3>
  <div className="gg-sixstep-formats gg-studio-formats gg-choice-grid" role="group" aria-label="Vel format">{options.map(f=>{
   const [color,caption,tip]=types[f]||['#c6d3ea','',label(f)]
   return <button type="button" key={f} data-hold="" {...hold(()=>setHelp(f))} style={{'--kind':color}}
    aria-label={label(f)} aria-pressed={format===f} aria-description={tip}
    onKeyDown={e=>{if(e.key==='?'||e.key==='F1'){e.preventDefault();setHelp(f)}}}
    onClick={()=>onFormat(f)}>
    <span className="gg-format-glyph" aria-hidden="true">{renderIcon(f)}</span>
    <strong>{label(f)}</strong>{format===f&&<b aria-hidden="true">✓</b>}
    {caption&&<small>{caption}</small>}
   </button>
  })}</div>
  <div className="gg-kind-info" role="status">{types[info]?<span><b>{label(info)}</b> · {types[info][2]}</span>:<span>Hald inne eit format for å lesa meir.</span>}
   {help&&<button type="button" onClick={()=>setHelp('')}>Lukk</button>}
  </div>
  {extra.length>0&&<button type="button" className="gg-studio-more" aria-expanded={more} onClick={()=>{setHelp('');setMore(v=>!v)}}>{more?'Færre format':'Fleire format'} <ChevronDown size={16} aria-hidden="true"/></button>}
 </section>
}
export function StudioNameField({name,onName,onSuggest,form}){
 return <div className="gg-studio-name"><FloatingLabelInput form={form} label="WOD-namn" value={name} onChange={e=>onName(e.target.value)} maxLength={120} placeholderText="Namn på WOD"/><button type="button" aria-label="Foreslå namn" onClick={onSuggest}><RefreshCw size={18}/></button></div>
}
export function StudioClockField({label,value,onChange,unit='min',maximum=600,includeFourMinutes=false}){
 const [open,setOpen]=useState(false)
 const presets=(unit==='sek'?[20,30,40,45,60,90]:[...(includeFourMinutes?[4]:[]),5,10,12,15,20,30,45]).filter(n=>n<=maximum)
 const choose=n=>onChange(String(n))
 return <div className="gg-compact-time gg-studio-clock-field">
  <div className="gg-studio-clock-row">
   <label><span>{label} ({unit})</span><input className="gg-direct-time" type="number" inputMode="numeric" min="1" max={maximum} step="1" value={value}
    onFocus={e=>e.target.select()} onChange={e=>onChange(e.target.value)}
    onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}}
    onBlur={()=>{if(value!==''&&Number.isFinite(Number(value)))onChange(String(clampWodDuration(value,maximum)))}}/></label>
   <button type="button" className="gg-studio-clock-toggle" aria-label={open?'Skjul hurtigval':'Vis hurtigval'} title={open?'Skjul hurtigval':'Vis hurtigval'} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><Clock size={19} aria-hidden="true"/></button>
  </div>
  {open&&<div className="gg-studio-clock-editor" role="group" aria-label={label+' · klokke'}>
   <div className="gg-compact-time-presets" role="group" aria-label={'Hurtigval i '+unit}>{presets.map(n=><button type="button" key={n} aria-pressed={Number(value)===n} onClick={()=>choose(n)}>{n}</button>)}</div>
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
// A hold is a shortcut. Normal taps, keyboard activation and scrolling remain available.
export function useHoldMenu(){
 const pending=useRef(null),consumed=useRef(null)
 function cancel(){clearTimeout(pending.current?.timer);pending.current=null}
 useEffect(()=>cancel,[])
 return action=>!action?{}:{
  onPointerDownCapture:e=>{
   cancel();consumed.current=null
   if(!e.isPrimary||e.button!==0||e.target.closest('input,select,textarea,summary,a,button:not([data-hold])'))return
   const node=e.currentTarget
   const press={id:e.pointerId,x:e.clientX,y:e.clientY}
   pending.current=press
   press.timer=setTimeout(()=>{
    if(!node.isConnected||pending.current!==press)return
    pending.current=null
    consumed.current=node
    action()
   },500)
  },
  onPointerMoveCapture:e=>{
   const p=pending.current
   if(p&&(p.id!==e.pointerId||Math.hypot(e.clientX-p.x,e.clientY-p.y)>10))cancel()
  },
  onPointerUpCapture:cancel,onPointerCancelCapture:cancel,onPointerLeave:cancel,
  onContextMenu:e=>{if(pending.current||consumed.current===e.currentTarget)e.preventDefault()},
  onClickCapture:e=>{
   if(e.detail&&consumed.current===e.currentTarget){
    consumed.current=null;e.preventDefault();e.stopPropagation()
   }
  }
 }
}
export function StudioExerciseRow({children,onSwipe,onHold,...props}){
 const hold=useHoldMenu()
 const gesture=useStudioSwipe(onSwipe)
 return <div {...props} {...gesture} {...hold(onHold)}>{children}</div>
}
