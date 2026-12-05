import {keepTrainingScreenAwake} from '../lib/trainingWakeLock.js'
import {useEffect,useState,useRef} from 'react'
import {createPortal} from 'react-dom'
import {Minimize2,Maximize2} from 'lucide-react'
import './timer-viewport.css'
import {Watch,Smartphone,Link,Unlink,HeartPulse} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import './dualwerk.css'
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'&&import.meta.env.VITE_GG_DUALWERK_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch/member'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
const controlEnabled=import.meta.env.VITE_GG_DUAL_CONTROL_PILOT==='true'
export const dualwerkEnabled=enabled
import {readDualwerkSession,dualwerkPresentation,dualwerkDisplaySeconds,dualwerkLaunchState,dualwerkMonotonicNow,dualwerkWithTransit,dualwerkControlActions,dualwerkCanRecover,dualwerkRecoveryId,dualwerkCommandNotice,dualwerkPerformedSet,dualwerkTerminal as terminal} from '../lib/dualwerk-view.js'
const time=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0')
export default function DualwerkView({memberId,visible=true,onPresence,onLocalOnly}){
 const [current,setCurrent]=useState(null),[received,setReceived]=useState(0),[now,setNow]=useState(dualwerkMonotonicNow),[failed,setFailed]=useState(false)
 const [expanded,setExpanded]=useState(true)
 const [commandBusy,setCommandBusy]=useState(false),[commandRequest,setCommandRequest]=useState(null)
 const [setDraft,setSetDraft]=useState(null)
 const [recovery,setRecovery]=useState(null)
 const commandLock=useRef(false)
 const [hasWatch,setHasWatch]=useState(false),[waiting,setWaiting]=useState(false)
 const [confirmDetach,setConfirmDetach]=useState(false),[detaching,setDetaching]=useState(false),[detachError,setDetachError]=useState(false)
 const waitingRef=useRef(false);waitingRef.current=waiting
 const detachLock=useRef(false),responseFence=useRef(0)
 const generation=useRef(0)
 const [wakeStatus,setWakeStatus]=useState('requesting')
 const keepAwake=enabled&&visible&&(waiting||!!current&&!terminal(current.snapshot.state))
 useEffect(()=>{
  if(!keepAwake)return
  return keepTrainingScreenAwake({nav:navigator,doc:document,win:window,onStatus:setWakeStatus})
 },[keepAwake,memberId])
 useEffect(()=>{setCurrent(null);setReceived(0);setFailed(false);setHasWatch(false);setWaiting(false);setExpanded(true);setCommandRequest(null);setCommandBusy(false);setSetDraft(null);setRecovery(null);if(!enabled||!visible)return;if(!supabase||!publicKey||!memberId){onPresence?.({memberId,state:'unavailable'});setFailed(true);return}
  onPresence?.({memberId,state:'checking'});
  const seq=++generation.current;let busy=false;let disposed=false;let controller=null;let paired=null;let sawActive=false;let lastPoll=-Infinity;let activeSession=false
  async function poll(){
   if(busy||disposed||commandLock.current||document.visibilityState==='hidden'||navigator.onLine===false)return
   if(!activeSession&&!waitingRef.current&&dualwerkMonotonicNow()-lastPoll<5000)return
   lastPoll=dualwerkMonotonicNow()
   const fence=responseFence.current;busy=true;controller=new AbortController()
   const timeout=setTimeout(()=>controller?.abort(),7000)
   try{const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
    const sent=dualwerkMonotonicNow()
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualStatus',body:{}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
    if(!res.ok)throw Error('Network');const value=await res.json();if(disposed||seq!==generation.current||fence!==responseFence.current)return
    const responseAt=dualwerkMonotonicNow()
    const next=dualwerkWithTransit(readDualwerkSession(value),sent,responseAt)
    const active=!!next&&!terminal(next.snapshot.state)
    if(!active&&!sawActive&&paired===null){
     const devicesRes=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'devices',body:{}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
     if(!devicesRes.ok)throw Error('Device status');const d=await devicesRes.json();if(!Array.isArray(d.devices))throw Error('Device status')
     paired=d.devices.some(x=>!x.revoked&&!x.expired)
    }
    if(disposed||seq!==generation.current||fence!==responseFence.current||detachLock.current)return
    activeSession=active
    if(active){if(!sawActive)setExpanded(true);sawActive=true;setWaiting(false)}
    setHasWatch(!sawActive&&paired===true)
    const receipt=dualwerkMonotonicNow();setCurrent(next);setReceived(responseAt);setNow(receipt);setFailed(false);
    onPresence?.({memberId,state:dualwerkLaunchState({active,sawActive,paired})==='choice'&&waitingRef.current?'waiting':dualwerkLaunchState({active,sawActive,paired})})
   }catch{if(!disposed&&seq===generation.current&&fence===responseFence.current){setFailed(true);onPresence?.({memberId,state:'unavailable'})}}finally{clearTimeout(timeout);busy=false}
  }
  poll();const interval=setInterval(poll,1000),clock=setInterval(()=>setNow(dualwerkMonotonicNow()),100)
  const recheckContact=()=>{responseFence.current++;controller?.abort();setFailed(true);lastPoll=-Infinity;if(document.visibilityState!=='hidden'&&navigator.onLine!==false)poll()}
  document.addEventListener('visibilitychange',recheckContact)
  window.addEventListener('online',recheckContact);window.addEventListener('offline',recheckContact)
  return()=>{disposed=true;generation.current++;controller?.abort();clearInterval(interval);clearInterval(clock);document.removeEventListener('visibilitychange',recheckContact);window.removeEventListener('online',recheckContact);window.removeEventListener('offline',recheckContact)}
 },[memberId,visible,onPresence])
 async function remote(action,draft=null){
  if(!controlEnabled||commandLock.current||detachLock.current||commandRequest||!dualwerkControlActions(current,{now:dualwerkMonotonicNow(),received,failed},recovery).includes(action))return
  if(action==='finish'&&!window.confirm('Avslutta denne delen tidleg? Han blir registrert som ikkje fullført.'))return
  if(!dualwerkControlActions(current,{now:dualwerkMonotonicNow(),received,failed},recovery).includes(action))return
  if(!globalThis.crypto?.randomUUID)return
  const dose=action==='set'?dualwerkPerformedSet(current,draft):null
  if(action==='set'&&!dose)return
  const recoveryCommandId=dualwerkRecoveryId(current,{now:dualwerkMonotonicNow(),received,failed},recovery)
  const commandId=crypto.randomUUID(),request={sessionId:current.id,revision:current.snapshot.revision,commandId,action,...(dose?{set:dose}:{}),...(recoveryCommandId?{recoveryCommandId}:{})}
  commandLock.current=true;setCommandBusy(true);setCommandRequest(request)
  const seq=generation.current,fence=++responseFence.current,controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),4500)
  try{
   const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
   if(seq!==generation.current||fence!==responseFence.current||navigator.onLine===false||document.visibilityState==='hidden')throw Error('Contact changed')
   const sent=dualwerkMonotonicNow()
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualCommand',body:request}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
   if(!res.ok)throw Error('Command')
   const raw=await res.json()
   if(seq!==generation.current||fence!==responseFence.current)return
   const receipt=dualwerkMonotonicNow(),next=dualwerkWithTransit(readDualwerkSession(raw),sent,receipt)
   if(next?.id!==request.sessionId||next.command?.id!==commandId)throw Error('Wrong command')
   setCurrent(next);setReceived(receipt);setNow(receipt);setFailed(false)
  }catch{if(seq===generation.current)setFailed(true)}
  finally{clearTimeout(timeout);commandLock.current=false;if(seq===generation.current)setCommandBusy(false)}
 }
 // Exact applied receipt unlocks the next action; failed or ambiguous requests stay blocked.
 useEffect(()=>{
  if(!commandRequest||commandBusy||!current||failed)return
  if(current.id===commandRequest.sessionId&&current.command?.id===commandRequest.commandId&&current.command.status==='applied'){if(commandRequest.action==='set')setSetDraft(null);setCommandRequest(null)}
 },[current,commandRequest,commandBusy,failed])
 async function detach(){
  if(!current?.canDetach||!confirmDetach||detachLock.current||commandLock.current)return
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
  if(received&&hasWatch&&!waiting)return <section className="gg-dualwerk-secondary"><button type="button" className="secondary-button" onClick={()=>{setWaiting(true);onPresence?.({memberId,state:'waiting'})}}><Watch size={18}/><Link size={14} color="#ffa348"/><Smartphone size={18}/> Bruk klokke og mobil</button></section>
  if(received&&hasWatch)return <section className="gg-dualwerk" aria-label="Vel treningsmodus"><header><span className="gg-dualwerk-icon" aria-hidden="true"><Watch size={22}/><Link size={15}/><Smartphone size={22}/></span><strong>{waiting?'Ventar på klokka':'Kor vil du trena?'}</strong></header>{waiting?<><p>Opne same WOD på klokka. Vel Start økt → Klokke + mobil. Vent til økta kjem opp her. Klokka styrer tid og resultat; mobilen viser status.</p><p role="status">Leitar etter klokkeøkta …</p><button type="button" className="secondary-button" onClick={()=>{setWaiting(false);onPresence?.({memberId,state:'choice'})}}>Tilbake til mobil</button></>:<><p>Vel éi eining som styrer økta, slik at du ikkje lagrar to resultat.</p><button type="button" className="primary-button" onClick={()=>setWaiting(true)}>Klokke + mobil</button><button type="button" className="secondary-button" onClick={onLocalOnly}>Berre mobil</button></>}<small>Ikkje start ei separat mobiløkt medan klokka køyrer.</small></section>
  return received?null:<section className="gg-dualwerk" role="status">Ser etter aktiv klokkeøkt …</section>
 }
 const s=current.snapshot,{age,fresh,pulse}=dualwerkPresentation(current,{now,received,failed})
 const displaySeconds=dualwerkDisplaySeconds(current,{now,received,failed})
 const controlActions=controlEnabled?dualwerkControlActions(current,{now,received,failed},recovery):[]
 const canRecover=controlEnabled&&dualwerkCanRecover(current,{now,received,failed})&&!dualwerkRecoveryId(current,{now,received,failed},recovery)
 const performedSet=dualwerkPerformedSet(current,setDraft)
 const setAvailable=controlActions.includes('set')
 const commandStatus=dualwerkCommandNotice(current,commandRequest)
 const commandResolved=commandRequest&&current.command?.id===commandRequest.commandId&&['applied','rejected','expired','obsolete'].includes(current.command.status)
 // A display-only estimate. Never invent a phase transition or save on the phone.
 const status=fresh?({running:'I gang',paused:'På pause',transition:'Neste del',review:'Kontroller resultat'})[s.state]:'Sist motteken status'
 const content=<section className={expanded?'gg-live-timer gg-dualwerk-live':'gg-dualwerk'} aria-label="Samkøyrd trening">
  <header className={expanded?"gg-live-timer__header":undefined}><span className="gg-dualwerk-icon" aria-hidden="true"><Watch size={22}/>{fresh?<Link size={15} color="#43d98a"/>:<Unlink size={15} color="#9099a4"/>}<Smartphone size={22}/></span><span><strong>Samkøyrd trening</strong><small>{fresh?controlEnabled&&s.allowed?.length?'Klokka styrer · fjernkontroll':'Klokka styrer · synkronisert vising':'Kontakt ikkje stadfesta'}</small></span><button type="button" className="gg-dualwerk-expand" aria-label={expanded?'Minimer timer':'Fullskjerm timer'} onClick={()=>setExpanded(v=>!v)}>{expanded?<Minimize2 size={20}/>:<Maximize2 size={20}/>}</button></header>
  <div className={expanded?'gg-live-timer__body gg-dualwerk-body':undefined}><div className={expanded?'gg-live-timer__clock-area':undefined}><div className="gg-live-timer__status"><h3>{current.title}</h3><div className="gg-live-timer__phase">{status}</div></div><div className={expanded?'gg-clock-digit-slot':undefined}><div className={expanded?'gg-live-timer__time':'gg-dualwerk-time'} role="timer" aria-label={fresh?'Estimert synkron tid':'Sist motteken tid'}>{time(displaySeconds)}</div></div><div className="gg-live-timer__time-label">{fresh?s.direction==='down'?'TID ATT':s.direction==='up'?'MEDGÅTT TID':'TID':'SIST STADFESTA TID'}</div></div><div className={expanded?'gg-live-timer__context':undefined}><div className="gg-live-timer__exercise"><div className="gg-live-timer__exercise-title"><span>AKTUELL DEL</span></div><strong>{current.partTitle}</strong><small>{current.format}</small></div>
  <div className="gg-dualwerk-metrics" style={{gridTemplateColumns:current.roundsRelevant?'repeat(3,minmax(0,1fr))':'repeat(2,minmax(0,1fr))'}}>{current.roundsRelevant&&<span><strong>{s.rounds}</strong> rundar</span>}<span><strong>{s.sets}</strong> sett i økta</span><span><HeartPulse size={18}/><strong>{pulse??'–'}</strong> bpm</span></div>
  </div></div><footer className={expanded?'gg-live-timer__footer gg-dualwerk-footer':undefined}>{controlEnabled&&<div role="group" aria-label="Fjernstyring" className="gg-dualwerk-control">{controlActions.length>0&&<div className="gg-dualwerk-control-actions">{controlActions.map(action=><button key={action} type="button" className={['register','next','set'].includes(action)?'primary-button':'secondary-button'} disabled={commandBusy||!!commandRequest} onClick={()=>action==='set'?setSetDraft({sessionId:current.id,revision:s.revision,key:s.setTarget,exercise:current.setExercise,reps:'',kg:'',unknown:false}):remote(action)}>{{set:'Registrer sett',register:'Runde ferdig',pause:'Pause',resume:'Fortset',finish:'Avslutt del',next:'Start neste del'}[action]}</button>)}</div>}{setDraft&&<div className="gg-dualwerk-set" role="group" aria-label="Faktisk gjennomført sett"><strong>{setDraft.exercise}</strong><div className="gg-dualwerk-set-fields"><label>Reps<input type="number" inputMode="numeric" min="1" max="2000" step="1" value={setDraft.reps} disabled={commandBusy||!!commandRequest} onChange={e=>setSetDraft(d=>({...d,reps:e.target.value}))}/></label><label>Kg<input type="number" inputMode="decimal" min="0" max="1000" step="0.25" value={setDraft.kg} disabled={setDraft.unknown||commandBusy||!!commandRequest} onChange={e=>setSetDraft(d=>({...d,kg:e.target.value}))}/></label></div><label><input type="checkbox" checked={setDraft.unknown} disabled={commandBusy||!!commandRequest} onChange={e=>setSetDraft(d=>({...d,unknown:e.target.checked}))}/> Vekt ukjend</label>{(!setAvailable||setDraft.sessionId!==current.id||setDraft.revision!==s.revision||setDraft.key!==s.setTarget)&&<small>Økta eller kontakten har endra seg. Kontroller øvinga før du opnar registrering på nytt.</small>}<div className="gg-dualwerk-control-actions"><button type="button" className="primary-button" disabled={!performedSet||!setAvailable||commandBusy||!!commandRequest} onClick={()=>remote('set',setDraft)}>Stadfest sett</button><button type="button" className="secondary-button" disabled={commandBusy||!!commandRequest} onClick={()=>setSetDraft(null)}>Avbryt</button></div></div>}{(commandBusy||commandStatus)&&<p role="status">{commandBusy?'Sender til klokka …':commandStatus}</p>}{canRecover&&!commandBusy&&<button type="button" className="secondary-button" onClick={()=>{if(dualwerkCanRecover(current,{now:dualwerkMonotonicNow(),received,failed})&&window.confirm('Kontroller tid, rundar og sett på klokka. Vil du opna fjernstyringa att utan å gjenta førre kommando?')){setRecovery({sessionId:current.id,commandId:current.command.id,revision:s.revision});setCommandRequest(null);setSetDraft(null)}}}>Eg har kontrollert klokka – opna fjernstyring</button>}{!commandBusy&&commandRequest&&current.command?.status!=='uncertain'&&(commandResolved||fresh&&!['pending','delivered'].includes(current.command?.status))&&<button type="button" className="secondary-button" onClick={()=>{if(commandResolved||window.confirm('Kontroller at klokka viser rett status. Vil du oppheva sperra utan å senda kommandoen på nytt?'))setCommandRequest(null)}}>{commandResolved?'OK':'Eg har kontrollert klokka'}</button>}</div>}<p className="gg-dualwerk-note">{fresh?'Klokka styrer økta. Mobilen viser tida mellom stadfesta oppdateringar.':'Sist oppdatert for '+Math.floor(age/1000)+' s sidan. Klokka held fram sjølvstendig.'}</p>
  {(wakeStatus==='unsupported'||wakeStatus==='unavailable')&&<p className="gg-dualwerk-note" role="status">Skjermlåsvern ikkje tilgjengeleg. Kontroller skjermtidsavbrot i einingsinnstillingane.</p>}
  {!fresh&&!failed&&current.canDetach&&<><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(v=>!v)}>Fjern forelda vising</button>{confirmDetach&&<div role="group" aria-label="Stadfest fjerning"><p>Dette stoppar ikkje klokka og slettar ingen treningsdata. Kontroller klokka før du startar ei ny økt.</p><button type="button" className="secondary-button" disabled={detaching} onClick={detach}>{detaching?'Vent …':'Fjern vising'}</button><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(false)}>Avbryt</button>{detachError&&<p role="alert">Visinga kunne ikkje fjernast. Kontroller klokkestatus.</p>}</div>}</>}
 </footer></section>
 return expanded?createPortal(<div className="gg-dualwerk-stage engine-timer timer-focused timer-customized">{content}</div>,document.body):content
}
