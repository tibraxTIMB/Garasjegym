import {prWarmup,prAttemptPlan} from '../lib/prWarmup.js'
import {useState} from 'react'
import {Trophy,ChevronLeft} from 'lucide-react'
import {exerciseRecordType} from '../lib/prMetrics.js'
import {isErgExercise} from '../lib/exerciseMeasurements.js'

const optionsFor=ex=>!ex?[]:isErgExercise(ex)?['500 m','1000 m','2000 m','5000 m','10 min','12 min']:({load:['1RM','3RM','5RM'],reps:['Maks reps'],hold:['Lengste hald'],height:['Maks høgd']}[exerciseRecordType(ex.name)]||[])
export default function PRTestSetup({exercises=[],onStart,onCancel}){
 const [query,setQuery]=useState(''),[exercise,setExercise]=useState(null),[test,setTest]=useState(''),[target,setTarget]=useState('')
 const matches=exercises.filter(ex=>optionsFor(ex).length&&String(ex.name||'').toLowerCase().includes(query.trim().toLowerCase())).slice(0,30)
 const options=optionsFor(exercise)
 return <section className="training-choose-hub gg-pr-test-setup">
  <button type="button" className="text-button" onClick={onCancel}><ChevronLeft size={18}/> Tilbake</button>
  <div className="training-heading"><div><span className="section-kicker">REKORDWERK</span><h3><Trophy size={20}/> PR-test</h3><p>Vel øving og test. Same øktmotor og resultatlogg som vanleg trening.</p></div></div>
  {!exercise?<><label>Søk øving<input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Til dømes Deadlift eller Row"/></label><div className="training-choose-links">{matches.map(ex=><button key={ex.id||ex.name} type="button" onClick={()=>{setExercise(ex);setTest(optionsFor(ex)[0]);setTarget('')}}>{ex.name}</button>)}</div>{!matches.length&&<p>Ingen eigna øvingar i søket.</p>}</>:<>
   <button type="button" className="secondary-button" onClick={()=>{setExercise(null);setTest('');setTarget('')}}>{exercise.name} · Byt øving</button>
   <div className="hub-tabs" role="group" aria-label="Vel PR-test">{options.map(x=><button type="button" key={x} aria-pressed={test===x} className={test===x?'selected':''} onClick={()=>setTest(x)}>{x}</button>)}</div>
   {isErgExercise(exercise)?<p>Still inn maskina på vald test. Registrer faktisk samanhengande distanse og tid frå displayet etter testen.</p>:exerciseRecordType(exercise.name)==='load'?<p>Varm opp gradvis. Bruk lette kontrollsett først, kvil 3–5 minutt ved tunge løft, og auk berre når teknikk og dagsform tillet det. Registrer berre faktisk utførte repetisjonar.</p>:<p>Bruk same rørsleutføring ved kvart forsøk. Registrer det faktiske resultatet.</p>}
   {['1RM','3RM','5RM'].includes(test)&&<details className="gg-pr-warmup"><summary>Føreslå opptrapping (valfritt)</summary><label>Målvekt (kg)<input type="number" inputMode="decimal" min="0.1" step="any" value={target} onChange={e=>setTarget(e.target.value)} placeholder="Valfritt"/></label>{prWarmup(target).map(s=><p key={s.kg}>{s.reps} × {s.kg} kg</p>)}<small>Forslag med 2,5 kg steg. Tilpass utstyret og bruk berre vekter du har kontroll på.</small></details>}
   <button type="button" className="primary-button gg-pr-start" disabled={!options.includes(test)} onClick={()=>onStart(exercise,test,prAttemptPlan(test,target).length?Number(target):null)}>Start PR-test</button>
  </>}
 </section>
}
