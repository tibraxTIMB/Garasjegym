import {useEffect,useMemo,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {MUSCLE_LABELS} from '../lib/anatomicalIntelligence.js'
import {muscleFocusIndex,focusRoles} from '../lib/muscleFocus.js'
const labels={primary:'Primær',secondary:'Sekundær',stabilizing:'Stabilisering'}
const modes={strength:'Styrke',power:'Eksplosiv',mixed:'Samansett',endurance:'Kondisjon',stability:'Stabilitet',technique:'Teknikk'}
export default function MuscleFocus(){
 const [rows,setRows]=useState([]),[status,setStatus]=useState('loading'),[muscle,setMuscle]=useState(null),[role,setRole]=useState('primary')
 useEffect(()=>{let active=true;async function load(){try{
  let rows=[]
  for(let offset=0;offset<10000;offset+=500){
   const {data,error}=await supabase.from('exercises').select('id,name,category,equipment,is_active').eq('is_active',true).order('id').range(offset,offset+499)
   if(error)throw error
   rows.push(...(data||[]))
   if((data||[]).length<500){if(active){setRows(rows);setStatus('ready')}return}
  }
  if(active)setStatus('partial')
 }catch{if(active)setStatus('error')}}load();return()=>{active=false}},[])
 const index=useMemo(()=>muscleFocusIndex(rows),[rows]),group=index.groups[muscle]
 return <section className="gg-leo-muscle-focus" aria-label="Øvingsbibliotek etter muskelgruppe">
  <small>Aktive øvingar · anatomiske roller er førebelse faglege klassifiseringar, ikkje målt belastning.</small>
  {status==='loading'?<p role="status">Hentar øvingsbibliotek …</p>:status!=='ready'?<p role="alert">Kunne ikkje henta eit komplett øvingsbibliotek.</p>:<>
  <div className="gg-leo-muscle-grid" role="group" aria-label="Vel fokusområde">{Object.entries(MUSCLE_LABELS).map(([id,label])=><button key={id} type="button" aria-pressed={muscle===id} onClick={()=>{setMuscle(id);setRole('primary')}}>{label}<small>{index.groups[id].primary.length} primære</small></button>)}</div>
  {group&&<><h3>{MUSCLE_LABELS[muscle]}</h3><div className="gg-wod-levels" role="group" aria-label="Anatomisk rolle">{focusRoles.map(r=><button type="button" key={r} aria-pressed={r===role} onClick={()=>setRole(r)}>{labels[r]} · {group[r].length}</button>)}</div>
  {group[role].length?group[role].map(ex=><article className="gg-leo-focus-exercise" key={ex.id}><strong>{ex.name}</strong><small>{[ex.equipment,modes[ex.mode]||ex.mode].filter(Boolean).join(' · ')}</small></article>):<p>Ingen klassifiserte øvingar med denne rolla.</p>}</>}
  {index.unclassified.length>0&&<details><summary>{index.unclassified.length} aktive øvingar utan profil</summary><p>{index.unclassified.join(' · ')}</p></details>}
  <small>Primær rolle er eit startpunkt for eige øvingsval. Mobilitet blir ikkje rangert som styrke.</small></>}
 </section>
}
