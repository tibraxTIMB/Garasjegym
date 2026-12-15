import FloatingLabelInput from './FloatingLabelInput.jsx'
import {useEffect,useRef,useState} from 'react'
import {Watch,RefreshCw} from 'lucide-react'
import './garmin-watch-settings.css'
import {supabase} from '../lib/supabase.js'
import {watchContact,removableWatch,age,CONTACT_MS} from '../lib/watchContact.js'
// The URL is build-controlled, not user input; never send a session to a supplied URL.
// Disabled in production builds unless an explicit reviewed flag is set.
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export const watchPanelEnabled=enabled
export default function GarminWatchSettings({memberId,summaryOnly=false}){
 const [claimCode,setClaimCode]=useState('');
 const [nameEdit,setNameEdit]=useState(null),[nameDraft,setNameDraft]=useState(''),[replaceDevice,setReplaceDevice]=useState('');
 const [devices,setDevices]=useState([]),[code,setCode]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState(null),[remaining,setRemaining]=useState(0),[loaded,setLoaded]=useState(false),[pairOpen,setPairOpen]=useState(false),[refresh,setRefresh]=useState(0),[checkedAt,setCheckedAt]=useState(0)
 const generation=useRef(0),lock=useRef(false),activeRequest=useRef(null)
 const [failed,setFailed]=useState(false),[now,setNow]=useState(Date.now())
 useEffect(()=>{if(!enabled)return;const tick=()=>{if(document.visibilityState==='visible')setNow(Date.now())};tick();const t=setInterval(tick,5000);document.addEventListener('visibilitychange',tick);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',tick)}},[])
 useEffect(()=>{generation.current++;activeRequest.current?.abort();activeRequest.current=null;lock.current=false;setBusy(false);setDevices([]);setNameEdit(null);setNameDraft('');setReplaceDevice('');setClaimCode('');setCode(null);setNotice('');setConfirm(null);setLoaded(false);setPairOpen(false);setCheckedAt(0);setFailed(false);return()=>{generation.current++;activeRequest.current?.abort();activeRequest.current=null;lock.current=false}},[memberId])
 useEffect(()=>{if(!code)return;const tick=()=>{const n=Math.max(0,Math.ceil((code.expires-Date.now())/1000));setRemaining(n);if(n===0)setCode(null)};tick();const t=setInterval(tick,1000);return()=>clearInterval(t)},[code])
 useEffect(()=>{if(!enabled)return;let last=0;const poll=()=>{const time=Date.now();if(document.visibilityState!=='visible'||lock.current||time-last<8000)return;last=time;request('devices',{},true)};poll();const t=setInterval(poll,30000);document.addEventListener('visibilitychange',poll);window.addEventListener('online',poll);return()=>{clearInterval(t);document.removeEventListener('visibilitychange',poll);window.removeEventListener('online',poll)}},[memberId,refresh])
 async function request(action,body={},silent=false){
  if(!enabled||!supabase||!publicKey||lock.current)return
  const seq=generation.current;lock.current=true;setBusy(true);if(!silent)setNotice('')
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);activeRequest.current=controller
  try{
   const {data,error}=await supabase.auth.getSession()
   if(seq!==generation.current||controller.signal.aborted){if(seq===generation.current)throw new DOMException('Ingen svar','AbortError');return}
   if(error||data?.session?.user?.id!==memberId)throw Error('Logg inn på nytt.')
   const r=await fetch(endpoint+'/member',{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action,body}),cache:'no-store',credentials:'omit',redirect:'error',signal:controller.signal})
   if(!r.ok)throw Error(r.status===503?'Klokketenesta er ikkje aktivert.':'Tilkoplinga kunne ikkje stadfestast.')
   const value=await r.json();if(seq!==generation.current)return;if(controller.signal.aborted)throw new DOMException('Ingen svar','AbortError')
   if(action==='claimCode'){if(value.claimed!==true)throw Error('Paring ikkje stadfesta.');setClaimCode('');setReplaceDevice('');setPairOpen(false);setNotice('Paring stadfesta. Opne GarasjeGym på klokka og vent på kontakt.');setRefresh(n=>n+1);}
   else if(action==='enroll'){if(typeof value.code!=='string'||value.code.length!==43||value.expiresInSeconds!==600)throw Error('Ugyldig kode.');setCode({value:value.code,expires:Date.now()+600000});setRemaining(600);setNotice('Eingongskode klar.')}
   else if(action==='devices'){if(!Array.isArray(value.devices))throw Error('Ugyldig svar.');setDevices(value.devices);setLoaded(true);setCheckedAt(Date.now());setNow(Date.now());setFailed(false)}
   else if(action==='renameDevice'||action==='primaryDevice'){if(value.updated!==true)throw Error('Endringa er ikkje stadfesta.');setDevices(old=>old.map(d=>action==='renameDevice'?(d.deviceId===body.deviceId?{...d,name:body.name}:d):({...d,primary:d.deviceId===body.deviceId})));setNameEdit(null);setNotice(action==='renameDevice'?'Klokkenamnet er lagra.':'Hovudklokka er vald.');setRefresh(n=>n+1)}
   else if(action==='revokeDevice'){if(value.revoked!==true)throw Error('Sperringa er ikkje stadfesta.');setDevices(old=>old.map(d=>d.deviceId===body.deviceId?{...d,revoked:true}:d));setConfirm(null);setNotice('Klokka er sperra.');setRefresh(n=>n+1)}
  }catch(e){if(seq===generation.current){if(action==='devices')setFailed(true);if(!silent)setNotice(e.name==='AbortError'?'Ingen svar. Prøv igjen.':e.message||'Tilkopling feila.')}}finally{clearTimeout(timeout);if(activeRequest.current===controller){activeRequest.current=null;lock.current=false;if(seq===generation.current)setBusy(false)}}
 }
 if(!enabled)return null
 const contact=watchContact(devices,{now,checkedAt,failed})
 const {registered}=contact,selected=contact.primary;const others=registered.filter(d=>d.deviceId!==selected?.deviceId)
 const recent=registered.filter(d=>contact.verified&&age(d.lastSeenAt,now)<=CONTACT_MS)
 const displayName=d=>d.name||'Garmin-klokke'
 const date=ms=>Number.isFinite(ms)&&ms>0?new Date(ms).toLocaleString('nn-NO',{dateStyle:'short',timeStyle:'short'}):'Ikkje registrert'
 const stateText={unknown:busy?'Sjekkar tilkopling …':'Tilkopling ukjend',unpaired:'Ikkje tilkopla',choose:'Vel klokka di',confirmed:'Tilkopla',waiting:'Tilkopla tidlegare · ventar på svar'}[contact.state]
 const detail=contact.state==='confirmed'?'Sist svar frå klokka: '+date(selected.lastSeenAt):contact.state==='waiting'?'Opne GarasjeGym på klokka og vel Sjekk GG.':contact.state==='choose'?'Opne rett klokke og vel henne som standard.':contact.state==='unknown'?'Paringa blir bevart ved nettutfall.':'Kople til klokka éin gong.'
 if(summaryOnly)return <div className={'kz-watch-status gg-watch-state-'+contact.state} role="status"><Watch size={32}/><div><strong>{selected?displayName(selected):'Garmin-klokka di'}</strong><span className="gg-watch-status-line"><i aria-hidden="true"/>{stateText}</span><small>{detail}</small></div></div>
 return <section className="engine-section gg-watch-settings gg-watch-simple">
 <div className="gg-watch-dashboard">
  <div className="gg-watch-dashboard-head"><Watch size={42}/><div><small>MI KLOKKE</small><h3>{selected?displayName(selected):'Garmin'}</h3><span role="status" className={'gg-watch-status-line gg-watch-state-'+contact.state}><i aria-hidden="true"/>{stateText}</span></div></div>
  <p>{contact.state==='confirmed'?'Klokka har nyleg svart til GG.':detail}</p>
  {selected&&<small>{selected.recognized?'Eininga er kjend att':'Fysisk einingsidentitet ikkje stadfesta'}{selected.lastSeenAt?' · Sist kontakt: '+date(selected.lastSeenAt):''}</small>}
  {(selected||!contact.verified||registered.length>0)&&<button type="button" className="primary-button" disabled={busy} onClick={()=>request('devices')}><RefreshCw size={18}/> {busy?'Kontrollerer …':'Sjekk tilkopling'}</button>}
  {selected&&<button type="button" className="text-button" aria-expanded={nameEdit===selected.deviceId} disabled={busy} onClick={()=>{setNameDraft(selected.name||'');setNameEdit(nameEdit?null:selected.deviceId)}}>{nameEdit===selected.deviceId?'Lukk namneendring':'Endra klokkenamn'}</button>}
  {selected&&nameEdit===selected.deviceId&&<div className="gg-watch-actions"><FloatingLabelInput label="Namn på klokka" value={nameDraft} maxLength={40} onChange={e=>setNameDraft(e.target.value)}/><button type="button" className="primary-button" disabled={busy||!nameDraft.trim()} onClick={()=>request('renameDevice',{deviceId:selected.deviceId,name:nameDraft.trim()})}>Lagre namn</button><button type="button" className="text-button" onClick={()=>setNameEdit(null)}>Avbryt</button></div>}
 </div>
 {contact.verified&&registered.length>1&&<details className="gg-watch-cleanup content-card" open={!selected?true:undefined}><summary>{selected?'Andre klokkekoplingar':'Vel klokka du brukar'}</summary><p>{selected?'GarasjeGym skal ha éi aktiv klokke. Gamle koplingar kan fjernast når den rette klokka har svart. Treningsloggen blir ikkje sletta.':'Opne GarasjeGym på den rette klokka. Sjekk tilkopling, og vel henne når ho har svart.'}</p>{others.map(d=><div className="gg-watch-old" key={d.deviceId}><div><strong>{displayName(d)}</strong><small>{recent.some(x=>x.deviceId===d.deviceId)?'Nyleg kontakt':'Sist kontakt: '+date(d.lastSeenAt)}</small></div>{(!selected||recent.some(x=>x.deviceId===d.deviceId))&&<button type="button" className="secondary-button" disabled={busy||!recent.some(x=>x.deviceId===d.deviceId)} onClick={()=>request('primaryDevice',{deviceId:d.deviceId})}>Bruk denne</button>}{selected&&removableWatch(d,contact,now)&&(confirm===d.deviceId?<div className="gg-watch-actions"><button className="secondary-button" type="button" disabled={busy||!removableWatch(d,contact,Date.now())} onClick={()=>request('revokeDevice',{deviceId:d.deviceId})}>Fjern klokke</button><button className="text-button" type="button" onClick={()=>setConfirm(null)}>Avbryt</button></div>:<button className="secondary-button" type="button" onClick={()=>setConfirm(d.deviceId)}>Fjern</button>)}</div>)}{selected&&!contact.fresh&&<small>Opne GG på den rette klokka før du fjernar gamle koplingar.</small>}</details>}
 <div className="gg-watch-pair">{!(contact.verified&&registered.length===0)&&<button type="button" className={selected?'secondary-button':'primary-button'} aria-expanded={pairOpen} onClick={()=>{setClaimCode('');setPairOpen(v=>!v)}}>{pairOpen?'Avbryt tilkopling':selected?'Byt klokke':'Kople til klokka'}</button>}
 {(pairOpen||contact.verified&&registered.length===0)&&<div className="content-card"><h4>Kople til klokke</h4><ol><li>Opne GarasjeGym på klokka og vel Kople til GG.</li><li>Skriv inn koden som kjem på klokka.</li></ol><FloatingLabelInput label="Kode frå klokka" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} value={claimCode} maxLength={14} onChange={e=>setClaimCode(e.target.value.toUpperCase().replace(/[^0-9A-F -]/g,''))}/><button type="button" className="primary-button" disabled={busy||!/^(?:[0-9]{6}|[A-F0-9]{12})$/.test(claimCode.replace(/[ -]/g,''))} onClick={()=>request('claimCode',{code:claimCode})}>Kople til</button><small>Same fysiske klokke skal behalda registreringa når identiteten er stadfesta. Ved ny klokke: vel henne som hovudklokke under andre klokkekoplingar.</small></div>}
 </div>{notice&&<p className="gg-watch-notice" role="status">{notice}</p>}</section>
}
