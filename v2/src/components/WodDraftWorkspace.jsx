import {useState} from 'react'
import {ClipboardList,ChevronRight,Plus,Trash2} from 'lucide-react'
import {listWodSessionDrafts,removeWodSessionDraft} from '../lib/wodSessionDraft.js'
import './wod-draft-workspace.css'

export function readDraftWorkspace(owner){
 try{return {rows:listWodSessionDrafts(window.sessionStorage,owner),error:''}}
 catch{return {rows:[],error:'Kladdlagring er ikkje tilgjengeleg i denne nettlesarfana.'}}
}
export default function WodDraftWorkspace({owner,rows,error,onOpen,onNew,onRefresh}){
 const [message,setMessage]=useState('')
 function remove(row){
  if(!window.confirm('Forkast kladden «'+row.name+'»?'))return
  try{if(!removeWodSessionDraft(window.sessionStorage,owner,row))throw Error('Kladden er endra. Oppdater oversikta og prøv igjen.');setMessage('Kladden er forkasta.')}
  catch(e){setMessage(e.message||'Kunne ikkje forkasta kladden.')}
  onRefresh()
 }
 return <section className="gg-draft-workspace" aria-label="WOD-kladdar">
  <header><div><h3>Kladdar <span>{rows.length}</span></h3><small>Arbeid under utvikling</small></div><button type="button" className="primary-button" onClick={onNew}><Plus size={18}/> Ny WOD</button></header>
  {error&&<p role="alert" className="auth-error">{error}</p>}
  {message&&<p role="status">{message}</p>}
  {rows.length?<div className="gg-draft-grid">{rows.map(row=><article className="gg-draft-card" key={row.id??'legacy'}>
   <button type="button" className="gg-draft-open" onClick={()=>onOpen(row.id)}><ClipboardList size={22} aria-hidden="true"/><span><strong>{row.name}</strong><small>{row.format||'Format ikkje valt'} · {row.exerciseCount} øvingar{row.partCount>1?' · '+row.partCount+' delar':''}</small><small>{row.updatedAt?'Endra '+new Date(row.updatedAt).toLocaleString('nn-NO',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'Tidlegare kladd'}</small></span><ChevronRight size={19} aria-hidden="true"/></button>
   <button type="button" className="gg-draft-delete" onClick={()=>remove(row)} aria-label={'Forkast '+row.name}><Trash2 size={17}/></button>
  </article>)}</div>:!error&&<div className="gg-draft-empty"><ClipboardList size={26} aria-hidden="true"/><strong>Ingen kladdar enno</strong><small>Start ein ny WOD. Arbeidet blir lagra automatisk.</small></div>}
  <small className="gg-draft-scope">Kladdane er berre lagra i denne nettlesarfana. Dei er ikkje publiserte eller synkroniserte mellom einingar.</small>
 </section>
}
