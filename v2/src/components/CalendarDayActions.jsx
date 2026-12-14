import {createPortal} from 'react-dom'
import {useLayoutEffect,useRef} from 'react'
import {CalendarClock,CalendarDays,ClipboardList,Plus,Users,X} from 'lucide-react'

export default function CalendarDayActions({date,onClose,onChoose}){
 const dialogRef=useRef(null),initialRef=useRef(null),closeRef=useRef(onClose)
 closeRef.current=onClose
 useLayoutEffect(()=>{
  const dialog=dialogRef.current,previous=document.activeElement
  if(!dialog)return
  initialRef.current?.focus()
  function handleKey(e){
   if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeRef.current();return}
   if(e.key!=='Tab')return
   const buttons=[...dialog.querySelectorAll('button:not([disabled])')]
   const first=buttons[0],last=buttons[buttons.length-1],active=document.activeElement
   if(!first)return
   if(!dialog.contains(active)||(e.shiftKey&&active===first)||(!e.shiftKey&&active===last)){
    e.preventDefault();(e.shiftKey?last:first).focus()
   }
  }
  document.addEventListener('keydown',handleKey,true)
  return ()=>{
   document.removeEventListener('keydown',handleKey,true)
   const active=document.activeElement
   if(previous?.isConnected&&typeof previous.focus==='function'&&(active===document.body||dialog.contains(active)))previous.focus()
  }
 },[])
 const actions=[['daily','Dagens WOD',CalendarDays],['assign','Tildel WOD til kunde',ClipboardList],['pt','PT-time',CalendarClock],['class','Gruppetime',Users],['meeting','Anna avtale',Plus]]
 return createPortal(<div className="calendar-modal-backdrop gg-calendar-portal" onClick={onClose}><section ref={dialogRef} className="calendar-modal" role="dialog" aria-modal="true" aria-label="Legg til på vald dato" onClick={e=>e.stopPropagation()}><div className="training-heading"><div><h3>Legg til</h3><small>{new Date(date+'T12:00:00').toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}</small></div><button type="button" className="icon-button" onClick={onClose} aria-label="Lukk"><X size={20}/></button></div><div style={{display:'grid',gap:8}}>{actions.map(([id,label,Icon])=><button ref={id==='daily'?initialRef:undefined} type="button" className={id==='daily'?'primary-button':'secondary-button'} key={id} onClick={()=>onChoose(id)}><Icon size={18} aria-hidden="true"/> {label}</button>)}</div></section></div>,document.body)
}
