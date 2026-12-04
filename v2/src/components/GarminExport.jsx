import {useEffect,useMemo,useState} from 'react'
import GarminEnrichment from './GarminEnrichment.jsx'
import {supabase} from '../lib/supabase.js'
import {applyConfirmedVariant,canSaveDefault,checkedFitPair,variantKey,isStrengthMapping,loadGarminApprovals,saveGarminApproval,removeGarminApproval} from '../lib/eisenbruecke.js'
import {fitExerciseOptions,fitPreview,encodeStrengthFit} from '../lib/exportwerkFit.js'
import {saveExchange} from '../lib/werkstattExchange.js'
export default function GarminExport({data,approved,busy,onAuthorize,owner}){
 const [id,setId]=useState(''),[start,setStart]=useState(''),[elapsed,setElapsed]=useState(''),[timer,setTimer]=useState(''),[confirmed,setConfirmed]=useState(false),[own,setOwn]=useState(false),[skip,setSkip]=useState(false),[mappings,setMappings]=useState({}),[times,setTimes]=useState({}),[showTimes,setShowTimes]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useState('')
 const [approvals,setApprovals]=useState([]),[mappingError,setMappingError]=useState(''),[mappingBusy,setMappingBusy]=useState(false),[mappingReady,setMappingReady]=useState(false),[editSet,setEditSet]=useState(null),[draft,setDraft]=useState(['','']),[remember,setRemember]=useState('session'),[verified,setVerified]=useState(false),[allSets,setAllSets]=useState(false)
 const records=data.records,options=useMemo(fitExerciseOptions,[])
 useEffect(()=>{let alive=true;setMappingReady(false);setApprovals([]);setMappingError('');loadGarminApprovals(supabase,owner).then(rows=>{if(alive){setApprovals(rows);setMappingReady(true)}}).catch(()=>{if(alive)setMappingError('Faste koplingar kunne ikkje hentast. Ingen nye FIT-filer før tilgangen er kontrollert.')});return()=>{alive=false}},[owner])
 let preview=null,error=''
 if(id)try{preview=fitPreview(records,id,mappings,approvals)}catch(e){error=e.message}
 const clear=()=>{setConfirmed(false);setMessage('')}
 function select(id){setId(id);setStart('');setElapsed('');setTimer('');setMappings({});setEditSet(null);setDraft(['','']);setRemember('session');setVerified(false);setAllSets(false);setTimes({});setOwn(false);setSkip(false);clear()}
 const editing=preview?.rows.find(r=>r.id===editSet)
 const choice=checkedFitPair(draft)
 const savedOptions=editing?.exerciseId?approvals.filter(a=>a.exercise_id===editing.exerciseId&&a.profile_version==='21.217.0'&&a.equipment===editing.catalogue?.equipment).map(a=>[a.fit_category,a.fit_subtype]):[]
 const suggestions=[...new Map([...(editing?.catalogue?.candidates||[]),...savedOptions].map(p=>[variantKey(p),p])).values()]
 const beginMapping=row=>{setEditSet(row.id);setDraft(row.mapping?[row.mapping.category,row.mapping.subtype]:['','']);setRemember('session');setVerified(false);setAllSets(false);clear()}
 async function applyMapping(){
  if(!editing||!choice||!verified||!isStrengthMapping(editing.catalogue,choice)||!mappingReady||mappingBusy||working||busy||!approved)return
  const row=editing, pair=[...draft],mode=remember;setMappingBusy(true);setMappingError('')
  try{const next=applyConfirmedVariant(mappings,preview.rows,row,pair,{allSets,confirmed:true});await onAuthorize();if(mode!=='session'){const saved=await saveGarminApproval(supabase,owner,row.exerciseRecord,pair,{asDefault:mode==='default',confirmed:true});setApprovals(old=>[...old.filter(a=>!(a.exercise_id===saved.exercise_id&&a.variant_key===saved.variant_key)),saved])}
   setMappings(next);setEditSet(null);setVerified(false);clear();setMessage(mode==='session'?'Kopling stadfesta for dette settet.':'Kopling lagra på kontoen.')
  }catch(e){setMappingError(e.message||'Koplinga kunne ikkje lagrast.')}finally{setMappingBusy(false)}
 }
 async function forget(a){if(mappingBusy||working||busy||!approved)return;setMappingBusy(true);setMappingError('');try{await onAuthorize();await removeGarminApproval(supabase,owner,a.exercise_id,a.variant_key);setApprovals(old=>old.filter(r=>r.exercise_id!==a.exercise_id||r.variant_key!==a.variant_key));setMappings({});setEditSet(null);clear()}catch(e){setMappingError(e.message||'Kunne ikkje fjerna koplinga.')}finally{setMappingBusy(false)}}
 const invalid=preview?.rows.filter(r=>r.problem).length||0
 async function download(){
  if(!approved||busy||working||mappingBusy||!mappingReady||!confirmed||!own||!preview)return
  setWorking(true);setMessage('')
  try{
   await onAuthorize()
   const input=new Date(start)
   if(!Number.isFinite(input.getTime())||start.slice(0,10)!==preview.log.workout_date)throw Error('Startdato må samsvara med økta.')
   const bytes=encodeStrengthFit(preview,{startIso:input.toISOString(),elapsed,timer,individualConfirmed:own,confirmed,skipInvalid:skip,timings:showTimes?times:{}})
   saveExchange('garasjegym-'+preview.log.workout_date+'-'+preview.log.id+'.fit',bytes,'application/octet-stream')
   setMessage('FIT bestod intern SDK-dekoding. Importer manuelt i Garmin Connect. Visning av sett må kontrollerast der.')
  }catch(e){setMessage(e.message||'FIT-eksport feila.')}finally{setWorking(false)}
 }
 return <section className="gg-werkstatt-preview"><h4>Garmin FIT · éi styrkeaktivitet</h4><p>Vel ei eiga økt. Filformatet blir koda og dekoda med Garmin sin offisielle SDK. Garmin Connect kan tolka sett annleis; ingen direkte synkronisering. Ikkje eksporter lagresultat som personlege resultat.</p><label>Økt<select value={id} disabled={working||busy||mappingBusy} onChange={e=>select(e.target.value)}><option value="">Vel økt</option>{records.logs.map(l=><option key={l.id} value={l.id}>{l.workout_date} · {l.title}</option>)}</select></label>{error&&<p role="alert">{error}</p>}{preview&&<>
 <p>{preview.rows.length} registrerte sett · {invalid} avvik. {preview.elapsed?'Registrert medgått tid: '+preview.elapsed+' s. Stadfest sjølv kva tid Garmin skal få.':''}</p>
 <div className="gg-werkstatt-toolbar"><label>Start (lokal tid på eininga)<input type="datetime-local" disabled={working} value={start} onChange={e=>{setStart(e.target.value);clear()}}/></label><label>Medgått tid (sek)<input type="number" min="1" max="86400" value={elapsed} disabled={working} onChange={e=>{setElapsed(e.target.value);clear()}}/></label><label>Aktiv timertid (sek)<input type="number" min="1" max="86400" value={timer} disabled={working} onChange={e=>{setTimer(e.target.value);clear()}}/></label></div>
 <p>Vel faktiske eller uttrykkeleg stadfesta omtrentlege økttider. Ukjend setttid blir ikkje oppdikta. Vekt i FIT har oppløysing 1/16 kg.</p>
 <section aria-label="EISENBRÜCKE øvingskoplingar"><h5>EISENBRÜCKE · Garmin-øvingskoplingar</h5><p>Eksakte oppslag brukar GG-øvings-ID. Tilnærma eller utstyrsavhengige variantar må stadfestast. Faste koplingar blir lagra på kontoen, ikkje berre i nettlesaren.</p>
 {mappingError&&<p role="alert">{mappingError}</p>}{!mappingReady&&!mappingError&&<p>Hentar koplingar …</p>}
 {editing&&<div className="gg-werkstatt-toolbar"><strong>{editing.exercise} · sett {editing.number}</strong><small>{editing.catalogue?.equipment||'Ukjent utstyr'}</small>
 {!editing.catalogue?<p>Øvings-ID og namn må kontrollerast i originaløkta før kopling.</p>:<>
 {suggestions.length>0&&<div>{suggestions.map(p=><button type="button" key={variantKey(p)} disabled={mappingBusy} onClick={()=>{setDraft(p);setVerified(false);setRemember('session')}}>{p[1]}</button>)}</div>}
 <label>Garmin-kategori<select value={draft[0]} disabled={mappingBusy} onChange={e=>{setDraft([e.target.value,'']);setVerified(false);setRemember('session')}}><option value="">Vel kategori</option>{options.map(o=><option key={o.category}>{o.category}</option>)}</select></label>
 <label>Garmin-øving<select value={draft[1]} disabled={mappingBusy||!draft[0]} onChange={e=>{setDraft([draft[0],e.target.value]);setVerified(false);setRemember('session')}}><option value="">Vel øving</option>{(options.find(o=>o.category===draft[0])?.exercises||[]).map(n=><option key={n}>{n}</option>)}</select></label>
 <label>Hugs kopling<select value={remember} disabled={mappingBusy||!editing.exerciseId} onChange={e=>{setRemember(e.target.value);setVerified(false)}}><option value="session">Berre dette settet</option><option value="variant">Hugs som valbar variant</option>{canSaveDefault(editing.catalogue)&&editing.catalogue.candidates.some(p=>variantKey(p)===variantKey(draft))&&<option value="default">Fast godkjend tilnærming for denne GG-øvinga</option>}</select></label>
 <label><input type="checkbox" checked={allSets} disabled={mappingBusy} onChange={e=>{setAllSets(e.target.checked);setVerified(false)}}/>Same faktiske Garmin-variant for alle setta i denne øvingsbolken</label>
 <label><input type="checkbox" checked={verified} disabled={mappingBusy||!choice} onChange={e=>setVerified(e.target.checked)}/>Eg stadfestar at den valde Garmin-øvinga representerer det eg faktisk gjorde. Ei tilnærming endrar ikkje GG-øvinga.</label>
 <button type="button" className="primary-button" disabled={!approved||!mappingReady||mappingBusy||working||busy||!verified||!isStrengthMapping(editing.catalogue,choice)} onClick={applyMapping}>Stadfest kopling</button></>}
 <button type="button" disabled={mappingBusy} onClick={()=>setEditSet(null)}>Avbryt</button></div>}
 <details><summary>Lagrede koplingar ({approvals.length})</summary>{approvals.map(a=><div key={a.exercise_id+':'+a.variant_key}><span>{records.exercises.find(e=>e.exercise_id===a.exercise_id)?.exercise_name||a.exercise_id} · {a.fit_subtype}{a.variant_key==='default'?' · fast tilnærming':''}</span> <button type="button" disabled={!approved||mappingBusy||working||busy} onClick={()=>forget(a)}>Fjern</button></div>)}</details></section>
 <label><input type="checkbox" checked={showTimes} disabled={working} onChange={e=>{setShowTimes(e.target.checked);clear()}}/>Eg kjenner nøyaktig startoffset og varigheit for enkelte sett</label>
 <div className="gg-werkstatt-table-wrap"><table><thead><tr><th>Øving / sett</th><th>Reps</th><th>Kg</th><th>Garmin</th>{showTimes&&<><th>Start sek</th><th>Varigheit sek</th></>}</tr></thead><tbody>{preview.rows.map(r=><tr key={r.id}><td>{r.exercise} · {r.number}</td><td>{r.reps??'–'}</td><td>{r.kg??'–'}</td><td>{r.problem||r.mapping?.subtype}{r.catalogue&&<button type="button" disabled={!mappingReady||mappingBusy||working||busy} onClick={()=>beginMapping(r)}>{r.mapping?'Endra kopling':'Vel kopling'}</button>}</td>{showTimes&&<><td><input type="number" min="0" aria-label={'Start '+r.exercise+' '+r.number} disabled={working||!!r.problem} value={times[r.id]?.offset??''} onChange={e=>{setTimes(t=>({...t,[r.id]:{duration:t[r.id]?.duration??'',offset:e.target.value}}));clear()}}/></td><td><input type="number" min="1" aria-label={'Varigheit '+r.exercise+' '+r.number} disabled={working||!!r.problem} value={times[r.id]?.duration??''} onChange={e=>{setTimes(t=>({...t,[r.id]:{offset:t[r.id]?.offset??'',duration:e.target.value}}));clear()}}/></td></>}</tr>)}</tbody></table></div>
 {invalid>0&&<label><input type="checkbox" checked={skip} disabled={working} onChange={e=>{setSkip(e.target.checked);clear()}}/>Eg godkjenner at {invalid} sett med avvik blir utelatne. CSV/Excel beheld originaldata.</label>}
 <label><input type="checkbox" checked={own} disabled={working} onChange={e=>{setOwn(e.target.checked);clear()}}/>Eg stadfestar at dette er mi eiga individuelle styrkeøkt.</label>
 <label><input type="checkbox" checked={confirmed} disabled={working} onChange={e=>setConfirmed(e.target.checked)}/>Eg har kontrollert øvingskodar, reps, vekter og tidsdata.</label>
 <button type="button" className="primary-button" disabled={!approved||busy||working||mappingBusy||!mappingReady||!confirmed||!own||!start||!elapsed||!timer||!preview.rows.some(r=>!r.problem)||invalid>0&&!skip} onClick={download}>Last ned Garmin FIT</button>
 <GarminEnrichment key={JSON.stringify([owner,id,start,timer,preview.log.fit_evidence,preview.rows.map(r=>[r.id,r.exerciseId,r.mapping,r.problem,r.reps,r.kg,r.timing])])} preview={preview} owner={owner} start={start} timer={timer} approved={approved&&mappingReady} own={own} busy={busy||working||mappingBusy} onAuthorize={onAuthorize}/>
 </>}{message&&<p role="status">{message}</p>}<a href="https://connect.garmin.com/modern/import-data" target="_blank" rel="noreferrer">Garmin Connect · manuell import</a></section>
}
