import {useState} from 'react'
import './klarwerk-wod.css'
import {Plus,Search} from 'lucide-react'
import {cardParts,cardDose,formatCardTime} from '../lib/wodCard.js'
import {editableWarmupParts} from '../lib/sessionWarmupEdit.js'
import {prepAlternativeOptions} from '../lib/prepAlternatives.js'
export default function SessionStartReview({wod,exercises,level,levels,onLevel,onAdd,onChooseAlternative,onStart,partnerOptions=[],onStartPartner,doseVariant}){
 const [part,setPart]=useState(null),[query,setQuery]=useState(''),[selected,setSelected]=useState(null),[unit,setUnit]=useState('reps'),[dose,setDose]=useState('8')
 const [partnerOpen,setPartnerOpen]=useState(false)
 const editable=editableWarmupParts(wod)
 const valid=selected&&Number.isInteger(Number(dose))&&Number(dose)>=1&&Number(dose)<=600
 function close(){setPart(null);setQuery('');setSelected(null);setDose('8');setUnit('reps')}
 return <section className="gg-start-review" aria-label="Gjennomgang før start" style={{display:'grid',gap:12}}>
 {levels.length>0&&<div><strong>Ditt nivå</strong><div className="hub-tabs" role="group" aria-label="Doseringsnivå">{levels.map(l=><button type="button" key={l.id} className={level===l.id?'selected':''} aria-pressed={level===l.id} onClick={()=>onLevel(l.id)}>{l.label}</button>)}</div></div>}
 {cardParts(wod).map(p=><section className="engine-section" key={p.id}><div className="engine-section-title"><h4>{p.title}</h4><span>{p.format}{p.seconds?' · '+formatCardTime(p.seconds):''}</span></div>{p.items.map((item,i)=>{const options=onChooseAlternative&&p.reporting==='done'&&(p.warm||p.purpose==='prep')?prepAlternativeOptions(item):[];return <div key={item.prep_choice_id||i} className="gg-klar-review-row"><div className="gg-klar-review-dose"><span>{item.exercise_name||item.name||'Pause'}</span><small>{cardDose(item,level,true,doseVariant)}</small></div>{options.length>1&&<div className="gg-klar-levels gg-klar-review-options" role="group" aria-label="Vel oppvarmingsøving">{options.map(a=><button key={a.exercise_id} type="button" aria-pressed={a.exercise_id===item.exercise_id} onClick={()=>onChooseAlternative(item.prep_choice_id,a.exercise_id)}>{a.exercise_name}</button>)}</div>}</div>})}
 {onAdd&&editable.some(x=>x.id===p.id)&&<button type="button" className="secondary-button" onClick={()=>{close();setPart(p.id)}}><Plus size={16}/> Legg til øving</button>}
 {part===p.id&&<div style={{display:'grid',gap:8,marginTop:8}}><small>Berre denne gjennomføringa. Tidsramma blir ikkje endra.</small><label><Search size={16}/><input value={query} onChange={e=>{setQuery(e.target.value);setSelected(null)}} placeholder="Søk i øvingsbiblioteket"/></label>{!selected&&query.trim()&&exercises.filter(e=>e.is_active!==false&&String(e.name).toLowerCase().includes(query.trim().toLowerCase())).slice(0,12).map(e=><button type="button" className="secondary-button" key={e.id} onClick={()=>setSelected(e)}>{e.name}</button>)}{selected&&<><strong>{selected.name}</strong><div className="engine-fields"><label>Mengd<input type="number" min="1" max="600" inputMode="numeric" value={dose} onChange={e=>setDose(e.target.value)}/></label><label>Eining<select value={unit} onChange={e=>setUnit(e.target.value)}><option value="reps">Reps</option><option value="s">Sekund</option></select></label></div><button type="button" className="primary-button" disabled={!valid} onClick={()=>{if(onAdd(p.id,selected,dose,unit))close()}}>Legg til</button></>}<button type="button" className="text-button" onClick={close}>Avbryt</button></div>}
 </section>)}
 <button type="button" className="primary-button" disabled={part!==null} onClick={onStart}>Opne treningstimer</button>
 {partnerOptions.length>0&&<><button type="button" className="secondary-button" disabled={part!==null} aria-expanded={partnerOpen} onClick={()=>partnerOptions.length===1?onStartPartner(partnerOptions[0].mode):setPartnerOpen(v=>!v)}>Tren med partnar</button>{partnerOpen&&<div role="group" aria-label="Partnarformat" style={{display:"grid",gap:8}}>{partnerOptions.map(p=><button type="button" className="secondary-button" key={p.mode} disabled={part!==null} onClick={()=>onStartPartner(p.mode)}><strong>{p.mode}</strong> · {p.label}</button>)}<small>Same øktlengd. Stadfest at de har nok utstyr og trygg plass før de startar.</small></div>}</>}
 </section>
}
