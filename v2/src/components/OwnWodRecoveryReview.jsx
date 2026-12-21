import {useEffect,useMemo,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {osloDay} from '../lib/lifePerformance.js'
import {readRecoveryHistory} from '../lib/recoveryHistory.js'
import {plannedExposureOverlap} from '../lib/recoveryExposure.js'
import './life-performance.css'

export default function OwnWodRecoveryReview({items=[]}){
 const [open,setOpen]=useState(false),[loading,setLoading]=useState(false),[history,setHistory]=useState(null)
 const today=osloDay()
 useEffect(()=>{
  if(!open)return
  const ctrl=new AbortController()
  setLoading(true);setHistory(null)
  ;(async()=>{
   try{const auth=await supabase?.auth.getUser();if(ctrl.signal.aborted||!auth?.data?.user?.id)return
    const data=await readRecoveryHistory(supabase,{memberId:auth.data.user.id,today,signal:ctrl.signal,days:7})
    if(!ctrl.signal.aborted)setHistory(data)
   }catch{}finally{if(!ctrl.signal.aborted)setLoading(false)}
  })()
  return()=>ctrl.abort()
 },[open,today])
 const review=useMemo(()=>plannedExposureOverlap(items,history?.logs??null,{today,partial:history?.partial===true}),[items,history,today])
 return <details className="gg-life-wod-review" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
  <summary>Vurder belastning mot mi siste treningsveke</summary>
  {open&&<div className="gg-life-wod-body">
   {loading?<p>Hentar di treningshistorie …</p>:review.status!=='available'?<p>Treningshistorikken er ikkje tilgjengeleg.</p>:review.matches.length?<><strong>Gjenteken eksponering i planlagd økt</strong>{review.matches.map(m=><div className="gg-exposure-row" key={m.key}><div><strong>{m.label}</strong><small>Plan: {m.plannedNames.join(' · ')}</small></div><span><b>{m.days3}/3</b><small>{m.days7}/7 dagar</small></span></div>)}<p>Vurder dosering, variasjon eller ei lettare økt. Du vel sjølv om planen skal endrast.</p></>:<p>Ingen gjentekne mønster funne etter denne regelen. Det er ikkje det same som at du er restituert.</p>}
   {review.partial&&review.status==='available'&&<p>Historikken kan vere ufullstendig.</p>}
   <small>Berre dine eigne registrerte økter. Planlagde øvingar er ikkje gjennomført arbeid; dette er eit råd, ikkje ein medisinsk kontroll.</small>
  </div>}
 </details>
}
