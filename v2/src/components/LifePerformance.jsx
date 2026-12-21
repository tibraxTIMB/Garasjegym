import {useEffect,useRef,useState} from 'react'
import {HeartPulse,ChevronDown,RefreshCw} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {daysBefore,osloDay,recentMetric,recoveryAdvice} from '../lib/lifePerformance.js'
import RecoveryExposure from './RecoveryExposure.jsx'
import './life-performance.css'

const choices=[
 ['energy','Overskot',[['low','Lågt'],['normal','Normalt'],['high','Godt']]],
 ['sleep','Søvn',[['poor','Dårleg'],['normal','Greitt'],['good','God']]],
 ['pain','Smerter eller ubehag',[[false,'Nei'],[true,'Ja']]],
 ['sick','Sjukdomskjensle',[[false,'Nei'],[true,'Ja']]]
]
const metrics=[['hrvMs','Nattleg HRV','ms'],['restingBpm','Kvilepuls','bpm'],['stress','Stress',''],['sleepSeconds','Søvn',''],['steps','Steg','']]
function metricText(key,v,unit){if(v==null)return '—';if(key==='sleepSeconds')return Math.floor(v/3600)+'t '+Math.floor(v%3600/60)+'m';return Math.round(v)+(unit?' '+unit:'')}
async function callHealth(memberId,params,signal){
 if(!supabase)return {status:'unavailable'}
 const {data:{session}}=await supabase.auth.getSession()
 if(!session||session.user.id!==memberId)return {status:'unavailable'}
 const base=import.meta.env.VITE_SUPABASE_URL,key=import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY||import.meta.env.VITE_SUPABASE_ANON_KEY
 if(!base||!key)return {status:'unavailable'}
 const res=await fetch(base+'/functions/v1/garasjegym-garmin-health?'+new URLSearchParams(params),{method:'POST',headers:{Authorization:'Bearer '+session.access_token,apikey:key},cache:'no-store',signal})
 if(res.status===403)return {status:'not-owner'}
 if(res.status===429)return {status:'try-later'}
 if(!res.ok)return {status:res.status===503?'unavailable':'error'}
 return res.json()
}

