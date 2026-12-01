import {useEffect,useState,useRef} from 'react'
import {supabase} from '../lib/supabase.js'
import {receiptLabel,receiptRevisionState} from '../lib/ptReceipt.js'
export default function PtReceipt(props){
 return <ReceiptForRevision key={JSON.stringify([props.sessionId,props.memberId,props.revision])} {...props}/>
}
function ReceiptForRevision({sessionId,memberId,revision}){
 const [state,S]=useState({kind:'idle'}),request=useRef(0)
 useEffect(()=>{S({kind:'idle'});return()=>{request.current++}},[sessionId,memberId,revision])
 async function check(){
  const token=++request.current;S({kind:'loading'})
  try{const r=await supabase.rpc('get_pt_appointment_receipt',{p_session_id:sessionId,p_member_id:memberId})
   if(r.error)throw r.error
   if(request.current===token)S({kind:'ready',row:Array.isArray(r.data)?r.data[0]||null:null})
  }catch(e){if(request.current===token)S({kind:'error',message:e?.code==='PGRST202'?'Mottakskontroll er ikkje aktivert på serveren enno.':'Mottaksstatus kunne ikkje kontrollerast.'})}
 }
 const row=state.row,revisionState=receiptRevisionState(row,revision)
 const date=v=>v?new Date(v).toLocaleString('nn-NO',{timeZone:'Europe/Oslo',dateStyle:'short',timeStyle:'short'}):'–'
 return <div className="pt-appointment-followup" style={{display:'grid',gap:6,marginBlock:8}}><button type="button" className="secondary-button" disabled={state.kind==='loading'} onClick={check}>{state.kind==='loading'?'Kontrollerer …':'Kontroller mottaksstatus'}</button>{state.kind==='ready'&&<div role="status"><strong>{revisionState==='historical'?'Historisk mottaksstatus: '+receiptLabel(row):receiptLabel(row)}</strong>{revisionState==='historical'&&<small style={{display:'block'}}>Varselet er eldre enn siste lagra avtaleoppdatering. Gjeldande avtaleversjon er ikkje stadfesta.</small>}{revisionState==='unknown'&&<small style={{display:'block'}}>Alderen på varselet i høve avtaleversjonen kan ikkje kontrollerast.</small>}{row&&<><small style={{display:'block'}}>{row.event_kind==='cancelled'?'Avlysingsvarsel':'Endringsvarsel'} · registrert {date(row.sent_at)}</small>{row.read_at&&<small style={{display:'block'}}>Lese: {date(row.read_at)}</small>}{row.acknowledged_at&&<small style={{display:'block'}}>Stadfesta: {date(row.acknowledged_at)}</small>}</>}<small style={{display:'block'}}>Siste registrerte varsel for denne avtalen og kunden. Ikkje prov på push-levering eller oppmøte.</small></div>}{state.kind==='error'&&<small role="alert">{state.message}</small>}</div>
}
