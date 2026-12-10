import { ArrowRight, CalendarDays, CheckCircle2, ChevronRight, Clock3, Flag, History, Pause, Plus, Target } from 'lucide-react'
import {goalStatusChanges,groupPtGoals} from '../lib/ptGoalWorkspace.js'
import './pt-goal-workspace.css'

const STATUS={
 active:{label:'Aktive',action:'Aktiver igjen',icon:Target},
 achieved:{label:'Nådde',action:'Marker nådd',icon:CheckCircle2},
 paused:{label:'På pause',action:'Set på pause',icon:Pause}
}
const statuses=Object.keys(STATUS)

function GoalValues({goal}){
 const format=value=>[value,goal.unit].filter(Boolean).join(' ')
 if(!goal.baseline&&!goal.target)return null
 return <dl className="gg-goal-values">
  {goal.baseline&&<div><dt>Startverdi</dt><dd>{format(goal.baseline)}</dd></div>}
  {goal.baseline&&goal.target&&<ArrowRight size={17} aria-hidden="true"/>}
  {goal.target&&<div><dt>Målverdi</dt><dd>{format(goal.target)}</dd></div>}
 </dl>
}
function GoalDetails({goal,busy,onStatus,dateLabel}){
 return <>
  <GoalValues goal={goal}/>
  {goal.target_date&&<small className="gg-goal-date"><CalendarDays size={15} aria-hidden="true"/> Evaluering {dateLabel(goal.target_date)}</small>}
  {!goal.is_visible&&onStatus&&<small>Berre synleg for PT</small>}
  {onStatus&&<div className="gg-goal-actions">{goalStatusChanges(goal.status).map(status=><button
    type="button" className={status==='achieved'?'primary-button':'secondary-button'} disabled={busy}
    key={status} onClick={()=>onStatus(goal,status)}>{STATUS[status].action}</button>)}</div>}
 </>
}
function GoalRow({goal,...props}){
 return <details className="gg-goal-row"><summary><Flag size={16} aria-hidden="true"/><span><strong>{goal.title}</strong><small>{[goal.area,goal.target_date&&'Evaluering '+props.dateLabel(goal.target_date)].filter(Boolean).join(' · ')}</small></span><ChevronRight className="gg-goal-chevron" size={16} aria-hidden="true"/></summary><div className="gg-goal-row-details"><GoalDetails goal={{...goal,target_date:null}} {...props}/></div></details>
}
export default function PTGoalWorkspace({personId,rows,busy,dateLabel,onAdd,onStatus,readError}){
 const personal=!onStatus
 const groups=groupPtGoals(rows,personId,{personal})
 const lead=groups.active[0], additional=groups.active.slice(1)
 const historical=statuses.slice(1).filter(s=>groups[s].length&&(!personal||s!=='paused'))
 const total=statuses.reduce((n,s)=>n+(personal&&s==='paused'?0:groups[s].length),0)
 const counts=statuses.filter(s=>groups[s].length>0&&(!personal||s!=='paused')).map(s=>[s,groups[s].length])
 return <section className="gg-goal-workspace" aria-label={personal?'Mine mål':'Kunden sine mål'}>
  <header className="gg-goal-header"><div><span className="section-kicker">MÅL OG FOKUS</span><h3>{personal?'Dette arbeider du mot':'Kunden sine mål'}</h3></div>
   {onAdd&&<button type="button" className="primary-button" disabled={busy} onClick={onAdd}><Plus size={17}/> Legg til mål</button>}
  </header>
  {readError&&<p className="auth-error" role="status">Måla kunne ikkje oppdaterast. Sist henta mål kan vera utdaterte.</p>}
  {total>0&&<div className="gg-goal-overview" aria-label="Mål etter status" role="group">
    <div className="gg-goal-track" aria-hidden="true">{counts.map(([status,count])=><span key={status} data-status={status} style={{flexGrow:count}}/>)}</div>
    <ul>{counts.map(([status,count])=>{const Icon=STATUS[status].icon;return <li key={status} data-status={status}><Icon size={15} aria-hidden="true"/><strong>{count}</strong> {STATUS[status].label}</li>})}</ul>
  </div>}
  {lead?<article className="gg-goal-hero">
   <div className="gg-goal-hero-head"><Target size={22} aria-hidden="true"/><span>{lead.area||'Aktivt mål'}</span></div>
   <h4>{lead.title}</h4>
   <GoalDetails goal={lead} dateLabel={dateLabel} busy={busy||readError} onStatus={onStatus}/>
  </article>:<div className="gg-goal-empty"><Clock3 size={21} aria-hidden="true"/><div><strong>{readError?'Måla er ikkje tilgjengelege':'Ingen aktive mål no'}</strong>{!readError&&<small>{personal?'Nye mål frå PT kjem opp her.':'Legg til eit mål når de har avtalt kva kunden skal jobba mot.'}</small>}</div></div>}
  {additional.length>0&&<details className="gg-goal-disclosure"><summary>Fleire aktive mål ({additional.length})</summary>{additional.map(goal=><GoalRow key={goal.id} goal={goal} dateLabel={dateLabel} busy={busy||readError} onStatus={onStatus}/>)}</details>}
  {historical.length>0&&<details className="gg-goal-disclosure"><summary><History size={17} aria-hidden="true"/> Mål i historikken ({historical.reduce((n,s)=>n+groups[s].length,0)})</summary>{historical.map(s=><section key={s} aria-label={STATUS[s].label}><h4>{STATUS[s].label} ({groups[s].length})</h4>{groups[s].map(goal=><GoalRow key={goal.id} goal={goal} dateLabel={dateLabel} busy={busy||readError} onStatus={onStatus}/>)}</section>)}</details>}
 </section>
}