export default function LifePerformance({memberId}){
 const today=osloDay()
 const [open,setOpen]=useState(false),[link,setLink]=useState('idle'),[metricsResult,setMetricsResult]=useState(null),[logs,setLogs]=useState(null),[historyPartial,setHistoryPartial]=useState(false),[busy,setBusy]=useState(false),[checkin,setCheckin]=useState({date:today})
 const pending=useRef(null)
 useEffect(()=>{setOpen(false);setLink('idle');setMetricsResult(null);setLogs(null);setBusy(false);setCheckin({date:osloDay()});return()=>pending.current?.abort()},[memberId])
 useEffect(()=>{
  if(!open||!memberId)return
  const ctrl=new AbortController()
  setLink('loading');setLogs(null);setHistoryPartial(false)
  callHealth(memberId,{status:'1'},ctrl.signal).then(r=>{if(!ctrl.signal.aborted)setLink(r.status)}).catch(()=>{if(!ctrl.signal.aborted)setLink('unavailable')})
  supabase?.from('workout_logs').select('id,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,result_data,workout_exercises(id,exercise_id,exercise_name,sort_order,workout_sets(id,set_number,reps,load_kg,height_cm,time_seconds))').eq('member_id',memberId).gte('workout_date',daysBefore(today,6)).lte('workout_date',today).order('workout_date',{ascending:false}).order('id',{ascending:true}).limit(101).abortSignal(ctrl.signal).then(({data,error})=>{if(!ctrl.signal.aborted&&!error){setHistoryPartial((data||[]).length>100);setLogs((data||[]).slice(0,100))}}).catch(()=>{})
  return()=>ctrl.abort()
 },[open,memberId,today])
 async function refresh(){
  if(busy||link!=='configured')return
  const ctrl=new AbortController();pending.current?.abort();pending.current=ctrl;setBusy(true)
  try{
   const r=await callHealth(memberId,{start:daysBefore(today,27),end:today},ctrl.signal)
   if(ctrl.signal.aborted)return
   if(r.status==='read-only')setMetricsResult(r)
   else setMetricsResult({error:r.status})
  }catch{if(!ctrl.signal.aborted)setMetricsResult({error:'unavailable'})}
  finally{if(!ctrl.signal.aborted)setBusy(false)}
 }
 const current=checkin.date===today?checkin:{date:today}
 const advice=recoveryAdvice({checkin:current,logs,today})
 const setChoice=(field,value)=>setCheckin({...current,[field]:value})
 if(!memberId)return null
 return <section className="gg-life" aria-label="Helse og restitusjon">
  <button className="gg-life-toggle" type="button" aria-expanded={open} onClick={()=>{if(open){pending.current?.abort();setBusy(false);setMetricsResult(null)}setOpen(v=>!v)}}>
   <HeartPulse size={19} aria-hidden="true"/><span><strong>Helse og restitusjon</strong><small>{advice.label}</small></span><ChevronDown size={17} aria-hidden="true"/>
  </button>
  {open&&<div className="gg-life-body">
   <div className="gg-life-advice" data-level={advice.level}><strong>{advice.label}</strong><p>{advice.reason}</p></div>
   <div className="gg-life-checkin"><h4>Dagsform</h4>
    {choices.map(([field,label,options])=><fieldset key={field}><legend>{label}</legend><div className="gg-life-choices">{options.map(([value,text])=><button key={String(value)} type="button" aria-pressed={current[field]===value} onClick={()=>setChoice(field,value)}>{text}</button>)}</div></fieldset>)}
    <small>Innsjekken blir berre halden i minnet medan panelet er i bruk. Han blir ikkje lagra eller delt med PT.</small>
   </div>
   <RecoveryExposure history={logs===null?null:{logs,partial:historyPartial}} today={today}/>
   <div className="gg-life-health"><div className="gg-life-heading"><h4>Garmin</h4>{link==='configured'&&<button type="button" className="gg-life-sync" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy?'Hentar…':'Hent data'}</button>}</div>
    {link==='loading'?<p>Kontrollerer tilkopling…</p>:link==='disabled'?<p>Personleg Garmin-pilot er ikkje aktivert.</p>:link==='not-owner'?<p>Garmin er ikkje kopla til denne kontoen.</p>:link!=='configured'?<p>Garmin-tilkopling ikkje tilgjengeleg.</p>:!metricsResult?<p>Hent data når du ønskjer. Ingen automatisk synkronisering enno.</p>:metricsResult.error?<p role="status">{metricsResult.error==='try-later'?'Vent litt før du prøver igjen.':'Kunne ikkje hente Garmin-data. Prøv igjen seinare.'}</p>:<>
     <div className="gg-life-grid">{metrics.map(([key,label,unit])=>{const m=recentMetric(metricsResult.days||[],key,today);return <div key={key} className="gg-life-metric"><small>{label}</small><strong>{metricText(key,m.latest,unit)}</strong><small>{m.date?'Målt '+m.date:'Ingen data siste 7 dagar'}</small>{m.difference!==null&&<small>{m.difference>0?'+':''}{key==='sleepSeconds'?Math.round(m.difference/60)+' min':Math.round(m.difference)+' '+unit} vs. førre 7 dagar</small>}</div>})}</div>
     <small>Trendar er ikkje eit mål på om kroppen er ferdig restituert. {Object.values(metricsResult.sources||{}).includes('unavailable')?'Nokre datakjelder var ikkje tilgjengelege. ':''}Henta {new Date(metricsResult.syncedAt).toLocaleString('nn-NO',{timeZone:'Europe/Oslo'})}.</small>
    </>}
   </div>
   <p className="gg-life-note">Ved vedvarande utmatting, sjukdomskjensle eller smerter bør du få ei fagleg vurdering.</p>
  </div>}
 </section>
}
