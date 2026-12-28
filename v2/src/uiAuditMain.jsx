import Booking from './components/Booking.jsx'
import PlatformStudio from './components/PlatformStudio.jsx'
import Admin from './components/Admin.jsx'
import {buildPlatformWod} from './lib/platformStudio.js'
// Browser audit only. Excluded from the production entrypoint.
import {useState} from 'react'
import {createRoot} from 'react-dom/client'
import Training, {Timer} from './components/Training.jsx'
import GroupCalorieBattle from './components/GroupCalorieBattle.jsx'
import SynchronSessionPanel from './components/SynchronSessionPanel.jsx'
import SynchronPreparation from './components/SynchronPreparation.jsx'
import {createSynchronRuntime} from './lib/synchronRuntime.js'
import WodBuilder from './components/WodBuilder.jsx'
import WodHub from './components/WodHub.jsx'
import PTStudio from './components/PTStudio.jsx'
import PTClientWods from './components/PTClientWods.jsx'
import WodPicker from './components/WodPicker.jsx'
import MyTraining from './components/MyTraining.jsx'
import SimpleCustomerHome from './components/SimpleCustomerHome.jsx'
import DailyWodStrip from './components/DailyWodStrip.jsx'
import ExercisePRCenter from './components/ExercisePRCenter.jsx'
import SharedPartDose from './components/SharedPartDose.jsx'
import CalendarAdmin from './components/CalendarAdmin.jsx'
import ExerciseFrequency from './components/ExerciseFrequency.jsx'
import ScheduleHub from './components/ScheduleHub.jsx'
import WorkoutDetail from './components/WorkoutDetail.jsx'
import Werkstatt from './components/Werkstatt.jsx'
import AppMobileNavigation from './components/AppMobileNavigation.jsx'
import {LayoutDashboard} from 'lucide-react'
import WodCard from './components/WodCard.jsx'
import WodLibrary from './components/WodLibrary.jsx'
import MobileNativeControls from './components/MobileNativeControls.jsx'
import {FlowEntryProvider,FlowNumberInput,FlowKeypad,FlowConfirmDialog} from './components/FlowEntry.jsx'
import {MusicProvider} from './components/Music.jsx'
import './styles.css'
import './app-shell-mobile.css'
import './styles/freiwerk.css'
import {applyFreiwerkProfile} from './lib/freiwerkProfile.js'

