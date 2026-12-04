import {useEffect,useRef,useState} from 'react'
import {checkGarminPreflight} from '../lib/eisenbrueckeJob.js'
const INTERVAL=30000,MAX_CHECKS=20
export default function GarminPreflight({code,job,onAuthorize}){
 const [enabled,setEnabled]=useState(false),[row,setRow]=useState(null),[error,setError]=useState(''),[checking,setChecking]=useState(false),[attempts,setAttempts]=useState(0)
 const authorize=useRef(onAuthorize)
 useEffect(()=>{authorize.current=onAuthorize},[onAuthorize])
 useEffect(()=>{
  if(!enabled)return
  let alive=true,timer=null,count=0
  const controller=new AbortController()
  async function check(){
   if(!alive)return
   setChecking(true);setError('');count++;setAttempts(count)
   try{
    await authorize.current()
    if(!alive)return
    const [next]=await checkGarminPreflight(code,[job],{signal:controller.signal})
    if(!alive)return
    setRow(next)
    if(next.status==='not-found'&&count<MAX_CHECKS){timer=setTimeout(check,INTERVAL)}
    else setEnabled(false)
   }catch{if(alive){setError('Kontrollen stoppa. Sjekk lokal bru og innlogging før du prøver igjen.');setEnabled(false)}}
   finally{if(alive)setChecking(false)}
  }
  check()
  return()=>{alive=false;clearTimeout(timer);controller.abort()}
 },[enabled,code,job])
 return <div className="gg-werkstatt-preview" aria-label="GARMIN BRÜCKE førehandskontroll">
  <h5>GARMIN BRÜCKE · vent på klokka</h5>
  <p>Kontrollerer vald økt med 30 sekund mellom kontrollane, maksimalt 20 gonger medan panelet er ope. Ingen automatisk skriving.</p>
  <button type="button" onClick={()=>{if(enabled){setEnabled(false);setChecking(false)}else{setRow(null);setAttempts(0);setEnabled(true)}}}>{enabled?'Stopp automatisk kontroll':'Start automatisk kontroll'}</button>
  <p role="status" aria-live="polite">{checking?'Kontrollerer …':row?.message||'Ikkje starta'}{attempts>0?' · '+attempts+'/'+MAX_CHECKS:''}</p>
  {error&&<p role="alert">{error}</p>}
  {row?.status==='not-found'&&!enabled&&attempts===MAX_CHECKS&&<p>Ingen sikker aktivitet funnen innan tidsgrensa. Start ein ny kontroll når klokka er synkronisert.</p>}
  {row?.canReview&&<p>Bruk «Finn eksisterande Garmin-aktivitet» for å kontrollera det konkrete endringsforslaget.</p>}
 </div>
}
