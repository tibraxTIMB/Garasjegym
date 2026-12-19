import { useEffect, useRef } from 'react'
import { ChevronRight, ClipboardList, Flag, Search, Users, X } from 'lucide-react'
import './pt-customer-worklist.css'

const FILTERS=[
 ['all','Alle kundar',Users],
 ['checkins','Statussvar',ClipboardList],
 ['plans','Plangodkjenning',Flag],
]
const messages={
 all:'Ingen kundar passar søket.',
 checkins:'Ingen statussvar ventar på vurdering.',
 plans:'Ingen plansteg ventar på godkjenning.',
}
// Use only already verified roster counts. Missing reads must not look like zero cases.
export function PTCustomerQueue({onClient,rows, checkinsReady, plansReady, busy, onOpen}) {
 const ready={checkins:checkinsReady,plans:plansReady}
 const count={checkins:0,plans:0}
 for(const row of rows){
  if(row.checkins>0)count.checkins++
  if(row.plans>0)count.plans++
 }
 return <section className="gg-pt-customer-queue" aria-label="Oppfølging på tvers av PT-kundar">
  <h3>Ventande oppfølging</h3>
  {onClient&&rows.filter(r=>(checkinsReady&&r.checkins>0)||(plansReady&&r.plans>0)).sort((a,b)=>(b.checkins+b.plans)-(a.checkins+a.plans)).slice(0,4).map(r=><div key={r.member.id} style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',marginBlock:6}}>
    <strong style={{flex:'1 1 90px'}}>{r.member.display_name||'Kunde'}</strong>
    {checkinsReady&&r.checkins>0&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>onClient(r.member.id,'status')}>Status · {r.checkins}</button>}
    {plansReady&&r.plans>0&&<button type="button" className="secondary-button" disabled={busy} onClick={()=>onClient(r.member.id,'plan')}>Vurder · {r.plans}</button>}
  </div>)}
  <div className="gg-pt-customer-queue-grid">
   {FILTERS.slice(1).map(([id,label,Icon])=>{
    const status=ready[id]?(count[id]===1?'1 kunde':count[id]+' kundar'):'Utilgjengeleg'
    return <button key={id} className="gg-pt-customer-queue-item" type="button" aria-label={label+": "+status} disabled={busy||!ready[id]||!count[id]} onClick={()=>onOpen(id)}>
     <Icon size={17} aria-hidden="true"/><span><strong>{id==='plans'?'Plansteg':label}</strong><small>{status}</small></span><ChevronRight size={14} aria-hidden="true"/>
    </button>
   })}
  </div>
 </section>
}

export default function PTCustomerWorklist({rows, clientId, busy, search, setSearch, filter, setFilter, checkinsReady, plansReady, onClose, onOpen, rankLabel}) {
 const panel=useRef(null)
 useEffect(()=>{
  const before=document.activeElement
  const initial=panel.current?.querySelector(rows.length>1?'button[aria-pressed="true"]':'input')
  initial?.focus({preventScroll:true})
  return ()=>{if(before?.isConnected)before.focus({preventScroll:true})}
 },[])
 function onKeys(e){
  if(e.key==='Escape'){e.preventDefault();e.stopPropagation();onClose();return}
  if(e.key!=='Tab')return
  const controls=Array.from(panel.current?.querySelectorAll('button:not(:disabled),input:not(:disabled)')||[])
  const first=controls[0], last=controls.at(-1)
  if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
  else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
 }
 const query=search.trim().toLocaleLowerCase('nn')
 const ready=filter==='all'||(filter==='checkins'?checkinsReady:plansReady)
 const visible=ready?rows.filter(row=>(filter==='all'||row[filter]>0)&&(row.member.display_name||'Utan namn').toLocaleLowerCase('nn').includes(query)):[]
 return <div className="pt2-modal-backdrop" role="presentation" onClick={onClose}>
  <section className="pt2-modal pt2-customer-picker-modal gg-pt-worklist" ref={panel} role="dialog" aria-modal="true" aria-label="Vel aktiv PT-kunde" onClick={e=>e.stopPropagation()} onKeyDown={onKeys}>
   <div className="pt2-panel-head"><div><span className="section-kicker">PT STUDIO</span><h3>{rows.length>1?'Kundearbeidsliste':'Vel kunde'}</h3></div><button type="button" className="icon-button" aria-label="Lukk kundelista" onClick={onClose}><X size={17}/></button></div>
   {rows.length>1&&<div className="gg-pt-worklist-filters" aria-label="Filtrer PT-kundar" role="group">{FILTERS.map(([id,label,Icon])=>{
    const available=id==='all'||(id==='checkins'?checkinsReady:plansReady)
    const count=id==='all'?rows.length:rows.filter(row=>row[id]>0).length
    return <button key={id} type="button" aria-pressed={filter===id} onClick={()=>setFilter(id)}><Icon size={16} aria-hidden="true"/><strong>{available?count:'–'}</strong><span>{label}</span></button>
   })}</div>}
   <label className="pt2-customer-search"><Search size={16} aria-hidden="true"/><input type="search" aria-label="Søk etter kunde" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Søk etter kundenamn …"/></label>
   {(!checkinsReady||!plansReady)&&rows.length>1&&<p className="gg-pt-worklist-note" role="status">Noko av oppfølginga er ikkje tilgjengeleg. Oppdater PT Studio for å prøva igjen.</p>}
   <div className="pt2-customer-picker-list" aria-label="Kundar">
    {visible.map(({member:m,checkins,plans})=><button type="button" key={m.id} className={m.id===clientId?'selected':''} disabled={busy} onClick={()=>onOpen(m.id,filter==='checkins'?'status':filter==='plans'?'plan':'oversikt')}>
     <span className="pt2-customer-avatar">{m.avatar_url?<img src={m.avatar_url} alt=""/>:(m.display_name||'M').split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase()}</span>
     <span><strong>{m.display_name||'Utan namn'}</strong><small>{[
      checkins ? checkins+' statussvar til vurdering' : null,
      plans ? plans+' plansteg til godkjenning' : null,
     ].filter(Boolean).join(' · ')||rankLabel(m.id)}</small></span>
     {m.id===clientId&&<span className="gg-pt-worklist-selected">Vald</span>}<ChevronRight size={16} aria-hidden="true"/>
    </button>)}
    {visible.length===0&&<p className="gg-pt-worklist-note">{!ready?'Dette filteret er ikkje tilgjengeleg no.':query?messages.all:messages[filter]}</p>}
   </div>
  </section>
 </div>
}
