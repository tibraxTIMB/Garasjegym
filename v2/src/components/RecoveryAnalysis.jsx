import {useEffect,useMemo,useRef,useState} from 'react'
import {Activity,CalendarDays,BarChart3,X,RefreshCw} from 'lucide-react'
import {daysBefore} from '../lib/lifePerformance.js'
import {recoveryPatternAnalysis} from '../lib/recoveryPatternAnalysis.js'
import RecoveryOverview from './RecoveryOverview.jsx'
import RecoveryAdaptive from './RecoveryAdaptive.jsx'

const date=d=>d?.slice(8,10)+'.'+d?.slice(5,7)+'.'
const round=(v,n=0)=>v==null?'—':v.toLocaleString(['nn-NO','nb-NO','en-GB'],{minimumFractionDigits:n,maximumFractionDigits:n})
const sleep=v=>v==null?'—':Math.floor(Math.round(v/60)/60)+'t '+Math.round(v/60)%60+'m'
const ready=(r,today)=>r?.status==='read-only'&&r.fetchedDay===today
const waiting=(ms,signal)=>new Promise(resolve=>{
 if(ms<=0||signal.aborted)return resolve()
 const done=()=>{clearTimeout(timer);signal.removeEventListener('abort',done);resolve()}
 const timer=setTimeout(done,ms)
 signal.addEventListener('abort',done,{once:true})
})
function Metric({value,format=round,max=7}){
 return <><strong>{format(value?.mean??null)}</strong>{value?.n!==max&&<small className="gg-analysis-n">{value?.n??0}/{max}</small>}</>
}
function Pair({title,first,second,unit,min=4,format=null}){
 const ok=first?.n>=min&&second?.n>=min
 const show=v=>format?format(v):round(v,1)+' '+unit
 return <div className="gg-analysis-pair"><span>{title}</span><div><strong>{ok?show(first.mean):'—'}</strong><small>{first?.n??0} målingar</small></div><div><strong>{ok?show(second.mean):'—'}</strong><small>{second?.n??0} målingar</small></div></div>
}

