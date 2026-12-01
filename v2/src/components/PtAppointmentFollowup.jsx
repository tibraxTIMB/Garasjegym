import {useState,useRef} from 'react'
import {ptAppointmentState,cancelElapsedAppointment} from '../lib/ptAppointmentFollowup.js'
import {supabase} from '../lib/supabase.js'
export default function PtAppointmentFollowup({session,onSaved,onMessage}){
 const [open,O]=useState(false),[note,N]=useState('Timen utgjekk.'),[busy,B]=useState(false),[error,E]=useState(''),[done,D]=useState(false)
 const lock=useRef(false)
 if(done)return <p role="status">Avtalen er registrert som avlyst.</p>
 if(ptAppointmentState(session)!=='needs-closure')return null
 async function save(){if(lock.current)return;lock.current=true;B(true);E('');try{await cancelElapsedAppointment(supabase,session,note);D(true);await onSaved?.()}catch(e){E(e.message||'Kunne ikkje oppdatera avtalen.')}finally{B(false);lock.current=false}}
 return <div className="pt-appointment-followup" style={{display:'grid',gap:8,marginBlock:8}}>
 <strong>Avtalen krev avklaring</strong><small>Tidspunktet er passert. Ingen gjennomføring blir registrert automatisk.</small>
 {!open?<button type="button" className="secondary-button" onClick={()=>O(true)}>Registrer at timen utgjekk</button>:<div style={{display:'grid',gap:8}}><label>Melding ved avlysing<textarea rows="2" maxLength={1000} value={note} disabled={busy} onChange={e=>N(e.target.value)}/></label><small>Avtalen blir avlyst med historikken i behald. Kunden og eventuelle påmelde får eksisterande avlysingsvarsel i appen. Treningsplanen og WOD-resultata blir ikkje endra.</small><button type="button" className="primary-button" disabled={busy||!note.trim()} onClick={save}>{busy?'Lagrar …':'Stadfest at timen utgjekk'}</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>{O(false);E('')}}>Avbryt</button></div>}
 {onMessage&&<button type="button" className="secondary-button" disabled={busy} onClick={onMessage}>Send melding til kunden</button>}{error&&<p role="alert" className="auth-error">{error}</p>}
 </div>
}
