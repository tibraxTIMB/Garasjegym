// Read-side invalidation only; never mutate active training or consume event payloads.
import {useEffect,useRef} from 'react'
export function attachVisibleRefresh({doc,win,refresh,allowed=()=>true,interval=60000,minGap=8000,now=()=>Date.now(),subscribe}){
 let last=now(),inflight=false,disposed=false,pending=false,scheduled=null
 async function run(){
  if(disposed||doc.visibilityState!=='visible'||!allowed()||inflight)return
  if(now()-last<minGap){if(pending&&scheduled===null&&win.setTimeout)scheduled=win.setTimeout(()=>{scheduled=null;tick()},Math.max(1,minGap-(now()-last)));return}
  pending=false;last=now();inflight=true
  try{await refresh()}finally{inflight=false;if(pending&&!disposed)tick()}
 }
 const tick=()=>{run().catch(()=>{})}
 const invalidate=()=>{pending=true;tick()}
 doc.addEventListener('visibilitychange',tick);win.addEventListener('focus',tick)
 const timer=win.setInterval(tick,interval)
 // The ordinary periodic refresh remains the fallback if subscription is unavailable.
 let unsubscribe
 try{unsubscribe=subscribe?.(invalidate)}catch{}
 return()=>{disposed=true;doc.removeEventListener('visibilitychange',tick);win.removeEventListener('focus',tick);win.clearInterval(timer);if(scheduled!==null)win.clearTimeout?.(scheduled);unsubscribe?.()}
}
let subscriptionSequence=0
export function subscribeAppointmentChanges(client,scope,onChange){
 if(!client?.channel||!scope)return
 const channel=client.channel('gg-read-refresh-'+scope+'-'+(++subscriptionSequence))
 for(const table of ['pt_sessions','pt_bookings'])channel.on('postgres_changes',{event:'*',schema:'public',table},()=>onChange())
 channel.subscribe()
 return()=>{client.removeChannel(channel)}
}
export function useVisibleRefresh(refresh,enabled,{client=null,scope=null,interval=60000}={}){
 const fn=useRef(refresh),allow=useRef(enabled);fn.current=refresh;allow.current=enabled
 useEffect(()=>attachVisibleRefresh({doc:document,win:window,refresh:()=>fn.current(),allowed:()=>allow.current,interval,subscribe:client&&scope?invalidate=>subscribeAppointmentChanges(client,scope,invalidate):undefined}),[client,scope,interval])
}
