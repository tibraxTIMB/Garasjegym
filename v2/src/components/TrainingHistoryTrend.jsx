import {useEffect,useId,useState} from 'react'
import {BarChart3,ChevronRight} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {loadMemberDashboardHistory} from '../lib/memberDashboardHistory.js'
import {trainingHistoryTrend} from './trainingHistoryTrendModel.js'
import './training-history-trend.css'

const countText=count=>count+(count===1?' økt':' økter')

export default function TrainingHistoryTrend({memberId,refreshToken,onOpenWeek}){
 const heading=useId()
 const hasMember=typeof memberId==='string'&&!!memberId.trim()
 const [retry,setRetry]=useState(0)
 const [response,setResponse]=useState(null)
 useEffect(()=>{
  if(!hasMember)return
  const abort=new AbortController()
  loadMemberDashboardHistory({client:supabase,memberId,signal:abort.signal}).then(snapshot=>{
   if(!abort.signal.aborted)setResponse({memberId,refreshToken,retry,trend:trainingHistoryTrend(memberId,snapshot)})
  })
  return ()=>abort.abort()
 },[hasMember,memberId,refreshToken,retry])

 // Even before effects run, never paint old-member history or stale results.
 const current=response?.memberId===memberId&&response?.refreshToken===refreshToken&&response?.retry===retry?response:null
 const trend=current?.trend
 const openWeek=typeof onOpenWeek==='function'
 return <section className="gg-history-trend" aria-labelledby={heading}>
  <header className="gg-history-trend-head">
   <span className="gg-history-trend-icon"><BarChart3 size={20} aria-hidden="true"/></span>
   <div><h4 id={heading}>Fullførte økter</h4><p>Fire førre veker + denne veka</p></div>
   {trend&&<strong className="gg-history-trend-total">{countText(trend.total)}</strong>}
  </header>
  {!hasMember?<p className="gg-history-trend-state" role="status">Treningshistorikken er ikkje tilgjengeleg.</p>
   :!current?<p className="gg-history-trend-state" role="status">Hentar treningshistorikken …</p>
   :!trend?<div className="gg-history-trend-state"><p role="status">Kunne ikkje stadfesta treningshistorikken. Tala blir ikkje viste.</p><button type="button" className="secondary-button" onClick={()=>setRetry(value=>value+1)}>Prøv igjen</button></div>
   :<>
    {!trend.total&&<p className="gg-history-trend-state" role="status">Ingen stadfesta fullførte økter i desse vekene.</p>}
    <ul className="gg-history-trend-weeks" aria-label="Fullførte økter per veke">
    {trend.weeks.map(week=>{
     const content=<>
      <span className="gg-history-trend-week"><strong>Veke {week.weekNumber}{week.current&&<span className="gg-history-trend-current"> · no</span>}</strong><small title={week.fullDateLabel}>{week.dateLabel}</small></span>
      <span className="gg-history-trend-track" aria-hidden="true">{week.count>0&&<span style={{width:100*week.count/trend.maxCount+'%'}}/>}</span>
      <strong className="gg-history-trend-count">{countText(week.count)}</strong>
     </>
     return <li key={week.start} className={week.current?'is-current-week':undefined}>{openWeek?<button type="button" className="gg-history-trend-row gg-history-trend-link" aria-label={'Opne veke '+week.weekNumber+(week.current?' (denne veka)':'')+', '+week.fullDateLabel+' · '+countText(week.count)} onClick={()=>onOpenWeek(week.start)}>{content}<ChevronRight size={16} aria-hidden="true"/></button>:<div className="gg-history-trend-row">{content}</div>}</li>
    })}
    </ul>
    {trend.hasUnclassified&&<p className="gg-history-trend-note">Økter utan sikker fullføringsstatus er ikkje med.</p>}
   </>}
 </section>
}
