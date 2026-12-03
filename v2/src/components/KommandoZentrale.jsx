import {useState,useEffect,useRef} from 'react'
import {Watch,HeartPulse,SlidersHorizontal,RefreshCw} from 'lucide-react'
import GarminWatchSettings,{watchPanelEnabled} from './GarminWatchSettings.jsx'
import HeartRateSettings from './HeartRateSettings.jsx'
import {supabase} from '../lib/supabase.js'
import './kommando-zentrale.css'
const defaults={accent:'orange',largeTimer:true,ring:true,showPulse:true,showNext:true,showGraph:true,highContrast:false,pageProfile:'local'}
const profiles={performance:{...defaults,pageProfile:'performance'},focus:{...defaults,showPulse:false,showNext:false,showGraph:false,highContrast:true,pageProfile:'focus'},coach:{...defaults,largeTimer:false,highContrast:true,pageProfile:'complete'}}
const colors={orange:'#ffaa00',blue:'#00aaff',white:'#ffffff',red:'#ffaa00'}
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch/member'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export default function KommandoZentrale({memberId,initialSection='design'}){
 const [section,setSection]=useState(initialSection),[design,setDesign]=useState(defaults),[revision,setRevision]=useState(0),[devices,setDevices]=useState([]),[loaded,setLoaded]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[device,setDevice]=useState(''),[dirty,setDirty]=useState(false)
 const lock=useRef(false),alive=useRef(true)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 useEffect(()=>{if(watchPanelEnabled&&section==='design'&&!loaded&&!lock.current)request('designGet',{deviceId:device||null})},[section,device])
 function editDesign(next){setDesign(next);setDirty(true)}
 async function request(action,body={}){
  if(lock.current||!watchPanelEnabled||!publicKey)return
  lock.current=true;setBusy(true);setNotice('')
  try{
   const {data,error}=await supabase.auth.getSession()
   if(error||data?.session?.user?.id!==memberId)throw Error('Logg inn på nytt.')
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action,body}),cache:'no-store',credentials:'omit',redirect:'error'})
   if(!r.ok)throw Error('Designsynkronisering er ikkje tilgjengeleg. Ingen endring stadfesta.')
   const result=await r.json()
   if(!alive.current)return
   if(!Number.isSafeInteger(result.revision)||result.revision<0||!Array.isArray(result.devices))throw Error('Ugyldig svar frå klokketenesta.')
   setRevision(result.revision);setDevices(result.devices);setDesign({...defaults,...(result.design||{}),...(result.design?.accent==='red'?{accent:'orange'}:{})});setLoaded(true);setDirty(false)
   setNotice(action==='designSet'?'Lagra i GG. Ventar på stadfesting frå klokka.':'Status henta.')
  }catch(e){if(alive.current)setNotice(e.message)}finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 return <section className="engine-section kz">
 <div className="hub-tabs" role="group" aria-label="Kommando Zentrale">{[['design','Design',SlidersHorizontal],['devices','Klokke',Watch],['pulse','Puls',HeartPulse]].map(([id,label,Icon])=><button type="button" key={id} className={section===id?'selected':''} aria-pressed={section===id} onClick={()=>setSection(id)}><Icon size={16}/> {label}</button>)}</div>
 {section==='design'&&<><div className="hub-tabs" role="group" aria-label="Designprofil">{[['performance','Performance'],['focus','Fokus'],['coach','Trenar']].map(([id,label])=><button key={id} type="button" disabled={busy} onClick={()=>editDesign({...profiles[id]})}>{label}</button>)}</div><div className="kz-preview"><svg viewBox="0 0 260 260" role="img" aria-label="Illustrert timerførehandsvisning"><circle cx="130" cy="130" r="126" fill="#333"/><circle cx="130" cy="130" r="119" fill="#050505"/>{design.ring&&<><circle cx="130" cy="130" r="105" fill="none" stroke="#333" strokeWidth="5"/><circle cx="130" cy="130" r="105" fill="none" stroke={colors[design.accent]} strokeWidth="5" strokeDasharray="440 660" transform="rotate(-90 130 130)"/></>}<g textAnchor="middle" fontFamily="sans-serif"><text x="130" y="53" fill={colors[design.accent]} fontSize="13">INTERVALL 1/6</text><text x="130" y="119" fill="white" fontWeight="bold" fontSize={design.largeTimer?52:38}>00:21</text><text x="130" y="150" fill="white" fontSize="18">Jump rope</text><text x="130" y="171" fill={colors[design.accent]} fontSize="12">20 s</text>{design.showPulse&&<text x="130" y="190" fill="white" fontSize="14">142 bpm</text>}{design.showNext&&<text x="130" y="207" fill={design.highContrast?'white':'#bbb'} fontSize="11">Neste: Kvile</text>}</g></svg><small>Illustrasjon – faktisk skriftstorleik er avgrensa av klokka.</small></div>
 <label>Aksentfarge<select value={design.accent} disabled={busy} onChange={e=>editDesign({...design,accent:e.target.value})}>{Object.keys(colors).filter(c=>c!=='red').map(c=><option key={c} value={c}>{{orange:'Oransje',blue:'Blå',white:'Kvit',red:'Raud'}[c]}</option>)}</select></label>
 { [['largeTimer','Store timertal'],['ring','Framdriftsring'],['showPulse','Puls i timer'],['showNext','Neste øving'],['showGraph','Pulsgraf'],['highContrast','Ekstra kontrast']].map(([id,label])=><label className="kz-toggle" key={id}><span>{label}</span><input type="checkbox" checked={design[id]} disabled={busy} onChange={e=>editDesign({...design,[id]:e.target.checked})}/></label>)}
 <label>Treningsdatasider<select value={design.pageProfile} disabled={busy} onChange={e=>editDesign({...design,pageProfile:e.target.value})}><option value="local">Lokalt val på klokka</option><option value="performance">Performance · øvingar, puls, framdrift</option><option value="focus">Fokus · øvingar og framdrift</option><option value="complete">Alle datasider</option></select></label><small>Timeren er alltid tilgjengeleg. Menyvalet på klokka viser til GG når ein sentral profil er aktiv.</small>
 <button type="button" className="secondary-button" disabled={busy} onClick={()=>editDesign({...defaults})}>Standarddesign</button>
 {watchPanelEnabled?<><label>Gjeld klokke<select value={device} disabled={busy||dirty} onChange={e=>{setDevice(e.target.value);setLoaded(false)}}><option value="">Alle klokker (erstattar individuelle val)</option>{devices.map(d=><option key={d.deviceId} value={d.deviceId}>Klokke {d.deviceId.slice(0,8)}</option>)}</select></label><button type="button" className="secondary-button" disabled={busy} onClick={()=>request('designGet',{deviceId:device||null})}><RefreshCw size={16}/> Hent design og status</button><button type="button" className="primary-button" disabled={busy||!loaded} onClick={()=>request('designSet',{design,expectedRevision:revision,deviceId:device||null})}>Lagre og synkroniser</button>{loaded&&<><small>Designversjon {revision||'standard'}{dirty?' · ulag­ra endringar':''}</small><small>Energisparing på klokka kan skjula ringen. Raudt er reservert for åtvaringar.</small>{devices.map(d=><small key={d.deviceId}>Klokke {d.deviceId.slice(0,8)} · {d.targetRevision>0&&d.appliedRevision===d.targetRevision?'Stadfesta på klokka':'Ikkje stadfesta'}</small>)}</>}</>:<small>Klokketenesta er ikkje aktivert. Førehandsvisning utan synkronisering.</small>}{notice&&<p role="status">{notice}</p>}</>}
 {section==='devices'&&(watchPanelEnabled?<GarminWatchSettings memberId={memberId}/>:<p>Klokketenesta er ikkje aktivert i dette bygget.</p>)}
 {section==='pulse'&&<><div className="content-card"><strong>Garmin som pulssensor</strong><p>Start Send puls / Broadcast Heart Rate på klokka. Vel deretter Bluetooth-sensor nedanfor. Bruk Chrome på Android. Puls er frivillig; deling og lagring følgjer personvernvala.</p></div><HeartRateSettings/></>}
 </section>
}
