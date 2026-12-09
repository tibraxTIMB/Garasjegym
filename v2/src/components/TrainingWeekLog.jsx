import {useEffect,useState} from 'react'
import {Activity,ChevronLeft,ChevronRight,History} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {adjacentMemberWeek,loadMemberWeekHistory,memberWeekRange} from '../lib/memberWeekHistory.js'
import './training-week-log.css'

const weekdays=['sundag','måndag','tysdag','onsdag','torsdag','fredag','laurdag']
const dayText=iso=>{const d=new Date(iso+'T12:00:00Z');return weekdays[d.getUTCDay()]+' '+d.getUTCDate()+'.'+(d.getUTCMonth()+1)+'.'}
const short=iso=>{const d=new Date(iso+'T12:00:00Z');return d.getUTCDate()+'.'+(d.getUTCMonth()+1)+'.'}

export default function TrainingWeekLog({memberId,weekStart=null,refreshToken=0,onOpenWorkout,onOpenHistory,onChangeWeek}){
 const now=new Date()
 const week=memberWeekRange({start:weekStart,now}),key=memberId+':'+week.start
 const move=offset=>{const date=adjacentMemberWeek({start:week.start,offset,now});if(date)onChangeWeek?.(date)}
 const [state,setState]=useState(null)
 const [retry,setRetry]=useState(0)
 useEffect(()=>{
  const ctrl=new AbortController();let current=true
  setState(null)
  loadMemberWeekHistory({client:supabase,memberId,week:{start:week.start,end:week.end,today:week.today},signal:ctrl.signal}).then(result=>{if(current)setState({key,result})}).catch(()=>{if(current)setState({key,error:true})})
  return()=>{current=false;ctrl.abort()}
 },[memberId,key,week.start,week.end,week.today,refreshToken,retry])
 const view=state?.key===key?state:null
 const days=new Map()
 for(const row of view?.result?.logs||[]){if(!days.has(row.workout_date))days.set(row.workout_date,[]);days.get(row.workout_date).push(row)}
 return <div className="gg-week-log" aria-label="Økter i vald veke">
  <header><nav className="gg-week-log-nav" aria-label="Vel treningsveke">
   <button type="button" aria-label="Førre veke" className="secondary-button" onClick={()=>move(-1)}><ChevronLeft size={19} aria-hidden="true"/></button>
   <div aria-live="polite"><small>{week.current?'Denne veka':'Måndag til sundag'}</small><strong>{short(week.start)}–{short(week.current?week.today:week.end)}</strong></div>
   <button type="button" aria-label="Neste veke" className="secondary-button" disabled={week.current} onClick={()=>move(1)}><ChevronRight size={19} aria-hidden="true"/></button>
  </nav></header>
  {!view?<p role="status">Hentar øktene …</p>:view.error?<p role="alert">Kunne ikkje henta øktene. <button type="button" className="text-button" onClick={()=>setRetry(v=>v+1)}>Prøv igjen</button></p>:<>
   {view.result.limited&&<p role="status">{view.result.total!=null?'Viser '+view.result.logs.length+' av '+view.result.total+' registrerte økter.':'Viser øktene som vart henta. Totalen er ikkje stadfesta.'}</p>}
   {!days.size&&<p>{view.result.limited?'Ingen økter vart henta for perioden.':'Ingen økter er registrerte i denne veka enno.'}</p>}
   {[...days].map(([date,logs])=><section key={date}><h4>{dayText(date)}</h4>{logs.map(row=><button type="button" className="gg-week-log-row" key={row.id} onClick={()=>onOpenWorkout(row)}>
    <Activity size={18} aria-hidden="true"/><span><strong>{row.title}</strong><small>{[row.format,row.status].filter(Boolean).join(' · ')||'Registrert økt'}</small></span><ChevronRight size={19} aria-hidden="true"/>
   </button>)}</section>)}
  </>}
  <button type="button" className="secondary-button" onClick={onOpenHistory}><History size={17} aria-hidden="true"/> Opne treningsloggen</button>
 </div>
}
