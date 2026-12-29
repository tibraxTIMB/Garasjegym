import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {partnerReceiptInput,partnerReceiptDraft,partnerTimeLabel,partnerBattlePreview} from '../lib/partnerLogShare.js'
const missing=e=>['PGRST202','42883'].includes(e?.code)
export function PartnerLogPicker({value,onChange,disabled=false}){
 const [members,setMembers]=useState(null),[error,setError]=useState('')
 useEffect(()=>{let live=true;supabase.rpc('partner_log_members').then(({data,error})=>{if(!live)return;if(error){if(!missing(error))setError('Kan ikkje henta partnarar.');return}setMembers(data||[])}).catch(()=>{if(live)setError('Kan ikkje henta partnarar.')});return()=>{live=false}},[])
 if(!members)return error?<small role="alert">{error}</small>:null
 return <section className="engine-section" aria-label="Treningspartnar"><strong>To treningsloggar · éi eining</strong><label>Utøvar B<select disabled={disabled} value={value} onChange={e=>onChange(e.target.value)}><option value="">Berre min logg</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name}</option>)}</select></label>{value&&<small>Partnaren får den felles økta til godkjenning på sin eigen konto. Ingen personlege vekter blir kopierte.</small>}</section>
}
function BattleFloorReview({battle,rounds,onChange,busy}){
 return <>
  <label style={{display:'grid',gap:5}}>Mine fullførte golvrundar
   <input type="number" inputMode="numeric" min="0" step="1" max={battle.max} required disabled={busy}
    value={rounds} aria-invalid={!!battle.issue} onChange={e=>onChange(e.target.value)}/>
  </label>
  <div aria-live="polite" style={{display:'grid',gap:6}}>
   {battle.issue?<small role="alert">{battle.issue}</small>:battle.exercises.length?<>
    <strong>Mine øvingar</strong>
    {battle.exercises.map(({name,sets,reps},i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:8}}>
     <span style={{overflowWrap:'anywhere'}}>{name}</span>
     <b style={{whiteSpace:'nowrap'}}>{sets} sett × {reps} reps</b>
    </div>)}
   </>:<small>Ingen golvøvingar blir lagra med 0 rundar.</small>}
  </div>
  <small>Maskinresultatet tel berre for laget. Ingen vekter blir kopierte.</small>
 </>
}
export function PartnerLogInbox({onSaved}){
 const [offers,setOffers]=useState([]),[error,setError]=useState(''),[selected,setSelected]=useState(null),[draft,setDraft]=useState({}),[busy,setBusy]=useState(false),lock=useRef(false)
 async function load(){const {data,error}=await supabase.rpc('partner_log_inbox');if(error){if(!missing(error))setError('Kan ikkje henta partnarresultat.');return}setOffers(data||[])}
 useEffect(()=>{let live=true;async function read(){try{const {data,error}=await supabase.rpc('partner_log_inbox');if(live&&!error)setOffers(data||[]);else if(live&&error&&!missing(error))setError('Kan ikkje henta partnarresultat.')}catch{if(live)setError('Kan ikkje henta partnarresultat.')}}read();const refresh=setInterval(read,60000);return()=>{live=false;clearInterval(refresh)}},[])
 async function decide(accept){if(lock.current||!selected)return;const result=accept?partnerReceiptInput(draft,selected):{value:{}};if(result.issue){setError(result.issue);return}lock.current=true;setBusy(true);setError('');try{const {error}=await supabase.rpc('partner_log_decide',{p_offer:selected.id,p_accept:accept,p_personal:result.value});if(error)throw error;setOffers(old=>old.filter(x=>x.id!==selected.id));setSelected(null);if(accept)onSaved?.();await load()}catch(e){setError(e.message||'Kunne ikkje lagra. Prøv igjen.')}finally{lock.current=false;setBusy(false)}}
 if(!offers.length&&!error)return null
 return <section className="engine-section" aria-label="Partnarøkter til godkjenning">
  <div className="engine-section-title"><h4>Partnarøkter til godkjenning</h4><small>{offers.length}</small></div>
  {error&&<p role="alert">{error}</p>}
  {offers.map(o=>{
   const open=selected?.id===o.id
   const battle=partnerBattlePreview(open?selected:o,open?draft.rounds:o.personal_draft?.rounds)
   return <div key={o.id} className="history-card" style={battle?{display:'grid',gap:8}:undefined}>
    <strong>{o.title}</strong>
    <small>{o.workout_date}{(!battle||o.elapsed_seconds!=null)&&<> · Felles tid {partnerTimeLabel(o.elapsed_seconds)}</>}</small>
    {battle&&<strong style={{color:'var(--orange)'}}>{battle.total?'Lagresultat · '+battle.total:'Lagresultat ikkje registrert'}</strong>}
    {(!battle||!open)&&<button className="secondary-button" type="button" disabled={busy} onClick={()=>{setSelected(o);setDraft(partnerReceiptDraft(o));setError('')}}>Kontroller mi økt</button>}
    {open&&<div style={{display:'grid',gap:8}}>
     <label style={{display:'grid',gap:5}}>Mitt resultat<select value={draft.status} onChange={e=>setDraft(d=>({...d,status:e.target.value}))}>
      <option value="">Vel status</option><option value="completed">Fullført</option><option value="incomplete">Delvis fullført</option>
     </select></label>
     {battle?<BattleFloorReview battle={battle} rounds={draft.rounds} busy={busy} onChange={rounds=>setDraft(d=>({...d,rounds}))}/>:<>
      <label>Mine fullførte rundar (valfritt)<input type="number" min="0" max="999" value={draft.rounds} onChange={e=>setDraft(d=>({...d,rounds:e.target.value}))}/></label>
      {Number.isInteger(o.personal_draft?.conditioning_seconds)&&<div><strong>Kondisjon · {partnerTimeLabel(o.personal_draft.conditioning_seconds)}</strong><small>Automatisk frå rollebyta</small></div>}
     </>}
     <label style={{display:'grid',gap:5}}>{battle?'Mitt notat (valfritt)':'Mi belastning, variantar og faktiske reps (valfritt)'}<textarea maxLength={2000} value={draft.note} onChange={e=>setDraft(d=>({...d,note:e.target.value}))}/></label>
     {!battle&&<small>Ingen planlagde reps eller vekter blir lagra som målte sett. Du stadfestar berre ditt eige arbeid.</small>}
     <button className="primary-button" type="button" disabled={busy||!draft.status||!!battle?.issue} onClick={()=>decide(true)}>{battle?'Stadfest og lagre i min logg':'Godkjenn og lagre i min logg'}</button>
     <button className="secondary-button" type="button" disabled={busy} onClick={()=>decide(false)}>Avvis</button>
     <button className="text-button" type="button" disabled={busy} onClick={()=>setSelected(null)}>Lukk</button>
    </div>}
   </div>
  })}
 </section>
}
