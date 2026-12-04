import {useState} from 'react'
import {saveExchange} from '../lib/werkstattExchange.js'
import GarminCloud from './GarminCloud.jsx'
import GarminPreflight from './GarminPreflight.jsx'
import {makeGarminEnrichmentJob,callLocalGarminBridge,prepareLocalFit} from '../lib/eisenbrueckeJob.js'
export default function GarminEnrichment({preview,owner,start,timer,approved,own,busy,onAuthorize}){
 const [pollJob,setPollJob]=useState(null)
 const [code,setCode]=useState(''),[step,setStep]=useState(null),[job,setJob]=useState(null),[assign,setAssign]=useState({}),[times,setTimes]=useState({}),[order,setOrder]=useState([]),[confirmed,setConfirmed]=useState(false),[reviewedAssignments,setReviewedAssignments]=useState(null),[working,setWorking]=useState(false),[error,setError]=useState('')
 const ready=approved&&own&&!busy&&!working&&preview?.rows?.length>0&&!preview.rows.some(r=>r.problem)
 const clear=()=>{setPollJob(null);setStep(null);setJob(null);setAssign({});setTimes({});setOrder([]);setConfirmed(false);setReviewedAssignments(null);setError('')}
 async function invoke(body){
  if(!ready)return
  setWorking(true);setError('')
  try{await onAuthorize();const result=await callLocalGarminBridge(code,body);setStep(result);return result}
  catch(e){setError(e.message);return null}finally{setWorking(false)}
 }
 async function find(){
  clear()
  try{const j=makeGarminEnrichmentJob(preview,{owner,confirmed:own&&approved,startIso:start?new Date(start).toISOString():null,timerSeconds:timer});setJob(j);setOrder(j.sets.map(s=>s.setId));await invoke({job:j})}catch(e){setError(e.message)}
 }
 async function savePilotJob(){
  if(!ready)return
  setWorking(true);setError('')
  try{
   const j=makeGarminEnrichmentJob(preview,{owner,confirmed:own&&approved})
   if(j.identitySource!=='watch'||j.sets.some(s=>!Number.isInteger(s.timing?.offset_seconds)||!Number.isInteger(s.timing?.duration_seconds)||s.timing.offset_seconds<0||s.timing.duration_seconds<1))throw Error('Pilotjobb krev målte start- og sluttider frå klokka.')
   await onAuthorize()
   saveExchange('garasjegym-'+j.logId+'-pilot.json',new TextEncoder().encode(JSON.stringify(j,null,2)),'application/json')
  }catch(e){setError(e.message)}finally{setWorking(false)}
 }
 async function prepareCandidate(){
  clear();setWorking(true)
  try{
   const j=makeGarminEnrichmentJob(preview,{owner,confirmed:own&&approved})
   await onAuthorize()
   const r=await prepareLocalFit(code,j)
   if(r.status!=='local-review-required'){setStep(r);return}
   saveExchange('garasjegym-'+j.logId+'-review.fit',r.bytes,'application/octet-stream')
   setStep({status:'fit-local-ready',activityId:r.activityId,report:r.report})
  }catch(e){setError(e.message)}finally{setWorking(false)}
 }
 function preparePoll(){
  clear()
  try{const j=makeGarminEnrichmentJob(preview,{owner,confirmed:own&&approved});if(j.identitySource!=='watch')throw Error('Automatisk kontroll krev eksakt starttid frå klokka.');setPollJob(j)}catch(e){setError(e.message)}
 }
 const active=step?.status==='review-slots'?step.slots.filter(s=>s.timing.setType==='ACTIVE'):[]
 const empty=step?.status==='review-slots'&&step.slots.length===0
 const assignments=empty?order.map(setId=>({setId,offsetSeconds:times[setId]?.offset==null||times[setId]?.offset===''?null:Number(times[setId].offset),durationSeconds:times[setId]?.duration==null||times[setId]?.duration===''?null:Number(times[setId].duration),timingConfirmed:confirmed})):active.map(s=>({slot:s.slot,setId:assign[s.slot]}))
 const allAssigned=job&&assignments.length===job.sets.length&&new Set(assignments.map(a=>a.setId)).size===job.sets.length&&assignments.every(a=>job.sets.some(s=>s.setId===a.setId))&&(!empty||assignments.every(a=>Number.isInteger(a.offsetSeconds)&&a.offsetSeconds>=0&&Number.isInteger(a.durationSeconds)&&a.durationSeconds>0))
 const setName=id=>{const s=job?.sets.find(s=>s.setId===id);return s?s.exercise+' · sett '+s.number+' · '+s.reps+' reps · '+(s.kg??'ukjend')+' kg':id}
 const messages={'not-found':'Ingen sikker Garmin-aktivitet funnen. Vent på synkronisering eller kontroller starttid.',ambiguous:'Fleire Garmin-aktivitetar kan passa. Ingen er endra.','needs-strength-type':'Aktiviteten er ikkje registrert som styrketrening i Garmin. Kontroller aktivitetstypen i Garmin Connect.','activity-changed':'Aktiviteten er endra sidan kontroll. Hent på nytt.','conflict':'Aktiviteten eller GG-økta har ei anna kopling. Ingen ny skriving.','changed-result-review':'GG-resultatet er endra etter tidlegare kopling. Krev separat kontroll.','uncertain-or-edited':'Tidlegare skriving eller manuell endring må avklarast. Ingen automatisk ny skriving.','pilot-safety-blocked':'Pilotoppdateringa vart stoppa: offisiell aktivitet, målte setttider eller original FIT-sikkerheitskopi kunne ikkje stadfestast. Ingen skriving.','write-uncertain':'Garmin-svaret er usikkert. Finn aktiviteten på nytt; brua les utan å gjenta skriving.','verification-failed':'Etterkontrollen avdekte avvik. Originalsett er sikra lokalt; ingen automatisk ny skriving.','verified':'Garmin-sett og registrert pulsdataserie er kontrollerte. Same aktivitets-ID er bevart.','verified-existing':'Aktiviteten var allereie oppdatert og bestod ny kontroll.'}
 return <section className="gg-werkstatt-preview"><h5>EISENBRÜCKE · eksisterande Garmin-aktivitet (pilot)</h5><p>Oppdater same aktivitet, utan ny FIT-import. Lokal bru må køyra på denne PC-en. Ingen Garmin-passord i GarasjeGym. Uoffisiell integrasjon, berre etter uttrykkeleg kontroll. Skriving krev også offisiell lesetilgang, målte setttider og lokal sikkerheitskopi av original FIT.</p>
 {import.meta.env.VITE_GG_GARMIN_CLOUD_ENABLED==='true'&&<GarminCloud preview={preview} owner={owner} ready={ready} onAuthorize={onAuthorize}/>}
 <details><summary>Lokal tilkopling</summary><p>GG-brukar-ID: <code>{owner}</code></p><label>Tilkoplingskode frå lokal bru<input type="password" autoComplete="off" value={code} onChange={e=>{setCode(e.target.value);clear()}} disabled={working}/></label></details>
 <button type="button" disabled={!ready||!/^[a-f0-9]{64}$/.test(code)} onClick={find}>{working?'Kontrollerer …':'Finn eksisterande Garmin-aktivitet'}</button>
 <button type="button" disabled={!ready||! /^[a-f0-9]{64}$/.test(code)} onClick={preparePoll}>Vent på klokka</button>
 <button type="button" disabled={!ready||!/^[a-f0-9]{64}$/.test(code)} onClick={prepareCandidate}>Hent original og førebu FIT lokalt</button>
 <button type="button" disabled={!ready} onClick={savePilotJob}>Lagre lokal pilotjobb</button>
 <p>Bruk den offisielle, lokale Personal API-lesebrua. Kandidaten har same starttid som originalen og skal berre kontrollerast, ikkje importerast som ein ny aktivitet. Ingen automatisk skriving.</p>
 {step?.status==='fit-local-ready'&&<p role="status">Lokal kontrollfil klar: {step.report.activeSets} aktive sett, {step.report.restSets} kvileintervall. Originaldata bevarte. Ingen opplasting.</p>}
 {pollJob&&ready&&<GarminPreflight code={code} job={pollJob} onAuthorize={onAuthorize}/>}
 {error&&<p role="alert">{error}</p>}
 {step?.activityId&&<p><a href={'https://connect.garmin.com/modern/activity/'+encodeURIComponent(step.activityId)} target="_blank" rel="noreferrer">Opne den matcha Garmin-aktiviteten</a></p>}
 {step?.status==='review-slots'&&job&&<><p>{active.length} native aktive sett · {job.sets.length} GG-sett.</p>
 {empty?<><p>Garmin har ingen native setttider. Oppgje berre faktiske målte setttider i kronologisk rekkjefølgje. Ikkje estimer dersom dei er ukjende.</p>{order.map((setId,i)=><div key={setId}><strong>{setName(setId)}</strong><button type="button" disabled={working||i===0} onClick={()=>{setOrder(old=>{const a=[...old];[a[i-1],a[i]]=[a[i],a[i-1]];return a});setConfirmed(false)}}>Flytt opp</button><label>Startoffset (sekund)<input type="number" min="0" value={times[setId]?.offset??''} onChange={e=>{setTimes(old=>({...old,[setId]:{...old[setId],offset:e.target.value}}));setConfirmed(false)}}/></label><label>Faktisk varigheit (sekund)<input type="number" min="1" value={times[setId]?.duration??''} onChange={e=>{setTimes(old=>({...old,[setId]:{...old[setId],duration:e.target.value}}));setConfirmed(false)}}/></label></div>)}</>:active.length===job.sets.length?active.map(s=><label key={s.slot}>{s.timing.startTime} · {s.timing.duration} s<select value={assign[s.slot]??''} disabled={working} onChange={e=>{setAssign(old=>({...old,[s.slot]:e.target.value}));setConfirmed(false)}}><option value="">Vel faktisk sett</option>{job.sets.map(x=><option key={x.setId} value={x.setId}>{setName(x.setId)}</option>)}</select></label>):<p>Settal samsvarar ikkje. Ingen automatisk overskriving.</p>}
 <label><input type="checkbox" checked={confirmed} disabled={!allAssigned&& !empty||working} onChange={e=>setConfirmed(e.target.checked)}/>Eg stadfestar faktisk rekkjefølgje og tid for alle setta, og at ukjend vekt ikkje er ei måling.</label>
 <button type="button" disabled={!ready||!confirmed||!allAssigned} onClick={async()=>{const r=await invoke({job,assignments});if(r){setReviewedAssignments(assignments);setConfirmed(false)}}}>Kontroller endringsforslag</button></>}
 {step?.status==='preview'&&<><p>{step.automatic?'Settrekkjefølgje og tider henta direkte frå klokka. Ingen manuell registrering.':'Kontrollert forslag for same aktivitet.'} Alle eksisterande kvileintervall og sensorregistreringar skal bevarast.</p><ol>{step.sets.map((s,i)=><li key={i}>{s.timing.setType} · {s.exercises.map(e=>e.name||e.category).join(', ')} · {s.reps??'–'} reps · {s.weight==null?'ukjend':s.weight/1000+' kg'} · {s.timing.duration} s</li>)}</ol><label><input type="checkbox" checked={confirmed} disabled={working} onChange={e=>setConfirmed(e.target.checked)}/>Eg godkjenner akkurat dette endringsforslaget på eksisterande Garmin-aktivitet.</label><button type="button" disabled={!ready||!confirmed||(!step.automatic&&!reviewedAssignments)} onClick={()=>invoke({job,...(step.automatic?{}:{assignments:reviewedAssignments}),approvedFingerprint:step.approval})}>Oppdater og verifiser Garmin</button></>}
 {messages[step?.status]&&<p role="status">{messages[step.status]}</p>}
 </section>
}
