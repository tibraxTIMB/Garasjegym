import {topDialog} from './lib/dialogLayers.js'
import {userDoseProfile} from './lib/doseProfile.js'
import DailyWodStrip from './components/DailyWodStrip.jsx'
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  CalendarDays,
  Activity,
  Users,
  UserRound,
  Coffee,
  Music2,
  Dumbbell,
  Trophy,
  PlayCircle,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Settings,
  Wrench,
  Maximize,
  Minimize,
  MonitorPlay,
  Users as UsersIcon,
  UserRound as UserRoundIcon,
  MessageSquareText,
  History, X, BookOpen,
} from 'lucide-react'
import { supabase, isSupabaseConfigured } from './lib/supabase.js'
import { fetchMemberProfile, isStaff } from './lib/auth.js'
import {startupDeadline} from './lib/startupDeadline.js'
import { getAppBaseUrl } from './lib/appBaseUrl.js'
import { getMembershipGate } from './lib/membershipAccess.js'
import { restoreWorkoutDraft } from './lib/workoutDraft.js'
import { osloDate } from './lib/ptFlow.js'
import { resultReviewEntry } from './lib/workoutResumeEntry.js'
import {synchronRouteIssue} from './lib/synchronRuntime.js'
import {createConfiguredSynchronRuntime} from './lib/synchronConfiguredRuntime.js'
import {synchronPresence,synchronNavigation,synchronEntryConflict,synchronOwnedEntry,canCancelSynchronOpening,acceptSynchronSnapshot,synchronDiscoveryStatus,synchronRecoveryDecision,synchronLocalFallback} from './lib/synchronPresence.js'
import {parseSynchronInvitation} from './lib/synchronPreparation.js'
const SynchronLaunch=lazy(()=>import('./components/SynchronLaunch.jsx'))
import { resolveSimpleMode, displayModePreference } from './lib/memberViewMode.js'
const WorkoutMilestone = lazy(() => import('./components/WorkoutMilestone.jsx').catch(()=>({default:()=>null})))
const Training = lazy(() => import('./components/Training.jsx'))


const PTStudio = lazy(() => import('./components/PTStudio.jsx'))
const Community = lazy(() => import('./components/Community.jsx'))
const CoffeeBar = lazy(() => import('./components/CoffeeBar.jsx'))
const Admin = lazy(() => import('./components/Admin.jsx'))
const Overview = lazy(() => import('./components/Overview.jsx'))
import Notifications from './components/Notifications.jsx'
const WodHub = lazy(() => import('./components/WodHub.jsx'))
const ScheduleHub = lazy(() => import('./components/ScheduleHub.jsx'))
const MyPage = lazy(() => import('./components/MyPage.jsx'))
const DualwerkView = lazy(() => import('./components/DualwerkView.jsx'))
import {dualwerkBlocksLocal,watchAddonEnabled,saveWatchAddon,watchAddonEligible} from './lib/dualwerk-view.js'
const MyTraining = lazy(() => import('./components/MyTraining.jsx'))
const SimpleCustomerHome = lazy(() => import('./components/SimpleCustomerHome.jsx'))
const TrainingWeekLog=lazy(()=>import('./components/TrainingWeekLog.jsx'))
const TrainingHistoryTrend=lazy(()=>import('./components/TrainingHistoryTrend.jsx'))
const Infotainment = lazy(() => import('./components/Infotainment.jsx'))
import CoachHomePreparation from './components/CoachHomePreparation.jsx'
import AppMobileNavigation,{homeCommand} from './components/AppMobileNavigation.jsx'
import WorkoutDetail from './components/WorkoutDetail.jsx'
import { Music, MusicProvider } from './components/Music.jsx'
import { useDeviceProfile } from './lib/deviceLayout.js'
import { RELEASE_NAME, RELEASE_SHORT } from './lib/release.js'
import {clearInviteLanding,isInviteLanding} from './lib/invitationFlow.js'
import './components/invitation.css'
import './components/werkstatt.css'
import {werkstattEntryAllowed} from './lib/werkstattExchange.js'
import {LAB_CHANNEL,LAB_WOD_ID} from './lib/tabletLabProtocol.js'
const Werkstatt=lazy(()=>import('./components/Werkstatt.jsx'))
const TabletLabDock=lazy(()=>import('./components/TabletLabDock.jsx'))

const sections = [
  { id: 'oversikt', label: 'Oversikt', icon: LayoutDashboard, note: 'Dashboard og treningsstatus' },
  { id: 'trening', label: 'Tren', icon: PlayCircle, note: 'Start ei økt med timer, logging og resultat' },
  { id: 'timeplan', label: 'Timeplan og booking', icon: CalendarDays, note: 'Gruppetimar og påmelding' },
  { id: 'pt-studio', label: 'PT Studio', icon: UserRound, note: 'Kundeoppfølging, WOD-ar, timar og dialog' },
  { id: 'wod', label: 'Bibliotek', icon: Dumbbell, note: 'WOD-bibliotek og programmering' },
  { id: 'fellesskap', label: 'Fellesskap', icon: Users, note: 'Garasjeprat' },
  { id: 'kaffi', label: 'Kaffebar', icon: Coffee, note: 'Meny og bestillingar' },
  { id: 'musikk', label: 'Musikk', icon: Music2, note: 'Personleg Spotify' },
  { id: 'mi-side', label: 'Resultat', icon: UserRound, note: 'Treningshistorikk, rekordar og framgang' },
]

function AuthScreen({ recovery = false, invitation = false, onRecoveryComplete, onInvitationComplete }) {
  // Explicit release-only switch. Public signups are not part of normal use;
  // server-side Auth/DB rules must enforce the verified owner bootstrap.
  const ownerRegistrationEnabled = import.meta.env.VITE_OWNER_BOOTSTRAP_SIGNUP === 'true'
  const [mode, setMode] = useState(invitation ? 'invite' : recovery ? 'update' : 'login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    setMessage('')
    try {
      if (mode === 'update' || mode === 'invite') {
        if(password!==confirmPassword)throw new Error('Passorda er ikkje like. Prøv igjen.')
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        setPassword('')
        setConfirmPassword('')
        if(mode==='invite'){
          onInvitationComplete?.()
        }else{
          setMessage('Passordet er oppdatert. Du kan no logga inn med det nye passordet.')
          setMode('login')
          onRecoveryComplete?.()
          await supabase.auth.signOut()
        }
      } else if (mode === 'reset') {
        const redirectTo = getAppBaseUrl(window.location.origin, import.meta.env.BASE_URL)
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
        if (resetError) throw resetError
        setMessage('Dersom e-postadressa er registrert, får du ei lenkje for å velja nytt passord.')
      } else if (mode === 'register') {
        if (!ownerRegistrationEnabled) throw new Error('Eigarregistrering er ikkje open.')
        const redirectTo = getAppBaseUrl(window.location.origin, import.meta.env.BASE_URL)
        const { error: signupError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: redirectTo },
        })
        if (signupError) throw signupError
        setMessage('Kontroller e-posten din og stadfest kontoen. Administratortilgang blir aktivert først etter eigarkontroll.')
        setMode('login')
        setPassword('')
      } else {
        const { error: authError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        })
        if (authError) throw authError
      }
    } catch (err) {
      const raw = err?.message || ''
      setError(/invalid login credentials/i.test(raw)
        ? 'Feil e-post eller passord, eller kontoen er ikkje oppretta her enno. Nye medlemmar får invitasjon frå administrator.'
        : raw || 'Noko gjekk gale. Prøv igjen.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-card">
        <div className="brand auth-brand">
          <div className="brand-mark"><Wrench size={22} /></div>
          <div><strong>GARASJEGYM</strong><span>{RELEASE_NAME}</span></div>
        </div>
        <div className="eyebrow"><ShieldCheck size={14} /> MEDLEMSOMRÅDE</div>
        <h1>{mode === 'login' ? <>Velkomen <em>tilbake.</em></> : mode === 'register' ? <>Aktiver <em>eigar.</em></> : mode === 'invite' ? <>Velkomen til <em>GarasjeGym!</em></> : <>Nytt <em>passord.</em></>}</h1>
        <p className="auth-intro">{mode === 'invite' ? 'Du er invitert inn i treningsfellesskapet! Opprett ditt eige passord, så er du klar til å trene.' : mode === 'reset' ? 'Skriv inn e-postadressa di, så sender me ei lenkje for å nullstilla passordet.' : mode === 'update' ? 'Vel eit unikt passord på minst 12 teikn for GarasjeGym-kontoen din.' : mode === 'register' ? 'Eingongsregistrering for eigaren. Bruk tibrakestad@gmail.com og eit unikt passord på minst 12 teikn.' : 'Logg inn med den personlege GarasjeGym-kontoen din.'}</p>
        {mode === 'invite' && <div className="invite-welcome-features" aria-label="Dette får du i GarasjeGym"><div><Dumbbell size={18}/><span><strong>WOD og økter</strong><small>Finn øvingar, bygg økter og bruk den store klokka.</small></span></div><div><Trophy size={18}/><span><strong>PR og framgang</strong><small>Samla treningslogg, rekordar og personleg utvikling.</small></span></div><div><CalendarDays size={18}/><span><strong>Timar og PT</strong><small>Timeplan, gruppetrening og tildelte økter.</small></span></div><div><Coffee size={18}/><span><strong>Garasjefellesskapet</strong><small>Meldingar, aktivitet og ein liten kaffibar.</small></span></div></div>}
        <form className="auth-form" onSubmit={submit}>
          {mode !== 'update' && mode !== 'invite' && <label>
            E-post
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required placeholder="namn@epost.no" />
          </label>}
          {mode !== 'reset' && <label>
            Passord
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={['invite','update','register'].includes(mode) ? 12 : undefined} placeholder={mode==='invite'?'Minst 12 teikn':'Passord'} />
          </label>}
          {(mode === 'invite' || mode === 'update') && <label>Gjenta passordet<input type="password" value={confirmPassword} onChange={(e)=>setConfirmPassword(e.target.value)} autoComplete="new-password" minLength={12} required placeholder="Skriv passordet ein gong til"/></label>}
          {error && <div className="auth-error" role="alert">{error}</div>}
          {message && <div className="auth-message" role="status">{message}</div>}
          <button className="primary-button" type="submit" disabled={busy}>
            {busy ? 'Arbeider …' : mode === 'invite' ? 'Opprett passord og bli med' : mode === 'login' ? 'Logg inn' : mode === 'reset' ? 'Send lenkje' : mode === 'register' ? 'Registrer eigarkonto' : 'Lagra nytt passord'}
          </button>
        </form>
        <div className="auth-switch">
          {mode !== 'login' && mode !== 'invite' && <button type="button" onClick={() => { if (mode === 'update') onRecoveryComplete?.(); setMode('login'); setError(''); setMessage('') }}>Tilbake til innlogging</button>}
          {mode === 'login' && <button type="button" onClick={() => { setMode('reset'); setError(''); setMessage('') }}>Gløymt passord?</button>}
          {mode === 'login' && ownerRegistrationEnabled && <button type="button" onClick={() => { setMode('register'); setError(''); setMessage(''); setEmail('tibrakestad@gmail.com') }}>Aktiver eigarkonto</button>}
        </div>
        <p className="auth-footnote">Ny brukar? Administrator sender ei personleg invitasjon på e-post. Opne lenkja før du loggar inn.</p>
      </div>
    </main>
  )
}

