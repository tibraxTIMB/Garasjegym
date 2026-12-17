import './training-distribution-polish.css'
import {useMemo,useState} from 'react'
import {BODY_OUTLINE,BODY_REGIONS} from '../lib/anatomyMap.js'
import {MUSCLE_LABELS} from '../lib/anatomicalIntelligence.js'
import {trainingDistribution,PATTERN_LABELS} from '../lib/trainingDistribution.js'
import {trainingMetrics,metricsTimeLabel,FOCUS_LABELS} from '../lib/trainingActivity.js'
import {distributionRange} from '../lib/trainingDistribution.js'
import ExerciseFrequency from './ExerciseFrequency.jsx'

const shade=n=>n===0?'#45525b':n===1?'#266c73':n<=3?'#31a4a3':'#8fe5d1'
const count=g=>g?.sessions.length||0
const sortLogs=rows=>[...rows].sort((a,b)=>String(b.workout_date).localeCompare(String(a.workout_date)))
function GroupDetail({group,label,onOpenWorkout}){
 return <section className="gg-distribution-detail" aria-live="polite"><strong>{label} · {count(group)} økter</strong>
 {group?.names.length>0&&<small>{group.names.join(' · ')}</small>}
 {count(group)?sortLogs(group.sessions).map(log=>onOpenWorkout?<button type="button" key={log.id} className="secondary-button" onClick={()=>onOpenWorkout(log)}>{log.title||'Treningsøkt'} · {log.workout_date} →</button>:<small key={log.id}>{log.title||'Treningsøkt'} · {log.workout_date}</small>):<small>Ingen dokumenterte økter i dette utvalet.</small>}
 </section>
}
export default function TrainingDistribution({logs=[],plans=[],assignments=[],coach=false,ready=true,partial=false,planPartial=false,onOpenWorkout,initialTab='muscles'}){
 const [days,setDays]=useState(30),[tab,setTab]=useState(initialTab),[selected,setSelected]=useState('')
 const data=useMemo(()=>trainingDistribution(logs,{days,partial,coach}),[logs,days,partial,coach])
 const range=distributionRange(days)
 const metrics=useMemo(()=>trainingMetrics(logs.filter(log=>range&&log.workout_date>=range.from&&log.workout_date<=range.to)),[logs,range?.from,range?.to])
 const choose=key=>setSelected(old=>old===key?'':key)
 const group=tab==='muscles'?data.muscles:selected?data.patterns:null
 return <section className="gg-training-distribution" aria-label="Treningsfordeling">
 <header className="gg-dist-heading"><h4>Treningsfordeling</h4><small>{coach?'Berre dokumentert PT-tilknytt trening, ikkje privat treningshistorikk.':'Basert på registrert gjennomføring, ikkje planlagd WOD.'}</small></header>
 <div className="hub-tabs" role="group" aria-label="Periode">{[7,30,90].map(d=><button key={d} type="button" aria-pressed={days===d} className={days===d?'selected':''} onClick={()=>{setDays(d);setSelected('')}}>{d} dagar</button>)}</div>
 <div className="hub-tabs" role="group" aria-label="Treningsfordeling">{[['muscles','Muskelkart'],['patterns','Rørsler'],['exercises','Øvingar']].map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} className={tab===id?'selected':''} onClick={()=>{setTab(id);setSelected('')}}>{label}</button>)}</div>
 {tab==='exercises'?<ExerciseFrequency plans={plans} assignments={assignments} logs={logs} coach={coach} coachResultsReady={ready} onOpenWorkout={onOpenWorkout} partial={partial||planPartial} periodOverride={days}/>:!ready?<p>Gjennomføringar er ikkje henta enno.</p>:<>
 <div className="gg-dist-summary"><div><strong>{data.sessions.length}</strong><small>Dokumenterte økter</small></div><div><strong>{Object.values(data.muscles).filter(g=>count(g)>0).length}</strong><small>Muskelgrupper</small></div></div>{partial&&<small>Utvalet kan vera ufullstendig.</small>}{!coach&&<section className="gg-edel-profile" aria-label="Treningsprofil i perioden"><div className="gg-edel-summary"><div><small>Tid · {metrics.durationCount}/{metrics.count}</small><strong>{metricsTimeLabel(metrics)}</strong></div><div><small>Snitt RPE · {metrics.rpeCount}/{metrics.count}</small><strong>{metrics.rpe===null?'–':metrics.rpe.toFixed(1)}</strong></div><div><small>Økter med kroppsfokus</small><strong>{metrics.focusCount}</strong></div></div>{Object.keys(FOCUS_LABELS).map(key=><div className="gg-edel-profile-row" key={key}><span>{FOCUS_LABELS[key]}</span><progress max={Math.max(1,metrics.focusCount)} value={metrics.focus[key]} aria-label={FOCUS_LABELS[key]+' · '+metrics.focus[key]+' økter'}/><b>{metrics.focus[key]} økter</b></div>)}<small>Tal på økter med dokumentert anatomisk involvering. Ei økt kan telje i fleire grupper.</small>{metrics.effort!==null&&<small>Registrert øktinnsats: {Math.round(metrics.effort)} poeng ({metrics.effortCount}/{metrics.count} økter). Tid × eigen RPE; ikkje muskelbelastning.</small>}</section>}
 {tab==='muscles'?<>
 <div className="gg-dist-map-layout"><div className="gg-dist-map-panel"><div className="gg-distribution-body">{['front','back'].map(side=><figure key={side}><figcaption>{side==='front'?'Framside':'Bakside'}</figcaption><svg viewBox="0 0 120 240" role="group" aria-label={side==='front'?'Framside':'Bakside'}><path d={BODY_OUTLINE} fill="#303d3b" stroke="#8b9a95" strokeWidth=".8"/>{BODY_REGIONS[side].map(([key,d])=><path key={key} d={d} fill={shade(count(data.muscles[key]))} stroke={selected===key?'#ffffff':'#202b28'} strokeWidth={selected===key?2.5:.7} role="button" tabIndex={0} aria-pressed={selected===key} aria-label={MUSCLE_LABELS[key]+' · '+count(data.muscles[key])+' økter'} onClick={()=>choose(key)} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose(key)}}}><title>{MUSCLE_LABELS[key]} · {count(data.muscles[key])} økter</title></path>)}</svg></figure>)}</div>
 <div className="gg-distribution-legend" aria-label="Talet på økter">{[[0,'0'],[1,'1'],[3,'2–3'],[4,'4+']].map(([n,label])=><span key={n}><i style={{background:shade(n)}}/>{label}</span>)}</div>
 <small>Farge viser tal på ulike økter med primær eller sekundær anatomisk rolle, ikkje målt muskelbelastning.</small>
 </div><div className="gg-dist-muscle-list"><strong>Muskelgrupper</strong><small>Trykk på kartet eller ei gruppe.</small>{Object.entries(MUSCLE_LABELS).filter(([key])=>count(data.muscles[key])>0).sort(([a],[b])=>count(data.muscles[b])-count(data.muscles[a])).map(([key,label])=><button type="button" key={key} aria-pressed={selected===key} onClick={()=>choose(key)}><span>{label}</span><b>{count(data.muscles[key])}</b><i aria-hidden="true" style={{width:100*count(data.muscles[key])/Math.max(1,data.sessions.length)+'%'}}/></button>)}<details><summary>Alle muskelgrupper</summary><label>Vel muskelgruppe<select value={selected} onChange={e=>setSelected(e.target.value)}><option value="">Alle</option>{Object.entries(MUSCLE_LABELS).map(([key,label])=><option key={key} value={key}>{label} · {count(data.muscles[key])}</option>)}</select></label></details></div></div>
 </>:<div className="gg-distribution-patterns">{Object.entries(PATTERN_LABELS).map(([key,label])=><button key={key} type="button" className="secondary-button" aria-pressed={selected===key} onClick={()=>choose(key)}><strong>{label}</strong><span>{count(data.patterns[key])} økter →</span><i aria-hidden="true" style={{width:Math.min(100,100*count(data.patterns[key])/Math.max(1,data.sessions.length))+'%'}}/></button>)}</div>}
 {selected&&group&&<GroupDetail group={group[selected]} label={(tab==='muscles'?MUSCLE_LABELS:PATTERN_LABELS)[selected]} onOpenWorkout={onOpenWorkout}/>}
 {data.tip&&<details className="gg-distribution-tip"><summary>Mogleg fokusområde · {data.tip.press} pressøkter / {data.tip.pull} trekkøkter</summary><p>{data.tip.text}</p><small>Tal på ulike økter, ikkje sett, vekt eller intensitet. Ei økt kan telja i begge grupper. Berre registrert trening.</small><GroupDetail group={{sessions:data.tip.sessions,names:[]}} label="Datagrunnlag" onOpenWorkout={onOpenWorkout}/></details>}
 {(data.partialSessions>0||data.unavailable>0||data.excluded>0||data.unknown.length>0||data.unmapped.length>0)&&<details><summary>Avgrensingar i datagrunnlaget</summary><small>{data.partialSessions} økter med delvis dokumentasjon · {data.unavailable} økter utan dokumentert øvingsresultat · {data.excluded} økter utan sikker individuell dokumentasjon.</small>{data.unknown.length>0&&<p>Uklassifiserte musklar: {data.unknown.join(', ')}</p>}{data.unmapped.length>0&&<p>Uklassifiserte rørsler: {data.unmapped.join(', ')}</p>}<small>Ingen automatiske fokustips ved usikkert datagrunnlag.</small></details>}
 </>}
 </section>
}
