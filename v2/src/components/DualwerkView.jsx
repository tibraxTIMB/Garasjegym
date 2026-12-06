import {keepTrainingScreenAwake} from '../lib/trainingWakeLock.js'
import {useEffect,useState,useRef} from 'react'
import {HeartPulse,Pause,Play,Plus} from 'lucide-react'
import WatchTimerBadge from './WatchTimerBadge.jsx'
import {supabase} from '../lib/supabase.js'
import './dualwerk.css'
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'&&import.meta.env.VITE_GG_DUALWERK_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch/member'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export const dualwerkEnabled=enabled
const controlEnabled=enabled&&import.meta.env.VITE_GG_DUALWERK_CONTROL_ENABLED==='true'
import {readDualwerkSession,dualwerkPresentation,dualwerkTerminal as terminal,dualwerkActions,dualwerkCommandBody,dualwerkPending} from '../lib/dualwerk-view.js'
const time=s=>Math.floor(s/60).toString().padStart(2,'0')+':'+(s%60).toString().padStart(2,'0')
export default function DualwerkView({memberId,visible=true,onPresence,onLocalOnly}){
 const [current,setCurrent]=useState(null),[received,setReceived]=useState(0),[now,setNow]=useState(Date.now()),[failed,setFailed]=useState(false)
 const [confirmDetach,setConfirmDetach]=useState(false),[detaching,setDetaching]=useState(false),[detachError,setDetachError]=useState(false)
 const detachLock=useRef(false),responseFence=useRef(0),commandLock=useRef(false)
 const [request,setRequest]=useState(null)
 const generation=useRef(0)
 const [wakeStatus,setWakeStatus]=useState('requesting'),[showWatch,setShowWatch]=useState(false)
 const keepAwake=enabled&&visible&&!!current&&!terminal(current.snapshot.state)
 useEffect(()=>{
  if(!keepAwake)return
  return keepTrainingScreenAwake({nav:navigator,doc:document,win:window,onStatus:setWakeStatus})
 },[keepAwake,memberId])
 useEffect(()=>{setCurrent(null);setReceived(0);setFailed(false);setRequest(null);if(!enabled||!visible)return;if(!supabase||!publicKey||!memberId){onPresence?.({memberId,state:'unavailable'});setFailed(true);return}
  onPresence?.({memberId,state:'checking'});
  const seq=++generation.current;let busy=false;let disposed=false;let controller=null
  async function poll(){
   if(busy||disposed||document.visibilityState==='hidden')return
   const fence=responseFence.current;busy=true;controller=new AbortController()
   const timeout=setTimeout(()=>controller?.abort(),7000)
   try{const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login')
    const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualStatus',body:{}}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'})
    if(!res.ok)throw Error('Network');const value=await res.json();if(disposed||seq!==generation.current||fence!==responseFence.current)return
    const next=readDualwerkSession(value)
    if(detachLock.current||commandLock.current)return
    setCurrent(next);setReceived(Date.now());setNow(Date.now());setFailed(false);
    onPresence?.({memberId,state:next&&!terminal(next.snapshot.state)?'active':'none'})
   }catch{if(!disposed&&seq===generation.current&&fence===responseFence.current){setFailed(true);onPresence?.({memberId,state:'unavailable'})}}finally{clearTimeout(timeout);busy=false}
  }
  poll();const interval=setInterval(poll,5000),clock=setInterval(()=>setNow(Date.now()),1000)
  document.addEventListener('visibilitychange',poll)
  return()=>{disposed=true;generation.current++;controller?.abort();clearInterval(interval);clearInterval(clock);document.removeEventListener('visibilitychange',poll)}
 },[memberId,visible,onPresence])
 async function sendCommand(action){
  if(commandLock.current||detachLock.current||!controlEnabled)return;
  const payload=dualwerkCommandBody(current,{now:Date.now(),received,failed,request},action,globalThis.crypto?.randomUUID?.());
  if(!payload)return;
  const seq=generation.current;responseFence.current++;commandLock.current=true;
  const pending={id:payload.commandId,sessionId:payload.sessionId,revision:payload.revision,uncertain:false};
  setRequest(pending);
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),7000);
  try{
   const {data,error}=await supabase.auth.getSession();if(error||data?.session?.user?.id!==memberId)throw Error('Login');
   const res=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'dualCommand',body:payload}),signal:controller.signal,cache:'no-store',credentials:'omit',redirect:'error'});
   if(!res.ok)throw Error('Command not confirmed');
   const next=readDualwerkSession(await res.json());
   if(seq!==generation.current)return;
   if(next?.id!==payload.sessionId||next.command?.id!==payload.commandId)throw Error('Command identity mismatch');
   setCurrent(next);setReceived(Date.now());setNow(Date.now());setFailed(false);
  }catch{if(seq===generation.current)setRequest({...pending,uncertain:true})}
  finally{clearTimeout(timeout);commandLock.current=false}
 }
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
  return received?null:<section className="gg-dualwerk" role="status">Ser etter aktiv klokkeøkt …</section>
 }
 const s=current.snapshot,{age,fresh,pulse}=dualwerkPresentation(current,{now,received,failed})
 // Never extrapolate across an unseen phase boundary. Frozen last acknowledged value.
 const actions=controlEnabled?dualwerkActions(current,{now,received,failed,request}):[];
 const pending=controlEnabled&&dualwerkPending(current,request);
 const commandStatus=current.command?.id===request?.id?current.command?.status:null;
 const status=fresh?({running:'I gang',paused:'På pause',transition:'Neste del',review:'Kontroller resultat'})[s.state]:'Sist motteken status'
 return <section className="gg-dualwerk gg-dualwerk--timer" aria-label="Samkøyrd trening">
  <header className="gg-live-timer__header"><div className="gg-live-timer__identity"><span className="gg-live-timer__brand">GARASJEGYM</span><strong>{current.format}</strong></div><div className="gg-live-timer__tools"><WatchTimerBadge state={fresh?'linked':'stale'} expanded={showWatch} onClick={()=>setShowWatch(v=>!v)}/></div></header>
  <div className="gg-live-timer__status"><span className="gg-live-timer__wod-name">{current.title}</span><span className="gg-live-timer__phase">{status}</span></div>
  <div className="gg-dualwerk-time gg-live-timer__time" role="timer" aria-label="Sist motteken tid">{time(s.displaySeconds)}</div>
  <div className="gg-live-timer__time-label">{fresh?'TID FRÅ KLOKKA':'SIST MOTTEKEN TID'}</div>
  <p className="gg-dualwerk-part">{current.partTitle}</p>
  <div className="gg-dualwerk-metrics" style={{gridTemplateColumns:current.roundsRelevant?'repeat(3,minmax(0,1fr))':'repeat(2,minmax(0,1fr))'}}>{current.roundsRelevant&&<span><strong>{s.rounds}</strong> rundar</span>}<span><strong>{s.sets}</strong> sett i økta</span><span><HeartPulse size={18}/><strong>{pulse??'–'}</strong> bpm</span></div>
  {actions.length>0&&<div className="gg-dualwerk-actions">{actions.map(action=><button type="button" key={action} className="gg-dualwerk-action" onClick={()=>sendCommand(action)}>{action==='pause'?<><Pause size={24}/> Pause</>:action==='resume'?<><Play size={24}/> Fortset</>:<><Plus size={24}/> Runde</>}</button>)}</div>}
  {pending&&<p role="status" className="gg-dualwerk-note">{request?.uncertain?'Ikkje stadfesta · sjekk klokka. Ingen automatisk ny sending.':'Ventar på stadfesting frå klokka'}</p>}
  {!pending&&['expired','rejected','obsolete','uncertain'].includes(commandStatus)&&<p role="status" className="gg-dualwerk-note">Handling ikkje stadfesta. Kontroller klokka.</p>}
  <p className="gg-dualwerk-note">{fresh?(actions.length?'Klokka og mobilen · éi økt':'Beten økta på klokka.'):'Kontakt broten · klokka kan halda fram.'}</p>
  {showWatch&&<p className="gg-dualwerk-note" role="status">{fresh?'Samkøyrd vising. Klokka styrer økta; mobilen viser siste stadfesta status.':'Sist oppdatert for '+Math.floor(age/1000)+' s sidan. Ingen ny tid eller puls vert rekna ut.'}</p>}
  {(wakeStatus==='unsupported'||wakeStatus==='unavailable')&&<p className="gg-dualwerk-note" role="status">Skjermlåsvern ikkje tilgjengeleg. Kontroller skjermtidsavbrot i einingsinnstillingane.</p>}
  {!fresh&&!failed&&current.canDetach&&<><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(v=>!v)}>Fjern forelda vising</button>{confirmDetach&&<div role="group" aria-label="Stadfest fjerning"><p>Dette stoppar ikkje klokka og slettar ingen treningsdata. Kontroller klokka før du startar ei ny økt.</p><button type="button" className="secondary-button" disabled={detaching} onClick={detach}>{detaching?'Vent …':'Fjern vising'}</button><button type="button" className="text-button" disabled={detaching} onClick={()=>setConfirmDetach(false)}>Avbryt</button>{detachError&&<p role="alert">Visinga kunne ikkje fjernast. Kontroller klokkestatus.</p>}</div>}</>}
 </section>
}
