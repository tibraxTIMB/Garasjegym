import {useState} from 'react'
import {ArrowUp,ArrowDown,Trash2,Plus,Copy} from 'lucide-react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {matrixFromSlots,matrixPattern,compileMatrix,repeatForPattern} from '../lib/emomMatrix.js'
import './emom-matrix.css'
const clock=s=>Math.floor(s/60)+':'+String(s%60).padStart(2,'0')
export default function EmomMatrix({items,layout,period,total,onApply,summary}){
 const [open,setOpen]=useState(false),[sequence,setSequence]=useState([]),[repeat,setRepeat]=useState('1'),[every,setEvery]=useState('60'),[preset,setPreset]=useState('rotate')
 const keys=items.map(x=>x.key),valid=compileMatrix(sequence,repeat,every,keys)
 const preview=matrixFromSlots(items,Math.max(1,Math.round(total/period)||1),layout)
 function usePattern(kind){const next=matrixPattern(keys,kind);setRepeat(String(repeatForPattern(sequence.length,repeat,next.length)));setSequence(next);setPreset(kind)}
 const begin=()=>{const initial=matrixFromSlots(items,Math.max(1,Math.round(total/period)||1),layout);if(!initial)return;setSequence(initial.sequence);setRepeat(String(initial.repeat));setEvery(String(period||60));setOpen(true)}
 const move=(i,delta)=>setSequence(old=>{const next=old.slice();[next[i],next[i+delta]]=[next[i+delta],next[i]];return next})
 if(!items.length)return null
 if(!open)return <div className="gg-emom-compact-entry"><div><strong>Eige oppsett · intervallplan</strong>{preview&&<small>{preview.sequence.length} intervall × {preview.repeat} · {clock(total)} totalt</small>}</div><button type="button" className="gg-emom-matrix-open text-button" disabled={!preview} onClick={begin}>Varier intervalla</button></div>
 return <section className="gg-emom-matrix" aria-label="EMOM MATRIX"><header><strong>Intervallplan</strong><button type="button" onClick={()=>setOpen(false)}>Avbryt</button></header>
 <div className="gg-emom-matrix-timing"><FloatingLabelInput label="Intervall (sek)" type="text" inputMode="numeric" value={every} onChange={e=>setEvery(e.target.value)}/><FloatingLabelInput label="Gjenta sekvens" type="text" inputMode="numeric" value={repeat} onChange={e=>setRepeat(e.target.value)}/><div><small>Total tid</small><strong>{Number.isSafeInteger(sequence.length*Number(every)*Number(repeat))&&Number(every)>0&&Number(repeat)>0?clock(sequence.length*Number(every)*Number(repeat)):'–'}</strong></div></div>
 <div className="gg-emom-quick-pattern" role="group" aria-label="Hurtigval for intervallplan"><button type="button" onClick={()=>usePattern('rotate')}>Roter éi øving</button><button type="button" onClick={()=>usePattern('all')}>Alle i kvart intervall</button></div><details><summary>Ferdige mønster</summary><div className="gg-emom-matrix-pattern"><select aria-label="Programmeringsmønster" value={preset} onChange={e=>setPreset(e.target.value)}>{[['all','Alle kvart intervall'],['rotate','Roter'],['odd-even','Oddetal / partal'],['anchor','Ankerøving annakvar'],['build','Oppbygging'],['pyramid','Pyramide'],['rest','Arbeid og kvile']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button type="button" onClick={()=>usePattern(preset)}>Bruk mønster</button></div><small>Første øving er ankeret. Rediger kvart intervall fritt etterpå.</small></details>
 <ol className="gg-emom-sequence-preview" aria-label="Sekvens">{sequence.slice(0,12).map((row,i)=><li key={i}><b>{i+1}</b><span>{row.length?row.map(k=>items.find(x=>x.key===k)?.name||'Ukjend øving').join(' + '):'Kvile'}</span><small>×{repeat||'–'}</small></li>)}{sequence.length>12&&<li>+ {sequence.length-12} intervall i sekvensen</li>}</ol>
 <details className="gg-emom-advanced"><summary>Rediger enkeltintervall</summary>
 {sequence.map((row,i)=><article key={i} className="gg-emom-matrix-slot"><div className="gg-emom-matrix-slot-head"><strong>{i+1} · {Number(every)>0?clock(i*Number(every)):'–'}</strong><div><button type="button" aria-label={'Flytt intervall '+(i+1)+' opp'} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button type="button" aria-label={'Flytt intervall '+(i+1)+' ned'} disabled={i===sequence.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button type="button" aria-label={'Kopier intervall '+(i+1)} disabled={sequence.length>=2160} onClick={()=>setSequence(old=>[...old.slice(0,i+1),[...old[i]],...old.slice(i+1)])}><Copy size={16}/></button><button type="button" aria-label={'Fjern intervall '+(i+1)} disabled={sequence.length===1} onClick={()=>setSequence(old=>old.filter((_,j)=>j!==i))}><Trash2 size={16}/></button></div></div>
 <div className="gg-emom-matrix-choices">{items.map((x,j)=><button type="button" key={x.key} aria-label={'Intervall '+(i+1)+' · '+(j+1)+' · '+x.name} aria-pressed={row.includes(x.key)} onClick={()=>setSequence(old=>old.map((s,k)=>k===i?s.includes(x.key)?s.filter(v=>v!==x.key):[...s,x.key]:s))}>{j+1}. {x.name}{row.includes(x.key)&&summary&&<small>{summary(x)}</small>}</button>)}</div>{!row.length&&<small>Kvile · ingen øvingar</small>}</article>)}
 <button type="button" className="secondary-button" onClick={()=>setSequence(old=>[...old,[]])} disabled={sequence.length>=2160}><Plus size={16}/> Legg til intervall</button>
 </details>
 {valid.issue?<small role="status">{valid.issue}</small>:<small role="status">{sequence.length} intervall × {repeat} gjentakingar · {clock(valid.total)} totalt</small>}
 <button type="button" className="primary-button" disabled={!!valid.issue} onClick={()=>{onApply(valid);setOpen(false)}}>Bruk intervallplan</button>
 </section>
}
