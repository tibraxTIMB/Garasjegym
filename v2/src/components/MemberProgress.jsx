import {ChevronRight,TrendingUp,Trophy} from 'lucide-react'
import {sessionLabel} from '../lib/logProgress.js'
import './member-progress.css'

const shortDate=date=>new Date(date+'T12:00:00').toLocaleDateString('nn-NO',{day:'numeric',month:'short'})
const kg=value=>Number(value).toLocaleString('nn-NO')

function WeeklyBars({weeks}){
 const peak=Math.max(1,...weeks.map(w=>w.count))
 return <div className="gg-progress-weeks" role="img" aria-label={weeks.map(w=>'Frå '+shortDate(w.start)+' · '+sessionLabel(w.count)).join(', ')}>
  <div aria-hidden="true">{weeks.map(({start,count})=>
   <span key={start} title={shortDate(start)+' · '+sessionLabel(count)}>
    {count>0&&count}<i style={{height:count?Math.max(4,Math.round(30*count/peak)):2}} data-empty={!count}/>
   </span>
  )}</div>
  <small>Siste seks veker</small>
 </div>
}

export default function MemberProgress({total,activity,highlight,onOpen}){
 if(!total)return null
 const {log,gain,milestone}=highlight||{}
 return <section className="gg-member-progress" aria-label="Din framgang">
  <div className="gg-progress-summary">
   <div>
    <strong>{total} <span>{total===1?'økt':'økter'}</span></strong>
    <small>{activity.totalWeeks?activity.totalWeeks+(activity.totalWeeks===1?' veke':' veker')+' med trening':'Lagra i loggen'}</small>
   </div>
   {activity.recentWeeks.some(w=>w.count>0)&&<WeeklyBars weeks={activity.recentWeeks}/>}
  </div>
  {log&&onOpen&&<button type="button" className="gg-progress-highlight" onClick={()=>onOpen(log)}>
   {gain?<TrendingUp size={20} aria-hidden="true"/>:<Trophy size={19} aria-hidden="true"/>}
   <span>
    <small>{gain?'Siste framgang i styrke':milestone===1?'Den første økta di':'Økt nummer '+milestone} · {shortDate(log.workout_date)}</small>
    <strong>{gain?<>{gain.name} · {kg(gain.previous_kg)} → {kg(gain.load_kg)} kg</>:log.title||'Treningsøkt'}</strong>
   </span>
   <ChevronRight size={18} aria-hidden="true"/>
  </button>}
 </section>
}
