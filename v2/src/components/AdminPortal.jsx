import React,{useEffect,useRef,useState,useMemo,lazy,Suspense} from 'react'
import {LayoutDashboard,Users,CalendarDays,ClipboardList,Dumbbell,BookOpen,ChartNoAxesCombined,Coffee,Wrench,ShieldCheck,Search,LogOut,RefreshCw,ArrowUpRight,PanelLeft,Plus,MonitorCog} from 'lucide-react'
import {PORTAL_ROUTES,portalRoute,portalAdminAllowed,portalSearch,groupReport} from '../lib/werkstattPortal.js'
import {restoreWorkoutDraft} from '../lib/workoutDraft.js'
import {startupDeadline} from '../lib/startupDeadline.js'
import {createConfiguredSynchronRuntime} from '../lib/synchronConfiguredRuntime.js'
import {synchronRecoveryDecision} from '../lib/synchronPresence.js'
import {RELEASE_NAME} from '../lib/release.js'
const Admin=lazy(()=>import('./Admin.jsx'))
const PTStudio=lazy(()=>import('./PTStudio.jsx'))
const ScheduleHub=lazy(()=>import('./ScheduleHub.jsx'))
const WodHub=lazy(()=>import('./WodHub.jsx'))
const Werkstatt=lazy(()=>import('./Werkstatt.jsx'))
const Safehouse=lazy(()=>import('./Safehouse.jsx'))
const GarageInventory=lazy(()=>import('./GarageInventory.jsx'))
const GarageMaintenance=lazy(()=>import('./GarageMaintenance.jsx'))
const CoffeeBar=lazy(()=>import('./CoffeeBar.jsx'))
const ICONS=[LayoutDashboard,Users,CalendarDays,ClipboardList,Dumbbell,ClipboardList,BookOpen,ChartNoAxesCombined,Coffee,Wrench,ShieldCheck]
const APP=import.meta.env.BASE_URL
const fmt=n=>n==null?'–':Number(n).toLocaleString('nn-NO')
const dateLabel=v=>v?new Date(v).toLocaleDateString('nn-NO'):'–'

