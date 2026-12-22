import {useMemo,useState} from 'react'
import {recoveryExerciseTrend} from '../lib/recoveryExerciseTrend.js'
import {adaptiveMetrics,recoveryAdaptiveAnalysis} from '../lib/recoveryAdaptiveAnalysis.js'

const labels={green:'Ikkje negativt avvik',orange:'Avvik',red:'Større avvik',unknown:'Ukjent'}
const codes={green:'●',orange:'▲',red:'!',unknown:'–'}
const date=d=>d.slice(8,10)+'.'+d.slice(5,7)+'.'
const number=(v,k,sign=false)=>{
 if(v==null)return '—'
 const n=k==='sleepSeconds'?Math.round(v/60):Math.round(v*10)/10
 return (sign&&n>0?'+':'')+n.toLocaleString('nn-NO')+(adaptiveMetrics[k].unit?' '+adaptiveMetrics[k].unit:'')
}
function Cell({tone,text,title,onClick,selected}){
 const Tag=onClick?'button':'span'
 return <Tag {...(onClick?{type:'button',onClick,'aria-pressed':selected}:{})} className="gg-adaptive-cell" data-tone={tone} title={title} aria-label={title}>{text??codes[tone]}</Tag>
}
export default function RecoveryAdaptive({report,history,today}){
 const model=useMemo(()=>recoveryAdaptiveAnalysis(report),[report])
 const doses=useMemo(()=>recoveryExerciseTrend(history?.logs,{today,partial:history?.partial}),[history,today])
 const [length,setLength]=useState(7),[selected,setSelected]=useState(null),[profile,setProfile]=useState('')
 if(!model)return null
 const days=model.days.slice(-Math.min(length,model.days.length))
 const day=days.find(d=>d.date===selected)||days.at(-1)
 const dayIndex=model.days.findIndex(d=>d.date===day.date)
 const followup=[1,2,3].map(lag=>({lag,day:model.days[dayIndex+lag]}))
 const ownLogs=(history?.logs||[]).filter(log=>log.workout_date===day.date)
 const response=model.responses.find(r=>r.key===profile)||model.responses[0]
 return <section className="gg-analysis-section gg-adaptive" aria-label="Individuell respons">
  <div className="gg-analysis-title"><h3>Individuell respons</h3><label><span className="gg-analysis-sr">Vel tidslinje</span><select value={length} onChange={e=>setLength(Number(e.target.value))}><option value={7}>7 dagar</option><option value={14}>14 dagar</option><option value={28}>28 dagar</option></select></label></div>
  <p>Fysiologi mot ditt føregåande normalnivå, saman med registrert trening.</p>
  <div className="gg-adaptive-timeline" style={{'--days':days.length}} role="group" aria-label="Dagleg fysiologi og trening">
   <div className="gg-adaptive-row gg-adaptive-dates"><span>Dato</span>{days.map((d,i)=><button key={d.date} type="button" aria-label={date(d.date)} aria-pressed={day.date===d.date} onClick={()=>setSelected(d.date)}>{days.length<=14||i===0||i===days.length-1?d.date.slice(8):'·'}</button>)}</div>
   <div className="gg-adaptive-row"><span>Trening</span>{days.map(d=><Cell key={d.date} onClick={()=>setSelected(d.date)} selected={day.date===d.date} tone={d.training===true?'activity':d.training===false?'none':'unknown'} text={d.training===true?'●':d.training===false?'·':'–'} title={date(d.date)+' '+(d.training===true?'Registrert trening':d.training===false?'Ingen registrert trening':'Ukjend dekning')}/>)}</div>
   {Object.entries(adaptiveMetrics).map(([k,m])=><div className="gg-adaptive-row" key={k}><span>{m.label}</span>{days.map(d=>{const v=d.metrics[k];return <Cell key={d.date} onClick={()=>setSelected(d.date)} selected={day.date===d.date} tone={v.tone} title={date(d.date)+' '+m.label+': '+number(v.value,k)+' · '+labels[v.tone]}/>})}</div>)}
  </div>
  <div className="gg-adaptive-legend">{Object.entries(labels).map(([tone,label])=><span key={tone}><Cell tone={tone} title={label}/>{label}</span>)}</div>
  <small>Fargane gjeld avvik i den valde retninga, ikkje medisinsk klarsignal. Median frå inntil 28 førre dagar, minst 14 målingar. Grå = manglar måling eller referanse.</small>
  <div className="gg-analysis-title"><h3>Dag for dag</h3><label><span className="gg-analysis-sr">Vel analysedag</span><select value={day.date} onChange={e=>setSelected(e.target.value)}>{days.slice().reverse().map(d=><option key={d.date} value={d.date}>{date(d.date)}</option>)}</select></label></div>
  <div className="gg-adaptive-metrics">{Object.entries(adaptiveMetrics).map(([k,m])=>{const v=day.metrics[k];return <div key={k} className="gg-adaptive-metric"><span>{m.label}</span><strong>{number(v.value,k)}</strong><span className="gg-adaptive-delta" data-tone={v.tone}>{v.delta===null?'—':number(v.delta,k,true)}</span><small>Typisk {number(v.center,k)} · n={v.n}</small></div>})}</div>
  <small>{day.training===true?'Registrert treningsdag':day.training===false?'Ingen registrert trening':'Aktivitetsdekning ukjend'}{day.garminMinutes>0?' · Garmin '+Math.round(day.garminMinutes)+' min (ikkje summert med GG)':''}</small>
  {ownLogs.length>0&&<div className="gg-adaptive-log"><strong>Registrerte GG-økter</strong>{ownLogs.map(log=><small key={log.id}>{log.title||log.format||'Registrert økt'}</small>)}</div>}
  {day.training===true&&<section className="gg-analysis-quality"><h3>Respons etter treningsdagen</h3><div className="gg-analysis-table-wrap"><table><thead><tr><th>Dag</th>{Object.values(adaptiveMetrics).map(m=><th key={m.label}>{m.label}</th>)}</tr></thead><tbody>{followup.map(({lag,day:next})=><tr key={lag}><th>+{lag}{next?' · '+date(next.date):''}</th>{Object.keys(adaptiveMetrics).map(k=><td key={k}><span className="gg-adaptive-delta" data-tone={next?.metrics[k].tone||'unknown'}>{number(next?.metrics[k].value,k)}</span></td>)}</tr>)}</tbody></table></div><small>Kalenderdagar etter registrert trening. Andre økter kan påverke målingane. — = ikkje tilgjengeleg.</small></section>}
  {model.profiles.length>0&&<details className="gg-analysis-quality"><summary>Rørsleprofil mot eigen historikk</summary><div className="gg-adaptive-profiles">{model.profiles.map(p=><div key={p.key}><span>{p.label}</span><strong>{p.recentDays}/7</strong><div className="gg-adaptive-profile-track" aria-label={p.recentDays+' av 7 registrerte dagar'}><div style={{width:p.recentDays/7*100+'%'}} data-tone={p.tone}/></div><small>{p.typical===null?'Avgrensa grunnlag':'Typisk '+p.typical+' dagar'}{p.today?' · registrert i dag':''}</small></div>)}</div><small>Førre sju avslutta dagar mot tidlegare veker. Fargane viser registrert frekvens, ikkje målt vevsrestitusjon. Uregistrerte øvingar er ukjende.</small></details>}
  <details className="gg-analysis-quality"><summary>Øvingsvolum mot eigen historikk</summary>{doses.trends.length?<div className="gg-adaptive-profiles">{doses.trends.map(t=>{const m=t.kg||t.reps,unit=t.kg?'kg × reps':'reps';return <div key={t.key}><span>{t.name}</span><strong>{Math.round(m.value)} {unit}</strong><small>Typisk {Math.round(m.reference)} · {t.baselineDays} tidlegare øvingsdagar{m.aboveUsual?' · høgare registrert volum':''}</small></div>})}</div>:<p>For lite samanliknbart, individuelt registrert volum.</p>}<small>Siste registrerte øvingsdag mot dag 8–28. Same øving og eining; planlagde og usikre resultat blir utelatne. Ikkje ei måling av muskelrestitusjon.</small></details>
  {response&&<details className="gg-analysis-quality"><summary>Respons etter rørslemønster · 1–3 dagar</summary><div className="gg-adaptive-responses"><label>Rørslemønster <select value={response.key} onChange={e=>setProfile(e.target.value)}>{model.responses.map(p=><option key={p.key} value={p.key}>{p.label}</option>)}</select></label>{response.lags.map(l=><div key={l.lag} className="gg-adaptive-lag"><strong>Dag +{l.lag}</strong>{['hrvMs','restingBpm'].map(k=>{const m=l.metrics[k];return <div key={k}><span>{adaptiveMetrics[k].label}</span><b>{number(m.exposed,k,true)}</b><small>Anna GG: {number(m.other,k,true)} · n={m.exposedN}/{m.otherN}</small></div>})}</div>)}</div><small>Medianavvik frå eige normalnivå etter registrert rørslemønster, mot andre dokumenterte GG-dagar. Minst fire målingar per gruppe. Kalenderdagar, ikkje eksakte timar; andre økter, søvn og stress kan påverke.</small></details>}
  <details className="gg-analysis-quality"><summary>Treffsikkerheitskontroll</summary><p>Baktest av ei enkel individuelt tilpassa måleprognose. Same historiske dagar blir testa mot ein rullerande median.</p>{Object.entries(model.validation).map(([k,v])=><div className="gg-adaptive-validation" key={k}><strong>{adaptiveMetrics[k].label} · {v.n} testdagar</strong>{v.better===null?<small>For lite data til samanlikning (minst åtte testdagar).</small>:<><small>Gjennomsnittleg absolutt feil: enkel {number(v.baselineMae,k)} · tilpassa {number(v.adaptiveMae,k)}</small><small>{v.better?'Lågare feil i denne historiske testen.':'Den tilpassa modellen slo ikkje medianen i denne testen.'}</small></>}</div>)}<small>Berre tidlegare data blir brukte for kvar prognose. Dette testar HRV/kvilepuls, ikkje restitusjon, medisinsk risiko eller Garmin Firstbeat.</small></details>
 </section>
}
