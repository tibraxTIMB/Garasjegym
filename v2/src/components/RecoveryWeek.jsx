import {DAY_KINDS,WEEK_PHASES,weekRows,weekSummary,setWeekDay,confirmWeekDay} from '../lib/recoveryWeek.js'
const labels=['Mån','Tys','Ons','Tor','Fre','Lau','Sun']
export default function RecoveryWeek({week,onChange,today,history,advice}){
 const rows=weekRows(week,{today,history}),summary=weekSummary(rows)
 const todayRow=rows.find(r=>r.date===today)
 return <details className="gg-life-week">
  <summary>Vekeplan · trening og kvile</summary>
  <div className="gg-life-week-body">
   <label className="gg-week-phase">Fokus for veka<select value={week.phase} onChange={e=>onChange({...week,phase:e.target.value})}>
    <option value="">Vel sjølv</option>{WEEK_PHASES.map(p=><option key={p}>{p}</option>)}
   </select></label>
   <div className="gg-week-summary"><span><b>{summary.training}</b> treningsdagar</span><span><b>{summary.light}</b> rolege dagar</span><span><b>{summary.rest}</b> kviledagar</span></div>
   <small>Planlegg etter kapasitet, ikkje etter kor mange økter du kan samla. Ei lettare veke kan vere planlagd eller kome når du treng henne.</small>
   {todayRow&&['strength','endurance'].includes(todayRow.kind)&&['rest','adapt','light'].includes(advice.level)&&<p className="gg-week-adapt"><strong>Vurder å endre dagens plan.</strong> {advice.label}. Å tilpasse er ein del av planen.</p>}
   <div className="gg-week-rows">{rows.map((r,i)=><div className="gg-week-row" data-today={r.date===today} key={r.date}>
    <div className="gg-week-date"><strong>{labels[i]}</strong><small>{r.date.slice(8)}.{r.date.slice(5,7)}.</small></div>
    <div className="gg-week-day"><select aria-label={'Plan '+labels[i]} value={r.kind} onChange={e=>onChange(setWeekDay(week,r.date,e.target.value))}>{Object.entries(DAY_KINDS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select>
     {!r.future&&<small>{r.count===null?'Logg ikkje tilgjengeleg':r.count>0?(r.partial?'Minst ':'')+r.count+' registrerte økter':r.partial?'Ufullstendig logg':'Ingen registrert økt'}{r.count>0&&r.kind==='rest'?' · vurder om planen vart tilpassa':''}</small>}
     {!r.future&&r.kind!=='open'&&<select aria-label={'Vurdering '+labels[i]} value={r.review} onChange={e=>onChange(confirmWeekDay(week,r.date,e.target.value,today))}><option value="">Ikkje vurdert</option><option value="followed">Følgde planen</option><option value="adapted">Tilpassa planen</option></select>}
    </div>
   </div>)}</div>
   <small>{summary.followed} følgde planen · {summary.adapted} tilpassa planen. Kvile blir ikkje stadfesta automatisk av ein tom logg.</small>
   <small>Dette er ein mellombels, privat kladd; han blir ikkje lagra når du forlèt heimesida. Rang og PR er uendra.</small>
  </div>
 </details>
}
