import {useEffect,useRef,useState} from 'react'
import {Watch} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
const enabled=import.meta.env.VITE_GG_WATCH_ENABLED==='true'
const endpoint=String(import.meta.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')+'/functions/v1/garasjegym-watch/member'
const publicKey=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
export default function WatchSendButton({wodId,memberId}){
 const [status,setStatus]=useState(''),[busy,setBusy]=useState(false)
 const alive=useRef(true),lock=useRef(false)
 useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[])
 if(!enabled||!supabase||!publicKey||!memberId||!wodId)return null
 async function send(){
  if(lock.current)return
  lock.current=true;setBusy(true);setStatus('Lagar klokkeøkt …')
  try{
   const {data,error}=await supabase.auth.getSession()
   if(error||data?.session?.user?.id!==memberId)throw Error('Opne ditt eige WOD-kort og logg inn på nytt.')
   const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json',apikey:publicKey,Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({action:'sendWod',body:{wodId}}),cache:'no-store',credentials:'omit',redirect:'error'})
   if(!response.ok)throw Error(response.status===409?'Kople til klokka under Mi side → Garmin-klokke først.':response.status===422?'Denne WOD-en kan ikkje køyrast på klokka enno.':response.status===404?'Økta er ikkje tilgjengeleg for klokka di.':'Kunne ikkje senda økta. Prøv igjen.')
   const result=await response.json()
   if(!Number.isInteger(result.queued)||result.queued<1)throw Error('Overføring ikkje stadfesta.')
   if(alive.current)setStatus('Lagt i kø til '+(result.queued===1?'klokka di':result.queued+' klokker')+'. Opne GG på klokka. Økta kjem fremst i biblioteket når ho blir henta. Brukar doseringsnivået på klokka.')
  }catch(e){if(alive.current)setStatus(e.message||'Overføring feila.')}finally{lock.current=false;if(alive.current)setBusy(false)}
 }
 return <div className="gg-watch-send"><button type="button" className="secondary-button" disabled={busy} onClick={send}><Watch size={18}/> {busy?'Sender …':'Send til klokka'}</button>{status&&<small role="status" aria-live="polite">{status}</small>}</div>
}
