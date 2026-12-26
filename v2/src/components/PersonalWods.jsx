import {ownedPersonal} from '../lib/ownedPersonal.js'
import {useEffect,useState} from 'react'
import {Pencil,Play} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import './personal-wods.css'

export function personalWods(owner){
 return ownedPersonal(supabase.from('wods').select('id,name,format,duration_minutes,movements'),owner).order('updated_at',{ascending:false})
}

export function PersonalList({rows,error,onEdit,onStart,disabled}){
 if(error)return <p role="alert">Kunne ikkje henta øktene. Prøv å opna sida på nytt.</p>
 if(!rows.length)return <p>Ingen eigne WOD-ar enno.</p>
 return <div className="gg-own-list">{rows.map(w=><article key={w.id}>
  <details><summary><strong>{w.name}</strong><small>{w.format}{w.duration_minutes>0?' · '+w.duration_minutes+' min':''}</small></summary>
   <p>{w.movements||'Ingen øvingar registrerte.'}</p>
  </details>
  {onStart&&<div>
   <button className="secondary-button" type="button" disabled={disabled} onClick={()=>onStart(w.id)}><Play size={16}/> Opne</button>
   {onEdit&&<button className="secondary-button" type="button" onClick={()=>onEdit(w.id)}><Pencil size={16}/> Rediger</button>}
  </div>}
 </article>)}</div>
}

export default function ClientWods({member}){
 const [result,set]=useState(null)
 useEffect(()=>{
  const controller=new AbortController()
  personalWods(member.id).abortSignal(controller.signal).then(({data,error})=>{
   if(!controller.signal.aborted)set({owner:member.id,rows:data||[],error})
  })
  return ()=>controller.abort()
 },[member.id])
 const current=result?.owner===member.id?result:null
 return <details className="engine-section gg-own-client">
  <summary>Eigne WOD-ar · {member.display_name}{current&&!current.error?' ('+current.rows.length+')':''}</summary>
  {current?<PersonalList {...current}/>:<p>Hentar økter …</p>}
 </details>
}
