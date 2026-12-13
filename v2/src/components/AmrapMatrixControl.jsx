import {useState} from 'react'
import {ArrowUp,ArrowDown,Copy,Trash2,Plus} from 'lucide-react'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {decodeAmrapMatrix,encodeAmrapMatrix,amrapMatrixPattern,normalizeAmrapMatrix,amrapMatrixLoadValues,amrapMatrixDosePatch} from '../lib/amrapMatrix.js'
import './emom-matrix.css'
export default function AmrapMatrixControl({items,level='rx',eligible,onApply}){
 const [open,setOpen]=useState(false),[draft,setDraft]=useState(null),[preset,setPreset]=useState('rotate'),[editLevel,setEditLevel]=useState(level),[loadIssue,setLoadIssue]=useState('')
 const active=items.some(x=>x.amrap_rounds)
 const keys=items.map(x=>x.key)
 const begin=()=>{setEditLevel(level);setLoadIssue('');try{setDraft(decodeAmrapMatrix(items)?.plan||amrapMatrixPattern(keys,'all'))}catch(e){setDraft(null);setLoadIssue(e.message||'Kontroller rundeplanen.')}setOpen(true)}
 const change=fn=>setDraft(old=>({...old,rounds:fn(old.rounds)}))
 const move=(i,delta)=>change(rows=>{const next=rows.slice();[next[i],next[i+delta]]=[next[i+delta],next[i]];return next})
 const editDose=(i,key,field,value)=>change(rows=>rows.map((r,j)=>j!==i?r:r.map(x=>{if(x.key!==key)return x;const item=items.find(v=>v.key===key),base=item?.levels?.[editLevel]||item?.prescription_levels?.[editLevel]||{},dose={...base,...x.levels?.[editLevel]};return {...x,levels:{...x.levels,[editLevel]:{...x.levels?.[editLevel],...amrapMatrixDosePatch(dose,field,value)}}}})))
 let issue='',preview=null
 if(draft&&eligible){try{encodeAmrapMatrix(draft,items);preview=normalizeAmrapMatrix(draft,items,editLevel)}catch(e){issue=e.message}}
 if(!open)return <button type="button" className="text-button gg-emom-matrix-open" onClick={begin}>{active?'Varier rundane · aktiv':'Varier rundane'}</button>
 return <section className="gg-emom-matrix gg-amrap-matrix" aria-label="Varier rundane"><header><strong>Rundeplan</strong><button type="button" onClick={()=>setOpen(false)}>Avbryt</button></header>
 {!eligible?<small>Rundeplanen krev individuell AMRAP med faste reps. Fjern planen for å endra format eller øvingstype.</small>:<><small>Gjenta sekvensen til tida går ut. AMRAP-tida er uendra.</small>{loadIssue?<small role="alert">{loadIssue}</small>:null}{draft&&<div className="gg-amrap-levels" role="group" aria-label="Doseringsnivå">{[['rx','RX'],['scaled','Scaled'],['foundation','Foundation']].map(([id,label])=><button key={id} type="button" aria-pressed={editLevel===id} onClick={()=>setEditLevel(id)}>{label}</button>)}</div>}
 {draft&&<><details><summary>Ferdige mønster</summary><div className="gg-emom-matrix-pattern"><select aria-label="Rundemønster" value={preset} onChange={e=>setPreset(e.target.value)}>{[['all','Alle i kvar runde'],['rotate','Roter'],['alternate','Annakvar'],['anchor','Fast anker'],['build','Oppbygging']].map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><button type="button" onClick={()=>setDraft(amrapMatrixPattern(keys,preset))}>Bruk mønster</button></div></details>
 {draft?.rounds.map((row,i)=><article key={i} className="gg-emom-matrix-slot"><div className="gg-emom-matrix-slot-head"><strong>Runde {i+1}</strong><div><button type="button" aria-label={'Flytt runde '+(i+1)+' opp'} disabled={i===0} onClick={()=>move(i,-1)}><ArrowUp size={16}/></button><button type="button" aria-label={'Flytt runde '+(i+1)+' ned'} disabled={i===draft.rounds.length-1} onClick={()=>move(i,1)}><ArrowDown size={16}/></button><button type="button" aria-label={'Kopier runde '+(i+1)} disabled={draft.rounds.length>=100} onClick={()=>change(r=>[...r.slice(0,i+1),JSON.parse(JSON.stringify(r[i])),...r.slice(i+1)])}><Copy size={16}/></button><button type="button" aria-label={'Fjern runde '+(i+1)} disabled={draft.rounds.length===1} onClick={()=>change(r=>r.filter((_,j)=>i!==j))}><Trash2 size={16}/></button></div></div>
 <div className="gg-emom-matrix-choices">{items.map(x=><button key={x.key} type="button" aria-pressed={row.some(v=>v.key===x.key)} aria-label={'Runde '+(i+1)+' · '+x.name} onClick={()=>change(r=>r.map((v,j)=>i!==j?v:v.some(t=>t.key===x.key)?v.filter(t=>t.key!==x.key):[...v,{key:x.key}]))}>{x.name}</button>)}</div>
 {row.map(cell=>{const item=items.find(x=>x.key===cell.key);if(!item)return null;const base=item.levels?.[editLevel]||item.prescription_levels?.[editLevel]||{},dose={...base,...cell.levels?.[editLevel]},loads=amrapMatrixLoadValues(dose);return <div key={cell.key} className="gg-amrap-dose"><small>{item.name}</small><div className="gg-amrap-dose-fields"><FloatingLabelInput label="Reps" accessibleLabel={'Runde '+(i+1)+' · '+item.name+' · Reps'} type="text" inputMode="numeric" value={dose.reps??item.reps??''} onChange={e=>editDose(i,cell.key,'reps',e.target.value)}/>{dose.loadMode==='kg'&&<><FloatingLabelInput label="M kg" accessibleLabel={'Runde '+(i+1)+' · '+item.name+' · M kg'} type="text" inputMode="decimal" value={loads.men} onChange={e=>editDose(i,cell.key,'loadKgMen',e.target.value)}/><FloatingLabelInput label="K kg" accessibleLabel={'Runde '+(i+1)+' · '+item.name+' · K kg'} type="text" inputMode="decimal" value={loads.women} onChange={e=>editDose(i,cell.key,'loadKgWomen',e.target.value)}/></>}</div></div>})}
 {preview&&<small>{preview[i].reduce((n,x)=>n+x.reps,0)} reps i runden</small>}</article>)}
 <button type="button" className="secondary-button" disabled={draft?.rounds.length>=100} onClick={()=>change(rows=>[...rows,keys.map(key=>({key}))])}><Plus size={16}/> Legg til runde</button><small role={issue?'alert':'status'}>{issue||draft?.rounds.length+' rundar per sekvens'}</small><button type="button" className="primary-button" disabled={!!issue||!preview} onClick={()=>{if(onApply(draft))setOpen(false)}} >Bruk rundeplan</button></>}</>}
 {active&&<button type="button" className="text-button" onClick={()=>{if(onApply(null))setOpen(false)}}>Bruk same øvingar i kvar runde</button>}
 </section>
}

export function AmrapMatrixReview({items}){
 if(!items.some(x=>x.amrap_rounds))return null
 try{
  const decoded=decodeAmrapMatrix(items),levels=['rx','scaled','foundation']
  const rounds=levels.map(level=>normalizeAmrapMatrix(decoded.plan,decoded.items,level))
  const text=x=>{const {men,women}=amrapMatrixLoadValues(x.dose),has=v=>v!=null&&String(v).trim()!=='';return x.reps+' reps '+x.name+(x.dose.loadMode==='kg'?[has(men)?'M '+men+' kg':'',has(women)?'K '+women+' kg':''].filter(Boolean).map(v=>' · '+v).join(''):'')}
  return <section aria-label="Rundeplan" className="gg-review-intervals"><strong>Varierande rundar · gjenta til tida går ut</strong><ol>{rounds[0].map((row,i)=><li key={i}><b>Runde {i+1}</b><div>{levels.map((level,j)=><p key={level}><b>{level.toUpperCase()}</b> · {rounds[j][i].map(text).join(' + ')}</p>)}</div></li>)}</ol></section>
 }catch(e){return <small role="alert">{e.message}</small>}
}
