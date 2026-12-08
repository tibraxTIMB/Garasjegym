import {useMemo,useState} from 'react'
import {exerciseFrequency,frequencySessionRows} from '../lib/exerciseFrequency.js'

export default function ExerciseFrequency({plans=[],assignments=[],logs=[],coach=false,coachResultsReady=false,onOpenWorkout,partial=false,periodOverride=null}){
 const [localPeriod,setPeriod]=useState(0),[selected,setSelected]=useState('')
 const [query,setQuery]=useState(''),[kind,setKind]=useState('all')
 const period=periodOverride??localPeriod
 const range=useMemo(()=>{if(!period)return {};const end=new Date(),start=new Date();start.setDate(start.getDate()-period+1);const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');return {from:day(start),to:day(end)}},[period])
 const canShowPerformed=!coach||coachResultsReady
 const {rows,unknown,undated}=useMemo(()=>exerciseFrequency({plans,assignments,logs:canShowPerformed?logs:[],...range}),[plans,assignments,logs,range,canShowPerformed])
 const activeKind=!canShowPerformed&&kind==='performed'?'all':kind
 const filtered=rows.filter(row=>row.name.toLocaleLowerCase('nn').includes(query.trim().toLocaleLowerCase('nn'))&&(activeKind==='all'||activeKind==='planned'&&row.planned.length>0||activeKind==='performed'&&canShowPerformed&&row.performed.length>0))
 return <section className="engine-section gg-exercise-frequency" aria-label="Øvingsfrekvens">
  <h4>Øvingsfrekvens</h4><small>Tal på økter med kvar øving. Planlagt og utført blir talde kvar for seg.</small>
  {periodOverride===null&&<div className="hub-tabs" role="group" aria-label="Periode">{[7,30,90,0].map(n=><button type="button" key={n} aria-pressed={period===n} className={period===n?'selected':''} onClick={()=>{setPeriod(n);setSelected('')}}>{n?n+' dagar':'Alle'}</button>)}</div>}
  {coach&&<small>Lagra planversjonar og gjeldande aktive tildelingar. Berre individuelle, dokumenterte PT-resultat kan telja som utførte.</small>}
  {partial&&<small role="status">Oversikta er avgrensa til dei henta øktene.</small>}
  {unknown>0&&<small>{unknown} økter manglar lagra øvingsplan og er ikkje talde som planlagde.</small>}
  {undated>0&&<small>{undated} økter utan dato er utelatne frå perioden.</small>}
  {rows.length>0&&<><label>Søk etter øving<input type="search" value={query} onChange={e=>{setQuery(e.target.value);setSelected('')}} placeholder="Til dømes knebøy"/></label><div className="hub-tabs" role="group" aria-label="Vis øvingar">{[['all','Alle'],['planned','Planlagt'],...(canShowPerformed?[['performed','Utført']]:[])].map(([id,label])=><button key={id} type="button" aria-pressed={activeKind===id} className={activeKind===id?'selected':''} onClick={()=>{setKind(id);setSelected('')}}>{label}</button>)}</div></>}
  {!filtered.length&&<p>{rows.length?'Ingen treff i dette utvalet.':'Ingen dokumenterte øvingar i utvalet.'}</p>}
  {filtered.map(row=><div key={row.key} className="gg-frequency-row">
   <button type="button" className="secondary-button gg-frequency-toggle" aria-expanded={selected===row.key} onClick={()=>setSelected(old=>old===row.key?'':row.key)}><strong>{row.name}</strong><span>{row.planned.length} planlagt{!coach||coachResultsReady?' · '+row.performed.length+' utført':''} {selected===row.key?'▴':'▾'}</span></button>
   {selected===row.key&&<div className="gg-frequency-detail">{frequencySessionRows(canShowPerformed?row:{...row,performed:[]}).map(ref=>{const status=ref.performed.length?(ref.planned.length?'Planlagt og utført':'Utført'):ref.current?'Gjeldande tildeling':'Planlagt';const info=<><strong>{ref.title}</strong><small>{ref.date?new Date(ref.date+'T12:00:00').toLocaleDateString('nn-NO',{day:'numeric',month:'short',year:'numeric'}):'Utan dato'} · {status}</small></>;return ref.log&&onOpenWorkout?<button key={ref.key} type="button" className="secondary-button gg-frequency-session" onClick={()=>onOpenWorkout(ref.log)}>{info}</button>:<div className="gg-frequency-session" key={ref.key}>{info}</div>})}</div>}
  </div>)}
 </section>
}
