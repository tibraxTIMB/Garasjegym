import {battleFloorRows} from '../lib/battleHistory.js'
import {reportedAmrapRows} from '../lib/roundMeasurements.js'
import RoundTable from './RoundTable.jsx'
import {ergMeasure,roundMeasure} from '../lib/roundSummary.js'
import {measurementLabel} from '../lib/roundMeasurements.js'
import React,{useState,useEffect} from 'react'
import {supabase} from '../lib/supabase.js'
import {osloDate} from '../lib/ptFlow.js'
import {readHistory,readDetails,summary,result,state,clock,metric,previousWod} from '../lib/ptLogHistory.js'
import './pt-log-history.css'
const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[]
const date=v=>v?.split('-').reverse().join('.')||'Utan dato'
const label=v=>typeof v==='string'?v:''
const join=xs=>xs.filter(Boolean).join(' · ')
function Details({id,row}){
 const [data,set]=useState(null)
 useEffect(()=>{
  const c=new AbortController()
  readDetails(supabase,id,row.id,c.signal).then(x=>{if(!c.signal.aborted)set(x)}).catch(()=>{if(!c.signal.aborted)set(false)})
  return ()=>c.abort()
 },[id,row.id])
 if(!data)return <p>{data===null?'Hentar detaljar …':'Klarte ikkje henta detaljane. Lukk og opna økta på nytt.'}</p>
 return <SavedResults data={data} row={row}/>
}
function SavedResults({data,row={}}){
 const parts=list(data.parts),ex=list(data.exercises),stored=list(data.workout_exercises).sort((a,b)=>a.sort_order-b.sort_order)
 const items=row.battle?battleFloorRows(stored.length?stored:ex):ex.length?reportedAmrapRows(row,{format:row.format,completed_rounds:data.rounds,extra_reps:data.extra,
   samspel:data.team,exercise_results:ex}):stored
 return <div className="ptlh-detail">
  {parts.map((p,i)=><p key={i}>{label(p.title)||label(p.label)||'Del '+(i+1)} · {typeof p.value==='string'||typeof p.value==='number'?p.value:'–'} {label(p.unit)}</p>)}
  <RoundTable rows={items}/>
  {items.map((e,i)=>{
   const name=label(e.exercise_name),saved=stored.find(x=>x.exercise_name===name&&x.sort_order===i)||stored.filter(x=>x.exercise_name===name)[ex.slice(0,i).filter(x=>x.exercise_name===name).length]
   const measure=roundMeasure(e),erg=ergMeasure(e)
   if(erg){
    // Some historical erg results also have a placeholder strength set.
    // Only a verified per-round value can split the saved total into rounds.
    return <div key={i}><b>{name}</b> · {measure?.label||erg.total}
     {measure&&measure.n<=1000&&<ul style={{listStyle:'none',paddingInlineStart:10,marginBlock:4}}>
      {Array.from({length:measure.n},(_,j)=><li key={j}>Runde {j+1} · {measure.each}</li>)}
     </ul>}</div>
   }
   const sets=list(e.workout_sets||saved?.workout_sets).sort((a,b)=>a.set_number-b.set_number)
   const lines=(list(e.sets).length?list(e.sets):sets).map(s=>join([metric(s.reps,'rep'),e.implement_count===2&&metric(s.load_kg,'kg')?measurementLabel({implement_count:2},[Number(s.load_kg)]):metric(s.load_kg,'kg'),metric(s.height_cm,'cm'),metric(s.rir,'RIR'),clock(s.time_seconds)||label(s.time_text)])).filter(Boolean)
   return <div key={i}><b>{name||'Øving '+(i+1)}</b> {measure?.label||join([metric(e.meters,'m'),metric(e.calories,'kcal'),clock(e.work_seconds)])}
    {lines.length>0&&<ol>{lines.map((s,n)=><li key={n}>{s}</li>)}</ol>}</div>
  })}
  {!parts.length&&!items.length&&<p>Ingen fleire øvingsresultat lagra.</p>}
 </div>
}
export default function PTLogHistory({id}){
 const [rows,set]=useState(null),[retry,refresh]=useState(0),[q,search]=useState(''),[limit,more]=useState(12),[open,expand]=useState(null)
 useEffect(()=>{
  const c=new AbortController()
  set(null);expand(null)
  readHistory(supabase,id,c.signal).then(x=>{if(!c.signal.aborted)set(x)}).catch(()=>{if(!c.signal.aborted)set(false)})
  return ()=>c.abort()
 },[id,retry])
 if(rows===null)return <section className="ptlh">Hentar treningslogg …</section>
 if(rows===false)return <section className="ptlh">Fekk ikkje henta heile treningsloggen. <button type="button" onClick={()=>refresh(retry+1)}>Prøv igjen</button></section>
 const m=summary(rows,osloDate(new Date())),match=rows.filter(r=>[r.title,r.format,r.workout_date,date(r.workout_date),state(r)].join(' ').toLowerCase().includes(q.trim().toLowerCase()))
 return <section className="ptlh" aria-label="Treningslogg for vald kunde">
 <header><strong>Treningslogg</strong><button type="button" onClick={()=>refresh(retry+1)}>Oppdater</button></header>
 {!rows.length?<p>Ingen synlege loggpostar for denne kunden.</p>:<>
 <div className="ptlh-stats">{[[m.recent,'Økter siste 7 dagar'],[m.previous,'Førre 7 dagar'],[m.peak,'Flest dagar på rad']].map(([v,k])=><div key={k}><b>{v}</b><span>{k}</span></div>)}</div>
 <p>{m.since===null?'Ingen stadfesta økter':m.since===0?'Siste økt i dag':m.since===1?'Siste økt i går':'Siste økt for '+m.since+' dagar sidan'} · {m.days} treningsdagar siste veka</p>
 <details><summary>Heile historikken · {rows.length} loggpostar</summary>
 <p>Tel fullførte økter og tidsgrense. Dagar utan logg kan også vera treningsdagar. Økttal åleine seier ikkje om kunden er restituert.</p>
 <input type="search" aria-label="Søk i treningslogg" placeholder="Søk på økt, dato eller status" value={q} onChange={e=>{search(e.target.value);more(12);expand(null)}}/>
 {!match.length&&<p>Ingen treff.</p>}
 {match.slice(0,limit).map(r=>{
  const active=open===r.id,prev=active?previousWod(rows,r):null
  return <article key={r.id}><button type="button" aria-expanded={active} onClick={()=>expand(active?null:r.id)}>
   <span>{date(r.workout_date)} · {state(r)} {active?'−':'+'}</span>
   <strong>{r.title||r.format||'Økt'}</strong>
   <span>{join([label(r.level),result(r)])||'Ingen tal registrerte'}</span>
  </button>{active&&<>{prev&&<p>Førre fullførte med same WOD og nivå · {date(prev.workout_date)} · {result(prev)}</p>}<Details id={id} row={r}/></>}</article>
 })}
 {limit<match.length&&<button type="button" onClick={()=>more(limit+12)}>Vis fleire · {match.length-limit} att</button>}
 </details></>}
 </section>
}