function LoadingScreen({ text }) {
  return <main className="loading-shell" role="status"><img className="gg-loading-emblem" src={`${import.meta.env.BASE_URL}garasjegym-49-192.png`} alt="" width="104" height="104"/><strong>{text}</strong></main>
}

export default function App({synchronRuntime:injectedSynchronRuntime=undefined,tabletLab=false}={}) {
  const deviceProfile=useDeviceProfile()
  const [session, setSession] = useState(null)
  const [passwordRecovery, setPasswordRecovery] = useState(false)
  const [invitationPending,setInvitationPending]=useState(()=>isInviteLanding(window.location))
  const [authReady, setAuthReady] = useState(false)
  const [startupError,setStartupError]=useState('')
  const [profile, setProfile] = useState(null)
  const [isPTCoach, setIsPTCoach] = useState(false)
  const [profileReady, setProfileReady] = useState(false)
  const [profileError, setProfileError] = useState('')
  const [active, setActive] = useState('oversikt')
  const [officeRequested,setOfficeRequested]=useState(()=>new URLSearchParams(window.location.search).get('office')==='1')
  const [officeOpened,setOfficeOpened]=useState(false)
  const [officeBuilder,setOfficeBuilder]=useState(false)
  const [homeWodEntry,setHomeWodEntry]=useState(null)
  const [officeLibraryWod,setOfficeLibraryWod]=useState(null)
  const [tabletOpen,setTabletOpen]=useState(false)
  const [tabletWod,setTabletWod]=useState(null)
  const [labPending,setLabPending]=useState('')
  const [labRevision,setLabRevision]=useState(0)
  const labMode=tabletLab===true&&document.documentElement.dataset.ggTabletLab==='true'
  const priorOfficeActor=useRef(null)
  const [trainingVisited, setTrainingVisited] = useState(false)
  const [dualPresence,setDualPresence]=useState(null)
  const [dualLocalOnly,setDualLocalOnly]=useState(null)
  const [watchPreference,setWatchPreference]=useState(null)
  const [watchPreferenceError,setWatchPreferenceError]=useState('')
  const handleDualPresence=useCallback(value=>setDualPresence(old=>old?.memberId===value.memberId&&old?.state==='active'&&value.state==='unavailable'?old:value),[])
  const [pendingWodImport, setPendingWodImport] = useState(null)
  const [navigationStack, setNavigationStack] = useState([])
  const wodNavigationContext=useRef(null),calendarNavigationContext=useRef(null),ptNavigationContext=useRef(null)
  const workoutReturn=useRef(null)
  const [launchWodIntent, setLaunchWodId] = useState(null)
  const launchWodId=typeof launchWodIntent==='string'?launchWodIntent:launchWodIntent?.wodId??null
  const launchPTAppointmentId=launchWodIntent?.appointmentId??null
  const launchRetrospective=launchWodIntent?.retrospective===true
  const [launchAssignmentId,setLaunchAssignmentId]=useState(null)
  const [launchProgramSessionId,setLaunchProgramSessionId]=useState(null)
  const [launchProgramSessionTitle,setLaunchProgramSessionTitle]=useState('')
  const [focusWodId,setFocusWodId]=useState(null)
  const [dailyWod,setDailyWod]=useState(null)
  const [launchClassSessionId, setLaunchClassSessionId] = useState(null)
   const [launchClassResult,setLaunchClassResult]=useState(false)
  const [focusPTRequestId, setFocusPTRequestId] = useState(null)
  const [focusPTServiceRequest,setFocusPTServiceRequest]=useState(null)
  const [focusPTClientId,setFocusPTClientId]=useState(null)
  const [focusPTSessionId,setFocusPTSessionId]=useState(null)
 const [focusPTPanel,setFocusPTPanel]=useState(null)
  const [focusGroupClassId,setFocusGroupClassId]=useState(null)
  const [focusCoffeeReviewId,setFocusCoffeeReviewId]=useState(null)
  const [selectedWorkout, setSelectedWorkout] = useState(null)
  const [quickMenu,setQuickMenu]=useState(false)
  const backAction=useRef(null)
  const allowNativeExit=useRef(false)
  const [workoutRevision,setWorkoutRevision]=useState(0)
  const [savedSummary,setSavedSummary]=useState(null)
  const [afterActionMember,setAfterActionMember]=useState(null)
  const [logRootRevision,setLogRootRevision]=useState(0)
  useEffect(()=>{setAfterActionMember(null)},[session?.user?.id])
  const [quickStart,setQuickStart]=useState(false)
  const [quickManualEntry,setQuickManualEntry]=useState(false)
  const [skillLaunch,setSkillLaunch]=useState(null)
  const [storedSimpleMode,setSimpleMode]=useState(false)
  const [simpleModeReady,setSimpleModeReady]=useState(false)
  const [simpleModeError,setSimpleModeError]=useState('')
  const [simpleModeSaving,setSimpleModeSaving]=useState(false)
  const [newPtWodCount,setNewPtWodCount]=useState(0)
  const [appFullscreen,setAppFullscreen]=useState(Boolean(document.fullscreenElement))
  const [fullscreenNotice,setFullscreenNotice]=useState('')
  const [utilityOpen,setUtilityOpen]=useState(false)
  useEffect(()=>{setUtilityOpen(false)},[active])
  const displayModeLock=useRef(false)
  const [scheduleTab,setScheduleTab]=useState('mine')
  const [memberAppointmentRequest,setMemberAppointmentRequest]=useState(null)
  useEffect(()=>{setMemberAppointmentRequest(null)},[session?.user?.id])
  const [helpTopic,setHelpTopic]=useState(null)
  const [ptStudioWorkspace,setPTStudioWorkspace]=useState('studio')
  const [ptStudioInitialTab,setPTStudioInitialTab]=useState('oversikt')
  const [adminInitialTab,setAdminInitialTab]=useState('oversikt')
  const [adminFocusToken,setAdminFocusToken]=useState(0)
  const [infotainmentActive,setInfotainmentActive]=useState(()=>{try{return sessionStorage.getItem('garasjegym:infotainment-active')==='1'}catch{return false}})
  const [historyWeekStart,setHistoryWeekStart]=useState(null)
  function openHistoryWeek(start=null){setHistoryWeekStart(start);navigateTo('mi-veka')}
  const [timerSnapshot,setTimerSnapshot]=useState({elapsed:0,remaining:0,phase:'Klar',running:false})
  const handleTimerSnapshot=useCallback(snapshot=>setTimerSnapshot(snapshot),[])
  const [synchronEntry,setSynchronEntry]=useState(null)
  const [synchronNotice,setSynchronNotice]=useState('')
  const [synchronSnapshot,setSynchronSnapshot]=useState(null)
  const [discoveryRecord,setDiscoveryRecord]=useState(null),[discoveryAttempt,setDiscoveryAttempt]=useState(0)
  const [localFallback,setLocalFallback]=useState(null)
  const synchronActor=session?.user?.id
  const watchAddon=!!synchronActor&&(watchPreference?.actor===synchronActor?watchPreference.enabled:watchAddonEnabled(synchronActor))
  function changeWatchAddon(enabled){if(!synchronActor)return;setWatchPreferenceError('');if(!saveWatchAddon(synchronActor,enabled)){setWatchPreferenceError('Valet kunne ikkje lagrast på denne eininga.');return}setWatchPreference({actor:synchronActor,enabled});setDualPresence(null);setDualLocalOnly(null)}
  // Stable per account: changing identity or losing approval closes the live route.
  const synchronRuntime=useMemo(()=>{
    if(tabletLab||labMode||passwordRecovery||invitationPending)return null
    if(injectedSynchronRuntime!==undefined)return injectedSynchronRuntime
    return createConfiguredSynchronRuntime({
      enabled:import.meta.env.VITE_GG_SYNCHRON_ENABLED,
      resultSavingEnabled:import.meta.env.VITE_GG_SYNCHRON_RESULT_SAVING_ENABLED,
      project:import.meta.env.VITE_SUPABASE_URL,client:supabase,
      actorId:synchronActor,profile,profileReady,authReady,tabletLab
    })
  },[injectedSynchronRuntime,tabletLab,labMode,passwordRecovery,invitationPending,synchronActor,profile?.id,profile?.active,profile?.membership_status,profileReady,authReady])
  const synchronContext=useRef(null)
  const ownedSynchron=synchronOwnedEntry(synchronEntry,synchronActor,synchronRuntime)
  const remotePresence=ownedSynchron?synchronPresence(synchronEntry,synchronSnapshot):null
  const remoteLocked=!!remotePresence?.locked
  const discoveryStatus=labMode?'disabled':synchronDiscoveryStatus(discoveryRecord,synchronActor,synchronRuntime)
  const discoveryBlocked=discoveryStatus==='pending'||discoveryStatus==='error'
  const localOnly=synchronLocalFallback(localFallback,synchronActor,synchronRuntime,discoveryStatus,remotePresence)
  const localDiscoveryBlocked=discoveryBlocked&&!localOnly
  const trainingLaunchLocked=remoteLocked||localDiscoveryBlocked
  const localWorkoutDraft=synchronActor?restoreWorkoutDraft(synchronActor):null
  const localSessionOpen=!!timerSnapshot.sessionOpen||!!localWorkoutDraft
  const localResultResume=resultReviewEntry(synchronActor,timerSnapshot,localWorkoutDraft)
  const officeAllowed=profileReady&&!discoveryBlocked&&werkstattEntryAllowed(profile,synchronActor,{labMode,localSessionOpen,remoteLocked})
  const officeMode=officeAllowed&&officeRequested&&!labMode
  const dualEligible=!launchWodIntent?.linkedResult&&watchAddonEligible({enabled:watchAddon,manual:quickManualEntry,retrospective:launchRetrospective,groupResult:launchClassResult,resultEntryOpen:timerSnapshot.manualEntryOpen})&&!!synchronActor&&import.meta.env.VITE_GG_WATCH_ENABLED==='true'&&import.meta.env.VITE_GG_DUALWERK_ENABLED==='true'&&active==='trening'&&!localSessionOpen&&!trainingLaunchLocked&&!ownedSynchron&&!officeMode&&!labMode&&dualLocalOnly!==synchronActor
  const dualGate=dualwerkBlocksLocal({eligible:dualEligible,actor:synchronActor,presence:dualPresence})
  useEffect(()=>{if(active!=='trening'){setDualPresence(null);setDualLocalOnly(null)}},[active,synchronActor])
  useEffect(()=>{if(dualEligible&&dualPresence?.memberId===synchronActor&&dualPresence.state==='active'){setLaunchWodId(null);setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setLaunchClassSessionId(null);setLaunchClassResult(false);setQuickStart(false);setQuickManualEntry(false);setSkillLaunch(null)}},[dualEligible,dualPresence?.memberId,dualPresence?.state,synchronActor])
  const officeDesktop=officeMode&&deviceProfile.width>=1000
  const simpleMode=storedSimpleMode&&!officeMode
  synchronContext.current={actor:synchronActor,runtime:synchronRuntime,localSessionOpen,active,entry:ownedSynchron?synchronEntry:null,presence:remotePresence,discoveryBlocked}
  useEffect(()=>{setSynchronEntry(null);setSynchronSnapshot(null);setSynchronNotice('');setDiscoveryRecord(null);setLocalFallback(null)},[synchronActor,synchronRuntime])
  const discoveryEligible=!labMode&&profileReady&&profile?.id===synchronActor&&getMembershipGate(profile)==='approved'&&synchronRuntime?.actorId===synchronActor&&typeof synchronRuntime?.discover==='function'
  useEffect(()=>{
    if(!discoveryEligible)return
    let live=true
    const actor=synchronActor,runtime=synchronRuntime
    setDiscoveryRecord({actor,runtime,status:'pending'})
    startupDeadline(()=>runtime.discover()).then(result=>{
      const ctx=synchronContext.current
      if(!live||ctx.actor!==actor||ctx.runtime!==runtime)return
      const decision=synchronRecoveryDecision(result,{actor,runtime})
      if(decision.status==='ready'&&decision.entry&&!ctx.entry){
        setSynchronEntry(decision.entry);setSynchronSnapshot(decision.snapshot)
        if(!ctx.localSessionOpen){setNavigationStack([]);setActive('synchron-session')}
        else setSynchronNotice('Ei fellesøkt er open. Fullfør den lokale økta før du går tilbake til fellesøkta.')
      }
      setDiscoveryRecord({actor,runtime,status:decision.status})
    }).catch(()=>{if(live)setDiscoveryRecord({actor,runtime,status:'error'})})
    return()=>{live=false}
  },[discoveryEligible,synchronActor,synchronRuntime,discoveryAttempt])
  function retrySynchronDiscovery(){setLocalFallback(null);setDiscoveryAttempt(x=>x+1)}
  const handleSynchronSnapshot=useCallback((snapshot,origin)=>setSynchronSnapshot(old=>acceptSynchronSnapshot(old,synchronContext.current?.entry,{...origin,snapshot})),[])
  useEffect(()=>{
    if(!trainingLaunchLocked)return
    // Discard only launch intents, never actual local workout drafts.
    setLaunchWodId(null);setLaunchClassSessionId(null);setLaunchClassResult(false);setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setQuickStart(false);setQuickManualEntry(false);setSkillLaunch(null)
    if(remoteLocked&&active==='trening'&&!localSessionOpen)setActive('synchron-session')
  },[remoteLocked,trainingLaunchLocked,active,localSessionOpen])
  useEffect(()=>{if(active==='trening')setTrainingVisited(true)},[active])
  useEffect(()=>{if(session?.user?.id&&restoreWorkoutDraft(session.user.id))setTrainingVisited(true)},[session?.user?.id])
  function clearOfficeState(){setTabletOpen(false);setTabletWod(null);setOfficeRequested(false);setOfficeOpened(false);setOfficeBuilder(false);setOfficeLibraryWod(null)}
  function openOffice(){if(!officeAllowed||labMode)return;setOfficeRequested(true);setOfficeOpened(true);const url=new URL(window.location.href);url.searchParams.set('office','1');window.history.replaceState(window.history.state,'',url);navigateRoot('office')}
  function exitOffice(){clearOfficeState();const url=new URL(window.location.href);if(url.searchParams.has('office')){url.searchParams.delete('office');window.history.replaceState(window.history.state,'',url)}navigateRoot('oversikt')}
  useEffect(()=>{if(priorOfficeActor.current&&priorOfficeActor.current!==synchronActor){clearOfficeState();const url=new URL(window.location.href);url.searchParams.delete('office');window.history.replaceState(window.history.state,'',url)}priorOfficeActor.current=synchronActor},[synchronActor])
  useEffect(()=>{if(!officeMode){setTabletOpen(false);setTabletWod(null);if(active==='office')navigateRoot('oversikt');return}if(!officeOpened&&simpleModeReady){setOfficeOpened(true);navigateRoot('office')}},[officeMode,officeOpened,simpleModeReady,active])
    useEffect(()=>{if(!labMode)return;const receive=e=>setLabPending(e.detail==='plan'?'plan':'wod');window.addEventListener('gg-tablet-lab-content',receive);const queued=document.documentElement.dataset.ggLabContent;if(queued)setLabPending(queued);if(window.parent!==window)window.parent.postMessage({channel:LAB_CHANNEL,type:'ready'},location.origin);return()=>window.removeEventListener('gg-tablet-lab-content',receive)},[labMode])
  useEffect(()=>{if(labMode&&labPending&&simpleModeReady&&profile?.id&&!timerSnapshot.sessionOpen){setLabRevision(x=>x+1);if(labPending==='plan'){setFocusWodId(null);navigateRoot('mi-trening')}else{setFocusWodId(LAB_WOD_ID);navigateRoot('wod')}setLabPending('')}},[labMode,labPending,simpleModeReady,profile?.id,timerSnapshot.sessionOpen])
  function previewTablet(wod){if(!officeDesktop)return;setTabletWod(wod);setTabletOpen(true)}
  const scrollTrail=useRef([])
  const returnPoint=useRef(null)
  useEffect(()=>{
    const point=returnPoint.current
    returnPoint.current=null
    if(!point||point.route!==active||point.owner!==session?.user?.id)return
    const main=document.querySelector('main.main')
    if(!main)return
    const restore=()=>{main.scrollTop=point.inner;window.scrollTo(0,point.outer)}
    const observer=new ResizeObserver(restore)
    observer.observe(main)
    const changes=new MutationObserver(restore)
    changes.observe(main,{childList:true,subtree:true})
    const events=['pointerdown','wheel','touchstart','keydown']
    const stop=()=>{observer.disconnect();changes.disconnect();clearTimeout(timeout);events.forEach(k=>window.removeEventListener(k,stop,true))}
    const timeout=setTimeout(stop,2200)
    events.forEach(k=>window.addEventListener(k,stop,true))
    restore()
    return stop
  },[active,session?.user?.id])
  function navigateTo(next){next=synchronNavigation(next,synchronContext.current?.presence);if(!next||next===active)return;scrollTrail.current=[...scrollTrail.current,{owner:session?.user?.id,route:active,outer:window.scrollY,inner:document.querySelector('main.main')?.scrollTop||0}].slice(-12);setNavigationStack(stack=>[...stack,active].slice(-12));setActive(next)}
  function cancelSynchronOpening(origin){
    const ctx=synchronContext.current
    if(!canCancelSynchronOpening(ctx.entry,ctx.presence,origin))return
    setSynchronEntry(null);setSynchronSnapshot(null);setSynchronNotice('')
    // Do not use the old remote-lock redirect when explicitly leaving a
    // read-only lookup. Keep any actual local workout untouched.
    setNavigationStack([]);setActive('oversikt')
  }
  function enterSynchron(href){
    const ctx=synchronContext.current,issue=synchronRouteIssue(ctx.runtime,ctx.actor,{localSessionOpen:ctx.localSessionOpen})
    if(ctx.discoveryBlocked){setSynchronNotice('Kontrollerer aktiv fellesøkt. Prøv igjen.');return false}
    if(issue||!parseSynchronInvitation(href)){setSynchronNotice(issue||'Ugyldig invitasjon.');return false}
    if(synchronEntryConflict(ctx.entry,ctx.presence,href)){setSynchronNotice('Du har allereie ei fellesøkt open.');navigateTo('synchron-session');return false}
    setSynchronNotice('');if(ctx.entry?.href!==href){setSynchronSnapshot(null);setSynchronEntry({actor:ctx.actor,href,runtime:ctx.runtime})}navigateTo('synchron-session');return true
  }
  async function prepareSynchron(request){
    const ctx=synchronContext.current,issue=synchronRouteIssue(ctx.runtime,ctx.actor,{localSessionOpen:ctx.localSessionOpen})
    if(ctx.discoveryBlocked)return {issue:'Aktiv fellesøkt er ikkje kontrollert. Prøv igjen.'}
    if(issue||ctx.presence?.locked)return {issue:issue||'Du har allereie ei fellesøkt open.'}
    const result=await ctx.runtime.create(request)
    const latest=synchronContext.current
    if(latest.actor!==ctx.actor||latest.runtime!==ctx.runtime)return {issue:'Innlogginga er endra.'}
    if(result.sessionId&&['pt-studio','wod'].includes(latest.active))enterSynchron('synchron-session:'+result.sessionId)
    return result
  }
  const [noticeAssignment,setNoticeAssignment]=useState(()=>new URL(location.href).searchParams.get('ggWod'))
  useEffect(()=>{
    if(!navigator.serviceWorker)return
    const receive=e=>{if(e.data?.type==='gg-wod-assignment')setNoticeAssignment(e.data.id)}
    navigator.serviceWorker.addEventListener('message',receive)
    return ()=>navigator.serviceWorker.removeEventListener('message',receive)
  },[])
  useEffect(()=>{
    if(!noticeAssignment||labMode||!profileReady||!simpleModeReady||profile?.id!==session?.user?.id||!profile?.id||getMembershipGate(profile)!=='approved'||discoveryStatus==='pending')return
    let live=true
    const url=new URL(location.href)
    if(url.searchParams.has('ggWod')){url.searchParams.delete('ggWod');history.replaceState(history.state,'',url)}
    async function openAssigned(){
      if(!/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(noticeAssignment)){setNoticeAssignment(null);return}
      if(trainingLaunchLocked||localSessionOpen||officeMode||dualGate){
        setNoticeAssignment(null);window.alert('Opna varselet igjen etter at du har avslutta aktiv økt eller gått tilbake til treningsmodus.');return
      }
      const {data,error}=await supabase.from('pt_wod_assignments').select('id,wod_id').eq('id',noticeAssignment).eq('member_id',profile.id).in('status',['assigned','in_progress']).maybeSingle()
      if(!live)return
      setNoticeAssignment(null)
      if(error||!data?.wod_id){window.alert(error?'Kunne ikkje henta økta. Prøv igjen frå innboksen.':'Økta er ikkje lenger tildelt denne kontoen.');return}
      setQuickManualEntry(false);setQuickStart(false);setSkillLaunch(null)
      setLaunchClassSessionId(null);setLaunchClassResult(false);setLaunchProgramSessionId(null)
      setLaunchAssignmentId(data.id);setLaunchWodId(data.wod_id);navigateTo('trening')
      void supabase.from('notifications').update({is_read:true}).eq('recipient_id',profile.id).eq('href','wod-assignment:'+data.id).then(()=>{})
    }
    void openAssigned()
    return ()=>{live=false}
  },[noticeAssignment,profileReady,simpleModeReady,profile?.id,session?.user?.id,discoveryStatus,trainingLaunchLocked,localSessionOpen,officeMode,dualGate,labMode])
  function handleNotificationNavigate(item){
    if(item.href?.startsWith('wod-assignment:')){setNoticeAssignment(item.href.slice('wod-assignment:'.length));return}
    const href=item.href||''
    if(href.startsWith('pt-')||item.category==='pt'||href.startsWith('group-class:')||href.startsWith('booking:'))clearPTDeepLink()
    if(href.startsWith('synchron-session:')){enterSynchron(href);return}
    if(href==='admin-maintenance'&&profile.role==='admin'){setAdminInitialTab('drift');setAdminFocusToken(value=>value+1);navigateTo('admin')}
    else if(href.startsWith('pt-service-request:')&&isStaff(profile)){
      setFocusPTServiceRequest({id:href.slice('pt-service-request:'.length),openedAt:Date.now()})
      setFocusPTRequestId(null);setFocusPTPanel(null);setPTStudioWorkspace('studio');setPTStudioInitialTab('administrasjon');navigateTo('pt-studio')
    }
    else if(href.startsWith('pt-request:')){setFocusPTRequestId(href.slice(11));setFocusPTPanel('forespurnader');setPTStudioWorkspace('studio');setPTStudioInitialTab('pt-timar');navigateTo('pt-studio')}
    else if(href.startsWith('pt-checkin:')){setFocusPTRequestId(null);setFocusPTClientId(href.slice(11));setFocusPTPanel(null);setPTStudioWorkspace('studio');setPTStudioInitialTab('status');navigateTo('pt-studio')}
    else if(href==='pt-intake-start'){setFocusPTRequestId(null);setPTStudioWorkspace('studio');setPTStudioInitialTab('ny-kartlegging');navigateTo('pt-studio')}
     else if(href.startsWith('pt-intake:')){setFocusPTRequestId(null);setFocusPTClientId(href.slice(10));setFocusPTPanel(null);setPTStudioWorkspace('studio');setPTStudioInitialTab('kartlegging');navigateTo('pt-studio')}
    else if(href.startsWith('pt-client:')){const targetTab=item.title==='PT-status mottatt'?'status':item.title==='Ny PT-innmelding'?'kartlegging':'pt-timar';setFocusPTClientId(href.slice(10));setFocusPTPanel(targetTab==='pt-timar'?'dialog':null);setPTStudioWorkspace('studio');setPTStudioInitialTab(targetTab);navigateTo('pt-studio')}
    else if(href.startsWith('group-class:')){setFocusGroupClassId(href.slice(12));if(isStaff(profile)){setPTStudioWorkspace('groups');setPTStudioInitialTab('oversikt');navigateTo('pt-studio')}else{setScheduleTab('booking');navigateTo('timeplan')}}
    else if(href.startsWith('coffee-review:')){setFocusCoffeeReviewId(href.slice(14));navigateTo('kaffi')}
    else if(href.startsWith('booking:')){if(isStaff(profile)){setPTStudioWorkspace('groups');navigateTo('pt-studio')}else{setScheduleTab('booking');navigateTo('timeplan')}}
    else if(href==='pt-studio'){setPTStudioWorkspace('studio');setPTStudioInitialTab(isStaff(profile)||isPTCoach?'pt-timar':item.title==='Svar på PT-førespurnaden'?'forespurnader':'meldingar');setFocusPTPanel(null);navigateTo('pt-studio')}
    else if(href==='pt-info'){setPTStudioWorkspace('studio');setPTStudioInitialTab('meldingar');setFocusPTPanel(null);navigateTo('pt-studio')}
    else if(item.category==='pt'){setFocusPTRequestId(null);setFocusPTPanel(null);setPTStudioWorkspace('studio');setPTStudioInitialTab(isPTCoach?'oversikt':isStaff(profile)?'pt-timar':'meldingar');navigateTo('pt-studio')}
    else if(href)navigateTo(({booking:'timeplan','/timeplan':'timeplan',pt:'timeplan','mi-trening':'mi-trening','wod-studio':'wod','wod-library':'wod'}[href]||href))
  }
  function navigateRoot(next){scrollTrail.current=[];returnPoint.current=null;setNavigationStack([]);setActive(synchronNavigation(next,synchronContext.current?.presence))}
  function clearPTDeepLink(){setFocusPTSessionId(null);setFocusPTRequestId(null);setFocusPTServiceRequest(null);setFocusPTClientId(null);setFocusPTPanel(null);setFocusGroupClassId(null)}
  function preparePTEntry(tab){const previous=ptNavigationContext.current;ptNavigationContext.current=tab==='oversikt'&&previous?.owner===profile.id?{owner:profile.id,lastClientId:previous.clientId||previous.lastClientId||''}:null;clearPTDeepLink();setPTStudioWorkspace('studio');setPTStudioInitialTab(tab)}
  function handleSectionNavigate(id){setHelpTopic(null);if(id==='mi-historikk')setLogRootRevision(value=>value+1);if(id===active){if(id==='admin'&&profile.role==='admin'){setAdminInitialTab('drift');setAdminFocusToken(value=>value+1)}return}if(id==='trening'||id==='wod'){setFocusWodId(null);setHomeWodEntry(null)}if(id==='pt-studio'){preparePTEntry(isStaff(profile)||isPTCoach?'oversikt':'tenester')}if(id==='timeplan')setScheduleTab('mine');if(id==='admin'){setAdminInitialTab(profile.role==='admin'?'drift':'oversikt');setAdminFocusToken(value=>value+1)}navigateRoot(id)}
  function openPTClientWorkspace(){preparePTEntry('oversikt');navigateTo('pt-studio')}
  function navigateBack(fallback='oversikt'){returnPoint.current=scrollTrail.current.pop();const previous=navigationStack[navigationStack.length-1]||fallback;setNavigationStack(stack=>stack.slice(0,-1));setActive(synchronNavigation(previous,synchronContext.current?.presence))}
  backAction.current=()=>{
    if(quickMenu){setQuickMenu(false);return}
    const dialogs=[...document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"],[role="alertdialog"][aria-modal="true"]')].filter(el=>el.getClientRects().length&&getComputedStyle(el).visibility!=='hidden'&&getComputedStyle(el).display!=='none')
    const top=topDialog(dialogs)
    if(top){
      if(top.matches('.gg-select-sheet')){top.querySelector('.gg-select-close')?.click();return}
      if(top.matches('.gg-class-board,.gg-medal')){top.querySelector('button')?.click();return}
      if(top.classList.contains('workout-detail-dialog')){window.dispatchEvent(new Event('gg:workout-back',{cancelable:true}));return}
      const close=[...top.querySelectorAll('button:not([disabled])')].find(b=>/^(lukk|avbryt|close|cancel)(\s*[×✕])?$/i.test((b.getAttribute('aria-label')||b.textContent||'').trim()))||[...top.querySelectorAll('button:not([disabled])')].find(b=>/^(←\s*)?tilbake$/i.test((b.getAttribute('aria-label')||b.textContent||'').trim()))
      if(close){close.click();return}
      // Do not leave an active result/confirmation dialog with the system Back button.
      return
    }
    if(infotainmentActive){try{sessionStorage.removeItem('garasjegym:infotainment-active')}catch{}setInfotainmentActive(false);return}
    if(selectedWorkout){window.dispatchEvent(new Event('gg:workout-back',{cancelable:true}));return}
    if(active==='trening'&&timerSnapshot.sessionOpen){navigateRoot('oversikt');return}
    if(!window.dispatchEvent(new Event('gg:page-back',{cancelable:true})))return
    if(navigationStack.length||active!=='oversikt'){navigateBack('oversikt');return}
    setQuickMenu(true)
  }
  useEffect(()=>{
    if(!session?.user?.id)return
    allowNativeExit.current=false
    const key='ggBackGuard'
    try{if(!window.history.state?.[key])window.history.pushState({...window.history.state,[key]:true},'')}catch{return}
    const onPop=()=>{if(allowNativeExit.current)return;try{if(!window.history.state?.[key])window.history.pushState({...window.history.state,[key]:true},'')}catch{}backAction.current?.()}
    window.addEventListener('popstate',onPop)
    return()=>window.removeEventListener('popstate',onPop)
  },[session?.user?.id])
  function exitFromRoot(){if(timerSnapshot.sessionOpen||remoteLocked)return;setQuickMenu(false);allowNativeExit.current=true;window.history.back()}
  function openHelp(topic='navigation'){setHelpTopic(topic);navigateTo('profil')}
  function logLinkedResult(wodId,assignmentId=null,program=null,classId=null,startedAt=null){
    if(!wodId||trainingLaunchLocked||localSessionOpen){navigateTo('trening');return}
    if(!assignmentId&&!program&&!classId){openRetrospective(wodId);return}
    setQuickManualEntry(false);setQuickStart(false);setSkillLaunch(null)
    setLaunchWodId({wodId,linkedResult:!classId,classStartedAt:startedAt})
    setLaunchAssignmentId(assignmentId);setLaunchProgramSessionId(program?.id||null)
    setLaunchProgramSessionTitle(program?.title||'')
    setLaunchClassSessionId(classId)
    if(classId)setLaunchClassResult(true)
    else setLaunchClassResult(false)
    setDualLocalOnly(synchronActor);navigateTo('trening')
  }
  function openRetrospective(wodId=null){
    if(trainingLaunchLocked){navigateTo('trening');return}
    // Explicit result intent must never be consumed as a timer launch or a PT/class assignment.
    setLaunchWodId(wodId?{wodId,retrospective:true}:null)
    setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('')
    setLaunchClassSessionId(null);setLaunchClassResult(false);setQuickStart(false);setSkillLaunch(null)
    setQuickManualEntry(!wodId);setDualLocalOnly(synchronActor);navigateTo('trening')
  }
  function openFromHelp(target){
    setHelpTopic(null)
    if(target==='free'){setQuickStart(true);navigateTo('trening')}
    else if(target==='manual'){openRetrospective()}
    else if(target==='workout')navigateTo('trening')
    else if(target==='wod')navigateTo('wod')
    else if(target==='plan')openMyTraining()
    else if(target==='group'){setScheduleTab('booking');navigateTo('timeplan')}
    else if(target==='pt'){preparePTEntry(isPTCoach?'oversikt':'tenester');navigateTo('pt-studio')}
    else if(target==='pt-admin'){preparePTEntry('administrasjon');navigateTo('pt-studio')}
    else if(target==='maintenance'&&profile.role==='admin'){setAdminInitialTab('drift');setAdminFocusToken(value=>value+1);navigateTo('admin')}
    else if(target==='coffee')navigateTo('kaffi')
    else if(target==='community')navigateTo('fellesskap')
    else if(target==='history')navigateTo('mi-historikk')
    else if(target==='pr')navigateTo('pr-senter')
    else if(target==='music')navigateTo('musikk')
    else if(target==='admin'&&isStaff(profile))navigateTo('admin')
    else if(target==='profile')navigateTo('profil')
    else navigateTo('oversikt')
  }
  useEffect(()=>{const sync=()=>setAppFullscreen(Boolean(document.fullscreenElement));document.addEventListener('fullscreenchange',sync);return()=>document.removeEventListener('fullscreenchange',sync)},[])
  useEffect(()=>{
    let live=true
    setSimpleModeReady(false)
    setSimpleMode(false)
    setSimpleModeError('')
    if(!session?.user?.id||!profile?.role)return()=>{live=false}
    if(profile.role==='admin'){setSimpleModeReady(true);return()=>{live=false}}
    supabase.from('member_preferences').select('super_simple_mode,preferred_display_mode').eq('user_id',session.user.id).maybeSingle().then(({data,error})=>{
      if(!live)return
      if(error){setSimpleMode(profile.role==='member');setSimpleModeError('Kunne ikkje lesa visningsvalet: '+error.message)}
      else setSimpleMode(resolveSimpleMode(profile.role,data))
      setSimpleModeReady(true)
    })
    return()=>{live=false}
  },[session?.user?.id,profile?.role])
  useEffect(()=>{
    if(simpleMode&&!['oversikt','trening','timeplan','mi-trening','mi-side','profil','mi-historikk','mi-veka','mi-utvikling','pr-senter','mi-progresjon','wod','pt-studio','kaffi','fellesskap','musikk'].includes(active)){setNavigationStack([]);setActive('oversikt')}
  },[simpleMode,active])
  useEffect(()=>{
    let live=true
    setIsPTCoach(false)
    if(!session?.user?.id||profile?.id!==session.user.id||!profile.active||profile.membership_status!=='approved'||isStaff(profile))return()=>{live=false}
    supabase.from('pt_coaches').select('id').eq('user_id',session.user.id).eq('is_active',true).maybeSingle().then(({data,error})=>{
      if(live&&!error)setIsPTCoach(Boolean(data?.id))
    })
    return()=>{live=false}
  },[session?.user?.id,profile?.id,profile?.active,profile?.membership_status,profile?.role])
  useEffect(()=>{
    if(!session?.user?.id)return
    let live=true,request=0,requestedDay=''
    async function loadDaily(){
      const today=osloDate(),seq=++request
      requestedDay=today
      setDailyWod(old=>old?.scheduled_date===today?old:null)
      try{
        const {data,error}=await supabase.from('wod_daily_schedules').select('wod_id,scheduled_date,wods(id,name,format,duration_minutes,movements,notes,timer_settings)').eq('scheduled_date',today).is('target_class_id',null).eq('is_published',true).maybeSingle()
        if(!live||seq!==request||today!==osloDate())return
        setDailyWod(!error&&data?.scheduled_date===today&&data?.wods?{...data.wods,scheduled_date:today}:null)
      }catch{
        if(live&&seq===request&&today===osloDate())setDailyWod(null)
      }
    }
    const onVisible=()=>{if(document.visibilityState==='visible'&&requestedDay!==osloDate())loadDaily()}
    loadDaily()
    const timer=setInterval(loadDaily,60000)
    document.addEventListener('visibilitychange',onVisible)
    return()=>{live=false;clearInterval(timer);document.removeEventListener('visibilitychange',onVisible)}
  },[session?.user?.id])
  useEffect(()=>{
    const memberId=session?.user?.id
    if(!memberId)return
    let live=true
    const refresh=async()=>{
      const {data:pref}=await supabase.from('member_preferences').select('last_seen_pt_wod_at').eq('user_id',memberId).maybeSingle()
      let query=supabase.from('pt_wod_assignments').select('id',{count:'exact',head:true}).eq('member_id',memberId).in('status',['assigned','in_progress'])
      if(pref?.last_seen_pt_wod_at)query=query.gt('created_at',pref.last_seen_pt_wod_at)
      const {count,error}=await query
      if(live&&!error)setNewPtWodCount(count||0)
    }
    refresh()
    const channel=supabase.channel('member-pt-wod-indicator-'+memberId).on('postgres_changes',{event:'*',schema:'public',table:'pt_wod_assignments',filter:'member_id=eq.'+memberId},refresh).subscribe()
    const timer=setInterval(refresh,60000)
    return()=>{live=false;clearInterval(timer);supabase.removeChannel(channel)}
  },[session?.user?.id])
  async function openMyTraining(){
    const now=new Date().toISOString()
    const {data,error}=await supabase.from('member_preferences').update({last_seen_pt_wod_at:now}).eq('user_id',session.user.id).select('user_id')
    if(!error&&!data?.length)await supabase.from('member_preferences').upsert({...displayModePreference(session.user.id,simpleMode),last_seen_pt_wod_at:now},{onConflict:'user_id'})
    setNewPtWodCount(0)
    navigateTo('mi-trening')
  }
  async function changeSimpleMode(value){if(profile?.role==='admin'||displayModeLock.current||!session?.user?.id)return;displayModeLock.current=true;const previous=storedSimpleMode;setSimpleMode(value);setSimpleModeError('');setSimpleModeSaving(true);try{const {error}=await supabase.from('member_preferences').upsert(displayModePreference(session.user.id,value),{onConflict:'user_id'});if(error)throw error;setSimpleModeError('Valet er lagra.')}catch(error){setSimpleMode(previous);setSimpleModeError('Kunne ikkje lagra valet: '+(error.message||'Ukjend feil'))}finally{displayModeLock.current=false;setSimpleModeSaving(false)}}
  async function toggleAppFullscreen(){setFullscreenNotice('');try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{setFullscreenNotice('Fullskjerm er ikkje tilgjengeleg i denne nettlesaren.')}}
  async function openWorkout(log,returnToCard) {
    if(typeof returnToCard==='function')workoutReturn.current={memberId:session.user.id,callback:returnToCard}
    if (!log?.id) { setSelectedWorkout(log); return }
    setSelectedWorkout({...log,exercises:null,detailLoading:true,detailError:''})
    try {
      const [logResult,exerciseResult]=await Promise.all([
        supabase.from('workout_logs').select('id,member_id,updated_at,title,source_wod_id,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,note,result_data').eq('id',log.id).eq('member_id',session.user.id).single(),
        supabase.from('workout_exercises').select('id,exercise_name,source_text,sort_order,workout_sets(id,set_number,reps,load_kg,height_cm,time_text,time_seconds)').eq('workout_log_id',log.id).order('sort_order',{ascending:true})
      ])
      if(logResult.error||exerciseResult.error)throw logResult.error||exerciseResult.error
      setSelectedWorkout(current=>current?.id===log.id?{...current,...logResult.data,exercises:exerciseResult.data||[],detailLoading:false}:current)
    } catch(error) {
      setSelectedWorkout(current=>current?.id===log.id?{...current,exercises:[],detailLoading:false,detailError:error.message||'Kunne ikkje henta øvingsdetaljane.'}:current)
    }
  }
  function closeWorkout(){setSelectedWorkout(null);const previous=workoutReturn.current;workoutReturn.current=null;if(previous?.memberId===session.user.id)previous.callback()}
  async function handleWorkoutSaved(updated){
    setWorkoutRevision(value=>value+1)
    await openWorkout({...selectedWorkout,...updated})
  }

  useEffect(() => {
    if (!supabase) return
    let live=true, eventRevision=0
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!live || event==='INITIAL_SESSION') return
      if(event==='SIGNED_OUT'&&navigator.serviceWorker){
        void navigator.serviceWorker.getRegistration('/Garasjegym/').then(r=>r?.pushManager?.getSubscription()).then(s=>s?.unsubscribe()).catch(()=>{})
      }
      eventRevision++
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true)
      setStartupError('')
      setSession(nextSession)
      setAuthReady(true)
    })
    const revision=eventRevision
    startupDeadline(()=>supabase.auth.getSession()).then(({data,error})=>{
      if(!live||revision!==eventRevision)return
      if(error)throw error
      setSession(data?.session||null)
      setStartupError('')
      setAuthReady(true)
    }).catch(()=>{
      if(!live||revision!==eventRevision)return
      setStartupError('Kunne ikkje kopla til GarasjeGym. Kontroller nettet og prøv igjen.')
    })
    return ()=>{live=false;subscription.unsubscribe()}
  }, [])

  useEffect(() => {
    let cancelled = false
    async function loadProfile() {
      if (!session?.user?.id) {
        setProfile(null)
        setProfileError('')
        setProfileReady(true)
        return
      }
      setProfileReady(false)
      setProfile(null)
      setProfileError('')
      try{
        const result=await startupDeadline(()=>fetchMemberProfile(session.user.id))
        if(cancelled)return
        setProfile(result.profile?.id===session.user.id?result.profile:null)
        setProfileError(result.error?.message||(!result.profile?'Medlemsprofilen kunne ikkje hentast.':''))
      }catch{
        if(cancelled)return
        setProfile(null)
        setProfileError('Kunne ikkje kopla til medlemsdatabasen. Prøv igjen.')
      }
      if(!cancelled)setProfileReady(true)
    }
    loadProfile()
    return () => { cancelled = true }
  }, [session?.user?.id])

  if (!isSupabaseConfigured) {
    return <LoadingScreen text="Supabase er ikkje konfigurert. Legg inn VITE_SUPABASE_URL og VITE_SUPABASE_PUBLISHABLE_KEY i v2/.env.local." />
  }
  if (startupError) return <main className="auth-shell"><div className="auth-card"><h1>Får ikkje kontakt</h1><p className="auth-intro" role="alert">{startupError}</p><button type="button" className="primary-button" onClick={()=>window.location.reload()}>Prøv igjen</button><p className="auth-footnote">Lagra treningskladdar blir ikkje sletta.</p></div></main>
  if (!authReady) return <LoadingScreen text="Koplar til GarasjeGym …" />
  if (passwordRecovery) return <AuthScreen key="recovery" recovery onRecoveryComplete={() => setPasswordRecovery(false)} />
  if (invitationPending && session) return <AuthScreen key="invitation" invitation onInvitationComplete={()=>{clearInviteLanding(window);setInvitationPending(false)}} />
  if (invitationPending && !session) return <main className="auth-shell"><div className="auth-card"><div className="eyebrow"><ShieldCheck size={14}/> INVITASJON</div><h1>Lenkja er <em>ikkje gyldig.</em></h1><p className="auth-intro">Opne invitasjonslenkja direkte frå e-posten. Dersom ho er brukt eller utgått, må du be administrator om ei ny invitasjon.</p><button type="button" className="primary-button" onClick={()=>{clearInviteLanding(window);setInvitationPending(false)}}>Til innlogging</button></div></main>
  if (!session) return <AuthScreen />
  if (!profileReady||profile&&profile.id!==session.user.id) return <LoadingScreen text="Hentar medlemsprofil …" />

  if (profileError || !profile) {
    return (
      <main className="auth-shell"><div className="auth-card">
        <div className="eyebrow"><ShieldCheck size={14} /> MEDLEMSPROFIL</div>
        <h1>Profilen <em>manglar.</em></h1>
        <p className="auth-intro" role="alert">Medlemsprofilen kunne ikkje hentast. {profileError}</p>
        <button type="button" className="primary-button" onClick={()=>window.location.reload()}>Prøv igjen</button>
        <button className="secondary-button" onClick={() => supabase.auth.signOut()}>Logg ut</button>
      </div></main>
    )
  }
  if (getMembershipGate(profile) === 'pending') {
    return (
      <main className="auth-shell"><div className="auth-card">
        <div className="eyebrow"><ShieldCheck size={14} /> MEDLEMSKAP · VENTAR</div>
        <h1>Søknaden er <em>motteken.</em></h1>
        <p className="auth-intro">Medlemskapet ditt ventar på godkjenning frå ein administrator. Du får tilgang til GarasjeGym når søknaden er godkjend.</p>
        <p className="auth-footnote">Du kan logga ut no og logga inn igjen seinare for å sjå om tilgangen er opna.</p>
        <button className="primary-button" onClick={() => supabase.auth.signOut()}>Logg ut</button>
      </div></main>
    )
  }
  if (getMembershipGate(profile) === 'denied') {
    return (
      <main className="auth-shell"><div className="auth-card">
        <div className="eyebrow"><ShieldCheck size={14} /> MEDLEMSKAP</div>
        <h1>Kontoen har <em>ikkje tilgang.</em></h1>
        <p className="auth-intro">Ta kontakt med ein administrator i GarasjeGym dersom du meiner dette er feil.</p>
        <button className="primary-button" onClick={() => supabase.auth.signOut()}>Logg ut</button>
      </div></main>
    )
  }

  if (!simpleModeReady) return <LoadingScreen text="Hentar medlemsinnstillingar …" />
  if(localDiscoveryBlocked&&!localSessionOpen)return <main className="auth-shell"><div className="auth-card"><h1>Kontrollerer fellesøkt</h1><p role={discoveryStatus==='error'?'alert':'status'}>{discoveryStatus==='error'?'Fellesøktstatus er ukjend. Du kan prøva igjen, eller velja vanleg lokal trening utan SYNCHRON.':'Ser etter ei aktiv fellesøkt …'}</p>{discoveryStatus==='error'&&<><button type="button" className="primary-button" onClick={retrySynchronDiscovery}>Prøv igjen</button>{!remoteLocked&&<button type="button" className="secondary-button" onClick={()=>setLocalFallback({actor:synchronActor,runtime:synchronRuntime})}>Berre lokal trening</button>}</>}</div></main>

  const logSection={...sections[8],id:'mi-historikk',label:'Logg',note:'Treningslogg, rekordar og framgang'}
  const staffNavigation=[sections[0],sections[1],sections[4],sections[2],logSection,sections[3],sections[5],sections[6],sections[7]]
  const memberNavigation=[sections[0],sections[1],sections[2],logSection,{...sections[3],label:'PT',note:'Dine program, mål og kontakt med PT'},sections[5],sections[6],sections[7]]
  const coachNavigation=memberNavigation.map(item=>item.id==='pt-studio'?{...item,label:'PT Studio',note:'Dine tildelte kundar, program og PT-oppfølging'}:item)
  const baseSections = simpleMode ? [] : (isStaff(profile) ? staffNavigation.concat([{id:'admin',label:'Administrasjon',icon:Settings,note:'Medlemmer og drift'}]) : isPTCoach ? coachNavigation : memberNavigation)
  const visibleSections=officeMode?[{id:'office',label:'Werkstatt',icon:MonitorPlay,note:'PC-arbeidsflate'},...baseSections]:baseSections
  const mobileNavItems = [...sections.filter(item=>['oversikt','trening','wod','timeplan','mi-side'].includes(item.id)),{...sections[3],label:isPTCoach?'PT Studio':'PT'},...(isStaff(profile)&&!simpleMode?[{id:'admin',label:'Drift',icon:Settings}]:[])]
  const staffHome=isStaff(profile)
  const referenceHome=!labMode
  const showCoachHome=staffHome||isPTCoach
  const showOwnAppointment=referenceHome&&simpleMode&&!showCoachHome
  const renderHomeDaily=compact=>dailyWod?<DailyWodStrip reference compact={compact} secondary={!compact&&(localSessionOpen||!!ownedSynchron)} wod={dailyWod} date={dailyWod.scheduled_date} onOpen={id=>{setFocusWodId(id);navigateTo('wod')}}/>:null
  const current = visibleSections.find((item) => item.id === active) || sections.find(item=>item.id===active) || sections[0]
  const Icon = current.icon

  return (
    <MusicProvider key={session.user.id+':'+profile.role} memberId={session.user.id} autoLocal={profile.role==='admin'}>
    <div className={officeMode?"app-shell gg-office-shell":simpleMode?"app-shell simple-app-shell":"app-shell"}>
      {!simpleMode&&<aside className="sidebar">
        <div className="brand">
          <div className="brand-mark"><Wrench size={22} /></div>
          <div><strong>GARASJEGYM</strong><span>{RELEASE_NAME}</span></div>
        </div>
        <div className="side-label">HOVUDMENY</div>
        <nav aria-label="Hovudmeny">
          {visibleSections.map(({ id, label, icon: ItemIcon }) => (
            <button
              key={id}
              type="button"
              className={active === id ? 'nav-item selected' : 'nav-item'}
              data-gg-destination={id}
              data-gg-command={active==='oversikt'?homeCommand(id,showCoachHome):undefined}
              aria-label={label}
              aria-current={active === id ? 'page' : undefined}
              title={label}
              onClick={() => handleSectionNavigate(id)}
            >
              <ItemIcon size={18} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-foot"><span className="status-dot" /> {isPTCoach?'PT':isStaff(profile)?'ADMIN':'MEDLEM'} · {profile.role.toUpperCase()}</div>
      </aside>}
      <main className={simpleMode?'main simple-app-main':'main'} data-gg-home-route={active==='oversikt'?'true':undefined}>
        <header className={'topbar'+(active!=='oversikt'&&navigationStack.length>0?' has-route-back':'')}>
          <button type="button" className="mobile-brand gg-quick-brand" onClick={()=>setQuickMenu(true)} aria-label="Opna hurtigmeny" title={'GarasjeGym '+RELEASE_SHORT+' · Hurtigmeny'} aria-haspopup="dialog" aria-expanded={quickMenu} style={{minHeight:44,paddingInline:10,borderRadius:12,border:'1px solid #53626b',background:'#19252d',color:'#fff',fontSize:14,letterSpacing:0}}><span aria-hidden="true" style={{color:'#ffb565',fontSize:18}}>☰</span> Meny</button>
          {active!=='oversikt'&&navigationStack.length>0&&<button type="button" className={simpleMode?'simple-back-button':'route-back-button'} onClick={()=>backAction.current?.()}>← Tilbake</button>}
          <div className="top-meta">
            <span className="member-name">{profile.display_name || session.user.email}</span>{officeDesktop&&<button type="button" className="secondary-button" onClick={()=>setTabletOpen(x=>!x)}>Nettbrett · PiP</button>}{officeAllowed&&!labMode&&deviceProfile.width>=1000&&<button type="button" className="secondary-button" onClick={officeMode?exitOffice:openOffice}>{officeMode?"Vanleg app":"Werkstatt · PC"}</button>}
            <button type="button" className="icon-button" onClick={()=>{setHelpTopic(null);navigateTo('profil')}} aria-label="Innstillingar" title="Innstillingar"><Settings size={20}/></button><Notifications isAdmin={profile.role==='admin'} staff={isStaff(profile)} onNavigate={handleNotificationNavigate} />
            <button type="button" className="icon-button gg-top-utility-toggle" aria-label="Visingsval og konto" title="Visingsval og konto" aria-controls="gg-top-utility" aria-expanded={utilityOpen} onClick={()=>setUtilityOpen(v=>!v)}>···</button>
            <div id="gg-top-utility" className="gg-top-utility" data-open={utilityOpen} onKeyDown={event=>{if(event.key==='Escape'){setUtilityOpen(false);document.querySelector('.gg-top-utility-toggle')?.focus()}}}>
              {isStaff(profile)&&<button className="icon-button" onClick={()=>{setUtilityOpen(false);setInfotainmentActive(true)}} title="Opna infotainment" aria-label="Opna infotainment"><MonitorPlay size={16}/></button>}<button className="icon-button" onClick={()=>{setUtilityOpen(false);toggleAppFullscreen()}} title={appFullscreen?"Avslutt fullskjerm":"Fullskjerm"} aria-label={appFullscreen?"Avslutt fullskjerm":"Fullskjerm"}>{appFullscreen?<Minimize size={16}/>:<Maximize size={16}/>}</button><button className="icon-button" onClick={()=>{setUtilityOpen(false);supabase.auth.signOut()}} title="Logg ut" aria-label="Logg ut"><LogOut size={16} /></button>
            </div>
          </div>
        </header>
        {discoveryBlocked&&(localSessionOpen||localOnly)&&<section className="content-card" role="status">{localOnly?'Lokal trening · SYNCHRON er ikkje tilgjengeleg.':'Fellesøktstatus er ikkje stadfesta. Du kan fullføra den lokale økta.'} {discoveryStatus==='error'&&<button type="button" className="text-button" onClick={retrySynchronDiscovery}>Prøv igjen</button>}</section>}
        {fullscreenNotice&&<section className="content-card" role="status">{fullscreenNotice} <button type="button" className="text-button" onClick={()=>setFullscreenNotice('')}>Lukk</button></section>}
        {synchronNotice&&<section className="content-card" role="status">{synchronNotice} <button type="button" className="text-button" onClick={()=>setSynchronNotice('')}>Lukk</button></section>}
        {active!=='synchron-session'&&ownedSynchron&&!localSessionOpen&&<button type="button" className="ongoing-workout-return" onClick={()=>navigateTo('synchron-session')}><span className="ongoing-workout-status">{remotePresence?.phase==='finished'?'ETTERØKTA':remoteLocked?'FELLESØKT':'INVITASJON'}</span><strong>{synchronSnapshot?.title||'Samspel Live'}</strong><span className="ongoing-workout-action">Tilbake til fellesøkta →</span></button>}
        {active!=='trening'&&localSessionOpen&&<button type="button" className="ongoing-workout-return" onClick={()=>navigateRoot('trening')} aria-label={localResultResume?'Fullfør resultatregistrering':'Tilbake til den pågåande økta'}>
          <span className="ongoing-workout-status"><span aria-hidden="true" className={timerSnapshot.running&&!localResultResume?'ongoing-live-dot is-running':'ongoing-live-dot'}/>{localResultResume?'RESULTATKLADD':timerSnapshot.running?'ØKT PÅGÅR':timerSnapshot.sessionPrepared?'ØKT PAUSA':'ØKT KLAR'}</span>
          <strong>{localResultResume?.title||timerSnapshot.title||'Økta di'}</strong>
          <span className="ongoing-workout-action">{!localResultResume&&timerSnapshot.sessionOpen?String(Math.floor((timerSnapshot.elapsed||0)/60)).padStart(2,'0')+':'+String((timerSnapshot.elapsed||0)%60).padStart(2,'0')+' · ':''}{localResultResume?'Fullfør resultat →':'Tilbake til økta →'}</span>
        </button>}
        {active==='oversikt'&&!referenceHome&&!localSessionOpen&&!ownedSynchron&&<section className="gg-reference-greeting" aria-label="Heim">
          <span aria-hidden="true" className="gg-reference-avatar">{(profile.display_name?.trim().match(/\S+/g)||['G','G']).slice(0,2).map(word=>word[0]).join('')}</span>
          <div><h1>Hei, {profile.display_name?.trim().split(/\s+/).slice(0,2).join(' ')||'der'}!</h1><p>Klar for trening?</p></div>
        </section>}
        {active==='oversikt'&&!referenceHome&&renderHomeDaily(false)}

        {!labMode&&savedSummary?.owner===session.user.id&&savedSummary.id&&!savedSummary.waitingPR&&
          <Suspense fallback={null}><WorkoutMilestone key={session.user.id+':'+savedSummary.id} client={supabase}
            memberId={session.user.id} workoutId={savedSummary.id}
            visible={!selectedWorkout&&!timerSnapshot.running&&['oversikt','trening','mi-historikk'].includes(active)}/></Suspense>}
        {(active==='oversikt'||active==='mi-historikk')&&afterActionMember===session.user.id&&<section className="content-card training-content gg-workout-receipt" aria-label="Etter økta"><header><div><strong role="status">Økta er lagra</strong>{savedSummary?.owner===session.user.id&&<small>{savedSummary.title} · {savedSummary.date}{savedSummary.sets?' · '+savedSummary.sets+' registrerte sett':''}{savedSummary.records?' · '+savedSummary.records+' PR':''}</small>}</div><button type="button" className="text-button" onClick={()=>setAfterActionMember(null)}>Lukk</button></header><div className="gg-receipt-actions"><button type="button" className="primary-button" onClick={()=>{setAfterActionMember(null);navigateRoot('mi-historikk');if(savedSummary?.owner===session.user.id&&savedSummary.id)openWorkout({id:savedSummary.id,title:savedSummary.title,workout_date:savedSummary.workout_date})}}>{savedSummary?.owner===session.user.id&&savedSummary.id?'Sjå øktresultat':'Sjå treningsloggen'}</button><button type="button" className="secondary-button" onClick={()=>{setAfterActionMember(null);navigateRoot('oversikt')}}>Til framsida</button><button type="button" className="text-button" onClick={()=>{setAfterActionMember(null);navigateTo('kaffi')}}><Coffee size={15}/> Kaffi</button></div></section>}
        <Suspense fallback={<section className="content-card training-content" role="status" aria-live="polite"><div className="training-state">Lastar modul …</div></section>}>
        {ownedSynchron&&!localSessionOpen&&<section style={{display:active==='synchron-session'?undefined:'none'}} aria-hidden={active!=='synchron-session'}><SynchronLaunch key={synchronActor+':'+synchronEntry.href} runtime={synchronRuntime} href={synchronEntry.href} onSnapshot={handleSynchronSnapshot} onCancelOpening={cancelSynchronOpening} onBack={()=>navigateBack('oversikt')}/></section>}
        {dualEligible&&<DualwerkView key={session.user.id} memberId={session.user.id} onPresence={handleDualPresence} onLocalOnly={()=>setDualLocalOnly(synchronActor)}/>}
        {!dualGate&&(trainingVisited||active==='trening')&&<section className="content-card training-content workout-entry" style={{display:active==='trening'?undefined:'none'}} aria-hidden={active!=='trening'}>
          <Training key={labMode?session.user.id+':'+labRevision:session.user.id} memberId={session.user.id} visible={active==='trening'} onBackground={()=>navigateRoot('oversikt')} onOpenWodLibrary={()=>{setFocusWodId(null);navigateTo('wod')}} onOpenTrainingPlan={openMyTraining} onOpenSchedule={()=>{setScheduleTab('mine');navigateTo('timeplan')}} onOpenDailyWod={id=>{setFocusWodId(id);navigateTo('wod')}} onOpenHistory={()=>navigateTo('mi-historikk')} onOpenPR={()=>navigateTo('pr-senter')} onVictoryClosed={()=>setSavedSummary(s=>s?{...s,waitingPR:false}:s)} onSaved={({victories=[],summary=null}={})=>{setSavedSummary(summary?{...summary,owner:session.user.id,records:victories.length,waitingPR:victories.length>0}:null);setWorkoutRevision(value=>value+1);setAfterActionMember(session.user.id);if(!victories.length)navigateRoot('mi-historikk')}} onDiscard={()=>navigateBack('oversikt')} onTimerSnapshot={handleTimerSnapshot} quickManualEntry={!trainingLaunchLocked&&quickManualEntry} onQuickManualEntryConsumed={()=>{setDualLocalOnly(synchronActor);setQuickManualEntry(false)}} skillLaunch={trainingLaunchLocked?null:skillLaunch} onSkillLaunchConsumed={()=>setSkillLaunch(null)} launchWodId={trainingLaunchLocked?null:launchWodId} launchPTAppointmentId={trainingLaunchLocked?null:launchPTAppointmentId} linkedResult={launchWodIntent?.linkedResult===true} classStartedAt={launchWodIntent?.classStartedAt} launchRetrospective={!trainingLaunchLocked&&launchRetrospective} launchClassSessionId={trainingLaunchLocked?null:launchClassSessionId} launchClassResult={launchClassResult} launchAssignmentId={trainingLaunchLocked?null:launchAssignmentId} launchProgramSessionId={trainingLaunchLocked?null:launchProgramSessionId} launchProgramSessionTitle={launchProgramSessionTitle} onLaunchConsumed={() => { if(launchClassResult||launchRetrospective)setDualLocalOnly(synchronActor);setLaunchWodId(null); setLaunchClassSessionId(null); setLaunchClassResult(false); setLaunchAssignmentId(null); setLaunchProgramSessionId(null); setLaunchProgramSessionTitle('') }} doseVariant={labMode?'common':userDoseProfile(session.user)} simpleMode={simpleMode} customerNavigation={!isStaff(profile)&&!isPTCoach} quickStart={!trainingLaunchLocked&&quickStart} onQuickStartConsumed={()=>setQuickStart(false)} />
        </section>}
        {active === 'synchron-session' ? (ownedSynchron&&!localSessionOpen?null:<section className="content-card"><p>Fellesøkta er ikkje tilgjengeleg.</p><button type="button" className="secondary-button" onClick={()=>navigateBack('oversikt')}>Tilbake</button></section>) : active==='office'&&officeMode?<section className="content-card training-content"><Werkstatt onPreview={officeDesktop?previewTablet:undefined} key={profile.id} profile={profile} coachMode={isPTCoach} onExit={exitOffice} onOpenWod={()=>{setOfficeBuilder(false);setFocusWodId(null);navigateTo('wod')}} onBuildWod={()=>{setOfficeLibraryWod(null);setOfficeBuilder(true);setFocusWodId(null);navigateTo('wod')}} onLibraryWod={(id,copy=true)=>{setOfficeLibraryWod({id,copy});setFocusWodId(null);navigateTo('wod')}} onOpenPT={openPTClientWorkspace} onOpenAdmin={()=>handleSectionNavigate('admin')} onOpenCalendar={()=>handleSectionNavigate('timeplan')} onOpenImport={parsed=>{setOfficeBuilder(false);setPendingWodImport(parsed);navigateTo('wod')}}/></section>: active === 'oversikt' ? <section className={"content-card training-content"+(referenceHome?" gg-reference-home-panel":"")}>{referenceHome?<><SimpleCustomerHome displayName={profile.display_name} showIdentity={!localSessionOpen&&!ownedSynchron} simpleCustomer={simpleMode&&!showCoachHome} onModeChange={changeSimpleMode} modeBusy={simpleModeSaving} modeMessage={simpleModeError} onNextClass={!localSessionOpen&&!ownedSynchron?id=>{setFocusGroupClassId(id);setScheduleTab('booking');navigateTo('timeplan')}:null} onDailyResult={dailyWod?.id&&!trainingLaunchLocked&&!localSessionOpen?()=>openRetrospective(dailyWod.id):null} onAdmin={staffHome?()=>handleSectionNavigate('admin'):undefined} onStudio={showCoachHome?openPTClientWorkspace:undefined} onImpuls={staffHome?payload=>{setPendingWodImport(payload);setHomeWodEntry('new');setFocusWodId(null);navigateTo('wod')}:undefined} memberId={session.user.id} refreshToken={workoutRevision} dailyCard={dailyWod?renderHomeDaily:null} onNewWod={staffHome?()=>{setHomeWodEntry('new');setFocusWodId(null);navigateTo('wod')}:undefined} onDrafts={staffHome?()=>{setHomeWodEntry('drafts');setFocusWodId(null);navigateTo('wod')}:undefined} staffSection={showCoachHome?<section className="gg-home-pt-work" aria-label="Kundeoppfølging"><CoachHomePreparation actorId={profile.id} staff={staffHome} onOpen={row=>{preparePTEntry('pt-timar');setFocusPTClientId(row.client_id);setFocusPTSessionId(row.id);navigateTo('pt-studio')}}/></section>:null} nextTraining={localSessionOpen?null:<MyTraining key={session.user.id+':'+workoutRevision} compactHome customerHome={!showCoachHome} onLogLinked={logLinkedResult} onOpenAppointments={showOwnAppointment?id=>{setMemberAppointmentRequest({memberId:profile.id,id});setScheduleTab('mine');navigateTo('timeplan')}:undefined} onOpenPlan={openMyTraining} onOpenWod={(wodId,assignmentId)=>{setLaunchWodId(wodId);setLaunchAssignmentId(assignmentId||null);setLaunchProgramSessionId(null);setLaunchClassSessionId(null);navigateTo('trening')}} onLaunchProgramSession={(session,assignmentId)=>{setLaunchWodId(session.wod_id||null);setLaunchAssignmentId(assignmentId||null);setLaunchProgramSessionId(session.id);setLaunchProgramSessionTitle(session.title||'');setLaunchClassSessionId(null);navigateTo('trening')}} launchDisabled={trainingLaunchLocked}/>} newPtWodCount={newPtWodCount} coach={isPTCoach||isStaff(profile)} onHelp={()=>openHelp("navigation")} onPlan={openMyTraining} onFree={()=>{setQuickStart(true);navigateTo('trening')}} onWod={()=>{setHomeWodEntry(null);setFocusWodId(null);navigateTo('wod')}} onManual={()=>openRetrospective()} onOpenLog={()=>navigateRoot('mi-historikk')} customerNavigation={!isStaff(profile)&&!isPTCoach} onSchedule={()=>{setScheduleTab('booking');navigateTo('timeplan')}} onWeek={()=>openHistoryWeek()} onTrend={()=>navigateTo('mi-utvikling')} onProgress={()=>navigateTo('mi-progresjon')} onPR={()=>navigateTo('pr-senter')} onCoffee={()=>navigateTo('kaffi')} onCommunity={()=>navigateTo('fellesskap')} onContactPT={()=>{preparePTEntry(isPTCoach?'oversikt':'tenester');navigateTo('pt-studio')}} /></>:<Overview key={session.user.id} refreshToken={workoutRevision} profile={profile} onPlan={openMyTraining} onFree={()=>{setQuickStart(true);navigateTo('trening')}} onCoffee={()=>navigateTo('kaffi')} onNavigate={navigateTo} onOpenWorkout={openWorkout} onOpenWod={(id)=>{setFocusWodId(id);navigateTo('wod')}} />}</section> : active === 'trening' ? null : active === 'timeplan' ? <section className="content-card training-content"><ScheduleHub onOpenWorkout={openWorkout} workoutRevision={workoutRevision} simpleMode={simpleMode} memberAppointmentRequest={memberAppointmentRequest} onMemberAppointmentConsumed={()=>setMemberAppointmentRequest(null)} calendarContext={calendarNavigationContext} profile={profile} onPrepareSynchron={officeMode||remoteLocked||synchronRouteIssue(synchronRuntime,synchronActor,{localSessionOpen})?null:prepareSynchron} onOpenProgramSession={session=>{setLaunchWodId(session.wod_id||null);setLaunchAssignmentId(null);setLaunchProgramSessionId(session.id);setLaunchProgramSessionTitle(session.title||'');setLaunchClassSessionId(null);setLaunchClassResult(false);navigateTo('trening')}} onOpenAssignment={(wodId,assignmentId)=>{setLaunchWodId(wodId);setLaunchAssignmentId(assignmentId);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setLaunchClassSessionId(null);setLaunchClassResult(false);navigateTo('trening')}} onContactPT={()=>{preparePTEntry("tenester");navigateTo("pt-studio")}} onOpenWod={(wodId,sessionId)=>{setFocusWodId(wodId);setLaunchClassSessionId(sessionId||null);setLaunchAssignmentId(null);navigateTo('wod')}} initialClassId={focusGroupClassId} initialTab={scheduleTab} onTabChange={setScheduleTab} focusRequestId={focusPTRequestId} onFocusConsumed={()=>setFocusPTRequestId(null)} onLogResult={(wodId,sessionId,startedAt)=>logLinkedResult(wodId,null,null,sessionId,startedAt)} onLaunchWorkout={(wodId,appointmentId)=>{setLaunchWodId(appointmentId?{wodId,appointmentId}:wodId);setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setLaunchClassSessionId(null);setLaunchClassResult(false);navigateTo('trening')}} /></section> : active === 'pt-studio' ? <section className="content-card training-content"><PTStudio dailyWod={dailyWod} contextRef={ptNavigationContext} onPracticeSkill={!trainingLaunchLocked&&!localSessionOpen&&!officeMode&&(isPTCoach||isStaff(profile))?(part)=>{const ctx=synchronContext.current;if(!ctx||ctx.localSessionOpen||ctx.discoveryBlocked||ctx.presence?.locked)return;setLaunchWodId(null);setLaunchClassSessionId(null);setLaunchClassResult(false);setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setQuickStart(false);setQuickManualEntry(false);setSkillLaunch({part,actorId:session.user.id});navigateTo('trening')}:null} officeMode={officeMode} onRecordCalibration={synchronRuntime?.actorId===synchronActor&&typeof synchronRuntime?.recordIndividualCalibration==='function'?request=>synchronRuntime.recordIndividualCalibration(request):null} onPrepareSynchron={remoteLocked||synchronRouteIssue(synchronRuntime,synchronActor,{localSessionOpen})?null:prepareSynchron} onOpenNotification={handleNotificationNavigate} focusServiceRequest={focusPTServiceRequest} profile={profile} simpleMode={simpleMode} coachMode={isPTCoach} onGroupSchedule={()=>{setScheduleTab("booking");navigateTo("timeplan")}} initialClientId={focusPTClientId} focusSessionId={focusPTSessionId} initialWorkspace={ptStudioWorkspace} initialTab={ptStudioInitialTab} focusRequestId={focusPTRequestId} focusGroupClassId={focusGroupClassId} focusPanel={focusPTPanel} onFocusPanelConsumed={()=>setFocusPTPanel(null)} onFocusRequestConsumed={()=>setFocusPTRequestId(null)} onFocusGroupClassConsumed={()=>setFocusGroupClassId(null)} onLaunchWorkout={(wodId,programSessionId,sessionTitle)=>{setLaunchWodId(wodId||null);setLaunchClassSessionId(null);setLaunchAssignmentId(null);setLaunchProgramSessionId(programSessionId||null);setLaunchProgramSessionTitle(sessionTitle||'');navigateTo('trening')}} /></section> : active === 'mi-trening' ? <section className="content-card training-content"><MyTraining onShowClass={id=>{setFocusGroupClassId(id);setScheduleTab('booking');navigateTo('timeplan')}} onShowCalendar={()=>{setScheduleTab('mine');navigateTo('timeplan')}} onLogLinked={logLinkedResult} launchDisabled={trainingLaunchLocked||localSessionOpen} simpleMode={simpleMode} onOpenWod={(wodId,assignmentId)=>{setLaunchWodId(wodId);setLaunchAssignmentId(assignmentId||null);setLaunchProgramSessionId(null);setLaunchClassSessionId(null);navigateTo('trening')}} onLaunchProgramSession={(session,assignmentId)=>{setLaunchWodId(session.wod_id||null);setLaunchAssignmentId(assignmentId||null);setLaunchProgramSessionId(session.id);setLaunchProgramSessionTitle(session.title||'');setLaunchClassSessionId(null);navigateTo('trening')}} onContactPT={()=>{preparePTEntry(isPTCoach?'oversikt':'tenester');navigateTo('pt-studio')}} /></section> : active === 'wod' ? <section className="content-card training-content"><WodHub onRegisterWod={openRetrospective} onOpenWorkout={openWorkout} contextRef={wodNavigationContext} contextOwner={session.user.id} onPrepareSynchron={isStaff(profile)&&!officeMode&&!remoteLocked&&!synchronRouteIssue(synchronRuntime,synchronActor,{localSessionOpen})?prepareSynchron:null} key={labMode?'lab:'+labRevision:undefined} doseVariant={labMode?'common':userDoseProfile(session.user)} officeMode={officeMode} onPreview={officeDesktop?previewTablet:undefined} initialEditRequest={officeMode?officeLibraryWod:null} onEditRequestConsumed={()=>setOfficeLibraryWod(null)} initialBuilder={officeMode&&officeBuilder||homeWodEntry==='new'} onBuilderConsumed={()=>{setOfficeBuilder(false);setHomeWodEntry(null)}} initialDrafts={homeWodEntry==='drafts'} onDraftsConsumed={()=>setHomeWodEntry(null)} staff={isStaff(profile)} isAdmin={profile?.role==='admin'} initialImportedWod={pendingWodImport} onImportConsumed={()=>setPendingWodImport(null)} simpleMode={simpleMode} launchAssignmentId={launchAssignmentId} launchClassSessionId={launchClassSessionId} focusWodId={focusWodId} onFocusConsumed={()=>setFocusWodId(null)} onLaunchWod={(wodId,assignmentId,sessionId)=>{setLaunchWodId(wodId);setLaunchAssignmentId(assignmentId||null);setLaunchClassSessionId(sessionId||null);navigateTo('trening')}} /></section> : active === 'fellesskap' ? <section className="content-card training-content"><Community key={session.user.id} profile={profile} /></section> : active === 'kaffi' ? <section className="content-card training-content"><CoffeeBar profile={profile} onHelp={openHelp} focusReviewId={focusCoffeeReviewId} onFocusReviewConsumed={()=>setFocusCoffeeReviewId(null)} /></section> : active === 'musikk' ? <section className="content-card training-content"><Music /></section> : active==='mi-veka'||active==='mi-utvikling'?<section className="content-card training-content gg-formwerk-results"><header className="training-heading my-hub-heading"><div><span className="section-kicker">DI TRENING</span><h3>{active==='mi-utvikling'?'Utvikling over tid':historyWeekStart?'Økter i vald veke':'Denne veka'}</h3></div></header>{active==='mi-veka'?<TrainingWeekLog memberId={session.user.id} weekStart={historyWeekStart} refreshToken={workoutRevision} onOpenWorkout={openWorkout} onOpenHistory={()=>navigateTo('mi-historikk')}/>:<TrainingHistoryTrend memberId={session.user.id} refreshToken={workoutRevision} onOpenWeek={openHistoryWeek}/>}</section> : active === 'mi-side' || active === 'profil' || active === 'pr-senter' || active === 'mi-historikk' || active === 'mi-progresjon' ? <section className="content-card training-content"><MyPage onMemberPractice={!trainingLaunchLocked&&!localSessionOpen&&!officeMode?(part)=>{const ctx=synchronContext.current;if(!ctx||ctx.localSessionOpen||ctx.discoveryBlocked||ctx.presence?.locked)return;setLaunchWodId(null);setLaunchClassSessionId(null);setLaunchClassResult(false);setLaunchAssignmentId(null);setLaunchProgramSessionId(null);setLaunchProgramSessionTitle('');setQuickStart(false);setQuickManualEntry(false);setSkillLaunch({part,actorId:session.user.id});navigateTo('trening')}:null} key={active==='mi-historikk'?'log-'+logRootRevision:'personal'} watchAddon={watchAddon} onWatchAddonChange={changeWatchAddon} watchAddonError={watchPreferenceError} doseVariant={labMode?'common':userDoseProfile(session.user)} doseProfileDisabled={labMode} onDoseProfileUpdated={user=>setSession(previous=>previous?.user?.id===user.id?{...previous,user}:previous)} onHelpNavigate={openFromHelp} initialHelpTopic={helpTopic} isPTCoach={isPTCoach} onProfileUpdated={display_name=>setProfile(p=>({...p,display_name}))} onMusic={()=>navigateTo('musikk')} refreshToken={workoutRevision} profile={profile} email={session.user.email} onOpenWorkout={openWorkout} onRegisterWorkout={()=>openRetrospective()} onOpenTrend={()=>navigateTo('mi-utvikling')} onOpenWeek={()=>openHistoryWeek()} onLaunchWod={(wodId,assignmentId,sessionId)=>{setLaunchWodId(wodId);setLaunchAssignmentId(assignmentId||null);setLaunchClassSessionId(sessionId||null);navigateTo('trening')}} simpleMode={simpleMode} onSimpleModeChange={changeSimpleMode} simpleModeError={simpleModeError} simpleModeSaving={simpleModeSaving} onClose={()=>navigateBack('oversikt')} initialTab={active==='profil'&&helpTopic?'help':active==='pr-senter'?'records':active==='mi-historikk'?'history':active==='mi-progresjon'?'skills':active==='profil'?'settings':'history'} /></section> : active === 'admin' ? <section className="content-card training-content"><Admin profile={profile} onOpenWodLibrary={()=>{setFocusWodId(null);navigateTo('wod')}} onOpenPTClients={openPTClientWorkspace} onOpenPTAdmin={()=>{preparePTEntry('administrasjon');navigateTo('pt-studio')}} initialTab={adminInitialTab} focusToken={adminFocusToken} onOpenWodImport={parsed=>{setPendingWodImport(parsed);navigateTo('wod')}} /></section> : <section className="content-card">
          <div className="section-icon"><Icon size={22} /></div>
          <div className="section-kicker">MODUL · {active.toUpperCase()}</div>
          <h2>{current.label}</h2>
          <p>{current.note}</p>
          <div className="notice">
            <strong>Innlogging og medlemsroller er kopla til.</strong>
            <span>Dette er GarasjeGym 1.2 – STURMKOPF GAZELLE. WOD, PT, gruppetimar og treningslogg.</span>
          </div>
        </section>}
        </Suspense>
        {selectedWorkout&&<WorkoutDetail workout={selectedWorkout} memberId={session.user.id} onBack={closeWorkout} onSaved={handleWorkoutSaved} onDeleted={()=>{closeWorkout();setWorkoutRevision(value=>value+1)}}/>}
        <footer>GARASJEGYM · {RELEASE_NAME}</footer>
      </main>
    {officeDesktop&&tabletOpen&&<Suspense fallback={null}><TabletLabDock wod={tabletWod} onClose={()=>setTabletOpen(false)}/></Suspense>}
      <AppMobileNavigation items={mobileNavItems} studio={showCoachHome} active={active} staff={!simpleMode&&isStaff(profile)} admin={profile.role==='admin'} coach={isPTCoach} onNavigate={handleSectionNavigate} onQuickMenu={()=>setQuickMenu(true)}/>
      {quickMenu&&<div className="modal-backdrop gg-quick-backdrop" onClick={()=>setQuickMenu(false)}><section className="gg-quick-menu" role="dialog" aria-modal="true" aria-label="Hurtigmeny" onClick={e=>e.stopPropagation()}><header><strong>Hurtigmeny</strong><button type="button" aria-label="Lukk" onClick={()=>setQuickMenu(false)}><X size={20}/></button></header><div className="gg-quick-items">{[
        ...(timerSnapshot.sessionOpen?[['trening','Tilbake til økta',PlayCircle]]:[]),
        ['profil','Innstillingar',Settings],['kaffi','Kaffibar',Coffee],['fellesskap','Garasjeprat',Users],['musikk','Musikk',Music2],
        ...((isStaff(profile)||isPTCoach)?[['pt-studio','PT-kundar',Users]]:[])
      ].map(([id,label,ItemIcon])=><button type="button" key={id} aria-current={active===id?'page':undefined} onClick={()=>{setQuickMenu(false);if(id==='trening')navigateRoot(id);else if(id==='mi-trening')openMyTraining();else if(id==='pt-admin'){preparePTEntry('administrasjon');navigateTo('pt-studio')}else if(id==='pt-studio'){openPTClientWorkspace()}else handleSectionNavigate(id)}}><ItemIcon size={18}/><span>{label}</span></button>)}</div>{active==='oversikt'&&!timerSnapshot.sessionOpen&&!remoteLocked&&<button type="button" className="gg-quick-exit" onClick={exitFromRoot}>Tillat å gå ut</button>}</section></div>}
      {infotainmentActive&&isStaff(profile)&&<Suspense fallback={<div className="training-state" role="status">Lastar infotainment …</div>}><Infotainment onExit={()=>{try{sessionStorage.removeItem('garasjegym:infotainment-active');sessionStorage.removeItem('garasjegym:infotainment-tab')}catch{}setInfotainmentActive(false)}} timerSnapshot={timerSnapshot}/></Suspense>}
    </div>
    </MusicProvider>
  )
}
