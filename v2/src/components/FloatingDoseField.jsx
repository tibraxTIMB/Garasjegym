import {useEffect,useId,useRef,useState} from 'react'
import {doseKeyAllowed} from '../lib/compactDoseRows.js'
import './floating-dose-field.css'

export const DOSE_QUICK_VALUES={
 rir:['0','1','2','3','4','5','6','7','8','9','10','1-2','2-3','2-4','3-4','-1'],
 percent:['40','50','60','65','70','75','80','85','90','95','100'],
 reps:['1','3','5','8','10','12','15','20','21','30'],
 sets:['1','2','3','4','5','6','8','10'],
 height:['50','60','75'],
 time:['15','20','30','45','60','90','120'],
 pause:['15','30','45','60','90','120'],
 men:['10','15','20','25','30','35','40','50','60','80'],
 women:['5','7.5','10','12.5','15','20','25','30','40','50']
}
export const formatDoseValue=value=>String(value??'').replace(/(\d)-(\d)/g,'$1–$2').replace('.',',')

export default function FloatingDoseField({label,field,value='',selected=false,onCommit,cellMode=false,context='',allowEmpty=false,presetValues=null}){
 const id=useId(),trigger=useRef(null),panel=useRef(null),fresh=useRef(true)
 const [open,setOpen]=useState(false),[custom,setCustom]=useState(false),[draft,setDraft]=useState('')
 const normalized=String(value??'')
 const valid=v=>doseKeyAllowed(v,field)&&(v===''?allowEmpty:field.min==null||Number(v)>=field.min)
 const presets=(presetValues||DOSE_QUICK_VALUES[field.id]||DOSE_QUICK_VALUES[field.id.startsWith('height')?'height':'']||[]).map(String).filter(valid)
 function position(){
  const a=trigger.current?.getBoundingClientRect(),p=panel.current
  if(!a||!p)return
  const viewport=window.visualViewport, w=viewport?.width||window.innerWidth,h=viewport?.height||window.innerHeight
  const x=viewport?.offsetLeft||0,y=viewport?.offsetTop||0
  p.style.width=Math.min(320,w-16)+'px'
  p.style.left=Math.max(x+8,Math.min(a.left,x+w-p.offsetWidth-8))+'px'
  const below=a.bottom+6,above=a.top-p.offsetHeight-6
  p.style.top=Math.max(y+8,Math.min(below+p.offsetHeight<=y+h-8?below:above,y+h-p.offsetHeight-8))+'px'
 }
 function dismiss(){
  const p=panel.current
  if(p?.hidePopover&&p.matches(':popover-open'))p.hidePopover()
  else if(p)p.hidden=true
  setOpen(false);setCustom(false)
 }
 function show(){
  if(open){dismiss();return}
  fresh.current=true;setDraft(selected?normalized:'');setCustom(cellMode&&!presets.length)
  const p=panel.current
  if(p?.showPopover)p.showPopover()
  else if(p)p.hidden=false
  setOpen(true);requestAnimationFrame(position)
 }
 function commit(v){
  if(!valid(v))return
  onCommit(v);dismiss();trigger.current?.focus({preventScroll:true})
 }
 function key(k){
  let next=k==='C'?'':k==='⌫'?draft.slice(0,-1):fresh.current?k:draft+k
  if(doseKeyAllowed(next,field,{partial:true})){fresh.current=false;setDraft(next)}
 }
 useEffect(()=>{
  if(!open)return
  const outside=e=>{if(!panel.current?.contains(e.target)&&!trigger.current?.contains(e.target))dismiss()}
  const escape=e=>{if(e.key==='Escape'){e.stopPropagation();dismiss();trigger.current?.focus({preventScroll:true})}}
  document.addEventListener('pointerdown',outside,true);document.addEventListener('keydown',escape,true)
  window.addEventListener('resize',position);window.addEventListener('scroll',position,true)
  window.visualViewport?.addEventListener('resize',position)
  return()=>{document.removeEventListener('pointerdown',outside,true);document.removeEventListener('keydown',escape,true);window.removeEventListener('resize',position);window.removeEventListener('scroll',position,true);window.visualViewport?.removeEventListener('resize',position)}
 },[open])
 useEffect(()=>{if(open)requestAnimationFrame(position)},[custom,open])
 return <div className={'gg-floating-dose-option'+(cellMode?' gg-floating-dose-cell':'')}>
  <button ref={trigger} type="button" className="gg-floating-dose-trigger" aria-label={context?context+' · '+label:label} aria-pressed={cellMode?undefined:selected} aria-expanded={open} aria-controls={id} data-filled={selected&&normalized!==''} data-editing={open} onClick={show}>
   <span>{label}</span>{(cellMode||open||selected&&normalized!=='')&&<strong>{formatDoseValue(open?draft:normalized)||'–'}</strong>}
  </button>
  <div ref={panel} id={id} popover="manual" className={'gg-floating-dose-popover'+(cellMode?' gg-floating-dose-cell-panel':'')} role="group" aria-label={'Hurtigval '+label} hidden={!open&&typeof HTMLElement!=='undefined'&&!('showPopover' in HTMLElement.prototype)}>
   <header><strong>{label}{context&&<small>{context}</small>}</strong><button type="button" aria-label={'Lukk '+label} onClick={dismiss}>×</button></header>
   {!custom?<div className="gg-floating-dose-quick">{presets.map(v=><button type="button" key={v} aria-pressed={selected&&normalized===v} onClick={()=>commit(v)}>{formatDoseValue(v)}</button>)}<button type="button" onClick={()=>{fresh.current=true;setDraft('');setCustom(true)}}>Eige</button></div>:<>
    <output aria-label={label+' verdi'}>{formatDoseValue(draft)||'–'}</output>
    <div className="gg-floating-dose-quick">{['1','2','3','4','5','6','7','8','9',field.pattern?'-':field.decimal?'.':'C','0','⌫'].map(k=><button type="button" key={k} onClick={()=>key(k)}>{k}</button>)}</div>
    <button type="button" className="gg-floating-dose-done" disabled={!draft||!valid(draft)} onClick={()=>commit(draft)}>Ferdig</button>
   </>}{allowEmpty&&normalized!==''&&<button type="button" className="gg-floating-dose-clear" onClick={()=>commit('')}>Tøm felt</button>}
  </div>
 </div>
}
