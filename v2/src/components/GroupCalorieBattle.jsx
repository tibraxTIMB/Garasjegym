import {ownBattlePartner} from '../lib/workoutTeammates.js'
import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {ArrowRight,CheckCircle2,ChevronLeft,Pause,Play,Undo2,Volume2,X} from 'lucide-react'
import {SOUND_PACK_NAMES} from '../lib/trainingAudio.js'
import TimerHeader,{TimerSettingsMenu} from './TimerHeader.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import useBattleSignals,{useTimerPreference} from './useBattleSignals.js'
import {battleClock,changeBattleClock,battleProgress,personalFloorRounds,calValue,battleTotals,battleLog,battleParticipantName} from '../lib/groupCalorieBattle.js'
import {DEFAULT_BATTLE_BALANCE,balanceSettings,battleBalanceSnapshot,balancedBattleResult,battleTime,signedBattlePoints} from '../lib/battleBalance.js'
import BattleRoundTimes from './BattleRoundTimes.jsx'
import './group-calorie-battle.css'

const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
const labels={bike:'SYKKEL',row:'ROMASKIN'}
const initial=retro=>({events:[],start:null,end:retro?0:null,slot:'A',names:{partner:'',C:'',D:''},scores:['','','',''],partnerId:'',share:false,ownRounds:'',swapped:false,swapSeconds:null,balance:retro?null:{...DEFAULT_BATTLE_BALANCE},retrospective:retro})
function read(key,retro){
 const empty=initial(retro)
 try{
  const x=JSON.parse(localStorage.getItem(key))
  if(!Array.isArray(x?.events)||x?.scores?.length!==4)return empty
  // Keep the clock, team readings and save token of an older draft.
  delete x.personal
  if(x.submitted?.result_data?.group_calorie_battle?.version!==2)delete x.submitted
  return {...empty,...x,...(x.start!=null&&!('balance' in x)&&{balance:null}),names:{...empty.names,...x.names}}
 }catch{return empty}
}
export default function GroupCalorieBattle({plan:sourcePlan,wod,memberId,saveToken,workoutDate,retrospective=false,classSessionId=null,assignmentId=null,programSessionId=null,onSaved,onCancel,onSnapshot,onBackground,visible=true,musicPanel,pulsePanel,pulseDisplay}){
 const key='gg:calorie-battle:'+memberId+':'+saveToken
 const [state,setState]=useState(()=>read(key,retrospective))
 const count=state.count??sourcePlan.participant_count
 const duo=count===2
 const plan={...sourcePlan,participant_count:count}
 const meters=plan.unit==='m',unit=meters?'m':'CAL'
 const scores=state.scores.slice(0,count)
 const sizePicker=<label className="gg-cb-select"><span>Deltakarar</span><select disabled={!!state.submitted||sourcePlan.teams.length<2} value={count} onChange={e=>setField('count',Number(e.target.value))}><option value="2">2 · Eitt par</option><option value="4">4 · To lag</option></select></label>
 const [now,setNow]=useState(Date.now)
 const [locks,setLocks]=useState([0,0])
 const [discard,setDiscard]=useState(false)
 const [error,setError]=useState('')
 const [panel,setPanel]=useState(null)
 const dialog=useRef(null),root=useRef(null)
 const [fullscreen,setFullscreen]=useState(false)
 const [appearance,setAppearance]=useTimerPreference('appearance',raw=>{
  try{return {clockSize:112,accent:'#f0a33a',...JSON.parse(raw)}}catch{return {clockSize:112,accent:'#f0a33a'}}
 },JSON.stringify)
 const [showPulse,setShowPulse]=useTimerPreference('show_pulse',v=>v!=='off',v=>v?'on':'off')
 const [size,setSize]=useTimerPreference('action_size',v=>v==='xl'?'xl':'large')
 const [guard,setGuard]=useTimerPreference('battle_round_guard',v=>[1,2,3,5,10].includes(Number(v))?Number(v):0)
 const [showRemaining,setShowRemaining]=useTimerPreference('battle_remaining',v=>v==='on',v=>v?'on':'off')
 const [members,setMembers]=useState([])
 const [memberStatus,setMemberStatus]=useState('loading')
 useEffect(()=>{if(retrospective||state.start!==null)return;let active=true;supabase.rpc('partner_log_members').then(({data,error})=>{if(!active)return;setMembers(error?[]:(data||[]).filter(m=>m.id!==memberId&&m.display_name));setMemberStatus(error?'unavailable':'ready')},()=>{if(active)setMemberStatus('unavailable')});return()=>{active=false}},[memberId,retrospective,state.start])
 const [busy,setBusy]=useState(false)
 const lock=useRef(false)
 const [draftOK,setDraftOK]=useState(true)
 const persist=x=>{try{localStorage.setItem(key,JSON.stringify(x));return true}catch{return false}}
 useEffect(()=>{setDraftOK(persist(state))},[key,state])
 const {elapsed,left,remaining}=battleClock(state,plan.cap_seconds,now)
 const progress=battleProgress(plan,state.events)
 const ended=state.end!==null||elapsed>=plan.cap_seconds||progress.done
 const awaitingSwap=progress.phase===1&&!state.swapped&&!ended
 const timer=!ended&&(state.prepared||state.start!==null)
 const ready=timer&&state.start===null
 const paused=timer&&state.pausedAt!=null
 const running=timer&&!ready&&!left&&!paused
 const live=running&&!awaitingSwap
 const phase=ended?'Ferdig':left?'Startar om':paused?'Pause':awaitingSwap?'Maskinbyte':live?'Pågår':'Klar'
 const signals=useBattleSignals({left,running,remaining,ended,automatic:progress.done||elapsed>=plan.cap_seconds,events:state.events,turnSize:plan.floor_rounds_per_turn})
 useEffect(()=>{
  if(state.start==null||ended||paused)return
  const tick=()=>setNow(Date.now())
  const id=setInterval(tick,200)
  document.addEventListener('visibilitychange',tick)
  return()=>{clearInterval(id);document.removeEventListener('visibilitychange',tick)}
 },[state.start,ended,paused])
 useEffect(()=>{
  if(retrospective)return
  onSnapshot?.({elapsed,remaining,phase,running,laps:[],roundsCompleted:state.events.length,hasStarted:state.start!==null,countdownDeadline:left?state.start:null,savedAt:Date.now()})
 },[onSnapshot,elapsed,remaining,phase,running,state.events.length,state.start,left,retrospective])
 useEffect(()=>{
  const sync=()=>setFullscreen(!!document.fullscreenElement&&document.fullscreenElement===root.current)
  document.addEventListener('fullscreenchange',sync)
  return()=>document.removeEventListener('fullscreenchange',sync)
 },[])
 async function exitFullscreen(){
  try{if(document.fullscreenElement&&document.fullscreenElement===root.current)await document.exitFullscreen()}catch{}
 }
 async function toggleFullscreen(){
  if(fullscreen)return exitFullscreen()
  try{await root.current.requestFullscreen()}catch{setError('Fullskjerm er ikkje tilgjengeleg på denne eininga.')}
 }
 useEffect(()=>{
  if(!timer||!visible){setPanel(null);setError(old=>ended?old:'');exitFullscreen()}
 },[timer,visible])
 useEffect(()=>{
  const el=dialog.current
  if(!panel||!el||!timer||!visible)return
  if(!el.open)el.showModal()
  return()=>{if(el.open)el.close()}
 },[panel,timer,visible])
 function control(action){
  const stamp=Date.now()
  setNow(stamp)
  signals.action(action)
  if(action==='reset')setLocks([0,0])
  setPanel(null)
  setError('')
  setState(x=>changeBattleClock(x,action,stamp,plan.cap_seconds))
 }
 useEffect(()=>{if(state.end===null&&(elapsed>=plan.cap_seconds||progress.done))setState(x=>({...x,end:elapsed}))},[state.end,elapsed,progress.done,plan.cap_seconds])
 const own=state.retrospective?calValue(state.ownRounds):personalFloorRounds(plan,state.events,state.slot)
 const total=battleTotals(scores)
 const balanceConfig=!meters&&balanceSettings(state.balance)
 const balanceSnapshot=battleBalanceSnapshot(plan,state,Math.max(elapsed,...progress.teams.flatMap(t=>t.roundEndSeconds),state.swapSeconds??0),progress)
 const balanced=balancedBattleResult(balanceSnapshot,total?.totals)
 const setBalance=(k,v)=>setState(x=>x.start==null?{...x,balance:{...x.balance,[k]:v}}:x)
 function swapMachines(){
  const stamp=Date.now()
  setNow(stamp)
  setState(x=>{
   if(x.swapped||x.pausedAt!=null||x.end!=null||battleProgress(plan,x.events).phase!==1)return x
   const t=battleClock(x,plan.cap_seconds,stamp).elapsed
   if(t>=plan.cap_seconds)return {...x,end:plan.cap_seconds}
   if(balanceConfig&&[0,...(duo?[]:[2])].some(i=>calValue(x.scores[i])===null))return x
   return {...x,swapped:true,swapSeconds:t}
  })
 }
 const canShare=!retrospective&&!classSessionId&&!assignmentId&&!programSessionId&&wod.is_published!==false&&!wod.is_archived&&(!wod.category||wod.category==='main')
 const partnerRounds=progress.counts[0]-own
 const shareReady=canShare&&state.partnerId&&elapsed>0
 const displayName=slot=>battleParticipantName(slot,state.slot,state.names)
 const setField=(k,v)=>setState(x=>({...x,[k]:v}))
 function round(team){
  const stamp=Date.now()
  if(!live||stamp<locks[team])return
  setNow(stamp)
  if(guard)setLocks(old=>old.map((v,i)=>i===team?stamp+guard*1000:v))
  setState(x=>{
   if(x.pausedAt!=null||x.start===null||stamp<x.start||x.end!==null||x.submitted)return x
   const time=Math.min(plan.cap_seconds,Math.max(0,Math.floor((stamp-x.start)/1000)))
   const p=battleProgress(plan,x.events)
   if(time>=plan.cap_seconds||p.teams[team].waiting||p.done||p.phase===1&&!x.swapped)return x
   const last=p.teams[team].count===p.half?x.swapSeconds??0:p.teams[team].roundEndSeconds.at(-1)??0
   if(balanceConfig&&time<=last)return x // no zero-second/double-tap bonus
   const events=[...x.events,{team,seconds:time}]
   return {...x,events,end:battleProgress(plan,events).done?time:null}
  })
 }
 function undo(team){
  setLocks(old=>old.map((v,i)=>i===team?0:v))
  setState(x=>{
   if(x.start===null||x.end!==null||x.submitted)return x
   const p=battleProgress(plan,x.events),idx=x.events.findLastIndex(e=>e.team===team)
   if(idx<0||x.swapped&&p.phase===1&&p.counts[team]<=p.half)return x
   return {...x,events:x.events.filter((_,i)=>i!==idx)}
  })
 }
 async function save(){
  if(lock.current||!ended)return
  setError('')
  if(!state.submitted){
   if(own===null||!Number.isInteger(own)||own<0||own>2*plan.floor_rounds_per_turn){setError('Registrer tal eigne fullførte golvrundar.');return}
   if(!state.retrospective&&own===0&&elapsed===0){setError('Du må ha registrert tid eller golvrundar.');return}
   if(!total){setError('Fyll inn '+unit+' for kvar maskin med heiltal frå 0 til 100 000. Skriv 0 for ei ubrukt maskin.');return}
  }
  const result=state.submitted?null:battleLog(plan,state,elapsed)
  if(!state.submitted&&!result){setError('Kunne ikkje stadfeste rundetidene. Resultatet er sikra lokalt.');return}
  const payload=state.submitted||{
   member_id:memberId,save_token:saveToken,title:wod.name,source_wod_id:wod.id,class_live_session_id:classSessionId,workout_date:workoutDate,
   ...result
  }
  const recipient=state.submitted?state.recipient:shareReady&&state.share?state.partnerId:null
  if(!state.submitted)Object.assign(payload.result_data,ownBattlePartner(state.names.partner,recipient))
  lock.current=true;setBusy(true)
  try{
   const frozen={...state,submitted:payload,recipient}
   if(!persist(frozen))throw Error('Lokal sikring feila. Prøv igjen før du avsluttar.')
   setState(frozen)
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||user?.id!==memberId)throw Error('Innlogginga kunne ikkje stadfestast.')
   const {data,error:rpcError}=recipient?
    await supabase.rpc('save_battle_partner_offer',{p_workout:payload,p_recipient:recipient}):
    await supabase.rpc('save_workout_with_pt_links',{p_workout:payload,p_assignment_id:assignmentId,p_program_session_id:programSessionId})
   if(rpcError||!data){
    // A rejected transaction saved neither the log nor the offer. A network
    // failure may have committed both, so retry with the same recipient.
    if(recipient&&['P0001','PGRST202','42883'].includes(rpcError?.code)){
     setState(x=>({...x,submitted:null,recipient:null,share:false}))
     throw Error('Fekk ikkje delt økta. Prøv på nytt eller lagre berre di eiga økt.')
    }
    throw rpcError||Error('Lagring ikkje stadfesta.')
   }
   try{localStorage.removeItem(key)}catch{}
   onSaved?.(data,Boolean(recipient))
  }catch(e){setError(e?.message||'Kunne ikkje lagra. Resultatet er sikra lokalt. Prøv same lagring igjen.')}
  finally{lock.current=false;setBusy(false)}
 }
 const disabled=busy||Boolean(state.submitted)
 const scoreInput=(i,caption)=><FloatingLabelInput label={caption} type="number" inputMode="numeric" min="0" step="1" disabled={disabled} value={state.scores[i]} onChange={e=>setState(x=>({...x,scores:x.scores.map((v,j)=>i===j?e.target.value:v)}))}/>
 const teamScores=<>
  <div className="gg-cb-score-grid">{scoreInput(0,'Lag 1 · Sykkel')}{!duo&&scoreInput(2,'Lag 2 · Roing')}{scoreInput(1,'Lag 1 · Roing')}{!duo&&scoreInput(3,'Lag 2 · Sykkel')}</div>
  <div className="gg-cb-total" role="status">{total?<><strong>{total.totals.join(' – ')} {unit}</strong>{balanced?'Maskinkaloriar (før poengjustering)':state.retrospective&&!meters?'Kaloriar · ikkje poengrangert':duo?'Totalt for laget':total.winner?'Lag '+total.winner+' vinn':'Uavgjort'}</>:<small>Før inn det laget fekk på kvar maskin. Skriv 0 for ei ubrukt maskin.</small>}</div>
  {balanced&&<BattleRoundTimes result={balanced} ownSlot={state.slot} displayName={displayName} showScores={true} final={ended}/>}
  {!meters&&state.retrospective&&<small>Etterregistrerte kaloriar utan rundetider blir ikkje samanlikna med balanserte poengresultat.</small>}
 </>
 const nameInput=(slot,label)=><FloatingLabelInput label={label} disabled={disabled} maxLength={slot==='partner'?80:40} value={state.names[slot]} onChange={e=>{const value=e.target.value;setState(x=>({...x,names:{...x.names,[slot]:value},...(slot==='partner'&&{partnerId:'',share:false})}))}}/>
 const floor=<section className="gg-cb-floor">
  <h3>Golvrunde <span>· {plan.floor.reduce((sum,x)=>sum+x.reps,0)} reps</span></h3>
  <div className="gg-cb-floor-grid">{plan.floor.map(x=><div key={x.exercise_id}><b>{x.reps}</b><span>{x.exercise_name}</span></div>)}</div>
 </section>
 const titles={audio:'Lyd og signal',display:'Klokke og visning',timing:'Øktoppsett',reset:'Nullstill økta',music:'Musikkstudio',pulse:'Puls og intensitet',actions:'Betening under trening',settings:'Timerinnstillingar',wod:'Øvingar i WOD-en',finish:'Avslutta økta?',scores:'Registrer '+unit}
 const floorRounds=plan.floor_rounds_per_turn===1?'1 golvrunde':plan.floor_rounds_per_turn+' golvrundar'
 const status=progress.teams.some(t=>t.waiting)?state.swapped?'Eitt lag ferdig · ERG til siste lag er ferdig':'Eitt lag klart · vent på felles maskinbyte':'Byt plass etter '+floorRounds
 const screen=ended?'done':!timer?'setup':left?'prepare':paused?'paused':awaitingSwap?'swap':live?'work':'ready'
 return <section ref={root} data-gg-battle={screen} className={timer?'gg-cb gg-live-timer gg-cb--focused':'gg-cb gg-cb-form'} style={{'--timer-accent':appearance.accent,'--gg-time-scale':Math.min(1.16,Math.max(.78,appearance.clockSize/112))}}>
  {timer?<TimerHeader formatLabel={balanceConfig?"Calorie Battle":"For Time"} originLabel="Gruppetime" stagePanel={panel} setStagePanel={setPanel}
    soundOn={signals.soundOn} toggleSound={signals.toggleSound} browserFullscreen={fullscreen} toggleBrowserFullscreen={toggleFullscreen}
    returnToApp={async()=>{await exitFullscreen();setPanel(null);onBackground?.()}}/>:
   <header className="gg-cb-heading"><span className="section-kicker">GRUPPETIME · {ended?'RESULTAT':'LAGOPPSETT'}</span><h2>{wod.name}</h2></header>}
  {!draftOK&&<p role="alert">Lokal sikring feila. Hald appen open.</p>}
  {error&&!ended&&<p role="alert">{error}</p>}
  {!timer&&!ended&&<div className="gg-cb-setup">
    {sizePicker}
    <div className={'gg-cb-roster'+(duo?' is-duo':'')}>
     <section className="gg-cb-group" aria-label="Lag 1"><h3>Lag 1</h3>
      <label className="gg-cb-select"><span>Eg startar på</span><select value={state.slot} onChange={e=>setField('slot',e.target.value)}><option value="A">Golv</option><option value="B">Sykkel</option></select></label>
      {nameInput('partner','Partnar · '+(state.slot==='A'?'Sykkel':'Golv'))}
      {members.length>0&&<label className="gg-cb-select"><span>Medlemsliste</span><select value={state.partnerId} onChange={e=>{const m=members.find(m=>m.id===e.target.value);setState(x=>({...x,partnerId:m?.id||'',share:false,names:{...x.names,partner:m?.display_name||''}}))}}><option value="">Vel medlem</option>{members.map(m=><option value={m.id} key={m.id}>{m.display_name}</option>)}</select></label>}
      {memberStatus==='unavailable'&&<small>Skriv inn namnet på partnaren.</small>}
     </section>
     {!duo&&<section className="gg-cb-group team-1" aria-label="Lag 2"><h3>Lag 2</h3>{nameInput('C','Gjest 1 · Golv')}{nameInput('D','Gjest 2 · Roing')}</section>}
    </div>
    {!meters&&state.balance&&<details className="gg-cb-balance-settings"><summary>Poengmodell · {balanceConfig?battleTime(balanceConfig.reference_seconds*plan.floor_rounds_per_turn):'–'} per golvtur = 0 p</summary>
     <p>Rundetid blir registrert for kvar runde. Raske, godkjende golvturar gir bonus. Langsame eller ufullførte turar gir trekk. Ventetid trekkjer berre venta maskinkaloriar, slik at bonusen for effektivt golvarbeid blir ståande. Same innstillingar for alle lag.</p>
     <div className="gg-cb-score-grid">
      <label className="gg-cb-select"><span>Referansetid per runde</span><select value={state.balance.reference_seconds} onChange={e=>setBalance('reference_seconds',Number(e.target.value))}>{Array.from({length:119},(_,i)=>30+i*15).map(t=><option key={t} value={t}>{battleTime(t)}</option>)}</select></label>
      <label className="gg-cb-select"><span>Sykkel · CAL/min</span><input type="number" min="1" max="60" value={state.balance.bike_cal_per_min} onChange={e=>setBalance('bike_cal_per_min',e.target.value)}/></label>
      <label className="gg-cb-select"><span>Roing · CAL/min</span><input type="number" min="1" max="60" value={state.balance.row_cal_per_min} onChange={e=>setBalance('row_cal_per_min',e.target.value)}/></label>
      <label className="gg-cb-select"><span>Korreksjonsfaktor</span><select value={state.balance.correction_percent} onChange={e=>setBalance('correction_percent',Number(e.target.value))}>{[100,110,125,150,175,200].map(n=><option key={n} value={n}>×{n/100}</option>)}</select></label>
     </div><small>Standard: 3:00 per runde, 13/10 CAL/min og ×1,25. Juster etter faktiske maskintal. Stopp begge maskinene ved pause og felles byte.</small>
    </details>}
    <small>Maks {unit} · {fmt(plan.cap_seconds)} tidsgrense<br/>{canShare?'Vel medlem for å kunne sende golvrundar til godkjenning etter økta.':'Styrkeøvingane blir lagra i din eigen logg.'}</small>
    <button type="button" className="primary-button" disabled={!meters&&state.balance&&!balanceConfig} onClick={()=>control('prepare')}>Til timeren <ArrowRight size={20}/></button>
    <button type="button" className="secondary-button" onClick={()=>{try{localStorage.removeItem(key)}catch{}onCancel?.()}}>Tilbake</button>
  </div>}
  {timer&&<>
   <div className="gg-cb-body">
    <div className="gg-cb-clock">
     <div className="gg-live-timer__status">
      <span className="gg-live-timer__wod-name" title={wod.name}>{wod.name}</span>
      <span className="gg-live-timer__phase"><i className={'gg-live-timer__dot'+(running?' is-running':'')}/>{phase.toUpperCase()}{!left&&' · FASE '+(state.swapped?2:1)+'/2'}</span>
     </div>
     <div className="gg-live-timer__time" role="timer">{left||fmt(showRemaining?remaining:elapsed)}</div>
     {!left&&<div className="gg-live-timer__time-label">{showRemaining?'TID ATT':'MEDGÅTT'}</div>}
     {!left&&<div className="gg-live-timer__time-secondary"><span>{showRemaining?'Medgått':'Tid att'}</span><b>{fmt(showRemaining?elapsed:remaining)}</b></div>}
     {paused&&balanceConfig&&<small>Stopp begge ERG-maskinene.</small>}{showPulse&&!left&&pulseDisplay}
    </div>
    {!left&&(awaitingSwap?<section className="gg-cb-results">
     <h3>Felles maskinbyte</h3><p>{balanceConfig&&"Stopp begge maskinene. "}Les av {unit} før de nullstiller maskinene. {paused?'Klokka er pausa.':'Klokka held fram.'}</p>
     <div className="gg-cb-score-grid">{scoreInput(0,'Lag 1 · Sykkel')}{!duo&&scoreInput(2,'Lag 2 · Roing')}</div>
     {balanceConfig&&<div className="gg-cb-score-grid">{progress.teams.map((t,i)=><button key={i} type="button" className="secondary-button" onClick={()=>undo(i)}><Undo2 size={16}/> Angre lag {i+1}</button>)}</div>}
     <button type="button" className="primary-button" disabled={paused||Boolean(balanceConfig&&[0,...(duo?[]:[2])].some(i=>calValue(state.scores[i])===null))} onClick={swapMachines}>Byt maskin</button>
    </section>:<div className="gg-cb-live">
      <div className={'gg-cb-teams'+(duo?' is-duo':'')}>{progress.teams.map((t,i)=><article className={'gg-cb-team team-'+i} key={i} aria-label={'Lag '+(i+1)}>
       <header><b>LAG {i+1}</b><span>Tur {Math.min(4,t.waiting?t.stage:t.stage+1)}/4</span></header>
       <div className="gg-cb-pair">
        <div><small>{t.waiting?'KVILE':'GOLV'}</small><strong>{displayName(t.floor)}</strong></div>
        <div><small>{labels[t.machine]} · {unit}</small><strong>{displayName(t.erg)}</strong></div>
       </div>
       {!ready&&<>
        <div className="gg-cb-roundprogress"><div className="gg-cb-pips" aria-hidden="true">{Array.from({length:plan.floor_rounds_per_turn},(_,j)=><i key={j} className={t.waiting||j<t.within?'done':''}/>)}</div><b>{t.waiting?plan.floor_rounds_per_turn:t.within}/{plan.floor_rounds_per_turn}</b></div>
        <div className="gg-cb-team-actions" data-size={size}>
         <button type="button" className="primary-button" disabled={!live||t.waiting||now<locks[i]||Boolean(balanceConfig&&balanced?.teams[i].current?.seconds===0)} onClick={()=>round(i)}>{t.waiting?'Vent · ERG':now<locks[i]?'Vent '+Math.ceil((locks[i]-now)/1000)+' s':'+ Runde'}</button>
         <button type="button" className="secondary-button" aria-label={'Angre golvrunde lag '+(i+1)} disabled={!t.count||progress.phase===1&&t.count<=progress.half} onClick={()=>undo(i)}><Undo2 size={20}/></button>
        </div>
        {balanced?<div className="gg-cb-lapstrip">
         <span>{t.waiting?'Ventetid':'Rundetid'} <b>{battleTime(t.waiting?Math.max(0,elapsed-(t.roundEndSeconds.at(-1)??elapsed)):balanced.teams[i].current?.seconds??0)}</b></span>
         <span>{t.waiting?'Siste tur':'Golvtur'} <b>{t.waiting?(balanced.teams[i].turns.length?battleTime(balanced.teams[i].turns.at(-1).seconds):'–'):battleTime(balanced.teams[i].current?.turnSeconds??0)}</b></span>
         <span>Siste runde <b>{balanced.teams[i].rounds.length?battleTime(balanced.teams[i].rounds.at(-1).seconds):'–'}</b></span>
         <span>Golvpoeng <b data-sign={Math.sign(balanced.teams[i].turnPoints)}>{signedBattlePoints(balanced.teams[i].turnPoints)} p</b></span>
        </div>:t.splitSeconds.length>0&&<small className="gg-cb-splits">Siste byte <time>{fmt(t.splitSeconds.at(-1))}</time></small>}
       </>}
      </article>)}</div>
      {floor}
      <p className="gg-cb-status">{status}{balanceConfig&&' · '+battleTime(balanceConfig.reference_seconds*plan.floor_rounds_per_turn)+' per tur = 0 p'}</p>
     </div>)}
   </div>
   <footer className="gg-live-timer__footer">
    <div className="gg-timer-secondary-actions gg-context-dock" data-state={ready?'ready':left?'countdown':paused?'paused':'running'} data-gg-phase={awaitingSwap?'swap':'work'} data-gg-remaining={left||remaining} data-gg-group="yes">
     {ready?<><button type="button" className="gg-live-timer__pause" onClick={()=>control('start')}><Play/> Start no</button>
      <button type="button" className="gg-live-timer__round-button gg-dock-primary" data-start-ten="" onClick={()=>control('countdown')}><Play/> Start om 10 s</button>
      <button type="button" className="gg-live-timer__finish gg-dock-secondary" onClick={()=>control('back')}><ChevronLeft/> Tilbake</button></>:
     left?<button type="button" className="gg-live-timer__pause" onClick={()=>control('cancel')}><X/> Avbryt nedteljing</button>:
     <><button type="button" className="gg-live-timer__pause" onClick={()=>control(paused?'resume':'pause')}>{paused?<><Play/> Hald fram</>:<><Pause/> Pause</>}</button>
      <button type="button" className="gg-live-timer__finish" onClick={()=>setPanel('finish')}><CheckCircle2/> Avslutt</button>
      {!awaitingSwap&&<button type="button" className="gg-dock-secondary" onClick={()=>setPanel('scores')}>Registrer {unit}</button>}</>}
    </div>
   </footer>
   {panel&&<dialog ref={dialog} aria-label={titles[panel]} className="gg-cb-dialog" data-panel={panel} onCancel={()=>setPanel(null)} onClick={e=>{if(e.target===e.currentTarget)setPanel(null)}}>
    <div><header><h3>{titles[panel]}</h3><button type="button" className="secondary-button" aria-label="Lukk" onClick={()=>setPanel(null)}><X size={20}/></button></header>
    {panel==='wod'&&<>
     <strong>{wod.name}</strong>{floor}<p>{status}. Kvar deltakar tek éin tur på kvar maskin. Samla tid er avgrensa til {fmt(plan.cap_seconds)}.</p>
     {balanced&&<BattleRoundTimes result={balanced} ownSlot={state.slot} displayName={displayName} showScores={false}/>}
     {progress.teams.map((t,i)=><div key={i}><b>Lag {i+1} · {i?'Roing → Sykkel':'Sykkel → Roing'}</b><p>{t.count} golvrundar · maks {unit}</p>{t.splitSeconds.length>0&&<p>Byte {t.splitSeconds.map(fmt).join(' · ')}</p>}</div>)}
    </>}
    {panel==='settings'&&<TimerSettingsMenu setStagePanel={setPanel} soundLabel={signals.volume+'% · '+SOUND_PACK_NAMES[signals.profile]} actionLabel={guard?'Sperre per lag · '+guard+' sek':'Storleik og sperre per lag'} timingLabel={count+' deltakarar · '+fmt(plan.cap_seconds)}/>}
    {['audio','music','display','timing','pulse','actions','reset'].includes(panel)&&<button type="button" className="gg-timer-menu-back" onClick={()=>setPanel('settings')}>‹ Alle innstillingar</button>}
    {panel==='music'&&musicPanel}
    {panel==='pulse'&&<><label className="gg-cb-check"><input type="checkbox" checked={showPulse} onChange={e=>setShowPulse(e.target.checked)}/> Vis eigen puls på klokka</label>{pulsePanel}</>}
    {panel==='actions'&&<>
     <label className="gg-cb-select"><span>Trefflate for runde</span><select value={size} onChange={e=>setSize(e.target.value)}><option value="large">Stor</option><option value="xl">Ekstra stor</option></select></label>
     <label className="gg-cb-select"><span>Sperre mot dobbelttrykk per lag</span><select value={guard} onChange={e=>setGuard(Number(e.target.value))}><option value={0}>Av</option>{[1,2,3,5,10].map(n=><option key={n} value={n}>{n} sekund</option>)}</select></label>
    </>}
    {panel==='timing'&&<>
     <strong>{count} deltakarar · maks {unit}</strong>
     <p>Tidsgrense {fmt(plan.cap_seconds)} · {plan.turns_per_team} turar per lag · {floorRounds} per tur</p>
     {ready?<button type="button" className="secondary-button" onClick={()=>control('back')}>Endra lagoppsett</button>:<p>Laga er låste så lenge økta er i gang.</p>}
    </>}
    {panel==='reset'&&<>
     <p>Nullstilla tid, rundar og maskinresultat? Du beheld lagoppsettet.</p>
     <button type="button" className="secondary-button" onClick={()=>setPanel(null)}>Avbryt</button>
     <button type="button" className="secondary-button" onClick={()=>control('reset')}>Ja, nullstill økta</button>
    </>}
    {panel==='display'&&<>
     <label className="gg-cb-check"><input type="checkbox" checked={showRemaining} onChange={e=>setShowRemaining(e.target.checked)}/> Vis tid att som hovudtid</label>
     <label>Talstorleik<input type="range" min={88} max={130} step={2} value={appearance.clockSize} onChange={e=>setAppearance({...appearance,clockSize:Number(e.target.value)})}/></label>
     <label>Klokkefarge<input type="color" value={appearance.accent} onChange={e=>setAppearance({...appearance,accent:e.target.value})}/></label>
     <button className="secondary-button" type="button" onClick={toggleFullscreen}>{fullscreen?'Vis nettlesarfelt':'Skjul nettlesarfelt'}</button>
    </>}
    {panel==='audio'&&<>
     <label className="gg-cb-select"><span>Lydprofil</span><select value={signals.profile} onChange={e=>signals.setProfile(e.target.value)}>{Object.entries(SOUND_PACK_NAMES).map(([id,title])=><option key={id} value={id}>{title}</option>)}</select></label>
     <label className="gg-cb-check"><input type="checkbox" checked={signals.soundOn} onChange={signals.toggleSound}/> Lydsignal på</label>
     <label>Timerlyd · {signals.volume}%<input type="range" min="0" max="100" step="5" value={signals.volume} onChange={e=>signals.setVolume(Number(e.target.value))}/></label>
     <label className="gg-cb-check"><input type="checkbox" checked={signals.ticks} onChange={e=>signals.setTicks(e.target.checked)}/> Lyd dei siste tre sekunda</label>
     <label className="gg-cb-check"><input type="checkbox" checked={signals.vibrate} onChange={e=>signals.setVibrate(e.target.checked)}/> Vibrasjon</label>
     <button type="button" className="secondary-button" disabled={!signals.soundOn||!signals.volume} onClick={signals.test}><Volume2 size={18}/> Test lyd</button>
     {signals.warning&&<small role="status">{signals.warning}</small>}
    </>}
    {panel==='finish'&&<><p>Gå til resultat og registrer det de har gjort så langt.</p>
     <button type="button" className="primary-button" onClick={()=>control('finish')}>Registrer resultat</button>
     <button type="button" className="secondary-button" onClick={()=>setPanel(null)}>Avbryt</button></>}
    {panel==='scores'&&<>{teamScores}
     <button type="button" className="primary-button" onClick={()=>setPanel(null)}>Ferdig</button></>}
    </div>
   </dialog>}
  </>}
  {ended&&<div className="gg-cb-results"><h3>{balanceConfig?'Calorie Battle · resultat':'Lagresultat i '+unit} {state.retrospective?'· etterregistrering':'· '+fmt(elapsed)}</h3>
   {state.retrospective&&sizePicker}
   {teamScores}
   <section className="gg-cb-group">
    <h3>Mi styrketrening</h3>
    {state.retrospective?<><label className="gg-cb-select"><span>Eg starta på</span><select disabled={disabled} value={state.slot} onChange={e=>setField('slot',e.target.value)}><option value="A">Golv</option><option value="B">Sykkel</option></select></label><FloatingLabelInput label="Eigne fullførte golvrundar" disabled={disabled} type="number" inputMode="numeric" min="0" max={2*plan.floor_rounds_per_turn} value={state.ownRounds} onChange={e=>setField('ownRounds',e.target.value)}/></>:<p>{own} av {2*plan.floor_rounds_per_turn} golvrundar · {own*plan.floor.reduce((n,x)=>n+x.reps,0)} reps</p>}
    <small>Du får eitt sett per øving for kvar fullførte runde. {meters?'Meter':'CAL'} tel berre for laget.</small>
   </section>
   {!(shareReady&&state.share)&&<div className="gg-cb-group">{nameInput('partner','På lag med (valfritt)')}<small>Namnet blir lagra i treningsloggen din.</small></div>}
   {shareReady&&<label className="gg-cb-check gg-cb-share"><input type="checkbox" disabled={disabled} checked={state.share} onChange={e=>setField('share',e.target.checked)}/><span>Send til {state.names.partner} for godkjenning<small>Lagresultatet og {partnerRounds} {partnerRounds===1?'golvrunde':'golvrundar'}. Partnaren stadfestar eigne sett.</small></span></label>}
   {error&&<p role="alert" className="auth-error">{error}</p>}<button type="button" className="primary-button" disabled={busy} onClick={save}>{busy?'Lagrar …':state.submitted?'Prøv same lagring igjen':shareReady&&state.share?'Lagre og send':'Lagre økt'}</button>{!state.submitted&&<button type="button" className="secondary-button" onClick={()=>{setDiscard(true)}}>Forkast</button>}{discard&&<div className="gg-cb-discard" role="alert"><strong>Forkasta økta utan å lagra?</strong><button type="button" className="secondary-button" onClick={()=>setDiscard(false)}>Avbryt</button><button type="button" className="secondary-button" onClick={()=>{try{localStorage.removeItem(key)}catch{}onCancel?.()}}>Ja, forkast</button></div>}
  </div>}
 </section>
}
