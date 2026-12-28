import {useEffect,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {battleProgress,personalFloorRounds,calValue,battleTotals,battleExercises,battleParticipantName} from '../lib/groupCalorieBattle.js'
import './group-calorie-battle.css'

const fmt=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0')
const labels={bike:'SYKKEL',row:'ROMASKIN'}
const initial=retro=>({events:[],start:null,end:retro?0:null,slot:'A',names:{partner:'',C:'',D:''},scores:['','','',''],personal:{row:'',bike:''},ownRounds:'',swapped:false,retrospective:retro})
function read(key,retro){try{const x=JSON.parse(localStorage.getItem(key));return x?.events&&x?.personal&&x?.scores?.length===4?{...x,names:{...initial(retro).names,...x.names}}:initial(retro)}catch{return initial(retro)}}
export default function GroupCalorieBattle({plan:sourcePlan,wod,memberId,saveToken,workoutDate,retrospective=false,classSessionId=null,assignmentId=null,programSessionId=null,onSaved,onCancel}){
 const key='gg:calorie-battle:'+memberId+':'+saveToken
 const [state,setState]=useState(()=>read(key,retrospective))
 const count=state.count??sourcePlan.participant_count
 const duo=count===2
 const plan={...sourcePlan,participant_count:count}
 const meters=plan.unit==='m',unit=meters?'m':'CAL'
 const scores=state.scores.slice(0,count)
 const sizePicker=<label className="gg-cb-field">Deltakarar<select disabled={!!state.submitted||sourcePlan.teams.length<2} value={count} onChange={e=>setField('count',Number(e.target.value))}><option value="2">2 · Eitt par</option><option value="4">4 · To lag</option></select></label>
 const [now,setNow]=useState(Date.now)
 const [error,setError]=useState('')
 const [calOpen,setCalOpen]=useState(false)
 const calDialog=useRef(null)
 const [members,setMembers]=useState([])
 const [memberStatus,setMemberStatus]=useState('loading')
 useEffect(()=>{if(retrospective||state.start!==null)return;let active=true;supabase.from('profiles').select('id,display_name').eq('active',true).eq('membership_status','approved').neq('id',memberId).order('display_name').then(({data,error})=>{if(!active)return;setMembers(error?[]:(data||[]).filter(m=>m.id!==memberId&&m.display_name));setMemberStatus(error?'unavailable':'ready')},()=>{if(active)setMemberStatus('unavailable')});return()=>{active=false}},[memberId,retrospective,state.start])
 const [busy,setBusy]=useState(false)
 const lock=useRef(false)
 const [draftOK,setDraftOK]=useState(true)
 const persist=x=>{try{localStorage.setItem(key,JSON.stringify(x));return true}catch{return false}}
 useEffect(()=>{setDraftOK(persist(state))},[key,state])
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),200);return()=>clearInterval(id)},[])
 const elapsed=state.end??(state.start==null?0:Math.min(plan.cap_seconds,Math.max(0,Math.floor((now-state.start)/1000))))
 const progress=battleProgress(plan,state.events)
 const ended=state.end!==null||elapsed>=plan.cap_seconds||progress.done
 const awaitingSwap=progress.phase===1&&!state.swapped&&!ended
 const left=state.start===null||ended?0:Math.max(0,Math.ceil((state.start-now)/1000))
 const live=!left&&state.start!==null&&!ended&&!awaitingSwap
 useEffect(()=>{if(!live)setCalOpen(false)},[live])
 useEffect(()=>{const dialog=calDialog.current;if(calOpen&&live&&dialog&&!dialog.open)dialog.showModal();return()=>{if(dialog?.open)dialog.close()}},[calOpen,live])
 useEffect(()=>{if(state.end===null&&(elapsed>=plan.cap_seconds||progress.done))setState(x=>({...x,end:elapsed}))},[state.end,elapsed,progress.done,plan.cap_seconds])
 const own=state.retrospective?(state.ownRounds===''?null:Number(state.ownRounds)):personalFloorRounds(plan,state.events,state.slot)
 const total=battleTotals(scores)
 const displayName=slot=>battleParticipantName(slot,state.slot,state.names)
 const setField=(k,v)=>setState(x=>({...x,[k]:v}))
 function round(team){
  const stamp=Date.now()
  setState(x=>{
   if(x.start===null||stamp<x.start||x.end!==null||x.submitted)return x
   const time=Math.min(plan.cap_seconds,Math.max(0,Math.floor((stamp-x.start)/1000)))
   const p=battleProgress(plan,x.events)
   if(time>=plan.cap_seconds||p.teams[team].waiting||p.done||p.phase===1&&!x.swapped)return x
   const events=[...x.events,{team,seconds:time}]
   return {...x,events,end:battleProgress(plan,events).done?time:null}
  })
 }
 function undo(team){
  setState(x=>{
   if(x.end!==null||x.submitted)return x
   const p=battleProgress(plan,x.events),idx=x.events.findLastIndex(e=>e.team===team)
   if(idx<0||p.phase===1&&p.counts[team]<=p.half)return x
   return {...x,events:x.events.filter((_,i)=>i!==idx)}
  })
 }
 async function save(){
  if(lock.current||!ended)return
  setError('')
  if(!state.submitted){
   if(own===null||!Number.isInteger(own)||own<0||own>2*plan.floor_rounds_per_turn){setError('Registrer tal eigne fullførte golvrundar.');return}
   if(Object.values(state.personal).some(v=>v!==''&&calValue(v)===null)||scores.some(v=>v!==''&&calValue(v)===null)){setError(unit+' må vere eit heiltal frå null og oppover.');return}
   if(Object.values(state.personal).every(v=>calValue(v)===null)){setError('Registrer minst eitt eige maskinresultat. Bruk 0 ved null resultat.');return}
  }
  const exercises=battleExercises(plan,own??0,state.personal)
  const ownCal=Object.values(state.personal).map(calValue).filter(v=>v!==null).reduce((a,b)=>a+b,0)
  const complete=state.retrospective?own===2*plan.floor_rounds_per_turn&&Object.values(state.personal).every(v=>calValue(v)!==null):progress.done
  const payload=state.submitted||{
   member_id:memberId,save_token:saveToken,title:wod.name,source_wod_id:wod.id,class_live_session_id:classSessionId,workout_date:workoutDate,format:'For Time',rounds:Math.max(1,own||0),...(meters?{score_distance:ownCal,score_unit:'m'}:{score_calories:ownCal}),score_time_seconds:state.retrospective?null:elapsed,
   result_data:{version:3,format:'For Time',manual_entry:state.retrospective,elapsed_seconds:state.retrospective?null:elapsed,completed:complete,...(meters?{distance:ownCal}:{calories:ownCal}),group_calorie_battle:{version:1,participant_count:count,unit:plan.unit,own_floor_rounds:own,own_slot:state.slot,[meters?'own_meters':'own_calories']:{row:calValue(state.personal.row),bike:calValue(state.personal.bike)},team_totals:total?.totals??null,winner:total?.winner??null,[meters?'team_machine_meters':'team_machine_calories']:scores.map(calValue),split_seconds:progress.teams.map(t=>t.splitSeconds),completed:complete}},
   note:'Gruppetime · eiga treningsføring. Lagresultat er separat frå personlege resultat.',exercises
  }
  lock.current=true;setBusy(true)
  try{
   const frozen={...state,submitted:payload}
   if(!persist(frozen))throw Error('Lokal sikring feila. Prøv igjen før du avsluttar.')
   setState(frozen)
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||user?.id!==memberId)throw Error('Innlogginga kunne ikkje stadfestast.')
   const {data,error:rpcError}=await supabase.rpc('save_workout_with_pt_links',{p_workout:payload,p_assignment_id:assignmentId,p_program_session_id:programSessionId})
   if(rpcError||!data)throw rpcError||Error('Lagring ikkje stadfesta.')
   try{localStorage.removeItem(key)}catch{}
   onSaved?.(data)
  }catch(e){setError(e?.message||'Kunne ikkje lagra. Resultatet er sikra lokalt; prøv same lagring igjen.')}
  finally{lock.current=false;setBusy(false)}
 }
 const disabled=busy||Boolean(state.submitted)
 const personalInput=(m)=> <label className="gg-cb-field" key={m}>Mine {unit} · {labels[m]}<input disabled={disabled} type="number" min="0" step="1" inputMode="numeric" placeholder={unit} value={state.personal[m]} onChange={e=>setState(x=>({...x,personal:{...x.personal,[m]:e.target.value}}))}/></label>
 const scoreInput=(i,caption)=> <label className="gg-cb-field">{caption}<input type="number" inputMode="numeric" min="0" step="1" placeholder={unit} disabled={disabled} value={state.scores[i]} onChange={e=>setState(x=>({...x,scores:x.scores.map((v,j)=>i===j?e.target.value:v)}))}/></label>
 return <section data-gg-battle={ended?'done':left?'prepare':live?'work':awaitingSwap?'swap':'ready'} className={'gg-cb'+(state.start!==null&&!ended?' gg-cb--focused':'')+(live?' gg-cb--live':'')}>
  <header className="gg-cb-head"><div><small>GARASJEGYM · GRUPPETIME</small><h2>{wod.name}</h2></div><button type="button" className="secondary-button" onClick={()=>{const request=document.fullscreenElement?document.exitFullscreen?.():document.querySelector('.gg-cb')?.requestFullscreen?.();request?.catch(()=>setError('Fullskjerm er ikkje tilgjengeleg på denne eininga.'))}} aria-label="Fullskjerm">⛶</button></header>
  {!draftOK&&<p role="alert">Lokal sikring feila. Hald appen open.</p>}
  {error&&!ended&&<p role="alert">{error}</p>}
  {!ended&&<div className="gg-cb-clock"><strong>{left||fmt(elapsed)}</strong>
   {left>0?<><span>START OM {left} S</span><button type="button" className="secondary-button" onClick={()=>setState(x=>x.start>Date.now()?{...x,start:null}:x)}>Avbryt nedteljing</button></>:<span>CAP {fmt(plan.cap_seconds)}{state.start!==null?` · FASE ${state.swapped?2:1}/2`:' · KLAR'}</span>}
   {state.start===null&&<button type="button" data-start-ten="" className="primary-button" onClick={()=>{const stamp=Date.now();setNow(stamp);setField('start',stamp+10000)}}>Start om 10 s</button>}
  </div>}
  {state.start===null&&!ended&&<div className="gg-cb-setup">
    {sizePicker}<small>Maks {unit} · Sykkel → Romaskin · Byte etter {plan.floor_rounds_per_turn} golvrundar</small>
    <div className="gg-cb-roster" style={duo?{gridTemplateColumns:"1fr"}:undefined}>
      <section className="gg-cb-roster-team team-0" aria-label="Lag 1"><h4>Lag 1</h4>
        <label>Eg startar på<select value={state.slot} onChange={e=>setField('slot',e.target.value)}><option value="A">Golv · Deg</option><option value="B">Sykkel · Deg</option></select></label>
        <label>Partnar · {state.slot==='A'?'Sykkel':'Golv'}<input type="text" maxLength={60} value={state.names.partner} placeholder="Namn på partnar" onChange={e=>setState(x=>({...x,names:{...x.names,partner:e.target.value}}))}/></label>
        {members.length>0&&<label>Vel frå medlemslista<select value="" onChange={e=>{const m=members.find(m=>m.id===e.target.value);if(m)setState(x=>({...x,names:{...x.names,partner:m.display_name}}))}}><option value="">Vel medlem</option>{members.map(m=><option value={m.id} key={m.id}>{m.display_name}</option>)}</select></label>}
        {memberStatus==='unavailable'&&<small>Medlemslista er ikkje tilgjengeleg. Skriv namnet direkte.</small>}
      </section>
      {!duo&&<section className="gg-cb-roster-team team-1" aria-label="Lag 2"><h4>Lag 2</h4>{['C','D'].map((slot,i)=><label key={slot}>{i===0?'Golv':'Romaskin'} · Gjest {i+1}<input maxLength={40} value={state.names[slot]} placeholder={'Gjest '+(i+1)} onChange={e=>setState(x=>({...x,names:{...x.names,[slot]:e.target.value}}))}/></label>)}</section>}
    </div>
    <small>Namna følgjer deltakarane gjennom alle byte. Berre di eiga økt blir lagra.</small>
    <button type="button" className="primary-button" onClick={()=>{const stamp=Date.now();setNow(stamp);setField('start',stamp)}}>Start økta</button><button type="button" className="secondary-button" onClick={onCancel}>Tilbake</button>
  </div>}
  {awaitingSwap&&<div className="gg-cb-results"><h3>Felles maskinbyte</h3><p>Les av samla {unit} før de nullstiller maskinene. Klokka held fram. De kan også notere tala på whiteboard.</p><div className="gg-cb-score-grid">{scoreInput(0,'Lag 1 · Sykkel')}{!duo&&scoreInput(2,'Lag 2 · Roing')}</div><button type="button" className="primary-button" onClick={()=>setField('swapped',true)}>Byt maskin</button></div>}
  {live&&<>
   <div className="gg-cb-live">
    <div className="gg-cb-teams" style={duo?{gridTemplateColumns:"1fr"}:undefined}>{progress.teams.map((t,i)=><article className={'gg-cb-team team-'+i} key={i} aria-label={'Lag '+(i+1)}>
      <header><b>LAG {i+1}</b><span>Tur {Math.min(4,t.waiting?t.stage:t.stage+1)}/4</span></header>
      <div className="gg-cb-role"><small>{t.waiting?'KVILE':'GOLV'}</small><strong>{displayName(t.floor)}</strong></div>
      <div className="gg-cb-roundprogress"><div className="gg-cb-pips" aria-label={t.within+' fullførte rundar'}>{Array.from({length:plan.floor_rounds_per_turn},(_,j)=><i key={j} className={t.waiting||j<t.within?'done':''}/>)}</div><small>{t.waiting?plan.floor_rounds_per_turn:t.within}/{plan.floor_rounds_per_turn}</small></div>
      <div className="gg-cb-role"><small>{labels[t.machine]}{meters?' · m':''}</small><strong>{displayName(t.erg)}</strong></div>
      <div className="gg-cb-team-actions"><button type="button" className="primary-button" disabled={t.waiting} onClick={()=>round(i)}>{t.waiting?'Vent · ERG':'+ Runde'}</button><button type="button" className="secondary-button" aria-label={'Angre golvrunde lag '+(i+1)} disabled={!t.count||progress.phase===1&&t.count<=progress.half} onClick={()=>undo(i)}>↶</button></div>
      <small className="gg-cb-splits" title={t.splitSeconds.map(fmt).join(' · ')}>Byte {t.splitSeconds.length?t.splitSeconds.map((sec,j)=><time key={j}>{fmt(sec)}</time>):'–'}</small>
    </article>)}</div>
    <div className="gg-cb-floor"><h3>Golvrunde · {plan.floor.reduce((sum,x)=>sum+x.reps,0)} reps</h3><div className="gg-cb-floor-grid">{plan.floor.map(x=><div key={x.exercise_id}><b>{x.reps}</b><span>{x.exercise_name}</span></div>)}</div></div>
   </div>
   <p className="gg-cb-status">{progress.teams.some(t=>t.waiting)?state.swapped?'Eitt lag ferdig · hald fram på ERG':'Eitt lag klart · vent på felles maskinbyte':state.swapped?'Fase 2 · partnarbyte etter '+plan.floor_rounds_per_turn+' rundar':'Partnarbyte etter '+plan.floor_rounds_per_turn+' rundar'}</p>
   <div className="gg-cb-live-actions"><button type="button" className="secondary-button" onClick={()=>setCalOpen(true)}>Registrer {unit}</button><button type="button" className="secondary-button" onClick={()=>{if(window.confirm('Avslutte økta og registrere utført arbeid?'))setField('end',elapsed)}}>Avslutt</button></div>
   {calOpen&&<dialog ref={calDialog} className="gg-cb-cal-dialog" aria-label={'Registrer '+unit} onCancel={()=>setCalOpen(false)}><header><h3>Registrer {unit}</h3><button type="button" className="secondary-button" onClick={()=>setCalOpen(false)}>Lukk</button></header><div className="gg-cb-score-grid">{scoreInput(0,'Lag 1 · Sykkel')}{!duo&&scoreInput(2,'Lag 2 · Roing')}{scoreInput(1,'Lag 1 · Roing')}{!duo&&scoreInput(3,'Lag 2 · Sykkel')}{personalInput('bike')}{personalInput('row')}</div><button type="button" className="primary-button" onClick={()=>setCalOpen(false)}>Ferdig</button></dialog>}
  </>}
  {ended&&<div className="gg-cb-results"><h3>Resultat {state.retrospective?'· etterregistrering':'· '+fmt(elapsed)}</h3>
   {state.retrospective?<>{sizePicker}<label>Mi plassering<select disabled={disabled} value={state.slot} onChange={e=>setField('slot',e.target.value)}><option value="A">A</option><option value="B">B</option></select></label><label>Eigne fullførte golvrundar<input disabled={disabled} type="number" inputMode="numeric" min="0" max={2*plan.floor_rounds_per_turn} value={state.ownRounds} onChange={e=>setField('ownRounds',e.target.value)}/></label></>:<p>Mine golvrundar: {own}/{2*plan.floor_rounds_per_turn} golvrundar stadfesta</p>}
   <div className="gg-cb-score-grid">{['bike','row'].map(personalInput)}</div>
   <details open={!state.retrospective}><summary>Lagresultat (valfritt)</summary><div className="gg-cb-score-grid">{scoreInput(0,'Lag 1 · Sykkel')}{!duo&&scoreInput(2,'Lag 2 · Roing')}{scoreInput(1,'Lag 1 · Roing')}{!duo&&scoreInput(3,'Lag 2 · Sykkel')}</div>{total&&<p className="gg-cb-status">{total.totals.join(' – ')} {unit}{duo?'':total.winner?' · '+'Lag '+total.winner+' vinn':' · Uavgjort'}</p>}</details>
   <small>Berre dine eigne stadfesta golvrundar og maskinresultat blir lagra som personlege resultat. Ufullført golvrunde blir ikkje estimert. Gjestene får ingen treningslogg.</small>
   {error&&<p role="alert" className="auth-error">{error}</p>}<button type="button" className="primary-button" disabled={busy} onClick={save}>{busy?'Lagrar …':state.submitted?'Prøv same lagring igjen':'Lagre økt'}</button>{!state.submitted&&<button type="button" className="secondary-button" onClick={()=>{if(window.confirm('Forkaste denne økta?')){try{localStorage.removeItem(key)}catch{}onCancel?.()}}}>Forkast</button>}
  </div>}
 </section>
}
