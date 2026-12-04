import {keepTrainingScreenAwake} from '../lib/trainingWakeLock.js'
import {useEffect,useState,useRef} from 'react'
import {Watch,Smartphone,Link,Unlink,HeartPulse} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import './dualwerk.css'
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'&&import.meta.env.VITE_GG_DUALWERK_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch/member'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export const dualwerkEnabled=enabled
import {readDualwerkSession,dualwerkPresentation,dualwerkLaunchState,dualwerkTerminal as terminal} from '../lib/dualwerk-view.js'
const time=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0')
export default function DualwerkView({memberId,visible=true,onPresence,onLocalOnly}){
 const [current,setCurrent]=useState(null),[received,setReceived]=useState(0),[now,setNow]=useState(Date.now()),[failed,setFailed]=useState(false)
 const [hasWatch,setHasWatch]=useState(false),[waiting,setWaiting]=useState(false)
 const [commandBusy,setCommandBusy]=useState(false),[commandNotice,setCommandNotice]=useState('')
 const commandLock=useRef(false)
 const [confirmDetach,setConfirmDetach]=useState(false),[detaching,setDetaching]=useState(false),[detachError,setDetachError]=useState(false)
 const detachLock=useRef(false),responseFence=useRef(0)
 const generation=useRef(0)
 const [wakeStatus,setWakeStatus]=useState('requesting')
 const keepAwake=enabled&&visible&&(waiting||!!current&&!terminal(current.snapshot.state))
 useEffect(()=>{
  if(!keepAwake)return
  return keepTrainingScreenAwake({nav:navigator,doc:document,win:window,onStatus:setWakeStatus})
 },[keepAwake,memberId])
 useEffect(()=>{setCurrent(null);setReceived(0);setFailed(false);setHasWatch(false);setWaiting(false);if(!enabled||!visible)return;if(!supabase||!publicKey||!memberId){onPresence?.({memberId,state:'unavailable'});setFailed(true);return}
  onPresence?.({memberId,state:'checking'});
  const seq=++generation.current;let busy=false;let disposed=false;let controller=null;let paired=null;let sawActive=false
  async function poll(){
   if(busy||disposed||document.visibilityState==='hidden')return
   const fence=responseFence.current;busy=true;controller=new AbortController()
   const timeout=setTimeout(()=>controller?.abort(),7000)
   try{const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualStatus',body:{}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
    if(!res.ok)throw Error('Network');const value=await res.json();if(disposed||seq!==generation.current||fence!==responseFence.current)return
    const next=readDualwerkSession(value)
    const active=!!next&&!terminal(next.snapshot.state)
    if(!active&&!sawActive&&paired===null){
     const devicesRes=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'devices',body:{}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
     if(!devicesRes.ok)throw Error('Device status');const d=await devicesRes.json();if(!Array.isArray(d.devices))throw Error('Device status')
     paired=d.devices.some(x=>!x.revoked&&!x.expired)
    }
    if(disposed||seq!==generation.current||fence!==responseFence.current||detachLock.current)return
    if(active){sawActive=true;setWaiting(false)}
    setHasWatch(!sawActive&&paired===true)
    setCurrent(next);setReceived(Date.now());setNow(Date.now());setFailed(false);
    onPresence?.({memberId,state:dualwerkLaunchState({active,sawActive,paired})})
   }catch{if(!disposed&&seq===generation.current&&fence===responseFence.current){setFailed(true);onPresence?.({memberId,state:'unavailable'})}}finally{clearTimeout(timeout);busy=false}
  }
  poll();const interval=setInterval(poll,5000),clock=setInterval(()=>setNow(Date.now()),1000)
  document.addEventListener('visibilitychange',poll)
  return()=>{disposed=true;generation.current++;controller?.abort();clearInterval(interval);clearInterval(clock);document.removeEventListener('visibilitychange',poll)}
 },[memberId,visible,onPresence])
 async function remote(action){
  if(import.meta.env.VITE_GG_DUAL_CONTROL_PILOT!=='true'||commandLock.current||!current||!['pause','resume'].includes(action))return
  const state=dualwerkPresentation(current,{now:Date.now(),received,failed})
  if(!state.fresh||!current.snapshot.allowed?.includes(action)||['pending','delivered'].includes(current.command?.status))return
  commandLock.current=true;setCommandBusy(true);setCommandNotice('Sender førespurnad …')
  const seq=generation.current,fence=++responseFence.current,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500)
  try{
   const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualCommand',body:{sessionId:current.id,revision:current.snapshot.revision,commandId:crypto.randomUUID(),action}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
   if(!res.ok)throw Error('Command');const next=readDualwerkSession(await res.json());if(seq!==generation.current||fence!==responseFence.current)return
   if(next?.id!==current.id)throw Error('Session changed')
   setCurrent(next);setReceived(Date.now());setNow(Date.now());setCommandNotice('')
  }catch{if(seq===generation.current)setCommandNotice('Ikkje stadfesta. Kontroller klokka før ny handling.')}
  finally{clearTimeout(timeout);commandLock.current=false;if(seq===generation.current)setCommandBusy(false)}
 }
 async function detach(){
  if(!current?.canDetach||!confirmDetach||detachLock.current)return
  const seq=generation.current;responseFence.current++;detachLock.current=true;setDetaching(true);setDetachError(false)
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000)
  try{
   const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualDetach',body:{sessionId:current.id,revision:current.snapshot.revision,confirmed:true}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
   if(!res.ok)throw Error('Network')
   const result=readDualwerkSession(await res.json());if(seq!==generation.current)return
   if(result?.id!==current.id||result.snapshot.state!=='detached')throw Error('Wrong session')
   setCurrent(result);setConfirmDetach(false);setFailed(false);onPresence?.({memberId,state:'none'})
  }catch{if(seq===generation.current)setDetachError(true)}finally{clearTimeout(timeout);detachLock.current=false;if(seq===generation.current)setDetaching(false)}
 }
 if(!enabled||!visible)return null
 if(!current||terminal(current.snapshot.state)){
  if(failed)return <section className="gg-dualwerk" role="status"><strong>Klokkestatus ikkje stadfesta</strong><p>Har du starta ei økt på klokka, må du fullføra der. Elles kan du velja lokal mobiltrening.</p><button type="button" className="secondary-button" onClick={onLocalOnly}>Tren utan klokke</button></section>
  if(received&&hasWatch)return <section className="gg-dualwerk" aria-label="Vel treningsmodus"><header><span className="gg-dualwerk-icon" aria-hidden="true"><Watch size={22}/><Link size={15}/><Smartphone size={22}/></span><strong>{waiting?'Ventar på klokka':'Kor vil du trena?'}</strong></header>{waiting?<><p>Opne same WOD på klokka. Vel Start økt → Klokke + mobil. Vent til økta kjem opp her. Klokka styrer tid og resultat; mobilen viser status.</p><p role="status">Leitar etter klokkeøkta …</p><button type="button" className="secondary-button" onClick={()=>setWaiting(false)}>Tilbake til val</button></>:<><p>Vel éi eining som styrer økta, slik at du ikkje lagrar to resultat.</p><button type="button" className="primary-button" onClick={()=>setWaiting(true)}>Klokke + mobil</button><button type="button" className="secondary-button" onClick={onLocalOnly}>Berre mobil</button></>}<small>Ikkje start ei separat mobiløkt medan klokka køyrer.</small></section>
  return received?null:<section className="gg-dualwerk" role="status">Ser etter aktiv klokkeøkt …</section>
 }
 const s=current.snapshot,{age,fresh,pulse}=dualwerkPresentation(current,{now,received,failed})
 // Never extrapolate across an unseen phase boundary. Frozen last acknowledged value.
 const status=fresh?({running:'I gang',paused:'På pause',transition:'Neste del',review:'Kontroller resultat'})[s.state]:'Sist motteken status'
 return <section className="gg-dualwerk" aria-label="Samkøyrd trening">
  <header><span className="gg-dualwerk-icon" aria-hidden="true"><Watch size={22}/>{fresh?<Link size={15}/>:<Unlink size={15}/>}<Smartphone size={22}/></span><span><strong>Samkøyrd trening</strong><small>{fresh?'Testvising · oppdatert frå klokka':'Kontakt ikkje stadfesta'}</small></span></header>
  <h3>{current.title}</h3><p>{current.partTitle} · {current.format}</p>
  <div className="gg-dualwerk-time" aria-label="Sist motteken tid">{time(s.displaySeconds)}</div>
  <div className="gg-dualwerk-status">{status}</div>
  <div className="gg-dualwerk-metrics" style={{gridTemplateColumns:current.roundsRelevant?'repeat(3,minmax(0,1fr))':'repeat(2,minmax(0,1fr))'}}>{current.roundsRelevant&&<span><strong>{s.rounds}</strong> rundar</span>}<span><strong>{s.sets}</strong> sett i økta</span><span><HeartPulse size={18}/><strong>{pulse??'–'}</strong> bpm</span></div>
  {import.meta.env.VITE_GG_DUAL_CONTROL_PILOT==='true'&&<div role="group" aria-label="Fjernstyring">{fresh&&s.allowed?.filter(a=>['pause','resume'].includes(a)).map(a=><button key={a} type="button" className="secondary-button" disabled={commandBusy||!!commandNotice||['pending','delivered','uncertain'].includes(current.command?.status)} onClick={()=>remote(a)}>{a==='pause'?'Pause':'Fortset'}</button>)}<small role="status">{commandNotice||({pending:'Ventar på klokka',delivered:'Ventar på stadfesting',applied:'Stadfesta på klokka',rejected:'Avvist av klokka',expired:'Førespurnaden gjekk ut',obsolete:'Økta har endra seg',uncertain:'Kontroller klokka'})[current.command?.status]||''}</small></div>}
  <p className="gg-dualwerk-note">{fresh?'Beten økta på klokka. Visninga blir oppdatert frå klokka.':'Sist oppdatert for '+Math.floor(age/1000)+' s sidan. Klokka kan halda fram sjølvstendig.'}</p>
  {(wakeStatus==='unsupported'||wakeStatus==='unavailable')&&<p className="gg-dualwerk-note" role="status">Skjermlåsvern ikkje tilgjengeleg. Kontroller skjermtidsavbrot i einingsinnstillingane.</p>}
  {!fresh&&!failed&&current.canDetach&&<><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(v=>!v)}>Fjern forelda vising</button>{confirmDetach&&<div role="group" aria-label="Stadfest fjerning"><p>Dette stoppar ikkje klokka og slettar ingen treningsdata. Kontroller klokka før du startar ei ny økt.</p><button type="button" className="secondary-button" disabled={detaching} onClick={detach}>{detaching?'Vent …':'Fjern vising'}</button><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(false)}>Avbryt</button>{detachError&&<p role="alert">Visinga kunne ikkje fjernast. Kontroller klokkestatus.</p>}</div>}</>}
 </section>
}
