import {prAttemptPlan} from '../lib/prWarmup.js'

// Display only: never prefill or confirm the actual workout result.
export default function PRWarmupPlan({item}){
 const plan=prAttemptPlan(item.prProtocol,item.prTarget)
 return <section className="gg-pr-live-plan" aria-label="PR-test · føreslått opptrapping">
  <header><strong>{item.exercise_name}</strong><span>{item.prProtocol}</span></header>
  {plan.length>0?<><small>Føreslått opptrapping · ikkje registrerte sett</small><ol className="gg-pr-live-steps">{plan.map((step,index)=><li key={index} data-attempt={step.kind==='attempt'}><small>{step.kind==='attempt'?'MÅLFORSØK':'Sett '+(index+1)}</small><b>{step.reps} × {step.kg.toLocaleString('nn-NO')} kg</b></li>)}</ol><small>Tilpass etter teknikk, dagsform og utstyr.</small></>:<small>Ingen målvekt vald. Varm opp gradvis og før faktisk resultat etter testen.</small>}
 </section>
}