applyFreiwerkProfile(document.documentElement, new URLSearchParams(location.search).get('design')!=='classic')
const screen=new URLSearchParams(location.search).get('screen')||'flow'
const profile={id:'demo-admin',display_name:'Demo-eigar',role:'admin',active:true,membership_status:'approved'}
const longName='Alternating Dumbbell Push Jerk – teknisk innøving og kontrollert arbeidsvekt'
const wod={id:'audit-wod',name:'Introkurs – '+longName,format:'AMRAP',duration_minutes:8,notes:'Lett belastning.',movements:'8 reps',timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:480,items:[{sort_order:1,exercise_name:longName,reps:8,levels:Object.fromEntries(['rx','intermediate','scaled','foundation'].map(x=>[x,{reps:'8',loadMode:'kg',loadKg:'12.5'}]))}]}}}
function FlowFixture(){
 const [a,setA]=useState(''),[b,setB]=useState(''),[level,setLevel]=useState('scaled'),[confirm,setConfirm]=useState(false)
 return <div className="gg-training-session"><div className="workout-finish-backdrop"><section className="workout-finish-dialog gg-result-wizard" role="dialog" aria-label="Resultat">
 <div className="workout-finish-head gg-result-header"><div><span className="section-kicker">RESULTAT</span><h3>{longName}</h3><small>Del 3 av 4</small></div><button className="gg-result-close" aria-label="Lukk">×</button></div>
 <FlowEntryProvider><div className="gg-result-body">
 <div className="gg-flow-level"><div className="gg-flow-level-buttons">{['RX','Intermediate','Scaled','Foundation'].map(x=><button key={x} className={level===x.toLowerCase()?'selected':''} onClick={()=>setLevel(x.toLowerCase())}>{x}</button>)}</div></div>
 <div className="gg-flow-score-load"><div className="gg-flow-score-load-row"><span>{longName}</span><label>kg<FlowNumberInput aria-label="Arbeidsvekt kg" field="load_kg" inputMode="decimal" step="any" min="0" value={a} onChange={e=>setA(e.target.value)}/></label></div></div>
 <div className="gg-composite-score-fields"><label>Repetisjonar<FlowNumberInput aria-label="Repetisjonar" inputMode="numeric" value={b} onChange={e=>setB(e.target.value)}/></label></div>
 <label className="gg-flow-confirm"><input type="checkbox"/>Økta er utført · også utan måleresultat</label>
 <button type="button" onClick={()=>setConfirm(true)}>Forkast økta</button>
 </div><FlowKeypad/><div className="gg-result-footer"><div className="gg-result-nav"><button>Neste del</button></div></div></FlowEntryProvider>
 <FlowConfirmDialog dialog={confirm?{title:'Forkast denne økta?',message:longName,confirmLabel:'Ja, forkast',cancelLabel:'Avbryt',danger:true}:null} onClose={()=>setConfirm(false)}/>
 </section></div></div>
}
function ActaFixture(){
 const [open,setOpen]=useState(true),[quick,setQuick]=useState(false),[normal,setNormal]=useState(0)
 const parts=[{id:'a',title:'Oppvarming',format:'Oppvarming',warm:true,items:[]},{id:'e',title:'AMRAP',format:'AMRAP',seconds:240,items:[{exercise_name:'Double DB Hang Squat Clean',levels:{rx:{reps:4}}},{exercise_name:'Broad Jump',levels:{rx:{reps:2}}}]}]
 const workout={id:'demo-acta',title:'Saman­sett økt',format:'Samansett økt',workout_date:'2026-11-25',score_rounds:4,score_reps:3,exercises:[{id:'x',exercise_name:'Double DB Hang Squat Clean',workout_sets:[]}],result_data:{report_parts:parts,prescription_level:'rx',flow_completion:[{id:'a',status:'done'}],block_summary:[{id:'e',format:'AMRAP',roundsCompleted:4,extra_reps:3}],exercise_results:[{block_id:'e',exercise_name:'Double DB Hang Squat Clean'}]}}
 return <>{open?<WorkoutDetail workout={workout} memberId="demo-member" onBack={()=>setOpen(false)}/>:<><button onClick={()=>setOpen(true)}>Opna rapport</button><AppMobileNavigation items={[{id:'oversikt',icon:LayoutDashboard}]} active="oversikt" onNavigate={()=>setNormal(n=>n+1)} onQuickMenu={()=>setQuick(true)}/><output aria-label="Vanlege trykk">{normal}</output>{quick&&<div role="dialog" aria-label="Hurtigmeny"><button onClick={()=>setQuick(false)}>Lukk</button></div>}</>}</>
}
function CalendarJourney(){
 const [launch,setLaunch]=useState('')
 return <><ScheduleHub profile={{id:'demo-member',role:'member',active:true,membership_status:'approved'}} simpleMode={true}
  onOpenAssignment={(wodId,assignmentId)=>setLaunch('assignment:'+assignmentId+':'+wodId)}
  onOpenProgramSession={session=>setLaunch('program:'+session.id+':'+session.wod_id)}/>
  <output aria-label="Startkontekst">{launch}</output></>
}
function CopyMemberPlanFixture(){
 const [launch,setLaunch]=useState('')
 return <><MyTraining simpleMode onOpenWod={(wodId,assignmentId)=>setLaunch(assignmentId+':'+wodId)}/><output aria-label="Startkontekst">{launch}</output></>
}
function BuilderContractFixture(){const [saved,setSaved]=useState(null);return <><WodBuilder planContext={{clientName:'Testmedlem',sessionTitle:'Isolert kontrakt'}} onSavePlanWod={payload=>setSaved(payload)}/><output hidden data-testid="builder-payload">{saved?JSON.stringify(saved):''}</output></>}
function PickerJourney(){
 const [wods,setWods]=useState([wod,{...wod,id:'audit-wod-2',name:'Audit reserve'}])
 const [selected,setSelected]=useState([]),[attempts,setAttempts]=useState(0),[reject,setReject]=useState(true)
 async function apply(ids){setAttempts(n=>n+1);await new Promise(resolve=>setTimeout(resolve,500));if(reject)throw Error('Isolert lagringsfeil');setSelected(ids)}
 return <><button type="button" onClick={()=>setWods(rows=>rows.filter(w=>w.id!=='audit-wod'))}>Simuler utilgjengeleg WOD</button><button type="button" onClick={()=>setReject(false)}>Tillat lagring</button><WodPicker wods={wods} selectedIds={selected} onChange={apply}/><output aria-label="Lagringsforsøk">{attempts}</output><output aria-label="Lagra val">{selected.join(',')}</output></>
}
function LibraryEntryFixture(){
 const [launched,setLaunched]=useState('')
 return <><WodLibrary staff isAdmin onLaunchWod={setLaunched} onPrepareSynchron={()=>{throw Error('The unsupported fixture must never prepare a shared session.')}}/><output hidden data-testid="library-launch">{launched}</output></>
}
function PreparationMatrixFixture(){
 const [members]=useState(()=>Array.from({length:8},(_,i)=>({id:'audit-customer-'+(i+1),display_name:'Testkunde '+(i+1)})))
 const [source]=useState(()=>({id:'audit-preparation-wod',name:'Test · Svart Motor',format:'Chipper',is_published:true,is_archived:false,timer_settings:{workout_schema:{time_cap_seconds:1200,items:[{exercise_id:'wall-ball',exercise_name:'Wall Ball Shot',levels:{rx:{reps:80},scaled:{reps:40},foundation:{reps:20}}}]}}}))
 return <SynchronPreparation wods={[source]} members={members} leaderId="audit-pt" initialWodId={source.id} initialMemberId={members[0].id} onPrepare={async payload=>{
  const key='gg.audit.preparation.requests',prior=JSON.parse(sessionStorage.getItem(key)||'[]')
  sessionStorage.setItem(key,JSON.stringify([...prior,payload]))
  await new Promise(resolve=>setTimeout(resolve,150))
  if(prior.length===0)return {issue:'Isolert kvitteringsfeil'}
  if(JSON.stringify(prior[0])!==JSON.stringify(payload))return {issue:'Førespurnaden vart endra'}
  return {sessionId:payload.sessionId}
 }}/>
}
function SynchronAuditFixture(){
 const [revision,setRevision]=useState(-1)
 const actor=new URLSearchParams(location.search).get('actor')==='pt'?'audit-pt':'audit-customer'
 const [adapter]=useState(()=>createSynchronRuntime({actorId:actor,resultSavingEnabled:true,invoke:async body=>{
  const response=await fetch('/__gg_sync_audit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  if(!response.ok)throw Error('Isolert testtilkopling feila.')
  return response.json()
 }}).adapter('12345678-1234-4234-8234-123456789012'))
 return <><output hidden data-testid="sync-revision">{revision}</output><SynchronSessionPanel adapter={adapter} label={actor==='audit-pt'?'Test · PT':'Test · kunde'} onSnapshot={s=>setRevision(s?.revision??-1)}/></>
}

function FrequencyJourney(){
 const logs=[{id:'audit-squat',title:'Knebøyøkt',workout_date:'2026-12-08',workout_exercises:[{exercise_name:'Back Squat',workout_sets:[{reps:5,load_kg:60}]}]},{id:'audit-snatch',title:'Teknikkøkt',workout_date:'2026-12-08',workout_exercises:[{exercise_name:'Snatch',workout_sets:[{reps:3,load_kg:20}]}]}]
 const [opened,setOpened]=useState('')
 return <><ExerciseFrequency logs={logs} onOpenWorkout={log=>setOpened(log.id)}/><output aria-label="Opna resultat">{opened}</output></>
}
function VierkraftFitFixture(){const stations=[{title:'ROW',items:[{name:'Row',seconds:240}]},{title:'BEIN OG RUMPE',items:['Deadlift','Box Step-up','Goblet squat','Deadlift'].map(name=>({name}))},{title:'OVERKROPP',items:['Push-up','Dumbbell Push Press','One-arm Dumbbell Row','Push-up'].map(name=>({name}))},{title:'CORE',items:['Sit-up','Russian twist','Dead bug','Sit-up'].map(name=>({name}))}];const plan={version:1,active_round:1,station_seconds:240,transition_seconds:30,round_duration_seconds:1080,work_seconds:40,rest_seconds:20,stations};const items=stations.flatMap(s=>s.items.map(x=>({exercise_name:x.name,minute_slot:'1,2,3,4'})));const [focused,setFocused]=useState(true);const root={current:null};return <Timer format="EMOM" minutes="18" wodName="VIERKRAFT 45" exerciseList={items} timerWindow={{focused,setFocused,root}} timerSettings={{duration_seconds:1080,work_seconds:240,rest_seconds:30,rounds:4,workout_schema:{duration_seconds:1080,interval:{work_every_seconds:270},vierkraft_rotation:plan,items}}}/>}
function CalorieBattleFitFixture(){
 const floor=[['Burpee',4],['Reverse lunge',6],['Push-up',8],['Sit-up',10],['Wall Ball Shot',12],['Air squat',14]].map(([exercise_name,reps],i)=>({exercise_id:'audit-floor-'+i,exercise_name,reps}))
 const plan={participant_count:4,turns_per_team:4,unit:'cal',cap_seconds:2700,floor_rounds_per_turn:2,teams:[{slots:['A','B'],machines:['bike','row']},{slots:['C','D'],machines:['row','bike']}],floor,erg:[{exercise_id:'audit-bike',exercise_name:'Bike erg'},{exercise_id:'audit-row',exercise_name:'Row'}]}
 return <GroupCalorieBattle plan={plan} wod={{id:'audit-calorie-battle',name:'NEVER STOP – CALORIE BATTLE'}} memberId="demo-member" saveToken="audit-calorie-battle" workoutDate="2026-12-16" onCancel={()=>{}}/>
}
const platformCatalogue=[{id:'audit-air-squat',name:'Air squat',equipment:'Kroppsvekt',is_active:true},{id:'audit-hang',name:'Dead hang',equipment:'Pull-up bar',is_active:true},{id:'audit-row',name:'Row',equipment:'Romaskin',is_active:true},{id:'audit-push-up',name:'Push-up',equipment:'Kroppsvekt',is_active:true}]
function PlatformTimerFixture(){
 const plan={version:1,name:'PLATTFORM · Test',mode:'individual',people:4,phases:[{name:'Styrke',seconds:240,transition:30,after:0,rotations:4,stations:platformCatalogue.map((ex,i)=>({name:['Bein','Grep','Roing','Press'][i],equipment:i===2?'Romaskin':i===1?'Hengestong':'Golv',format:i===0?'EMOM':i===2?'Nedteljing':'Chipper',work:40,rest:20,items:[{exercise_id:ex.id,exercise_name:ex.name,target:10,unit:i===1||i===2?'s':'reps',kg:''}]}))}]}
 const wod=buildPlatformWod(plan,platformCatalogue)
 return <Timer format={wod.format} minutes={wod.duration_minutes} timerSettings={wod.timer_settings} exerciseList={wod.timer_settings.workout_schema.items} wodName={wod.name} onSnapshot={()=>{}}/>
}
export // Actual customer components, no external requests or writes.
function HomeAuditFixture(){
 const [simple,setSimple]=useState(true)
 const [opened,setOpened]=useState('')
 const link=label=>()=>setOpened(label)
 const daily=(secondary)=><DailyWodStrip wod={wod} date="2026-12-19" onOpen={()=>setOpened('Dagens WOD')} reference compact={secondary}/>
 return <><SimpleCustomerHome simpleCustomer={simple} customerNavigation onModeChange={setSimple} memberId="demo-member" dailyCard={daily}
  nextTraining={<MyTraining compactHome customerHome onOpenPlan={link('Treningsplan')} onOpenWod={link('PT-økt')}/>}
  onPlan={link('Treningsplan')} onManual={link('Logg økt')} onPR={link('Rekordar')} onCoffee={link('Kaffi')} onWeek={link('Vekelogg')} onTrend={link('Utvikling')} onProgress={link('Progresjon')} onFree={link('Fri trening')} onWod={link('WOD-bibliotek')} onSchedule={link('Gruppetimar')} onOpenLog={link('Historikk')}/>
  <output aria-label="Opna side">{opened}</output></>
}
function Audit(){
 const [choice,setChoice]=useState('a')
 const [warmupLaunch,setWarmupLaunch]=useState(()=>({zuendung:'audit-zuendung',paired:'audit-paired',chipper:'audit-shared-chipper',split:'audit-free-split',splitUndo:'audit-free-split-undo',acta:'audit-acta-score'})[new URLSearchParams(location.search).get('launch')]||null)
 return <MusicProvider memberId="demo-admin"><MobileNativeControls/><div className="app-shell simple-app-shell"><main className="main simple-app-main"><section className="content-card training-content">
 {screen==='customer-home'?<HomeAuditFixture/>:screen==='platform-timer'?<PlatformTimerFixture/>:screen==='platform-editor'?<PlatformStudio profile={profile} exercises={platformCatalogue} wods={[]} onBack={()=>{}}/>:screen==='platform-admin'?<Admin profile={new URLSearchParams(location.search).get('role')==='manager'?{...profile,role:'manager'}:profile} initialTab={new URLSearchParams(location.search).get('member-access')==='1'?'medlemmer':'drift'} officeMode={new URLSearchParams(location.search).get('office')==='1'}/>:screen==='calorie-battle-fit'?<CalorieBattleFitFixture/>:screen==='vierkraft-fit'?<VierkraftFitFixture/>:screen==='personal-pr'?<ExercisePRCenter memberId="demo-member"/>:screen==='shared-dose'?<SharedPartDose level="rx" count={2} allowSets onApply={values=>{sessionStorage.setItem('gg.audit.shared-dose',JSON.stringify(values));return true}}/>:screen==='group-amrap'?<Booking profile={new URLSearchParams(location.search).get('role')==='member'?{...profile,id:'demo-member',role:'member'}:profile}/>:screen==='admin-calendar'?<CalendarAdmin/>:screen==='frequency-journey'?<FrequencyJourney/>:screen==='pt-intake-matrix'?<PTStudio profile={{id:'demo-member',display_name:'Testmedlem',role:'member',active:true,membership_status:'approved'}} initialTab="ny-kartlegging"/>:screen==='preparation-matrix'?<PreparationMatrixFixture/>:screen==='library-entry'?<LibraryEntryFixture/>:screen==='synchron-audit'?<SynchronAuditFixture/>:screen==='picker-journey'?<PickerJourney/>:screen==='werkstatt'?<Werkstatt profile={profile} onOpenWod={()=>setChoice('wod')} onBuildWod={()=>setChoice('builder')} onOpenPT={()=>setChoice('pt')} onOpenCalendar={()=>setChoice('calendar')} onOpenAdmin={()=>setChoice('admin')} onOpenImport={()=>setChoice('import')} onExit={()=>setChoice('exit')}/>:screen==='member-calendar'?<CalendarJourney/>:screen==='training'?<Training memberId="demo-member" launchWodId={warmupLaunch} onLaunchConsumed={()=>setWarmupLaunch(null)}/>:screen==='acta'?<ActaFixture/>:screen==='flow'?<FlowFixture/>:screen==='card'?<WodCard wod={wod} memberId="demo-member" onClose={()=>{}} onLaunch={()=>{}} onEdit={()=>{}} onEditTarget={()=>{}}/>:screen==='builder-contract'?<BuilderContractFixture/>:screen==='direct-edit'?<WodHub staff isAdmin focusWodId="audit-direct-edit"/>:screen==='builder'?<WodBuilder editWodId={new URLSearchParams(location.search).get('edit-copy')}/>:screen==='picker'?<WodPicker wods={[wod,{...wod,id:'audit-wod-2',name:'Introkurs 06 – Pull-up og kjerne',timer_settings:{workout_schema:{stimulus:longName}}},{...wod,id:'audit-wod-3',name:'Introkurs 05 – Clean',is_published:true}]} onChange={setChoice}/>:screen==='assign'?<PTClientWods clientId="demo-member" clientName="Demomedlem med eit langt visningsnamn"/>:screen==='pt-workbench'?<PTStudio profile={profile} initialClientId="demo-member" initialTab="oversikt"/>:screen==='pt'?<PTStudio profile={profile} initialClientId="demo-member" initialTab="plan"/>:screen==='copy-member-plan'?<CopyMemberPlanFixture/>:screen==='plan'?<MyTraining simpleMode={true}/>:<label>Vel eit alternativ med eit langt namn<select aria-label="Testval" value={choice} onChange={e=>setChoice(e.target.value)}><option value="a">Første alternativ</option><option value="b">{longName}</option></select><output>{choice}</output></label>}
 </section></main>{['pt','admin-calendar'].includes(screen)&&<AppMobileNavigation items={[{id:'oversikt',icon:LayoutDashboard},{id:'admin',icon:LayoutDashboard}]} active="admin" staff admin onNavigate={()=>{}}/>}</div></MusicProvider>
}
if(import.meta.env.MODE!=='leonardo-audit')createRoot(document.getElementById('root')).render(<Audit/>)
