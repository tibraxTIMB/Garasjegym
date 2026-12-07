import {useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {makeGarminEnrichmentJob} from '../lib/eisenbrueckeJob.js'
export default function GarminCloud({preview,owner,ready,onAuthorize}){
 const [status,setStatus]=useState(null),[busy,setBusy]=useState(false)
 async function run(action){
  if(busy||action==='prepare'&&!ready)return
  setBusy(true);setStatus(null)
  try{
   await onAuthorize()
   const body=action==='prepare'?{action,job:makeGarminEnrichmentJob(preview,{owner,confirmed:true})}:{action}
   const {data,error}=await supabase.functions.invoke('garasjegym-garmin-cloud',{body})
   let checked=data
   if(error&&error.context instanceof Response){try{checked=await error.context.json()}catch{/* generic fallback */}}
   if(checked?.mode!=='read-only'||checked.writes!==0)throw Error('Skykontroll utilgjengeleg')
   setStatus(checked)
  }catch{setStatus({status:'Kontroll stoppa. Ingen Garmin-data er endra.'})}finally{setBusy(false)}
 }
 return <section className="gg-werkstatt-preview"><h5>Garmin Connect · eigen konto</h5><p>Kontroller Garmin utan PC-program. Berre lesing. Ingen opplasting eller ny aktivitet.</p>
 <button type="button" disabled={busy} onClick={()=>run('probe')}>Sjekk Garmin-tilkopling</button>
 <button type="button" disabled={busy||!ready} onClick={()=>run('prepare')}>Førebu styrkedata på server</button>
 {status&&<p role="status">{status.status==='official-read-verified'?'Original Garmin-aktivitet henta. '+status.sensorRecords+' sensorregistreringar.':status.status==='cloud-candidate-verified'?'Kandidat kontrollert: '+status.activeSets+' sett, '+status.repetitions+' reps. Ingen skriving.':status.status==='activity-list-verified-pilot-missing'?'Kontakt med Garmin stadfesta. Den gamle testaktiviteten finst ikkje.':status.status==='garmin-upstream-unavailable'?'Garmin svarar med ein mellombels serverfeil. Prøv igjen seinare.':status.status==='garmin-key-rejected'?'Garmin avviser API-nøkkelen.':status.status==='garmin-rate-limited'?'Garmin avgrensar førespurnader. Prøv igjen seinare.':status.status}</p>}
 </section>
}
