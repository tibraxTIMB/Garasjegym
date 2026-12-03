import {useEffect,useRef,useState} from 'react'
import {Watch,ShieldCheck,Copy,RefreshCw} from 'lucide-react'
import './garmin-watch-settings.css'
import {supabase} from '../lib/supabase.js'
// The URL is build-controlled, not user input; never send a session to a supplied URL.
// Disabled in production builds unless an explicit reviewed flag is set.
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export const watchPanelEnabled=enabled
export default function GarminWatchSettings({memberId}){
 const [claimCode,setClaimCode]=useState('');
 const [devices,setDevices]=useState([]),[code,setCode]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null),[remaining,setRemaining]=useState(0),[loaded,setLoaded]=useState(false),[pairOpen,setPairOpen]=useState(false),[historyOpen,setHistoryOpen]=useState(false),[refresh,setRefresh]=useState(0),[checkedAt,setCheckedAt]=useState(0)
 const generation=useRef(0),lock=useRef(false)
 useEffect(()=>{generation.current++;setDevices([]);setCode(null);setNotice('');setConfirm(null);setLoaded(false);setPairOpen(false);setHistoryOpen(false);setCheckedAt(0);return()=>{generation.current++}},[memberId])
 useEffect(()=>{if(!code)return;const tick=()=>{const n=Math.max(0,Math.ceil((code.expires-Date.now())/1000));setRemaining(n);if(n===0)setCode(null)};tick();const t=setInterval(tick,1000);return()=>clearInterval(t)},[code])
 useEffect(()=>{if(!enabled)return;const poll=()=>{if(document.visibilityState!=='hidden')request('devices',{},true)};poll();const t=setInterval(poll,30000);document.addEventListener('visibilitychange',poll);window.addEventListener('online',poll);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',poll);window.removeEventListener('online',poll)}},[memberId,refresh])
 async function request(action,body={},silent=false){
  if(!enabled||!supabase||!publicKey||lock.current)return
  const seq=generation.current;lock.current=true;setBusy(true);if(!silent)setNotice('')
  try{
   const {data,error}=await supabase.auth.getSession()
   if(error||data?.session?.user?.id!==memberId)throw Error('Logg inn på nytt.')
   const r=await fetch(endpoint+'/member',{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action,body}),cache:'no-store',credentials:'omit',redirect:'error'})
   if(!r.ok)throw Error(r.status===503?'Klokketenesta er ikkje aktivert.':'Tilkoplinga kunne ikkje stadfestast.')
   const value=await r.json();if(seq!==generation.current)return
   if(action==='claimCode'){if(value.claimed!==true)throw Error('Paring ikkje stadfesta.');setClaimCode('');setPairOpen(false);setNotice('Klokka er kopla til. Gå tilbake til klokka.');setRefresh(n=>n+1);}
   else if(action==='enroll'){if(typeof value.code!=='string'||value.code.length!==43||value.expiresInSeconds!==600)throw Error('Ugyldig kode.');setCode({value:value.code,expires:Date.now()+600000});setRemaining(600);setNotice('Eingongskode klar.')}
   else if(action==='devices'){if(!Array.isArray(value.devices))throw Error('Ugyldig svar.');setDevices(value.devices);setLoaded(true);setCheckedAt(Date.now())}
   else if(action==='revokeDevice'){if(value.revoked!==true)throw Error('Sperringa er ikkje stadfesta.');setDevices(old=>old.map(d=>d.deviceId===body.deviceId?{...d,revoked:true}:d));setConfirm(null);setNotice('Klokka er sperra.');setRefresh(n=>n+1)}
  }catch(e){if(seq===generation.current&&!silent)setNotice(e.message||'Tilkopling feila.')}finally{lock.current=false;if(seq===generation.current)setBusy(false)}
 }
 if(!enabled)return null
 const registered=devices.filter(d=>!d.revoked&&!d.expired).sort((a,b)=>(b.lastSeenAt||0)-(a.lastSeenAt||0)||(b.issuedAt||0)-(a.issuedAt||0));
 const recent=registered.filter(d=>d.lastSeenAt&&Date.now()-d.lastSeenAt>=0&&Date.now()-d.lastSeenAt<300000);
 const primary=recent.length?recent:registered.length===1?registered:[];
 const others=devices.filter(d=>!primary.some(a=>a.deviceId===d.deviceId));
 const date=ms=>Number.isFinite(ms)?new Date(ms).toLocaleString('nn-NO',{dateStyle:'short',timeStyle:'short'}):'Ikkje registrert';
 const renderDevice=d=><div className="gg-watch-device" key={d.deviceId}><div className="gg-watch-device-line"><Watch size={22}/><div><strong>Garmin · {d.deviceId.slice(0,8)}</strong><small>{d.revoked?'Sperra':d.expired?'Utløpt':recent.some(x=>x.deviceId===d.deviceId)?'Nyleg kontakt':d.lastSeenAt?'Para · ikkje nyleg kontakt':'Para · ventar på kontakt'}</small></div></div><small>Sist kontakt: {date(d.lastSeenAt)}</small>{!d.revoked&&!d.expired&&(confirm===d.deviceId?<div className="gg-watch-actions"><p>Sperre denne registreringa? Ho kan ikkje lenger henta eller senda økter.</p><button type="button" className="secondary-button" disabled={busy} onClick={()=>request('revokeDevice',{deviceId:d.deviceId})}>Stadfest sperring</button><button type="button" className="text-button" onClick={()=>setConfirm(null)}>Avbryt</button></div>:<button type="button" className="text-button" onClick={()=>setConfirm(d.deviceId)}>Sperr registrering</button>)}</div>;
 return <section className="engine-section gg-watch-settings"><div className="training-heading"><div><span className="section-kicker">GARASJEGYM · GARMIN</span><h3>Klokka di</h3><p>Paringa blir hugsa. Opne GarasjeGym på klokka for automatisk kontakt.</p></div></div><div className="gg-watch-summary"><strong>{!loaded?(busy?'Hentar klokker …':'Status ikkje henta'):recent.length?'Kontakt stadfesta':registered.length?'Para · ventar på klokka':'Ingen aktiv paring'}</strong><small>{loaded?registered.length+' aktive registreringar. Same klokke kan ha fleire registreringar.':'Ingen ny paring er nødvendig ved nettutfall.'}</small>{checkedAt>0&&<small>Lista sist henta: {date(checkedAt)}</small>}<button type="button" className="secondary-button" disabled={busy} onClick={()=>request('devices')}><RefreshCw size={16}/> Oppdater status</button></div>{primary.map(renderDevice)}{others.length>0&&<><button className="secondary-button" type="button" aria-expanded={historyOpen} onClick={()=>setHistoryOpen(v=>!v)}>{historyOpen?'Skjul':'Vis'} andre registreringar ({others.length})</button>{historyOpen&&others.map(renderDevice)}{primary.length===0&&registered.length>1&&<small>Opne klokka med nett. Ny kontakt identifiserer den aktuelle registreringa. Ikkje sperr ei registrering før du veit kva klokke som brukar henne.</small>}</>}
 <button type="button" className="secondary-button" aria-expanded={pairOpen} onClick={()=>setPairOpen(v=>!v)}>{pairOpen?'Lukk paring':'Par ny klokke / etter reinstallasjon'}</button>{pairOpen&&<><div className="content-card"><h4>Kople til frå klokka</h4><p>Vel Kople til GG på klokka berre dersom ho ikkje allereie er para.</p><label>Kode frå klokka<input autoComplete="off" spellCheck={false} value={claimCode} maxLength={14} onChange={e=>setClaimCode(e.target.value.toUpperCase().replace(/[^0-9A-F -]/g,''))} placeholder="0000 0000 0000"/></label><button type="button" className="primary-button" disabled={busy||!/^[A-F0-9]{12}$/.test(claimCode.replace(/[ -]/g,''))} onClick={()=>request('claimCode',{code:claimCode})}>Stadfest klokke</button></div><button type="button" className="text-button" disabled={busy} onClick={()=>request('enroll')}>Eldre klokkeversjon: lag eingongskode</button></>}{code&&<div className="content-card"><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')} att</strong><p>Opne Connect IQ → GarasjeGym → Innstillingar. Lim inn adressa og koden.</p><label>Bridge URL<input readOnly value={endpoint}/></label><label>Pair code<input readOnly autoComplete="off" value={code.value}/></label><button type="button" className="secondary-button" onClick={async()=>{try{await navigator.clipboard.writeText(code.value);setNotice('Kode kopiert.')}catch{setNotice('Kopier frå kodefeltet.')}}}><Copy size={16}/> Kopier kode</button><button type="button" className="text-button" onClick={()=>setCode(null)}>Skjul kode</button></div>}{notice&&<p role="status">{notice}</p>}</section>
}
