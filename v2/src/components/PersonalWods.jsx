import {ownedPersonal} from '../lib/ownedPersonal.js'
import {useEffect,useState} from 'react'
import {Pencil,Play} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import './personal-wods.css'

export function personalWods(owner,options){
 return ownedPersonal(supabase.from('wods').select('id,name,format,duration_minutes,movements,category,kind:timer_settings->workout_schema->>library_category',options),owner)
  .order('updated_at',{ascending:false}).order('id',{ascending:false})
}

// The count shown on the coach's tile must not drop to the API's first-page
// limit when the list opens. Keep the same ownership filter on every page.
async function readClientWods(owner,open,signal){
 if(!open){
  const {count,error}=await ownedPersonal(supabase.from('wods').select('id',{count:'exact',head:true}),owner).abortSignal(signal)
  if(error||!Number.isSafeInteger(count)||count<0)throw Error('Kunne ikkje telja øktene')
  return {count}
 }
 const rows=[],seen=new Set()
 let total
 do{
  const {data,count,error}=await personalWods(owner,{count:'exact'}).range(rows.length,rows.length+99).abortSignal(signal)
  if(signal.aborted||error||!Array.isArray(data)||!Number.isSafeInteger(count)||count<0||
     total!==undefined&&count!==total||!data.length&&rows.length<count)throw Error('Ufullstendig WOD-liste')
  for(const row of data){
   if(!row?.id||seen.has(row.id))throw Error('WOD-lista endra seg')
   seen.add(row.id);rows.push(row)
  }
  total=count
 }while(rows.length<total)
 if(rows.length!==total)throw Error('Feil tal WOD-ar')
 return {count:total,rows}
}

const categories=new Map(Object.entries({standard:'Standard-WOD',main:'Standard-WOD',daily:'Standard-WOD',benchmark:'Benchmark',assessment:'Test',warmup:'Oppvarming',flow_prep:'Felles oppvarming',flow_build:'Teknikk',flow_recovery:'Nedtrapping',rehab:'Tilpassa',recovery:'Restitusjon',other:'Spesialøkt'}))
function group(w){
 const key=w.kind||(w.category==='warmup'?'warmup':'standard')
 return categories.get(key)||key
}
export function PersonalList({rows,error,onEdit,onStart,disabled}){
 const [filter,setFilter]=useState('')
 if(error)return <p role="alert">Kunne ikkje henta øktene. Prøv å opna sida på nytt.</p>
 if(!rows.length)return <p>Ingen eigne WOD-ar enno.</p>
 const choices=[...new Set(rows.map(group))].sort((a,b)=>a.localeCompare(b,'nn'))
 const active=choices.includes(filter)?filter:''
 return <div className="gg-own-list">
  {choices.length>1&&<label>Kategori<select value={active} onChange={e=>setFilter(e.target.value)}>
   <option value="">Alle kategoriar ({rows.length})</option>
   {choices.map(c=><option key={c} value={c}>{c}</option>)}
  </select></label>}
  {rows.filter(w=>!active||group(w)===active).map(w=><article key={w.id}>
  <details><summary><strong>{w.name}</strong><small>{group(w)} · {w.format}{w.duration_minutes>0?' · '+w.duration_minutes+' min':''}</small></summary>
   <p>{w.movements||'Ingen øvingar registrerte.'}</p>
  </details>
  {onStart&&<div>
   <button className="secondary-button" type="button" disabled={disabled} onClick={()=>onStart(w.id)}><Play size={16}/> Opne</button>
   {onEdit&&<button className="secondary-button" type="button" onClick={()=>onEdit(w.id)}><Pencil size={16}/> Rediger</button>}
  </div>}
 </article>)}</div>
}

// Fetch just the count until the coach opens this customer's list.
export function useClientWods(owner,open){
 const [result,setResult]=useState(null)
 const [revision,refresh]=useState(0)
 useEffect(()=>{
  if(!owner)return
  const controller=new AbortController()
  async function load(){
   try{
    const data=await readClientWods(owner,open,controller.signal)
    if(!controller.signal.aborted)setResult({owner,open,...data})
   }catch(error){
    if(!controller.signal.aborted)setResult({owner,open,error})
   }
  }
  load()
  return ()=>controller.abort()
 },[owner,open,revision])
 const current=owner&&result?.owner===owner?result:null
 return {count:current?.count,error:current?.open===open?current.error:null,rows:open&&current?.open?current.rows:null,
  reload:()=>{setResult(null);refresh(n=>n+1)}}
}

export default function ClientWods({member,state}){
 return <section className="pt2-panel gg-own-client" aria-label="Eigne WOD-ar">
  <header><h3>Eigne WOD-ar · {member.display_name}</h3>
   <button className="text-button" type="button" onClick={state.reload}>Oppdater</button>
  </header>
  {state.error?<p role="alert">Fekk ikkje henta øktene. Trykk Oppdater for å prøva igjen.</p>:
   state.rows?<PersonalList rows={state.rows}/>:<p>Hentar økter …</p>}
 </section>
}
