import {useEffect,useRef,useState} from 'react'
import {prWarmup,restRemaining} from '../lib/prWarmup.js'
export default function PRRestPanel({item,showPlan=true}){
 const [minutes,setMinutes]=useState(3),[remaining,setRemaining]=useState(null)
 const deadline=useRef(null)
 useEffect(()=>{const tick=()=>{if(deadline.current===null)return;const left=restRemaining(deadline.current,performance.now());setRemaining(left);if(!left)deadline.current=null};const id=setInterval(tick,200);return()=>clearInterval(id)},[])
 function start(){deadline.current=performance.now()+minutes*60000;setRemaining(minutes*60)}
 function clear(){deadline.current=null;setRemaining(null)}
 const steps=prWarmup(item?.prTarget)
 return <section className="engine-section gg-pr-rest-panel" aria-label="PR-test og kvile">
  <h4>{item.exercise_name} · {item.prProtocol}</h4>
  {showPlan&&steps.length>0&&<details><summary>Føreslått opptrapping · mål {item.prTarget} kg</summary><small>Tilpass stong, vektskiver og dagsform. Dette er forslag, ikkje registrerte sett.</small>{steps.map(s=><p key={s.kg}>{s.reps} × {s.kg} kg</p>)}</details>}
  <div role="group" aria-label="Kviletid">{[3,4,5].map(m=><button type="button" key={m} aria-pressed={m===minutes} className="secondary-button" onClick={()=>setMinutes(m)}>{m} min</button>)}</div>
  <strong className="gg-pr-rest-clock" role="timer">{remaining===null?'Kviletimer':remaining===0?'Kvile ferdig':Math.floor(remaining/60)+':'+String(remaining%60).padStart(2,'0')}</strong>
  <div className="gg-pr-rest-actions"><button type="button" className="primary-button" onClick={start}>{remaining>0?'Start kvila på nytt':'Start kvile'}</button>{remaining!==null&&<button type="button" className="secondary-button" onClick={clear}>Nullstill</button>}</div>
  <small>Kviletimeren endrar ikkje økttida eller dei registrerte resultata.</small>
 </section>
}
