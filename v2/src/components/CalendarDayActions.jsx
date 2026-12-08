import {createPortal} from 'react-dom'
import {useEffect} from 'react'
import {CalendarDays,Plus,UserRound,Users,X} from 'lucide-react'
export default function CalendarDayActions({date,onClose,onChoose}){
 useEffect(()=>{const close=e=>{if(e.key==='Escape')onClose()};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[onClose])
 const actions=[['daily','Dagens WOD',CalendarDays],['assign','Tildel WOD til kunde',UserRound],['pt','PT-time',UserRound],['class','Gruppetime',Users],['meeting','Anna avtale',Plus]]
 return createPortal(<div className="calendar-modal-backdrop gg-calendar-portal" onClick={onClose}><section className="calendar-modal" role="dialog" aria-modal="true" aria-label="Legg til på vald dato" onClick={e=>e.stopPropagation()}><div className="training-heading"><div><h3>Legg til</h3><small>{new Date(date+'T12:00:00').toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}</small></div><button type="button" className="icon-button" onClick={onClose} aria-label="Lukk"><X size={20}/></button></div><div style={{display:'grid',gap:8}}>{actions.map(([id,label,Icon])=><button autoFocus={id==='daily'} type="button" className={id==='daily'?'primary-button':'secondary-button'} key={id} onClick={()=>onChoose(id)}><Icon size={18}/> {label}</button>)}</div></section></div>,document.body)
}
