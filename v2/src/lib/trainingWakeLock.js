// One lifecycle per visible workout screen; no fake video or system-lock bypass.
// Retry unexpected release at a bounded cadence, never while hidden or inactive.
export function keepTrainingScreenAwake({nav,doc,win,onStatus=()=>{},retryMs=15000}){
 let disposed=false,pending=false,lock=null,retry=null
 const report=s=>{if(!disposed)onStatus(s)}
 const clearRetry=()=>{if(retry!==null){win.clearTimeout(retry);retry=null}}
 const schedule=()=>{if(disposed||doc.visibilityState!=='visible'||retry!==null)return;retry=win.setTimeout(()=>{retry=null;void acquire()},retryMs)}
 const release=async sentinel=>{try{if(sentinel&&!sentinel.released)await sentinel.release()}catch{}}
 async function acquire(){
  if(disposed||pending||doc.visibilityState!=='visible'||(lock&&!lock.released))return
  clearRetry()
  if(typeof nav?.wakeLock?.request!=='function'){report('unsupported');return}
  pending=true;report('requesting')
  try{
   const next=await nav.wakeLock.request('screen')
   if(disposed||doc.visibilityState!=='visible'){await release(next);return}
   if(next.released){report('unavailable');schedule();return}
   lock=next;report('active')
   next.addEventListener('release',()=>{if(lock!==next)return;lock=null;report('unavailable');schedule()},{once:true})
  }catch{report('unavailable');schedule()}finally{pending=false;if(!lock)schedule()}
 }
 function visibility(){
  if(doc.visibilityState==='visible'){void acquire()}
  else{clearRetry();const old=lock;lock=null;void release(old);report('hidden')}
 }
 doc.addEventListener('visibilitychange',visibility)
 win.addEventListener('focus',acquire)
 void acquire()
 return ()=>{disposed=true;clearRetry();doc.removeEventListener('visibilitychange',visibility);win.removeEventListener('focus',acquire);const old=lock;lock=null;void release(old)}
}
