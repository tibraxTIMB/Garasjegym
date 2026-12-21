import {useMemo} from 'react'
import {recoveryDose} from '../lib/recoveryDose.js'
import {durationLabel} from '../lib/trainingActivity.js'
const fmt=v=>v==null?'—':Math.round(v*10)/10
export default function RecoveryDose({history,today}){
 const dose=useMemo(()=>recoveryDose(history?.logs??null,{today,partial:history?.partial===true}),[history,today])
 if(dose.status!=='available')return null
 const c=dose.current,p=dose.prior
 const cells=[
  ['Registrert økttid',durationLabel(c.seconds),c.durationCount+' av '+c.count+' økter'],
  ['Gjennomsnitt RPE',c.rpe==null?'—':fmt(c.rpe)+'/10',c.rpeCount+' av '+c.count+' økter'],
  ['RPE × minutt',fmt(c.effort),c.effortCount+' av '+c.count+' økter'],
  ['Repetisjonar',fmt(c.reps),c.repSets+' dokumenterte sett'],
  ['Registrert kg × reps',fmt(c.kgReps),c.loadedSets+' sett med vekt'],
  ['Gjennomsnitt RIR',fmt(c.rir),c.rirCount+' sett med RIR']
 ]
 return <details className="gg-life-dose"><summary>Treningsdose · siste 7 dagar</summary>
  <div className="gg-life-grid">{cells.map(([label,value,coverage])=><div key={label} className="gg-life-metric"><small>{label}</small><strong>{value}</strong><small>{coverage}</small></div>)}</div>
  {dose.effortDifference!==null?<p>Registrert RPE × minutt: {fmt(p.effort)} førre veke → {fmt(c.effort)} no ({dose.effortDifference>0?'+':''}{fmt(dose.effortDifference)}).</p>:<p>Intensitetsindeks kan ikkje samanliknast sikkert med førre 7 dagar. Krev registrert tid og RPE for alle øktene i begge periodane.</p>}
  <small>Rep, kg × reps og RIR gjeld dokumentert styrke-, kraft- og blanda arbeid. Vekta er lagra vekt, ikkje korrigert for to manualar, kroppsvekt eller mekanisk arbeid. RPE × minutt er ein separat, subjektiv øktindeks – ikkje skaderisiko.</small>
  {dose.partial&&<p role="status">Historikkutvalet er avgrensa; registrerte mengder kan vere ufullstendige.</p>}
 </details>
}
