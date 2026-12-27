import {useEffect,useRef,useState} from 'react'
import {interval,readMilestone} from '../lib/workoutMilestone.js'
import {durationLabel} from '../lib/trainingActivity.js'
import './workout-milestone.css'

function Leaders({title,rows,count}){
 if(!rows.length)return null
 return <section><h3>{title}</h3>{rows.map(({name,n})=>
  <div className="gg-medal-line" key={name}>
   <span>{name}</span><i aria-hidden="true"><b style={{width:100*n/count+'%'}}/></i>
   <strong>{n} {n===1?'økt':'økter'}</strong>
  </div>)}</section>
}

export function MedalCard({stats,onDone}){
 const ref=useRef(null)
 const {count,kg,seconds,timed,exercises,muscles}=stats
 useEffect(()=>{
  const el=ref.current
  if(typeof el.showModal==='function')el.showModal()
  else el.setAttribute('open','')
  return ()=>el.close?.()
 },[])
 return <dialog ref={ref} className="gg-medal" aria-labelledby="gg-medal-title" onCancel={onDone}>
  <div className="gg-medal-body">
   <div className="gg-medal-kicker">GarasjeGym · Milepæl</div>
   <div className="gg-medal-award">
    <svg viewBox="0 0 300 140" aria-hidden="true">
     <circle cx="150" cy="70" r="65" fill="#29231c" stroke="currentColor" strokeWidth="3"/>
     <circle cx="150" cy="70" r="59" fill="none" stroke="currentColor" opacity=".45"/>
     {[1,-1].map(side=><g key={side} transform={'translate(150 70) scale('+side+' 1)'} fill="currentColor">
      {Array.from({length:8},(_,i)=><path key={i} transform={'rotate('+(i*11-39)+')'} d="M73 4 Q68 -6 75 -15 Q81 -7 73 4 M77 4 Q81 -7 93 -9 Q88 2 77 4"/>)}
      <path d="M119 -20 l3 8 8 3 -8 3 -3 8 -3 -8 -8 -3 8 -3Z"/>
     </g>)}
    </svg>
    <h2 id="gg-medal-title"><span aria-hidden="true">★</span>{count}<small>økter</small></h2>
   </div>
   <p className="gg-medal-cheer">{count===25?'Dei første 25 er i boks!':count===100?'Hundre økter i boks!':count%100===0?'Endå eit hundretal i loggen!':'Godt jobba!'} Neste mål er {count+interval}.</p>
   <div className="gg-medal-totals">
    <div>Registrert tid<strong>{durationLabel(seconds||null)}</strong>{timed<count&&<small>{timed} av {count} økter</small>}</div>
    <div>Løfta totalt<strong>{kg?String(Math.round(kg*100)/100).replace('.',',').replace(/\B(?=(\d{3})+(?!\d))/g,' ')+' kg':'–'}</strong><small>Vekt × repetisjonar</small></div>
   </div>
   <Leaders title="Mest brukte øvingar" rows={exercises} count={count}/>
   <Leaders title="Mest brukte muskelgrupper" rows={muscles} count={count}/>
   <p className="gg-medal-note">Frå heile loggen din. {muscles.length?'Muskelgrupper er baserte på hovudmusklane i øvingane. ':''}Berre registrerte tal er med.</p>
  </div>
  <button type="button" onClick={onDone}>Ferdig</button>
 </dialog>
}

export default function WorkoutMilestone({client,memberId,workoutId,visible}){
 const [stats,setStats]=useState(null)
 const displayed=useRef(false)
 const key='gg:milestone:'+memberId+':'
 useEffect(()=>{
  let current=true
  const seen=count=>{try{return localStorage.getItem(key+count)==='1'}catch{return false}}
  readMilestone(client,memberId,workoutId,()=>current,seen).then(result=>{
   if(current&&result)setStats(result)
  }).catch(()=>{}) // An optional celebration must never block the saved workout.
  return ()=>{current=false}
 },[client,memberId,workoutId,key])
 useEffect(()=>{
  if(!stats)return
  if(!visible){if(displayed.current)setStats(null);return}
  displayed.current=true
  try{localStorage.setItem(key+stats.count,'1')}catch{}
 },[stats,visible,key])
 return stats&&visible?<MedalCard stats={stats} onDone={()=>setStats(null)}/>:null
}
