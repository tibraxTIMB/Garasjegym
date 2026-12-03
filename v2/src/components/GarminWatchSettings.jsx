import {useEffect,useRef,useState} from 'react'
import {Watch,ShieldCheck,Copy} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
// The URL is build-controlled, not user input; never send a session to a supplied URL.
// Disabled in production builds unless an explicit reviewed flag is set.
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export const watchPanelEnabled=enabled
export default function GarminWatchSettings({memberId}){
 const [claimCode,setClaimCode]=useState('');
 const [devices,setDevices]=useState([]),[code,setCode]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null),[remaining,setRemaining]=useState(0)
 const generation=useRef(0),lock=useRef(false)
 useEffect(()=>{generation.current++;setDevices([]);setCode(null);setClaimCode('');setNotice('');setConfirm(null);setBusy(false);return()=>{generation.current++}},[memberId])
 useEffect(()=>{if(!code)return;const tick=()=>{const n=Math.max(0,Math.ceil((code.expires-Date.now())/1000));setRemaining(n);if(n===0)setCode(null)};tick();const t=setInterval(tick,1000);return()=>clearInterval(t)},[code])
 async function request(action,body={}){
  if(!enabled||!supabase||!publicKey||lock.current)return
  const seq=generation.current;lock.current=true;setBusy(true);setNotice('')
  try{
   const {data,error}=await supabase.auth.getSession()
   if(error||data?.session?.user?.id!==memberId)throw Error('Logg inn på nytt.')
   const r=await fetch(endpoint+'/member',{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action,body}),cache:'no-store',credentials:'omit',redirect:'error'})
   if(!r.ok)throw Error(r.status===503?'Klokketenesta er ikkje tilgjengeleg.':r.status===404&&action==='claimCode'?'Koden er utløpt eller brukt. Lag ny kode på klokka.':'Tilkoplinga kunne ikkje stadfestast.')
   const value=await r.json();if(seq!==generation.current)return
   if(action==='claimCode'){if(value.claimed!==true)throw Error('Paring ikkje stadfesta.');setClaimCode('');setNotice('Klokka er registrert. Gå tilbake til klokka for å fullføra tilkoplinga.');}
   else if(action==='enroll'){if(typeof value.code!=='string'||value.code.length!==43||value.expiresInSeconds!==600)throw Error('Ugyldig kode.');setCode({value:value.code,expires:Date.now()+600000});setRemaining(600);setNotice('Eingongskode klar.')}
   else if(action==='devices'){if(!Array.isArray(value.devices))throw Error('Ugyldig svar.');setDevices(value.devices)}
   else if(action==='revokeDevice'){if(value.revoked!==true)throw Error('Sperringa er ikkje stadfesta.');setDevices(old=>old.map(d=>d.deviceId===body.deviceId?{...d,revoked:true}:d));setConfirm(null);setNotice('Klokka er sperra.')}
  }catch(e){if(seq===generation.current)setNotice(e.message||'Tilkopling feila.')}finally{lock.current=false;if(seq===generation.current)setBusy(false)}
 }
 if(!enabled)return null
 return <section className="engine-section"><div className="training-heading"><div><span className="section-kicker">GARASJEGYM · GARMIN</span><h3><Watch size={22}/> Klokka di</h3><p>Kople treningsklokka til din eigen medlemskonto.</p><small>Hent individuelle økter, tren på klokka og synkroniser resultat til treningsloggen. Ved nettbrot blir resultata liggjande lokalt til dei er stadfesta lagra.</small></div></div><div className="content-card"><h4>Kople til frå klokka</h4><p>Opne GarasjeGym på klokka og vel Kople til GG. Skriv inn dei tre kodegruppene her.</p><label>Kode frå klokka<input autoComplete="off" spellCheck={false} value={claimCode} maxLength={14} onChange={e=>setClaimCode(e.target.value.toUpperCase().replace(/[^0-9A-F -]/g,''))} placeholder="0000 0000 0000"/></label><button type="button" className="primary-button" disabled={busy||!/^[A-F0-9]{12}$/.test(claimCode.replace(/[ -]/g,''))} onClick={()=>request('claimCode',{code:claimCode})}>Stadfest klokke</button></div><button type="button" className="secondary-button" disabled={busy} onClick={()=>request('enroll')}>Eldre klokkeversjon: lag eingongskode</button>{code&&<div className="content-card"><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} att</strong><p>Opne Connect IQ → GarasjeGym → Innstillingar. Legg inn eingongskoden. Serveradressa er førehandsutfylt i nyare klokkeversjonar; bruk adressa nedanfor dersom ho manglar.</p><label>Bridge URL<input readOnly value={endpoint}/></label><label>Pair code<input readOnly autoComplete="off" value={code.value}/></label><button type="button" className="secondary-button" onClick={async()=>{try{await navigator.clipboard.writeText(code.value);setNotice('Kode kopiert.')}catch{setNotice('Kopier frå kodefeltet.')}}}><Copy size={16}/> Kopier kode</button><button type="button" className="text-button" onClick={()=>setCode(null)}>Skjul kode</button></div>}<button type="button" className="secondary-button" disabled={busy} onClick={()=>request('devices')}>Vis tilkopla klokker</button>{devices.map(d=><div className="content-card" key={d.deviceId}><strong><ShieldCheck size={16}/> Klokke · {d.deviceId.slice(0,8)}</strong><small>{d.revoked?'Sperra':d.expired?'Utløpt':'Registrert'}</small>{!d.revoked&&!d.expired&&(confirm===d.deviceId?<><p>Sperre denne klokka? Ho kan ikkje lenger henta eller senda økter.</p><button type="button" disabled={busy} onClick={()=>request('revokeDevice',{deviceId:d.deviceId})}>Stadfest sperring</button><button type="button" onClick={()=>setConfirm(null)}>Avbryt</button></>:<button type="button" onClick={()=>setConfirm(d.deviceId)}>Sperr klokke</button>)}</div>)}{notice&&<p role="status">{notice}</p>}</section>
}