export async function verifyAdmin(client){
 if(!client)throw Error('GarasjeGym er ikkje konfigurert.')
 const session=await client.auth.getSession()
 if(session.error)throw session.error
 if(!session.data?.session)return {kind:'login'}
 const {data,error}=await client.auth.getUser()
 if(error||!data?.user)throw Error('Innlogginga kunne ikkje stadfestast. Logg inn på nytt.')
 const actor=data.user.id
 const [p,r]=await Promise.all([client.from('profiles').select('id,display_name,role,active,membership_status').eq('id',actor).single(),client.rpc('is_admin')])
 if(p.error||r.error)throw Error('Kunne ikkje kontrollera administratortilgangen.')
 if(!portalAdminAllowed(p.data,actor,r.data))return {kind:'denied'}
 if(restoreWorkoutDraft(actor))return {kind:'locked'}
 const runtime=createConfiguredSynchronRuntime({enabled:import.meta.env.VITE_GG_SYNCHRON_ENABLED,project:import.meta.env.VITE_SUPABASE_URL,client,actorId:actor,profile:p.data,profileReady:true,authReady:true,tabletLab:false})
 if(runtime){const decision=synchronRecoveryDecision(await runtime.discover(),{actor,runtime});if(decision.status!=='ready')throw Error('Kunne ikkje kontrollera aktiv fellesøkt. Prøv igjen.');if(decision.snapshot)return {kind:'locked'}}
 return {kind:'ready',profile:p.data}
}
function Login({client,onCheck}){const [email,E]=useState(''),[password,P]=useState(''),[busy,B]=useState(false),[error,X]=useState('')
 async function submit(e){e.preventDefault();if(busy||!client)return;B(true);X('');try{const result=await startupDeadline(()=>client.auth.signInWithPassword({email:email.trim(),password}));if(result.error)throw result.error;P('');onCheck()}catch(e){X(e.message||'Innlogging feila.')}finally{B(false)}}
 return <form className="wk-login" onSubmit={submit}><p className="wk-kicker">GARASJEGYM ADMINISTRATION</p><h1>Werkstatt</h1><p>Logg inn med den eksisterande administratorkontoen.</p><label>E-post<input required type="email" autoComplete="username" value={email} onChange={e=>E(e.target.value)}/></label><label>Passord<input required type="password" autoComplete="current-password" value={password} onChange={e=>P(e.target.value)}/></label>{error&&<p role="alert">{error}</p>}<button className="wk-primary" disabled={busy||!client}>{busy?'Kontrollerer …':'Logg inn'}</button><a href={APP}>Til GarasjeGym / gløymt passord</a></form>
}
export default function AdminPortal({client}){
 const [gate,setGate]=useState({kind:'loading'}),seq=useRef(0),mounted=useRef(true),last=useRef(null),timer=useRef(null)
 const apply=result=>{last.current=result;setGate(result)}
 async function check(block=false){const n=++seq.current;if(block)apply({kind:'loading'});try{const result=await startupDeadline(()=>verifyAdmin(client),{ms:20000});if(mounted.current&&seq.current===n)apply(result)}catch(e){if(mounted.current&&seq.current===n)apply({kind:'error',message:e.message})}}
 useEffect(()=>{mounted.current=true;check(true);if(!client)return()=>{mounted.current=false;seq.current++}
  const sub=client.auth.onAuthStateChange((event,session)=>{if(event==='INITIAL_SESSION')return;if(event==='SIGNED_OUT'||!session){seq.current++;apply({kind:'login'});return}
   const same=last.current?.kind==='ready'&&last.current.profile.id===session.user?.id
   clearTimeout(timer.current);timer.current=setTimeout(()=>check(!same),0)})
  const focus=()=>{if(document.visibilityState==='visible')check(false)}
  const storage=e=>{if(e.key?.startsWith('garasjegym.workout-draft.v1.'))check(false)}
  window.addEventListener('focus',focus);window.addEventListener('storage',storage)
  document.addEventListener('visibilitychange',focus);const interval=setInterval(focus,60000)
  return()=>{mounted.current=false;seq.current++;clearTimeout(timer.current);clearInterval(interval);sub.data.subscription.unsubscribe();window.removeEventListener('focus',focus);window.removeEventListener('storage',storage);document.removeEventListener('visibilitychange',focus)}
 },[client])
 async function signOut(){if(!window.confirm('Logga ut av GarasjeGym på denne nettlesaren?'))return;try{const {error}=await client.auth.signOut({scope:'local'});if(error)throw error;seq.current++;apply({kind:'login'})}catch(e){apply({kind:'error',message:'Utlogging kunne ikkje stadfestast. '+e.message})}}
 if(gate.kind==='ready')return <Workspace key={gate.profile.id} profile={gate.profile} client={client} onSignOut={signOut}/>
 if(gate.kind==='login')return <main className="wk-auth"><Login client={client} onCheck={()=>check(true)}/></main>
 const message={loading:'Kontrollerer administratortilgang …',denied:'Berre ein aktiv, godkjend administrator har tilgang.',locked:'Avslutt eller lagra den aktive treningsøkta i GarasjeGym først.',error:gate.message}[gate.kind]
 return <main className="wk-auth"><section className="wk-login"><p className="wk-kicker">WERKSTATT · ADMINISTRATION</p><h1>{gate.kind==='denied'?'Ingen tilgang':gate.kind==='locked'?'Aktiv økt':'Werkstatt'}</h1><p role={gate.kind==='loading'?'status':'alert'}>{message}</p>{gate.kind!=='loading'&&<><button className="wk-primary" onClick={()=>check(true)}>Kontroller på nytt</button>{client&&<button className="wk-secondary" onClick={signOut}>Logg ut</button>}</>}<a href={APP}>Til GarasjeGym</a></section></main>
}

