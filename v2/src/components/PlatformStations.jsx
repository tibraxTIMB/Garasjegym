import {counterKey} from '../lib/platformStudio.js'
import './platform-studio.css'
export default function PlatformStations({frame,clock,counts={},onCount,running=false}){
 const enabled=running&&!frame.swap&&!frame.between&&!frame.finished
 return <section className="gg-platform-live" aria-label="Parallelle plattformstasjonar">
 <header><strong>{frame.phaseName} · {frame.turn+1}/{frame.turns}</strong><span>{frame.phase}</span></header>
 <div className="gg-platform-live-grid">{frame.cards.map(s=>{
  const timed=['EMOM','Intervall'].includes(s.format),chipper=['Chipper','For Time'].includes(s.format),active=enabled&&!s.idle&&!s.done
  const firstUnfinished=s.items.findIndex((item,i)=>(counts[counterKey(frame,s.station,i)]||0)<Number(item.target))
  const focus=timed?s.index:chipper?firstUnfinished:0
  const row=(item,i)=>{const key=counterKey(frame,s.station,i),count=Number(counts[key])||0,limit=chipper?Number(item.target):10000,step=item.unit==='s'?5:item.unit==='m'?10:1;return <div className="gg-platform-live-row" data-current={focus===i} key={key}><strong>{item.exercise_name}</strong><small>{item.target} {item.unit}{item.kg!==''&&item.kg!=null?' · '+item.kg+' kg':''}</small>{!timed&&s.format!=='Nedteljing'&&s.format!=='Teknikkøving'&&<div className="gg-platform-live-counter"><button type="button" disabled={!active||count===0} aria-label={'Angre '+item.exercise_name+' stasjon '+(s.station+1)} onClick={()=>onCount(key,-step,limit)}>−</button><b>{count}{chipper?'/'+item.target:''}</b><button type="button" disabled={!active||count>=limit} aria-label={'Registrer '+item.exercise_name+' stasjon '+(s.station+1)} onClick={()=>onCount(key,step,limit)}>+{step}</button></div>}</div>}
  return <article className="gg-platform-live-card" key={s.station}><header><b>{s.station+1} · {s.name}</b><strong>{frame.swap?'→ ':''}{(frame.swap?s.nextAthletes:s.athletes)?.map(i=>'ABCDEFGH'[i]).join(' + ')||'LEDIG'}</strong></header><small>{s.equipment} · {s.format}{frame.mode==='pairs'&&s.collaboration?' · '+s.collaboration:''}</small><span className="gg-platform-mini-clock">{frame.swap||frame.between?'BYTE':frame.finished?'FERDIG':s.idle?'LEDIG':s.done?'KVILE':clock(s.remaining)}</span>{timed&&!s.idle&&!s.done&&<small>{s.rest?'KVILE':'ARBEID'}</small>}{s.done&&!s.idle&&!frame.swap&&!frame.between&&!frame.finished&&<small>Ferdig · vent på felles byte</small>}{s.idle?<small>Ingen deltakarar denne rotasjonen</small>:focus>=0?row(s.items[focus],focus):<strong>Alle mål fullførte</strong>}{!s.idle&&s.items.length>1&&<details><summary>Alle øvingar ({s.items.length})</summary>{s.items.map((item,i)=>i!==focus?row(item,i):null)}</details>}</article>
 })}</div><small>Teljarane er felles stasjonsdata. Før berre dine eigne prestasjonar i treningsloggen.</small></section>
}
