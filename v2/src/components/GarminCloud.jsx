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
   if(error||data?.mode!=='read-only'||data.writes!==0)throw Error('Skykontroll utilgjengeleg')
   setStatus(data)
  }catch{setStatus({status:'Kontroll stoppa. Ingen Garmin-data er endra.'})}finally{setBusy(false)}
 }
 return <section className="gg-werkstatt-preview"><h5>EISENBRÜCKE Cloud · eigen konto</h5><p>Kontroller Garmin utan PC-program. Berre lesing. Ingen opplasting eller ny aktivitet.</p>
 <button type="button" disabled={busy} onClick={()=>run('probe')}>Kontroller Garmin-tilkopling</button>
 <button type="button" disabled={busy||!ready} onClick={()=>run('prepare')}>Førebu styrkedata på server</button>
 {status&&<p role="status">{status.status==='official-read-verified'?'Original Garmin-aktivitet henta. '+status.sensorRecords+' sensorregistreringar.':status.status==='cloud-candidate-verified'?'Kandidat kontrollert: '+status.activeSets+' sett, '+status.repetitions+' reps. Ingen skriving.':status.status}</p>}
 </section>
}
