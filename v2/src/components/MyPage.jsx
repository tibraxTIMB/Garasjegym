import {TeammateLine} from './WorkoutTeammate.jsx'
import {teammateName,readWorkoutTeammates} from '../lib/workoutTeammates.js'
import {progressHighlight,sessionLabel} from '../lib/logProgress.js'
import MemberProgress from './MemberProgress.jsx'
import {battleMachines} from '../lib/battleMachines.js'
import {battleHistory,battleFloorRows} from '../lib/battleHistory.js'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import TrainingDistribution from './TrainingDistribution.jsx'
import SkillProgress from './SkillProgress.jsx'
import KommandoZentrale from './KommandoZentrale.jsx'
import {saveDoseProfile} from '../lib/doseProfile.js'
import {trainingActivity,validWeeklyGoal,trainingMetrics,sessionDuration,sessionRpe,sessionFocusProfile,sessionDurationSource,focusLabel,durationLabel,metricsTimeLabel,FOCUS_LABELS} from '../lib/trainingActivity.js'
import {useEffect,useMemo,useRef,useState} from 'react'
import {UserRound,Trophy,Activity,LoaderCircle,Mail,ShieldCheck,ArrowRight,TrendingUp,ToggleLeft,ToggleRight,ChevronLeft,ChevronRight,Trash2,List,Calendar,Music2,Pencil,BookOpen,HeartPulse,Star,CalendarCheck2,Users,Coffee,Watch,MoreHorizontal} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {deleteWorkoutAndLinkedRecords} from '../lib/deleteWorkout.js'
import {workoutPRVictories,historicalPRVictories,isPRVictorySoundEnabled,setPRVictorySoundEnabled} from '../lib/prVictory.js'
import GroupClassResults from './GroupClassResults.jsx'
import HelpCenter from './HelpCenter.jsx'
import ExercisePRCenter from './ExercisePRCenter.jsx'
import {workoutCompletionLabel} from '../lib/workoutFlow.js'
import {readAllHistory} from '../lib/readAllHistory.js'
import './formwerk-results.css'

