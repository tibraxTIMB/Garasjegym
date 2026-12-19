import { CalendarDays, ChevronDown, ChevronRight, ClipboardList, Clock3, Dumbbell, Play, Radio, Settings2, UserRound, Users, X } from 'lucide-react'
import {useState,useRef,useEffect} from 'react'
import {getGroupClassLiveTimer,groupClassElapsed} from '../lib/groupClassLiveTimer.js'
import {platformStationPeople} from '../lib/platformStudio.js'
import './group-class-details.css'

function StationSheet({wod,roster}){
 const [part,setPart]=useState(0),[round,setRound]=useState(0)
 const plan=wod.timer_settings?.workout_schema?.platform_studio
 const phase=plan?.phases?.[part]
 if(!phase?.stations?.length||!Array.isArray(roster)||!Number.isInteger(+plan.people)||+plan.people<2||+plan.people>8)return null
 const turns=Number(phase.rotations)||1
 return <details className="gg-group-disclosure">
  <summary>Stasjonsfordeling · {wod.name}</summary>
  <p>Påmelde og gjester utan registrert fråvær. Fordelinga følgjer oppmøtelista.</p>
  {roster.length!==Number(plan.people)&&<p role="alert">{roster.length} deltakarar · planen har {plan.people} plassar. Tilpass oppmøtet eller vel ei anna økt.</p>}
  {plan.phases.length>1&&<label>Del<select value={part} onChange={e=>{setPart(Number(e.target.value));setRound(0)}}>{plan.phases.map((p,i)=><option key={i} value={i}>{i+1}. {p.name}</option>)}</select></label>}
  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
   <button type="button" className="secondary-button" disabled={!round} onClick={()=>setRound(round-1)}>Førre</button>
   <strong>{round+1} / {turns}</strong>
   <button type="button" className="secondary-button" disabled={round+1>=turns} onClick={()=>setRound(round+1)}>Neste</button>
  </div>
  {phase.stations.map((st,j)=><div key={j} className="gg-group-program-part">
    <strong>{j+1}. {st.name} · {platformStationPeople(plan,phase,j,round).map(i=>roster[i]||'Ledig').join(' + ')||'Ledig'}</strong>
    <small>{st.equipment} · {st.seconds||phase.seconds} s</small>
    <p>{st.items?.map(x=>x.exercise_name).join(' · ')}</p>
  </div>)}
  {roster.length>plan.people&&<p role="alert">Utan stasjon · {roster.slice(Number(plan.people)).join(', ')}</p>}
 </details>
}

