import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'

export default function CrossFitCollection(){
 const [days,setDays]=useState(null)
 useEffect(()=>{
  let live=true
  ;(async()=>{
   try{
    const {data,error}=await supabase.from('gg_crossfit_import_days').select('source_date,status,wod_count,source_url').order('source_date',{ascending:false}).limit(90)
    if(live)setDays(error?[]:data||[])
   }catch{if(live)setDays([])}
  })()
  return ()=>{live=false}
 },[])
 const rest=days?.filter(d=>d.status==='rest_day')||[]
 return <section className="librarium-plan-heading" style={{display:'grid',gap:8}} aria-label="CrossFit.com import">
  <a href="https://www.crossfit.com/workout" target="_blank" rel="noopener noreferrer">Opna dagens WOD på CrossFit.com</a>
  <small>Ekstern treningsprogrammering. GarasjeGym er ikkje tilknytt eller godkjend av CrossFit.</small>
  {days===null?<small>Hentar importstatus …</small>:days.length?<small>Siste stadfesta import: {days[0].source_date} · {days[0].status==='rest_day'?'Kviledag':days[0].wod_count+' variantar'}</small>:<small>Ingen stadfesta import enno. Automatisk import krev godkjend kjelde.</small>}
  {rest.length>0&&<details><summary>Kviledagar ({rest.length})</summary><ul>{rest.map(d=><li key={d.source_date}>{d.source_date} · Kviledag</li>)}</ul></details>}
 </section>
}