export default function RecoveryAnalysis({today,history,recent,traffic,signals,link,canFetch,parentBusy=false,readWindow,readWideHistory,lastRead,onRecent,onClose,extra=null}){
 const dialog=useRef(null),pending=useRef(null)
 const [older,setOlder]=useState(null),[wide,setWide]=useState(null),[span,setSpan]=useState(28),[busy,setBusy]=useState(''),[notice,setNotice]=useState('')
 const [metric,setMetric]=useState('hrvMs'),[tab,setTab]=useState('day')
 useEffect(()=>{
  const el=dialog.current
  if(el&&!el.open)el.showModal()
  return()=>{pending.current?.abort();if(el?.open)el.close()}
 },[])
 const windows=useMemo(()=>[
  ...(ready(recent,today)?[{start:daysBefore(today,27),end:today,result:recent}]:[]),
  ...(span===56&&older?[{start:daysBefore(today,55),end:daysBefore(today,28),result:older}]:[])
 ],[recent,today,older,span])
 const report=useMemo(()=>recoveryPatternAnalysis({today,span,history:span===56?wide:history,windows}),[today,span,wide,history,windows])
 const load=async (next,force=false)=>{
  if(parentBusy||busy||pending.current&&!pending.current.signal.aborted)return
  const ctrl=new AbortController();pending.current?.abort();pending.current=ctrl;setNotice('')
  const get=async(start,end,stage)=>{
   // Shared cooldown for the same owner-bound 28-day reader; no background polls.
   const delay=Math.max(0,16000-(Date.now()-lastRead.current))
   if(delay){setBusy('Vent litt før neste Garmin-lesing…');await waiting(delay,ctrl.signal)}
   if(ctrl.signal.aborted)return null
   setBusy(stage);lastRead.current=Date.now()
   try{return await readWindow({start,end},ctrl.signal)}finally{lastRead.current=Date.now()}
  }
  try{
   let fresh=recent
   if(canFetch&&(force||!ready(fresh,today))){
    fresh=await get(daysBefore(today,27),today,'Hentar siste 28 dagar…')
    if(ctrl.signal.aborted)return
    if(fresh?.status==='read-only')onRecent({...fresh,fetchedDay:today})
    else{if(ready(recent,today))onRecent({...recent,refreshError:'error'});setNotice(fresh?.status==='try-later'?'Garmin ber oss vente. Prøv igjen litt seinare.':'Garmin-data kunne ikkje hentast.');return}
   }
   if(next===56){
    setBusy('Hentar utvida økthistorikk…')
    const own=await readWideHistory(ctrl.signal)
    if(ctrl.signal.aborted)return
    if(!own){setNotice('Kunne ikkje hente 56 dagar med GarasjeGym-historikk. Prøv igjen.');return}
    if(canFetch&&!older){
     const past=await get(daysBefore(today,55),daysBefore(today,28),'Hentar dei føregåande 28 dagane…')
     if(ctrl.signal.aborted)return
     if(past?.status!=='read-only'){setNotice(past?.status==='try-later'?'Garmin ber oss vente. Den siste perioden er bevart; prøv igjen litt seinare.':'Den eldre Garmin-perioden er ikkje tilgjengeleg. Prøv igjen.');return}
     setOlder(past)
    }
    setWide(own);setSpan(56)
   }
  }catch{if(!ctrl.signal.aborted&&force&&ready(recent,today))onRecent({...recent,refreshError:'error'});if(!ctrl.signal.aborted)setNotice('Kunne ikkje hente analysegrunnlaget. Prøv igjen seinare.')}
  finally{if(pending.current===ctrl)pending.current=null;if(!ctrl.signal.aborted)setBusy('')}
 }
 const values=report?.weeks.map(w=>w.metrics[metric]?.mean)
 const chartMax=Math.max(1,...(values||[]).filter(Number.isFinite))
 const maxLabel=metric==='sleepSeconds'?sleep:metric==='hrvMs'?v=>round(v)+' ms':metric==='restingBpm'?v=>round(v)+' bpm':round
 const coverage=report?.coverage
 const hasGarmin=!!coverage?.garminWindows
 const hasHistory=coverage?.ggLogs!=null
 return <dialog ref={dialog} className="gg-analysis" aria-labelledby="gg-analysis-title" onCancel={e=>{e.preventDefault();onClose()}}>
  <header className="gg-analysis-header"><div><h2 id="gg-analysis-title"><BarChart3 size={22}/> Restitusjon</h2><small>Berre synleg for deg</small></div><button type="button" className="gg-analysis-close" aria-label="Lukk restitusjonsanalyse" onClick={onClose}><X size={22}/></button></header>
  <div className="gg-analysis-body">
   <div className="rp-sync">
    <small>{recent?.syncedAt?'Henta '+new Date(recent.syncedAt).toLocaleString(['nn-NO','nb-NO','en-GB'],{timeZone:'Europe/Oslo',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',hour12:false}):canFetch?'Garmin Connect':link==='loading'||link==='idle'?'Sjekkar tilkopling …':link==='not-owner'||link==='disabled'?'Garmin er ikkje kopla til denne kontoen.':'Får ikkje kontakt med Garmin.'}</small>
    {canFetch&&<button type="button" onClick={()=>load(28,true)} disabled={parentBusy||!!busy}><RefreshCw size={16}/>Hent frå Garmin</button>}
   </div>
   {parentBusy&&<p role="status" className="gg-analysis-status">Hentar Garmin-data…</p>}
   {busy&&<p role="status" className="gg-analysis-status">{busy}</p>}
   {notice&&<p role="status" className="gg-analysis-status">{notice}</p>}
   {recent?.error&&!parentBusy&&!busy&&!notice&&<small role="status">{recent.error==='try-later'?'Vent litt før neste henting.':'Kunne ikkje henta Garmin-data. Prøv igjen.'}</small>}
   {recent?.refreshError&&!busy&&<small role="status">Siste oppdatering feila. Viser førre målingar.</small>}
   {report&&<RecoveryOverview report={report} history={span===56?wide:history} traffic={traffic} signals={signals}/>}
   <details className="rp-advanced"><summary>Avansert innsyn</summary>
   <div className="rp-inside">
   <div className="gg-analysis-toolbar"><span><CalendarDays size={15}/> {date(report?.start)}–{date(today)} · {span} dagar</span><div>
    {span===56?<button type="button" onClick={()=>setSpan(28)} disabled={parentBusy||!!busy}>Vis 28 dagar</button>:<button type="button" onClick={()=>older&&wide?setSpan(56):load(56)} disabled={parentBusy||!!busy}>Utvid til 56 dagar</button>}
   </div></div>
   <nav className="gg-analysis-tabs" aria-label="Analysevising">{[['day','Dagar'],['weeks','Veker'],['patterns','Mønster'],['data','Grunnlag']].map(([id,label])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}>{label}</button>)}</nav>
   {report&&<>
    {tab==='day'&&<RecoveryAdaptive report={report} history={span===56?wide:history} today={today}/>}
    {tab==='weeks'&&<>
    <div className="gg-analysis-kpis">
     <div><small>Registrerte treningsdagar</small><strong>{hasHistory||hasGarmin?coverage.trainingDays:'—'}<span> / {span}</span></strong><small>GG + Garmin, ein gong per dag</small></div>
     <div><small>Lengste registrerte rekkje</small><strong>{report.streak?.days??(hasHistory||hasGarmin?'0':'—')}<span> dagar</span></strong><small>{report.streak?date(report.streak.start)+'–'+date(report.streak.end):'Ingen rekkje dokumentert'}</small></div>
     <div><small>Individuelt øvingsgrunnlag</small><strong>{coverage.ggLogs==null?'—':coverage.eligible}<span>{coverage.ggLogs!=null?' / '+coverage.ggLogs:''}</span></strong><small>GG-loggar med øvingsbevis</small></div>
    </div>
    <section className="gg-analysis-section" aria-label="Veketrendar"><div className="gg-analysis-title"><h3>Veketrendar</h3><label><span className="gg-analysis-sr">Vel trendmåling</span><select value={metric} onChange={e=>setMetric(e.target.value)}><option value="hrvMs">HRV</option><option value="restingBpm">Kvilepuls</option><option value="stress">Stress</option><option value="sleepSeconds">Søvn</option></select></label></div>
     <div className="gg-analysis-bars" aria-label="Vekegjennomsnitt i vald måling">{report.weeks.map((w,i)=><div key={w.start} className="gg-analysis-bar"><span>{values[i]==null?'—':maxLabel(values[i])}</span><div className="gg-analysis-track"><div style={{height:values[i]==null?'0%':Math.max(0,values[i]/chartMax*100)+'%'}}/></div><small>{date(w.start)}</small></div>)}</div>
     <div className="gg-analysis-table-wrap"><table><thead><tr><th scope="col">Veke frå</th><th scope="col">Tr.d.</th><th scope="col">HRV</th><th scope="col">Puls</th><th scope="col">Stress</th><th scope="col">Søvn</th></tr></thead><tbody>{report.weeks.map(w=><tr key={w.start}><th scope="row">{date(w.start)}</th><td><strong>{w.trainingDays}{w.unknownDays>0?'+':''}</strong></td><td><Metric value={w.metrics.hrvMs}/></td><td><Metric value={w.metrics.restingBpm}/></td><td><Metric value={w.metrics.stress}/></td><td><Metric value={w.metrics.sleepSeconds} format={sleep}/></td></tr>)}</tbody></table></div>
     <small>HRV i ms, kvilepuls i bpm. Tal under målinga viser dekning. + = minst så mange dagar, ufullstendig aktivitetsgrunnlag. Dagens stress er ikkje med i snittet.</small>
    </section>
    <section className="gg-analysis-section"><h3>Endring siste 14 dagar</h3><div className="gg-analysis-pair gg-analysis-pair-label"><span>Måling</span><span>{date(report.comparison.prior.start)}–{date(report.comparison.prior.end)}</span><span>{date(report.comparison.recent.start)}–{date(report.comparison.recent.end)}</span></div>
     <div className="gg-analysis-pair"><span>Treningsdagar</span><div><strong>{report.comparison.prior.trainingDays}{report.comparison.prior.unknownDays?'+':''}</strong></div><div><strong>{report.comparison.recent.trainingDays}{report.comparison.recent.unknownDays?'+':''}</strong></div></div>
     <Pair title="HRV" first={report.comparison.prior.metrics.hrvMs} second={report.comparison.recent.metrics.hrvMs} unit="ms" min={7}/><Pair title="Kvilepuls" first={report.comparison.prior.metrics.restingBpm} second={report.comparison.recent.metrics.restingBpm} unit="bpm" min={7}/><Pair title="Stress" first={report.comparison.prior.metrics.stress} second={report.comparison.recent.metrics.stress} unit="" min={7}/><Pair title="Søvn" first={report.comparison.prior.metrics.sleepSeconds} second={report.comparison.recent.metrics.sleepSeconds} format={sleep} min={7}/>
     <small>To periodar på 14 dagar. Minst sju målingar per periode; samtidige endringar er ikkje årsakssamanheng.</small></section>
    </>}
    {tab==='patterns'&&<>
    {report.streak?.days>=2&&<section className="gg-analysis-section"><h3>Treningsrekkja {date(report.streak.start)}–{date(report.streak.end)}</h3><p>{report.streak.days} registrerte treningsdagar på rad. Gjennomsnitt i perioden:</p><div className="gg-analysis-kpis">{[['hrvMs','HRV',v=>round(v)+' ms'],['restingBpm','Kvilepuls',v=>round(v)+' bpm'],['sleepSeconds','Søvn',sleep]].map(([key,label,format])=><div key={key}><small>{label}</small><strong>{report.streak.metrics[key].mean==null?'—':format(report.streak.metrics[key].mean)}</strong><small>{report.streak.metrics[key].n} målingar</small></div>)}</div></section>}
    <section className="gg-analysis-section"><h3>Morgonen etter to dagar</h3><div className="gg-analysis-pair gg-analysis-pair-label"><span>Måling</span><span>Trening begge dagar</span><span>Ingen registrert trening</span></div><Pair title="HRV" first={report.nextMorning.trained.hrvMs} second={report.nextMorning.notRecorded.hrvMs} unit="ms"/><Pair title="Kvilepuls" first={report.nextMorning.trained.restingBpm} second={report.nextMorning.notRecorded.restingBpm} unit="bpm"/><small>Minst fire målingar i kvar gruppe før gjennomsnitt blir samanlikna. Ukjende dagar er utelatne. Ingen registrert økt er ikkje det same som stadfesta kvile.</small></section>
    <section className="gg-analysis-section"><h3>Søvn og HRV</h3>
     {report.sleepComparison&&<p>Under 6 timar: <b>{round(report.sleepComparison.short.mean,1)} ms</b> ({report.sleepComparison.short.n} netter) · minst 7 timar: <b>{round(report.sleepComparison.long.mean,1)} ms</b> ({report.sleepComparison.long.n} netter).</p>}
     <div className="gg-analysis-bands">{report.sleepBands.map(b=><div key={b.label}><span>{b.label}</span><div className="gg-analysis-hbar"><div style={{width:(b.metrics.hrvMs.n>=4?Math.min(100,b.metrics.hrvMs.mean/Math.max(1,...report.sleepBands.map(x=>x.metrics.hrvMs.mean??0))*100):0)+'%'}}/></div><strong>{b.metrics.hrvMs.n>=4?round(b.metrics.hrvMs.mean,1)+' ms':'—'}</strong><small>n={b.metrics.hrvMs.n}</small></div>)}</div>
     <small>Deskriptive, ikkje-overlappande søvngrupper. Fire samtidige søvn- og HRV-målingar krevst per søyle. Samanheng er ikkje årsak.</small>
    </section>
    </>}
    {tab==='data'&&<>
    <details className="gg-analysis-quality"><summary>Siste 7 dagar, dag for dag</summary><div className="gg-analysis-table-wrap"><table><thead><tr><th scope="col">Dato</th><th scope="col">Økt</th><th scope="col">HRV</th><th scope="col">Puls</th><th scope="col">Søvn</th></tr></thead><tbody>{report.rows.slice(-7).reverse().map(r=><tr key={r.date}><th scope="row">{date(r.date)}</th><td>{r.training===true?'Registrert':r.training===false?'Ingen logg':'Ukjend'}</td><td>{round(r.hrvMs)}</td><td>{round(r.restingBpm)}</td><td>{sleep(r.sleepSeconds)}</td></tr>)}</tbody></table></div><small>HRV og søvn er frå natta som endar denne datoen.</small></details>
    <section className="gg-analysis-section"><h3><Activity size={17}/> Dokumentert rørsleeksponering</h3>
     {!report.exposures.length?<p>Ingen klassifiserte individuelle øvingar i perioden.</p>:<div className="gg-analysis-exposures">{report.exposures.map(e=><details key={e.key}><summary><span>{e.label}</span><strong>{e.days} dagar <small>· {e.recentDays} siste 7</small></strong></summary><ul>{e.evidence.slice().reverse().map(d=><li key={d.date}><b>{date(d.date)}</b><span>{d.names.join(', ')}</span></li>)}</ul></details>)}</div>}
     <small>Dokumenterte øvingar, ikkje biologisk skade, senebelastning eller restitusjonstid. Lagresultat utan individuelt bevis blir ikkje fordelte på medlemmar.{coverage.localPartial?' Nokre loggar manglar individuelt øvingsgrunnlag.':''}</small>
    </section>
    <details className="gg-analysis-quality"><summary>Datagrunnlag og avgrensingar</summary><p>{coverage.ggLogs==null?'GG-loggar ikkje tilgjengelege':coverage.ggLogs+' GG-loggar'} · {coverage.garminActivities==null?'Garmin-aktivitetar ikkje tilgjengelege':coverage.garminActivities+' Garmin-aktivitetar'}. Same dag kan finnast i begge kjelder; økter og minutt blir ikkje summerte.</p><p>HRV: {coverage.metrics.hrvMs.n}/{span} dagar · søvn: {coverage.metrics.sleepSeconds.n}/{span} · kvilepuls: {coverage.metrics.restingBpm.n}/{span}. {coverage.unknownDays} dagar utan sikker aktivitetsdekning. {coverage.ggComplete?'GG-spørjinga er ikkje avkorta.':'GG-historikken er ufullstendig.'}</p><p>Analysen er deskriptiv, ikkje medisinsk diagnostikk eller klarsignal for trening. Søvn, sjukdom, anna stress og uregistrert aktivitet kan påverke resultata. Data blir berre haldne i minnet, utan ekstra lagring eller deling.</p></details>
    {extra&&<details className="gg-analysis-quality"><summary>Treningsplan og detaljar</summary><div className="gg-life">{extra}</div></details>}
    </>}
   </>}
  </div></details>
  </div>
 </dialog>
}
