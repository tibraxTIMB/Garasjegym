import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'

async function call(action,subscription){
 const {data,error}=await supabase.functions.invoke('gg-wod-push',{body:{action,subscription:subscription.toJSON()}})
 if(error||typeof data?.enabled!=='boolean')throw Error('Kunne ikkje stadfesta push. Prøv igjen.')
 return data.enabled
}
async function registration(){
 const reg=await navigator.serviceWorker.getRegistration('/Garasjegym/')
 if(!reg?.active||!reg.pushManager)throw Error('Opna GarasjeGym i nettlesaren og prøv igjen.')
 return reg
}
export default function WodPush(){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(true),[message,setMessage]=useState('')
 const supported='serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window
 useEffect(()=>{
  let live=true
  if(supported)registration().then(r=>r.pushManager.getSubscription()).then(s=>s?call('status',s):false).then(v=>{if(live)setEnabled(v)}).catch(e=>{if(live)setMessage(e.message)}).finally(()=>{if(live)setBusy(false)})
  return()=>{live=false}
 },[])
 async function toggle(){
  setBusy(true);setMessage('')
  try{
   if(!enabled&&await Notification.requestPermission()!=='granted')throw Error('Tillat varsling for GarasjeGym i nettlesaren.')
   const reg=await registration()
   let sub=await reg.pushManager.getSubscription()
   if(enabled){
    if(sub){await call('off',sub);await sub.unsubscribe()}
    setEnabled(false)
    return
   }
   const {data,error}=await supabase.functions.invoke('gg-wod-push',{method:'GET'})
   if(error||!data?.publicKey)throw Error('Kunne ikkje henta push-oppsett.')
   const key=Uint8Array.from(atob(data.publicKey.replace(/-/g,'+').replace(/_/g,'/')+'='),c=>c.charCodeAt(0))
   if(sub){await sub.unsubscribe();sub=null}
   sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})
   try{setEnabled(await call('on',sub))}catch(e){await sub.unsubscribe();throw e}
  }catch(e){setMessage(e.name==='Error'?e.message:'Sjekk varslingsløyve i nettlesaren og prøv igjen.')}
  finally{setBusy(false)}
 }
 if(!supported)return <small>Push krev ein nettlesar med støtte for nettvarsling.</small>
 return <div><button type="button" className="secondary-button" aria-pressed={enabled} disabled={busy} onClick={toggle}>{busy?'Sjekkar …':enabled?'WOD-push på · Slå av':'Slå på WOD-push'}</button>{message&&<small role="status" style={{display:'block'}}>{message}</small>}</div>
}
