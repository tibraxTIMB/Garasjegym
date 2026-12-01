// Refresh read surfaces only. No training draft, timer or result mutation.
import {useEffect,useRef} from 'react'
export function attachVisibleRefresh({doc,win,refresh,allowed=()=>true,interval=60000,minGap=8000,now=()=>Date.now()}){
 let last=now(),inflight=false,disposed=false
 async function run(){
  if(disposed||doc.visibilityState!=='visible'||!allowed()||inflight||now()-last<minGap)return
  last=now();inflight=true
  try{await refresh()}finally{inflight=false}
 }
 const tick=()=>{run().catch(()=>{})}
 doc.addEventListener('visibilitychange',tick);win.addEventListener('focus',tick)
 const timer=win.setInterval(tick,interval)
 return()=>{disposed=true;doc.removeEventListener('visibilitychange',tick);win.removeEventListener('focus',tick);win.clearInterval(timer)}
}
export function useVisibleRefresh(refresh,enabled){
 const fn=useRef(refresh),allow=useRef(enabled);fn.current=refresh;allow.current=enabled
 useEffect(()=>attachVisibleRefresh({doc:document,win:window,refresh:()=>fn.current(),allowed:()=>allow.current}),[])
}