function ClassPrep({program,item,roster,now,live,finished,busy,boardError,onBoardStart,onBoardStatus}){
 const [wide,setWide]=useState(false),[awake,setAwake]=useState(false)
 const panel=useRef(null)
 useEffect(()=>{
   if(!wide)return
   const previous=document.activeElement
   panel.current?.querySelector('button')?.focus({preventScroll:true})
   function back(e){if(e.key==='Escape'){e.stopPropagation();setWide(false)}}
   document.addEventListener('keydown',back,true)
   let lock,closed=false
   async function request(){
     if(document.hidden||!navigator.wakeLock||lock&&!lock.released)return
     try{
       const token=await navigator.wakeLock.request('screen')
       if(closed){token.release();return}
       lock=token;setAwake(true)
       token.addEventListener('release',()=>{if(!closed&&lock===token)setAwake(false)})
     }catch{if(!closed)setAwake(false)}
   }
   function exit(){if(document.fullscreenElement!==panel.current)setWide(false)}
   document.addEventListener('fullscreenchange',exit)
   document.addEventListener('visibilitychange',request)
   request()
   return()=>{closed=true;document.removeEventListener("keydown",back,true);previous?.focus?.({preventScroll:true});lock?.release().catch(()=>{});document.removeEventListener('fullscreenchange',exit);document.removeEventListener('visibilitychange',request)}
 },[wide])
 const gear=new Set()
 let elapsed=0
 const rows=program.map(w=>{
   const schema=w.timer_settings?.workout_schema
   const phases=schema?.platform_studio?.phases||[]
   for(const phase of phases)for(const s of phase.stations||[])if(s.equipment)gear.add(s.equipment)
   for(const ex of schema?.items||[])for(const g of [ex.equipment].flat())if(typeof g==='string'&&g.trim())gear.add(g.trim())
   const start=elapsed
   elapsed+=Number(w.duration_minutes)||0
   return <div className="gg-group-program-part" key={w.id}>
    <strong>{w.name} · {w.duration_minutes?start+'–'+elapsed+' min':'Ukjend tid'}</strong>
    {phases.map((phase,i)=><div key={i}><b>{phase.name}</b><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(115px,1fr))',gap:6}}>
     {phase.stations?.map((s,j)=><div key={j} style={{background:'#20333f',padding:10,borderRadius:10,color:'#fff'}}><strong>{j+1} · {s.name}</strong><br/>{s.equipment}<br/>{Array.isArray(roster)&&platformStationPeople(schema.platform_studio,phase,j,0).map(k=>roster[k]||'Ledig').join(' + ')}</div>)}
    </div></div>)}
    
   </div>
 })
 const start=Date.parse(item.starts_at)
 const seconds=Math.max(0,Math.ceil((start-now)/1000))
 const elapsedLive=live?groupClassElapsed(live,now):0
 const schema=live?.timer_settings?.workout_schema
 const clock=live?getGroupClassLiveTimer({format:live.timer_format,elapsed:elapsedLive,settings:{...live.timer_settings,duration_seconds:schema?.duration_seconds??schema?.time_cap_seconds??live.timer_settings?.duration_seconds??live.timer_duration_seconds}}):null
 const showTime=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(Math.floor(n%60)).padStart(2,'0')
 const order=live?.wod_ids?.length?live.wod_ids:program.map(w=>w.id)
 const index=Math.max(0,order.indexOf(live?.wod_id),Number(live?.active_wod_index)||0)
 const current=program.find(w=>w.id===order[index])
 const next=program.find(w=>w.id===order[index+1])
 const canStart=item.published&&!item.cancelled_at&&!finished&&!live&&Number.isFinite(start)
 const countdown=seconds>3600?new Date(start).toLocaleTimeString('nn-NO',{timeZone:'Europe/Oslo',hour:'2-digit',minute:'2-digit'}):showTime(seconds)
 const label=live?(live.status==='paused'?'Pause':clock?.phase||'Medgått tid'):finished?'Timen er avslutta':!item.published?'Kladd':seconds>3600?'Timestart':seconds?'Til start':'Klar til start'
 async function openBoard(){
   setWide(true)
   try{await panel.current.requestFullscreen()}catch{/* Fixed viewport fallback. */}
 }
 return <section>
  <button type="button" className={canStart?'secondary-button':'primary-button'} style={{width:'100%',minHeight:54}} onClick={openBoard}>
    {live?'Vis fellesklokka':finished?'Vis programmet':'Klargjer på skjermen'} · {live?showTime(elapsedLive):countdown}
  </button>
  <div ref={panel} className="gg-class-board" hidden={!wide} style={wide?{position:'fixed',inset:0,zIndex:15000,background:'#08131d',color:'white',padding:'max(14px, env(safe-area-inset-top)) 16px 24px',overflow:'auto',height:'100dvh',boxSizing:'border-box',textAlign:'center'}:undefined}>
   <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10}}>
    <small role="status">{awake?'Skjermen er vaken':'Skjermlås kan slå inn'}</small>
    <button type="button" className="secondary-button" onClick={async()=>{try{if(document.fullscreenElement===panel.current)await document.exitFullscreen()}finally{setWide(false)}}}>Tilbake til timen</button>
   </div>
   <div className="gg-board-layout"><div>
   <h2 style={{fontSize:'clamp(22px,4vw,58px)',marginBlock:'1vh'}}>{item.title}</h2>
   <div style={{fontSize:'clamp(16px,2.4vw,36px)',color:live?.status==='active'?'#85efbb':'#ffbe66',fontWeight:700}}>{label}</div>
   <div role="timer" style={{font:'900 min(27vw,36dvh)/1.05 system-ui',fontVariantNumeric:'tabular-nums',letterSpacing:'-.045em'}}>{live?showTime(clock?.phaseRemaining??elapsedLive):countdown}</div>
   {live&&clock?.round&&<strong>Runde {clock.round}{clock.rounds?' / '+clock.rounds:''}</strong>}
   </div><div className="gg-board-program">
   {current&&order.length>1&&<small>Økt {index+1} av {order.length}</small>}
   <p style={{fontSize:'clamp(17px,2.4vw,34px)',marginBlock:'1vh'}}>{current?.name||live?.session_title||item.main_text||'Fellestrening'}</p>
   {next&&<p>Neste økt · {next.name}</p>}
   <p>{roster?.length?roster.join(' · '):'Ingen stadfesta deltakarar viste'}</p>
   </div></div>
   {boardError&&<p role="alert">{boardError}</p>}
   {live?<button type="button" className="primary-button" disabled={!!busy} onClick={()=>onBoardStatus(live.status==='paused'?'active':'paused')}>{live.status==='paused'?'Hald fram':'Pause fellesklokka'}</button>:!finished&&item.published&&<button type="button" className="primary-button" style={{minHeight:54}} disabled={!canStart||!!busy} onClick={onBoardStart}>{busy?'Vent …':'Start no'}</button>}
   {!live&&!finished&&<small style={{display:'block',marginTop:10}}>Du startar sjølv. Ingen automatisk start.</small>}
   {wide&&<div style={{maxWidth:900,margin:'18px auto',textAlign:'left'}}>
     {program.map(w=><StationSheet key={w.id} wod={w} roster={roster}/>)}
     <details className="gg-group-disclosure"><summary>Program og utstyr</summary>
      <p>{[...gear].join(' · ')}</p>{rows}
     </details>
   </div>}
  </div>
  <details className="gg-group-disclosure">
   <summary>Førebu timen · {elapsed} av {item.duration_minutes} min</summary>
   <div>
   <strong>Utstyr</strong>
   {[...gear].map(g=><label key={g} style={{display:'flex',alignItems:'center',gap:8,minHeight:44}}><input style={{width:21,height:21}} type="checkbox"/>{g}</label>)}
   <small>Kontroller utstyr og bytepausar for alle delar. Berre oppgitt tid og utstyr er rekna med.</small>
   {elapsed>item.duration_minutes&&<p role="alert">Programmet er {elapsed-item.duration_minutes} min for langt.</p>}
   {rows}
  </div>
 </details>
 </section>
}

