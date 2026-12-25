import {useMemo,useState} from 'react'
import {HeartPulse,Activity,Moon,CheckCircle2,TriangleAlert,OctagonPause,CircleHelp,ChartLine,Table2,List,ChevronDown} from 'lucide-react'
import {recoveryPath} from '../lib/recoveryPath.js'
import './recovery-overview.css'

const fields=[['hrvMs','HRV',Activity],['restingBpm','Kvilepuls',HeartPulse],['sleepSeconds','Søvn',Moon]]
const icons={green:CheckCircle2,orange:TriangleAlert,red:OctagonPause,unknown:CircleHelp}
const fmt=(v,k,delta=false)=>{
 if(!Number.isFinite(v))return '–'
 if(k==='sleepSeconds'&&!delta){const m=Math.round(v/60);return Math.floor(m/60)+' t '+String(m%60).padStart(2,'0')}
 const n=Math.round(k==='sleepSeconds'?v/60:v)
 return (delta&&n>0?'+':'')+n+({hrvMs:' ms',restingBpm:' bpm',sleepSeconds:' min'}[k])
}
function Reading({value,metric}){
 if(!Number.isFinite(value))return <b aria-label="Manglar måling">–</b>
 if(metric==='sleepSeconds'){
  const m=Math.round(value/60)
  return <b>{Math.floor(m/60)}<span> t </span>{String(m%60).padStart(2,'0')}</b>
 }
 return <b>{Math.round(value)}<span> {metric==='hrvMs'?'ms':'bpm'}</span></b>
}
const date=d=>d.slice(8)+'.'+d.slice(5,7)+'.'
function Trend({rows,metric}){
 const a=rows.slice(-14),values=a.map(r=>r[metric]).filter(Number.isFinite)
 if(!values.length)return <p>Ingen målingar dei siste 14 dagane.</p>
 const min=Math.min(...values),max=Math.max(...values)
 const points=a.map((r,i)=>({x:10+i*280/(a.length-1),y:r[metric]==null?null:max===min?44:12+64*(max-r[metric])/(max-min)}))
 return <div className="rp-chart">
  <div><b>{fmt(min,metric)} – {fmt(max,metric)}</b><span>{values.length} av 14 dagar</span></div>
  <svg viewBox="0 0 300 103" role="img" aria-label={a.map(r=>date(r.date)+' '+fmt(r[metric],metric)).join(', ')}>
   {[12,44,76].map(y=><path key={y} d={'M 0 '+y+' H 300'} stroke="#33465c" strokeDasharray="3 4"/>)}
   {points.map(({x,y},i)=><g key={i}>
    {a[i].training&&<rect x={x-6} y="89" width="12" height="8" fill="#ffad59" rx="2"/>}
    {y!=null&&<>{points[i-1]?.y!=null&&<line x1={points[i-1].x} y1={points[i-1].y} x2={x} y2={y} stroke="#8fd8ff" strokeWidth="2"/>}<circle cx={x} cy={y} r="3.4" fill="#8fd8ff"/></>}
   </g>)}
  </svg>
  <div><span>{date(a[0].date)}</span><span style={{color:"#ffad59"}}>▪ Treningsdag</span><span>{date(a.at(-1).date)}</span></div>
 </div>
}
export default function RecoveryOverview({report,history,traffic,signals,children}){
 const [mode,setMode]=useState('table'),[metric,setMetric]=useState('hrvMs'),[selected,select]=useState('')
 const {sessions,methods}=useMemo(()=>recoveryPath(report,history),[report,history])
 const s=sessions.find(x=>x.date===selected)||sessions.find(x=>x.date<report.end)||sessions[0],Icon=icons[traffic.tone]
 const today=report.rows.at(-1)
 const repeated=report.exposures.filter(e=>report.rows.slice(-3).filter(r=>r.exposure[e.key]?.length).length>=2).map(e=>e.label)
 const incomplete=report.coverage.unknownDays>0
 const tabs=[['table','Tabell',Table2],['chart','Graf',ChartLine],['list','Liste',List]]
 return <section className="rp-view">
  <div role="status" className="rp-verdict" data-tone={traffic.tone}>
   <div><Icon size={25} aria-hidden="true"/><strong>{traffic.label}</strong></div>
   <p>{traffic.action}</p><small>{traffic.reason}</small>
  </div>
  <div className="rp-metrics">{fields.map(([k,name,Symbol])=>{
   const v=today[k],base=signals?.find(x=>x.key===k)?.baseline
   return <div key={k}><span><Symbol size={16} aria-hidden="true"/>{name}</span><Reading value={v} metric={k}/><small>{base!=null&&v!=null?fmt(v-base,k,true):'–'}</small></div>
  })}</div>
  <small className="rp-caption">I dag · endring frå ditt normalnivå</small>
  <details className="rp-more"><summary>Etter trening · dag 1–3<ChevronDown size={18} aria-hidden="true"/></summary>
  <div className="rp-inside">
  {repeated.length>0&&<small className="rp-note"><b>Fleire av dei siste tre dagane</b> · {repeated.slice(0,2).join(' og ')}. Legg merke til korleis desse rørslene kjennest i oppvarminga.</small>}
  <div className="rp-title"><h3>Treningsbane</h3><small>{incomplete&&!report.coverage.trainingDays?'Manglar aktivitetsdata':(incomplete?'Minst ':'')+report.coverage.trainingDays+' treningsdagar · '+report.span+' dagar'}</small></div>
  <nav aria-label="Vis treningsbane">{tabs.map(([key,label,I])=><button type="button" key={key} aria-pressed={mode===key} onClick={()=>setMode(key)}><I size={16}/>{label}</button>)}</nav>
  {mode==='chart'&&<>
   <nav aria-label="Måling">{fields.map(([k,n])=><button type="button" key={k} aria-pressed={metric===k} onClick={()=>setMetric(k)}>{n}</button>)}</nav>
   <Trend rows={report.rows} metric={metric}/>
  </>}
  {mode==='list'&&<div className="rp-list">{sessions.map(x=><button type="button" key={x.date} onClick={()=>{select(x.date);setMode('table')}}><b>{date(x.date)} {x.title}</b><small>{[...x.formats,...x.activities].join(' · ')}{x.partial?' · Ufullført':''} → Dag 1–3</small></button>)}</div>}
  {!s&&mode!=='chart'&&<p>Ingen treningsdagar å visa enno. Manglande logg tel ikkje som kvile.</p>}
  {mode==='table'&&s&&<>
   <select aria-label="Vel treningsdag" value={s.date} onChange={e=>select(e.target.value)}>{sessions.map(x=><option key={x.date} value={x.date}>{date(x.date)} {x.title}</option>)}</select>
   <small>{[...s.formats,...s.activities].join(' · ')}{s.partial?' · Ufullført':''} · Morgonmålingar etter trening</small>
   <table><thead><tr><th>Etter</th>{fields.map(([k,n])=><th key={k}>{n}</th>)}</tr></thead>
    <tbody>{s.follow.map(f=><tr key={f.lag}><th>Dag {f.lag}{!f.target?'':f.mixed?' *':f.gap?' ?':''}<small>{date(f.date)}</small></th>
    {!f.target?<td colSpan={3}>Ikkje enno</td>:fields.map(([k])=><td key={k}>{fmt(f.target[k],k)}{f.delta[k]!=null&&<small>{fmt(f.delta[k],k,true)}</small>}</td>)}</tr>)}</tbody>
   </table>
   {s.follow.some(f=>f.target&&f.mixed)&&<small>* Ny trening i mellomtida kan ha påverka målingane.</small>}
   {s.follow.some(f=>f.target&&f.gap)&&<small>? Ufullstendig treningshistorikk mellom økta og målinga.</small>}
   <small>Blå tal viser endring frå normalen før økta. Det krev målingar frå minst 14 av dei 28 føregåande dagane.</small>
  </>}
  <details><summary>Treningsmetodar og restitusjon</summary>
   <p>Typisk endring etter kvar metode. Minst fire målingar per felt. Dagar med ny trening eller ukjend aktivitet i mellom er utelatne.</p>
   <select aria-label="Måling per metode" value={metric} onChange={e=>setMetric(e.target.value)}>{fields.map(([k,n])=><option key={k} value={k}>{n}</option>)}</select>
   {!methods.length?<p>Treng tilgjengeleg GG-logg og anten fullførte økter eller Garmin-dagar med éin kjend aktivitetstype.</p>:methods.map(m=><div className="rp-method" key={m.label}><b>{m.label} · {m.count} dagar</b><div>{m.lags.map((lag,i)=><div key={i}><small>Dag {i+1}</small><b>{fmt(lag[metric].delta,metric,true)}</b><small>{lag[metric].n} målingar</small></div>)}</div></div>)}
   <small>Éi fullført GG-økt på dagen gir øktformatet. Elles bruker vi Garmin på dagar utan GG-logg. Fleire aktivitetar same dag kan påverka tala. Dette viser samanhengar, ikkje nødvendig kviletid.</small>
  </details>
  {children}
  </div></details>
 </section>
}
