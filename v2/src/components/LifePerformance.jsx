import {useEffect,useMemo,useRef,useState} from 'react'
import {HeartPulse,ChevronDown,RefreshCw,BarChart3,ChevronRight} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {daysBefore,osloDay,recentMetric} from '../lib/lifePerformance.js'
import {recoveryIntelligence} from '../lib/recoveryIntelligence.js'
import {recoveryTrafficLight} from '../lib/recoveryTrafficLight.js'
import RecoveryTraffic from './RecoveryTraffic.jsx'
import RecoveryExposure from './RecoveryExposure.jsx'
import RecoveryDose from './RecoveryDose.jsx'
import RecoveryWeek from './RecoveryWeek.jsx'
import {newWeek,mondayOf} from '../lib/recoveryWeek.js'
import {readRecoveryHistory} from '../lib/recoveryHistory.js'
import './life-performance.css'
import './recovery-analysis.css'
import RecoveryAnalysis from './RecoveryAnalysis.jsx'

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

export default function LifePerformance({memberId,refreshToken=0,tile=false}){
 const [today,setToday]=useState(()=>osloDay())
 useEffect(()=>{
  const update=()=>setToday(osloDay())
  const timer=setInterval(update,60000)
  document.addEventListener('visibilitychange',update)
  return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',update)}
 },[])
 const [open,setOpen]=useState(false),[link,setLink]=useState('idle'),[metricsResult,setMetricsResult]=useState(null),[logs,setLogs]=useState(null),[historyPartial,setHistoryPartial]=useState(false),[busy,setBusy]=useState(false),[checkin,setCheckin]=useState({date:today})
 const [weekDraft,setWeekDraft]=useState(()=>newWeek(today))
 const week=weekDraft.start===mondayOf(today)?weekDraft:newWeek(today)
 const analysisReading=useRef(false),pending=useRef(null),lastRead=useRef(0)
 useEffect(()=>{lastRead.current=0},[today])
 const [analysisMember,setAnalysisMember]=useState(null)
 useEffect(()=>{setOpen(false);setAnalysisMember(null);lastRead.current=0;setLink('idle');setMetricsResult(null);setLogs(null);setBusy(false);setCheckin({date:osloDay()});setWeekDraft(newWeek(osloDay()));return()=>pending.current?.abort()},[memberId])
 useEffect(()=>{
  if(!open||!memberId)return
  const ctrl=new AbortController()
  setLink('loading')
  callHealth(memberId,{status:'1'},ctrl.signal).then(r=>{if(!ctrl.signal.aborted)setLink(r.status)}).catch(()=>{if(!ctrl.signal.aborted)setLink('unavailable')})
  return()=>ctrl.abort()
 },[open,memberId,today])
 useEffect(()=>{
  if(!memberId||tile&&!open)return
  const ctrl=new AbortController()
  setLogs(null);setHistoryPartial(false)
  readRecoveryHistory(supabase,{memberId,today,signal:ctrl.signal,days:28}).then(data=>{if(!ctrl.signal.aborted&&data){setLogs(data.logs);setHistoryPartial(data.partial)}}).catch(()=>{})
  return()=>ctrl.abort()
 },[memberId,today,refreshToken,tile,open])
 async function refresh(){
  if(busy||link!=='configured'||pending.current&&!pending.current.signal.aborted)return
  const ctrl=new AbortController();pending.current?.abort();pending.current=ctrl;setBusy(true);lastRead.current=Date.now()
  try{
   const r=await callHealth(memberId,{start:daysBefore(today,27),end:today},ctrl.signal)
   if(ctrl.signal.aborted)return
   if(r.status==='read-only')setMetricsResult({...r,fetchedDay:today})
   else setMetricsResult(prev=>prev?.status==='read-only'?{...prev,refreshError:r.status}:{error:r.status})
  }catch{if(!ctrl.signal.aborted)setMetricsResult(prev=>prev?.status==='read-only'?{...prev,refreshError:'unavailable'}:{error:'unavailable'})}
  finally{if(pending.current===ctrl)pending.current=null;if(!ctrl.signal.aborted){lastRead.current=Date.now();setBusy(false)}}
 }
 // Lazy refresh on open; at most once per five hours while open.
 // Opening the existing panel is the opt-in; there is no startup/background poll.
 useEffect(()=>{
  if(!open||!memberId||analysisReading.current||link!=='configured'||busy)return
  const maybeRefresh=()=>{
   if(analysisReading.current||document.visibilityState==='hidden'||lastRead.current>0&&Date.now()-lastRead.current<5*3600000)return
   refresh()
  }
  maybeRefresh()
  const interval=setInterval(maybeRefresh,60000)
  document.addEventListener('visibilitychange',maybeRefresh)
  return()=>{clearInterval(interval);document.removeEventListener('visibilitychange',maybeRefresh)}
 },[open,memberId,today,link,busy,metricsResult])
 const current=checkin.date===today?checkin:{date:today}
 const advice=useMemo(()=>recoveryIntelligence({today,checkin,history:logs===null?null:{logs,partial:historyPartial},health:metricsResult}),[today,checkin,logs,historyPartial,metricsResult])
 const traffic=useMemo(()=>recoveryTrafficLight({today,checkin,history:logs===null?null:{logs,partial:historyPartial},advice,health:metricsResult}),[today,checkin,logs,historyPartial,advice,metricsResult])
 const toggleException=field=>setCheckin({...current,[field]:current[field]!==true})
 const hasException=current.pain===true||current.sick===true
 const weekAdvice=traffic.tone==='red'?{level:'rest',label:traffic.label}:traffic.tone==='orange'?{level:'adapt',label:traffic.label}:advice
 if(!memberId)return null
 const details=<div className="gg-life-body">
   <RecoveryTraffic signal={traffic} level={advice.level}/>
   <details className="gg-life-exception">
    <summary>{hasException?'Meldt avvik · endre':'Meld avvik (valfritt)'}</summary>
    <div className="gg-life-choices">
     <button type="button" aria-pressed={current.pain===true} onClick={()=>toggleException('pain')}>Smerte / ubehag</button>
     <button type="button" aria-pressed={current.sick===true} onClick={()=>toggleException('sick')}>Sjukdomskjensle</button>
     {hasException&&<button type="button" onClick={()=>setCheckin({date:today})}>Fjern meldingar</button>}
    </div>
    <small>Berre ved behov. Meldinga blir ikkje lagra eller delt med PT.</small>
   </details>
   <details className="gg-life-dose"><summary>Grunnlag for vurderinga</summary>
    <div className="gg-life-grid">{advice.signals.map(s=><div key={s.key} className="gg-life-metric"><small>{s.label}</small><strong>{s.status==='changed'?'Vedvarande avvik':s.acute?'Nyleg avvik':s.status==='no-persistent-change'?'Ingen vedvarande endring':'For lite data'}</strong><small>{s.baselineDays} dagar normalnivå · {s.recentDays}/4 nylege dagar</small></div>)}</div>
    {advice.exerciseTrend?.status==='available'&&<div className="gg-life-metric"><strong>Øvingsvolum mot eigen historikk</strong>
     {advice.exerciseTrend.higher.length?advice.exerciseTrend.higher.slice(0,3).map(t=>{const m=t.kg||t.reps,unit=t.kg?'kg × reps':'reps';return <small key={t.key}>{t.name}: {Math.round(m.value)} mot {Math.round(m.reference)} {unit} (median, {t.baselineDays} tidlegare treningsdagar)</small>}):<small>Ingen tydeleg auke i dei samanliknbare øvingane.</small>}
     <small>Siste registrerte øvingsdag mot dag 8–28. Registrert volum, ikkje fysiologisk belastning.</small>
    </div>}
    {advice.mechanical?.profiles.length>0&&<div className="gg-life-metric"><strong>Rørsleeksponering</strong>
     {advice.mechanical.profiles.slice(0,3).map(t=><small key={t.key}>{t.label}: {t.days7} av siste 7 dagar{t.baseline!==null?' · '+t.baseline+' dagar typisk i førre 3 veker':''}{t.aboveUsual?' · fleire registrerte dagar enn vanleg':''}</small>)}
     <small>Berre klassifiserte, registrerte øvingar; ikkje mål på kraft, sener, ledd eller restitusjon.{advice.mechanical.status!=='available'?' Avgrensa samanlikningsgrunnlag.':''}</small>
    </div>}
    {advice.activity?.status&&advice.activity.status!=='unavailable'&&<div className="gg-life-metric"><strong>Samla treningsfrekvens</strong>
     <small>{advice.activity.combinedDays!==null?('Registrerte treningsdagar siste veke: '+advice.activity.combinedDays+' av 7 (Garmin + GarasjeGym)'):'Garmin: '+advice.activity.garminDays+' registrerte treningsdagar siste veke'}</small>
     {advice.activity.garminOnlyDays!==null&&<small>Garmin på {advice.activity.garminOnlyDays} dagar utan GG-logg; {advice.activity.overlapDays} dagar med GG-logg.</small>}
     {advice.activity.impactDays>0&&<small>Løp / hopp: {advice.activity.impactDays} registrerte dagar frå begge kjelder, ikkje tal på økter.</small>}
     {advice.activity.groups.slice(0,3).map(g=><small key={g.kind}>{g.label} · {Math.round(g.seconds/60)} min på Garmin</small>)}
     <small>Same kalenderdag tel ein gong. Ingen automatisk øktsamanfletting eller summering av treningsminutt på tvers av kjelder.{advice.activity.status==='partial'||!advice.activity.historyComplete?' Ufullstendig datagrunnlag.':''}</small>
    </div>}
    <p>Gjeld endringar frå eige normalnivå, ikkje målt restitusjon eller medisinsk godkjenning. Treningshistorikk: {advice.quality.history==='available'?'registrerte økter':advice.quality.history==='partial'?'ufullstendig':'ikkje tilgjengeleg'}.</p>
   </details>
   {!tile&&<button type="button" className="gg-life-sync" onClick={()=>setAnalysisMember(memberId)} disabled={busy}><BarChart3 size={16}/> Restitusjonsanalyse</button>}
   <RecoveryWeek week={week} onChange={setWeekDraft} today={today} history={logs===null?null:{logs,partial:historyPartial}} advice={weekAdvice}/>
   <RecoveryExposure history={logs===null?null:{logs,partial:historyPartial}} today={today}/>
   <RecoveryDose history={logs===null?null:{logs,partial:historyPartial}} today={today}/>
   <div className="gg-life-health"><div className="gg-life-heading"><h4>Garmin</h4>{!tile&&link==='configured'&&<button type="button" className="gg-life-sync" onClick={refresh} disabled={busy}><RefreshCw size={15}/>{busy?'Hentar…':'Hent frå Garmin'}</button>}</div>
    {link==='loading'?<p>Kontrollerer tilkopling…</p>:link==='disabled'?<p>Personleg Garmin-pilot er ikkje aktivert.</p>:link==='not-owner'?<p>Garmin er ikkje kopla til denne kontoen.</p>:link!=='configured'?<p>Garmin-tilkopling ikkje tilgjengeleg.</p>:!metricsResult?<p>{busy?'Hentar dagens data…':'Garmin-data blir henta når du opnar dette området.'}</p>:metricsResult.error?<p role="status">{metricsResult.error==='try-later'?'Vent litt før du prøver igjen.':'Kunne ikkje hente Garmin-data. Prøv igjen seinare.'}</p>:<>
     <div className="gg-life-grid">{metrics.map(([key,label,unit])=>{const m=recentMetric(metricsResult.days||[],key,today);return <div key={key} className="gg-life-metric"><small>{label}</small><strong>{metricText(key,m.latest,unit)}</strong><small>{m.date?'Målt '+m.date:'Ingen data siste 7 dagar'}</small>{m.difference!==null&&<small>{m.difference>0?'+':''}{key==='sleepSeconds'?Math.round(m.difference/60)+' min':Math.round(m.difference)+' '+unit} vs. førre 7 dagar</small>}</div>})}</div>
     <small>Trendar er ikkje eit mål på om kroppen er ferdig restituert. {Object.values(metricsResult.sources||{}).some(s=>s==='unavailable'||s==='partial')?'Nokre datakjelder var ikkje tilgjengelege. ':''}Henta {new Date(metricsResult.syncedAt).toLocaleString('nn-NO',{timeZone:'Europe/Oslo'})}.</small>
    </>}
   </div>
   <p className="gg-life-note">Ved vedvarande utmatting, sjukdomskjensle eller smerter bør du få ei fagleg vurdering.</p>
  </div>
 const closeAnalysis=()=>{setAnalysisMember(null);if(tile){pending.current?.abort();pending.current=null;setBusy(false);setOpen(false)}}
 return <section className={tile?'gg-life-tile-wrap':'gg-life'} aria-label="Helse og restitusjon">
  {tile?<button type="button" className="gg-dash-card gg-recovery-tile" data-tone="slate" aria-haspopup="dialog" onClick={()=>{setOpen(true);setAnalysisMember(memberId)}}><span className="gg-dash-label"><HeartPulse aria-hidden="true"/>Restitusjon</span><strong className="gg-dash-value" data-recovery-tone={metricsResult?.status==='read-only'&&!metricsResult.refreshError&&metricsResult.fetchedDay===today&&Date.now()-Date.parse(metricsResult.syncedAt)<5*3600000?traffic.tone:'unknown'}>{metricsResult?.status==='read-only'&&!metricsResult.refreshError&&metricsResult.fetchedDay===today&&Date.now()-Date.parse(metricsResult.syncedAt)<5*3600000&&traffic.tone!=='unknown'?({green:'Følg planen',orange:'Tilpass økta',red:'Prioriter ro'}[traffic.tone]||'Ukjent'):'Sjå status'}</strong><small className="gg-dash-detail">{metricsResult?.status==='read-only'?'Garmin · historikk':'Garmin + trening'}</small><span className="gg-recovery-open">Sjå analyse <ChevronRight size={12} aria-hidden="true"/></span></button>:<button className="gg-life-toggle" type="button" aria-expanded={open} onClick={()=>{if(open){pending.current?.abort();setBusy(false);setAnalysisMember(null)}setOpen(v=>!v)}}>
   <HeartPulse size={19} aria-hidden="true"/><span><strong>Helse og restitusjon</strong><small>{traffic.tone==='unknown'?'Treningssignal og analyse':traffic.label}</small></span><ChevronDown size={17} aria-hidden="true"/>
  </button>}
  {!tile&&open&&details}
  {open&&analysisMember===memberId&&<RecoveryAnalysis key={memberId+':'+today} today={today} history={logs===null?null:{logs,partial:historyPartial}} recent={metricsResult} traffic={traffic} signals={advice.signals} link={link} canFetch={link==='configured'} parentBusy={busy} lastRead={lastRead}
   readWindow={async(params,signal)=>{analysisReading.current=true;try{return await callHealth(memberId,params,signal)}finally{analysisReading.current=false}}} readWideHistory={signal=>readRecoveryHistory(supabase,{memberId,today,signal,days:56})}
   onRecent={setMetricsResult} onClose={closeAnalysis} extra={tile?details:null}/>}
 </section>
}
