import {useEffect,useRef} from 'react'
import {localCalendarDay} from '../lib/calendarView.js'
import './calendar-compact-week.css'

const weekdays=['Mån','Tys','Ons','Tor','Fre','Lau','Søn']

export default function CalendarCompactWeek({days,selected,today,eventsFor,onSelect,onLongPress}){
 const pending=useRef(null),consumed=useRef(false)
 const cancel=()=>{if(pending.current)clearTimeout(pending.current.timer);pending.current=null}
 useEffect(()=>()=>cancel(),[])
 const longPress=(date)=>{consumed.current=true;onLongPress?.(date)}
 return <div className="gg-compact-week" role="group" aria-label="Vekeoversikt">
  {days.map((date,index)=>{
   const key=localCalendarDay(date),events=eventsFor(date)
   return <button type="button" key={key} className="gg-week-cell" aria-pressed={key===selected} aria-current={key===today?'date':undefined}
    aria-label={date.toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})+', '+events.length+' aktivitetar'}
    onPointerDown={e=>{cancel();consumed.current=false;if(e.button!==0||!onLongPress)return;pending.current={x:e.clientX,y:e.clientY,timer:setTimeout(()=>{pending.current=null;longPress(date)},550)}}}
    onPointerMove={e=>{if(pending.current&&Math.hypot(e.clientX-pending.current.x,e.clientY-pending.current.y)>10)cancel()}}
    onPointerUp={cancel} onPointerLeave={cancel} onPointerCancel={()=>{cancel();consumed.current=false}}
    onContextMenu={e=>{if(onLongPress){e.preventDefault();cancel();if(!consumed.current)longPress(date)}}}
    onClick={e=>{if(consumed.current&&e.detail!==0){consumed.current=false;return}consumed.current=false;onSelect(date)}}>
    <span className="gg-week-label">{weekdays[index]}</span><strong>{date.getDate()}</strong>
    <span className="gg-week-count" aria-hidden="true">{events.length||'–'}</span>
    <span className="gg-week-dots" aria-hidden="true">{events.slice(0,3).map(event=><i key={event.id} data-kind={event.type}/>)}</span>
    <span className="gg-week-previews" aria-hidden="true">{events.slice(0,2).map(event=><span key={event.id} data-kind={event.type}>{event.title}</span>)}{events.length>2&&<small>+{events.length-2}</small>}</span>
   </button>
  })}
 </div>
}