function useDashboard(client,actor){
 const [state,S]=useState({loading:true,data:null,error:''}),seq=useRef(0)
 async function refresh(){const n=++seq.current;S({loading:true,data:null,error:''});try{
  const exact=(table,filter)=>{let q=client.from(table).select('id',{count:'exact',head:true});return filter?filter(q):q}
  const data=await Promise.all([exact('profiles',q=>q.eq('active',true).eq('membership_status','approved')),exact('profiles',q=>q.eq('membership_status','pending')),exact('wods',q=>q.eq('is_published',true).eq('is_archived',false)),exact('exercises',q=>q.eq('is_active',true)),exact('workout_logs'),exact('pt_service_requests',q=>q.in('status',['pending','reviewing'])),exact('class_bookings',q=>q.eq('status','confirmed'))])
  if(data.some(r=>r.error||r.count==null))throw Error('Eitt eller fleire nøkkeltal kunne ikkje hentast.')
  if(seq.current===n)S({loading:false,error:'',data:data.map(r=>r.count)})
 }catch(e){if(seq.current===n)S({loading:false,data:null,error:e.message})}}
 useEffect(()=>{refresh();return()=>{seq.current++}},[client,actor])
 return {...state,refresh}
}
function Dashboard({client,profile,go,build}){
 const stats=useDashboard(client,profile.id)
 const tiles=[['Aktive, godkjende profilar','members',0],['Ventande godkjenningar','members',1],['Publiserte WOD-ar','wod',2],['Aktive øvingar','library',3],['Treningsloggar','reports',4],['Opne PT-førespurnader','pt',5],['Stadfesta bookingar (alle datoar)','calendar',6]]
 return <div className="wk-dashboard"><div className="wk-hero"><div><p className="wk-kicker">DAGLEG DRIFT</p><h2>Arbeidsbord</h2><p>Planlegg, følg opp og administrer GarasjeGym.</p></div><button className="wk-primary" onClick={build}><Plus size={18}/> Ny WOD</button></div><div className="wk-row"><h3>Nøkkeltal</h3><button className="wk-secondary" onClick={stats.refresh}><RefreshCw size={15}/> Oppdater</button></div>{stats.error&&<p role="alert">{stats.error}</p>}{stats.loading&&<p role="status">Hentar nøkkeltal …</p>}<div className="wk-metrics">{tiles.map(([label,target,index])=><button key={label} className="wk-metric" onClick={()=>go(target)}><span>{label}</span><strong>{fmt(stats.data?.[index])}</strong><ArrowUpRight size={16}/></button>)}</div><div className="wk-columns"><section className="wk-panel"><h3>Snøgghandlingar</h3>{[['calendar','Planlegg aktivitet'],['pt','Følg opp PT-kunde'],['members','Administrer medlem'],['plans','Arbeid med treningsplan']].map(([r,t])=><button key={r} className="wk-task" onClick={()=>go(r)}>{t}<ArrowUpRight size={16}/></button>)}</section><section className="wk-panel"><h3>System og drift</h3><p>Same data og tilgangsreglar som GarasjeGym. Oppdatert oversikt kjem frå databasen; ingen fiktive tal.</p><button className="wk-task" onClick={()=>go('system')}>Backup og versjonskontroll<ArrowUpRight size={16}/></button><button className="wk-task" onClick={()=>go('equipment')}>Inventar og vedlikehald<ArrowUpRight size={16}/></button></section></div></div>
}
function Reports({client,profile}){
 const [days,D]=useState(30),[data,S]=useState(null),[error,E]=useState(''),[loading,L]=useState(true),[rev,R]=useState(0)
 useEffect(()=>{let live=true;S(null);E('');L(true);const since=new Date();since.setDate(since.getDate()-days);const from=since.toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'})
  Promise.all([client.from('workout_logs').select('id,member_id,workout_date,title,format',{count:'exact'}).gte('workout_date',from).order('workout_date',{ascending:false}).limit(1000),client.from('profiles').select('id,display_name').order('display_name'),client.from('personal_records').select('id,exercise_name,record_date,result,unit',{count:'exact'}).gte('record_date',from).order('record_date',{ascending:false}).limit(1000)]).then(([l,m,p])=>{if(!live)return;if(l.error||m.error||p.error)throw Error('Rapportdata kunne ikkje hentast.');S({logs:l.data||[],total:l.count,groups:groupReport(l.data,m.data),records:p.data||[],recordCount:p.count})}).catch(e=>{if(live)E(e.message)}).finally(()=>{if(live)L(false)});return()=>{live=false}
 },[client,profile.id,days,rev])
 return <div className="wk-dashboard"><div className="wk-row"><label>Periode <select value={days} onChange={e=>D(Number(e.target.value))}><option value={7}>7 dagar</option><option value={30}>30 dagar</option><option value={90}>90 dagar</option><option value={365}>365 dagar</option></select></label><button className="wk-secondary" onClick={()=>R(x=>x+1)}><RefreshCw size={15}/> Oppdater</button></div>{loading&&<p role="status">Hentar rapport …</p>}{error&&<p role="alert">{error}</p>}{data&&<><div className="wk-metrics"><div className="wk-metric"><span>Treningsloggar i perioden</span><strong>{fmt(data.total)}</strong></div><div className="wk-metric"><span>Medlemmer i viste loggar</span><strong>{fmt(data.groups.length)}</strong></div><div className="wk-metric"><span>Lagra rekordoppføringar (ikkje alle avleidde PR-ar)</span><strong>{fmt(data.recordCount)}</strong></div></div>{data.total>data.logs.length&&<p role="status">Viser siste {data.logs.length} loggar; medlemsfordelinga er avgrensa til desse.</p>}<section className="wk-panel"><h3>Aktivitet per medlem</h3><div className="wk-tablewrap"><table><thead><tr><th>Medlem</th><th>Loggar</th><th>Siste logg</th></tr></thead><tbody>{data.groups.map(g=><tr key={g.id}><td>{g.name}</td><td>{g.logs}</td><td>{g.last}</td></tr>)}</tbody></table></div>{!data.groups.length&&<p>Ingen registrerte økter i perioden.</p>}</section><section className="wk-panel"><h3>Siste treningsloggar</h3><div className="wk-tablewrap"><table><thead><tr><th>Dato</th><th>Økt</th><th>Format</th></tr></thead><tbody>{data.logs.slice(0,100).map(l=><tr key={l.id}><td>{l.workout_date}</td><td>{l.title}</td><td>{l.format}</td></tr>)}</tbody></table></div></section><section className="wk-panel"><h3>Lagra rekordoppføringar</h3><p>Manuelle og lagra oppføringar; ikkje ei verifisering av utførte repetisjonar.</p><div className="wk-tablewrap"><table><thead><tr><th>Dato</th><th>Øving</th><th>Resultat</th></tr></thead><tbody>{data.records.slice(0,100).map(r=><tr key={r.id}><td>{r.record_date}</td><td>{r.exercise_name}</td><td>{r.result} {r.unit}</td></tr>)}</tbody></table></div></section></>}</div>
}
function Workspace({profile,client,onSignOut}){
 const [route,routeSet]=useState(()=>portalRoute(location.hash)),[search,Q]=useState(''),[nav,N]=useState(true),[builder,B]=useState(false),[edit,Edit]=useState(null),[imp,Import]=useState(null),[ptTab,PTTab]=useState('oversikt'),[clientId,ClientId]=useState(null),[calTab,CalTab]=useState('calendar'),[classId,ClassId]=useState(null),[notice,Notice]=useState(''),[eq,Eq]=useState('inventory')
 const searchRef=useRef(null)
 function go(target){const next=portalRoute(target);if(route==='wod'&&next!==route&&!window.confirm('Byta arbeidsflate? Ulagra WOD-endringar kan gå tapt.'))return;routeSet(next);history.replaceState(null,'','#'+next);Q('');Notice('')}
 useEffect(()=>{const hash=()=>{routeSet(portalRoute(location.hash));Q('')};const key=e=>{if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();searchRef.current?.focus()}if(e.key==='Escape')Q('')};window.addEventListener('hashchange',hash);window.addEventListener('keydown',key);return()=>{window.removeEventListener('hashchange',hash);window.removeEventListener('keydown',key)}},[])
 const startBuilder=()=>{Edit(null);B(true);go('wod')},openWod=(id,copy=true)=>{Edit({id,copy});B(false);go('wod')},openImport=parsed=>{Import(parsed);Edit(null);B(false);go('wod')},openPT=()=>{PTTab('oversikt');ClientId(null);go('pt')},openPTAdmin=()=>{PTTab('administrasjon');ClientId(null);go('pt')},openCalendar=()=>{CalTab('calendar');go('calendar')}
 const trainingDisabled=()=>Notice('Trening og resultatregistrering blir starta i GarasjeGym-appen. Werkstatt er administrasjon.')
 const entry=PORTAL_ROUTES.find(r=>r[0]===route)
 const toolsProps={profile,onOpenWod:()=>go('wod'),onBuildWod:startBuilder,onLibraryWod:openWod,onOpenPT:openPT,onOpenAdmin:()=>go('members'),onOpenCalendar:openCalendar,onOpenImport:openImport,onExit:()=>go('home')}
 return <div className={'wk-shell'+(nav?'':' wk-nav-small')}><aside className="wk-sidebar"><div className="wk-brand"><MonitorCog size={25}/><div><strong>WERKSTATT</strong><small>GARASJEGYM · PC</small></div></div><nav aria-label="Administrasjonsmeny">{PORTAL_ROUTES.map(([id,label],i)=>{const Icon=ICONS[i];return <button type="button" title={label} key={id} aria-current={route===id?'page':undefined} onClick={()=>go(id)}><Icon size={18}/><span>{label}</span></button>})}</nav><div className="wk-sidebar-foot"><a href={APP}>GarasjeGym-appen <ArrowUpRight size={14}/></a><small>ADMIN · WERKSTATT 2.0</small></div></aside><div className="wk-main"><header className="wk-top"><button type="button" className="wk-icon" aria-label="Vis eller skjul meny" onClick={()=>N(x=>!x)}><PanelLeft size={20}/></button><div className="wk-crumb">{entry[1]}</div><div className="wk-search"><Search size={18}/><input ref={searchRef} aria-label="Søk i administrasjonsmenyen" placeholder="Søk etter arbeidsflate" value={search} onChange={e=>Q(e.target.value)}/><kbd>Ctrl K</kbd>{search.trim()&&<div className="wk-search-results">{portalSearch(search).map(([id,label,desc])=><button key={id} onClick={()=>go(id)}><strong>{label}</strong><small>{desc}</small></button>)}{!portalSearch(search).length&&<p>Ingen treff</p>}</div>}</div><div className="wk-identity"><strong>{profile.display_name||'Administrator'}</strong><small>Administrator</small></div><button className="wk-icon" aria-label="Logg ut" onClick={onSignOut}><LogOut size={20}/></button></header><main className="wk-page"><div className="wk-title"><h1>{entry[1]}</h1><p>{entry[2]}</p></div>{notice&&<p className="wk-notice" role="status">{notice}</p>}<Suspense fallback={<p role="status">Lastar arbeidsflate …</p>}>
 {route==='home'?<Dashboard client={client} profile={profile} go={go} build={startBuilder}/>:route==='reports'?<Reports client={client} profile={profile}/>:route==='system'?<div className="wk-dashboard"><section className="wk-panel"><h3>Produksjon og tryggleik</h3><p>{RELEASE_NAME} · Werkstatt 2.0</p><p>Aktiv administratortilgang er kontrollert av serveren. Backupstatus og greinvern blir ikkje rekna som godkjende utan dokumentasjon.</p><div className="wk-system-links"><a href="https://github.com/tibraxTIMB/Garasjegym/actions" target="_blank" rel="noreferrer">GitHub Actions <ArrowUpRight size={15}/></a><a href="https://github.com/tibraxTIMB/Garasjegym/pull/49" target="_blank" rel="noreferrer">ORDNUNGSWERK <ArrowUpRight size={15}/></a><a href="https://supabase.com/dashboard/project/izwzwvlexqxqewzijhhd" target="_blank" rel="noreferrer">Supabase <ArrowUpRight size={15}/></a></div></section><div className="wk-module"><Safehouse profile={profile}/></div></div>:<div className="wk-module gg-office-shell">
 {route==='members'?<Admin profile={profile} initialTab="medlemmer" onOpenWodLibrary={()=>go('wod')} onOpenPTClients={openPT} onOpenPTAdmin={openPTAdmin} onOpenWodImport={openImport}/>:route==='calendar'?<ScheduleHub profile={profile} initialTab={calTab} initialClassId={classId} onInitialClassConsumed={()=>ClassId(null)} onTabChange={CalTab} onContactPT={openPT} onOpenWod={id=>openWod(id,false)} onLogResult={trainingDisabled} onLaunchWorkout={trainingDisabled} onOpenAssignment={trainingDisabled} onOpenProgramSession={trainingDisabled}/>:route==='pt'?<PTStudio profile={profile} officeMode initialClientId={clientId} initialTab={ptTab} onGroupSchedule={()=>{CalTab('booking');go('calendar')}} onLaunchWorkout={trainingDisabled}/>:route==='wod'?<WodHub staff isAdmin officeMode initialBuilder={builder} onBuilderConsumed={()=>B(false)} initialEditRequest={edit} onEditRequestConsumed={()=>Edit(null)} initialImportedWod={imp} onImportConsumed={()=>Import(null)}/>:route==='plans'||route==='library'?<Werkstatt key={route} {...toolsProps} initialTab={route==='plans'?'project':'catalog'} desktopPortal/>:route==='coffee'?<CoffeeBar profile={profile} ordersOnly={false}/>:route==='equipment'?<><div className="wk-module-toolbar"><button className={eq==='inventory'?'wk-primary':'wk-secondary'} onClick={()=>Eq('inventory')}>Inventar</button><button className={eq==='maintenance'?'wk-primary':'wk-secondary'} onClick={()=>Eq('maintenance')}>Vedlikehald</button></div>{eq==='inventory'?<GarageInventory profile={profile}/>:<GarageMaintenance profile={profile}/>}</>:null}
 </div>}
 </Suspense></main><footer className="wk-footer">GARASJEGYM · WERKSTATT 2.0 <span>Administrasjon · felles database</span></footer></div></div>
}