const historyDateKey=value=>{if(!value)return '';if(/^\\d{4}-\\d{2}-\\d{2}$/.test(value))return value;const d=new Date(value);return Number.isNaN(d.getTime())?'':[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const historyMonthLabel=date=>date.toLocaleDateString('nn-NO',{month:'long',year:'numeric'})
const historyPrettyDate=value=>value?new Date(value+'T12:00:00').toLocaleDateString('nn-NO',{day:'numeric',month:'long',year:'numeric'}):'Dato ikkje sett'
function HistoryMachineLine({log}){
 const battle=log.result_data?.group_calorie_battle
 const line=battle&&battleMachines(battle).line
 return line?<small className="gg-log-score">{line}</small>:null
}
function HistoryLogSummary({log}){
 const exercises=Array.isArray(log.workout_exercises)?log.workout_exercises:[]
 const names=(log.result_data?.group_calorie_battle?battleFloorRows(exercises):exercises).map(e=>e.exercise_name).filter(Boolean)
 const completion=workoutCompletionLabel(log.result_data||{})
 return <span className="gg-history-compact-summary">
 {completion&&<small>{completion}</small>}
 {names.length>0&&<small>{names.length} {names.length===1?'øving':'øvingar'}</small>}
 {log.result_data?.manual_entry===true&&<small>Etterregistrert</small>}
 </span>
}


function logScoreLine(log){
 const composite=log.format==='Samansett økt',hasRound=log.score_rounds!=null||log.score_reps!=null,team=log.result_data?.team_score===true||log.result_data?.score_scope==='team'
 const battle=battleHistory(log.result_data?.group_calorie_battle)
 const parts=[battle?.line||log.format||'Trening']
 if(!battle&&hasRound&&(!composite||Number(log.score_rounds)>0||Number(log.score_reps)>0))parts.push((team?'Lag: ':'')+(log.score_rounds??0)+' rundar'+(Number(log.score_reps)>0?' + '+log.score_reps+' reps':''))
 const time=battle?log.result_data.elapsed_seconds??log.score_time_seconds:log.score_time_seconds
 if(time!=null){const sec=Math.max(0,Math.round(time));parts.push(Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'))}
 if(log.score_load_kg!=null)parts.push(log.score_load_kg+' kg')
 if(!battle&&log.score_calories!=null)parts.push(log.score_calories+' cal')
 if(!battle&&log.score_distance!=null)parts.push(log.score_distance+' '+(log.score_unit||'m'))
 return parts.join(' · ')
}
function LogMetrics({log}){
 const time=sessionDuration(log),rpe=sessionRpe(log),focus=sessionFocusProfile(log).primary,max=Math.max(0,...Object.values(focus)),source=sessionDurationSource(log)
 if(time===null&&rpe===null&&!max)return null
 return <span className="gg-edel-log-metrics">{time!==null&&<span title={source==='timer'?'Registrert timertid':'Eigenregistrert økttid'}>{durationLabel(time)}</span>}{rpe!==null&&<span>RPE {rpe}/10</span>}{max>0&&<span className="gg-edel-focus" title="Hovudfokus frå primære muskelroller i ulike dokumenterte øvingar, ikkje målt belastning">Fokus: {focusLabel(focus)}</span>}</span>
}
function ProgressChart({records}){
 const groups=useMemo(()=>{const map=new Map();records.forEach(r=>{const key=r.exercise_name+' · '+r.unit;const value=Number(String(r.result).replace(',','.'));if(!Number.isFinite(value))return;if(!map.has(key))map.set(key,[]);map.get(key).push({...r,value})});return [...map.entries()].map(([name,items])=>[name,items.sort((a,b)=>new Date(a.record_date)-new Date(b.record_date))]).filter(([,items])=>items.length>1)},[records])
 const [selected,setSelected]=useState('')
 useEffect(()=>{if(!groups.some(([name])=>name===selected))setSelected(groups[0]?.[0]||'')},[groups,selected])
 const series=groups.find(([name])=>name===selected)?.[1]||[]
 if(!groups.length)return <div className="empty-state">Progresjonsgrafen blir synleg når du har minst to registreringar på same øving og måleeining.</div>
 const values=series.map(x=>x.value),min=Math.min(...values),max=Math.max(...values),span=max-min||1
 const points=values.map((v,i)=>({x:18+i/Math.max(1,values.length-1)*284,y:94-(v-min)/span*72}))
 return <div className="pr-progress"><label>Vel øving<select value={selected} onChange={e=>setSelected(e.target.value)}>{groups.map(([name])=><option key={name}>{name}</option>)}</select></label><svg viewBox="0 0 320 112" role="img" aria-label={'Progresjon for '+selected}><path d="M14 94 H306 M14 18 V94" stroke="currentColor" opacity=".28" fill="none"/><polyline points={points.map(p=>p.x+','+p.y).join(' ')} fill="none" stroke="#f0a33a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{points.map((p,i)=><circle key={i} cx={p.x} cy={p.y} r="4" fill="#ffd15e"/>)}</svg><div className="pr-chart-foot"><span>{series[0]?.record_date}</span><strong>{series[series.length-1]?.value} {series[series.length-1]?.unit}</strong><span>{series[series.length-1]?.record_date}</span></div></div>
}

export default function MyPage({onMemberPractice,profile,email,watchAddon=false,onWatchAddonChange=()=>{},watchAddonError='',doseVariant='common',doseProfileDisabled=false,onDoseProfileUpdated=()=>{},onOpenWorkout,onRegisterWorkout,onOpenTrend,onOpenWeek,onLaunchWod=()=>{},onMusic=()=>{},onProfileUpdated=()=>{},onHelpNavigate=()=>{},initialHelpTopic=null,isPTCoach=false,initialTab='home',simpleMode=false,onSimpleModeChange=()=>{},simpleModeError='',simpleModeSaving=false,refreshToken=0,onClose=()=>{}}){
 const [logs,setLogs]=useState([]),[prs,setPrs]=useState([]),[favoriteWods,setFavoriteWods]=useState([]),[bookings,setBookings]=useState([]),[assignments,setAssignments]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[tab,setRawTab]=useState(initialTab),[selectedPR,setSelectedPR]=useState(null),[historyView,setHistoryView]=useState('list'),[calendarMonth,setCalendarMonth]=useState(()=>new Date(new Date().getFullYear(),new Date().getMonth(),1)),[selectedDay,setSelectedDay]=useState(new Date().toLocaleDateString('en-CA')),[selectedEvent,setSelectedEvent]=useState(null),[deleting,setDeleting]=useState('')
 const [frequencyPlans,setFrequencyPlans]=useState([]),[frequencyError,setFrequencyError]=useState(''),[frequencyLoading,setFrequencyLoading]=useState(false)
 useEffect(()=>{if(!['anatomy','frequency'].includes(tab))return;let live=true;setFrequencyLoading(true);setFrequencyError('');setFrequencyPlans([]);async function loadPlans(){try{const p=await supabase.from('pt_programs').select('id').eq('client_id',profile.id).is('archived_at',null);if(p.error)throw p.error;const ids=(p.data||[]).map(x=>x.id);if(!ids.length)return;const r=await supabase.from('pt_program_sessions').select('id,title,status,session_kind,scheduled_date,completed_at,workout_log_id,workout_snapshot,archived_at').in('program_id',ids).is('archived_at',null).limit(500);if(r.error)throw r.error;if(live)setFrequencyPlans(r.data||[])}catch(e){if(live)setFrequencyError('Kunne ikkje henta programmerte økter.')}finally{if(live)setFrequencyLoading(false)}}loadPlans();return()=>{live=false}},[tab,profile.id,refreshToken])
 const [weeklyGoal,setWeeklyGoal]=useState('')
 const [goalFeedback,setGoalFeedback]=useState('')
 useEffect(()=>{try{const value=localStorage.getItem('gg-week-goal:'+profile.id);setWeeklyGoal(value||'')}catch{setWeeklyGoal('')}setGoalFeedback('')},[profile.id])
 const activity=useMemo(()=>trainingActivity(logs),[logs])
 function saveWeeklyGoal(value){setWeeklyGoal(value);try{const key='gg-week-goal:'+profile.id;if(validWeeklyGoal(value))localStorage.setItem(key,value);else localStorage.removeItem(key);setGoalFeedback(value?'Målet er lagra på denne eininga.':'Målet er fjerna.')}catch{setGoalFeedback('Målet kunne ikkje lagrast på eininga.')}}
 const [prSound,setPRSound]=useState(()=>isPRVictorySoundEnabled())
 useEffect(()=>{const sync=()=>setPRSound(isPRVictorySoundEnabled());window.addEventListener('gg-pr-victory-audio-change',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('gg-pr-victory-audio-change',sync);window.removeEventListener('storage',sync)}},[])
 const [doseSaving,setDoseSaving]=useState(false),[doseFeedback,setDoseFeedback]=useState('')
 async function chooseDoseProfile(value){
  if(doseSaving||doseProfileDisabled)return
  setDoseSaving(true);setDoseFeedback('')
  try{const user=await saveDoseProfile(supabase.auth,profile.id,value);onDoseProfileUpdated(user);setDoseFeedback('Doseringsprofil lagra.')}
  catch(e){setDoseFeedback(e.message||'Kunne ikkje lagra doseringsprofilen.')}
  finally{setDoseSaving(false)}
 }
 const [nameEditing,setNameEditing]=useState(false),[nameDraft,setNameDraft]=useState(profile.display_name||''),[nameSaving,setNameSaving]=useState(false),[nameFeedback,setNameFeedback]=useState('')
 useEffect(()=>{setNameDraft(profile.display_name||'')},[profile.display_name])
 async function saveDisplayName(event){
  event.preventDefault()
  const next=nameDraft.trim().replace(/\s+/g,' ')
  if(next.length<2||next.length>80){setNameFeedback('Namnet må vera mellom 2 og 80 teikn.');return}
  setNameSaving(true);setNameFeedback('')
  const {data,error:saveError}=await supabase.from('profiles').update({display_name:next}).eq('id',profile.id).select('display_name').single()
  if(saveError)setNameFeedback('Kunne ikkje lagra namnet: '+saveError.message)
  else{onProfileUpdated(data.display_name);setNameEditing(false);setNameFeedback('Namnet er lagra.')}
  setNameSaving(false)
 }
 const settingsRoute=initialTab==='settings'||initialTab==='profile'||initialTab==='watch'||initialTab==='pulse'||initialTab==='help'
 const rootTab=settingsRoute?'settings':'history'
 const loadSequence=useRef(0)
 const tabHistory=useRef([])
 function setTab(next){if(next===tab)return;tabHistory.current.push(tab);setRawTab(next)}
 function backTab(){const previous=tabHistory.current.pop();if(previous){setRawTab(previous);return true}return false}
 useEffect(()=>{tabHistory.current=[];setRawTab(initialTab)},[initialTab])
 useEffect(()=>{const back=e=>{if(backTab())e.preventDefault()};window.addEventListener('gg:page-back',back);return()=>window.removeEventListener('gg:page-back',back)},[tab])
 useEffect(()=>{
  if(settingsRoute)return
  let live=true
  const requestId=++loadSequence.current
  setLoading(true)
  async function load(){
   try{
    const {data:{user},error:authError}=await supabase.auth.getUser()
    if(authError)throw authError
    if(!user||user.id!==profile.id){if(live){setLogs([]);setPrs([]);setLoading(false)}return}
    const historyOptions={isCurrent:()=>live&&requestId===loadSequence.current}
    const [l,initialPRs,favs,b,a]=await Promise.all([
     readAllHistory(()=>supabase.from('workout_logs').select('id,title,source_wod_id,workout_date,created_at,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,result_data,note,workout_exercises(id,exercise_id,exercise_name,sort_order,workout_sets(id,set_number,reps,load_kg,height_cm,time_seconds))').eq('member_id',user.id),historyOptions),
     readAllHistory(()=>supabase.from('personal_records').select('id,exercise_name,result,unit,record_date,note,workout_log_id').eq('member_id',user.id),historyOptions),
     supabase.from('wod_favorites').select('wod_id,created_at,wods(id,name,format,duration_minutes,movements,notes,timer_settings)').eq('user_id',user.id).order('created_at',{ascending:false}),
     supabase.from('class_bookings').select('id,status,classes(id,title,starts_at,duration_minutes,cancelled_at,cancellation_note)').eq('member_id',user.id).in('status',['confirmed','waitlist','cancelled']).limit(200),
     supabase.from('pt_wod_assignments').select('*,wods(name,format,duration_minutes,movements,timer_settings)').eq('member_id',user.id).in('status',['assigned','in_progress','completed']).limit(200)
    ])
    let p=initialPRs
    if(p.error&&/workout_log_id|schema cache/i.test(p.error.message||'')){
     p=await readAllHistory(()=>supabase.from('personal_records').select('id,exercise_name,result,unit,record_date,note').eq('member_id',user.id),historyOptions)
     if(!p.error)p.data=(p.data||[]).map(row=>({...row,workout_log_id:null}))
    }
    if(!live||requestId!==loadSequence.current)return
    const failures=[]
    if(l.error){failures.push('Treningshistorikk: '+l.error.message);setLogs([])}else {
     const rows=(l.data||[]).sort((a,b)=>String(b.created_at||'').localeCompare(String(a.created_at||'')))
     setLogs(rows)
     readWorkoutTeammates(supabase,rows.map(log=>log.id),historyOptions.isCurrent).then(names=>{
      if(historyOptions.isCurrent()&&names.size)setLogs(current=>current.map(log=>names.has(log.id)?{...log,teammateName:names.get(log.id)}:log))
     })
    }
    if(p.error){failures.push('Personlege rekordar: '+p.error.message);setPrs([])}else setPrs((p.data||[]).sort((a,b)=>String(b.record_date||'').localeCompare(String(a.record_date||''))))
    if(favs.error)failures.push('WOD-favorittar: '+favs.error.message);else setFavoriteWods((favs.data||[]).filter(x=>x.wods).map(x=>x.wods))
    if(b.error)failures.push('Gruppetimekalender: '+b.error.message);else setBookings((b.data||[]).filter(x=>x.classes&&(x.status!=='cancelled'||x.classes.cancelled_at)))
    if(a.error)failures.push('PT-tildelingar: '+a.error.message);else setAssignments((a.data||[]).filter(x=>x.wods))
    setError(failures.join(' · '))
   }catch(loadError){
    if(live&&requestId===loadSequence.current){setLogs([]);setPrs([]);setError('Kunne ikkje henta Mi side: '+(loadError?.message||'Ukjend feil'))}
   }finally{
    if(live&&requestId===loadSequence.current)setLoading(false)
   }
  }
  load()
  return()=>{live=false;loadSequence.current++}
 },[refreshToken,settingsRoute,profile.id])

 const sourceLog=selectedPR?.workout_log_id?logs.find(x=>x.id===selectedPR.workout_log_id):null
 const deleteWorkout=async log=>{
  if(deleting||!window.confirm('Sletta «'+(log.title||'Treningsøkt')+'» og PR-resultata frå denne økta? Andre økter og sjølvstendige PR-noteringar blir behaldne.'))return
  setDeleting(String(log.id));setError('')
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||!user)throw authError||Error('Logg inn på nytt.')
   const result=await deleteWorkoutAndLinkedRecords(supabase,log.id,user.id)
   setLogs(current=>current.filter(item=>item.id!==log.id))
   if(result.cleanupError){
    setPrs(current=>current.map(record=>record.workout_log_id===log.id?{...record,workout_log_id:null}:record))
    setError('Økta er sletta, men eldre tilknytte PR-noteringar må kontrollerast i PR-senteret: '+result.cleanupError)
   }else setPrs(current=>current.filter(record=>!result.linkedIds.includes(record.id)))
  }catch(deleteError){setError('Økta blei ikkje sletta: '+(deleteError?.message||'Ukjend feil'))}
  finally{setDeleting('')}
 }
 const historyEvents=useMemo(()=>{const completed=logs.map(log=>({id:'log-'+log.id,type:'completed',title:log.title||'Treningsøkt',date:historyDateKey(log.workout_date),time:log.created_at?new Date(log.created_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'}):'',detail:log.result_data?.group_calorie_battle?logScoreLine(log):(log.format||'Trening')+(log.score_rounds!=null?' · '+log.score_rounds+' rundar':'')+(log.score_reps!=null?' + '+log.score_reps+' reps':'')+(log.score_time_seconds!=null?' · '+Math.floor(log.score_time_seconds/60)+':'+String(Math.round(log.score_time_seconds%60)).padStart(2,'0'):'')+(log.score_load_kg!=null?' · '+log.score_load_kg+' kg':'')+(log.score_calories!=null?' · '+log.score_calories+' cal':'')+(log.score_distance!=null?' · '+log.score_distance+' '+(log.score_unit||'m'):''),log}));const classes=bookings.map(item=>({id:'class-'+item.id,type:'planned',title:item.classes.title||'Gruppetime',date:historyDateKey(item.classes.starts_at),time:new Date(item.classes.starts_at).toLocaleTimeString('nn-NO',{hour:'2-digit',minute:'2-digit'}),detail:(item.classes.cancelled_at?'Avlyst'+(item.classes.cancellation_note?' · '+item.classes.cancellation_note:''):item.status==='waitlist'?'Venteliste':'Gruppetime')+(item.classes.duration_minutes?' · '+item.classes.duration_minutes+' min':''),raw:item}));const assigned=assignments.filter(item=>item.due_date&&item.status!=='completed').map(item=>({id:'assignment-'+item.id,type:'planned',title:item.wods.name||'Tildelt WOD',date:historyDateKey(item.due_date),time:'',detail:(item.wods.format||'WOD')+(item.wods.duration_minutes?' · '+item.wods.duration_minutes+' min':''),raw:item}));return [...completed,...classes,...assigned].filter(event=>event.date).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||'')))},[logs,bookings,assignments])
 const daysInHistoryMonth=new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,0).getDate(),historyOffset=(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth(),1).getDay()+6)%7
 const calendarCells=[...Array(historyOffset).fill(null),...Array.from({length:daysInHistoryMonth},(_,i)=>i+1)];while(calendarCells.length%7)calendarCells.push(null)
 const historyEventsByDay=historyEvents.reduce((acc,event)=>{(acc[event.date] ||= []).push(event);return acc},{})
 const selectedDayEvents=historyEventsByDay[selectedDay]||[]
 const historicalVictories=useMemo(()=>historicalPRVictories(logs,prs,logs.length<200),[logs,prs])
 const highlight=useMemo(()=>progressHighlight(logs,historicalVictories,historyDateKey(new Date())),[logs,historicalVictories])
 const withHistoricalPR=log=>{const inferred=historicalVictories.get(log.id);return !workoutPRVictories(log).length&&inferred?.length?{...log,result_data:{...log.result_data,pr_victories:inferred}}:log}
 const [historyMenu,setHistoryMenu]=useState(null)
 const [historyQuery,setHistoryQuery]=useState('')
 const [historyPeriod,setHistoryPeriod]=useState('all')
 const [historyKind,setHistoryKind]=useState('')
 const historyFormats=useMemo(()=>[...new Set(logs.map(x=>x.format).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'nn')),[logs])
 const matchingHistory=useMemo(()=>{
  const cutoff=new Date();cutoff.setHours(0,0,0,0);if(historyPeriod!=='all')cutoff.setDate(cutoff.getDate()-Number(historyPeriod)+1)
  const from=historyDateKey(cutoff),q=historyQuery.trim().toLocaleLowerCase('nn-NO')
  return logs.filter(log=>(historyPeriod==='all'||historyDateKey(log.workout_date)>=from)&&(!historyKind||log.format===historyKind)&&(!q||[log.title,log.format,teammateName(log),...(log.workout_exercises||[]).map(e=>e.exercise_name)].filter(Boolean).join(' ').toLocaleLowerCase('nn-NO').includes(q)))
 },[logs,historyQuery,historyPeriod,historyKind])
 const historyMetrics=useMemo(()=>trainingMetrics(matchingHistory),[matchingHistory])
 const allMetrics=useMemo(()=>trainingMetrics(logs),[logs])
 const historyGroups=[...matchingHistory].sort((a,b)=>historyDateKey(b.workout_date).localeCompare(historyDateKey(a.workout_date))||String(b.created_at||'').localeCompare(String(a.created_at||''))).reduce((acc,log)=>{const d=log.workout_date?new Date(log.workout_date+'T12:00:00'):null;const key=d?historyMonthLabel(d):'Ukjend dato';(acc[key] ||= []).push(log);return acc},{})
 const openLog=log=>{setHistoryMenu(null);onOpenWorkout?.({...log,historicalPRDisplay:historicalVictories.get(log.id)||[]})}
 const openHistoryEvent=event=>{setSelectedEvent(event);if(event.log)openLog(event.log)}

 if(tab==='help')return <div className="my-page"><HelpCenter profile={profile} isCoach={isPTCoach} initialTopic={initialHelpTopic} onClose={()=>{if(!backTab())onClose()}} onNavigate={target=>target==='profile'?setTab('profile'):onHelpNavigate(target)}/></div>

 const pageTitles={settings:'Innstillingar',home:'Resultat',skills:'Progresjon',frequency:'Treningsfordeling',watch:'Klokke og puls',profile:'Profil og konto',pulse:'Klokke og puls',records:'PR-senter',history:'Treningslogg',anatomy:'Treningsfordeling',favorites:'Favoritt-WOD-ar','class-results':'Resultat frå gruppetimar',help:'Hjelp og rettleiing'}

 return <div className="my-page gg-formwerk-results">
  <div className="training-heading my-hub-heading"><div>{tab!=='history'&&<span className="section-kicker">GARASJEGYM · PERSONLEG</span>}<h3>{pageTitles[tab]||'Resultat'}</h3>{tab==='home'&&<p>Treningslogg, rekordar og framgang.</p>}</div>{tab==='history'&&onRegisterWorkout&&<div className="gg-log-primary-actions"><button type="button" className="primary-button" onClick={onRegisterWorkout}>+ Registrer økt</button></div>}{(tab!==rootTab||settingsRoute)&&<button type="button" className="my-hub-back" onClick={()=>{if(!backTab()){if(tab===rootTab||tab===initialTab)onClose();else setRawTab(rootTab)}}}><ChevronLeft size={16}/> Tilbake</button>}</div>
  {tab==='home'&&<div className="my-hub-dashboard">
    {!loading&&!error&&<section className="gg-edel-summary" aria-label="Treningsstatus"><div><small>Denne veka</small><strong>{sessionLabel(activity.week)}</strong></div><div><small>Registrert tid · alle</small><strong>{metricsTimeLabel(allMetrics)}</strong></div><div><small>Snitt RPE · {allMetrics.rpeCount}/{allMetrics.count}</small><strong>{allMetrics.rpe===null?"–":allMetrics.rpe.toFixed(1)}</strong></div></section>}<section className="my-hub-group"><h4>Trening og resultat</h4><div className="my-hub-main-grid"><button type="button" onClick={()=>setTab('history')}><Activity size={23}/><strong>Treningslogg</strong><small>{logs.length} lagra {logs.length===1?'økt':'økter'}</small></button><button type="button" onClick={()=>setTab('records')}><Trophy size={23}/><strong>PR-senter</strong><small>Rekordar og utvikling</small></button><button type="button" onClick={()=>setTab('skills')}><TrendingUp size={23}/><strong>Progresjon</strong><small>Ferdigheiter og meistring</small></button><button type="button" onClick={()=>setTab('anatomy')} aria-label="Treningsfordeling – kroppsfokus"><Activity size={23}/><strong>Kroppsfokus</strong><small>Muskelkart og rørsler</small></button><button type="button" onClick={()=>setTab('class-results')} aria-label="Resultat frå gruppetimar"><Users size={23}/><strong>Gruppetime</strong><small>Registrer resultat</small></button></div></section>
  </div>}
  {tab==='settings'&&<div className="my-hub-dashboard">
    <section className="my-hub-group"><h4>Personlege innstillingar</h4><div className="my-hub-menu"><button type="button" onClick={()=>setTab('watch')}><Watch size={19}/><span><strong>Klokke og puls</strong><small>{watchAddon?'Klokketillegg på':'Klokketillegg av'} · pulssensorar</small></span><ChevronRight size={17}/></button><button type="button" onClick={()=>setTab('profile')}><UserRound size={19}/><span><strong>Profil og konto</strong><small>Namn, visning og medlemsstatus</small></span><ChevronRight size={17}/></button><button type="button" onClick={onMusic}><Music2 size={19}/><span><strong>Musikk og Spotify</strong><small>Søk, spelelister og innstillingar</small></span><ChevronRight size={17}/></button><button type="button" className="my-hub-help-link" onClick={()=>setTab('help')}><BookOpen size={19}/><span><strong>Hjelp og rettleiing</strong><small>Søk, ordliste og brukarmanual</small></span><ChevronRight size={17}/></button></div></section>
  </div>}
  {!settingsRoute&&error&&<div className="auth-error">{error}</div>}
  {!settingsRoute&&loading?<div className="training-state"><LoaderCircle className="spin"/> Hentar treningsprofil …</div>:<>

   {tab==='skills'&&<SkillProgress memberId={profile.id} actorId={profile.id} showEmpty onMemberPractice={onMemberPractice}/>}
   {tab==='watch'&&<KommandoZentrale key={profile.id} memberId={profile.id} watchAddon={watchAddon} onWatchAddonChange={onWatchAddonChange} watchAddonError={watchAddonError}/>}
   {tab==='profile'&&<><section className="engine-section"><strong>Doseringsprofil</strong><div className="hub-tabs" role="group" aria-label="Vel programmert belastning">{[['men','Mann'],['women','Kvinne'],['common','Ikkje valt']].map(([value,label])=><button key={value} type="button" className={doseVariant===value?'selected':''} aria-pressed={doseVariant===value} disabled={doseSaving||doseProfileDisabled} onClick={()=>chooseDoseProfile(value)}>{label}</button>)}</div><small>Valfritt. Bruker den valde belastninga frå WOD-en. Endrar ikkje RX, Scaled eller Foundation.</small>{doseFeedback&&<small role="status">{doseFeedback}</small>}</section><section className="my-profile-card"><div className="my-profile-avatar"><UserRound size={26}/></div><div><h3>{profile.display_name||'GarasjeGym-medlem'}</h3><span>{profile.role==='admin'?'Administrator':profile.role==='manager'?'Manager':'Medlem'}</span></div><button type="button" className="my-profile-edit-name" onClick={()=>{setNameEditing(v=>!v);setNameFeedback("");setNameDraft(profile.display_name||"")}}><Pencil size={15}/>{nameEditing?"Lukk":"Endre namn"}</button></section>{nameEditing&&<form className="my-profile-name-form" onSubmit={saveDisplayName}><FloatingLabelInput label="Namn som blir vist i GarasjeGym" id="my-display-name" value={nameDraft} maxLength={80} autoComplete="name" onChange={e=>setNameDraft(e.target.value)} required/><div className="my-profile-name-actions"><button type="submit" className="primary-button" disabled={nameSaving}>{nameSaving?"Lagrar …":"Lagre namn"}</button><button type="button" className="secondary-button" onClick={()=>{setNameEditing(false);setNameFeedback("")}}>Avbryt</button></div><small>Dette endrar visingsnamnet ditt, ikkje innlogginga eller e-postadressa.</small></form>}{nameFeedback&&<div className={nameFeedback.startsWith("Namnet er")?"auth-message":"auth-error"} role="status">{nameFeedback}</div>}{profile.role!=='admin'&&<section className="simple-mode-setting"><div className="simple-mode-copy"><strong>Visning av GarasjeGym</strong><p>{simpleMode?'Du brukar den enkle visninga. Byt til avansert for fleire menyval.':'Du brukar avansert visning. Du kan byta tilbake når du vil.'}</p></div><button type="button" className={simpleMode?"simple-mode-toggle enabled":"simple-mode-toggle"} aria-pressed={simpleMode} disabled={simpleModeSaving} onClick={()=>onSimpleModeChange(!simpleMode)}>{simpleMode?<ToggleRight/>:<ToggleLeft/>}{simpleModeSaving?"Lagrar …":simpleMode?"Slå på avansert visning":"Bruk enkel visning"}</button>{simpleModeError&&<small className={simpleModeError.startsWith("Valet er")?"simple-mode-feedback success":"simple-mode-feedback"} role="status">{simpleModeError}</small>}</section>}<section className="simple-mode-setting"><div className="simple-mode-copy"><strong>Du hast Rekord! · PR-lyd</strong><p>Skjermfeiring ved ny rekord er alltid på. Valet gjeld denne eininga og endrar ikkje dei vanlege timersignala.</p></div><button type="button" className={prSound?'simple-mode-toggle enabled':'simple-mode-toggle'} aria-pressed={prSound} onClick={()=>{setPRSound(!prSound);setPRVictorySoundEnabled(!prSound)}}>{prSound?<ToggleRight/>:<ToggleLeft/>} {prSound?'PR-lyd på':'PR-lyd av'}</button></section><div className="my-profile-facts"><div><ShieldCheck size={16}/><span>Medlemsstatus</span><strong>{profile.active?'Aktiv':'Inaktiv'}</strong></div><div><Mail size={16}/><span>Innloggingsadresse</span><strong>{email||'Administrert via konto'}</strong></div></div></>}
   {tab==='pulse'&&<KommandoZentrale key={profile.id+'-pulse'} memberId={profile.id} initialSection="pulse" watchAddon={watchAddon} onWatchAddonChange={onWatchAddonChange} watchAddonError={watchAddonError}/>}
   {tab==='class-results'&&<GroupClassResults onLaunchWod={(wodId,assignmentId,sessionId)=>onLaunchWod?.(wodId,assignmentId,sessionId)}/>}
   {tab==='records'&&<section className="engine-section"><ExercisePRCenter key={profile.id} memberId={profile.id} history={logs} legacyRecords={prs} onOpenWorkout={openLog} onRecordAdded={record=>setPrs(current=>[record,...current])} onRecordDeleted={recordId=>setPrs(current=>current.filter(record=>record.id!==recordId))}/></section>}
   {tab==='favorites'&&<section className="engine-section"><div className="engine-section-title"><h4>★ Favoritt-WODs</h4><span>{favoriteWods.length} lagra favorittar</span></div>{favoriteWods.length?<div className="wod-list">{favoriteWods.map(wod=><article className="wod-card" key={wod.id}><div className="wod-top"><span>{wod.format}</span><span>{wod.duration_minutes||'–'} MIN</span></div><h4>{wod.name}</h4>{wod.movements&&<p className="wod-movements">{wod.movements}</p>}<button type="button" className="primary-button" onClick={()=>onLaunchWod(wod.id)}>Start WOD</button></article>)}</div>:<div className="empty-state">Du har ikkje merkt nokon WOD-ar som favoritt enno. Stjernemerk ein WOD i Trening, så finn du han att her.</div>}</section>}
   {['anatomy','frequency'].includes(tab)&&<>{frequencyError&&<p role="status">{frequencyError}</p>}{frequencyLoading&&<small>Hentar programmerte økter …</small>}<TrainingDistribution logs={logs} plans={frequencyPlans} assignments={assignments} ready={!loading} partial={logs.length>=200||!!error} planPartial={frequencyLoading||frequencyPlans.length>=500||assignments.length>=200||!!frequencyError} onOpenWorkout={openLog} initialTab={tab==='frequency'?'exercises':'muscles'}/></>}
   {tab==='history'&&<section className="engine-section training-history-section">
    <MemberProgress total={logs.length} activity={activity} highlight={highlight} onOpen={onOpenWorkout&&openLog}/>
    <div className="history-toolbar">{historyView==='calendar'&&<div className="history-legend"><span className="history-dot completed-dot"/> Utført <span className="history-dot planned-dot"/> Planlagt</div>}<div className="history-view-toggle" role="group" aria-label="Vising av treningslogg"><button type="button" aria-pressed={historyView==='list'} className={historyView==='list'?'active':''} onClick={()=>setHistoryView('list')}><List size={15}/> Liste</button><button type="button" aria-pressed={historyView==='calendar'} className={historyView==='calendar'?'active':''} onClick={()=>setHistoryView('calendar')}><Calendar size={15}/> Kalender</button></div></div>
    <div className="gg-history-tools">
     {historyView==='list'&&<details className="gg-log-filter-panel"><summary>Søk og filter{(historyQuery||historyPeriod!=='all'||historyKind)&&<span>{matchingHistory.length} treff</span>}</summary><div className="gg-log-filters"><FloatingLabelInput label="Søk etter økt, øving eller lagkamerat" accessibleLabel="Søk i treningsloggen" value={historyQuery} onChange={e=>setHistoryQuery(e.target.value)} type="search"/><div className="gg-log-filter-row"><div role="group" aria-label="Periode" className="gg-log-period">{[['all','Alle'],['7','7 dagar'],['30','30 dagar'],['90','90 dagar']].map(([id,label])=><button type="button" key={id} aria-pressed={historyPeriod===id} onClick={()=>setHistoryPeriod(id)}>{label}</button>)}</div><label>Format<select value={historyKind} onChange={e=>setHistoryKind(e.target.value)}><option value="">Alle format</option>{historyFormats.map(f=><option key={f}>{f}</option>)}</select></label></div><div className="gg-log-filter-foot"><small>{matchingHistory.length} av {logs.length} lagra {logs.length===1?'økt':'økter'}</small>{(historyQuery||historyPeriod!=='all'||historyKind)&&<button type="button" className="text-button" onClick={()=>{setHistoryQuery('');setHistoryPeriod('all');setHistoryKind('')}}>Nullstill</button>}</div></div></details>}
     <details className="gg-log-analysis"><summary>Analyse og rekordar</summary><div className="gg-log-destinations" role="group" aria-label="Treningsresultat"><button type="button" className="secondary-button" onClick={()=>setTab('records')}><Trophy size={16}/> Rekordar</button><button type="button" className="secondary-button" onClick={()=>setTab('anatomy')}><Activity size={16}/> Kroppsfokus</button>{onOpenTrend&&<button type="button" className="secondary-button" onClick={onOpenTrend}><TrendingUp size={16}/> Utvikling</button>}<button type="button" className="secondary-button" onClick={()=>setTab('skills')}><Star size={16}/> Ferdigheiter</button><button type="button" className="secondary-button" onClick={()=>setTab('class-results')}><Users size={16}/> Gruppetimar</button></div>
     {!error&&<div className="gg-log-overview"><div className="gg-log-stat-grid"><div><small>Denne veka</small><strong>{sessionLabel(activity.week)}</strong></div><div><small>Tid · valt utval</small><strong>{metricsTimeLabel(historyMetrics)}</strong><small>{historyMetrics.durationCount}/{historyMetrics.count} med tid</small></div><div><small>Snitt RPE · valt utval</small><strong>{historyMetrics.rpe===null?"–":historyMetrics.rpe.toFixed(1)}</strong><small>{historyMetrics.rpeCount}/{historyMetrics.count} vurderte</small></div></div><details className="gg-log-goal"><summary>Vekemål {validWeeklyGoal(weeklyGoal)?activity.week+' / '+weeklyGoal+' økter':'· valfritt'}</summary><label>Økter per veke<select value={weeklyGoal} onChange={e=>saveWeeklyGoal(e.target.value)}><option value="">Ikkje sett</option>{[1,2,3,4,5,6,7].map(n=><option key={n} value={String(n)}>{sessionLabel(n)}</option>)}</select></label>{validWeeklyGoal(weeklyGoal)&&<><progress max={Number(weeklyGoal)} value={Math.min(activity.week,Number(weeklyGoal))}/><small>{activity.week} av {weeklyGoal} logga økter denne veka</small></>}{goalFeedback&&<small role="status">{goalFeedback}</small>}<small>Målet er lagra på denne eininga.</small></details></div>}
    </details>
    </div>
    {historyView==='list'?<>{Object.keys(historyGroups).length?Object.entries(historyGroups).map(([month,items])=><section className="history-month" key={month}><h5>{month} <span>{sessionLabel(items.length)}{trainingMetrics(items).durationCount>0?" · "+metricsTimeLabel(trainingMetrics(items)):""}</span></h5>{items.map(log=><article className="history-card my-page-log history-completed gg-log-compact-row" key={log.id}><button type="button" className="history-log-main" onClick={()=>openLog(log)}><div className="history-card-top"><strong>{log.title||'Treningsøkt'} {workoutPRVictories(withHistoricalPR(log)).length>0&&<span className="gg-pr-marker" title="Personleg rekord på eit standardløft"><Trophy size={13}/> PR</span>}</strong><span>{log.workout_date?new Date(log.workout_date+'T12:00:00').toLocaleDateString('nn-NO',{day:'numeric',month:'short'}):'Ukjend dato'}</span></div><TeammateLine log={log}/><small className="gg-log-score">{logScoreLine(log)}</small><HistoryMachineLine log={log}/><div className="gg-log-meta-line"><HistoryLogSummary log={log}/>{!simpleMode&&<LogMetrics log={log}/>}</div></button><button type="button" className="gg-log-menu-trigger" aria-label={"Fleire val for "+(log.title||"Treningsøkt")} aria-expanded={historyMenu===log.id} onClick={()=>setHistoryMenu(old=>old===log.id?null:log.id)}><MoreHorizontal size={20}/></button>{historyMenu===log.id&&<div className="gg-log-menu"><button type="button" className="history-delete" aria-label="Slett økt" disabled={deleting===String(log.id)} onClick={()=>{setHistoryMenu(null);void deleteWorkout(log)}}><Trash2 size={16}/>Slett økt</button><button type="button" className="text-button" onClick={()=>setHistoryMenu(null)}>Lukk</button></div>}</article>)}</section>):<div className="empty-state">{logs.length?'Ingen økter passar søket.':error?'Kunne ikkje vise treningsloggen.':'Her ser du framgangen din når du har lagra den første økta.'}</div>}</>:<div className="history-calendar"><div className="calendar-toolbar"><button className="icon-button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()-1,1))}><ChevronLeft size={18}/></button><strong>{historyMonthLabel(calendarMonth)}</strong><button className="icon-button" onClick={()=>setCalendarMonth(new Date(calendarMonth.getFullYear(),calendarMonth.getMonth()+1,1))}><ChevronRight size={18}/></button><button className="secondary-button" onClick={()=>{const now=new Date();setCalendarMonth(new Date(now.getFullYear(),now.getMonth(),1));setSelectedDay(historyDateKey(now))}}>I dag</button></div><div className="calendar-grid"><div className="calendar-weekdays">{['Man','Tys','Ons','Tor','Fre','Laur','Sun'].map(day=><span key={day}>{day}</span>)}</div><div className="calendar-days">{calendarCells.map((day,index)=>{if(!day)return <div className="calendar-empty" key={'empty-'+index}/>;const date=[calendarMonth.getFullYear(),String(calendarMonth.getMonth()+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-');const dayEvents=historyEventsByDay[date]||[];return <button type="button" key={date} className={'calendar-date'+(selectedDay===date?' selected':'')+(date===historyDateKey(new Date())?' today':'')} onClick={()=>setSelectedDay(date)}><strong>{day}</strong>{dayEvents.slice(0,3).map(event=><span key={event.id} className={'calendar-event-pill '+event.type}>{event.time?event.time+' ':''}{event.title}</span>)}{dayEvents.length>3&&<small>+{dayEvents.length-3} fleire</small>}</button>})}</div></div><div className="history-mobile-agenda">{calendarCells.filter(day=>day!==null).map(day=>{const date=[calendarMonth.getFullYear(),String(calendarMonth.getMonth()+1).padStart(2,'0'),String(day).padStart(2,'0')].join('-');const dayEvents=historyEventsByDay[date]||[];return <button type="button" key={date} className={'history-mobile-day'+(selectedDay===date?' selected':'')+(date===historyDateKey(new Date())?' today':'')} onClick={()=>setSelectedDay(date)}><span className="history-mobile-day-date">{day}</span><span className="history-mobile-day-meta">{dayEvents.length?dayEvents.length+' aktivitet'+(dayEvents.length===1?'':'ar'):'Ingen aktivitet'}</span>{dayEvents.length>0&&<span className="history-mobile-day-tags">{dayEvents.slice(0,2).map(event=><small key={event.id} className={event.type}>{event.time?event.time+' · ':''}{event.title}</small>)}{dayEvents.length>2&&<small>+{dayEvents.length-2} fleire</small>}</span>}</button>})}</div><div className="calendar-day-events"><h5>{historyPrettyDate(selectedDay)}</h5>{selectedDayEvents.length?selectedDayEvents.map(event=><button type="button" key={event.id} className={'calendar-event-row '+event.type} onClick={()=>openHistoryEvent(event)}><span className="history-dot"/><span><strong>{event.title} {event.log&&workoutPRVictories(event.log).length>0&&<span className="gg-pr-marker"><Trophy size={13}/> PR</span>}</strong>{event.log&&<TeammateLine log={event.log}/>}<small>{event.time||'Tidspunkt ikkje registrert'} · {event.detail}</small></span><b>{event.type==='completed'?'Utført':event.detail.startsWith('Avlyst')?'Avlyst':event.detail.startsWith('Venteliste')?'Venteliste':'Planlagt'}</b></button>):<div className="empty-state">Ingen registrerte eller planlagde aktivitetar denne dagen.</div>}</div></div>}
    {selectedEvent&&!selectedEvent.log&&<div className="history-event-detail"><button className="text-button" onClick={()=>setSelectedEvent(null)}>Lukk detaljar ✕</button><strong>{selectedEvent.title}</strong><span>{historyPrettyDate(selectedEvent.date)} {selectedEvent.time&&' · '+selectedEvent.time}</span><small>{selectedEvent.detail}</small></div>}
   </section>}
  </>}
 </div>
}