export default function GroupClassDetails({clockNow=Date.now(),boardError,onBoardStart,onBoardStatus,onCopy,item,booking,bookingKnown=true,onRetryBookingInfo,feedback,attendeeCount,instructor,live,finishedSession,staff,busy,wods,
 roster,guestNotes=item.coach_notes,guestList,resultActions,onClose,onOpenWod,onBook,onCancelBooking,onEdit,onCancelClass,onDelete,onStartLive,attendanceList}){
 const date=new Date(item.starts_at)
 const future=!live&&!finishedSession&&date>new Date()
 const program=(item.wod_ids||[]).map(id=>wods.find(w=>w.id===id)).filter(Boolean)
 const textProgram=[['Oppvarming',item.prep_text],['Hovuddel',item.main_text],['Avslutning',item.finish_text]].filter(([,text])=>text)
 const selfStatus=booking?.status==='waitlist'?'Du står på venteliste':booking?.status==='pending'?'Påmeldinga ventar':'Du er påmeld'
 const kind=item.type&&item.type!=='Gruppetime'?item.type:'Gruppetime'
 return <div className="modal-backdrop" role="presentation" onClick={onClose}>
  <section className="booking-create class-detail-modal gg-group-sheet" role="dialog" aria-modal="true" aria-label="Detaljar om gruppetime" onClick={e=>e.stopPropagation()} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();onClose()}}}>
   <header className="gg-group-sheet-head"><div><span className="section-kicker">{kind}</span><h3>{item.title}</h3>
     <span className="gg-group-date"><CalendarDays size={15} aria-hidden="true"/>{date.toLocaleDateString('nn-NO',{weekday:'short',day:'numeric',month:'short',year:'numeric'})} · {date.toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'})}</span></div>
    <button type="button" className="gg-group-close" aria-label="Lukk" onClick={onClose}><X size={20}/></button>
   </header>
   <div className="gg-group-facts" aria-label="Om timen" role="group">
    <span><Clock3 size={16} aria-hidden="true"/>{item.duration_minutes} min</span>
    <span><Users size={16} aria-hidden="true"/>{attendeeCount==null?'Tal på påmelde ukjent':attendeeCount+'/'+item.capacity+' påmelde'}</span>
    {item.instructor_id&&<span><UserRound size={16} aria-hidden="true"/>{instructor}</span>}
   </div>
   {staff&&!live&&!finishedSession&&item.published&&!item.cancelled_at&&<button type="button" disabled={!!busy} className="primary-button" style={{width:'100%',minHeight:56}} onClick={onStartLive}><Play size={16}/> Start no</button>}
   {staff&&!item.cancelled_at&&<ClassPrep now={clockNow} live={live} finished={finishedSession} busy={busy} boardError={boardError} onBoardStart={onBoardStart} onBoardStatus={onBoardStatus} key={item.id} item={item} roster={roster} program={program}/>}

   {item.cancelled_at&&<p className="auth-error" role="status">Gruppetimen er avlyst. {item.cancellation_note||''}</p>}
   {!item.published&&!item.cancelled_at&&<p className="booking-draft">Kladd · ikkje synleg for medlemmar</p>}
   {item.description&&<p className="gg-group-description">{item.description}</p>}
   {(program.length>0||textProgram.length>0)&&<section className="gg-group-program" aria-label="Økta">
    <h4><ClipboardList size={16} aria-hidden="true"/> Program for timen</h4>
    {program.map(w=>!onOpenWod?<details key={w.id} className="gg-group-disclosure">
     <summary>{w.name} · {w.format}{w.duration_minutes?' · '+w.duration_minutes+' min':''}</summary>
     <p style={{whiteSpace:'pre-line'}}>{typeof w.movements==='string'&&w.movements.trim()||w.timer_settings?.workout_schema?.items?.map(x=>x.exercise_name).filter(Boolean).join(' · ')||'Ingen øvingar er førte opp.'}</p>
     {typeof w.notes==='string'&&w.notes&&<p>{w.notes}</p>}
    </details>:<button type="button" className="gg-group-wod-link" key={w.id} onClick={()=>onOpenWod?.(w.id,live?.id||finishedSession?.id||null)} aria-label={'Opne WOD-kortet: '+w.name}>
     <Dumbbell size={18} aria-hidden="true"/><span><strong>{w.name}</strong><small>{w.format}{w.duration_minutes?' · '+w.duration_minutes+' min':''}</small></span><ChevronRight size={17} aria-hidden="true"/>
    </button>)}
    {textProgram.length>0&&<details className="gg-group-disclosure"><summary>Oppvarming og resten av programmet <ChevronDown size={16} aria-hidden="true"/></summary>
     {textProgram.map(([label,text])=><div className="gg-group-program-part" key={label}><strong>{label}</strong><p>{text}</p></div>)}
    </details>}
   </section>}
   {live&&<p className="gg-group-live" role="status"><Radio size={15} aria-hidden="true"/> Gruppetimen er {live.status==='paused'?'pausa':'i gang'}</p>}
   {!live&&finishedSession&&<p className="gg-group-live"><Radio size={15} aria-hidden="true"/> Gruppetimen er avslutta</p>}
   {resultActions}
   {feedback&&<p className={feedback.error?'auth-error':'auth-message'} role={feedback.error?'alert':'status'}>{feedback.error||feedback.notice}</p>}
   {!item.cancelled_at&&<div className="gg-group-booking">
    {!bookingKnown?<span role="status">Påmeldingsstatus ukjend</span>:booking?<><span className="booking-confirmed">{selfStatus}</span>{future&&<button type="button" className="secondary-button" disabled={busy===item.id} onClick={onCancelBooking}>{booking.status==='waitlist'?'Forlat ventelista':'Meld deg av'}</button>}</>
    :item.published&&<button type="button" className="primary-button" disabled={!future||busy===item.id} onClick={onBook}>{!future?'Påmeldinga er stengd':attendeeCount!=null&&attendeeCount>=item.capacity?'Meld på venteliste':'Meld på denne timen'}</button>}
   </div>}
   {(!bookingKnown||attendeeCount==null)&&onRetryBookingInfo&&<button type="button" className="secondary-button" onClick={onRetryBookingInfo}>Prøv igjen</button>}
   {staff&&<details className="gg-group-disclosure"><summary>Deltakarar og oppmøte · {attendeeCount??'–'} påmelde{guestList?' + gjester':''}</summary>
    <div className="class-attendee-list"><b>Medlemmer og venteliste</b>{attendanceList??<small>Oppmøtelista er ikkje tilgjengeleg.</small>}</div>
    {guestList}
   </details>}
   {staff&&program.map(w=><StationSheet key={w.id} wod={w} roster={roster}/>)}
   {staff&&<details className="gg-group-disclosure gg-group-admin">
    <summary><Settings2 size={17} aria-hidden="true"/> Administrasjon <ChevronDown size={16} aria-hidden="true"/></summary>
    {guestNotes&&<div className="gg-group-program-part"><strong>Interne instruktørnotat</strong><p>{guestNotes}</p></div>}

    <div className="gg-group-admin-actions">
        {staff&&onCopy&&<button type="button" className="secondary-button" onClick={onCopy}>Kopier som ny time</button>}
     <button type="button" className="secondary-button" onClick={onEdit}>Rediger gruppetime</button>
     {!item.cancelled_at&&future&&!live&&<button type="button" className="secondary-button" onClick={onCancelClass}>Avlys gruppetime</button>}
     <button type="button" className="secondary-button" onClick={onDelete}>Slett gruppetime</button>
    </div>
   </details>}
  </section>
 </div>
}
