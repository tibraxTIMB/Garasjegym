import {Dumbbell,RefreshCw} from 'lucide-react'
import {equipmentCapacity,equipmentPreparation} from '../lib/equipmentPreparation.js'
import {formatCardTime} from '../lib/wodCard.js'
import {getFixedSlotTimerState} from '../lib/timerClock.js'

export function StationTiming({work,transition,rounds,count,setWork,setTransition,setRounds,setCount,selected}){
 const total=getFixedSlotTimerState({workSeconds:Number(work),restSeconds:Number(transition),rounds:Number(rounds),slotsPerRound:Number(count)}).totalSeconds
 const valid=(v,min,max)=>v!==''&&Number.isInteger(Number(v))&&Number(v)>=min&&Number(v)<=max
 const ready=valid(work,1,600)&&valid(transition,0,600)&&valid(rounds,1,20)
 return <div className="gg-station-clock">
  <div>{[['Arbeid','Arbeid per stasjon (sek)',work,setWork,1,600],['Byte','Bytetid (sek.)',transition,setTransition,0,600],['Rundar','Tal rundar',rounds,setRounds,1,20]].map(([label,title,value,set,min,max])=>
   <label key={title}><span>{label}</span><div><input type="number" inputMode="numeric" aria-label={title} value={value} min={min} max={max}
    aria-invalid={!valid(value,min,max)} onFocus={e=>e.target.select()} onChange={e=>set(e.target.value)}/>{label!=='Rundar'&&<b>sek</b>}</div></label>)}
  </div>
  <p role="status"><RefreshCw size={17}/>{ready?<><strong>{formatCardTime(total)} totalt</strong><small>Utan siste byte</small></>:'Sjekk arbeid, byte og rundar'}</p>
  <label>Stasjonar<select aria-label="Tal stasjonar" value={count} onChange={e=>setCount(e.target.value)}>
   {[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}</option>)}
  </select><small>{selected} av {count} øvingar</small></label>
 </div>
}

export function ReviewEquipment({items,plan,onChange}){
 const rows=equipmentCapacity(items,plan)
 const {unknown}=equipmentPreparation(items)
 const update=(key,field,value)=>{
  if(/^\d{0,3}$/.test(value))onChange(old=>({...old,[key]:{...old[key],[field]:value}}))
 }
 return <details className="gg-review-notes gg-sketch-equipment">
  <summary><Dumbbell size={21}/><span>Utstyr<small>{rows.map(r=>r.equipment).join(', ')||(unknown.length?'Sjekk øvingane':'Kroppsvekt')}</small></span></summary>
  {rows.map(({key,equipment,exercises,status,required,available})=><section key={key}>
   <div><strong>{equipment}</strong><small>{exercises.join(' · ')}</small></div>
   {Object.entries({required:'Treng',available:'Har'}).map(([field,label])=><label key={field}>{label}
    <input type="text" inputMode="numeric" aria-label={label+' · '+equipment} value={plan[key]?.[field]??''} placeholder="–" onChange={e=>update(key,field,e.target.value)}/>
   </label>)}
   {status==='shortage'&&<span role="status">Manglar {required-available} · fordel på fleire stasjonar eller byt øving.</span>}
  </section>)}
  {unknown.length>0&&<small>Utstyr er ikkje oppgitt for {unknown.join(', ')}.</small>}
  {!unknown.length&&!rows.length&&<small>Ingen ekstra reiskapar registrerte.</small>}
 </details>
}
