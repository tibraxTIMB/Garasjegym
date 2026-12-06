import {useState} from 'react'
import {Plus,Search,Play} from 'lucide-react'
import {cardParts,cardDose,formatCardTime} from '../lib/wodCard.js'
import {editableWarmupParts} from '../lib/sessionWarmupEdit.js'
export default function SessionStartReview({wod,exercises,level,levels,onLevel,onAdd,onStart,doseVariant}){
 const [part,setPart]=useState(null),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[unit,setUnit]=useState('reps'),[dose,setDose]=useState('8')
 const editable=editableWarmupParts(wod)
 const valid=selected&&Number.isInteger(Number(dose))&&Number(dose)>=1&&Number(dose)<=600
 function close(){setPart(null);setQuery('');setSelected(null);setDose('8');setUnit('reps')}
 return <section className="gg-start-review" aria-label="Økta di" style={{display:'grid',gap:12}}>
 {levels.length>0&&<div><strong>Ditt nivå</strong><div className="hub-tabs" role="group" aria-label="Vel nivå">{levels.map(l=><button type="button" key={l.id} className={level===l.id?'selected':''} aria-pressed={level===l.id} onClick={()=>onLevel(l.id)}>{l.label}</button>)}</div></div>}
 <button type="button" className="primary-button" disabled={part!==null} onClick={onStart}><Play size={18}/> Start økta</button>
 {wod.timer_settings?.workout_schema?.stimulus?.trim()&&<div className="engine-section"><strong>Mål og instruksjon</strong><p style={{whiteSpace:"pre-line",margin:"6px 0"}}>{wod.timer_settings.workout_schema.stimulus}</p></div>}
 {cardParts(wod).map(p=><section className="engine-section" key={p.id}><div className="engine-section-title"><h4>{p.title}</h4><span>{p.format}{p.seconds?' · '+formatCardTime(p.seconds):''}</span></div>{p.items.map((item,i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:8,padding:'5px 0'}}><span>{item.exercise_name||item.name||'Pause'}</span><small>{cardDose(item,level,true,doseVariant)}</small></div>)}
 {onAdd&&editable.some(x=>x.id===p.id)&&<button type="button" className="secondary-button" onClick={()=>{close();setPart(p.id)}}><Plus size={16}/> Legg til øving</button>}
 {part===p.id&&<div style={{display:'grid',gap:8,marginTop:8}}><small>Berre for denne økta.</small><label><Search size={16}/><input value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}} placeholder="Finn øving"/></label>{!selected&&query.trim()&&exercises.filter(e=>e.is_active!==false&&String(e.name).toLowerCase().includes(query.trim().toLowerCase())).slice(0,12).map(e=><button type="button" className="secondary-button" key={e.id} onClick={()=>setSelected(e)}>{e.name}</button>)}{selected&&<><strong>{selected.name}</strong><div className="engine-fields"><label>Mengd<input type="number" min="1" max="600" inputMode="numeric" value={dose} onChange={e=>setDose(e.target.value)}/></label><label>Eining<select value={unit} onChange={e=>setUnit(e.target.value)}><option value="reps">Reps</option><option value="s">Sekund</option></select></label></div><button type="button" className="primary-button" disabled={!valid} onClick={()=>{if(onAdd(p.id,selected,dose,unit))close()}}>Legg til</button></>}<button type="button" className="text-button" onClick={close}>Avbryt</button></div>}
 </section>)}
 <button type="button" className="primary-button" disabled={part!==null} onClick={onStart}><Play size={18}/> Start økta</button>
 </section>
}
