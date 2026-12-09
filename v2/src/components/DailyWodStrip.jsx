import {ChevronRight} from 'lucide-react'
import {dailyWodPresentation} from '../lib/formwerkDailyPresentation.js'
import './formwerk-home.css'
import './dashboard-reference-hero.css'
import dailyPhoto from '../assets/dashboard-kettlebell.webp'

const nynorskDays=['sundag','måndag','tysdag','onsdag','torsdag','fredag','laurdag']
const nynorskMonths=['jan','feb','mars','apr','mai','juni','juli','aug','sep','okt','nov','des']

export default function DailyWodStrip({wod,date,onOpen,secondary=false,reference=false,compact=false}){
 const display=dailyWodPresentation(wod,date)
 if(!display)return null
 const {stamp,details}=display
 if(compact)return <button type="button" data-gg-kachel-daily className="gg-adaptive-daily-row" onClick={()=>onOpen(wod.id)} aria-label={'Opna Dagens WOD: '+wod.name+', '+stamp+(details?', '+details:'')}>
  <img src={dailyPhoto} alt="" aria-hidden="true"/>
  <span><span className="gg-adaptive-daily-kicker">Dagens WOD</span><strong>{wod.name}</strong><small>{details}{details?' · ':''}<time dateTime={date}>{stamp}</time></small></span>
  <ChevronRight size={18} aria-hidden="true"/>
 </button>
 const showcase=reference&&!secondary
 const calendarDay=showcase?new Date(date+'T12:00:00Z'):null
 const localWeekday=showcase?nynorskDays[calendarDay.getUTCDay()]:null
 const localMonth=showcase?nynorskMonths[calendarDay.getUTCMonth()]:null
 const spokenDate=showcase?localWeekday+' '+calendarDay.getUTCDate()+'. '+localMonth:stamp
 return <button type="button" data-gg-kachel-daily className={"gg-daily-strip gg-formwerk-daily"+(secondary?" gg-daily-secondary":"")+(showcase?" gg-reference-daily":"")} onClick={()=>onOpen(wod.id)} aria-label={'Opna Dagens WOD: '+wod.name+', '+spokenDate+(details?', '+details:'')}>
  {showcase&&<time dateTime={date} className="gg-reference-date" aria-hidden="true">
   <span>{localWeekday}</span><b>{calendarDay.getUTCDate()}</b><span>{localMonth}</span>
  </time>}
  <span className="gg-formwerk-daily-copy">
   <span className="gg-formwerk-daily-meta"><strong>DAGENS WOD</strong>{!showcase&&<time dateTime={date}>{stamp}</time>}</span>
   <strong className="gg-formwerk-daily-title">{wod.name}</strong>
   {details&&<small>{details}</small>}
   <span className="gg-formwerk-daily-link">{showcase?'Sjå økta og start':'Sjå økta'} <ChevronRight size={18} aria-hidden="true"/></span>
  </span>
  {!showcase&&<svg className="gg-formwerk-barbell" viewBox="0 0 68 64" aria-hidden="true" focusable="false" fill="none">
   <path d="M3 45 35 13h20L23 45H3Z" fill="currentColor" opacity=".13"/>
   <path d="m8 55 18-18m13-13 12-12M20 58l12-12M49 24l12-12" stroke="currentColor" strokeWidth="1.5" opacity=".5" strokeLinecap="round"/>
   <g transform="rotate(-40 34 32)" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 32h46" />
    <rect x="17" y="20" width="8" height="24" rx="2" fill="#1a3530"/>
    <rect x="43" y="20" width="8" height="24" rx="2" fill="#1a3530"/>
    <path d="M13 25v14m42-14v14" />
   </g>
  </svg>}
 </button>
}
