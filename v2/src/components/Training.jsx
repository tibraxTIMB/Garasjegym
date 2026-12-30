import TimerHeader,{TimerSettingsMenu} from './TimerHeader.jsx'
import {PartnerLogPicker} from './PartnerLogShare.jsx'
import {canChooseTwoWeights} from '../lib/weightChoice.js'
import {timedRoundTarget,confirmedRounds,timedSnapshot} from '../lib/timedRounds.js'
import {roundFields,farmer,workingImplementCount,applyMeasurements,amrapCalories} from '../lib/roundMeasurements.js'
import {sessionMetricsPatch} from '../lib/trainingActivity.js'
import GroupCalorieBattle from './GroupCalorieBattle.jsx'
import WodBuilder from './WodBuilder.jsx'
import {canOpenTimerStudio,makeTimerStudioSession} from '../lib/timerStudio.js'
import {battlePlan} from '../lib/groupCalorieBattle.js'
import {vierkraftFrame} from '../lib/vierkraftClock.js'
import {groupStationFrame,GROUP_STATION_MODES} from '../lib/groupStations.js'
import PlatformStations from './PlatformStations.jsx'
import {platformFrame,platformIssue,platformSeconds,updatePlatformCounter} from '../lib/platformStudio.js'
import {partnerStationPlan,partnerStationFrame,partnerStationTotals} from '../lib/partnerStationPlan.js'
import {useModalKeyboardFocus} from '../lib/useModalKeyboardFocus.js'
import PRRestPanel from './PRRestPanel.jsx'
import PRWarmupPlan from './PRWarmupPlan.jsx'
import PRTestSetup from './PRTestSetup.jsx'
import ErgRecordFields from './ErgRecordFields.jsx'
import {ergAttempt,ergAttemptError} from '../lib/ergRecords.js'
import {captureWodPlan} from '../lib/memberWodHistory.js'
import {timerInstruction} from '../lib/partInstruction.js'
import {keepTrainingScreenAwake} from '../lib/trainingWakeLock.js'
import ExerciseMark from './ExerciseMark.jsx'
import CompactExerciseControls from './CompactExerciseControls.jsx'
import {matchesPickerEquipment,pickerSearchMatch,pickerViewMatch,readPickerRecent,rememberPickerRecent} from '../lib/exercisePicker.js'
import SessionStartReview from './SessionStartReview.jsx'
import {personalYgigEligible,personalYgigSelected,personalYgigResult,personalPartnerAllowed,personalPartnerResult,personalSynkronEligible,personalSynkronSelected,PERSONAL_PARTNER_MODES} from '../lib/personalYgig.js'
import {youGoIGoConfig} from '../lib/samspel.js'
import {warmupRuntimePlan,warmupManualSnapshot} from '../lib/warmupRuntime.js'
import {appendSessionWarmup} from '../lib/sessionWarmupEdit.js'
import {choosePrepAlternative} from '../lib/prepAlternatives.js'
import {doseProfile,prescribedKg,prescribedKgLabel,BOX_HEIGHT_PRESETS,prescribedHeightLabel} from '../lib/doseProfile.js'
import {compositePartLabel,skipZuendung,mergeCompositeSnapshot} from '../lib/zuendung.js'
import WarmupGuide from './WarmupGuide.jsx'
import SessionComposer from './SessionComposer.jsx'
import {buildPtSkillSession,ptSkillSourceId} from '../lib/ptSkillPlan.js'
import {loadAppointmentSkillWorkout,ptAppointmentSourceId} from '../lib/appointmentSkill.js'
import {fixedRoundDose,verifyFixedRoundDraft,staleFixedRoundDraft,canUseCommonRoundWeight,applyCommonRoundWeight,isPartnerFreeSplit,sharedBuyInDistance} from '../lib/fixedRoundResults.js'
import {isSkillPart,skillPracticeResult,skillPracticeRows,makeSkillPart} from '../lib/skillProgressions.js'
import {personalFreeSplitTargets} from '../lib/personalFreeSplit.js'
import {confirmedChipperCount,chipperConfirmedTotals,nextChipperCount,normalizeChipperSplits,appendChipperSplit} from '../lib/chipperProgress.js'
import './design-dna.css'
import './chipper-progress.css'
import {needsWarmupChoice} from '../lib/warmupGuidance.js'
import {collectResultIssues,resultIssueLabel,parseResultScoreTime} from '../lib/resultValidation.js'
import {ACTIVE_WOD_LEVELS,resultPlan,fillResultPlan,editPlannedSet,refreshResultPlan,trimUnfinishedEmom,completedEmomSlots,suggestResultWeight} from '../lib/compactWorkout.js'
import {pairedEmomClock,pairedEmomOpportunity,emomExerciseIndices} from '../lib/synchronSchedule.js'
import {flowItemGroup,flowBlockForItem,clearFlowItem,emptyFlowSet,flowCompletionRows,flowReporting,hasMeasuredFlowSet,isWarmupResultItem,isWarmupResultBlock,workoutCompletionFields,missingResultWeight,canCopyFirstResultWeight,copyFirstResultWeight,canCopyFirstResultReps,copyFirstResultReps} from '../lib/workoutFlow.js'
import {blockScoreDefinition,explicitBlockResults,isRoundForTime} from '../lib/compositeWod.js'
import {retrospectiveBlocks,retrospectiveScoreKind,retrospectiveBlockResults,hasManualEntryChanges,retrospectiveStrengthOutcome,normalizeRetrospectiveOutcome} from '../lib/retrospectiveWod.js'
import {complexResultSummary,plannedComplexCycles,confirmWeightedComplexSets} from '../lib/wodComplexes.js'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Activity, CalendarDays, CheckCircle2, ChevronDown, Clock3, Dumbbell, History, House, LoaderCircle, Pause, Play, Plus, RotateCcw, Save, Search, Star, Heart, Trash2, Settings2, Settings, ChevronRight, Trophy, Monitor, Timer as TimerIcon, Music2, HeartPulse, Undo2, Hand, List, Volume2, VolumeX, Maximize2, Minimize2, X, Info } from 'lucide-react'
import { supabase } from '../lib/supabase.js'
import { RELEASE_NAME } from '../lib/release.js'
import HeartRateTrainingPanel from './HeartRateTrainingPanel.jsx'
import { Music, MusicMiniPlayer } from './Music.jsx'
import { readDeviceProfile, useDeviceProfile } from '../lib/deviceLayout.js'
import { getWodSchemaItems, sortWodItems } from '../lib/wodOrdering.js'
import { formatComplexSequence } from '../lib/wodComplexes.js'
import {samspelPairedEmom,pairedEmomComplete,samspelDedicatedResults,samspelTemplateName,samspelChipper,teamChipperComplete,teamChipperTotals,chipperUnit,samspelRelay,relayTotal,samspelRecovery,samspelNoncompetitive,samspelDouble,samspelClockedEmom,doubleEmomComplete,doubleEmomOpportunity,samspelStrength,samspelStrengthComplete,samspelEmomComplete,samspelEmom,samspelQuality,samspelConfig,samspelRotation,samspelSwapIndex,samspelCueStep,samspelStationLabels,samspelErgSlots,samspelIsTimed,samspelIsManual,normalizeSamspelSwaps,appendSamspelSwap,samspelResultIssue,samspelRoundInstruction,samspelParticipantRows,samspelParticipantResults,samspelMixed,samspelStationRows,samspelStationResults} from '../lib/samspel.js'
import {cardParts,cardTone,cardDose} from '../lib/wodCard.js'
import {ghostSignature,findRoundGhost,ghostPace} from '../lib/roundGhost.js'
import './wod-architect.css'
import { formatParticipation, normalizeWodEngine, isEmomFormat, emomIntervalSeconds, emomDisplayLabel, emomPrescribedSetCount } from '../lib/wodEngine.js'
import { clampElapsedToTarget, elapsedSecondsFromTimestamp, getFixedSlotTimerState, splitDuration, summarizeLapSplits, nextManualActionDeadline } from '../lib/timerClock.js'
import { getExerciseMeasurementFlags, isErgExercise } from '../lib/exerciseMeasurements.js'
import {memberLoadRecords} from '../lib/prVictory.js'
import {checkPRVictories,hasVictoryCandidate,readPRVictoryAudio,isPRVictorySoundEnabled,setPRVictorySoundEnabled} from '../lib/prVictory.js'
import {exerciseResultReview} from '../lib/resultReview.js'
import {mergeCompositeSamspelResults,compositeSamspelConfig,compositeSamspelResults,COMPOSITE_FORMAT, compositeBlockForTimer, compositeTimerConfig, compositeTransitionSeconds, sharedBuyInCap, sharedBuyInRemaining, sharedBuyInCanAdvance, compositeScoredBlocks, plannedFixedEmomSets} from '../lib/compositeWod.js'
import { exerciseRecordType } from '../lib/prMetrics.js'
import { deathByTimerState } from '../lib/deathBy.js'
import { equivalentLibraryWodSource } from '../lib/compositeLibrary.js'
import { ladderStatus } from '../lib/ladder.js'
import {sharedRoundReps,repsAtRound,guidedRepPlan,guidedRepProgress} from '../lib/roundReps.js'
import {amrapRepScore,amrapLadderLabel} from '../lib/amrapLadder.js'
import {amrapMatrixRuntime,scoreAmrapMatrixItems} from '../lib/amrapMatrix.js'
import { getWodSideLabel, isSideSelectableExercise, WOD_SIDE_OPTIONS } from '../lib/wodSides.js'
import { captureTrainingLaunchContext, emptyTrainingLaunchContext } from '../lib/trainingLaunchContext.js'
import { readOfflineLibrary, writeOfflineLibrary, isOffline } from '../lib/offlineTraining.js'
import { previousExerciseResult, previousExerciseReferences, ownPreviousLogs } from '../lib/previousResult.js'
import MuscleMap from './MuscleMap.jsx'
import {muscleProfile} from '../lib/muscleProfile.js'
import { canLeavePreparedWod } from '../lib/prestartExit.js'
import { exerciseBrowseCategory } from '../lib/exerciseCategories.js'
import { restoreWorkoutDraft, saveWorkoutDraft, clearWorkoutDraft, resumedElapsedSeconds, workoutSaveFingerprint, isRetryableWorkoutError, claimWorkoutAction, releaseWorkoutAction, readWorkoutSubmission, rememberWorkoutSubmission, clearWorkoutSubmission, workoutSubmissionConflict, restoreWorkoutRetry, rememberWorkoutRetry, clearWorkoutRetry } from '../lib/workoutDraft.js'
import { canSaveDurationOnlyWorkout } from '../lib/freeSession.js'
import { countdownSignal, secondsToTimerBoundary, runningTimerSignal, TRAINING_AUDIO_PROFILES } from '../lib/timerCues.js'
import { requestTimerAudioMix, readTimerMusicMode, setTimerMusicMode, preloadSoundPack, unlockSoundPack, playPackSignal, playDirectPackSignal, stopDirectAudio, stopPackAudio, SOUND_PACK_NAMES, SOUND_PACK_VERSION, readAudioPack, setAudioPack } from '../lib/trainingAudio.js'
import GarageSelect from './GarageSelect.jsx'
import {FlowEntryProvider,FlowNumberInput,FlowKeypad,useFlowConfirm,FlowConfirmDialog} from './FlowEntry.jsx'
import './timer-viewport.css'
import './acta-result.css'
import TimerClockFace from './TimerClockFace.jsx'
import PRVictoryOverlay from './PRVictoryOverlay.jsx'

const FORMATS = [COMPOSITE_FORMAT,'Fri trening', 'EMOM', 'AMRAP', 'For Time', 'Chipper', 'Couplet', 'Triplet', 'Ladder', 'Death By', 'Tabata', 'Intervall', 'Row Intervals', 'Strength', 'Pyramid', 'Superset', 'Complex', 'Eigen økt', 'Stoppeklokke', 'Nedteljing', 'Tilpassa']
const RESULT_UNITS = [{value:'m',label:'Meter (m)'},{value:'km',label:'Kilometer (km)'},{value:'cal',label:'Kaloriar (cal)'},{value:'s',label:'Sekund (s)'},{value:'min',label:'Minutt (min)'}]
const emptyExercise = () => ({ key: crypto.randomUUID(), exercise_id: '', exercise_name: '', uses_height: false, uses_load: true, equipment:'', rowValue:'', rowUnit:'m', workSeconds:'', sets: [{ reps: '', load_kg: '', time_text: '', time_seconds: '', height_cm: '' }] })
const pad = (n) => String(n).padStart(2, '0')
const clock = (seconds) => `${pad(Math.floor(Math.max(0, seconds) / 60))}:${pad(Math.max(0, seconds) % 60)}`
function liveAmrapPlan(items,format,partner,level,rounds){
  try{
    if(format!=='AMRAP'||partner){
      return items.some(row=>row.amrap_ladder!=null)?{issue:'AMRAP-stige krev ein individuell AMRAP.'}:{}
    }
    const score=amrapRepScore(items,rounds,0,level)
    if(!score)return {}
    const next=amrapRepScore(items,rounds+1,0,level)
    return {current:score.nextReps,next:next.nextReps}
  }catch(error){return {issue:error.message}}
}

// Draft rows carry measurement fields, while the source holds the full prescription.
function amrapDraftPlan(item,schema,format,rows){
  const block=flowBlockForItem(item,schema,format)
  if(block.format!=='AMRAP'||block.samspel||samspelConfig(schema))return {}
  const peers=format===COMPOSITE_FORMAT?rows.filter(x=>x.block_id===item.block_id):rows
  const ladder=peers.find(row=>row.amrap_ladder)?.amrap_ladder
  if(ladder)return {amrap_ladder:ladder}
  return amrapRepScore(peers,0,0,schema.prescription||'rx')?{amrap_variable_reps:true}:{}
}

const variableAmrapRow=item=>Boolean(item?.amrap_ladder||item?.amrap_variable_reps)

function AmrapScore({items,rounds,extra,level}){
  if(!items?.length)return null
  try{
    const empty=rounds==null||rounds===''
    const score=amrapRepScore(items,empty?0:Number(rounds),Number(extra||0),level)
    if(!score)return null
    if(empty)return extra?<small role="alert" className="auth-error">Oppgi fullførte rundar, også når det er 0.</small>:null
    return <div className="gg-flow-score-load gg-amrap-score" style={{gridColumn:'1 / -1'}} aria-live="polite">
      <strong>{score.total} reps totalt</strong>
      {items.map((row,i)=><div key={i} style={{display:'flex',justifyContent:'space-between',gap:8}}>
        <span>{row.exercise_name||row.name||'Øving '+(i+1)}</span><b>{score.perExercise[i]} reps</b>
      </div>)}
      <small>Utrekna frå rundar og ekstra reps i øvingsrekkjefølgje. Neste runde har {score.nextReps} reps per øving.</small>
    </div>
  }catch(error){return <small role="alert" className="auth-error">{error.message}</small>}
}

const doseLabel=(item,level='rx',variant='common')=>{if(item?.erg_max)return item.erg_max==='m'?'Maks meter':'Maks CAL';const levels=item?.prescription_levels||item?.levels;const d=levels?.[level]||(level==='intermediate'?levels?.rx:null)||{};const parts=[];if(d.sets)parts.push(d.sets+' sett');if(item?.amrap_ladder)parts.push(amrapLadderLabel(item.amrap_ladder));else if(d.reps)parts.push(d.reps+' reps');const height=prescribedHeightLabel(d,variant);if(height)parts.push(height);if(d.durationSeconds)parts.push(d.durationSeconds+' sek');if(d.distanceMeters)parts.push(d.distanceMeters+' m');if(d.calories)parts.push(d.calories+' cal');if(d.loadMode==='kg'){const kg=prescribedKgLabel(d,variant,item);if(kg)parts.push(kg)}else if(d.loadMode==='percent'&&d.percent1rm)parts.push(d.percent1rm+' % 1RM');else if(d.loadMode==='rir'&&(d.rirRange||d.rir!==''))parts.push('RIR '+(d.rirRange||d.rir));else if(d.loadMode==='bodyweight')parts.push('Kroppsvekt');if(d.tempo)parts.push('Tempo '+d.tempo);if(d.variant)parts.push('Variant: '+d.variant);if(d.instruction)parts.push(d.instruction);return parts.join(' · ')||''};
const wodRowUnit=(item,level='rx')=>{
  if(item?.erg_max)return item.erg_max
  const prescribed=item?.levels?.[level]||item?.levels?.rx||{}
  if(prescribed.calories!=null&&prescribed.calories!=='')return 'cal'
  if(prescribed.distanceMeters!=null&&prescribed.distanceMeters!=='')return 'm'
  if(prescribed.durationSeconds!=null&&prescribed.durationSeconds!=='')return 's'
  return item?.row_unit||'m'
}
const getEmomIntervalMinutes = (format, timerSettings) => emomIntervalSeconds(format,timerSettings?.workout_schema?.interval)/60
const getDefaultWorkSeconds = (format, timerSettings) => {
 const saved=timerSettings?.work_seconds ?? timerSettings?.workout_schema?.station_circuit?.work_seconds ?? timerSettings?.workout_schema?.interval?.work_seconds
 if(saved!=null&&Number(saved)>0)return Number(saved)
 if(format==='Tabata')return 20
 if(isEmomFormat(format))return getEmomIntervalMinutes(format,timerSettings)*60
 return 60
}
const getDefaultRestSeconds = (format, timerSettings) => {
 const saved=timerSettings?.rest_seconds ?? timerSettings?.workout_schema?.station_circuit?.transition_seconds ?? timerSettings?.workout_schema?.interval?.rest_seconds
 if(saved!=null&&Number(saved)>=0)return Number(saved)
 if(format==='Tabata')return 10
 if(isEmomFormat(format))return 0
 return 60
}

const localDateISO = (date = new Date()) => {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  return local.toISOString().slice(0, 10)
}

function TimerPanel({id,layout,children,deviceProfile}){
 const gridColumn=deviceProfile.device==='mobile'
  ? (deviceProfile.orientation==='landscape'&&id!=='clock'&&id!=='music'?'span 1':'1 / -1')
  : deviceProfile.device==='tablet'&&deviceProfile.orientation==='portrait'
   ? (id==='clock'||id==='music'?'1 / -1':`span ${layout.span>=6?2:1}`)
   : `span ${layout.span}`
 return <section data-timer-panel={id} className={`timer-layout-panel timer-panel-${id}`} style={{'--timer-grid-column':gridColumn,'--timer-panel-height':`${layout.height}px`}}><div className="timer-panel-content">{children}</div></section>
}
// Keep the unlocked audio context through automatic composite WOD transitions.
let sharedTrainingAudioContext=null
function GroupStationCards({frame,clock}) {
 return <section className="gg-vierkraft-stations gg-group-station-live" aria-label="Parallelle stasjonar">
 <header><strong>RUNDE {frame.round}/{frame.roundTotal} · ROTASJON {frame.slot}/{frame.stationTotal}</strong><span>{frame.phase}{!frame.swap&&!frame.finished&&frame.cycleTotal>1?' · '+frame.minute+'/'+frame.cycleTotal:''}</span></header>
 <div className="gg-vierkraft-grid" data-count={frame.stationTotal}>{frame.cards.map(s=><article key={s.station} data-station={s.station} data-phase={s.phase} data-own={(frame.swap?s.nextAthlete:s.athlete)==='A'?'true':'false'} className="gg-vierkraft-card">
 <header><b>{String(s.station).padStart(2,'0')} · {s.title}<small className="gg-group-live-dose"> · {GROUP_STATION_MODES.find(([id])=>id===s.mode)?.[1]}</small></b><span>{frame.swap?'Neste: ':''}{frame.swap?s.nextAthlete:s.athlete}</span></header>
 {s.mode==='continuous'?<div className="gg-vierkraft-row"><strong>{s.items[0]}</strong><b>{s.remaining==null?'—':clock(s.remaining)}</b><small>Samanhengande</small></div>:<div className="gg-vierkraft-moves" style={{gridTemplateRows:'repeat('+s.items.length+', minmax(0,1fr))'}}>{s.items.map((name,i)=><div key={i} data-current={!frame.swap&&!frame.finished&&i===s.activeIndex?'true':'false'} aria-current={!frame.swap&&!frame.finished&&i===s.activeIndex?'step':undefined}><span>{i+1}</span><b>{name}{s.doses[i]&&<small className="gg-group-live-dose"> · {s.doses[i]}</small>}</b><span>{i===s.activeIndex&&!frame.swap&&!frame.finished?(s.phase==='rest'?'KVILE':s.mode==='interval'?s.workSeconds+'s':'EMOM'):''}</span></div>)}</div>}
 </article>)}</div></section>
}
function VierkraftStations({frame,clock}) {
 return <section className="gg-vierkraft-stations" aria-label="Fire parallelle stasjonar">
 <header><strong>RUNDE {frame.round}/2 · ROTASJON {frame.slot}/4</strong><span>{frame.finished?'FERDIG':frame.swap?'BYT STASJON':frame.phase+' · '+frame.minute+'/4'}</span></header>
 <div className="gg-vierkraft-grid">{frame.cards.map(s=><article key={s.station} data-station={s.station} data-phase={s.phase} data-own={s.athlete==='A'&&!frame.swap||frame.swap&&s.nextAthlete==='A' ? 'true':'false'} className="gg-vierkraft-card">
 <header><b>{String(s.station).padStart(2,'0')} · {s.title}</b><span>{frame.swap?'Neste: ':''}{frame.swap?s.nextAthlete:s.athlete}</span></header>
 {s.station===1?<div className="gg-vierkraft-row"><strong>{frame.finished?'FERDIG':frame.swap?'BYT':'ROING'}</strong><b>{frame.swap||frame.finished?'—':clock(s.rowRemaining)}</b><small>4:00 samanhengande</small></div>:<div className="gg-vierkraft-moves">{s.items.map((name,i)=><div key={i} data-current={!frame.swap&&!frame.finished&&i===s.activeIndex?'true':'false'} aria-current={!frame.swap&&!frame.finished&&i===s.activeIndex?'step':undefined}><span>{i+1}</span><b>{name}</b><span>{!frame.swap&&!frame.finished&&i===s.activeIndex?(s.phase==='rest'?'KVILE':'40s'):''}</span></div>)}</div>}
 </article>)}</div></section>
}

export function Timer({ instructionSchema, personalYgig=false, personalSynkron=false, freeSplitTargets=[], doseVariant='common', format, minutes, seconds = 0, activeExercise = '', nextExercise = '', exerciseList = [], previousLogs = [], prescriptionLevel = 'rx', pairedLevels={}, onPairedLevelChange=null, ghostWod = null, timerSettings = null, onSnapshot = () => {}, stop = false, onFinish = () => {}, onEndSession = null, onEndPreparedSession = null, finishLabel = 'Avslutt', completeStatusLabel = '', onBackground = () => {}, onCancelBeforeStart = null, onSkipWarmup = null, onEditWorkout = null, onPrepareWorkout = null, onTimerStudio = null, visible = true, originLabel = 'EIGA ØKT', wodName = '', autoStartToken = 0, autoStartOnMount = false, resumeState = null, offline=false, draftProtected=true, timerWindow=null, sharedClock=false }) {
  const timerConfigKey = JSON.stringify({format,minutes,seconds,timerSettings})
  const lastTimerConfigKey = useRef(timerConfigKey)
  const [elapsed, setElapsed] = useState(() => resumedElapsedSeconds(resumeState))
  const [platformCounts,setPlatformCounts]=useState(()=>resumeState?.platform_counts||{})
  const [running, setRunning] = useState(() => Boolean(resumeState?.running))
  const [round, setRound] = useState(() => Number(resumeState?.currentRound) || 1)
  const [deathByConfirmedRounds,setDeathByCompletedRounds] = useState(() => Math.max(0,Number(resumeState?.death_by_completed_rounds)||0))
  const [deathByExtraReps,setDeathByExtraReps]=useState(()=>String(resumeState?.death_by_extra_reps??''))
  const [repStep,setRepStep]=useState(()=>Math.max(0,Number(resumeState?.guided_rep_count)||0))
  const [ladderCompletedRounds,setLadderCompletedRounds] = useState(() => Math.max(0,Number(resumeState?.ladder_completed_rounds)||0))
  const [workSeconds, setWorkSeconds] = useState(getDefaultWorkSeconds(format,timerSettings))
  const [restSeconds, setRestSeconds] = useState(getDefaultRestSeconds(format,timerSettings))
  const [rounds, setRounds] = useState(timerSettings?.rounds ?? timerSettings?.workout_schema?.station_circuit?.rounds ?? timerSettings?.workout_schema?.rounds ?? (format === 'Tabata' ? 8 : 5))
  const [durationOverride, setDurationOverride] = useState(null)
  const [emomEveryOverride, setEmomEveryOverride] = useState(null)
  // Phone and tablet sessions open with the clock using the whole viewport.
  // Desktop keeps the wider training workspace until the user expands it.
  const [localFocused,setLocalFocused]=useState(()=>readDeviceProfile().device!=='desktop')
  const focused=timerWindow?.focused??localFocused
  const setFocused=timerWindow?.setFocused??setLocalFocused
  const timerContainerRef = useRef(null)
  const [hasStarted, setHasStarted] = useState(() => Boolean(resumeState?.hasStarted))
  const [countdownDeadline, setCountdownDeadline] = useState(() => resumeState?.countdownDeadline || null)
  const [countdownRemaining, setCountdownRemaining] = useState(() => resumeState?.countdownDeadline ? Math.max(0, Math.ceil((resumeState.countdownDeadline - Date.now()) / 1000)) : 0)
  const scheduledStartedAt = useRef(null)
  const [phase, setPhase] = useState(() => resumeState?.phase || 'Klar')
  const [chipperDone,setChipperDone]=useState(()=>resumeState?.chipper_all_goals_confirmed===true)
  const [chipperCount,setChipperCount]=useState(()=>resumeState?.chipper_confirmed_count||0)
  const [chipperSplits,setChipperSplits]=useState(()=>normalizeChipperSplits(resumeState?.chipper_splits,resumeState?.chipper_confirmed_count||0,resumeState?.elapsed??Infinity))
  const chipperLockRef=useRef(0)
  const chipperUndoLockRef=useRef(0)
  const [showGhost,setShowGhost]=useState(false)
  const [laps, setLaps] = useState(() => Array.isArray(resumeState?.laps) ? resumeState.laps : [])
  const [samspelSwaps,setSamspelSwaps]=useState(()=>normalizeSamspelSwaps(resumeState?.samspel_swaps))
  const [relayStarter,setRelayStarter]=useState(()=>resumeState?.partner_station_starter==='A'?'A':'B')
  const [soundOn, setSoundOn] = useState(()=>{try{return localStorage.getItem('garasjegym.timer.audio_profile')!=='silent'&&localStorage.getItem('garasjegym.timer.sound_enabled')!=='off'}catch{return true}})
  useEffect(()=>{try{localStorage.setItem('garasjegym.timer.sound_enabled',soundOn?'on':'off')}catch{}},[soundOn])
  const [roundGuardSeconds,setRoundGuardSeconds]=useState(()=>{try{const n=Number(localStorage.getItem('garasjegym.timer.round_guard'));return [1,2,3,5,10].includes(n)?n:5}catch{return 5}})
  const [buttonSize,setButtonSize]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.action_size')==='xl'?'xl':'large'}catch{return 'large'}})
  const [roundHaptic,setRoundHaptic]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.round_haptic')!=='off'}catch{return true}})
  const [showPulse,setShowPulse]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.show_pulse')!=='off'}catch{return true}})
  const [showMusic,setShowMusic]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.show_music')!=='off'}catch{return true}})
  useEffect(()=>{try{localStorage.setItem('garasjegym.timer.round_guard',String(roundGuardSeconds));localStorage.setItem('garasjegym.timer.action_size',buttonSize);localStorage.setItem('garasjegym.timer.round_haptic',roundHaptic?'on':'off');localStorage.setItem('garasjegym.timer.show_pulse',showPulse?'on':'off');localStorage.setItem('garasjegym.timer.show_music',showMusic?'on':'off')}catch{}},[roundGuardSeconds,buttonSize,roundHaptic,showPulse,showMusic])
  const manualActionDeadline=useRef(0)
  const [manualLockUntil,setManualLockUntil]=useState(0)
  const [manualLockSeconds,setManualLockSeconds]=useState(0)
  const [canUndoManual,setCanUndoManual]=useState(false)
  const lastManualAction=useRef(null)
  const [finishConfirm,setFinishConfirm]=useState(false)
  const confirmedEmomFinish=useRef(resumeState?.shortened?{rounds:resumeState.roundsCompleted,shortened:true}:null)
  useEffect(()=>{
    if(!manualLockUntil)return
    const refresh=()=>{const left=Math.max(0,Math.ceil((manualLockUntil-Date.now())/1000));setManualLockSeconds(left);if(!left)setManualLockUntil(0)}
    refresh()
    const id=window.setInterval(refresh,100)
    return()=>window.clearInterval(id)
  },[manualLockUntil])
  function clearManualAction(){lastSamspelCueRef.current=null;lastRunningCueSecondRef.current=-1;manualActionDeadline.current=0;setManualLockUntil(0);setManualLockSeconds(0);lastManualAction.current=null;setCanUndoManual(false);setFinishConfirm(false)}
  function claimManualAction(kind){
    const next=nextManualActionDeadline(Date.now(),manualActionDeadline.current,roundGuardSeconds)
    if(next===null)return false
    manualActionDeadline.current=next;setManualLockUntil(next);setManualLockSeconds(roundGuardSeconds)
    lastManualAction.current=kind;setCanUndoManual(kind==='round'||kind==='split')
    if(roundHaptic){try{navigator.vibrate?.(80)}catch{}}
    return true
  }
  const [audioProfile,setAudioProfile]=useState(()=>{
    try{const value=localStorage.getItem('garasjegym.timer.audio_profile');return TRAINING_AUDIO_PROFILES.includes(value)&&value!=='silent'?value:'personal'}catch{return 'personal'}
  })
  const [prVictoryAudio,setPRVictoryAudio]=useState(()=>isPRVictorySoundEnabled())
  useEffect(()=>{const sync=()=>setPRVictoryAudio(isPRVictorySoundEnabled());window.addEventListener('gg-pr-victory-audio-change',sync);window.addEventListener('storage',sync);return()=>{window.removeEventListener('gg-pr-victory-audio-change',sync);window.removeEventListener('storage',sync)}},[])
  const [countdownAudio,setCountdownAudio]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.countdown_audio')!=='off'}catch{return true}})
  const [vibration,setVibration]=useState(()=>{try{return localStorage.getItem('garasjegym.timer.vibration')==='on'}catch{return false}})
  const [audioPack,chooseAudioPack]=useState(()=>readAudioPack())
  const [testCue,setTestCue]=useState('start')
  const [audioDiagnostic,setAudioDiagnostic]=useState('Lydpakke '+SOUND_PACK_VERSION)
  const [musicMode,setMusicMode]=useState(readTimerMusicMode)
  useEffect(()=>{let live=true;preloadSoundPack(audioProfile).then(()=>{if(live)setAudioDiagnostic('Lydfiler klare · '+SOUND_PACK_NAMES[audioProfile]+' · '+(audioPack==='generative'?'KI lyd':'standard'))}).catch(e=>{if(live)setAudioDiagnostic('Lydfeil: '+e.message)});return()=>{live=false}},[audioProfile,audioPack])
  const audioPrefs=useRef({audioProfile,countdownAudio,vibration})
  audioPrefs.current={audioProfile,countdownAudio,vibration}
  useEffect(()=>{try{localStorage.setItem('garasjegym.timer.audio_profile',audioProfile);localStorage.setItem('garasjegym.timer.countdown_audio',countdownAudio?'on':'off');localStorage.setItem('garasjegym.timer.vibration',vibration?'on':'off')}catch{/* Valfritt */}},[audioProfile,countdownAudio,vibration])
  const [soundVolume,setSoundVolume]=useState(()=>{
    try{const raw=localStorage.getItem('garasjegym.timer.sound_volume');const saved=Number(raw);return raw!=null&&Number.isFinite(saved)&&saved>=0&&saved<=100?saved:100}catch{return 100}
  })
  const volumeRef=useRef(soundVolume)
  volumeRef.current=soundVolume
  useEffect(()=>{try{localStorage.setItem('garasjegym.timer.sound_volume',String(soundVolume))}catch{/* Valfritt */}},[soundVolume])
  const soundOnRef = useRef(soundOn)
  soundOnRef.current = soundOn
  useEffect(()=>{if(!soundOn){stopPackAudio(sharedTrainingAudioContext);stopDirectAudio()}},[soundOn])
  const lastCountdownCueRef = useRef({deadline:null,second:null})
  const lastRunningCueSecondRef = useRef(-1)
  const lastSamspelCueRef=useRef(null)
  const [showTimerSettings, setShowTimerSettings] = useState(false)
  const [stagePanel, setStagePanel] = useState(null)
  const instructionDialog=useRef(null),instructionTitle=useRef(null)
  useModalKeyboardFocus(stagePanel==='instruction',instructionDialog,instructionTitle,timerContainerRef)
  useEffect(()=>{if(stagePanel!=='instruction')return;const close=e=>{if(e.key==='Escape'){e.preventDefault();setStagePanel(null)}};document.addEventListener('keydown',close);return()=>document.removeEventListener('keydown',close)},[stagePanel])
  const [confirmReset, setConfirmReset] = useState(false)
  const [browserFullscreen, setBrowserFullscreen] = useState(false)
  const fullscreenTarget=()=>timerWindow?.root.current||timerContainerRef.current
  const deviceProfile = useDeviceProfile()
  const defaultPanelLayout={clock:{span:6,height:520},info:{span:3,height:360},laps:{span:3,height:360},music:{span:12,height:90}}
  const panelKey=(kind,layout=deviceProfile.layout)=>`garasjegym.timer.${kind}.${layout}`
  const [panelLayout,setPanelLayout]=useState(()=>{
    const layout=readDeviceProfile().layout
    try{return {...defaultPanelLayout,...JSON.parse(localStorage.getItem(`garasjegym.timer.panels.${layout}`)||localStorage.getItem('garasjegym.timer.panels')||'{}')}}
    catch{return defaultPanelLayout}
  })
  const [panelOrder,setPanelOrder]=useState(()=>{
    const layout=readDeviceProfile().layout
    try{return JSON.parse(localStorage.getItem(`garasjegym.timer.panelOrder.${layout}`)||localStorage.getItem('garasjegym.timer.panelOrder')||'["clock","info","laps","music"]')}
    catch{return ['clock','info','laps','music']}
  })
  const [lockedPanels,setLockedPanels]=useState(()=>{
    const layout=readDeviceProfile().layout
    try{return JSON.parse(localStorage.getItem(`garasjegym.timer.panelLocks.${layout}`)||localStorage.getItem('garasjegym.timer.panelLocks')||'{}')}
    catch{return {}}
  })
  const lastPanelLayoutKey=useRef(deviceProfile.layout)
  const skipPanelSave=useRef(false)
  useEffect(()=>{
    if(lastPanelLayoutKey.current===deviceProfile.layout)return
    lastPanelLayoutKey.current=deviceProfile.layout
    skipPanelSave.current=true
    try{
      setPanelLayout({...defaultPanelLayout,...JSON.parse(localStorage.getItem(panelKey('panels'))||'{}')})
      setPanelOrder(JSON.parse(localStorage.getItem(panelKey('panelOrder'))||'["clock","info","laps","music"]'))
      setLockedPanels(JSON.parse(localStorage.getItem(panelKey('panelLocks'))||'{}'))
    }catch{
      setPanelLayout(defaultPanelLayout);setPanelOrder(['clock','info','laps','music']);setLockedPanels({})
    }
  },[deviceProfile.layout])
  useEffect(()=>{
    if(skipPanelSave.current){skipPanelSave.current=false;return}
    if(lastPanelLayoutKey.current!==deviceProfile.layout)return
    try{
      localStorage.setItem(panelKey('panels'),JSON.stringify(panelLayout))
      localStorage.setItem(panelKey('panelOrder'),JSON.stringify(panelOrder))
      localStorage.setItem(panelKey('panelLocks'),JSON.stringify(lockedPanels))
    }catch{}
  },[panelLayout,panelOrder,lockedPanels,deviceProfile.layout])
  function resetPanelLayout(){setPanelLayout({clock:{span:6,height:520},info:{span:3,height:360},laps:{span:3,height:360},music:{span:12,height:90}});setPanelOrder(['clock','info','laps','music']);setLockedPanels({})}
  function applyLayoutPreset(preset){
    const presets={
      standard:{order:['clock','info','laps','music'],layout:{clock:{span:8,height:520},info:{span:4,height:360},laps:{span:4,height:300},music:{span:12,height:90}}},
      minimal:{order:['clock'],layout:{clock:{span:12,height:620},info:{span:4,height:300},laps:{span:4,height:260},music:{span:12,height:90}}},
      group:{order:['clock','info','laps','music'],layout:{clock:{span:8,height:600},info:{span:4,height:360},laps:{span:4,height:260},music:{span:12,height:90}}},
      pt:{order:['clock','info','laps'],layout:{clock:{span:7,height:520},info:{span:5,height:420},laps:{span:5,height:260},music:{span:12,height:90}}}
    }
    const selected=presets[preset]||presets.standard
    setPanelOrder(selected.order)
    setPanelLayout({...defaultPanelLayout,...selected.layout})
    setLockedPanels({})
    
  }

  const [appearance, setAppearance] = useState(() => {
    try { return { clockSize: 112, accent: '#f0a33a', ...(JSON.parse(localStorage.getItem('garasjegym.timer.appearance') || '{}')) } }
    catch { return { clockSize: 112, accent: '#f0a33a' } }
  })
  useEffect(() => { try { localStorage.setItem('garasjegym.timer.appearance', JSON.stringify(appearance)) } catch { /* Optional local preference. */ } }, [appearance])
  const schema = timerSettings?.workout_schema
  const vierkraft=groupStationFrame(schema?.parallel_station_round,elapsed)||vierkraftFrame(schema?.vierkraft_rotation,elapsed)
  const platformPlan=useMemo(()=>schema?.platform_studio&&!platformIssue(schema.platform_studio)?schema.platform_studio:null,[schema?.platform_studio])
  const platform=platformPlan?platformFrame(platformPlan,elapsed):null
  const platformDisplay=platform?<PlatformStations frame={platform} clock={clock} counts={platformCounts} running={running&&!stop} onCount={(key,delta,max)=>setPlatformCounts(old=>updatePlatformCounter(old,key,delta,max))}/>:null
  const liveInstruction=timerInstruction(schema,instructionSchema)
  const samspel=useMemo(()=>personalYgig&&format==='AMRAP'?youGoIGoConfig():samspelConfig(schema),[personalYgig,format,schema])
  const [useRelay,setUseRelay]=useState(resumeState?.partner_manual_relay===true)
  const presetRelay=partnerStationPlan(schema,format,wodName)
  const optionalRelay=!presetRelay&&!samspel&&format==='For Time'&&schema?.wod_engine?.participation==='partner'&&schema.wod_engine.collaboration==='parallel'&&Number.isInteger(Number(schema.planned_for_time_rounds))&&Number(schema.planned_for_time_rounds)>0&&Number(schema.planned_for_time_rounds)<=12&&schema.items?.length>0&&schema.items.every(x=>Number.isInteger(Number(x.reps))&&Number(x.reps)>0&&!x.is_rest&&!x.is_complex)
  const stationRelay=presetRelay||(optionalRelay&&useRelay?{rounds:Number(schema.planned_for_time_rounds),stations:Array.from({length:Number(schema.planned_for_time_rounds)},(_,i)=>({title:'Runde '+(i+1),cycles:1,indices:schema.items.map((_,j)=>j),moves:schema.items.map(x=>[x.exercise_name,Number(x.reps)])}))}:null)
  const relayFrame=partnerStationFrame(stationRelay,samspelSwaps.length,relayStarter)
  const relayChoice=optionalRelay&&!hasStarted&&!running&&countdownDeadline===null?<label><input type="checkbox" checked={useRelay} onChange={e=>setUseRelay(e.target.checked)}/> Byt mellom styrke og erg etter kvar tur</label>:null
  const sharedChipperTimer=format==='Chipper'&&samspelChipper(samspel)&&samspel.team_totals_only===true
  const soloTargets=format==='Chipper'&&!samspel&&!freeSplitTargets.length&&!personalYgig&&!personalSynkron&&(!schema?.wod_engine?.participation||schema.wod_engine.participation==='individual')&&exerciseList.length&&exerciseList.every(x=>!x.is_complex&&!x.is_rest&&!x.erg_max&&!x.reps_mode?.includes?.('amrap')&&(x.exercise_name||x.name)&&Number.isSafeInteger(Number(x.reps))&&Number(x.reps)>0)?exerciseList.map(x=>({exercise_name:x.exercise_name||x.name,target_reps:Number(x.reps),unit:'reps'})):[]
  const sharedTargets=format==='Chipper'&&samspelChipper(samspel)&&samspel.team_totals_only===true?samspel.targets:format==='Chipper'?(freeSplitTargets.length?freeSplitTargets:soloTargets):[]
  const guidedChipper=sharedTargets.length>0
  const doneCount=confirmedChipperCount(sharedTargets,chipperCount)
  const currentTarget=sharedTargets[doneCount]||null
  const nextTarget=sharedTargets[doneCount+1]||null
  const savedDuration = Number(schema?.duration_seconds) || 0
  const capDuration = Number(schema?.time_cap_seconds) || (Number(schema?.time_cap_minutes) || 0) * 60
  const isEMOM = isEmomFormat(format)
  const pairedEmom=samspelPairedEmom(samspel)
  const liveEngine=normalizeWodEngine(schema||{},{format})
  const unsupportedPartnerEmom=isEMOM&&!samspel&&(!!schema?.samspel||liveEngine.participation!=='individual'&&liveEngine.collaboration!=='synchronized')
  const matrixRuntime=amrapMatrixRuntime(schema?.items||[],prescriptionLevel,laps.length,{format,partner:!!samspel||liveEngine.participation!=='individual'||personalSynkron})
  const matrixCurrent=matrixRuntime.current
  const plannedAmrapRows=getWodSchemaItems(schema||{})
  const amrapPlan=liveAmrapPlan(plannedAmrapRows.length?plannedAmrapRows:exerciseList,format,!!samspel||liveEngine.participation!=='individual'||personalSynkron||personalYgig,prescriptionLevel,laps.length)
  const amrapIndicator=amrapPlan.current&&<strong className="gg-amrap-round-indicator" aria-live="polite" style={{fontSize:'clamp(13px, 4vw, 19px)',lineHeight:1.25,color:'#f2b45b'}}>Runde {laps.length+1} · No {amrapPlan.current} reps · Neste {amrapPlan.next} reps</strong>
  const partnerSetupIssue=(schema?.parallel_station_round&&!vierkraft?'Gruppetimeplanen er ugyldig. Opna byggaren.':null)||matrixRuntime.issue||amrapPlan.issue|| (unsupportedPartnerEmom?'Vel ein støtta Samspel-mal i WOD-byggaren før start.':pairedEmom&&(exerciseList.length!==samspel.tracks.length||exerciseList.some((item,i)=>(item.exercise_name||item.name)!==samspel.tracks[i]))?'Øvingslista stemmer ikkje med YGIG-oppsettet. Opna WOD-byggaren.':null)
  const emomCycle = Math.max(5,Math.min(3600,Math.round((pairedEmom||samspelClockedEmom(samspel))?samspel.switch_seconds:Number(emomEveryOverride)>0?Number(emomEveryOverride)*60:emomIntervalSeconds(format,schema?.interval))))
  const effectiveEmomWorkSeconds = pairedEmom?emomCycle:Math.max(1,Math.min(emomCycle,Number(workSeconds)||emomCycle))
  const effectiveEmomRestSeconds = pairedEmom?0:Math.max(0,Math.min(emomCycle-effectiveEmomWorkSeconds,Number(restSeconds)||0))
  const emomPhaseElapsed = elapsed % emomCycle
  const isEmomWorkPhase = emomPhaseElapsed < effectiveEmomWorkSeconds
  const emomPhaseAfterWork = Math.max(0,emomPhaseElapsed-effectiveEmomWorkSeconds)
  const isEmomRestPhase = !isEmomWorkPhase && emomPhaseAfterWork < effectiveEmomRestSeconds
  const emomPhaseRemaining = isEmomWorkPhase ? effectiveEmomWorkSeconds-emomPhaseElapsed : isEmomRestPhase ? effectiveEmomRestSeconds-emomPhaseAfterWork : emomCycle-emomPhaseElapsed
  const isTimedInterval = ['Tabata', 'Intervall', 'Tilpassa', 'Row Intervals'].includes(format)
  const isStationCircuit = format === 'Stasjonssirkel' || schema?.structure === 'station_circuit'
  const stationPlan = schema?.station_circuit || {}
  const stationList = Array.isArray(stationPlan.stations) && stationPlan.stations.length ? stationPlan.stations : (schema?.items || []).map((item,index)=>({...item,station_number:index+1}))
  const stationCount = Math.max(1, Number(stationPlan.station_count) || stationList.length || 1)
  const prepCountdown = schema?.prep_countdown===true
  const isCountdown = prepCountdown||samspelNoncompetitive(samspel)||['AMRAP', 'Nedteljing'].includes(format) || (['Couplet', 'Triplet'].includes(format) && schema?.combination_mode === 'AMRAP')
  const isForTime = ['For Time', 'Chipper'].includes(format) || (['Couplet', 'Triplet'].includes(format) && schema?.combination_mode === 'For Time')
  const roundSequence=!stationRelay&&!samspel&&['For Time','AMRAP','EMOM'].includes(format)?sharedRoundReps(schema?.items?.length?schema.items:exerciseList):[]
  const guidedPlan=!schema?.shared_buyin_single_confirm&&!stationRelay&&!samspel&&(format==='For Time'||['Couplet','Triplet'].includes(format)&&schema?.combination_mode==='For Time')?guidedRepPlan(schema?.items?.length===exerciseList.length&&schema.items.every((item,i)=>(item.exercise_name||item.name)===(exerciseList[i]?.exercise_name||exerciseList[i]?.name))?schema.items:exerciseList,prescriptionLevel):[]
  const guided=guidedRepProgress(guidedPlan,repStep),guidedReps=guidedPlan.length>0
  const circuitTarget=timedRoundTarget(schema,format,samspel||guidedReps||roundSequence.length||onEndSession||onEndPreparedSession)
  const plannedForTimeRounds=circuitTarget||(guidedReps?guidedPlan.at(-1).round:format==='For Time'?(roundSequence.length||(Number.isInteger(Number(schema?.planned_for_time_rounds))&&Number(schema.planned_for_time_rounds)>0?Number(schema.planned_for_time_rounds):0)):0)
  const standaloneRoundForTime=format==='For Time'&&!onEndSession&&!guidedReps&&plannedForTimeRounds>0
  const isDeathBy = format === 'Death By'
  const isLadder = format === 'Ladder'
    const ladderProgress=ladderStatus(ladderCompletedRounds,schema?.ladder,schema?.rounds??timerSettings?.rounds)
  const hasTimeCap = capDuration > 0 && !isCountdown && !isEMOM && !isTimedInterval && !isStationCircuit
  const fallbackDuration = Math.max(1, (Number(minutes) || 10) * 60 + (Number(seconds) || 0))
  const defaultTarget = Math.max(1, isCountdown && capDuration ? capDuration : hasTimeCap ? capDuration : savedDuration || fallbackDuration)
  const target = platformPlan?platformSeconds(platformPlan):Math.max(1, sharedClock?defaultTarget:(pairedEmom||samspelClockedEmom(samspel)||samspelNoncompetitive(samspel))?samspel.duration_seconds:Number(durationOverride) || defaultTarget)
   const deathByStatus=deathByTimerState(hasTimeCap?Math.min(elapsed,target):elapsed,deathByConfirmedRounds,schema?.ladder)
   const deathByCompletedRounds=deathByStatus.completedRounds
   const deathByPartialValid=deathByExtraReps!==''&&/^\d+$/.test(deathByExtraReps)&&Number(deathByExtraReps)<deathByStatus.targetReps
   const deathByPartial=isDeathBy&&deathByStatus.failed&&deathByPartialValid?Number(deathByExtraReps):null
  const effectiveWorkSeconds = Math.max(1, Number(workSeconds) || 1)
  const effectiveRestSeconds = Math.max(0, Number(restSeconds) || 0)
  const cycle = effectiveWorkSeconds + effectiveRestSeconds
  const intervalExerciseCount = Math.max(1, exerciseList.length || Number(schema?.interval_exercise_count) || 1)
   // Intervals and station circuits share one finite-slot calculation. It removes
  // the final transition, clamps the finished phase to zero, and counts completed rounds.
  const fixedSlotState = getFixedSlotTimerState({
    elapsed,
    workSeconds: effectiveWorkSeconds,
    restSeconds: effectiveRestSeconds,
    rounds,
    slotsPerRound: isStationCircuit ? stationCount : intervalExerciseCount,
    transitionLabel: isStationCircuit ? 'BYTE STASJON' : 'KVILE',
    includeFinalRest: isTimedInterval && schema?.include_final_rest===true,
  })
  const intervalTotal = fixedSlotState.totalSeconds
  const intervalExerciseIndex = fixedSlotState.currentSlotIndex % intervalExerciseCount
  const currentIntervalExercise = exerciseList[intervalExerciseIndex]?.exercise_name || exerciseList[intervalExerciseIndex]?.name || activeExercise
  const currentEmomRound = Math.min(Math.max(1,Math.ceil(target/emomCycle)),Math.floor(elapsed/emomCycle)+1)
  const hasExplicitEmomSlots = exerciseList.some(item=>String(item.minute_slot??item.minuteSlot??'').trim()!=='')
  const currentEmomExercises = exerciseList.filter(item=>String(item.minute_slot??item.minuteSlot??'').split(/[,\s;\/]+/).some(slot=>Number(slot)===currentEmomRound))
  const pairedFrame=pairedEmom?pairedEmomClock(samspel,elapsed):null
  const pairedSlot=pairedFrame?.current||null
  const activePrescription=pairedSlot&&ACTIVE_WOD_LEVELS.some(x=>x.id===pairedLevels[pairedSlot.worker]?.level)?pairedLevels[pairedSlot.worker].level:prescriptionLevel
  const currentEmomExercise = pairedSlot?exerciseList[pairedSlot.exerciseIndex]?.exercise_name||exerciseList[pairedSlot.exerciseIndex]?.name||'Øving':samspelDouble(samspel)?samspel.tracks.map((name,i)=>['A','B'][i]+' · '+name).join(' / '):currentEmomExercises.length
    ? currentEmomExercises.map(item=>item.is_rest?'Pause':item.exercise_name||item.name||'Øving').join(' + ')
    : hasExplicitEmomSlots ? 'Ingen øving for denne runden'
    : exerciseList.length>1 ? (exerciseList[(currentEmomRound-1)%exerciseList.length]?.exercise_name||exerciseList[(currentEmomRound-1)%exerciseList.length]?.name||activeExercise)
    : activeExercise
  const stationTotal = fixedSlotState.totalSeconds
  const timerLimitReached = (
    (isCountdown || isEMOM || isStationCircuit || hasTimeCap) && elapsed >= (isStationCircuit ? stationTotal : target)
  ) || (isTimedInterval && elapsed >= intervalTotal) || (isDeathBy && deathByStatus.failed)
  const totalTarget = isStationCircuit ? stationTotal : isTimedInterval ? intervalTotal : target
  const remainingTotal = Math.max(0, totalTarget - elapsed)
  const inWorkPhase = !fixedSlotState.isTransition && !fixedSlotState.isComplete
  const phaseRemaining = fixedSlotState.phaseRemaining
  const currentRound = (isStationCircuit || isTimedInterval)
    ? fixedSlotState.currentRound
    : isEMOM ? currentEmomRound
    : isDeathBy ? deathByStatus.round
    : isLadder ? ladderProgress.currentRound
    : Math.floor(elapsed / 60) + 1
  const currentPhase = platform?platform.phase:vierkraft ? vierkraft.phase : isStationCircuit || isTimedInterval
    ? fixedSlotState.phase
    : isEMOM ? (isEmomWorkPhase ? 'ARBEID' : isEmomRestPhase ? 'KVILE' : 'VENTAR')
    : isDeathBy ? (deathByStatus.roundConfirmed?'MÅLET ER NÅDD · VENTAR':'ARBEID')
    : isLadder ? 'ARBEID' : 'PÅGÅR'
  const primaryTime = platform?platform.remaining:vierkraft ? vierkraft.remaining : isCountdown ? remainingTotal
    : (isTimedInterval || isStationCircuit) ? phaseRemaining
    : isEMOM ? (timerLimitReached ? 0 : emomPhaseRemaining)
    : isDeathBy ? (timerLimitReached ? 0 : deathByStatus.secondsLeft)
    : elapsed

  function ensureAudioContext() {
    if (!soundOnRef.current || audioPrefs.current.audioProfile==='silent') return null
    try {
      requestTimerAudioMix()
      const AudioContextClass = window.AudioContext || window.webkitAudioContext
      if (!AudioContextClass) return null
      if (!sharedTrainingAudioContext || sharedTrainingAudioContext.state === 'closed') sharedTrainingAudioContext = new AudioContextClass()
      const context = sharedTrainingAudioContext
      if (context.state === 'suspended') context.resume()?.catch(()=>{})
      return context
    } catch { return null }
  }
  function playSignal(signal,{test=false}={}) {
    const prefs=audioPrefs.current
    if (!test && signal.startsWith('tick-')&&!prefs.countdownAudio) return
    if (prefs.vibration && !signal.startsWith('tick-')) {try{navigator.vibrate?.(signal==='finish'?[140,80,140]:100)}catch{}}
    if(!soundOnRef.current||volumeRef.current===0||prefs.audioProfile==='silent')return
    const context=ensureAudioContext()
    stopDirectAudio()
    playPackSignal(context,signal,volumeRef.current,prefs.audioProfile,{preview:test,format}).then(ok=>{if(ok&&test)setAudioDiagnostic('Web Audio spelar · '+SOUND_PACK_NAMES[prefs.audioProfile]+' · '+signal)}).catch(e=>setAudioDiagnostic('Lydfeil: '+e.message))
  }
  function directAudioTest(){
    const prefs=audioPrefs.current
    stopPackAudio(sharedTrainingAudioContext)
    playDirectPackSignal(prefs.audioProfile,testCue,volumeRef.current,format).then(()=>setAudioDiagnostic('Vanleg lydavspeling · '+SOUND_PACK_NAMES[prefs.audioProfile]+' · '+testCue)).catch(e=>setAudioDiagnostic('Lydfeil: '+e.message))
  }

  useEffect(() => {
    // Never erase an in-progress clock on the initial mount/StrictMode replay.
    if (lastTimerConfigKey.current === timerConfigKey) return
    lastTimerConfigKey.current = timerConfigKey
    setPlatformCounts({})
    confirmedEmomFinish.current=null
    timerRunStartedAt.current = null
    timerRunBaseElapsed.current = 0
    elapsedRef.current = 0
    clearManualAction(); setChipperCount(0);setChipperSplits([]);setChipperDone(false);chipperLockRef.current=0;chipperUndoLockRef.current=0;setElapsed(0); setRunning(false); setRound(1); setDeathByCompletedRounds(0);setDeathByExtraReps(''); setLadderCompletedRounds(0);setRepStep(0); setPhase('Klar'); setLaps([]); setSamspelSwaps([])
    setHasStarted(false); setCountdownDeadline(null); setCountdownRemaining(0); scheduledStartedAt.current = null
    setWorkSeconds(getDefaultWorkSeconds(format,timerSettings))
    setRestSeconds(getDefaultRestSeconds(format,timerSettings))
    setRounds(timerSettings?.rounds ?? timerSettings?.workout_schema?.station_circuit?.rounds ?? timerSettings?.workout_schema?.rounds ?? (format === 'Tabata' ? 8 : 5))
    setDurationOverride(null); setEmomEveryOverride(null)
  }, [timerConfigKey])

  // Opening a WOD prepares the clock. The athlete chooses a 10-second countdown
  // or an immediate start from the full-screen clock itself.
  useEffect(() => {
    if (!autoStartToken) return
    confirmedEmomFinish.current=null
    timerRunBaseElapsed.current = 0
    elapsedRef.current = 0
    timerRunStartedAt.current = null
    clearManualAction();setChipperCount(0);setChipperSplits([]);setChipperDone(false);chipperLockRef.current=0;chipperUndoLockRef.current=0;setElapsed(0)
    setRound(1)
    setDeathByCompletedRounds(0);setDeathByExtraReps('')
    setLadderCompletedRounds(0);setRepStep(0)
    setLaps([]); setSamspelSwaps([])
    setDurationOverride(null); setEmomEveryOverride(null)
    setWorkSeconds(getDefaultWorkSeconds(format,timerSettings))
    setRestSeconds(getDefaultRestSeconds(format,timerSettings))
    setRounds(timerSettings?.rounds ?? timerSettings?.workout_schema?.station_circuit?.rounds ?? timerSettings?.workout_schema?.rounds ?? (format === 'Tabata' ? 8 : 5))
    scheduledStartedAt.current = null
    setCountdownDeadline(null); setCountdownRemaining(0)
    setHasStarted(false)
    setPhase('Klar')
    setRunning(false)
  }, [autoStartToken])

  useEffect(() => {
    if (countdownDeadline === null) return undefined
    const refresh = () => {
      const secondsLeft = Math.max(0, Math.ceil((countdownDeadline - Date.now()) / 1000))
      setCountdownRemaining(secondsLeft)
      if (secondsLeft > 0) return
      // The original deadline is retained so a sleeping browser catches up.
      scheduledStartedAt.current = countdownDeadline
      setCountdownDeadline(null)
      setHasStarted(true)
      setPhase('PÅGÅR')
      setRunning(true)
      playSignal('start')
    }
    refresh()
    const id = window.setInterval(refresh, 150)
    document.addEventListener('visibilitychange', refresh)
    return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', refresh) }
  }, [countdownDeadline])

  useEffect(() => {
    if (countdownDeadline === null) { lastCountdownCueRef.current = {deadline:null,second:null}; return }
    const last = lastCountdownCueRef.current
    if (last.deadline !== countdownDeadline) lastCountdownCueRef.current = {deadline:countdownDeadline,second:null}
    const signal = countdownSignal(countdownRemaining)
    if (signal && signal !== 'start' && lastCountdownCueRef.current.second !== countdownRemaining) {
      lastCountdownCueRef.current.second = countdownRemaining
      playSignal(signal)
    }
  }, [countdownDeadline, countdownRemaining])

  useEffect(() => {
    if (!stop) return
    setCountdownDeadline(null);setCountdownRemaining(0);scheduledStartedAt.current=null
    setRunning(false)
    if (!timerWindow&&document.fullscreenElement&&document.fullscreenElement === fullscreenTarget()) {
      document.exitFullscreen?.().catch(() => {})
    }
  }, [stop])
  useEffect(() => {
    const sync = () => setBrowserFullscreen(Boolean(document.fullscreenElement&&document.fullscreenElement===fullscreenTarget()))
    sync()
    document.addEventListener('fullscreenchange', sync)
    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])
  const stageVisible = focused && !stop && visible
  useEffect(() => {
    if (!stageVisible) return undefined
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = previousOverflow }
  }, [stageVisible])

  // Derive elapsed time from wall-clock timestamps. Interval callbacks only refresh
  // the display; they never accumulate time, so background throttling cannot create drift.
  const timerRunStartedAt = useRef(null)
  const timerRunBaseElapsed = useRef(0)
  const elapsedRef = useRef(elapsed)
  useEffect(() => { elapsedRef.current = elapsed }, [elapsed])
  useEffect(() => {
    if (running) {
      timerRunBaseElapsed.current = elapsedRef.current
      timerRunStartedAt.current = scheduledStartedAt.current ?? Date.now()
      scheduledStartedAt.current = null
      const refresh = () => {
        if (timerRunStartedAt.current == null) return
        const nextElapsed = elapsedSecondsFromTimestamp(timerRunStartedAt.current, timerRunBaseElapsed.current)
        setElapsed(current => current === nextElapsed ? current : nextElapsed)
      }
      refresh()
      const id = window.setInterval(refresh, 200)
      document.addEventListener('visibilitychange', refresh)
      return () => { window.clearInterval(id); document.removeEventListener('visibilitychange', refresh) }
    }
    if (timerRunStartedAt.current != null) {
      const finalElapsed = elapsedSecondsFromTimestamp(timerRunStartedAt.current, timerRunBaseElapsed.current)
      timerRunStartedAt.current = null
      setElapsed(current => Math.max(current, finalElapsed))
    }
    return undefined
  }, [running])

  const samspelContext=samspel?{rounds:laps.length,elapsed,target,manualSwaps:samspelSwaps}:null
  const samspelIndex=samspelContext?samspelSwapIndex(samspel,samspelContext):null
  const samspelLive=samspelContext?samspelRotation(samspel,samspelContext):null
  useEffect(()=>{const cue=samspelCueStep(lastSamspelCueRef.current,samspelIndex,{running,finished:timerLimitReached});lastSamspelCueRef.current=cue.next;if(cue.signal)playSignal(cue.signal)},[samspelIndex,running,timerLimitReached])
  useEffect(() => { onSnapshot({ elapsed, laps,...(stationRelay?{partner_manual_relay:useRelay,partner_station_starter:relayStarter,partner_station_totals:partnerStationTotals(stationRelay,samspelSwaps,elapsed,relayStarter)}:{}),...(platformPlan?{platform_counts:platformCounts}:{}),standalone_for_time_partial:standaloneRoundForTime&&phase==='AVBROTEN',guided_rep_count:guidedReps?guided.count:null,guided_rep_total:guidedReps?guided.total:null,guided_confirmed_reps:guidedReps?guided.reps:null,shortened:confirmedEmomFinish.current?.shortened===true, chipper_confirmed_count:guidedChipper?doneCount:null,chipper_splits:guidedChipper?chipperSplits:[],chipper_all_goals_confirmed:format==='Chipper'&&chipperDone, samspel_roles:samspelLive?samspelStationLabels(samspel,samspelLive.roles):null,samspel_next_switch:samspelLive?.nextSwitchSeconds??null,samspel_rotation:samspelIndex,ghost_target:target, samspel_swaps:stationRelay||samspelIsManual(samspel)?samspelSwaps:[], roundsCompleted: isDeathBy ? deathByCompletedRounds : isLadder ? ladderCompletedRounds : (isStationCircuit||isTimedInterval) ? fixedSlotState.roundsCompleted : isEMOM ? (confirmedEmomFinish.current?.rounds??Math.min(Math.floor(target/emomCycle),Math.floor(elapsed/emomCycle))) : guidedReps?guided.rounds:(isAmrap||plannedForTimeRounds) ? laps.length : round, death_by_completed_rounds:isDeathBy?deathByCompletedRounds:null, death_by_failed_round:isDeathBy?deathByStatus.failedRound:null, death_by_interval_seconds:isDeathBy?deathByStatus.intervalSeconds:null,death_by_extra_reps:deathByPartial, ladder_completed_rounds:isLadder?ladderCompletedRounds:null, ladder_finished:isLadder?ladderProgress.finished:null, phase, running, remaining:remainingTotal, displayTime:primaryTime, countdown:isCountdown||isEMOM||isDeathBy||isTimedInterval||isStationCircuit||hasTimeCap, currentRound, hasStarted, countdownDeadline, savedAt:Date.now() }) }, [elapsed, laps, relayStarter,useRelay,chipperSplits,platformPlan,platformCounts,standaloneRoundForTime, repStep, guidedReps, chipperDone, doneCount, guidedChipper, target, samspelIndex, samspelSwaps, samspel, round, deathByCompletedRounds,deathByPartial, ladderCompletedRounds, phase, running, isCountdown, isDeathBy, onSnapshot, isStationCircuit, cycle, stationCount, stationPlan.rounds, schema?.rounds, rounds, remainingTotal, primaryTime, currentRound, hasStarted, countdownDeadline])

  useEffect(() => {
    if (!running) return
    if (lastRunningCueSecondRef.current === elapsed) return
    lastRunningCueSecondRef.current = elapsed
    if (timerLimitReached) {
      const finishAt = isDeathBy&&deathByStatus.failed ? deathByStatus.failureAt : isStationCircuit ? stationTotal : isTimedInterval ? intervalTotal : target
      setElapsed(clampElapsedToTarget(elapsed, finishAt))
      timerRunStartedAt.current = null
      setRunning(false)
      setPhase(isDeathBy&&deathByStatus.failed ? 'FERDIG' : hasTimeCap ? 'TIDSGRENSE' : 'FERDIG')
      playSignal('finish')
      return
    }
    if(platform){const signal=runningTimerSignal({secondsToBoundary:platform.remaining,phaseChanged:platform.boundary});if(signal)playSignal(signal==='transition'?platform.signal:signal);return}
    if(vierkraft){const signal=runningTimerSignal({secondsToBoundary:vierkraft.remaining,phaseChanged:vierkraft.boundary});if(signal)playSignal(signal==='transition'?vierkraft.signal:signal);return}
    const phaseChanged = elapsed > 0 && (((isTimedInterval || isStationCircuit) && (elapsed % cycle === 0 || elapsed % cycle === effectiveWorkSeconds)) ||
      (isEMOM && elapsed > 0 && (elapsed % emomCycle === 0 || elapsed % emomCycle === effectiveEmomWorkSeconds || elapsed % emomCycle === effectiveEmomWorkSeconds+effectiveEmomRestSeconds)) ||
      (isDeathBy && elapsed > 0 && elapsed % deathByStatus.intervalSeconds === 0))
    const secondsToBoundary = secondsToTimerBoundary({format,elapsed,remainingTotal,phaseRemaining,emomPhaseRemaining,isTimedInterval,isStationCircuit,isEMOM,isCountdown,hasTimeCap,isDeathBy,deathByIntervalSeconds:deathByStatus.intervalSeconds})
    const signal = runningTimerSignal({secondsToBoundary,phaseChanged})
    if (signal) playSignal(signal === 'transition' ? (isDeathBy || (isEMOM && isEmomWorkPhase) || ((isTimedInterval || isStationCircuit) && inWorkPhase) ? 'round' : isStationCircuit || (isEMOM&&!isEmomRestPhase) ? 'station' : 'rest') : signal)
  }, [elapsed, running, timerLimitReached, target, capDuration, hasTimeCap, isCountdown, isEMOM, isDeathBy, deathByStatus.failed, deathByStatus.failureAt, deathByStatus.intervalSeconds, isTimedInterval, isStationCircuit, intervalTotal, stationTotal, cycle, emomCycle, effectiveWorkSeconds, effectiveEmomWorkSeconds, effectiveEmomRestSeconds])

  useEffect(() => {
    // Do not let the ordinary phase refresh overwrite FERDIG / TIDSGRENSE.
    if (running && !timerLimitReached) setPhase(currentPhase)
  }, [elapsed, running, currentPhase, timerLimitReached])

  async function toggleFocus() {
    if (!focused) {
      setFocused(true)
    } else {
      try { if (document.fullscreenElement&&document.fullscreenElement===fullscreenTarget()) await document.exitFullscreen?.() } catch { /* Ignorer. */ }
      setStagePanel(null)
      setFocused(false)
    }
  }

  async function toggleBrowserFullscreen() {
    try {
      if (document.fullscreenElement&&document.fullscreenElement===fullscreenTarget()) await document.exitFullscreen?.()
      else await fullscreenTarget()?.requestFullscreen?.()
    } catch { /* CSS-flata fungerer òg når nettlesaren nektar ekte fullskjerm. */ }
  }

  async function returnToApp() {
    try { if (document.fullscreenElement&&document.fullscreenElement===fullscreenTarget()) await document.exitFullscreen?.() } catch { /* CSS-biletet kan lukkast utan Fullscreen API. */ }
    setStagePanel(null)
    onBackground()
  }

  const isAmrap = format === 'AMRAP' || (['Couplet','Triplet'].includes(format) && schema?.combination_mode === 'AMRAP')
  const isStopwatch = ['Stoppeklokke', 'Fri trening', 'Strength', 'Pyramid', 'Superset', 'Complex', 'Eigen økt'].includes(format) ||
    (['Couplet', 'Triplet'].includes(format) && schema?.combination_mode === 'Open')
  const showTimeCap = hasTimeCap
  const roundsShown = isTimedInterval ? Math.min(currentRound, Number(rounds)) : currentRound
  const completedRounds = guidedReps?guided.rounds:(isAmrap||plannedForTimeRounds) ? laps.length : isLadder ? ladderCompletedRounds : isEMOM ? Math.min(Math.floor(target/emomCycle),Math.floor(elapsed/emomCycle)) : (isStationCircuit||isTimedInterval) ? fixedSlotState.roundsCompleted : round
  const ghostKey=useMemo(()=>ghostWod?ghostSignature({wodId:ghostWod.id,format,level:prescriptionLevel,seconds:target,parts:cardParts(ghostWod),schema}):null,[ghostWod,format,prescriptionLevel,target,schema])
  const ghost=useMemo(()=>findRoundGhost(previousLogs,ghostKey),[previousLogs,ghostKey])
  const pace=showGhost?ghostPace(ghost,laps,elapsed):null
  const ghostDisplay=ghost&&<div className="gg-round-ghost"><button type="button" className="text-button" aria-expanded={showGhost} onClick={()=>setShowGhost(v=>!v)}>Ghost · {showGhost?'Skjul':'Vis'}</button>{pace&&<><strong>Du {pace.ownRounds} · Ghost {pace.ghostRounds}</strong>{pace.delta!==null&&<small>{pace.delta===0?'Lik rundetid':clock(Math.abs(pace.delta))+(pace.delta>0?' bak':' framfor')+' ved same runde'}</small>}<details><summary>Grunnlag</summary><small>{ghost.date} · same planlagde dosering. Faktisk belastning kan vera ulik.</small></details></>}</div>
  const samspelState=samspelLive
  const samspelManual=samspelIsManual(samspel)
  const swapLocked=!running||timerLimitReached||(samspelSwaps.length>0&&elapsed-samspelSwaps[samspelSwaps.length-1]<2)
  const samspelSwapButton=samspelManual&&<button type="button" className="gg-samspel-swap" disabled={swapLocked} onClick={()=>setSamspelSwaps(old=>appendSamspelSwap(samspel,old,{elapsed,running,target}))}><strong>{samspelRelay(samspel)?'NESTE UTØVAR':'BYT ROLLE'}</strong><small>{samspelSwaps.length} byte{running&&swapLocked?' · vent':''}</small></button>
  const samspelDisplay=samspelState&&<div className="gg-samspel-live" aria-label="Aktuelle partnarroller"><div className="gg-samspel-roles" data-count={samspelState.roles.length}>{samspelStationLabels(samspel,samspelState.roles).map((role,i)=><span key={i} className={(['AMRAP','Kvalitet','EMOM','Styrke','Arbeid'].includes(role)||String(role).startsWith('Arbeid · '))?'gg-samspel-amrap':'gg-samspel-erg'}><small>P{i+1}</small> {role}</span>)}</div>{samspelState.timed&&samspelState.nextSwitchSeconds!==null&&<div className="gg-samspel-next"><small>{running?'BYTE OM':'TID TIL BYTE'}</small><strong>{clock(samspelState.nextSwitchSeconds)}</strong></div>}<details className="gg-samspel-info"><summary>! Byteregel{samspelManual?' · '+samspelSwaps.length+' byte':''}</summary><small>{personalYgig?'Éin arbeider, éin kviler. Byt etter kvar runde. Registrer berre dine eigne rundar og reps etterpå.':samspelRoundInstruction(samspel)}</small>{samspelStationRows(samspel).filter(s=>s.task==='strength').map(s=><small key={s.slot}><strong>{s.label}</strong> · {s.instruction}</small>)}{samspelManual&&<button type="button" className="text-button" disabled={!samspelSwaps.length||running||timerLimitReached} onClick={()=>setSamspelSwaps(old=>old.slice(0,-1))}>Angra siste byte (ved pause)</button>}</details></div>
  const lapAction = () => { if(!running||timerLimitReached||matrixRuntime.issue||!claimManualAction('round'))return; setLaps(value => [...value, splitDuration(elapsed, value)]); setRound(value => value + 1); if(plannedForTimeRounds&&laps.length+1>=plannedForTimeRounds){setRunning(false);setPhase('FERDIG');playSignal('finish')}else if(!samspel||samspelIsTimed(samspel)||samspelIsManual(samspel))playSignal('registered') }
  const confirmPartnerStation=()=>{
    const at=timerRunStartedAt.current===null?elapsed:Math.max(elapsed,elapsedSecondsFromTimestamp(timerRunStartedAt.current,timerRunBaseElapsed.current))
    if(!relayFrame||relayFrame.complete||!running||timerLimitReached||hasTimeCap&&at>=capDuration||(samspelSwaps.length&&at-samspelSwaps.at(-1)<2)||!claimManualAction('partner-station'))return
    setSamspelSwaps(old=>[...old,at])
    if(relayFrame.roundEnds){setLaps(old=>[...old,splitDuration(at,old)]);setRound(n=>n+1)}
    if(relayFrame.count+1===relayFrame.total){timerRunStartedAt.current=null;setElapsed(at);setRunning(false);setPhase('FERDIG');playSignal('finish')}
    else playSignal('registered')
  }
  const undoPartnerStation=()=>{
    if(!relayFrame||!relayFrame.count||running||timerLimitReached||relayFrame.complete)return
    setSamspelSwaps(old=>old.slice(0,-1))
    if(relayFrame.count%2===0){setLaps(old=>old.slice(0,-1));setRound(n=>Math.max(1,n-1))}
    clearManualAction()
  }
  const splitAction = () => { if(!running||timerLimitReached||!claimManualAction('split'))return; setLaps(value => [...value, splitDuration(elapsed, value)]); playSignal('registered') }
  const undoManualAction=()=>{
    const kind=lastManualAction.current
    if(!['round','split'].includes(kind)||!laps.length)return
    lastManualAction.current=null;setCanUndoManual(false)
    setLaps(value=>value.slice(0,-1))
    if(kind==='round'){
      setRound(value=>Math.max(1,value-1))
      // Undo a confirmed final round without silently restarting the clock.
      if(plannedForTimeRounds&&phase==='FERDIG'&&laps.length>=plannedForTimeRounds)setPhase('PAUSE')
    }
  }
  const beginWorkout = (withCountdown = false) => {
    if (hasStarted || running || countdownDeadline !== null || partnerSetupIssue) return
    const audioContext=ensureAudioContext() // Unlock and prepare the actual WAV samples from the user gesture.
    if(audioContext)unlockSoundPack(audioContext,audioPrefs.current.audioProfile).catch(e=>setAudioDiagnostic('Lydfeil: '+e.message))
    if (withCountdown) {
      setCountdownRemaining(10)
      setCountdownDeadline(Date.now() + 10000)
      setPhase('NEDTELJING')
      return
    }
    setHasStarted(true); setPhase('PÅGÅR'); setRunning(true); playSignal('start')
  }
  const autoLaunchRef = useRef(false)
  useEffect(()=>{if(autoStartOnMount&&!autoLaunchRef.current){autoLaunchRef.current=true;beginWorkout(false)}},[autoStartOnMount])
  const finishCurrent=(allGoalsConfirmed=false,confirmedCount=doneCount,endSession=false,includeCurrentEmom=false,confirmedRepSteps=repStep,confirmedSplits=chipperSplits)=>{const confirmed=guidedRepProgress(guidedPlan,confirmedRepSteps);const finalElapsed=timerRunStartedAt.current===null?elapsed:Math.max(elapsed,elapsedSecondsFromTimestamp(timerRunStartedAt.current,timerRunBaseElapsed.current));const finalPhase=phase==='TIDSGRENSE'||hasTimeCap&&finalElapsed>=capDuration?'TIDSGRENSE':guidedChipper&&!allGoalsConfirmed||guidedReps&&!confirmed.complete||endSession&&!stageIsComplete||standaloneRoundForTime&&laps.length<plannedForTimeRounds?'AVBROTEN':isDeathBy&&deathByStatus.failed?'FERDIG':'FULLFØRT';const frozenElapsed=isCountdown?Math.min(target,finalElapsed):hasTimeCap?Math.min(capDuration,finalElapsed):finalElapsed;setChipperDone(format==='Chipper'&&allGoalsConfirmed===true&&finalPhase!=='TIDSGRENSE');timerRunStartedAt.current=null;scheduledStartedAt.current=null;setCountdownDeadline(null);setCountdownRemaining(0);setElapsed(frozenElapsed);setRunning(false);setPhase(finalPhase);stopPackAudio(sharedTrainingAudioContext);stopDirectAudio();const shortened=!endSession&&isEMOM&&!samspel&&frozenElapsed<target;if(shortened)confirmedEmomFinish.current={rounds:completedEmomSlots(frozenElapsed,emomCycle,target,includeCurrentEmom),shortened:true};const finalSnapshot={elapsed:frozenElapsed,...(stationRelay?{partner_manual_relay:useRelay,partner_station_starter:relayStarter,partner_station_totals:partnerStationTotals(stationRelay,samspelSwaps,frozenElapsed,relayStarter)}:{}),...(platformPlan?{platform_counts:platformCounts}:{}),standalone_for_time_partial:standaloneRoundForTime&&finalPhase==='AVBROTEN',guided_rep_count:guidedReps?confirmed.count:null,guided_rep_total:guidedReps?confirmed.total:null,guided_confirmed_reps:guidedReps?confirmed.reps:null,shortened,chipper_splits:guidedChipper?normalizeChipperSplits(confirmedSplits,confirmedCount,frozenElapsed):[],chipper_confirmed_count:guidedChipper?(allGoalsConfirmed&&finalPhase!=='TIDSGRENSE'?sharedTargets.length:confirmedCount):null,chipper_all_goals_confirmed:format==='Chipper'&&allGoalsConfirmed===true&&finalPhase!=='TIDSGRENSE',laps:[...laps],ghost_target:target,samspel_swaps:stationRelay||samspelIsManual(samspel)?[...samspelSwaps]:[],samspel_roles:samspelLive?samspelStationLabels(samspel,samspelLive.roles):null,samspel_next_switch:null,samspel_rotation:samspelIndex,roundsCompleted:guidedReps?confirmed.rounds:isDeathBy?deathByCompletedRounds:isLadder?ladderCompletedRounds:(isAmrap||plannedForTimeRounds)?laps.length:(isStationCircuit||isTimedInterval)?fixedSlotState.roundsCompleted:isEMOM?completedEmomSlots(frozenElapsed,emomCycle,target,includeCurrentEmom):round,death_by_completed_rounds:isDeathBy?deathByCompletedRounds:null,death_by_failed_round:isDeathBy?deathByStatus.failedRound:null,death_by_interval_seconds:isDeathBy?deathByStatus.intervalSeconds:null,death_by_extra_reps:deathByPartial,ladder_completed_rounds:isLadder?ladderCompletedRounds:null,ladder_finished:isLadder?ladderProgress.finished:null,phase:finalPhase,hasStarted,running:false,savedAt:Date.now()};if(endSession&&onEndSession)onEndSession(finalSnapshot);else onFinish(finalSnapshot)}
  const confirmRepStep=()=>{
    if(!guidedReps||!guided.current||!running||timerLimitReached||!claimManualAction('guided-rep'))return
    const next=guided.count+1;setRepStep(next)
    if(next===guided.total){finishCurrent(false,doneCount,false,false,next);playSignal('finish')}else playSignal('registered')
  }
  const undoRepStep=()=>{if(!guidedReps||!guided.count||stageIsComplete)return;setRepStep(n=>Math.max(0,n-1));manualActionDeadline.current=0;setManualLockUntil(0);setManualLockSeconds(0)}
  const confirmChipperTarget=()=>{const actual=timerRunStartedAt.current===null?elapsed:Math.max(elapsed,elapsedSecondsFromTimestamp(timerRunStartedAt.current,timerRunBaseElapsed.current));const next=nextChipperCount(sharedTargets,doneCount,{running,elapsed:actual,cap:hasTimeCap?capDuration:0,locked:Date.now()<chipperLockRef.current});if(next===doneCount)return;chipperLockRef.current=Date.now()+1500;const splits=appendChipperSplit(chipperSplits,sharedTargets,doneCount,actual);setChipperSplits(splits);setChipperCount(next);if(next===sharedTargets.length)finishCurrent(true,next,false,false,repStep,splits);else playSignal('registered')}
  const undoChipperTarget=()=>{
    const now=Date.now()
    if(!doneCount||stageIsComplete||now<chipperUndoLockRef.current)return
    // Allow an immediate correction after confirming, but not a second undo on the same double tap.
    chipperUndoLockRef.current=now+1500
    chipperLockRef.current=now+1500
    setChipperSplits(old=>old.filter(row=>row.index<doneCount-1));setChipperCount(n=>Math.max(0,n-1))
  }
  const completeDeathByRound=()=>{const actual=timerRunStartedAt.current===null?elapsed:Math.max(elapsed,elapsedSecondsFromTimestamp(timerRunStartedAt.current,timerRunBaseElapsed.current));const current=deathByTimerState(actual,deathByConfirmedRounds,schema?.ladder);if(!isDeathBy||!running||!current.canConfirm||timerLimitReached||!claimManualAction('death'))return;setDeathByCompletedRounds(current.round);playSignal('registered')}
  const completeLadderRound=()=>{if(!isLadder||!running||ladderProgress.finished||timerLimitReached||!claimManualAction('ladder'))return;const count=ladderCompletedRounds+1;const next=ladderStatus(count,schema?.ladder,schema?.rounds??timerSettings?.rounds);setLadderCompletedRounds(count);setLaps(value=>[...value,splitDuration(elapsed,value)]);if(next.finished){setRunning(false);setPhase('FERDIG');playSignal('finish')}else playSignal('registered')}
  const toggleRunning = () => { if(!hasStarted)setChipperDone(false);if (countdownDeadline !== null) { stopPackAudio(sharedTrainingAudioContext);setCountdownDeadline(null);setCountdownRemaining(0);setPhase('Klar');return } if (!hasStarted) { beginWorkout(false); return } if (running) { stopPackAudio(sharedTrainingAudioContext);setRunning(false); setPhase('PAUSE'); return } if (phase === 'FERDIG' || phase === 'TIDSGRENSE' || phase === 'FULLFØRT' || phase === 'AVBROTEN') return; setPhase('PÅGÅR'); setRunning(true) }
  const visibleStationIndex = Math.min(stationCount - 1, fixedSlotState.currentSlotIndex % stationCount)
  const currentStationName = stationList[visibleStationIndex]?.exercise_name || stationList[visibleStationIndex]?.name || `Stasjon ${visibleStationIndex + 1}`
  const stageExerciseName = guidedReps?(guided.current?.name||'Alle øvingar ferdige'):guidedChipper?(currentTarget?.exercise_name||'Alle mål ferdige'):isStationCircuit ? currentStationName : isTimedInterval ? currentIntervalExercise : isEMOM ? currentEmomExercise : activeExercise || exerciseList[0]?.exercise_name || exerciseList[0]?.name || ''
  const stageIsComplete = phase === 'FERDIG' || phase === 'TIDSGRENSE' || phase==='FULLFØRT' || phase==='AVBROTEN'
  // A rotation wraps only if the programmed plan still has another work slot.
  const lastSlot = (isStationCircuit || isTimedInterval)
    ? fixedSlotState.currentSlotIndex + 1 >= fixedSlotState.totalSlots
    : isEMOM && currentEmomRound >= Math.ceil(target / emomCycle)
  const stageNextExercise = stageIsComplete || lastSlot ? '' : guidedReps?(guided.next?guided.next.reps+' reps · '+guided.next.name:''):guidedChipper?(nextTarget?.exercise_name||''):pairedEmom?(pairedFrame?.next?'P'+pairedFrame.next.worker+' · '+samspel.tracks[pairedFrame.next.exerciseIndex]:''):samspelDouble(samspel)?'':isEMOM?emomExerciseIndices(exerciseList,currentEmomRound+1).map(i=>exerciseList[i]?.exercise_name||exerciseList[i]?.name).filter(Boolean).join(' + '):isStationCircuit ? stationList[(visibleStationIndex + 1) % stationCount]?.exercise_name : isTimedInterval ? exerciseList[(intervalExerciseIndex + 1) % intervalExerciseCount]?.exercise_name : nextExercise
  const stageTimeLabel = platform?platform.phase+' ATT':vierkraft ? vierkraft.phase+' ATT' : timerLimitReached && (isStationCircuit || isTimedInterval || isEMOM) ? 'TID ATT' : isDeathBy ? 'INTERVALL ATT' : isCountdown ? 'TID ATT' : isStationCircuit ? (inWorkPhase ? 'ARBEID ATT' : 'BYTE ATT') : isTimedInterval ? (inWorkPhase ? 'ARBEID ATT' : 'KVILE ATT') : isEMOM ? (isEmomWorkPhase ? 'ARBEID ATT' : isEmomRestPhase ? 'KVILE ATT' : 'NESTE START') : 'MEDGÅTT TID'
  // The hardware reads the same clock as the display. Count-up seconds must
  // never be interpreted as a warning before a transition.
  const controlGroup=!!(platform||vierkraft||isStationCircuit||samspel||personalSynkron||/GRUPPE|FELLESØKT/i.test(originLabel))
  const controlPhase=platform?(platform.between||platform.swap?'swap':'work')
    :vierkraft?(vierkraft.swap?'swap':vierkraft.phase==='KVILE'?'rest':'work')
    :isStationCircuit&&!inWorkPhase?'swap'
    :(isTimedInterval&&!inWorkPhase)||(isEMOM&&!isEmomWorkPhase)?'rest':'work'
  const controlRemaining=countdownDeadline!==null?countdownRemaining:
    running&&(platform||vierkraft||isCountdown||isStationCircuit||isTimedInterval||isEMOM||isDeathBy)?primaryTime:undefined
  const stageLapLabel = (isAmrap||isLadder||plannedForTimeRounds) ? 'RUNDETIDER' : 'MELLOMTIDER'
  const stageLapHistory = useMemo(()=>summarizeLapSplits(laps),[laps])
  const portraitLapsRef = useRef(null)
  const landscapeLapsRef = useRef(null)
  useEffect(()=>{
    for(const rail of [portraitLapsRef.current,landscapeLapsRef.current]){
      if(!rail)continue
      rail.scrollLeft=rail.scrollWidth
      rail.scrollTop=rail.scrollHeight
    }
  },[laps.length])
  // Keep the complete WOD visible, including repeated exercises and pauses.
  // The selected level also carries side instructions such as Høgre/Venstre.
  const prTestItem=exerciseList.length===1&&['1RM','3RM','5RM'].includes(exerciseList[0]?.prProtocol)?exerciseList[0]:null
  const stageRows = (isStationCircuit ? stationList : exerciseList).map(item => {
    const savedLevel=item.prescription_levels?.[activePrescription] || item.levels?.[activePrescription]
    const missingLevel=!!(item.prescription_levels||item.levels)&&!savedLevel
    const setReps=(item.sets||[]).map(set=>String(set.reps??'').trim()).filter(Boolean)
    const uniqueReps=[...new Set(setReps)]
    const rawReps=savedLevel?.reps != null ? String(savedLevel.reps).trim() : uniqueReps.join(' / ') || String(item.reps??'').trim()
    const reps=guidedReps?String(guidedPlan.find(step=>step.index===exerciseList.indexOf(item)&&step.round===(guided.current?.round||plannedForTimeRounds))?.reps||''):isDeathBy ? String(deathByStatus.targetReps) : isLadder ? String(ladderProgress.targetReps||'') : amrapPlan.current?String(amrapPlan.current):roundSequence.length?repsAtRound(rawReps,isEMOM?currentEmomRound-1:laps.length,{cycle:format==='AMRAP'||isEMOM}):rawReps
    const side=getWodSideLabel(item,activePrescription)
    const details=item.is_rest?[`${Number(item.rest_duration_seconds)||30} sek`]:[
      reps ? `${!isEMOM&&!isDeathBy&&!isLadder&&['Eigen økt','Stoppeklokke','Strength','Superset','Pyramid'].includes(format)&&Number(savedLevel?.sets)>1?savedLevel.sets+' × ':''}${reps} reps${side==='per side'?' per side':''}` : '',
      prescribedHeightLabel(savedLevel,pairedSlot?'common':doseVariant),
      savedLevel?.durationSeconds ? `${savedLevel.durationSeconds} sek` : '',
      savedLevel?.distanceMeters ? `${savedLevel.distanceMeters} m` : '',
      savedLevel?.calories ? `${savedLevel.calories} cal` : '',
      savedLevel?.loadMode==='kg'? prescribedKgLabel(savedLevel,pairedSlot?'common':doseVariant,item):'',
      savedLevel?.loadMode==='bodyweight'?'Kroppsvekt':'',
      savedLevel?.loadMode==='percent'&&savedLevel.percent1rm?savedLevel.percent1rm+' % 1RM':'',
      savedLevel?.loadMode==='rir'&&String(savedLevel.rirRange||(savedLevel.rir??'')).trim()?'RIR '+(savedLevel.rirRange||savedLevel.rir):'',
      side && side!=='per side' ? side : '',
    ]
    return {
      id:item.key||item.exercise_id||item.station_number||item.exercise_name,
      name:item.is_rest?'Pause':item.exercise_name||item.name||'Øving',
      dose:item.is_rest?details.filter(Boolean).join(' · '):missingLevel?'Ikkje dosert på valt nivå':details.filter(Boolean).join(' · ')||item.prescription_label||'',
      description:item.description||item.instructions||item.notes||'',
      equipment:item.equipment||'',
      previous:previousExerciseResult(previousLogs,item),
      muscleItem:item,
      steps:Array.isArray(item.complex_steps)?item.complex_steps:[],
    }
  })
  const relayRows=(station,worker)=>station.indices.map((index,i)=>{const row=stageRows[index];const move=station.moves[i];return <div key={index} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8}}><strong><ExerciseMark exercise={{name:worker==='B'&&station.variant?station.variant[i]:row?.name,equipment:worker==='B'&&station.variant?'Medisinball':row?.equipment}} size={28}/> {move[1]} × {worker==='B'&&station.variant?station.variant[i]:row?.name}</strong></div>})
  const relayPanel=relayFrame&&<section className="gg-current-doses" aria-label="Partnerstasjon"><strong>{relayFrame.complete?'ALLE STASJONAR FERDIGE':'SYKLUS '+relayFrame.round+'/'+stationRelay.rounds}</strong>{!hasStarted&&!running&&countdownDeadline===null&&<div className="gg-flow-level-buttons" role="group" aria-label="Kven startar på styrke?">{['A','B'].map(slot=><button type="button" key={slot} aria-pressed={relayStarter===slot} className={relayStarter===slot?'selected':''} onClick={()=>setRelayStarter(slot)}>Utøvar {slot} startar på styrke</button>)}</div>}{!relayFrame.complete&&<><div className="gg-samspel-roles" data-count="2"><span className="gg-samspel-amrap"><small>{relayFrame.worker==='A'?'Utøvar A':'Utøvar B'}</small> STYRKE</span><span className="gg-samspel-erg"><small>{relayFrame.erg==='A'?'Utøvar A':'Utøvar B'}</small> ROW / BIKE</span></div><strong>{relayFrame.station.title} · {relayFrame.station.cycles} rundar</strong>{relayRows(relayFrame.station,relayFrame.worker)}{relayFrame.station.variant&&<small>{relayFrame.worker==='B'?'9 kg medball':'35 kg stong'}</small>}<small>{relayFrame.count}/{relayFrame.total} ferdige · Utøvar {relayFrame.worker} trykkjer</small>{!running&&relayFrame.count>0&&!timerLimitReached&&<button type="button" className="text-button" onClick={undoPartnerStation}>Angra siste byte</button>}</>}</section>
  const relayOverview=stationRelay&&<div style={{display:'grid',gap:12,padding:'8px 0'}}>{stationRelay.stations.map(station=><section key={station.title} style={{display:'grid',gap:6,padding:12,border:'1px solid #53616c',borderRadius:12}}><strong>{station.title} · {station.cycles} ×</strong>{relayRows(station,'A')}{station.variant&&<small>35 kg stong / B: 9 kg medball (clean, squat, push press)</small>}<small>BYT</small></section>)}</div>
  const matrixPanel=matrixCurrent&&<section className="gg-current-doses" aria-label="Aktuell AMRAP-runde"><strong>RUNDE {matrixCurrent.number}</strong>{matrixCurrent.items.map(x=><div key={x.key}><strong>{x.name}</strong><small>{[x.reps+' reps',x.dose.loadMode==='kg'?prescribedKgLabel(x.dose,doseVariant,schema.items.find((item,i)=>(item.key||'matrix-row-'+i)===x.key)):'',prescribedHeightLabel(x.dose,doseVariant),x.dose.loadMode==='percent'&&x.dose.percent1rm?x.dose.percent1rm+' % 1RM':'',x.dose.loadMode==='rir'&&String(x.dose.rirRange??x.dose.rir??'').trim()?'RIR '+(x.dose.rirRange||x.dose.rir):'',x.dose.tempo,x.dose.instruction].filter(Boolean).join(' · ')}</small></div>)}<small>Neste: {matrixRuntime.next.items.map(x=>x.reps+' '+x.name).join(' · ')}</small></section>
  const canSkipWarmup=Boolean(onSkipWarmup)&&!hasStarted&&!running&&elapsed===0&&countdownDeadline===null&&!laps.length
  const activeStageRows=guidedReps?[stageRows[guided.current?.index]].filter(Boolean):guidedChipper?[stageRows.find(row=>row.name===currentTarget?.exercise_name)].filter(Boolean):pairedSlot?[stageRows[pairedSlot.exerciseIndex]].filter(Boolean):samspelDouble(samspel)?stageRows:isEMOM?emomExerciseIndices(exerciseList,currentEmomRound).map(i=>stageRows[i]).filter(Boolean):isStationCircuit?[stageRows[visibleStationIndex]].filter(Boolean):isTimedInterval?[stageRows[intervalExerciseIndex]].filter(Boolean):roundSequence.length?stageRows:[stageRows.find(row=>row.name===stageExerciseName)].filter(Boolean)
  const pairedDoseSetup=pairedEmom&&onPairedLevelChange&&!hasStarted&&countdownDeadline===null&&<div className="gg-paired-dose-setup" aria-label="Doseringsval før start">{[1,2].map(slot=><div key={slot}><strong>P{slot}</strong><div className="gg-flow-level-buttons" role="group" aria-label={'Startdosering P'+slot}>{ACTIVE_WOD_LEVELS.map(level=><button type="button" key={level.id} aria-pressed={(pairedLevels[slot]?.level||prescriptionLevel)===level.id} className={(pairedLevels[slot]?.level||prescriptionLevel)===level.id?'selected':''} onClick={()=>onPairedLevelChange(slot,level.id)}>{level.label}</button>)}</div></div>)}</div>
  const canExitBeforeStart=Boolean(onCancelBeforeStart)&&!hasStarted&&!running&&elapsed===0&&!laps.length
  const canPrepareBeforeStart=Boolean(onPrepareWorkout)&&!stop&&!hasStarted&&!running&&!stageIsComplete&&elapsed===0&&countdownDeadline===null&&!laps.length
  const prepareBeforeStart=()=>{
    if(!canPrepareBeforeStart)return
    if(document.fullscreenElement&&document.fullscreenElement===fullscreenTarget())document.exitFullscreen?.().catch(()=>{})
    onPrepareWorkout()
  }
  const cancelBeforeStart=()=>{
    if(!canExitBeforeStart||(countdownDeadline!==null&&countdownDeadline<=Date.now()))return
    stopPackAudio(sharedTrainingAudioContext);stopDirectAudio()
    setCountdownDeadline(null);setCountdownRemaining(0);setStagePanel(null)
    if(document.fullscreenElement===timerContainerRef.current)document.exitFullscreen?.().catch(()=>{})
    onCancelBeforeStart()
  }
  const requestEndSession=()=>{if(onEndSession&&window.confirm('Avslutta heile økta og føra utført arbeid?'))finishCurrent(false,doneCount,true)}
  // A deliberate finish of untimed, unscored prep is not an early end of the workout.
  const manualWarmupFinish=schema?.prep_only===true&&isStopwatch&&!isCountdown&&!guidedReps&&!samspel
  const requestFinish=()=>{if(!hasStarted)return;if(!manualWarmupFinish&&(running||guidedReps&&!guided.complete&&!timerLimitReached||format==='Chipper'||isEMOM&&!samspel)&&!stageIsComplete){setFinishConfirm(true);setStagePanel('finish')}else finishCurrent()}
  const openPrep=Boolean(schema?.prep_only&&isStopwatch&&!isCountdown&&!samspel)
  const manualButtonVisible=!platform&&hasStarted&&!guidedChipper&&(isAmrap||isLadder||isDeathBy||isStopwatch||isForTime)&&!openPrep&&!stageIsComplete
  const manualButtonDisabled=!running||guidedReps&&guided.complete||timerLimitReached||manualLockSeconds>0||(isLadder&&ladderProgress.finished)||(isDeathBy&&!deathByStatus.canConfirm)
  const buyInTurns=Number(schema?.shared_buyin_turns)||0
  const manualButtonText=relayFrame?(relayFrame.count+1===relayFrame.total?'STYRKE FERDIG · FULLFØR':'STYRKE FERDIG · BYT'):schema?.shared_buyin_single_confirm&&!guidedReps?'BUY-IN FERDIG':buyInTurns&&!guidedReps?'BYT · '+Math.min(laps.length+1,buyInTurns)+'/'+buyInTurns:guidedReps?(guided.current?guided.count===guided.total-1?'FERDIG · RESULTAT':'FERDIG · NESTE ØVING':'ALLE ØVINGAR FERDIGE'):circuitTarget?(laps.length+1>=circuitTarget?'FULLFØR SISTE RUNDE':('RUNDE '+(laps.length+1)+' AV '+circuitTarget+' FULLFØRT')):(isAmrap||plannedForTimeRounds)?(samspel&&!samspelIsTimed(samspel)&&!samspelIsManual(samspel)?'RUNDE FULLFØRT · BYT':'RUNDE FULLFØRT'):isLadder?`TRINN FULLFØRT · ${ladderProgress.targetReps} REPS`:isDeathBy?`FULLFØRT ${deathByStatus.targetReps} REPS`:'MELLOMTID'
  const manualButton=!samspelRelay(samspel)&&!samspelNoncompetitive(samspel)&&<button type="button" data-gg-action={guidedReps||buyInTurns||isLadder||isDeathBy?'guided':circuitTarget&&laps.length+1>=circuitTarget?'last':isAmrap||plannedForTimeRounds?'round':'split'} className={'gg-manual-action'+(manualLockSeconds>0?' is-registered':'')+(buttonSize==='xl'?' is-xl':'')} onClick={stationRelay?confirmPartnerStation:guidedReps?confirmRepStep:(isAmrap||plannedForTimeRounds)?lapAction:isLadder?completeLadderRound:isDeathBy?completeDeathByRound:splitAction} disabled={manualButtonDisabled} aria-label={manualLockSeconds>0?'Registrert – sperra mot dobbelttrykk':manualButtonText}>
    {manualLockSeconds>0?<CheckCircle2 size={27}/>:<Plus size={27}/>}<span><b>{manualLockSeconds>0?(canUndoManual?'REGISTRERT':'STADFESTA'):manualButtonText}</b>{manualLockSeconds>0&&<small>Vent {manualLockSeconds} sek</small>}</span>
  </button>
  const undoButton=manualButtonVisible&&!stationRelay&&!samspelRelay(samspel)&&!samspelNoncompetitive(samspel)&&(isAmrap||isStopwatch||isForTime)&&<button type="button" className="gg-manual-undo" disabled={guidedReps?!guided.count||stageIsComplete:!canUndoManual} onClick={guidedReps?undoRepStep:undoManualAction} aria-label="Angre siste registrering"><Undo2 size={17}/> Angre</button>
  const deathByTimeoutPanel=isDeathBy&&deathByStatus.failed&&<section className="gg-death-by-timeout" aria-label="Death By-resultat" style={{display:'grid',gap:6,padding:10,border:'1px solid currentColor',borderRadius:10}}><strong>TIMEOUT I RUNDE {deathByStatus.failedRound}</strong><small>{deathByCompletedRounds} fullførte rundar · {clock(deathByStatus.failureAt)} medgått</small><label>Reps i ufullført runde<input type="number" inputMode="numeric" min="0" max={deathByStatus.targetReps-1} step="1" value={deathByExtraReps} onChange={e=>setDeathByExtraReps(e.target.value)} placeholder="0–" aria-invalid={deathByExtraReps!==''&&!deathByPartialValid||undefined} style={{minHeight:48,width:'100%'}}/></label>{deathByPartialValid?<strong>{deathByCompletedRounds} rundar + {deathByPartial} reps · {deathByCompletedRounds*deathByStatus.start+deathByStatus.step*deathByCompletedRounds*(deathByCompletedRounds-1)/2+deathByPartial} totalt</strong>:<small>Oppgi 0–{deathByStatus.targetReps-1} reps, eller registrer i resultatet.</small>}</section>
  const chipperProgressPanel=guidedChipper&&<section className="gg-chipper-progress" aria-label="Chipper-framdrift"><div className="gg-chipper-status"><span>{sharedChipperTimer?'FELLES MÅL · LOKAL KLOKKE':'SOLO · ØVING FOR ØVING'}</span><strong>{doneCount}/{sharedTargets.length} ferdige</strong></div><div className="gg-chipper-segments" aria-label={doneCount+' av '+sharedTargets.length+' ferdige'}>{sharedTargets.map((t,i)=><span key={i} className={i<doneCount?'done':i===doneCount?'current':''}/>)}</div>{currentTarget&&<><strong>{currentTarget.exercise_name}</strong><b>{currentTarget.target_reps} {chipperUnit(currentTarget)}</b>{nextTarget&&<small>Neste: {nextTarget.target_reps} {chipperUnit(nextTarget)} · {nextTarget.exercise_name}</small>}</>}{chipperSplits.at(-1)?.duration_seconds!=null&&<small>Siste deltid · {clock(chipperSplits.at(-1).duration_seconds)}</small>}{sharedChipperTimer&&<small>Éi styringseining · ikkje synkronisert med andre telefonar</small>}{hasStarted&&!stageIsComplete&&<><button type="button" className="gg-manual-action" disabled={!running} onClick={confirmChipperTarget}><CheckCircle2 size={25}/><span><b>{doneCount===sharedTargets.length-1?'FERDIG · FULLFØR CHIPPER':'FERDIG · NESTE ØVING'}</b></span></button>{doneCount>0&&<button type="button" className="gg-manual-undo" onClick={undoChipperTarget}><Undo2 size={16}/> Angra siste øving</button>}</>}</section>
  const actionControls=<div className="gg-timer-audio-controls">
    <label>Trefflate<select value={buttonSize} onChange={e=>setButtonSize(e.target.value)}><option value="large">Stor (standard)</option><option value="xl">Ekstra stor</option></select></label>
    <label>Sperre mot dobbelttrykk<select value={roundGuardSeconds} onChange={e=>setRoundGuardSeconds(Number(e.target.value))}>{[1,2,3,5,10].map(s=><option key={s} value={s}>{s} sekund</option>)}</select></label>
    <label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={roundHaptic} onChange={e=>setRoundHaptic(e.target.checked)}/> Vibrasjon ved registrering</label>
    <small>Automatiske rundeskifte blir ikkje påverka. Angre siste AMRAP-runde eller mellomtid utan å stoppa klokka.</small>
  </div>
  const audioControls=<div className="gg-timer-audio-controls">
    <div className="gg-sound-pack-list" role="group" aria-label="Vel lydprofil">
      {[{id:'pt',name:'EISEN',desc:'Classic Fight Club · klokke og metall'},{id:'personal',name:'DISKOPANZER',desc:'Eurodance Kampfparty · synth og klubbslag'},{id:'group',name:'BALKAN BERSERK',desc:'Metal Brass Assault · trompet, gitar og tromme'}].map(p=><button type="button" key={p.id} aria-pressed={audioProfile===p.id} className={audioProfile===p.id?'is-selected':''} onClick={()=>{setAudioProfile(p.id);soundOnRef.current=true;setSoundOn(true)}}><strong>{p.name}</strong><small>{p.desc}</small></button>)}
    </div>
    <label>Lydpakke<select value={audioPack} onChange={e=>{stopPackAudio(sharedTrainingAudioContext);stopDirectAudio();setAudioPack(e.target.value);chooseAudioPack(e.target.value)}}><option value="standard">Standard · eksisterande</option><option value="generative">KI lyd · generativ prototype</option></select></label>
    <label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={soundOn} onChange={e=>setSoundOn(e.target.checked)}/> Lydsignal på</label>
    <label>Timerlyd · {soundVolume}%<input type="range" min="0" max="100" step="5" value={soundVolume} onChange={e=>setSoundVolume(Number(e.target.value))}/></label>
    <label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={countdownAudio} onChange={e=>setCountdownAudio(e.target.checked)}/> Nedtelling 3–2–1</label>
    <label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={prVictoryAudio} onChange={e=>{setPRVictoryAudio(e.target.checked);setPRVictorySoundEnabled(e.target.checked)}}/> Du hast Rekord! · lyd av/på (skjermfeiring alltid på)</label>
    <label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={vibration} onChange={e=>setVibration(e.target.checked)}/> Vibrasjon ved skifte (støtta mobil)</label>
    <label>Test signal<select value={testCue} onChange={e=>setTestCue(e.target.value)}><option value="start">Start</option><option value="tick-1">Nedtelling</option><option value="round">Ny runde</option><option value="rest">Pause</option><option value="station">Stasjonsbyte</option><option value="finish">Ferdig</option><option value="registered">Runde registrert</option><option value="pr">Du hast Rekord!</option></select></label>
    <button type="button" className="secondary-button" disabled={audioProfile==='silent'||!soundOn||soundVolume===0} onClick={()=>playSignal(testCue,{test:true})}><Volume2 size={17}/> Test lydsignal</button>
    <details className="gg-sound-diagnostics"><summary>Lyddiagnostikk · samanlikn same lydfil</summary>
      <p role="status">{audioDiagnostic}</p>
      <button type="button" className="secondary-button" disabled={!soundOn||soundVolume===0} onClick={()=>playSignal(testCue,{test:true})}>A · Web Audio</button>
      <button type="button" className="secondary-button" disabled={!soundOn||soundVolume===0} onClick={directAudioTest}>B · Vanleg lydavspeling</button>
      <label>Musikk under timersignal<select value={musicMode} onChange={e=>{stopPackAudio(sharedTrainingAudioContext);stopDirectAudio();setTimerMusicMode(e.target.value);setMusicMode(e.target.value);requestTimerAudioMix()}}><option value="duck">Demp musikk om eininga støttar det</option><option value="mix">Miks utan demping</option></select></label>
      <small>Test medan Spotify spelar. Korte signal ber om mellombels lydprioritet utan å pausa musikken, der nettlesaren støttar det. Etter signalet går appen tilbake til vanleg miksing. Android styrer dempinga; om musikken stoppar, vel Miks utan demping. Ingen Spotify-volum eller transportkommandoar blir sende.</small>
      <a href={(import.meta.env.BASE_URL||'/')+'audio/'+SOUND_PACK_VERSION+'/credits.txt'} target="_blank" rel="noreferrer">Lydkjelder og lisens</a>
    </details>
  </div>
  const resetTimer = () => { setPlatformCounts({});confirmedEmomFinish.current=null; setChipperCount(0);setChipperSplits([]);chipperLockRef.current=0;chipperUndoLockRef.current=0;setChipperDone(false);stopPackAudio(sharedTrainingAudioContext);stopDirectAudio();clearManualAction(); timerRunStartedAt.current = null; timerRunBaseElapsed.current = 0; elapsedRef.current = 0; scheduledStartedAt.current=null; setCountdownDeadline(null);setCountdownRemaining(0); setRunning(false); setElapsed(0); setRound(1); setDeathByCompletedRounds(0);setDeathByExtraReps(''); setLadderCompletedRounds(0);setRepStep(0); setLaps([]); setSamspelSwaps([]); setPhase('Klar'); setHasStarted(false); setConfirmReset(false); setStagePanel(null) }
  return <div ref={timerContainerRef} className={stageVisible ? 'engine-timer timer-focused timer-customized' : 'engine-timer timer-customized'} style={{ '--timer-clock-size': `${appearance.clockSize}px`, '--timer-accent': appearance.accent }}>
    {stageVisible ? <section className={'gg-live-timer'+(stageLapHistory.length?' gg-live-timer--with-laps':'')+(manualButtonVisible?' gg-live-timer--manual':'')+(buttonSize==='xl'?' gg-live-timer--xl':'')+(!showMusic?' gg-live-timer--no-music':'')+(vierkraft?' gg-live-timer--vierkraft':'')} aria-label="Fullskjermsklokke for treningsøkt">
      <TimerHeader formatLabel={<>{isEMOM&&emomCycle>60&&emomCycle%60===0?`E${emomCycle/60}MOM`:format}{personalSynkron?' · Synkron':''}</>} originLabel={originLabel}
        stagePanel={stagePanel} setStagePanel={setStagePanel} soundOn={soundOn} toggleSound={()=>setSoundOn(value=>!value)}
        browserFullscreen={browserFullscreen} toggleBrowserFullscreen={toggleBrowserFullscreen} returnToApp={returnToApp} onEditWorkout={onEditWorkout}/>
      <div className={laps.length?'gg-live-timer__body gg-live-timer__body--with-laps':'gg-live-timer__body'}>
        <div className="gg-live-timer__clock-area">
          <div className="gg-live-timer__status">{(wodName||liveInstruction)&&<div className="gg-timer-name-line">{wodName&&<span className="gg-live-timer__wod-name" title={wodName}>{wodName}</span>}{liveInstruction&&<button type="button" className="gg-timer-instruction-toggle" aria-label="Vis instruksjon for øktdelen" title="Instruksjon" aria-haspopup="dialog" aria-expanded={stagePanel==='instruction'} onClick={()=>setStagePanel('instruction')}><Info size={18} aria-hidden="true"/></button>}</div>}<div className="gg-live-timer__phase"><span className={running?'gg-live-timer__dot is-running':'gg-live-timer__dot'}/>{countdownDeadline!==null?'GJER DEG KLAR':stageIsComplete?(phase==='AVBROTEN'||isDeathBy&&deathByStatus.failed?'STOPPA':completeStatusLabel||'FERDIG'):!hasStarted?'KLAR':!running?'PAUSE':(isEMOM||isDeathBy||isTimedInterval||isStationCircuit)?currentPhase:'PÅGÅR'}{(offline||!draftProtected)&&<span className="gg-live-timer__network" role="status" title={!draftProtected?'Lokal sikring feila. Hald appen open.':'Nettet er borte. Timeren held fram.'}>{!draftProtected?'LAGRINGSFEIL':'UTAN NETT'}</span>}</div></div>
          <div className="gg-clock-digit-slot"><div className="gg-live-timer__time" style={{'--gg-time-scale': Math.max(.78,Math.min(1.16,appearance.clockSize/112))}} role="timer" aria-label={countdownDeadline!==null?`Startar om ${countdownRemaining} sekund`:`${stageTimeLabel}: ${clock(primaryTime)}`}>{countdownDeadline!==null?countdownRemaining:clock(primaryTime)}</div></div>
          <div className="gg-live-timer__time-label">{countdownDeadline!==null?'STARTAR OM':stageTimeLabel}</div>{guidedReps&&<small className="gg-guided-progress">Stadfest kvar øving</small>}{buyInTurns>1&&<small className="gg-guided-progress">{laps.length}/{buyInTurns} fullførte · {laps.length<buyInTurns?'P'+(laps.length%2+1)+' arbeider':'Buy-in ferdig'}</small>}
          {(isCountdown||isEMOM||isTimedInterval||isStationCircuit||hasTimeCap)&&!isDeathBy&&<div className="gg-live-timer__time-secondary"><span>{isCountdown?'Medgått':isEMOM?'Økta att':isTimedInterval||isStationCircuit?'Økta att':'Tid att'}</span><b>{clock(isCountdown?elapsed:remainingTotal)}</b></div>}
          {stageLapHistory.length>0&&<div className="gg-live-timer__clock-laps" aria-label={stageLapLabel}>
            <ol ref={landscapeLapsRef} className="gg-live-timer__lap-preview" aria-label="Sveip for å sjå tidlegare rundar">{stageLapHistory.map(lap=><li key={lap.round}><span>{isAmrap||plannedForTimeRounds?'R':'M'}{lap.round}</span><b>{clock(lap.duration)}</b></li>)}</ol>
            <button type="button" className="gg-live-timer__lap-all" onClick={()=>setStagePanel('laps')} aria-label={`Vis alle ${laps.length} rundetider`}>Alle</button>
          </div>}
        </div>
        <div className="gg-live-timer__context">
          {amrapIndicator||(isAmrap||plannedForTimeRounds>0)&&<div className="gg-live-timer__rounds"><span>{guidedReps?'RUNDE '+(guided.current?.round||plannedForTimeRounds)+' · MANUELL':'FULLFØRTE RUNDER'}</span><strong>{guidedReps?guided.rounds:laps.length}{plannedForTimeRounds?` / ${plannedForTimeRounds}`:''}</strong></div>}
          {isLadder&&<div className="gg-live-timer__rounds"><span>{ladderProgress.finished?'LADDER FULLFØRT':`TRINN ${ladderProgress.currentRound} AV ${ladderProgress.maxRounds}`}</span><strong>{ladderProgress.finished?`${ladderCompletedRounds} trinn`: `${ladderProgress.targetReps} reps`}</strong><small>{ladderCompletedRounds} trinn fullførte</small></div>}
          {isDeathBy&&<div className="gg-live-timer__rounds"><span>{deathByStatus.failed?`MÅL IKKJE NÅDD · STOPPA I RUNDE ${deathByStatus.failedRound}`:`RUNDE ${deathByStatus.round} · ${deathByStatus.intervalSeconds} SEKUND`}</span><strong>{deathByStatus.targetReps} reps</strong><small>{deathByCompletedRounds} rundar (førebels){deathByStatus.failed?'':deathByStatus.roundConfirmed?' · Klar for neste intervall':' · Stadfest reps før tida går ut'}</small></div>}{deathByTimeoutPanel}
          {!vierkraft&&(isTimedInterval||isStationCircuit||isEMOM)&&<div className="gg-live-timer__rounds"><span>{isStationCircuit?'STASJON · RUNDE':isEMOM?'INTERVALL':'RUNDE'}</span><strong>{isStationCircuit?`${visibleStationIndex+1}/${stationCount} · ${Math.min(currentRound,Number(rounds)||1)}/${rounds}`:isEMOM?`${currentEmomRound}/${Math.ceil(target/emomCycle)}`:`${roundsShown}/${rounds}`}</strong></div>}
          {showPulse&&!vierkraft&&<HeartRateTrainingPanel compact/>}
          <div className="gg-live-timer__exercise">
           {liveInstruction&&!hasStarted&&countdownDeadline===null&&!platform&&!vierkraft&&<button type="button" className="gg-ready-note" aria-haspopup="dialog" onClick={()=>setStagePanel('instruction')}><strong>Instruksjon</strong><span>{liveInstruction}</span></button>}
           {relayChoice}{prTestItem?<PRWarmupPlan item={prTestItem}/>:platform?platformDisplay:vierkraft?(vierkraft.generic?<GroupStationCards frame={vierkraft} clock={clock}/>:<VierkraftStations frame={vierkraft} clock={clock}/>):<>{guidedChipper?null:samspelDisplay}{ghostDisplay}{pairedDoseSetup}{partnerSetupIssue&&<small role="alert" className="auth-error">{partnerSetupIssue}</small>}<div className="gg-live-timer__exercise-title"><span>{!stageRows.length&&onEditWorkout?'FRI TRENING':openPrep?'ØVINGAR · EIGE TEMPO':amrapPlan.current?(laps.length===1?'1 FULLFØRT RUNDE':laps.length+' FULLFØRTE RUNDAR'):isAmrap?'WOD-ØVINGAR':isStationCircuit?'STASJONAR':isEMOM||isDeathBy?'DENNE RUNDA':'AKTUELL ØVING'}</span><button type="button" onClick={()=>setStagePanel('wod')}>Alle øvingar ({stageRows.length})</button></div>
            {stationRelay?relayPanel:matrixCurrent?matrixPanel:!stageRows.length&&onEditWorkout?<button type="button" className="gg-live-timer__empty-add" onClick={onEditWorkout}><Plus size={17}/> Legg til øvingar eller WOD</button>:(isAmrap||openPrep)?<ol>{stageRows.map((item,index)=><li key={`${item.id}-${index}`}><span><ExerciseMark exercise={{name:item.name,equipment:item.equipment}} size={amrapPlan.current?22:30}/> {index+1}. {item.name}</span>{item.dose&&<small>{item.dose}</small>}</li>)}</ol>:activeStageRows.length?<div className="gg-current-doses">{activeStageRows.map((item,index)=><div key={item.id+'-'+index}><strong><ExerciseMark exercise={{name:item.name,equipment:item.equipment}} size={48}/> {item.name}</strong>{pairedSlot&&<small className="gg-paired-active-level">P{pairedSlot.worker} · {ACTIVE_WOD_LEVELS.find(x=>x.id===activePrescription)?.label||activePrescription}</small>}{item.dose&&<small>{item.dose}</small>}</div>)}</div>:<strong>{stageExerciseName||'Sjå øvingslista'}</strong>}
            {guidedReps&&<small className="gg-guided-progress">{guided.count}/{guided.total} øvingstrinn · {guided.reps} reps stadfesta</small>}
            {!stationRelay&&!isAmrap&&!openPrep&&stageNextExercise&&stageNextExercise!==stageExerciseName&&<small className="gg-live-timer__next"><ExerciseMark exercise={exerciseList.find(ex=>(ex.exercise_name||ex.name)===stageNextExercise)||{name:stageNextExercise}} size={26}/> Neste: {stageNextExercise}</small>}</>}
          </div>
        </div>
      </div>
      <div className="gg-live-timer__music-dock" aria-label="Musikkstyring">{showMusic&&<><MusicMiniPlayer liveCompact/><button type="button" className="gg-music-expand" aria-label="Opna stor musikkspelar" onClick={()=>setStagePanel('music')}><Maximize2 size={16}/></button></>}</div>
      {stageLapHistory.length>0&&<div className="gg-live-timer__laps-portrait" aria-label={stageLapLabel}>
        <ol ref={portraitLapsRef} className="gg-live-timer__lap-preview" aria-label="Sveip sidelengs for å sjå tidlegare rundar">{stageLapHistory.map(lap=><li key={lap.round}><span>{isAmrap||plannedForTimeRounds?'R':'M'}{lap.round}</span><b>{clock(lap.duration)}</b></li>)}</ol>
        <button type="button" className="gg-live-timer__lap-all" onClick={()=>setStagePanel('laps')} aria-label={`Vis alle ${laps.length} rundetider`}>Alle</button>
      </div>}
      <footer className="gg-live-timer__footer">
        {chipperProgressPanel}
        {manualButtonVisible&&<div className={'gg-timer-work-actions'+(samspelManual?' gg-timer-work-actions--swap':'')}>{manualButton}{samspelSwapButton}</div>}
        <div className="gg-timer-secondary-actions gg-context-dock" data-gg-phase={controlPhase} data-gg-remaining={controlRemaining} data-gg-group={controlGroup?"yes":"no"} data-prep={manualWarmupFinish||undefined} data-state={stageIsComplete?"complete":countdownDeadline!==null?"countdown":running?"running":hasStarted?"paused":"ready"}>
        {!stageIsComplete&&<button type="button" className="gg-live-timer__pause" onClick={toggleRunning} disabled={stageIsComplete||!!partnerSetupIssue}>{countdownDeadline!==null?<><X size={21}/> Avbryt</>:running?<><Pause size={21}/> Pause</>:phase==='PAUSE'?<><Play size={21}/> Hald fram</>:<><Play size={21}/> Start no</>}</button>}
        {!hasStarted&&countdownDeadline===null&&<button type="button" className="gg-live-timer__round-button gg-dock-primary" disabled={!!partnerSetupIssue} onClick={()=>beginWorkout(true)}><Play size={21}/> Start · 10 sek</button>}
        {hasStarted&&(format==='Chipper'?<button type="button" className="gg-live-timer__finish" onClick={requestFinish}><CheckCircle2 size={20}/> {phase==='TIDSGRENSE'?'Registrer resultat':'Fullfør Chipper'}</button>:finishLabel==='Avslutt'?<button type="button" className="gg-live-timer__finish" onClick={requestFinish}><CheckCircle2 size={24}/> {stageIsComplete?'Registrer resultat':'Avslutt'}</button>:<button type="button" className="gg-live-timer__finish" onClick={requestFinish}><CheckCircle2 size={24}/> {stageIsComplete?finishLabel: isEMOM&&!samspel?'Forkorta · neste del':finishLabel==='Neste del'&&!manualWarmupFinish?'Avslutt del tidleg':finishLabel}</button>)}
        {!hasStarted&&countdownDeadline===null&&onEndPreparedSession&&<button type="button" className="gg-live-timer__finish gg-leonardo-stop gg-dock-secondary" onClick={onEndPreparedSession}><X size={18}/> Avslutt heile økta</button>}
        {hasStarted&&!running&&!stageIsComplete&&onEndSession&&<button type="button" className="gg-live-timer__finish gg-leonardo-stop" onClick={()=>setStagePanel('end-session')}><X size={24}/> Avslutt heile økta</button>}
        {canSkipWarmup&&!running&&<button type="button" className="gg-live-timer__finish gg-dock-secondary" onClick={onSkipWarmup}>Hopp over Del 0</button>}
        {onTimerStudio&&!hasStarted&&!running&&countdownDeadline===null&&!stop&&<button type="button" className="secondary-button gg-dock-secondary" onClick={onTimerStudio}><Settings2 size={18}/> Rediger økt</button>}
        {canPrepareBeforeStart&&<button type="button" className="secondary-button gg-dock-secondary gg-optional-prep" onClick={prepareBeforeStart}><Settings size={20}/> Tilpass økta før start</button>}
        {canExitBeforeStart&&<button type="button" className="gg-live-timer__finish gg-dock-secondary" onClick={cancelBeforeStart} aria-label="Tilbake utan å starta WOD"><X size={18}/> Tilbake</button>}
        {undoButton}
        </div>
      </footer>
      {stagePanel&&<div className="gg-live-timer__scrim" onClick={()=>setStagePanel(null)} role="presentation"/>}
      {stagePanel==='end-session'&&<aside className="gg-live-timer__drawer gg-timer-finish-confirm" role="dialog" aria-modal="true" aria-label="Avslutt heile økta"><header><strong>Avslutta heile økta?</strong><button type="button" aria-label="Hald fram" onClick={()=>setStagePanel(null)}><X size={20}/></button></header><p>Gå til resultat og før berre utført arbeid.</p><button type="button" className="primary-button" onClick={()=>{setStagePanel(null);finishCurrent(false,doneCount,true)}}>Avslutt · før resultat</button><button type="button" className="secondary-button" onClick={()=>setStagePanel(null)}>Hald fram</button></aside>}
      {stagePanel==='finish'&&finishConfirm&&<aside className="gg-live-timer__drawer gg-timer-finish-confirm" role="dialog" aria-modal="true" aria-label="Stadfest avslutning"><header><strong>{format==='Chipper'?'Er alle måla ferdige?':finishLabel==='Avslutt'?'Avslutta økta?':'Avslutta delen tidleg?'}</strong><button type="button" onClick={()=>{setFinishConfirm(false);setStagePanel(null)}} aria-label="Avbryt"><X size={20}/></button></header><small>{wodName||format}</small><p>{format==='Chipper'?'Stadfest berre når alle reps og andre mål er gjennomførte.':finishLabel==='Avslutt'?'Gå til resultatregistrering no?':'Avslutt denne delen tidleg og gå vidare etter WOD-planen?'}</p><small>Klokka held fram dersom du avbryt.</small>{guidedReps&&!guided.complete&&!timerLimitReached&&<><p>{guided.count} av {guided.total} øvingstrinn stadfesta. Har du gjort resten utan å trykkja?</p><button type="button" className="primary-button" onClick={()=>{setRepStep(guided.total);setFinishConfirm(false);setStagePanel(null);finishCurrent(false,doneCount,false,false,guided.total)}}>Alle øvingar utførte · før resultat</button></>}{isEMOM&&!samspel&&!stageIsComplete&&<><p>Heile intervall: {completedEmomSlots(elapsed,emomCycle,target)} av {Math.floor(target/emomCycle)}. Har du gjort alle repetisjonane i dette intervallet?</p><button type="button" className="primary-button" onClick={()=>{setFinishConfirm(false);setStagePanel(null);finishCurrent(false,doneCount,false,true)}}>Ja – ta med pågåande intervall</button></>}<button type="button" className="primary-button" onClick={()=>{setFinishConfirm(false);setStagePanel(null);finishCurrent(format==='Chipper')}}>{guidedReps&&!guided.complete?'Avslutt delvis · før resultat':format==='Chipper'?'Alle mål ferdige':isEMOM&&!samspel&&!stageIsComplete?'Nei – berre tidlegare intervall':finishLabel==='Avslutt'?'Avslutt · resultat':'Fullfør del · vidare'}</button>{format==='Chipper'&&<button type="button" className="secondary-button" onClick={()=>{setFinishConfirm(false);setStagePanel(null);finishCurrent(false)}}>Avslutt delvis</button>}<button type="button" className="secondary-button" onClick={()=>{setFinishConfirm(false);setStagePanel(null)}}>Fortset treninga</button></aside>}
      {stagePanel==='instruction'&&liveInstruction&&<aside ref={instructionDialog} className="gg-live-timer__drawer gg-timer-instruction-popup" role="dialog" aria-modal="true" aria-label="Instruksjon for øktdelen"><header><strong ref={instructionTitle} tabIndex={-1}>Slik gjer de det</strong><button type="button" onClick={()=>setStagePanel(null)} aria-label="Lukk instruksjonen"><X size={20}/></button></header><p>{liveInstruction}</p>{running&&<small>Klokka held fram medan du les.</small>}<button type="button" className="secondary-button" onClick={()=>setStagePanel(null)}>Tilbake til økta</button></aside>}
      {stagePanel==='wod'&&<aside className="gg-live-timer__drawer" aria-label="Øvingar i WOD-en"><header><strong>{stationRelay?'Stasjonar · '+stationRelay.stations.length:'Øvingar · '+stageRows.length}</strong><button type="button" onClick={()=>setStagePanel(null)} aria-label="Lukk øvingslista"><X size={20}/></button></header>{stationRelay?relayOverview:<ol className="gg-live-timer__all-exercises">{stageRows.map((item,index)=><li key={`${item.id}-${index}`}>
        {item.steps.length||item.description||item.equipment||item.previous||muscleProfile([item.muscleItem]).known>0?<details className="gg-live-timer__exercise-detail"><summary><span><ExerciseMark exercise={{name:item.name,equipment:item.equipment}} size={32}/> {index+1}. {item.name}</span><small>{item.dose}</small><ChevronDown size={15}/></summary><div className="gg-live-timer__exercise-more"><div className="gg-motion-detail__preview"><ExerciseMark exercise={{name:item.name,equipment:item.equipment}} size={108}/><strong>{item.name}</strong></div>{item.steps.length>0&&<><strong>Rørslesekvens</strong><ol>{item.steps.map((step,stepIndex)=><li key={stepIndex}>{step.reps?`${step.reps} × `:''}{step.name||step.exercise_name||'Rørsle'}</li>)}</ol></>}{item.description&&<p>{item.description}</p>}{item.equipment&&<p><b>Utstyr:</b> {item.equipment}</p>}{item.previous&&<small className="gg-previous-result">Ditt sist lagra · {item.previous.date}: {item.previous.summary}</small>}<MuscleMap items={[item.muscleItem]} visualOnly/></div></details>:<div className="gg-live-timer__exercise-simple"><span><ExerciseMark exercise={{name:item.name,equipment:item.equipment}} size={32}/> {index+1}. {item.name}</span><small>{item.dose}</small></div>}
      </li>)}</ol>}{!stageRows.length&&<p>Ingen øvingar er lagde til.</p>}</aside>}
      {stagePanel==='laps'&&<aside className="gg-live-timer__drawer" aria-label={stageLapLabel}><header><strong>{stageLapLabel} · {laps.length}</strong><button type="button" onClick={()=>setStagePanel(null)} aria-label="Lukk rundetider"><X size={20}/></button></header><ol className="gg-live-timer__all-laps">{stageLapHistory.map((lap,index)=>{
        const previous=stageLapHistory[index-1]
        const delta=previous?lap.duration-previous.duration:null
        return <li key={lap.round}><span>{isAmrap?'Runde':'Mellomtid'} {lap.round}<small>Ved {clock(lap.at)}{delta!==null?' · '+(delta<0?`${Math.abs(delta)} sek raskare`:delta>0?`${delta} sek seinare`:'same tid som førre'):''}</small></span><b>{clock(lap.duration)}</b></li>
      })}</ol></aside>}
      {['settings','audio','display','timing','reset','music','pulse','actions'].includes(stagePanel)&&<aside className={'gg-live-timer__drawer gg-timer-settings-menu'+(stagePanel==='music'?' gg-timer-music-drawer':'')} aria-label="Timerinnstillingar">
        <header><strong>{({settings:'Timerinnstillingar',audio:'Lyd og signal',display:'Klokke og visning',timing:'Øktoppsett',reset:'Nullstill økta',music:'Musikkstudio',pulse:'Puls og intensitet',actions:'Betening under trening'})[stagePanel]}</strong><button type="button" onClick={()=>setStagePanel(null)} aria-label="Lukk innstillingane"><X size={20}/></button></header>
        {stagePanel!=='settings'&&<button type="button" className="gg-timer-menu-back" onClick={()=>setStagePanel('settings')}>‹ Alle innstillingar</button>}
        {stagePanel==='settings'&&<TimerSettingsMenu setStagePanel={setStagePanel} soundLabel={soundVolume+'% · '+(SOUND_PACK_NAMES[audioProfile]||'DISKOPANZER')} actionLabel={'Store knappar · '+roundGuardSeconds+' sek sperre'} timingLabel="Varigheit, arbeid og pause"/>}
        {stagePanel==='audio'&&audioControls}
        {stagePanel==='actions'&&actionControls}
        {stagePanel==='music'&&<><label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={showMusic} onChange={e=>setShowMusic(e.target.checked)}/> Vis minispelar</label><Music/></>}
        {stagePanel==='pulse'&&<><label className="gg-timer-check"><input type="checkbox" role="switch" className="gg-dna-switch" checked={showPulse} onChange={e=>setShowPulse(e.target.checked)}/> Vis eigen puls på klokka</label><HeartRateTrainingPanel settings/></>}
        {stagePanel==='display'&&<>
        <label className="gg-live-timer__setting">Storleik på klokka <input type="range" min="88" max="130" step="7" value={Math.max(88,Math.min(130,appearance.clockSize))} onChange={e=>setAppearance(value=>({...value,clockSize:Number(e.target.value)}))}/></label>
        <label className="gg-live-timer__setting">Klokkefarge <input type="color" value={appearance.accent} onChange={e=>setAppearance(value=>({...value,accent:e.target.value}))}/></label>
        <button type="button" className="gg-live-timer__fullscreen-button" onClick={toggleBrowserFullscreen}>{browserFullscreen?'Vis nettlesarfelt':'Skjul nettlesarfelt'}</button>
        </>}
        {stagePanel==='timing'&&(sharedClock?<small>Felles tidsramme er låst til WOD-oppsettet.</small>:(pairedEmom||samspelClockedEmom(samspel)||samspelNoncompetitive(samspel))?<small>Samspel: tidsramme og rollebyte er låste til WOD-oppsettet.</small>:hasStarted||countdownDeadline!==null?<small>Øktoppsettet er låst etter start. Klokka held fram.</small>:<>
        {!platform&&(isCountdown||isEMOM||hasTimeCap)&&<div className="gg-live-timer__setting"><span>Øktlengd</span><div className="gg-live-timer__inline-inputs"><label>Min<input type="number" min="0" max="240" value={Math.floor(target/60)} onChange={e=>setDurationOverride(Math.max(1,Math.max(0,Number(e.target.value)||0)*60+(target%60)))}/></label><label>Sek<input type="number" min="0" max="59" value={target%60} onChange={e=>setDurationOverride(Math.max(1,Math.floor(target/60)*60+Math.max(0,Math.min(59,Number(e.target.value)||0))))}/></label></div></div>}
        {(isTimedInterval||isStationCircuit||isEMOM)&&<div className="gg-live-timer__setting"><span>Intervall</span><div className="gg-live-timer__inline-inputs"><label>Arbeid (sek)<input type="number" min="1" max="600" value={workSeconds} onChange={e=>setWorkSeconds(Math.max(1,Math.min(600,Number(e.target.value)||1)))}/></label><label>Pause (sek)<input type="number" min="0" max="600" value={restSeconds} onChange={e=>setRestSeconds(Math.max(0,Math.min(600,Number(e.target.value)||0)))}/></label>{!isEMOM&&<label>Rundar<input type="number" min="1" max="100" value={rounds} onChange={e=>setRounds(Math.max(1,Math.min(100,Number(e.target.value)||1)))}/></label>}</div></div>}
          {!(isCountdown||isEMOM||hasTimeCap||isTimedInterval||isStationCircuit)&&<small>Dette formatet har ikkje tidsinnstillingar.</small>}
        </>)}
        {stagePanel==='reset'&&<>
        {!confirmReset?<button type="button" className="gg-live-timer__reset" onClick={()=>setConfirmReset(true)}><RotateCcw size={17}/> Nullstill økta</button>:<div className="gg-live-timer__reset-confirm"><strong>Nullstille tid og rundar?</strong><button type="button" onClick={resetTimer}>Ja, nullstill</button><button type="button" onClick={()=>setConfirmReset(false)}>Avbryt</button></div>}
        </>}
      </aside>}
    </section> : <>
    <div className="timer-topline">
      <div className="timer-context"><span className="timer-origin-chip">{originLabel}</span><span className="timer-format-chip">{format.toUpperCase()}</span></div>
      {onEditWorkout&&<button type="button" className="timer-customize-trigger" onClick={onEditWorkout}><Plus size={15}/> Øvingar / WOD</button>}
      <button type="button" className="timer-customize-trigger" onClick={() => setShowTimerSettings(value => !value)} aria-expanded={showTimerSettings}>{showTimerSettings ? 'Lukk oppsett' : 'Timeroppsett'}</button>
    </div>
    {showTimerSettings && <section className="timer-customize-panel timer-setup-drawer" aria-label="Timeroppsett">
        <details className="timer-setup-section"><summary>Lyd og signal</summary>{audioControls}</details>
        <details className="timer-setup-section"><summary>Betening under trening</summary>{actionControls}</details>
        <details className="timer-setup-section"><summary>Puls og intensitet</summary><HeartRateTrainingPanel settings/></details>
        <details className="timer-setup-section"><summary>Musikkstudio</summary><Music/></details>
      <div className="timer-customize-title"><strong>Tilpass denne økta</strong><span>Endringane gjeld berre denne gjennomføringa.</span></div>
      {!pairedEmom&&(isTimedInterval || isStationCircuit || isEMOM) && <div className="timer-setup-section">
        <strong>{isStationCircuit ? 'Stasjonssirkel' : isEMOM ? 'EMOM' : format==='Tabata' ? 'Tabata-intervall' : 'Intervall'}</strong>
        <div className={`timer-settings-inline ${isEMOM?"timer-settings-emom":""}`}>
          <label>Arbeid · sek<input type="number" min="1" max="600" value={workSeconds} onChange={e=>setWorkSeconds(Math.max(1,Number(e.target.value)||1))}/></label>
          <label>{isStationCircuit?'Stasjonsbyte · sek':'Pause · sek'}<input type="number" min="0" max="600" value={restSeconds} onChange={e=>setRestSeconds(Math.max(0,Number(e.target.value)||0))}/></label>
          {!isEMOM&&<label>Rundar<input type="number" min="1" max="100" value={rounds} onChange={e=>setRounds(Math.max(1,Number(e.target.value)||1))}/></label>}
        </div>
        <div className="timer-setup-presets"><span>Snøggval:</span><button type="button" onClick={()=>{setWorkSeconds(20);setRestSeconds(10);setRounds(8)}}>20 / 10 · Tabata</button><button type="button" onClick={()=>{setWorkSeconds(40);setRestSeconds(20);setRounds(8)}}>40 / 20</button><button type="button" onClick={()=>{setWorkSeconds(45);setRestSeconds(15);setRounds(6)}}>45 / 15</button><button type="button" onClick={()=>{setWorkSeconds(60);setRestSeconds(30);setRounds(5)}}>60 / 30</button></div>
      </div>}
      {!sharedClock&&!hasStarted&&countdownDeadline===null&&!platform&&!prepCountdown&&!pairedEmom&&!samspelClockedEmom(samspel)&&!samspelNoncompetitive(samspel)&&(isCountdown || isEMOM || hasTimeCap) && <div className="timer-setup-section">
        <strong>Varigheit</strong><div className="timer-setup-duration">
          <label>Minutt<input type="number" min="0" max="240" value={Math.floor((durationOverride??target)/60)} onChange={e=>setDurationOverride(Math.max(1,(Math.max(0,Number(e.target.value)||0)*60)+((durationOverride??target)%60)))}/></label>
          <label>Sekund<input type="number" min="0" max="59" value={(durationOverride??target)%60} onChange={e=>setDurationOverride(Math.max(1,Math.floor((durationOverride??target)/60)*60+Math.max(0,Math.min(59,Number(e.target.value)||0))))}/></label>
        </div>
      </div>}
      {!pairedEmom&&!samspelClockedEmom(samspel)&&isEMOM && <div className="timer-setup-section"><strong>EMOM-intervall</strong><div className="timer-setup-duration"><label>Minutt<input type="number" min="0" max="60" value={Math.floor(emomCycle/60)} onChange={e=>setEmomEveryOverride(Math.max(5,Math.min(3600,Math.max(0,Number(e.target.value)||0)*60+emomCycle%60))/60)}/></label><label>Sekund<input type="number" min="0" max="59" value={emomCycle%60} onChange={e=>setEmomEveryOverride(Math.max(5,Math.min(3600,Math.floor(emomCycle/60)*60+Math.max(0,Math.min(59,Number(e.target.value)||0))))/60)}/></label></div><small>Arbeidet startar på nytt kvart intervall. Kvila er tida som står att når reps er fullførte.</small></div>}
      <div className="timer-setup-section"><strong>Skjermoppsett</strong><div className="timer-layout-presets">
        <button type="button" onClick={()=>applyLayoutPreset('standard')}>Standard</button><button type="button" onClick={()=>applyLayoutPreset('minimal')}>Minimal</button><button type="button" onClick={()=>applyLayoutPreset('group')}>Gruppetime</button><button type="button" onClick={()=>applyLayoutPreset('pt')}>PT</button>
      </div></div>
      <div className="timer-setup-section"><strong>Klokkevising</strong>
        <label>Storleik på klokketal <b>{appearance.clockSize}px</b><input type="range" min="64" max="220" step="4" value={appearance.clockSize} onChange={e => setAppearance(value => ({ ...value, clockSize: Number(e.target.value) }))}/></label>
        <label>Farge på klokke og markeringar <input type="color" value={appearance.accent} onChange={e => setAppearance(value => ({ ...value, accent: e.target.value }))}/></label>
        <button type="button" className="text-button" onClick={() => setAppearance({ clockSize:112, accent:'#f0a33a' })}>Tilbakestill klokkevising</button>
      </div>
      <div className="timer-setup-actions"><button type="button" className="text-button" onClick={()=>{resetPanelLayout()}}>Tilbakestill paneloppsett</button><button type="button" className="primary-button" onClick={()=>{setShowTimerSettings(false)}}>Ferdig</button></div>
    </section>}
    <div className="timer-caption"><Clock3 size={15}/> {format.toUpperCase()}</div>
    <div className="timer-dashboard timer-dashboard-reflow">
      <div className="timer-panel-canvas">
       {panelOrder.map(id=>id==='clock'?<TimerPanel key={id} id="clock" layout={panelLayout.clock} deviceProfile={deviceProfile}><section className="timer-center">
        <div className="timer-phase">{phase}</div>
        <TimerClockFace value={primaryTime}/>
        {prTestItem&&<PRWarmupPlan item={prTestItem}/>}
        <div className="timer-round-label">{isStationCircuit ? 'ARBEID / STASJONSBYTE' : isDeathBy?'INTERVALL ATT':isCountdown ? 'GJENSTÅANDE TID' : isEMOM ? (isEmomWorkPhase?'ARBEID ATT':isEmomRestPhase?'PAUSE ATT':'NESTE START OM') : isTimedInterval ? 'TID I INTERVALLFASEN' : 'MEDGÅTT TID'}</div>
        {relayChoice}{stationRelay?relayPanel:platform?platformDisplay:vierkraft ? (vierkraft.generic?<GroupStationCards frame={vierkraft} clock={clock}/>:<VierkraftStations frame={vierkraft} clock={clock}/>) : isStationCircuit ? <div className="timer-station-plan"><div className="timer-station-plan-heading"><span>STASJONANE I SIRKELEN</span><b>{rounds} rundar</b></div><div className="timer-station-grid">{stationList.map((station,index)=><article className="timer-station-card" key={station.station_number||index}><span>STASJON {station.station_number||index+1}</span><strong><ExerciseMark exercise={station} size={30}/> {station.exercise_name||station.name||'Øving'}</strong><small>{station.reps_mode==='amrap'?'AMRAP · så mange som mogleg':station.reps!=null&&station.reps!==''?`${station.reps} reps`:'Vel sjølv tal reps'}{(prescribedHeightLabel(station.levels?.[activePrescription],doseVariant)||station.height_label||(station.height_cm?station.height_cm+' cm':''))&&' · '+(prescribedHeightLabel(station.levels?.[activePrescription],doseVariant)||station.height_label||station.height_cm+' cm')}{station.load_label?' · '+station.load_label:''}</small>{station.description&&<p>{station.description}</p>}{station.coach_note&&<p>{station.coach_note}</p>}</article>)}</div></div> : isAmrap ? <div className="timer-amrap-exercise-list"><span>ØVINGAR I WOD-EN</span>{exerciseList.length ? <ol>{exerciseList.map((exercise,index)=>{const setReps=(exercise.sets||[]).map(set=>String(set.reps??'').trim()).filter(Boolean);const uniqueReps=[...new Set(setReps)];const repsLabel=amrapPlan.current?String(amrapPlan.current):uniqueReps.length===1?(setReps.length>1?`${setReps.length} × ${uniqueReps[0]}`:uniqueReps[0]):uniqueReps.length>1?uniqueReps.join(' / '):String(exercise.reps??'').trim();return <li key={exercise.key||index} className={exercise.is_rest?'timer-rest-item':''}><b>{index+1}.</b><ExerciseMark exercise={exercise} size={28}/><span>{exercise.is_rest?<><strong>PAUSE</strong><small> {clock(Number(exercise.rest_duration_seconds)||30)}</small></>:<>{repsLabel&&<strong className="timer-amrap-reps">{repsLabel} × </strong>}{exercise.exercise_name||'Øving utan namn'}</>}</span></li>})}</ol> : <p>Ingen øvingar er lagde til.</p>}</div> : <><div className="timer-active-under-clock"><span>{isTimedInterval ? `DRAG ${intervalExerciseIndex+1} / ${intervalExerciseCount}` : isEMOM ? (isEmomWorkPhase?`ARBEIDSOPPGÅVE · RUNDE ${currentEmomRound}`:'NESTE ARBEIDSOPPGÅVE') : activeExercise ? 'GJELDANDE ØVING' : 'WOD-OVERSIKT'}</span><b>{stageExerciseName&&<ExerciseMark exercise={exerciseList.find(ex=>(ex.exercise_name||ex.name)===stageExerciseName)||{name:stageExerciseName}} size={48}/>} {isTimedInterval ? currentIntervalExercise : isEMOM ? currentEmomExercise || 'Sjå øvingsrekkjefølgja' : activeExercise || 'Sjå øvingsrekkjefølgja'}</b></div><div className="timer-amrap-exercise-list"><span>ØVINGAR I WOD-EN · {exerciseList.length}</span>{exerciseList.length ? <ol>{exerciseList.map((exercise,index)=>{const dose=(exercise.sets||[]).map(set=>[set.reps?set.reps+' reps':'',set.load_kg?set.load_kg+' kg':'',set.time_text||''].filter(Boolean).join(' · ')).filter(Boolean).join(' / ');return <li key={exercise.key||index} className={exercise.is_rest?'timer-rest-item':''}><b>{index+1}.</b><ExerciseMark exercise={exercise} size={28}/><span><strong>{exercise.is_rest?'PAUSE':exercise.exercise_name||'Øving utan namn'}</strong>{dose&&<small>{dose}</small>}{exercise.prescription_label&&<small>{exercise.prescription_label}</small>}</span></li>})}</ol> : <p>Ingen øvingar er lagde til.</p>}</div></>}
        {guidedReps&&<div className="gg-current-doses"><strong>{guided.current?guided.current.reps+' reps · '+guided.current.name:'Alle øvingar ferdige'}</strong><small>{guided.count}/{guided.total} trinn · {guided.reps} reps stadfesta{guided.next?' · Neste: '+guided.next.reps+' '+guided.next.name:''}</small></div>}{guidedChipper?chipperProgressPanel:samspelDisplay}{ghostDisplay}{pairedDoseSetup}{partnerSetupIssue&&<small role="alert" className="auth-error">{partnerSetupIssue}</small>}{pairedSlot&&activeStageRows.map((item,index)=><div key={item.id+'-'+index} className="gg-current-doses"><strong>{item.name}</strong><small className="gg-paired-active-level">P{pairedSlot.worker} · {ACTIVE_WOD_LEVELS.find(x=>x.id===activePrescription)?.label||activePrescription}</small>{item.dose&&<small>{item.dose}</small>}</div>)}
        {matrixPanel}{amrapIndicator}{isAmrap && <div className="timer-round-total"><span>RUNDER FULLFØRT</span><b>{completedRounds}</b></div>}
        {isLadder && <div className="timer-round-total"><span>{ladderProgress.finished?'LADDER FERDIG':`TRINN ${ladderProgress.currentRound} AV ${ladderProgress.maxRounds}`}</span><b>{ladderProgress.finished?`${ladderCompletedRounds} trinn`:`${ladderProgress.targetReps} reps`}</b></div>}
        {isDeathBy && <div className="timer-round-total"><span>{deathByStatus.failed?`STOPPA I RUNDE ${deathByStatus.failedRound}`:`RUNDE ${deathByStatus.round} · MÅL`}</span><b>{deathByStatus.targetReps} reps</b><small>{deathByCompletedRounds} fullførte rundar</small></div>}{deathByTimeoutPanel}
        {pairedEmom&&stageNextExercise&&<div className="timer-next-exercise"><span>NESTE</span><b>{stageNextExercise}</b></div>}
        {!stationRelay&&!pairedEmom&&!isStationCircuit&&!isAmrap&&stageNextExercise&&stageNextExercise!==stageExerciseName&&<div className="timer-next-exercise"><span>NESTE ØVING</span><b>{stageNextExercise}</b></div>}
        {manualButtonVisible&&<div className="gg-manual-desktop"><div className={'gg-timer-work-actions'+(samspelManual?' gg-timer-work-actions--swap':'')}>{manualButton}{samspelSwapButton}</div>{undoButton}</div>}
        <div className="timer-actions">
          <button type="button" className="secondary-button" onClick={toggleRunning} disabled={!!partnerSetupIssue||stageIsComplete}>{running ? <><Pause size={14}/> Pause</> : phase==='PAUSE' ? <><Play size={14}/> Gjenoppta</> : <><Play size={14}/> Start</>}</button>
          <button type="button" className="secondary-button" onClick={()=>{if(window.confirm('Nullstille tid og rundar?'))resetTimer()}}><RotateCcw size={14}/> Nullstill</button>
          <button type="button" className="secondary-button" onClick={() => setSoundOn(value => !value)}>{soundOn ? 'Lyd på' : 'Lyd av'}</button>
          <button type="button" className="secondary-button" onClick={toggleFocus}>{focused ? 'Avslutt stor klokke' : 'Stor klokke'}</button>
        </div>
        <div className="timer-finish-row">
          {canSkipWarmup&&<button type="button" className="secondary-button" onClick={onSkipWarmup}>Hopp over Del 0</button>}
          {onTimerStudio&&!hasStarted&&!running&&countdownDeadline===null&&!stop&&<button type="button" className="secondary-button" onClick={onTimerStudio}><Settings2 size={18}/> Rediger økt</button>}
          {canPrepareBeforeStart&&<button type="button" className="secondary-button gg-optional-prep" onClick={prepareBeforeStart}><Settings size={18}/> Tilpass økta før start</button>}
          {canExitBeforeStart?<button type="button" className="timer-finish-button" onClick={cancelBeforeStart}><X size={18}/><span>Tilbake utan å starta</span></button>:<button type="button" className="timer-finish-button" onClick={()=>{if(format==='Chipper'){if(stageIsComplete)finishCurrent(false);else if(window.confirm('Er alle øvingsmåla ferdige?'))finishCurrent(true);else if(window.confirm('Avslutta delvis?'))finishCurrent(false)}else if(manualWarmupFinish||!running||stageIsComplete||window.confirm(finishLabel==='Avslutt'?'Avslutta økta og gå til resultat?':'Fullføra denne delen og gå vidare?'))finishCurrent()}} disabled={!hasStarted}>
            <CheckCircle2 size={18}/><span>{format==='Chipper'?'Fullfør Chipper':finishLabel==='Avslutt'?'Avslutt økta':finishLabel}</span>
          </button>}
          {!hasStarted&&countdownDeadline===null&&onEndPreparedSession&&<button type="button" className="secondary-button gg-leonardo-stop" onClick={onEndPreparedSession}>Avslutt heile økta</button>}
          {hasStarted&&onEndSession&&<button type="button" className="secondary-button gg-leonardo-stop" onClick={requestEndSession}>Avslutt heile økta</button>}
          <small>{canExitBeforeStart?'Ingen økt eller resultat blir lagra.':hasStarted ? finishLabel==='Avslutt'?'Kontroller resultat og lagre økta etterpå':'Neste del følgjer overgangsplanen' : 'Start timeren før du avsluttar økta'}</small>
        </div>
      </section></TimerPanel>:id==='info'?<TimerPanel key={id} id="info" layout={panelLayout.info} deviceProfile={deviceProfile}><aside className="timer-side timer-side-left">
        <div className="timer-bottom-heading">ØKTINFORMASJON</div>
        {liveInstruction&&<p className="gg-desktop-instruction">{liveInstruction}</p>}
        <div className="timer-side-stat"><span>MEDGÅTT TID</span><b>{clock(elapsed)}</b></div>
        {(isCountdown || isStationCircuit) && <div className="timer-side-stat"><span>GJENVERANDE TID</span><b>{clock(remainingTotal)}</b></div>}
        {isEMOM && <><div className="timer-side-stat"><span>GJENSTÅANDE ØKTTID</span><b>{clock(remainingTotal)}</b></div><div className="timer-side-stat"><span>{isEmomWorkPhase?'ARBEID ATT':isEmomRestPhase?'PAUSE ATT':'NESTE START OM'}</span><b>{clock(emomPhaseRemaining)}</b></div></>}
        {isStationCircuit && <><div className="timer-side-stat"><span>RUNDE</span><b>{Math.min(currentRound,Number(rounds)||1)}/{rounds}</b></div><div className="timer-side-stat"><span>ARBEID / BYTE</span><b>{effectiveWorkSeconds}s / {effectiveRestSeconds}s</b></div></>}
        {isTimedInterval && <><div className="timer-side-stat"><span>ØKTA ATT</span><b>{clock(remainingTotal)}</b></div><div className="timer-side-stat"><span>RUNDE</span><b>{roundsShown}/{rounds}</b></div></>}
        {isForTime && showTimeCap && <div className="timer-side-stat"><span>TIDSGRENSE</span><b>{clock(Math.max(0,target-elapsed))}</b></div>}
        {isDeathBy&&<><div className="timer-side-stat"><span>INTERVALL ATT</span><b>{clock(deathByStatus.secondsLeft)}</b></div><div className="timer-side-stat"><span>{deathByStatus.failed?'STOPPA I RUNDE':'RUNDE / REPS'}</span><b>{deathByStatus.round} / {deathByStatus.targetReps}</b></div><div className="timer-side-stat"><span>FULLFØRTE RUNDER</span><b>{deathByCompletedRounds}</b></div></>}
        {isLadder&&<><div className="timer-side-stat"><span>FULLFØRTE TRINN</span><b>{ladderCompletedRounds} / {ladderProgress.maxRounds}</b></div><div className="timer-side-stat"><span>REPS I TRINNET</span><b>{ladderProgress.targetReps}</b></div></>}

      </aside></TimerPanel>:id==='laps'?<TimerPanel key={id} id="laps" layout={panelLayout.laps} deviceProfile={deviceProfile}><aside className="timer-side timer-side-right">
        <div className="timer-lap-heading">RUNDETIDER <b>{laps.length}</b></div>
        {laps.length ? <ol className="timer-lap-list">{laps.map((lap,index)=><li key={index}><span>Runde {index+1}</span><b>{clock(lap)}</b></li>)}</ol> : <p className="timer-no-laps">Registrer kvar fullførte runde her.</p>}
      </aside></TimerPanel>:<TimerPanel key={id} id="music" layout={panelLayout.music} deviceProfile={deviceProfile}><MusicMiniPlayer /></TimerPanel>)}
      </div>

    <small>{isStationCircuit ? 'Stasjonssirkel · roterande stasjonar · fast tal rundar' : isTimedInterval ? 'Arbeid / kvile · samla økttid og tid att' : prepCountdown?'Oppvarming · roleg kvalitetsarbeid til tida er ute':samspelNoncompetitive(samspel)?'Kvalitetsarbeid · avslutt når de er ferdige':isCountdown ? 'AMRAP · registrer kvar fullførte runde' : isEMOM ? `${emomDisplayLabel(emomCycle)} · ${Math.ceil(target/emomCycle)} intervall` : isDeathBy ? `Death By · ${deathByStatus.targetReps} reps på ${deathByStatus.intervalSeconds} sekund · ${deathByCompletedRounds} rundar fullførte` : isLadder ? `Ladder · ${ladderCompletedRounds} av ${ladderProgress.maxRounds} trinn · ${ladderProgress.targetReps} reps neste trinn` : isForTime ? 'Stoppeklokke med eventuell tidsgrense' : 'Stoppeklokke – tel medgått tid'}</small>
  </div>
  </>}
  </div>
}



// Non-clock stages are part of the live timer, not another page in the app.
function TimerInterlude({timerWindow,wodName,stage,originLabel,onBackground,visible=true,stop=false,children}){
 const focused=timerWindow?.focused&&visible&&!stop
 const [native,setNative]=useState(false)
 const root=timerWindow?.root
 useEffect(()=>{
  if(!focused)return
  const sync=()=>setNative(Boolean(document.fullscreenElement&&document.fullscreenElement===root?.current))
  const oldOverflow=document.body.style.overflow
  document.body.style.overflow='hidden'
  sync()
  document.addEventListener('fullscreenchange',sync)
  return ()=>{document.body.style.overflow=oldOverflow;document.removeEventListener('fullscreenchange',sync)}
 },[focused,root])
 async function toggleFullscreen(){
  try{if(document.fullscreenElement===root?.current)await document.exitFullscreen?.()
   else await root?.current?.requestFullscreen?.()
  }catch{/* CSS timer mode remains available. */}
 }
 async function returnToApp(){
  try{if(document.fullscreenElement===root?.current)await document.exitFullscreen?.()}catch{/* Same as the clock. */}
  onBackground?.()
 }
 if(!focused)return children
 return <div className="engine-timer timer-focused timer-customized gg-timer-interlude">
  <section className="gg-live-timer gg-live-timer--interlude" aria-label="Fullskjermsklokke for treningsøkt">
   <header className="gg-live-timer__header">
    <div className="gg-live-timer__identity"><span className="gg-live-timer__brand">GARASJEGYM</span><strong>{stage}</strong><span className="gg-live-timer__origin">{originLabel}</span></div>
    <div className="gg-live-timer__tools">
     <button type="button" onClick={toggleFullscreen} aria-label={native?'Vis nettlesarfelt':'Skjul nettlesarfelt – ekte fullskjerm'} title="Fullskjerm">{native?<Minimize2 size={21}/>:<Maximize2 size={21}/>}</button>
     <button type="button" onClick={returnToApp} aria-label="Til oversikt – økta held fram" title="Til oversikt – økta held fram"><House size={20}/></button>
    </div>
   </header>
   <div className="gg-timer-interlude-content">{wodName&&<span className="gg-live-timer__wod-name">{wodName}</span>}{children}</div>
  </section>
 </div>
}

/** Keep both stages inside the original Del 0, so plan/result identities do not change. */
function WarmupAwareTimer({warmupBlock,warmupSchema,...props}){
 const plan=warmupBlock?warmupRuntimePlan(warmupBlock,warmupSchema||{},props.prescriptionLevel,props.resumeState?.warmup_stage):null
 return plan?<MixedWarmupTimer {...props} plan={plan}/>:<Timer {...props}/>
}
function MixedWarmupTimer({plan, resumeState, onSnapshot, onFinish, onEndSession, stop=false, ...props}){
 const finishConfirm=useFlowConfirm()
 const restoredManual=resumeState?.warmup_stage==='manual'
 const [manual,setManual]=useState(restoredManual)
 const inManual=useRef(restoredManual),done=useRef(false)
 const manualStarted=useRef(restoredManual?Number(resumeState.warmup_manual_started_at)||Date.now():null)
 const rowElapsed=useRef(restoredManual?Number(resumeState.warmup_row_elapsed)||0:0)
 const snapshotRef=useRef(onSnapshot),finishRef=useRef(onFinish),endRef=useRef(onEndSession)
 snapshotRef.current=onSnapshot;finishRef.current=onFinish;endRef.current=onEndSession
 const enterManual=useCallback(snapshot=>{
   if(inManual.current||done.current)return
   inManual.current=true
   rowElapsed.current=Math.min(plan.seconds,Math.max(0,Number(snapshot.elapsed)||0))
   manualStarted.current=Date.now()
   if(!props.timerWindow&&document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
   snapshotRef.current?.(warmupManualSnapshot(rowElapsed.current,manualStarted.current))
   setManual(true)
 },[plan.seconds,props.timerWindow?.root])
 const reportRow=useCallback(snapshot=>{
   if(inManual.current||done.current)return
   if(snapshot.hasStarted&&!snapshot.running&&snapshot.phase==='FERDIG'&&Number(snapshot.elapsed)>=plan.seconds){enterManual(snapshot);return}
   snapshotRef.current?.({...snapshot,warmup_stage:'row',roundsCompleted:0,laps:[]})
 },[enterManual,plan.seconds])
 const endRow=useCallback(snapshot=>{
   if(done.current)return
   done.current=true
   endRef.current?.({...snapshot,roundsCompleted:0,laps:[],warmup_stage:'row'})
 },[])
 useEffect(()=>{
   if(!manual||stop||done.current)return
   const report=()=>{if(!done.current)snapshotRef.current?.(warmupManualSnapshot(rowElapsed.current,manualStarted.current))}
   report()
   const id=window.setInterval(report,1000)
   return ()=>window.clearInterval(id)
 },[manual,stop])
 async function completeManual(abort=false){
   if(stop||done.current)return
   if(abort&&!await finishConfirm.ask({title:'Avslutta heile økta?',message:'Gå til resultat og før berre utført arbeid.',confirmLabel:'Avslutt · før resultat',cancelLabel:'Hald fram'}))return
   if(done.current)return
   done.current=true
   const snapshot=warmupManualSnapshot(rowElapsed.current,manualStarted.current,Date.now(),abort?'AVBROTEN':'FULLFØRT')
   snapshotRef.current?.(snapshot)
   if(abort&&endRef.current)endRef.current(snapshot);else finishRef.current?.(snapshot)
 }
 if(!manual){
   const rowSchema={format:'Nedteljing',prep_countdown:true,prep_only:true,duration_seconds:plan.seconds,items:[plan.row]}
   return <Timer {...props} format="Nedteljing" minutes={String(Math.floor(plan.seconds/60))} seconds={String(plan.seconds%60)} timerSettings={{duration_seconds:plan.seconds,workout_schema:rowSchema}} exerciseList={[plan.row]} activeExercise={plan.row.exercise_name||plan.row.name} nextExercise="" ghostWod={null} resumeState={resumeState} onSnapshot={reportRow} onFinish={enterManual} onEndSession={onEndSession?endRow:null} finishLabel="Vidare til aktivering" completeStatusLabel="ROING FERDIG" wodName={props.wodName+' · 1/2 · roing'} stop={stop}/>
 }
 return <TimerInterlude {...props} stop={stop} stage="Oppvarming"><section className="engine-section gg-warmup-manual" aria-label="Aktivering og teknikk" style={{display:'grid',gap:12}}>
   <div><span className="section-kicker">DEL 0 · 2/2</span><h3>Aktivering og teknikk</h3><small>Gjer heile bolken i eige tempo. Ingen registrering per øving.</small></div>
   <div>{plan.manualItems.map((item,i)=><div key={i} style={{display:'grid',gridTemplateColumns:'36px 1fr',gap:10,alignItems:'center',padding:'8px 0',borderBottom:'1px solid var(--line, #354150)'}}><ExerciseMark exercise={item} size={32}/><div><strong>{item.exercise_name||item.name||'Pause'}</strong><div><small>{cardDose(item,props.prescriptionLevel,false,props.doseVariant)}</small></div></div></div>)}</div>
   <button type="button" className="primary-button" disabled={stop} onClick={()=>completeManual(false)}><CheckCircle2 size={19}/> Ferdig med oppvarming</button>
   {onEndSession&&<button type="button" className="text-button" disabled={stop} onClick={()=>completeManual(true)}>Avslutt heile økta</button>}
 </section><FlowConfirmDialog dialog={finishConfirm.dialog} onClose={finishConfirm.finish}/></TimerInterlude>
}

/**
 * Composite WOD uses the same timer for every block, remounted with a
 * block-scoped format, time cap and exercise list. Explicit handoffs preserve
 * progress; only programmed pauses can start the next timer automatically.
 */
function CompositeTimer({doseVariant='common',schema,exerciseList=[],previousLogs=[],prescriptionLevel='rx',wodName='',originLabel='',onSnapshot,onFinish,onBackground,onSkipWarmup,onCancelBeforeStart=null,onPrepareWorkout=null,onTimerStudio=null,visible=true,stop=false,resumeState=null,offline=false,draftProtected=true}) {
 const blocks=Array.isArray(schema?.wod_engine?.blocks)?schema.wod_engine.blocks:[]
 const [active,setActive]=useState(()=>{
  const index=Math.min(Math.max(0,Number(resumeState?.active_block_index)||0),Math.max(0,blocks.length-1))
  const transition=resumeState?.composite_transition
  // Recover old warmup confirmation drafts at the actual next timer, still stopped.
  if(transition?.mode==='warmup-ready'&&transition.from===index&&!resumeState?.session_ended_early
    &&blocks[index+1]&&isWarmupResultBlock(blocks[index],schema)&&!isWarmupResultBlock(blocks[index+1],schema))return index+1
  return index
 })
 const [results,setResults]=useState(()=>resumeState?.block_results||{})
 const [interlude,setInterlude]=useState(()=>resumeState?.composite_transition?.mode==='timed'?resumeState.composite_transition:null)
 const [remaining,setRemaining]=useState(()=>Math.max(0,Math.ceil(((Number(resumeState?.composite_transition?.deadline)||0)-Date.now())/1000)))
 const [autoStartIndex,setAutoStartIndex]=useState(null)
 const [breakHistory,setBreakHistory]=useState(()=>resumeState?.composite_breaks||[])
 const [finishPending,setFinishPending]=useState(false)
 const [ended,setEnded]=useState(Boolean(resumeState?.session_ended_early))
 const finishedSkill=useRef(new Set()),endedEarly=useRef(Boolean(resumeState?.session_ended_early)),sharedHandoff=useRef(false)
 const fullscreenRoot=useRef(null),settledTimedPause=useRef(null)
 const compositeConfirm=useFlowConfirm()
 const [focused,setFocused]=useState(()=>readDeviceProfile().device!=='desktop')
 const timerWindow={root:fullscreenRoot,focused,setFocused}
 useEffect(()=>{if(stop&&document.fullscreenElement&&document.fullscreenElement===fullscreenRoot.current)document.exitFullscreen?.().catch(()=>{})},[stop])
 const block=blocks[active],nextBlock=blocks[active+1]
 const sharedCap=sharedBuyInCap(blocks),sharedRemaining=sharedBuyInRemaining(blocks,results,active)
 const warmupHandoff=Boolean(block&&nextBlock&&isWarmupResultBlock(block,schema)&&!isWarmupResultBlock(nextBlock,schema))
 const reportBlock=useCallback(snapshot=>{if(!endedEarly.current)setResults(old=>mergeCompositeSnapshot(old,active,snapshot))},[active])
 const endSession=useCallback(snapshot=>{if(endedEarly.current)return;endedEarly.current=true;setEnded(true);setInterlude(null);if(snapshot)setResults(old=>({...old,[active]:{...old[active],...snapshot}}));setFinishPending(true)},[active])
 const advance=useCallback((autostart=false)=>{
  setInterlude(null)
  setAutoStartIndex(autostart?active+1:null)
  setActive(Math.min(active+1,blocks.length-1))
 },[active,blocks.length])
 const settleTimedPause=useCallback((pause,skipped=false)=>{
  // Interval and visibility callbacks can run before React changes the active block.
  if(!pause||settledTimedPause.current===pause||endedEarly.current)return
  settledTimedPause.current=pause
  const elapsed=Math.max(0,Math.round((Date.now()-pause.startedAt)/1000))
  setBreakHistory(current=>[...current,{from:pause.from,planned_seconds:pause.seconds,elapsed_seconds:elapsed,...(skipped?{skipped:true}:{})}])
  advance(!skipped)
 },[advance])
 const beginTransition=useCallback(()=>{
  const mode=block?.transitionMode==='timed'?'timed':'manual'
  const seconds=compositeTransitionSeconds(block)
  if(mode==='timed'&&seconds>0){
   const startedAt=Date.now()
   setInterlude({from:active,mode:'timed',startedAt,deadline:startedAt+seconds*1000,seconds})
  } else advance(Boolean(block?.parallel_station_round&&block.parallel_station_round.index<block.parallel_station_round.plan.rounds))
 },[active,advance,block])
 const finishPart=useCallback(snapshot=>{
  if(endedEarly.current)return
  setResults(old=>({...old,[active]:{...old[active],...snapshot}}))
  if(active===blocks.length-1)setFinishPending(true)
  else if(sharedCap){if(sharedHandoff.current)return;if(sharedBuyInCanAdvance(blocks,snapshot)){sharedHandoff.current=true;advance(true)}else endSession(snapshot)}
  else beginTransition()
 },[active,blocks,beginTransition,onFinish,sharedCap,advance,endSession])
 useEffect(()=>{const snap=results[active];if(!sharedCap||active!==0||!snap?.hasStarted||endedEarly.current||sharedHandoff.current)return;if(snap.phase==='TIDSGRENSE')endSession(snap);else if(sharedBuyInCanAdvance(blocks,snap)){sharedHandoff.current=true;advance(true)}},[sharedCap,active,results,blocks,advance,endSession])
 // When a countdown finishes naturally, a preset pause begins without another click.
 useEffect(()=>{
  if(endedEarly.current||!block||active===blocks.length-1||interlude||block.transitionMode!=='timed'&&!warmupHandoff&&block.vierkraft_rotation?.active_round!==2&&!block.parallel_station_round)return
  const snapshot=results[active]
  if(snapshot?.hasStarted&&['FERDIG','TIDSGRENSE'].includes(snapshot.phase))beginTransition()
 },[active,block,interlude,results,beginTransition,blocks.length,warmupHandoff])
 useEffect(()=>{
  if(interlude?.mode!=='timed')return
  const refresh=()=>{
   if(endedEarly.current||compositeConfirm.dialog||settledTimedPause.current===interlude)return
   const seconds=Math.max(0,Math.ceil((interlude.deadline-Date.now())/1000))
   setRemaining(seconds)
   if(seconds===0)settleTimedPause(interlude)
  }
  refresh()
  const id=window.setInterval(refresh,250)
  document.addEventListener('visibilitychange',refresh)
  return ()=>{window.clearInterval(id);document.removeEventListener('visibilitychange',refresh)}
 },[interlude,settleTimedPause,compositeConfirm.dialog])
 useEffect(()=>{
  const details=blocks.map((part,index)=>({
   index,id:part.id,title:part.title,format:part.format,scoreMode:part.scoreMode||'auto',combination_mode:part.combinationMode||null,
   ...(isSkillPart(part)?{kind:'skill',skill:part.skill,skill_practice_status:results[index]?.skill_practice_status||null}:{}),
   source_wod_id:part.source_wod_id||null,source_wod_name:part.source_wod_name||null,
   source_wod_snapshot:part.source_wod_snapshot||null,
   benchmark_source_wod_id:equivalentLibraryWodSource(part),
   benchmark_family_wod_id:!part.samspel&&part.source_wod_snapshot?.library_category==='benchmark'&&part.source_wod_id===part.source_wod_snapshot.id?part.source_wod_id:null,
   duration_seconds:part.duration_seconds,
   elapsed:Number(results[index]?.elapsed)||0,
   roundsCompleted:Number(results[index]?.roundsCompleted)||0,
    guided_rep_count:results[index]?.guided_rep_count??null,guided_rep_total:results[index]?.guided_rep_total??null,guided_confirmed_reps:results[index]?.guided_confirmed_reps??null,
   death_by_completed_rounds:results[index]?.death_by_completed_rounds??null,
   death_by_failed_round:results[index]?.death_by_failed_round??null,
   death_by_interval_seconds:results[index]?.death_by_interval_seconds??null,
   death_by_extra_reps:results[index]?.death_by_extra_reps??null,
   ladder_completed_rounds:results[index]?.ladder_completed_rounds??null,
   ladder_finished:results[index]?.ladder_finished??null,
   laps:results[index]?.laps||[],
   ...(part.samspel?{samspel:compositeSamspelConfig(part)}:{}),
   ...(part.warmup_group?{warmup_group:part.warmup_group,prep_skipped:!!results[index]?.prep_skipped}:{}),
   phase:results[index]?.phase||'Klar',shortened:results[index]?.shortened===true,
   completed:['FULLFØRT','FERDIG','TIDSGRENSE'].includes(results[index]?.phase)&&!(part.format==='Chipper'&&results[index]?.chipper_all_goals_confirmed===false)&&!(part.format==='Ladder'&&results[index]?.ladder_finished!==true)&&!(Number(results[index]?.guided_rep_total)>0&&Number(results[index]?.guided_rep_count)<Number(results[index]?.guided_rep_total))&&!(part.format==='For Time'&&Number(part.rounds)>0&&(Number(results[index]?.roundsCompleted)||0)<Number(part.rounds)),
   chipper_all_goals_confirmed:part.format==='Chipper'?results[index]?.chipper_all_goals_confirmed??null:null,
   chipper_confirmed_count:part.format==='Chipper'?results[index]?.chipper_confirmed_count??null:null,
   chipper_splits:part.format==='Chipper'?normalizeChipperSplits(results[index]?.chipper_splits,results[index]?.chipper_confirmed_count||0,results[index]?.elapsed??Infinity):[],
   time_cap_reached:results[index]?.phase==='TIDSGRENSE'
  }))
  const current=results[active]||{}
  const amrap=details.filter(part=>!part.warmup_group&&!part.samspel).filter(part=>part.format==='AMRAP'||(['Couplet','Triplet'].includes(part.format)&&part.combination_mode==='AMRAP')).slice(-1)[0]
  onSnapshot({...current,...(interlude&&warmupHandoff?{phase:'NESTE DEL',running:false}:{}),elapsed:details.reduce((a,b)=>a+b.elapsed,0),roundsCompleted:amrap?.roundsCompleted||0,laps:amrap?.laps||[],active_block_index:active,block_results:results,block_summary:details,composite_transition:interlude,composite_breaks:breakHistory,session_ended_early:ended,format:COMPOSITE_FORMAT})
 },[results,active,blocks,onSnapshot,interlude,breakHistory,ended,warmupHandoff])
 // Make sure the last block result reaches the parent before opening result review.
 useEffect(()=>{if(!finishPending)return;onFinish();setFinishPending(false)},[finishPending,onFinish])
 if(!block)return <div className="training-state">Denne WOD-en manglar timerdelar. Kontroller WOD Builder.</div>
 const current=compositeBlockForTimer(sharedCap?{...block,minutes:Math.max(1,sharedRemaining)/60,duration_seconds:Math.max(1,sharedRemaining)}:block,active)
 const skip=!interlude&&skipZuendung(blocks,active,results)
 function completeSkill(status){if(stop||finishPending||finishedSkill.current.has(active))return;finishedSkill.current.add(active);finishPart(skillPracticeResult(current,status))}
 const timerConfig=isSkillPart(current)?null:compositeTimerConfig(current)
 const nextTitle=nextBlock?.title||'Neste del'
 const endPreparedInTimer=!interlude&&active>0&&!isSkillPart(current)&&!results[active]?.hasStarted
  &&isWarmupResultBlock(blocks[active-1],schema)&&!isWarmupResultBlock(current,schema)
  &&['FULLFØRT','FERDIG','TIDSGRENSE'].includes(results[active-1]?.phase)
 const endOutsideTimer=Boolean(interlude||active>0&&(!nextBlock||isSkillPart(current)||!results[active]?.hasStarted))
 async function endWhole(){
  if(await compositeConfirm.ask({title:'Avslutta heile økta?',message:'Gå til resultat og før berre utført arbeid.',confirmLabel:'Avslutt · før resultat',cancelLabel:'Hald fram'}))endSession(!interlude&&results[active]?.hasStarted?{...results[active],phase:'AVBROTEN',running:false}:null)
 }
 async function skipWarmup(){
  if(!skip||!await compositeConfirm.ask({title:'Hoppa over oppvarminga?',message:'Heile Del 0 blir markert som hoppa over. Hovudøkta startar ikkje før du er klar.',confirmLabel:'Hopp over oppvarminga',cancelLabel:'Hald fram med oppvarming'}))return
  stopPackAudio(sharedTrainingAudioContext);stopDirectAudio()
  onSkipWarmup?.(blocks.slice(0,skip.next))
  setResults(skip.results);setAutoStartIndex(null);setActive(skip.next)
 }
 const prepareInitial=active===0&&!ended&&!interlude&&canLeavePreparedWod({block_results:results,composite_transition:interlude})?onPrepareWorkout:null
 const transitionProps={timerWindow,visible,stop,wodName,originLabel,onBackground}
 const endControl=<button type="button" className="secondary-button gg-leonardo-stop" onClick={endWhole}>Avslutt heile økta</button>
 return <section ref={fullscreenRoot} className="gg-composite-training" aria-label="Samansett WOD">
  <div className={'gg-composite-progress gg-wod-tone-'+cardTone({...current,warm:/oppvarming|warm.?up/i.test(current.title||'')})}><strong>{wodName}</strong><span>Del {compositePartLabel(blocks,active)} · {current.title} · {current.format}</span>{sharedCap>0&&<small>Felles time cap · {clock(Math.max(0,sharedCap-Object.values(results).reduce((sum,s)=>sum+(Number(s?.elapsed)||0),0)))} att</small>}<small>{active<blocks.length-1?'Neste: '+nextTitle+' · '+blocks[active+1].format:'Siste del · avslutt og før resultata'}</small><div className="gg-architect-runtime-parts" aria-label="Delar i økta">{blocks.map((b,i)=><span key={b.id||i} className={'gg-wod-tone-'+cardTone({...b,warm:/oppvarming|warm.?up/i.test(b.title||'')})+(i===active?' current':'')} aria-current={i===active?'step':undefined} title={b.title||b.format}>{compositePartLabel(blocks,i)}</span>)}</div></div>

  {ended?<section className="gg-composite-break"><strong>Økta er avslutta</strong><small>Berre utført arbeid skal registrerast.</small><button type="button" className="primary-button" onClick={()=>onFinish()}>Registrer resultat</button></section>:interlude?<TimerInterlude {...transitionProps} stage="Pause mellom delane"><section className="gg-composite-break" aria-label="Pause mellom øktdelar" role="timer">
    <span className="wod-classic-kicker">PAUSE MELLOM DELANE</span>
    <strong>{String(Math.floor(remaining/60)).padStart(2,'0')}:{String(remaining%60).padStart(2,'0')}</strong>
    <p>{warmupHandoff?'Oppvarming ferdig.':'Del '+compositePartLabel(blocks,active)+' er ferdig.'} Neste: {nextTitle}. Klokka startar automatisk når pausa er over.</p>
    <button type="button" className="primary-button" onClick={()=>settleTimedPause(interlude,true)}>Hopp over pausa · klargjer neste del</button>
   </section>{endControl}</TimerInterlude>
   :isSkillPart(current)?<TimerInterlude {...transitionProps} stage="Progresjonstrening"><section className="gg-skill-practice" aria-label="Progresjonstrening"><span className="section-kicker">PROGRESJON · STEG {current.skill.stage}/{current.skill.total} · CA. {current.skill.minutes} MIN</span><h3>{current.skill.title}</h3><p>{current.skill.description}</p><ol>{current.skill.drills.map((drill,i)=><li key={i}>{drill}</li>)}</ol><div className="gg-skill-criterion"><small>MEISTRINGSKRITERIUM</small><strong>{current.skill.criterion}</strong></div><small>{current.skill.precaution} Øv med gode pausar. Gjennomføring er ikkje godkjend meistring.</small><button type="button" className="primary-button" disabled={stop||finishPending} onClick={()=>completeSkill('practiced')}><CheckCircle2 size={20}/> Øvd ferdig</button><button type="button" className="secondary-button" disabled={stop||finishPending} onClick={()=>completeSkill('skipped')}>Hopp over</button>{prepareInitial&&!stop&&<button type="button" className="secondary-button gg-optional-prep" onClick={prepareInitial}>Tilpass økta før start</button>}{active===0&&onCancelBeforeStart&&canLeavePreparedWod({block_results:results,composite_transition:interlude})&&<button type="button" className="text-button" onClick={onCancelBeforeStart}>Tilbake utan å starta</button>}</section>{endOutsideTimer&&endControl}</TimerInterlude>:<WarmupAwareTimer timerWindow={timerWindow} warmupBlock={current} warmupSchema={schema} key={current.id||active} visible={visible} offline={offline} draftProtected={draftProtected} onBackground={onBackground}
    onSkipWarmup={skip?skipWarmup:null}
    onCancelBeforeStart={active===0&&canLeavePreparedWod({block_results:results,composite_transition:interlude})?onCancelBeforeStart:null}
    onPrepareWorkout={prepareInitial}
    onTimerStudio={active===0&&!ended&&!interlude&&canLeavePreparedWod({block_results:results,composite_transition:interlude})?onTimerStudio:null}
    resumeState={resumeState?.block_results?.[active]||null}
    autoStartOnMount={autoStartIndex===active}
    format={timerConfig.format} minutes={timerConfig.minutes} seconds={timerConfig.seconds}
    exerciseList={current.items||[]} previousLogs={previousLogs} prescriptionLevel={prescriptionLevel} doseVariant={doseVariant}
    instructionSchema={schema} timerSettings={timerConfig.timerSettings} sharedClock={sharedCap>0}
    onSnapshot={reportBlock} stop={stop} onFinish={finishPart} onEndSession={active<blocks.length-1?endSession:null} onEndPreparedSession={endPreparedInTimer?endWhole:null}
    completeStatusLabel={nextBlock?isWarmupResultBlock(block,schema)?'OPPVARMINGSDEL FERDIG':'DEL FERDIG':''}
    finishLabel={sharedCap&&nextBlock?'Buy-in ferdig · start AMRAP':warmupHandoff?'Fullfør oppvarming':nextBlock?'Neste del':'Avslutt'}
    wodName={wodName+' · Del '+compositePartLabel(blocks,active)+' · '+current.title} originLabel={current.participation&&current.participation!=='individual'?`${originLabel} · ${formatParticipation(current)}`:originLabel}/>}
  {!ended&&!interlude&&!isSkillPart(current)&&endOutsideTimer&&!endPreparedInTimer&&endControl}<div className="gg-composite-progress-foot"><strong>{current.title}</strong><span>{interlude?'Førehandsinnstilt pause tel ned.':active<blocks.length-1?(sharedCap?'AMRAP startar direkte ved stadfesta buy-in.':'Manuell overgang eller planlagt pause til neste del.'):'Lagre dei separate delresultata etterpå.'}</span></div>
  <FlowConfirmDialog dialog={compositeConfirm.dialog} onClose={compositeConfirm.finish}/>
 </section>
}

export default function Training({ doseVariant='common', memberId = '', launchWodId = null, launchPTAppointmentId = null, linkedResult = false, classStartedAt = null, launchRetrospective = false, launchClassSessionId = null, launchClassResult = false, launchAssignmentId = null, launchProgramSessionId = null, launchProgramSessionTitle = '', onLaunchConsumed, onTimerSnapshot, onBackground, onOpenWodLibrary = () => {}, onOpenTrainingPlan = () => {}, onOpenSchedule = () => {}, onOpenDailyWod = () => {}, onOpenHistory = () => {}, onOpenPR = () => {}, visible = true, simpleMode = false, customerNavigation=false, quickStart = false, onQuickStartConsumed, quickManualEntry = false, onQuickManualEntryConsumed, skillLaunch=null, onSkillLaunchConsumed, onSaved, onDiscard, onVictoryClosed }) {
  const savedDraft = useRef(restoreWorkoutDraft(memberId)).current
  const [offlineLibrary]=useState(()=>readOfflineLibrary(memberId))
  const [offline,setOffline]=useState(()=>isOffline())
  const [syncNotice,setSyncNotice]=useState(()=>restoreWorkoutRetry(memberId,savedDraft)?'Validert resultat er sikra lokalt. Prøver å lagra når nettet er tilbake.':readWorkoutSubmission(memberId,savedDraft?.saveToken)?'Førre lagring er ikkje stadfesta. Kontroller treningsloggen eller prøv same resultat på nytt.':'')
  const [draftProtected,setDraftProtected]=useState(true)
  const pendingSave=useRef(restoreWorkoutRetry(memberId,savedDraft))
  const submissionRef=useRef(readWorkoutSubmission(memberId,savedDraft?.saveToken))
  const saveLock=useRef(false)
  const retrySave=useRef(null)
  const [previousCache,setPreviousCache]=useState(null)
  const previousLogs=ownPreviousLogs(previousCache,memberId)

  const [wods, setWods] = useState(()=>offlineLibrary?.wods||[])
  const [dailyWodId,setDailyWodId]=useState(null)
  const [exercises, setExercises] = useState(()=>offlineLibrary?.exercises||[])
  const [favoriteNames, setFavoriteNames] = useState([])
  const [favoriteWodIds, setFavoriteWodIds] = useState([])
  const [wodFavoritesOnly, setWodFavoritesOnly] = useState(false)
  const [wodSearch, setWodSearch] = useState('')
  const [expandedWodId, setExpandedWodId] = useState(null)
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const flowConfirm=useFlowConfirm()
  const resultAlertRef=useRef(null)
  const resultCorrectionRef=useRef(null)
  const [notice, setNotice] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveToken, setSaveToken] = useState(() => savedDraft?.saveToken || crypto.randomUUID())
  const [mode, setMode] = useState(() => savedDraft?.mode || 'home')
  const [wakeStatus,setWakeStatus]=useState('requesting')
  // Shared with DUALWERK; remains held through rest, pause and review.
  useEffect(()=>{
    if(mode!=='active'||!visible)return
    return keepTrainingScreenAwake({nav:navigator,doc:document,win:window,onStatus:setWakeStatus})
  },[mode,visible])
  const [initialSkill,setInitialSkill]=useState(null)
  const [reviewOpen,setReviewOpen]=useState(false)
  const [finishOpen,setFinishOpen]=useState(()=>Boolean(savedDraft?.finishOpen))
  const [resultSummary,setResultSummary]=useState(()=>Boolean(savedDraft?.resultSummary))
  const [reviewedResults,setReviewedResults]=useState(()=>savedDraft?.reviewedResults||{})
  const [victoryNotice,setVictoryNotice]=useState([])
  const [victoryOverlay,setVictoryOverlay]=useState([])
  const resultBodyRef=useRef(null)
  const resultDialogRef=useRef(null)
  const resultTitleRef=useRef(null)
  const trainingRootRef=useRef(null)
  const resultTouch=useRef(null)
  const [removedSet,setRemovedSet]=useState(null)
  const [resultSetIndex,setResultSetIndex]=useState(()=>Number(savedDraft?.resultSetIndex)||0)
  const [flowDetailed,setFlowDetailed]=useState(()=>Boolean(savedDraft?.flowDetailed))
  const [manualEntry,setManualEntry]=useState(() => Boolean(savedDraft?.manualEntry))
  const [manualLibraryEntry,setManualLibraryEntry]=useState(()=>Boolean(savedDraft?.manualLibraryEntry))
  const [manualLocation,setManualLocation]=useState(()=>savedDraft?.manualLocation||'')
  const [manualStrengthResult,setManualStrengthResult]=useState(()=>normalizeRetrospectiveOutcome(savedDraft?.manualStrengthResult))
  const [manualCompleted,setManualCompleted]=useState(()=>savedDraft?.manualCompleted===true)
  const [retroQuery,setRetroQuery]=useState('')
  const [confirmedPlannedEmom,setConfirmedPlannedEmom]=useState(()=>Boolean(savedDraft?.confirmedPlannedEmom))
  const [sessionPrepared,setSessionPrepared]=useState(() => Boolean(savedDraft?.sessionPrepared))
  const [freeEditorOpen,setFreeEditorOpen]=useState(false)
  const [timerStudioDraft,setTimerStudioDraft]=useState(null)
  const [source, setSource] = useState(() => savedDraft?.source || null)
  const [wodLevel,setWodLevel]=useState(() => savedDraft?.wodLevel || 'rx')
  const [resultDoseChoice,setResultDoseChoice]=useState(()=>doseProfile(doseVariant))
  const [classSessionId, setClassSessionId] = useState(() => savedDraft?.classSessionId || null)
  const [launchLinkContext,setLaunchLinkContext]=useState(() => savedDraft?.launchLinkContext || emptyTrainingLaunchContext())
  const [title, setTitle] = useState(() => savedDraft?.title || '')
  const [workoutDate,setWorkoutDate]=useState(()=>savedDraft?.workoutDate || localDateISO())
  const [manualWodIds,setManualWodIds]=useState(() => savedDraft?.manualWodIds || [])
  const [manualWodSelect,setManualWodSelect]=useState('')
  const [manualWodPickerOpen,setManualWodPickerOpen]=useState(false)
  const [manualWodQuery,setManualWodQuery]=useState('')
  const exerciseSearchRef=useRef(null)
  const [format, setFormat] = useState(() => savedDraft?.format || 'Fri trening')
  const [duration, setDuration] = useState(() => savedDraft?.duration || '10')
  const [durationSeconds, setDurationSeconds] = useState(() => savedDraft?.durationSeconds || '0')
  const [note, setNote] = useState(() => savedDraft?.note || '')
  const [sessionRpeDraft,setSessionRpeDraft]=useState(()=>savedDraft?.sessionRpeDraft||'')
  const [sessionMinutesDraft,setSessionMinutesDraft]=useState(()=>savedDraft?.sessionMinutesDraft||'')
  const [partnerLog,setPartnerLog]=useState(()=>savedDraft?.partnerLog||{mode:'',name:''})
  const [items, setItems] = useState(() => {
    const rows=savedDraft?.items||[]
    // A submitted receipt must keep its original input fingerprint.
    if(pendingSave.current||submissionRef.current||savedDraft?.confirmedPlannedEmom)return rows
    const schema=savedDraft?.source?.timer_settings?.workout_schema||{}
    const planned=getWodSchemaItems(schema)
    return rows.map(item=>({...item,...amrapDraftPlan(item,schema,savedDraft?.format,planned),sets:item.sets?.map(set=>set.planned_fields?.includes('height_cm')?{...set,height_cm:'',planned_fields:set.planned_fields.filter(field=>field!=='height_cm')}:set)||[]}))
  })
  const [query, setQuery] = useState('')
  const [pickerEquipment,setPickerEquipment]=useState('all'),[pickerView,setPickerView]=useState('all'),[pickerRecent,setPickerRecent]=useState(()=>readPickerRecent(memberId)),[pickerBrowse,setPickerBrowse]=useState(false)
  useEffect(()=>{setPickerRecent(readPickerRecent(memberId))},[memberId])
  const [scoreRounds, setScoreRounds] = useState(() => savedDraft?.scoreRounds || '')
  const [scoreReps, setScoreReps] = useState(() => savedDraft?.scoreReps || '')
  const [blockScores,setBlockScores]=useState(()=>savedDraft?.blockScores||{})
  const [scoreTime, setScoreTime] = useState(() => savedDraft?.scoreTime || '')
  const [scoreLoad, setScoreLoad] = useState(() => savedDraft?.scoreLoad || '')
  const [scoreCalories, setScoreCalories] = useState(() => savedDraft?.scoreCalories || '')
  const [scoreDistance, setScoreDistance] = useState(() => savedDraft?.scoreDistance || '')
  const [scoreUnit, setScoreUnit] = useState(() => savedDraft?.scoreUnit || 'm')
  const [participantDraft,setParticipantDraft]=useState(()=>({token:savedDraft?.saveToken,values:savedDraft?.participantScores||{}}))
  const participantScores=participantDraft.token===saveToken?participantDraft.values:{}
  const updateParticipantScore=(slot,field,value)=>setParticipantDraft(old=>{const values=old.token===saveToken?old.values:{};return {token:saveToken,values:{...values,[slot]:{...values[slot],[field]:value}}}})
  const [activeExerciseIndex, setActiveExerciseIndex] = useState(() => savedDraft?.activeExerciseIndex || 0)
  // Review results independently from the live timer; actual values stay in the existing draft.
  const previousFinishOpen=useRef(Boolean(savedDraft?.finishOpen))
  const reviewToken=useRef(savedDraft?.finishOpen?savedDraft.saveToken:null)
  const resultReturn=useRef(null)
  useEffect(()=>{
    const wasOpen=previousFinishOpen.current;previousFinishOpen.current=finishOpen
    if(!finishOpen||wasOpen||reviewToken.current===saveToken)return
    reviewToken.current=saveToken;resultReturn.current=null
    // Carry measured Death By scores into editable fields on first review; never overwrite corrections or manual entries.
    if(!manualEntry&&format==='Death By'&&timerSnapshot.death_by_completed_rounds!=null){
      setScoreRounds(old=>old!==''?old:String(timerSnapshot.death_by_completed_rounds))
      if(timerSnapshot.death_by_extra_reps!=null)setScoreReps(old=>old!==''?old:String(timerSnapshot.death_by_extra_reps))
    }
    const schema=source?.timer_settings?.workout_schema||{}
    const eligible=items.findIndex(item=>!source||!isWarmupResultItem(item,schema,format))
    const dedicated=samspelDedicatedResults(samspelConfig(schema))
    setActiveExerciseIndex(Math.max(0,eligible));setResultSetIndex(0);setFlowDetailed(false);setResultSummary(eligible<0||dedicated);setReviewedResults({});setConfirmedPlannedEmom(false)
    const unreached=new Set(timerSnapshot.session_ended_early?(timerSnapshot.block_summary||[]).filter(b=>b.index>timerSnapshot.active_block_index).map(b=>b.id):[])
    setItems(rows=>rows.map(item=>{
      if(unreached.has(item.block_id)||source&&isWarmupResultItem(item,schema,format))return clearFlowItem(item)
      if(variableAmrapRow(item)||!source||manualEntry||dedicated||source.personal_free_split_level||flowBlockForItem(item,schema,format).samspel)return item
      const group=flowItemGroup(item,schema,format)
      if(group.reporting==='done'&&!isEmomFormat(flowBlockForItem(item,schema,format).format))return item
      let result=item
      if(isEmomFormat(format))result=trimUnfinishedEmom(result,planCount(item))
      else if(isEmomFormat(flowBlockForItem(item,schema,format).format)){
        const block=timerSnapshot.block_summary?.find(b=>b.id===item.block_id)
        if(block){
          const same=rows.filter(r=>r.block_id===item.block_id),idx=same.findIndex(r=>r.key===item.key)
          let count=0
          for(let slot=1;slot<=Math.max(0,Number(block.roundsCompleted)||0);slot++)if(emomExerciseIndices(same,slot).includes(idx))count++
          result=trimUnfinishedEmom(result,count)
        }
      }
      return suggestResultWeight(result,wodLevel,resultDoseChoice,{workingWeight:group.reporting==='score',includeHeight:false})
    }))
  },[finishOpen])
  const resultDialogOpen=mode==='active'&&finishOpen
  useModalKeyboardFocus(resultDialogOpen,resultDialogRef,resultTitleRef,trainingRootRef)
  useEffect(()=>{if(finishOpen&&resultBodyRef.current)resultBodyRef.current.scrollTop=0},[finishOpen,activeExerciseIndex,resultSetIndex,resultSummary])
  useEffect(()=>{if(finishOpen&&error)resultAlertRef.current?.focus()},[finishOpen,error])
  useEffect(()=>{const correction=resultCorrectionRef.current;if(!finishOpen||!correction)return;const field=typeof correction==='string'?correction:correction.field;const scoped=typeof correction==='object'&&correction.itemIndex!=null?resultBodyRef.current?.querySelector('[data-flow-item="'+correction.itemIndex+'"]'):null;const row=scoped&&correction.setIndex!=null&&scoped.dataset.flowSet!==String(correction.setIndex)?scoped.querySelector('[data-flow-set="'+correction.setIndex+'"]'):scoped;const target=(row||resultBodyRef.current)?.querySelector('[data-result-field="'+field+'"]')||resultBodyRef.current?.querySelector('[data-result-field="'+field+'"]');if(target){const details=target.closest('details');if(details)details.open=true;target.focus();target.scrollIntoView({block:'nearest'})}resultCorrectionRef.current=null},[finishOpen,activeExerciseIndex,resultSetIndex,resultSummary,flowDetailed,error])
  const resultItem=items[activeExerciseIndex]
  const flowSchema=source?.timer_settings?.workout_schema||{}
  const rowMaxScore=format==='AMRAP'&&flowSchema.row_amrap_max_distance===true
  const rowMaxField=<label>Total distanse (m)<FlowNumberInput type="number" inputMode="decimal" min="0" step="any" data-result-field="scoreDistance" value={scoreDistance} onChange={e=>setScoreDistance(e.target.value)} placeholder="Ikkje registrert"/></label>
  const ygigContext={format,assignmentId:launchLinkContext.assignmentId||launchAssignmentId,programSessionId:launchLinkContext.programSessionId||launchProgramSessionId,classSessionId:classSessionId||launchClassSessionId}
  const personalYgig=personalYgigSelected(source,ygigContext)
  const canPersonalYgig=personalYgigEligible(source,ygigContext)
  const personalSynkron=personalSynkronSelected(source,ygigContext)
  const canPersonalSynkron=personalSynkronEligible(source,ygigContext)
  const splitOptions=useMemo(()=>personalFreeSplitTargets(source,ygigContext,wodLevel),[source,format,ygigContext.assignmentId,ygigContext.programSessionId,ygigContext.classSessionId,wodLevel])
  const splitTargets=useMemo(()=>!manualEntry&&source?.personal_free_split_level?personalFreeSplitTargets(source,ygigContext,source.personal_free_split_level):[],[source,manualEntry,format,ygigContext.assignmentId,ygigContext.programSessionId,ygigContext.classSessionId])
  const personalFreeSplit=splitTargets.length>0
  const invalidFreeSplit=Boolean(source?.personal_free_split_level&&!personalFreeSplit)
  const canPersonalPartner=personalPartnerAllowed(source,ygigContext)
  const canSharePartnerLog=Boolean(source?.id&&source.is_published===true&&flowSchema.wod_engine?.participation==='partner'&&!classSessionId&&!launchLinkContext.assignmentId&&!launchLinkContext.programSessionId&&!manualEntry&&!source.session_wod_ids?.length)
  const personalPartnerMode=canPersonalPartner?(personalYgig?'YGIG':personalSynkron?'Synkron':personalFreeSplit?'Free Split':partnerLog.mode):''
  const resultEligibleIndices=items.map((item,index)=>!source||!isWarmupResultItem(item,flowSchema,format)?index:-1).filter(index=>index>=0)
  const resultGroup=resultItem?flowItemGroup(resultItem,flowSchema,format):null
  const resultBlock=resultItem?flowBlockForItem(resultItem,flowSchema,format):null
  const resultPlanBlocks=flowSchema.wod_engine?.blocks||flowSchema.composite_blocks||[]
  const sharedPartnerBuyIn=Boolean(sharedBuyInCap(resultPlanBlocks)&&isPartnerFreeSplit(resultPlanBlocks[1]))
  const buyInDistance=sharedPartnerBuyIn?sharedBuyInDistance(items,resultPlanBlocks[0],wodLevel):null
  const isOwnSplitItem=item=>isPartnerFreeSplit(resultPlanBlocks.find(b=>b.id===item?.block_id))
  const buyInComplete=!!buyInDistance&&(manualEntry?blockScores[resultPlanBlocks[0].id]?.completed===true:timerSnapshot.block_summary?.find(b=>b.id===resultPlanBlocks[0].id)?.completed===true)
  const buyInResultPanel=buyInDistance&&<section className="gg-flow-score-load" aria-label="Personleg Buy-in-resultat"><strong>{buyInDistance.item.exercise_name} · ditt arbeid</strong><small>Planlagt lagmål: {buyInDistance.meters} m. Før di faktiske distanse, ikkje laget si.</small><label>Mine meter<FlowNumberInput field="rowValue" data-result-field="rowValue" type="number" inputMode="decimal" min="0" step="any" value={buyInDistance.item.rowValue??''} onChange={e=>updateExercise(buyInDistance.item.key,{rowValue:e.target.value,rowUnit:'m'})} placeholder="Ikkje registrert"/></label>{buyInComplete&&<button type="button" className="secondary-button" disabled={saving||Boolean(String(buyInDistance.item.rowValue??'').trim())} onClick={()=>updateExercise(buyInDistance.item.key,{rowValue:String(buyInDistance.meters/2),rowUnit:'m'})}>Stadfest mine 50 % · {buyInDistance.meters/2} m</button>}</section>
  const resultGroupIndices=resultGroup?items.map((item,index)=>flowItemGroup(item,flowSchema,format).id===resultGroup.id?index:-1).filter(index=>index>=0):[]
  const flowCompact=Boolean(source)&&!flowDetailed&&resultGroup&&resultGroup.reporting!=='sets'
  const simpleInterval=flowCompact&&resultGroup?.reporting==='done'&&resultGroup?.purpose==='perform'&&!resultBlock?.samspel&&['Intervall','Tabata','Row Intervals'].includes(resultBlock?.format)
  const simpleEmom=flowCompact&&resultGroup?.reporting==='done'&&!manualEntry&&!resultBlock?.samspel&&isEmomFormat(resultBlock?.format)
  const resultCardParts=source?cardParts(source):[]
  const resultPages=source?items.reduce((pages,item,index)=>{if(!resultEligibleIndices.includes(index))return pages;const group=flowItemGroup(item,flowSchema,format);const existing=pages.find(page=>page.id===group.id);if(existing)existing.indices.push(index);else pages.push({...group,indices:[index]});return pages},[]):[]
  const resultPageIndex=resultPages.findIndex(page=>page.id===resultGroup?.id)
  const flowGrid=Boolean(source)&&!flowDetailed&&resultGroup?.reporting==='sets'&&resultGroupIndices.length>0
  const singleScoreReview=Boolean(source)&&!manualEntry&&format!==COMPOSITE_FORMAT&&!samspelConfig(flowSchema)&&resultPages.length===1&&resultPages[0].reporting==='score'&&(['AMRAP','For Time','Chipper'].includes(format)||['Couplet','Triplet'].includes(format)&&['AMRAP','For Time'].includes(flowSchema.combination_mode))
  const directResultSave=singleScoreReview&&flowCompact&&!resultSummary
  const flowRecorded=flowCompletionRows(blockScores)
  const flowSessionStatus=blockScores.__flow_session?.status||''
  const flowCompletionOnly=Boolean(source)&&(format!==COMPOSITE_FORMAT||flowSchema.library_category==='warmup')&&items.length>0&&items.every(item=>flowItemGroup(item,flowSchema,format).reporting==='done')
  const customComplexResult=resultItem?.is_complex&&resultItem?.complex_family==='custom'
  const entered=value=>value!==null&&value!==undefined&&String(value).trim()!==''
  const missingLoad=item=>!item?.is_rest&&item?.uses_load?(item.sets||[]).filter(missingResultWeight).length:0
  const pendingWeightItems=resultEligibleIndices.map(index=>items[index]).filter(item=>flowItemGroup(item,flowSchema,format).reporting==='sets'&&missingLoad(item)>0)
  function chooseResultLevel(level){
    if(level===wodLevel)return
    setWodLevel(level);setReviewedResults({});setConfirmedPlannedEmom(false)
    setItems(rows=>rows.map(item=>{
      if(variableAmrapRow(item))return {...item,prescription_label:doseLabel(item,level,resultDoseChoice)}
      if(!item.prescription_levels||isWarmupResultItem(item,flowSchema,format))return item
      const updated=refreshResultPlan(item,level,resultDoseChoice)
      const reached=!timerSnapshot.session_ended_early||!(timerSnapshot.block_summary||[]).some(b=>b.id===item.block_id&&b.index>timerSnapshot.active_block_index)
      const group=flowItemGroup(item,flowSchema,format)
      const eligible=source&&!personalFreeSplit&&!manualEntry&&reached&&group.reporting!=='done'&&!flowBlockForItem(item,flowSchema,format).samspel
      return {...(eligible?suggestResultWeight(updated,level,resultDoseChoice,{workingWeight:group.reporting==='score',includeHeight:false}):updated),prescription_label:doseLabel(item,level,resultDoseChoice)}
    }))
  }
  function chooseReviewProfile(choice){
    setResultDoseChoice(choice);setReviewedResults({});setConfirmedPlannedEmom(false)
    setItems(rows=>rows.map(item=>{
      if(variableAmrapRow(item))return {...item,prescription_label:doseLabel(item,wodLevel,choice)}
      if(!source||personalFreeSplit||manualEntry||isWarmupResultItem(item,flowSchema,format)||flowBlockForItem(item,flowSchema,format).samspel||flowItemGroup(item,flowSchema,format).reporting==='done')return item
      const reached=!timerSnapshot.session_ended_early||!(timerSnapshot.block_summary||[]).some(b=>b.id===item.block_id&&b.index>timerSnapshot.active_block_index)
      if(!reached)return item
      const updated=refreshResultPlan(item,wodLevel,choice)
      return {...suggestResultWeight(updated,wodLevel,choice,{workingWeight:flowItemGroup(item,flowSchema,format).reporting==='score',includeHeight:false}),prescription_label:doseLabel(item,wodLevel,choice)}
    }))
  }
  function planCount(item){
    if(manualEntry)return Infinity
    const block=format===COMPOSITE_FORMAT?timerSnapshot.block_summary?.find(b=>b.id===item.block_id):null
    if(timerSnapshot.session_ended_early&&block&&block.index>timerSnapshot.active_block_index)return 0
    if(!isEmomFormat(block?.format||format))return Infinity
    const group=block?items.filter(row=>row.block_id===item.block_id):items
    const slots=Math.max(0,Math.floor(Number(block?.roundsCompleted??timerSnapshot.roundsCompleted)||0))
    const index=group.findIndex(row=>row.key===item.key)
    let count=0
    for(let slot=1;slot<=slots;slot++)if(emomExerciseIndices(group,slot).includes(index))count++
    return count
  }
  function applyFixedRoundResults(block,rounds,extra){
    try{
      let group=items.filter(item=>item.block_id===block.id)
      const plan=activeWodEngine.blocks.find(b=>b.id===block.id)
      if(!plan||plan.samspel||!isRoundForTime(plan)&&plan.format!=='AMRAP')throw Error('Denne delen krev individuell detaljregistrering.')
      if(plan.items?.some(x=>x.amrap_rounds||x.amrap_ladder))throw Error('Varierande rundar blir rekna frå rundeskåren. Registrer faktisk belastning i detaljane.')
      if(isRoundForTime(plan)&&Number(plan.rounds)>0&&(Number(rounds)>Number(plan.rounds)||Number(rounds)===Number(plan.rounds)&&Number(extra)>0))throw Error('Resultatet er større enn den planlagde økta.')
      const draft=blockScores[block.id]||{}
      if(!draft.fixedRoundDraft&&entered(draft.workingKg))group=applyCommonRoundWeight(group,wodLevel,draft.workingKg)
      const {confirmed:changed,receipt}=verifyFixedRoundDraft(group,wodLevel,Number(rounds),Number(extra),draft.fixedRoundDraft,isPartnerFreeSplit(plan)?0.5:1)
      setBlockScores(old=>({...old,[block.id]:{...old[block.id],fixedRoundDraft:receipt}}))
      const byKey=new Map(changed.map(item=>[item.key,item]))
      setItems(old=>old.map(item=>byKey.get(item.key)||item))
      setReviewedResults(old=>({...old,...Object.fromEntries(changed.map(item=>[item.key,true]))}))
      setError('')
    }catch(e){setError(e.message||'Kontroller resultata.')}
  }
  function setEmomWorkingWeight(item,value){
    const count=planCount(item)
    if(!Number.isInteger(count)||count<=0)return
    setReviewedResults(old=>({...old,[item.key]:false}));setConfirmedPlannedEmom(false)
    setItems(old=>old.map(row=>{if(row.key!==item.key)return row;const sets=[...row.sets];while(sets.length<count)sets.push(emptyFlowSet());return {...row,sets:sets.map((s,i)=>i<count?editPlannedSet(s,{load_kg:value}):s)}}))
  }
  function useResultPlan(item,choice=resultDoseChoice){
    const count=planCount(item)
    if(variableAmrapRow(item)||personalFreeSplit||isOwnSplitItem(item)||count<=0||isErgExercise(item))return
    setReviewedResults(old=>({...old,[item.key]:false}));setConfirmedPlannedEmom(false)
    setItems(rows=>rows.map(row=>{if(row.key!==item.key)return row;const plannedCount=Number.isFinite(count)?count:Math.max(1,row.sets.length);const expanded=plannedCount>row.sets.length?{...row,sets:[...row.sets,...Array.from({length:plannedCount-row.sets.length},()=>emptyFlowSet())]}:row;return fillResultPlan(expanded,wodLevel,choice,{count:plannedCount})}))
  }
  const reviewedCount=resultEligibleIndices.filter(index=>reviewedResults[items[index].key]||items[index].is_rest).length
  const resultReviews=items.map(item=>exerciseResultReview(item,Boolean(reviewedResults[item.key]),confirmedPlannedEmom,flowRecorded.find(part=>part.id===flowItemGroup(item,flowSchema,format).id)?.status,wodLevel))
  const unregisteredCount=resultEligibleIndices.filter(index=>flowItemGroup(items[index],flowSchema,format).reporting!=='score'&&['missing','partial','unconfirmed'].includes(resultReviews[index].status)).length
  function selectResult(index){if(!resultEligibleIndices.includes(index))return;setResultSummary(false);setActiveExerciseIndex(index);setResultSetIndex(0);setFlowDetailed(false);setError('')}
  function openResultDetail(index,fromSummary=false){
    resultReturn.current={summary:fromSummary,index:resultGroupIndices.find(i=>resultEligibleIndices.includes(i))??index}
    selectResult(index);setFlowDetailed(true)
  }
  function returnFromDetail(){
    const target=resultReturn.current;resultReturn.current=null
    setError('');setFlowDetailed(false);setResultSetIndex(0)
    if(target?.summary){setResultSummary(true);return}
    const index=target?.index??resultGroupIndices.find(i=>resultEligibleIndices.includes(i))??activeExerciseIndex
    selectResult(index)
  }
  function nextFlowGroup(){const next=resultPages[resultPageIndex+1]?.indices[0];if(next!=null)selectResult(next);else{setResultSummary(true);setError('')}}
  async function markFlowGroup(status,keepMeasurements=false){
    if(!resultGroup||resultBlock?.samspel||saving||saveLock.current)return
    const keys=new Set(resultGroupIndices.map(index=>items[index].key))
    if(!keepMeasurements&&items.some(item=>keys.has(item.key)&&(entered(item.rowValue)||(item.sets||[]).some(set=>hasMeasuredFlowSet(set,item.prescribed_sets_prefilled))))&&!await flowConfirm.ask({"title":"Berre utført?","message":"Dei innskrivne måleresultata i denne delen blir fjerna.","confirmLabel":"Marker utført","cancelLabel":"Behald tala","danger":true}))return
    setBlockScores(old=>({...old,[resultGroup.id]:resultBlock?.scoreMode==='completion'?{primary:status==='done'?'complete':status==='partial'?'partial':'failed'}:{},['flow:'+resultGroup.id]:{status,title:resultGroup.title}}))
    if(format!==COMPOSITE_FORMAT){setScoreRounds('');setScoreReps('');setScoreTime('');setScoreLoad('');setScoreCalories('');setScoreDistance('')}
    if(!keepMeasurements||status==='skipped')setItems(old=>old.map(item=>keys.has(item.key)?clearFlowItem(item):item))
    setReviewedResults(old=>({...old,...Object.fromEntries([...keys].map(key=>[key,true]))}));nextFlowGroup()
  }
  function moveResult(delta){if(saving||!resultItem)return;if(resultSummary){if(delta<0){const last=resultPages.at(-1)?.indices[0]??resultEligibleIndices.at(-1);if(last!=null)selectResult(last)}return}if(delta<0&&flowDetailed&&resultSetIndex===0){returnFromDetail();return}if(delta>0){nextResult();return}if(flowGrid||flowCompact){const previous=resultPages[resultPageIndex-1]?.indices[0];if(previous!=null)selectResult(previous);return}if(resultSetIndex>0){setResultSetIndex(n=>n-1);return}const previous=resultEligibleIndices.filter(index=>index<activeExerciseIndex).at(-1);if(previous!=null){selectResult(previous);if(flowItemGroup(items[previous],flowSchema,format).reporting==='sets')setResultSetIndex(Math.max(0,items[previous].sets.length-1))}}
  async function markFlowSet(){if(!resultItem||saving)return;const set=resultItem.sets[resultSetIndex]||(!resultItem.sets.length&&resultSetIndex===0?emptyFlowSet():null);if(!set)return;if(hasMeasuredFlowSet(set,resultItem.prescribed_sets_prefilled)&&!await flowConfirm.ask({"title":"Berre utført?","message":"Måleresultatet for dette settet blir fjerna.","confirmLabel":"Marker utført","cancelLabel":"Behald tala","danger":true}))return;updateSet(resultItem.key,resultSetIndex,{...emptyFlowSet(set),flow_status:'done'});nextResult(true)}
  function nextResult(skipValidation=false){
    if(resultBlock?.samspel){nextFlowGroup();return}
    if(flowGrid){const issue=resultIssues.find(issue=>!issue.score&&resultGroupIndices.includes(issue.itemIndex));if(issue){correctResultIssue(issue);return}setReviewedResults(old=>({...old,...Object.fromEntries(resultGroupIndices.map(index=>[items[index].key,true]))}));nextFlowGroup();return}
    if(skipValidation!==true){const issue=resultIssues.find(issue=>flowCompact?(issue.blockId===resultGroup?.id||format!==COMPOSITE_FORMAT&&resultGroup?.reporting==='score'&&issue.itemIndex==null&&!issue.blockId):!issue.score&&issue.itemIndex===activeExerciseIndex&&(issue.setIndex==null||issue.setIndex===resultSetIndex));if(issue){correctResultIssue(issue);return}}
    setError('')
    if(flowCompact){nextFlowGroup();return}
    if(resultItem&&!resultItem.is_rest&&!isErgExercise(resultItem)&&resultSetIndex<resultItem.sets.length-1){setResultSetIndex(n=>n+1);return}
    if(resultItem)setReviewedResults(old=>({...old,[resultItem.key]:true}))
    if(flowDetailed&&(resultReturn.current||singleScoreReview)){returnFromDetail();return}
    const next=resultEligibleIndices.find(index=>index>activeExerciseIndex);if(next!=null){const continueDetails=flowDetailed&&flowItemGroup(items[next],flowSchema,format).id===resultGroup?.id;selectResult(next);if(continueDetails)setFlowDetailed(true)}
    else {setResultSummary(true);setError('')}
  }
  async function markGridSet(item,index){const set=item.sets[index]||(!item.sets.length&&index===0?emptyFlowSet():null);if(!set||saving)return;if(set.flow_status==='done'){updateSet(item.key,index,{flow_status:''});return}if(hasMeasuredFlowSet(set,item.prescribed_sets_prefilled)&&!await flowConfirm.ask({"title":"Berre utført?","message":"Måleresultatet for dette settet blir fjerna.","confirmLabel":"Marker utført","cancelLabel":"Behald tala","danger":true}))return;updateSet(item.key,index,{...emptyFlowSet(set),flow_status:'done'})}
  function changeComplexStatus(item,setIndex,status){
    const set=item.sets[setIndex]||(!item.sets.length&&setIndex===0?emptyFlowSet():null);if(!set||saving)return
    const next=set.complex_status===status?'':status
    updateSet(item.key,setIndex,{complex_status:next,reps:next==='complete'?(Number(set.reps)>0?set.reps:String(plannedComplexCycles(item,wodLevel))):next?'0':''})
  }
  function copyGridWeight(item){if(saving||!canCopyFirstResultWeight(item.sets))return;setReviewedResults(old=>({...old,[item.key]:false}));setConfirmedPlannedEmom(false);setItems(old=>old.map(row=>row.key===item.key?{...row,sets:copyFirstResultWeight(row.sets)}:row))}
  function copyGridReps(item){if(saving||!canCopyFirstResultReps(item.sets))return;setReviewedResults(old=>({...old,[item.key]:false}));setConfirmedPlannedEmom(false);setItems(old=>old.map(row=>row.key===item.key?{...row,sets:copyFirstResultReps(row.sets)}:row))}
  function copyFirstWeight(){
    if(resultItem)copyGridWeight(resultItem)
  }
  function confirmComplexWeights(){
    if(!customComplexResult)return
    setReviewedResults(old=>({...old,[resultItem.key]:false}));setConfirmedPlannedEmom(false)
    setItems(old=>old.map(item=>item.key===resultItem.key?{...item,sets:confirmWeightedComplexSets(item.sets,plannedComplexCycles(item,wodLevel))}:item))
  }
  const [timerSnapshot, setTimerSnapshot] = useState(() => savedDraft?.timerSnapshot || { elapsed: 0, laps: [], roundsCompleted: 0, phase: 'Klar', running: false })
  const warmupChoice=needsWarmupChoice({source,manualEntry,classSessionId,started:timerSnapshot.hasStarted||timerSnapshot.elapsed>0,accepted:blockScores.__warmup_choice?.accepted})
  const [restoredTimerSnapshot,setRestoredTimerSnapshot] = useState(() => savedDraft?.timerSnapshot ? {...savedDraft.timerSnapshot,restored:true} : null)
  const [timerLaunchId, setTimerLaunchId] = useState(0)
  const loadSequence = useRef(0)
  const [loadHistory,setLoadHistory]=useState(null)
  useEffect(()=>{
    if(!memberId||!finishOpen||!visible)return
    let live=true
    memberLoadRecords(supabase,memberId).then(get=>{if(live)setLoadHistory({memberId,get})}).catch(()=>{if(live)setLoadHistory(null)})
    return()=>{live=false}
  },[memberId,finishOpen,visible,saveToken])
  const latestDraft=useRef(null)
  useEffect(()=>{
    function flush(){
      const current=latestDraft.current
      if(current?.memberId===memberId&&current?.draft?.mode==='active'&&!saveLock.current)saveWorkoutDraft(memberId,current.draft)
    }
    const hide=()=>{if(document.hidden)flush()}
    window.addEventListener('pagehide',flush)
    document.addEventListener('visibilitychange',hide)
    return()=>{window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hide)}
  },[memberId])
  const draftSnapshot = {
      mode, manualEntry, manualLibraryEntry, manualLocation, sessionPrepared, manualCompleted, ...(manualStrengthResult?{manualStrengthResult}:{}), source, wodLevel, classSessionId,
      launchLinkContext, title, workoutDate, manualWodIds, format, duration,
      durationSeconds, note, ...(sessionRpeDraft?{sessionRpeDraft}:{}), ...(sessionMinutesDraft?{sessionMinutesDraft}:{}), items, scoreRounds, scoreReps, blockScores, scoreTime, scoreLoad,
      scoreCalories, scoreDistance, scoreUnit, saveToken, participantScores,
      activeExerciseIndex, resultSetIndex,flowDetailed,timerSnapshot, finishOpen,resultSummary,reviewedResults,confirmedPlannedEmom,
      ...(partnerLog.mode||partnerLog.name||partnerLog.memberId?{partnerLog}:{}),
  }
  useEffect(() => {
    latestDraft.current=mode==='active'?{memberId,draft:draftSnapshot}:null
    if (mode !== 'active') { pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('');clearWorkoutDraft(memberId); return }
    setDraftProtected(saveWorkoutDraft(memberId,draftSnapshot))
    if(pendingSave.current&&pendingSave.current!==workoutSaveFingerprint(draftSnapshot)){
      pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('Resultatet er endra. Trykk Lagre økt på nytt når du er klar.')
    }
  }, [memberId,mode,manualEntry,manualLibraryEntry,manualLocation,sessionPrepared,manualCompleted,manualStrengthResult,source,wodLevel,classSessionId,launchLinkContext,title,workoutDate,manualWodIds,format,duration,durationSeconds,note,sessionRpeDraft,sessionMinutesDraft,items,scoreRounds,scoreReps,blockScores,scoreTime,scoreLoad,scoreCalories,scoreDistance,scoreUnit,saveToken,participantDraft,activeExerciseIndex,resultSetIndex,flowDetailed,timerSnapshot,finishOpen,resultSummary,reviewedResults,confirmedPlannedEmom,partnerLog])
  useEffect(()=>{
    const retry=()=>{if(!isOffline()&&pendingSave.current&&!saveLock.current)retrySave.current?.()}
    window.addEventListener('online',retry)
    const interval=setInterval(retry,15000)
    return()=>{window.removeEventListener('online',retry);clearInterval(interval)}
  },[])
  useEffect(()=>{onTimerSnapshot?.({...timerSnapshot,title,format,sessionOpen:mode==='active',sessionPrepared,manualEntryOpen:manualEntry||mode==='retro-choose'||mode==='retro-library',resultReviewOpen:finishOpen,resultReviewMemberId:memberId})},[timerSnapshot,title,format,mode,sessionPrepared,manualEntry,finishOpen,memberId,onTimerSnapshot])
  useEffect(()=>()=>onTimerSnapshot?.({
    elapsed:0,laps:[],roundsCompleted:0,phase:'Klar',running:false,
    remaining:0,displayTime:0,countdown:false,currentRound:1,title:'',format:''
  }),[onTimerSnapshot])

  function clearTimerSnapshot(){
    onTimerSnapshot?.({
      elapsed:0,laps:[],roundsCompleted:0,phase:'Klar',running:false,
      remaining:0,displayTime:0,countdown:false,currentRound:1,title:'',format:''
    })
  }

  useEffect(()=>{const sync=()=>setOffline(isOffline());window.addEventListener('online',sync);window.addEventListener('offline',sync);return()=>{window.removeEventListener('online',sync);window.removeEventListener('offline',sync)}},[])
  async function loadAll(silent=false) {
    if(isOffline()){
      const cached=readOfflineLibrary(memberId)
      if(cached){setWods(cached.wods);setExercises(cached.exercises)}
      setLoading(false);return
    }
    const requestId=++loadSequence.current
    if (!silent) setLoading(true)
    setError('')
    try {
      let w = await supabase.from('wods')
        .select('id,name,format,duration_minutes,movements,notes,audience,is_published,is_archived,created_at,timer_settings,category')
        .order('created_at', { ascending: false })
      if (w.error && /timer_settings|column .* does not exist/i.test(w.error.message || '')) {
        w = await supabase.from('wods')
          .select('id,name,format,duration_minutes,movements,notes,audience,is_published,is_archived,created_at,category')
          .order('created_at', { ascending: false })
      }
      if(requestId!==loadSequence.current)return

      const [e,auth] = await Promise.all([
        supabase.from('exercises').select('id,name,category,equipment,description,video_url').eq('is_active', true).order('name'),
        supabase.auth.getUser()
      ])
      if(requestId!==loadSequence.current)return

      const failures=[]
      if(w.error)failures.push('WOD-bibliotek: '+w.error.message)
      else setWods(w.data||[])
      if(e.error)failures.push('Øvingsbibliotek: '+e.error.message)
      else setExercises(e.data||[])
      if(auth.error)failures.push('Innlogging: '+auth.error.message)

      const user=auth.data?.user
      if(user?.id===memberId){
        if(!w.error&&!e.error)writeOfflineLibrary(memberId,w.data||[],e.data||[])
        supabase.from('workout_logs').select('id,source_wod_id,workout_date,score_rounds,result_data,workout_exercises(exercise_id,exercise_name,sort_order,workout_sets(set_number,reps,load_kg,height_cm,time_seconds))').eq('member_id',memberId).order('workout_date',{ascending:false}).order('created_at',{ascending:false}).limit(60).then(({data,error})=>{if(!error&&requestId===loadSequence.current)setPreviousCache({memberId,logs:data||[]})}).catch(()=>{})
        const [daily,fav,wodFav]=await Promise.all([
          supabase.from('wod_daily_schedules').select('wod_id').eq('scheduled_date',localDateISO()).is('target_class_id',null).eq('is_published',true).maybeSingle(),
          supabase.from('exercise_favorites').select('exercise_name').eq('user_id',user.id),
          supabase.from('wod_favorites').select('wod_id').eq('user_id',user.id)
        ])
        if(requestId!==loadSequence.current)return
        if(daily.error)failures.push('Dagens WOD: '+daily.error.message)
        else setDailyWodId(daily.data?.wod_id||null)
        if(fav.error)failures.push('Favorittøvingar: '+fav.error.message)
        else setFavoriteNames((fav.data||[]).map(x=>x.exercise_name))
        if(wodFav.error)failures.push('WOD-favorittar: '+wodFav.error.message)
        else setFavoriteWodIds((wodFav.data||[]).map(x=>x.wod_id))
      }else{
        setPreviousCache(null)
        setFavoriteNames([])
        setFavoriteWodIds([])
        setDailyWodId(null)
      }
      if(requestId===loadSequence.current)setError(failures.join(' · '))
    } catch(err) {
      if(requestId===loadSequence.current)setError('Kunne ikkje oppdatera treningsdata: '+(err?.message||'Ukjend feil'))
    } finally {
      if(requestId===loadSequence.current)setLoading(false)
    }
  }
  useEffect(() => {
    loadAll()
    const refresh=setInterval(()=>loadAll(true),60000)
    const reconnect=()=>loadAll(true);window.addEventListener('online',reconnect)
    return()=>{clearInterval(refresh);window.removeEventListener('online',reconnect);loadSequence.current++}
  }, [])
  async function toggleWodFavorite(wod){
    const {data:{user}}=await supabase.auth.getUser()
    if(!user)return
    const exists=favoriteWodIds.includes(wod.id)
    const result=exists?await supabase.from('wod_favorites').delete().eq('user_id',user.id).eq('wod_id',wod.id):await supabase.from('wod_favorites').insert({user_id:user.id,wod_id:wod.id})
    if(result.error){setError(result.error.message);return}
    setFavoriteWodIds(ids=>exists?ids.filter(id=>id!==wod.id):[...ids,wod.id])
  }

  useEffect(() => {
    if (!manualEntry && !personalYgig && (format === 'AMRAP' || format===COMPOSITE_FORMAT || (['Couplet','Triplet'].includes(format) && source?.timer_settings?.workout_schema?.combination_mode === 'AMRAP'))) {
      setScoreRounds(String(timerSnapshot.roundsCompleted || 0))
    }
  }, [timerSnapshot.roundsCompleted, format, source, manualEntry,personalYgig])

  useEffect(() => {
    if (!launchWodId || loading || !visible) return
    const wod = wods.find(item => item.id === launchWodId)
    if(!wod){if(linkedResult||launchClassResult){setNotice('Fann ikkje økta. Opne timen eller tildelinga igjen.');onLaunchConsumed?.()}else if(launchRetrospective){setNotice('WOD-en er ikkje tilgjengeleg for etterregistrering. Opna biblioteket på nytt.');onLaunchConsumed?.()}else if(launchPTAppointmentId){setNotice('WOD-en i PT-timen er ikkje tilgjengeleg. Opna avtalen på nytt.');onLaunchConsumed?.()}return}
    if(mode==='active') {setNotice('Du har allereie ei pågåande økt. Avslutt og lagre henne før du startar ei ny.');onLaunchConsumed?.();return}
    let live=true
    async function launch(){
      try{
        if(launchRetrospective){
          if(launchPTAppointmentId||launchProgramSessionId||launchAssignmentId||launchClassSessionId||launchClassResult||wod.is_archived)throw Error('Vel ein tilgjengeleg WOD utan aktiv tildeling for etterregistrering.')
          startWorkout(wod,{autoStart:false,forResult:true,retrospective:true})
          onLaunchConsumed?.();return
        }
        let planned=wod
        if(launchPTAppointmentId){
          if(launchProgramSessionId||launchAssignmentId||launchClassSessionId||launchClassResult)throw Error('PT-timen kan ikkje startast med ein annan plan eller tildeling.')
          planned=await loadAppointmentSkillWorkout(supabase,{appointmentId:launchPTAppointmentId,memberId,wod})
        }else if(launchProgramSessionId){
          const {data,error}=await supabase.from('pt_program_sessions').select('id,wod_id,status,workout_snapshot,pt_programs!inner(client_id,status,archived_at)').eq('id',launchProgramSessionId).eq('wod_id',wod.id).eq('pt_programs.client_id',memberId).eq('pt_programs.status','active').is('pt_programs.archived_at',null).is('archived_at',null).in('status',['planned','in_progress']).maybeSingle()
          if(!live)return
          if(error||!data||data.pt_programs?.client_id!==memberId)throw Error('PT-øktplanen kunne ikkje stadfestast. Oppdater planen og prøv igjen.')
          planned=buildPtSkillSession(wod,data.workout_snapshot)
        }
        if(!live)return
        if(linkedResult){
          if(!memberId||launchClassSessionId||launchPTAppointmentId||(!launchAssignmentId&&!launchProgramSessionId)||wod.is_archived)throw Error('Opna tildelinga frå treningsplanen igjen.')
          if(launchAssignmentId){
            const {data,error}=await supabase.from('pt_wod_assignments').select('id').eq('id',launchAssignmentId).eq('member_id',memberId).eq('wod_id',wod.id).in('status',['assigned','in_progress']).maybeSingle()
            if(!live)return
            if(error||!data)throw Error('Tildelinga kunne ikkje stadfestast. Oppdater treningsplanen.')
          }
          startWorkout(planned,{autoStart:false,forResult:true})
          setLaunchLinkContext(captureTrainingLaunchContext({launchAssignmentId,launchProgramSessionId}))
          onLaunchConsumed?.();return
        }
        startWorkout(planned,{autoStart:!launchClassResult,forResult:launchClassResult&&wod.category!=='warmup'});setClassSessionId(launchClassSessionId||null)
        if(launchClassSessionId&&launchClassResult&&Number.isFinite(Date.parse(classStartedAt))){
          setWorkoutDate(new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Oslo'}).format(new Date(classStartedAt)))
        }
        setLaunchLinkContext(captureTrainingLaunchContext({launchAssignmentId,launchProgramSessionId}));onLaunchConsumed?.()
      }catch(e){if(live){setNotice(e.message||'PT-økta kunne ikkje klargjerast.');onLaunchConsumed?.()}}
    }
    launch()
    return()=>{live=false}
  }, [linkedResult,classStartedAt,launchWodId, launchPTAppointmentId, launchRetrospective, visible, loading, wods, launchClassSessionId, launchClassResult, launchAssignmentId, launchProgramSessionId, mode,memberId])

  useEffect(() => {
    if (!launchProgramSessionId || launchWodId || loading) return
    if(mode==='active'){setNotice('Du har allereie ei pågåande økt. Avslutt og lagre henne først.');onLaunchConsumed?.();return}
    startWorkout()
    setTitle(launchProgramSessionTitle || 'Eigen PT-økt')
    setLaunchLinkContext(captureTrainingLaunchContext({launchProgramSessionId}))
    onLaunchConsumed?.()
  }, [launchProgramSessionId, launchWodId, loading, mode])

  useEffect(() => {
    if (!quickStart || loading) return
    if (mode === 'home') startWorkout(null, { autoStart: false })
    else setNotice('Du har allereie ei økt open. Fullfør eller forkast henne før du startar ei ny.')
    onQuickStartConsumed?.()
  }, [quickStart, loading, mode])

  useEffect(() => {
    if (!quickManualEntry || loading || !visible) return
    if (mode === 'home'||mode==='choose'||mode==='retro-choose'||mode==='retro-library') {setRetroQuery('');setMode('retro-choose')}
    else setNotice('Du har allereie ei økt open. Fullfør eller forkast henne før du etterregistrerer.')
    onQuickManualEntryConsumed?.()
  }, [quickManualEntry, loading, mode, visible])

  useEffect(()=>{
    if(!skillLaunch||loading||!visible)return
    if(skillLaunch.actorId===memberId&&['home','choose'].includes(mode)){
      try{const p=skillLaunch.part;setInitialSkill(makeSkillPart(p.conceptId,p.stage,p.minutes));setMode('compose')}
      catch{setNotice('Progresjonssteget er ikkje tilgjengeleg.')}
    }else setNotice('Fullfør eller forkast den opne økta før du opnar eit nytt progresjonssteg.')
    onSkillLaunchConsumed?.()
  },[skillLaunch,loading,visible,mode,memberId,onSkillLaunchConsumed])
  const sessionSamspel=samspelConfig(source?.timer_settings?.workout_schema)
  const needsStrengthOutcome=retrospectiveStrengthOutcome(format,manualLibraryEntry,sessionSamspel)
  const strengthOutcomeError='Vel om du gjennomførte heile økta eller berre ein del.'
  const dedicatedSamspel=samspelDedicatedResults(sessionSamspel)
  const activeWodEngine=normalizeWodEngine(source?.timer_settings?.workout_schema||{},{format:source?.format||format})
  const compositeTeamBlocks=format===COMPOSITE_FORMAT?activeWodEngine.blocks.filter(b=>b.samspel):[]
  const compositeTeam= compositeTeamBlocks.length>0
  const manualBlocks=manualLibraryEntry&&format===COMPOSITE_FORMAT?retrospectiveBlocks(source?.timer_settings?.workout_schema,activeWodEngine):[]
  const resultIssues=collectResultIssues({items,schema:flowSchema,format,blocks:format===COMPOSITE_FORMAT?activeWodEngine.blocks:[],blockScores,manualLibraryEntry,scoreRounds,scoreReps,scoreTime,scoreLoad,scoreCalories,scoreDistance})
  function correctResultIssue(issue){
    setError(resultIssueLabel(issue)+': '+issue.message);resultCorrectionRef.current=issue
    if(issue.itemIndex!=null&&!issue.score){
      const item=items[issue.itemIndex],group=flowItemGroup(item,flowSchema,format),complex=item.is_complex&&item.complex_family==='custom'
      const gridField=issue.field==='rowValue'||issue.field==='load_kg'||issue.field==='height_cm'||issue.field==='time_seconds'||issue.field==='complex_status'&&complex||issue.field==='reps'&&!complex
      const scoreField=group.reporting==='score'&&issue.setIndex===0&&!complex&&['load_kg','height_cm'].includes(issue.field)
      setResultSummary(false);setActiveExerciseIndex(issue.itemIndex);setResultSetIndex(issue.setIndex??0);setFlowDetailed(!(source&&(group.reporting==='sets'&&gridField||scoreField)))
    }else if(issue.itemIndex!=null&&issue.score&&flowItemGroup(items[issue.itemIndex],flowSchema,format).reporting==='score'){
      setResultSummary(false);setActiveExerciseIndex(issue.itemIndex);setResultSetIndex(0);setFlowDetailed(false)
    }else if(source&&resultGroup?.reporting==='score'&&issue.itemIndex==null&&['scoreRounds','scoreReps','scoreTime'].includes(issue.field)){
      setResultSummary(false);setFlowDetailed(false)
    }else{setResultSummary(true)}
  }
  const explicitScoreBlocks=(manualLibraryEntry&&manualBlocks.length?manualBlocks:activeWodEngine.blocks).filter(block=>!isWarmupResultBlock(block,flowSchema)&&!isSkillPart(block)&&!block.samspel&&blockScoreDefinition(block.scoreMode).value!=='auto')
  const explicitScoreIds=new Set(explicitScoreBlocks.map(block=>block.id))
  const availableWods=wods.filter(wod=>wod.is_published&&!wod.is_archived)
  const manualWodOptions=wods.filter(wod=>!wod.is_archived)

  function returnToWorkoutTypes() {
    if(saveLock.current)return
    if(submissionRef.current?.saveToken===saveToken||readWorkoutSubmission(memberId,saveToken)){leaveWorkout();return}
    if (mode === 'active') {
      const hasUnsavedWorkout = sessionPrepared || manualEntry || timerSnapshot.elapsed > 0 || items.some(item=>item.exercise_name.trim())
      const untouchedWod=Boolean(source)&&!manualEntry&&canLeavePreparedWod(timerSnapshot)
      if (hasUnsavedWorkout && !untouchedWod && !window.confirm('Byta økttype? Den uferdige økta og registrerte rundar blir forkasta.')) return
      if(untouchedWod){stopPackAudio(sharedTrainingAudioContext);stopDirectAudio();clearWorkoutDraft(memberId);setLaunchLinkContext(emptyTrainingLaunchContext())}
      setFinishOpen(false)
      setRestoredTimerSnapshot(null)
      setSessionPrepared(false)
      setManualEntry(false)
      setSource(null)
      setClassSessionId(null)
      setItems([])
      setTimerSnapshot({elapsed:0,laps:[],roundsCompleted:0,phase:'Klar',running:false})
      clearTimerSnapshot()
    }
    setNotice('')
    setMode('home')
    window.scrollTo({top:0,behavior:'auto'})
  }


  const filteredExercises = useMemo(() => exercises.filter(e=>(!favoritesOnly||favoriteNames.includes(e.name))&&pickerViewMatch(e,pickerView,favoriteNames,pickerRecent)&&matchesPickerEquipment(e,pickerEquipment)&&(pickerSearchMatch(e,query)||exerciseBrowseCategory(e).toLowerCase().includes(query.trim().toLowerCase()))).sort((a,b)=>pickerView==='recent'?pickerRecent.indexOf(a.name)-pickerRecent.indexOf(b.name):a.name.localeCompare(b.name,'nn')), [exercises,query,favoritesOnly,favoriteNames,pickerView,pickerRecent,pickerEquipment])

  async function cancelManualEntry() {
    if(!manualEntry||saving||!claimWorkoutAction(saveLock))return
    try {
    const pending=Boolean(pendingSave.current||submissionRef.current?.saveToken===saveToken||readWorkoutSubmission(memberId,saveToken))
    if(pending&&!await flowConfirm.ask({"title":"Lagring ikkje stadfesta","message":"Avbryt vidare lagringsforsøk og forkast lokal kladd? Ei økt som allereie er motteken av databasen blir ikkje sletta.","confirmLabel":"Forkast kladd","cancelLabel":"Behald kladd","danger":true}))return
    if(!pending&&hasManualEntryChanges(draftSnapshot,localDateISO())&&!await flowConfirm.ask({"title":"Avbryta registrering?","message":"Tala i kladden blir forkasta. WOD-malen blir behalden.","confirmLabel":"Forkast","cancelLabel":"Hald fram","danger":true}))return
    pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('')
    clearWorkoutSubmission(memberId,saveToken);submissionRef.current=null;clearWorkoutDraft(memberId)
    stopPackAudio(sharedTrainingAudioContext);stopDirectAudio()
    setFinishOpen(false);setResultSummary(false);setReviewedResults({});setReviewOpen(false)
    setManualEntry(false);setManualLibraryEntry(false);setManualCompleted(false);setManualStrengthResult('');setManualLocation('')
    setRestoredTimerSnapshot(null);setSessionPrepared(false);setFreeEditorOpen(false);setSource(null);setClassSessionId(null)
    setLaunchLinkContext(emptyTrainingLaunchContext());setItems([]);setManualWodIds([]);setManualWodSelect('');setRetroQuery('')
    setScoreRounds('');setScoreReps('');setBlockScores({});setScoreTime('');setScoreLoad('');setScoreCalories('');setScoreDistance('');setScoreUnit('m');setNote('');setSessionRpeDraft('');setSessionMinutesDraft('')
    setSaveToken(crypto.randomUUID());setTimerSnapshot({elapsed:0,laps:[],roundsCompleted:0,phase:'Klar',running:false})
    clearTimerSnapshot();setError('');setNotice('');setMode('retro-choose')
    window.scrollTo({top:0,behavior:'auto'})
    } finally {releaseWorkoutAction(saveLock)}
  }

  async function leaveWorkout() {
    if(manualEntry){cancelManualEntry();return}
    if(saving||!claimWorkoutAction(saveLock))return
    try {
    const uncertain=Boolean(submissionRef.current?.saveToken===saveToken||readWorkoutSubmission(memberId,saveToken))
    if (!await flowConfirm.ask({"title":uncertain?'Lagring ikkje stadfesta':'Forkasta økta?',"message":uncertain?'Kontroller treningsloggen. Forkasting fjernar berre lokal kladd; ei økt som serveren allereie har motteke blir ikkje sletta.':'Ingen resultat eller PR blir registrerte. WOD-malen blir behalden.',"confirmLabel":"Forkast økt","cancelLabel":"Hald fram","danger":true})) return
    pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('');clearWorkoutSubmission(memberId,saveToken);submissionRef.current=null;clearWorkoutDraft(memberId)
    setFinishOpen(false); setMode('home'); setRestoredTimerSnapshot(null); setSource(null); setClassSessionId(null); setItems([])
    setTimerSnapshot({ elapsed: 0, laps: [], roundsCompleted: 0, phase: 'Klar', running: false })
    clearTimerSnapshot()
    onDiscard?.()
    } finally {releaseWorkoutAction(saveLock)}
  }

  function startWorkout(wod = null, { autoStart = Boolean(wod), forResult = false, retrospective = false } = {}) {
    if(wod?.timer_settings?.workout_schema?.platform_studio){const issue=platformIssue(wod.timer_settings.workout_schema.platform_studio);if(issue){setError('Plattformøkt: '+issue);return}}
    setRestoredTimerSnapshot(null)
    setManualEntry(forResult)
    setManualLibraryEntry(retrospective)
    setManualCompleted(false);setManualStrengthResult('')
    setManualLocation('')
    setFinishOpen(false)
    setResultSummary(false)
    setReviewedResults({})
    setScoreLoad('');setScoreCalories('');setScoreDistance('');setScoreUnit('m')
    setConfirmedPlannedEmom(false)
    // A free session opens the same ready-to-start timer as a saved WOD.
    // Exercises and WOD blocks can be added without resetting the clock.
    setSessionPrepared(!forResult&&(!wod||autoStart))
    setFreeEditorOpen(false)
    setTimerLaunchId(!forResult&&!wod&&autoStart ? value => value + 1 : 0)
    setClassSessionId(null)
    setLaunchLinkContext(emptyTrainingLaunchContext())
    const nextSaveToken=crypto.randomUUID()
    setSaveToken(nextSaveToken)
    if(samspelPairedEmom(samspelConfig(wod?.timer_settings?.workout_schema))){const requested=wod?.timer_settings?.workout_schema?.prescription;const level=ACTIVE_WOD_LEVELS.some(x=>x.id===requested)?requested:'rx';setParticipantDraft({token:nextSaveToken,values:{1:{level},2:{level}}})}
    setSource(wod)
    setWodLevel(wod?.timer_settings?.workout_schema?.prescription||'rx');setResultDoseChoice(doseProfile(doseVariant))
    setTitle(wod?.name || 'Fri trening')
    setManualWodIds(wod?.session_wod_ids|| (wod?.id?[wod.id]:[]));setManualWodSelect('')
    setWorkoutDate(localDateISO())
    setFormat(wod?.format || 'Fri trening')
    setDuration(String(wod?.timer_settings?.workout_schema?.duration_seconds ? Math.floor(wod.timer_settings.workout_schema.duration_seconds / 60) : (wod?.duration_minutes || 10)))
    setDurationSeconds(String(wod?.timer_settings?.workout_schema?.duration_seconds ? wod.timer_settings.workout_schema.duration_seconds % 60 : 0))
    setPartnerLog({mode:'',name:''});setNote('');setSessionRpeDraft('');setSessionMinutesDraft('') // WOD coach notes are instructions, not the athlete's actual result note.
    setItems([])
    setActiveExerciseIndex(0)
    setTimerSnapshot({ elapsed: 0, laps: [], roundsCompleted: 0, phase: 'Klar', running: false })
    setScoreRounds(''); setScoreReps(''); setBlockScores({}); setScoreTime('')
    const schema = wod?.timer_settings?.workout_schema
    const orderedSchemaItems = sortWodItems(getWodSchemaItems(schema))
    const clearPlannedResults=forResult||wod?.format===COMPOSITE_FORMAT||!!schema?.platform_studio||samspelPairedEmom(samspelConfig(schema))||samspelChipper(samspelConfig(schema))||samspelRelay(samspelConfig(schema))||samspelNoncompetitive(samspelConfig(schema))||samspelClockedEmom(samspelConfig(schema))||samspelStrength(samspelConfig(schema))
    const selectedLevel=schema?.prescription||'rx'
    if(schema?.library_category==='warmup')orderedSchemaItems.sort((a,b)=>({specific_prep:0,movement_rehearsal:1}[a.warmup_phase||'specific_prep']??0)-({specific_prep:0,movement_rehearsal:1}[b.warmup_phase||'specific_prep']??0))
    if (orderedSchemaItems.length) {
      setItems(orderedSchemaItems.map((item,itemIndex) => {
        const customComplex=item.is_complex&&item.complex_family==='custom'
        const {autoFill:fillFixedEmom,reps:prescribedReps,sets:preparedSets}=plannedFixedEmomSets(item,schema?.composite_blocks,selectedLevel,forResult&&!customComplex&&!retrospective,orderedSchemaItems.filter(x=>x.block_id===item.block_id))
        const standaloneReps=Number(item.levels?.[selectedLevel]?.reps ?? item.reps)
        const standaloneSlots=!samspelPairedEmom(samspelConfig(schema))&&!samspelClockedEmom(samspelConfig(schema))&&(!forResult||customComplex||retrospective)&&isEmomFormat(wod?.format)&&wod?.format!==COMPOSITE_FORMAT?emomPrescribedSetCount({format:wod.format,interval:schema?.interval,durationSeconds:schema?.duration_seconds,minuteSlot:item.minute_slot,exerciseIndex:itemIndex,exerciseCount:orderedSchemaItems.length}):0
        const fillStandaloneEmom=standaloneSlots>0&&Number.isInteger(standaloneReps)&&standaloneReps>0&&!item.is_rest&&item.reps_mode!=='amrap'
        const amrapDraft=amrapDraftPlan(item,schema,wod.format,orderedSchemaItems)
        const variableReps=variableAmrapRow(amrapDraft)
        const setsForResult=variableReps?[]:fillStandaloneEmom?Array.from({length:standaloneSlots},(_,i)=>preparedSets[i]||preparedSets[0]||{}):preparedSets
        const plannedReps=fillStandaloneEmom?standaloneReps:prescribedReps
        // The flat WOD weight may be the men's RX value. A level prescription
        // takes precedence, and its suggestions stay editable on level change.
        const levelDose=item.levels?.[selectedLevel]
        const useLevelKg=!variableReps&&!clearPlannedResults&&!customComplex&&levelDose?.loadMode==='kg'
        const levelKg=useLevelKg?prescribedKg(levelDose,doseVariant)??'':''
        return ({
        ...emptyExercise(),
        exercise_id: item.exercise_id || '',
        prep_choice_id:item.prep_choice_id||null,
        block_id:item.block_id||null,
        exercise_name: item.exercise_name || '',
        minute_slot: item.minute_slot ?? '',
        warmup_phase: item.warmup_phase || 'specific_prep',
        is_rest: !!item.is_rest,
        is_complex: !!item.is_complex,
        complex_family: item.complex_family || null,
        complex_planned_cycles:customComplex?plannedComplexCycles(item,selectedLevel):null,
        complex_steps: Array.isArray(item.complex_steps) ? item.complex_steps : [],
        rest_duration_seconds: item.rest_duration_seconds == null ? null : Number(item.rest_duration_seconds),
        reps_mode: item.reps_mode || 'fixed',
        ...amrapDraft,
        erg_max:item.erg_max,prescription_levels: item.levels || null,
        load_per_implement: item.load_per_implement===true,
        side_mode: item.side_mode || null,
        prescription_label: doseLabel(item,selectedLevel,doseVariant),
        prescribed_sets_prefilled:!retrospective&&!customComplex&&(fillFixedEmom||fillStandaloneEmom),
        description: item.description || item.instructions || exercises.find(exercise=>exercise.id===item.exercise_id)?.description || '',
        rowValue:'',rowUnit:wodRowUnit(item,selectedLevel),workSeconds:'',
        equipment: item.equipment || exercises.find(exercise => exercise.id === item.exercise_id)?.equipment || '',
        uses_height: getExerciseMeasurementFlags({
          ...item,
          name: item.exercise_name || item.name || '',
          equipment: item.equipment || exercises.find(exercise => exercise.id === item.exercise_id)?.equipment || '',
          levels: item.levels || {},
          sets: item.sets || [],
        }).usesHeight,
        uses_load: getExerciseMeasurementFlags({
          ...item,
          name: item.exercise_name || item.name || '',
          equipment: item.equipment || exercises.find(exercise => exercise.id === item.exercise_id)?.equipment || '',
          levels: item.levels || {},
          sets: item.sets || [],
        }).usesLoad,
        sets: setsForResult.length ? setsForResult.map(set => ({
          reps: customComplex||retrospective?'':(fillFixedEmom||fillStandaloneEmom) ? String(plannedReps) : clearPlannedResults ? '' : set.reps == null ? '' : String(set.reps),
          planned_fields:[...(!retrospective&&!customComplex&&(fillFixedEmom||fillStandaloneEmom)?['reps']:[]),...(useLevelKg?['load_kg']:[])],
          load_kg: useLevelKg ? levelKg : clearPlannedResults ? '' : customComplex ? '' : set.load_kg == null ? '' : String(set.load_kg),
          time_text: clearPlannedResults ? '' : set.tempo || '',
          time_seconds: '',
          rir:'',
          height_cm: '',
        })) : [{
          reps: clearPlannedResults ? '' : variableReps||customComplex ? '' : item.reps == null ? '' : String(item.reps),
          load_kg: useLevelKg ? levelKg : variableReps||clearPlannedResults ? '' : customComplex ? '' : item.load_kg == null ? '' : String(item.load_kg),
          time_text: '',
          time_seconds: '',
          rir:'',
          height_cm: '',
          planned_fields:useLevelKg?['load_kg']:[],
        }],
      })}))
    } else if (wod?.movements) {
      const names = wod.movements.split(/\n|,/).map(x => x.trim()).filter(Boolean)
      setItems(names.map(name => ({ ...emptyExercise(), exercise_name: name })))
    }
    setReviewOpen(false)
    setMode('active')
    if(forResult)setFinishOpen(true)
    setError(''); setNotice('')
  }

  function openPreparedWorkoutReview(){
    if(!source||manualEntry||!sessionPrepared||finishOpen||timerSnapshot.countdownDeadline!=null||!canLeavePreparedWod(timerSnapshot))return
    if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{})
    setRestoredTimerSnapshot(null);setSessionPrepared(false);setTimerLaunchId(0)
  }
  function selectReviewAlternative(choiceId,exerciseId){
    if(!source||sessionPrepared||manualEntry||classSessionId||!canLeavePreparedWod(timerSnapshot))return false
    try{
      const change=choosePrepAlternative(source,choiceId,exerciseId),row=change.row
      if(items.filter(x=>x.prep_choice_id===choiceId).length!==1)throw Error('Øvingsvalet er ikkje eintydig i økta.')
      setSource(change.wod)
      setItems(old=>old.map(x=>x.prep_choice_id===choiceId?{...x,exercise_id:row.exercise_id,exercise_name:row.exercise_name,equipment:row.equipment,description:row.description,uses_load:false,uses_height:false,load_per_implement:false,implementCount:undefined,implementCountLevel:undefined,prescription_levels:row.levels,prescription_label:doseLabel(row,wodLevel,doseVariant),rowValue:'',rowUnit:'s',workSeconds:'',sets:emptyExercise().sets}:x))
      setError('');return true
    }catch(e){setError(e.message);return false}
  }

  function addReviewWarmup(partId,exercise,dose,unit){
    if(!source||sessionPrepared||manualEntry||!canLeavePreparedWod(timerSnapshot)||classSessionId)return false
    try{
      const change=appendSessionWarmup(source,partId,exercise,dose,unit),row=change.row
      setSource(change.wod)
      setItems(old=>{
        const result={...emptyExercise(),exercise_id:row.exercise_id,exercise_name:row.exercise_name,block_id:row.block_id,warmup_phase:'specific_prep',equipment:row.equipment,description:row.description,uses_load:false,uses_height:false,prescription_levels:row.levels,prescription_label:unit==='s'?dose+' sek':dose+' reps'}
        const index=row.block_id?old.reduce((last,x,i)=>x.block_id===row.block_id?i:last,-1)+1:old.length
        return [...old.slice(0,index),result,...old.slice(index)]
      })
      setError('');return true
    }catch(e){setError(e.message);return false}
  }

  function startManualWorkout(){
    setRestoredTimerSnapshot(null)
    setManualEntry(true)
    setManualLibraryEntry(false);setManualCompleted(false);setManualStrengthResult('');setManualLocation('');setScoreRounds('');setScoreReps('');setBlockScores({});setScoreTime('');setScoreLoad('');setScoreCalories('');setScoreDistance('');setScoreUnit('m');setResultSummary(false);setReviewedResults({});setConfirmedPlannedEmom(false)
    setSessionPrepared(false)
    setFreeEditorOpen(false)
    setTimerLaunchId(0);setClassSessionId(null);setLaunchLinkContext(emptyTrainingLaunchContext());setSaveToken(crypto.randomUUID());setSource(null);setWodLevel('rx')
    setTitle('Manuell trening');setFormat('Fri trening');setDuration('0');setDurationSeconds('0');setWorkoutDate(localDateISO())
    setPartnerLog({mode:'',name:''});setNote('');setSessionRpeDraft('');setSessionMinutesDraft('');setItems([]);setQuery('');setActiveExerciseIndex(0);setManualWodIds([]);setManualWodSelect('')
    setTimerSnapshot({elapsed:0,laps:[],roundsCompleted:0,phase:'Klar',running:false})
    setFinishOpen(false);setReviewOpen(true);setMode('active');setError('');setNotice('Legg til øvingar og resultat frå økta du allereie har gjennomført.')
  }

  async function toggleFavorite(exercise) {
    const exists = favoriteNames.includes(exercise.name)
    setError('')
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('Logg inn på nytt.')
      if (exists) {
        const { error: e } = await supabase.from('exercise_favorites').delete().eq('user_id', user.id).eq('exercise_name', exercise.name)
        if (e) throw e
        setFavoriteNames(current => current.filter(name => name !== exercise.name))
      } else {
        const { error: e } = await supabase.from('exercise_favorites').upsert({ user_id: user.id, exercise_name: exercise.name }, { onConflict: 'user_id,exercise_name' })
        if (e) throw e
        setFavoriteNames(current => [...current, exercise.name])
      }
    } catch (err) { setError(err.message || 'Favoritten kunne ikkje lagrast. Køyr favorittmigreringa først.') }
  }

  function addExercise(exercise) {
    setPickerRecent(rememberPickerRecent(memberId,exercise.name));exerciseSearchRef.current?.blur();
    const measurementFlags=getExerciseMeasurementFlags(exercise)
    setItems(current => [...current, { ...emptyExercise(), exercise_id: exercise.id, exercise_name: exercise.name, equipment:exercise.equipment||'', description:exercise.description||'', uses_height:measurementFlags.usesHeight, uses_load:measurementFlags.usesLoad }])
    setQuery('')
  }
  function addManualWod(){
    const wod=manualWodOptions.find(item=>item.id===manualWodSelect)
    if(!wod)return
    if(manualWodIds.includes(wod.id)){setNotice('Denne WOD-en er allereie lagt til.');return}
    const schemaItems=sortWodItems(getWodSchemaItems(wod.timer_settings?.workout_schema||{}))
    const additions=schemaItems.length?schemaItems.map(item=>{
      const catalogExercise=exercises.find(exercise=>exercise.id===item.exercise_id)
      const equipment=item.equipment||catalogExercise?.equipment||''
      const measurementFlags=getExerciseMeasurementFlags({...item,name:item.exercise_name||item.name||catalogExercise?.name||'',equipment,levels:item.levels||{},sets:item.sets||[]})
      return {...emptyExercise(),manual_wod_id:wod.id,exercise_id:item.exercise_id||'',exercise_name:item.exercise_name||item.name||'',equipment,uses_height:measurementFlags.usesHeight,uses_load:measurementFlags.usesLoad,is_rest:!!item.is_rest,is_complex:!!item.is_complex,complex_family:item.complex_family||null,complex_steps:Array.isArray(item.complex_steps)?item.complex_steps:[],rest_duration_seconds:item.rest_duration_seconds??null,erg_max:item.erg_max,prescription_levels:item.levels||null,load_per_implement:item.load_per_implement===true,prescription_label:doseLabel(item,wodLevel,doseVariant),description:item.description||item.instructions||catalogExercise?.description||'',rowUnit:wodRowUnit(item,wodLevel)}
    }):(wod.movements||'').split(/\n|,/).map(name=>name.trim()).filter(Boolean).map(name=>{const flags=getExerciseMeasurementFlags({name});return {...emptyExercise(),manual_wod_id:wod.id,exercise_name:name,uses_height:flags.usesHeight,uses_load:flags.usesLoad}})
    if(!additions.length){setError('WOD-en har ingen registrerte øvingar å leggje til.');return}
    setItems(rows=>[...rows,...additions]);setManualWodIds(ids=>[...ids,wod.id]);setManualWodSelect('');setManualWodQuery('');setManualWodPickerOpen(false);setNotice('Øvingane frå '+wod.name+' er lagde til. Stoppeklokka held fram som før.')
  }

  function updateExercise(key, patch) {
    setReviewedResults(old=>({...old,[key]:false}));setConfirmedPlannedEmom(false)
    setItems(current => current.map(item => {
      if(item.key !== key)return item
      if(patch.exercise_name !== undefined && !item.exercise_id){
        const flags=getExerciseMeasurementFlags({...item,...patch,name:patch.exercise_name})
        return {...item,...patch,uses_height:flags.usesHeight,uses_load:flags.usesLoad}
      }
      return {...item,...patch}
    }))
  }
  // A compact working-weight field applies to a uniform load, not a mixed-load workout.
  function uniformWorkingWeight(item){
    const values=(item.sets||[]).map(set=>String(set.load_kg??'').trim())
    return new Set(values.filter(Boolean).map(Number)).size<=1
  }
  function setCompactWorkingWeight(item,value){
    if(!uniformWorkingWeight(item)){updateSet(item.key,0,{load_kg:value});return}
    setReviewedResults(old=>({...old,[item.key]:false}));setConfirmedPlannedEmom(false)
    setItems(old=>old.map(row=>row.key!==item.key?row:{...row,sets:row.sets?.length?row.sets.map(set=>editPlannedSet(set,{load_kg:value})):[editPlannedSet(emptyFlowSet(),{load_kg:value})]}))
  }
  function updateSet(key, index, patch) {
    setReviewedResults(old=>({...old,[key]:false}));setConfirmedPlannedEmom(false)
    setItems(current => current.map(item => {
      if(item.key!==key)return item
      const sets=item.sets||[]
      if(!sets.length&&index===0&&(Object.entries(patch).some(([field,value])=>['reps','load_kg','height_cm','time_seconds','time_text','rir','complex_status'].includes(field)&&String(value??'').trim()!=='')||patch.flow_status==='done'))
        return {...item,sets:[editPlannedSet(emptyFlowSet(),patch)]}
      return {...item,sets:sets.map((set,i)=>i===index?editPlannedSet(set,patch):set)}
    }))
  }
  function editSingleResultSet(item,index,undo=false){
    if(saving||saveLock.current)return
    const current=item.sets?.[index]
    if(!current)return
    const previous=removedSet
    if(undo&&(previous?.token!==saveToken||previous?.key!==item.key||previous?.index!==index||previous?.blank!==current))return
    if(!undo&&!hasMeasuredFlowSet(current)&&current.flow_status!=='done')return
    // Keep the programmed slot and interval index. Blank rows do not count as a result.
    const replacement=undo?previous.original:emptyFlowSet(current)
    setRemovedSet(undo?null:{token:saveToken,key:item.key,index,original:current,blank:replacement})
    setReviewedResults(old=>({...old,[item.key]:false}))
    setConfirmedPlannedEmom(false)
    setItems(rows=>rows.map(row=>row.key===item.key&&row.sets?.[index]===current?{...row,sets:row.sets.map((set,i)=>i===index?replacement:set)}:row))
  }
  function addSet(key) {
    setReviewedResults(old=>({...old,[key]:false}));setConfirmedPlannedEmom(false)
    setItems(current => current.map(item => item.key === key ? { ...item, sets: [...item.sets, { reps: '', load_kg: '', time_text: '', time_seconds: '', height_cm: '' }] } : item))
  }

  function previousSetAction(item,index){
    if(!item||item.is_rest||item.is_complex||item.side_mode&&item.side_mode!=='none')return null
    const record=loadHistory?.memberId===memberId&&loadHistory?.get(item.exercise_name)
    const prior=previousExerciseResult(previousLogs,item,true)?.[index]
    const set=item.sets?.[index]
    const copy=set&&prior&&Number(prior.reps)>0&&Number(prior.load_kg)>0&&!set.reps&&!set.load_kg&&flowItemGroup(item,flowSchema,format).reporting==='sets'
    return <>{record>0&&<small className="gg-previous-result">PR · {record} kg</small>}
      {copy&&<button type="button" className="secondary-button" disabled={saving} onClick={()=>updateSet(item.key,index,{reps:String(prior.reps),load_kg:String(prior.load_kg)})}>Bruk sist · {prior.reps} × {prior.load_kg} kg</button>}</>
  }
  const circuitTarget=timedRoundTarget(flowSchema,format,!source||manualEntry||sessionSamspel||personalPartnerMode||flowCompletionOnly||
    timerSnapshot.guided_rep_total>0||sharedRoundReps(flowSchema.items?.length?flowSchema.items:items).length)
  const circuitCount=confirmedRounds(circuitTarget,scoreRounds,timerSnapshot.laps)
  const finishSnapshot=timedSnapshot(timerSnapshot,circuitTarget,circuitCount)
  function amrapItems(block){
    if(block.format!=='AMRAP'||sessionSamspel||personalPartnerMode||sharedPartnerBuyIn||rowMaxScore||flowSchema.platform_studio)return []
    if(format!==COMPOSITE_FORMAT)return sortWodItems(getWodSchemaItems(flowSchema))
    const part=activeWodEngine.blocks.find(p=>p.id===block.id)
    if(!part||part.samspel||explicitScoreIds.has(part.id))return []
    return sortWodItems(part.items?.length?part.items:getWodSchemaItems(flowSchema).filter(row=>row.block_id===part.id))
  }
  function amrapReview(block,rounds,extra){
    return <AmrapScore items={amrapItems(block)} rounds={rounds} extra={extra} level={wodLevel}/>
  }
  function measurementFields(item, saved){
    const group=flowItemGroup(item,flowSchema,format)
    const block=flowBlockForItem(item,flowSchema,format)
    const root=format!==COMPOSITE_FORMAT
    const amrap=block.format==='AMRAP'||(['Couplet','Triplet'].includes(block.format)&&(block.combinationMode||block.combination_mode)==='AMRAP')
    const live=timerSnapshot.block_summary?.find(b=>b.id===block.id)
    const rounds=circuitTarget?circuitCount:root?(saved?saved.score_rounds:scoreRounds===''&&!manualLibraryEntry?timerSnapshot.roundsCompleted:scoreRounds):
      (saved?saved.result_data.block_summary?.find(b=>b.id===block.id)?.roundsCompleted:blockScores[block.id]?.rounds??live?.roundsCompleted)
    const eligible=source&&!variableAmrapRow(item)&&(amrap||circuitTarget>0&&circuitCount>0)&&rounds!=null&&rounds!==''&&group.reporting==='score'&&!rowMaxScore&&!sessionSamspel&&!personalPartnerMode&&!sharedPartnerBuyIn&&
      !compositeTeam&&!flowSchema.session_contains_partner&&!flowSchema.platform_studio&&!block.samspel&&!blockScores[block.id]?.fixedRoundDraft&&
      !isWarmupResultItem(item,flowSchema,format)&&!block.items?.some(x=>x.amrap_rounds!=null)&&
      !flowSchema.items?.some(x=>x.amrap_rounds!=null)&&!flowRecorded.some(p=>p.id===group.id&&['skipped','partial'].includes(p.status))
    return roundFields(item,wodLevel,rounds??0,eligible,isErgExercise(item))
  }

  function scoreMeasurements(){
    const measurements=items.map(item=>measurementFields(item))
    const extras=amrapCalories(format,scoreReps,items,measurements)
    const variable=resultGroupIndices.some(i=>variableAmrapRow(items[i]))
    return <section className="gg-flow-score-load" aria-label="Resultat per øving">
      {variable?<strong>Før eigne sett i Detaljar om du vil.</strong>:<>
        <strong>Resultat per øving</strong>
        <small>Kontroller førehandsutfylte tal før lagring. {extras.some(Boolean)?'Kaloriar frå påbyrja runde er med i summen.':'Ekstra reps blir viste i poengsummen.'}</small>
      </>}
      {resultGroupIndices.map(index=>{
        const item=items[index]
        if(item.is_rest)return null
        const f=measurements[index],extra=extras[index],erg=isErgExercise(item),carry=farmer(item)
        const set=item.sets?.[0]||{},kg=set.load_kg
        const repeated=f.simple&&!item.explicitTotal
        const field=(label,key,value,change)=><div style={{minWidth:0,flex:'1 1 95px'}}>
          <FlowNumberInput floatingLabel={label} aria-label={item.exercise_name+(key==='load_kg'?(f.paired?' kg per hand':' arbeidsvekt kg'):key==='height_cm'?' høgd cm':' · '+label)} field={key} data-result-field={key}
            type="number" min="0" inputMode={key==='reps'?'numeric':'decimal'} step={key==='reps'?1:'any'}
            value={value??''} disabled={saving} onChange={e=>change(e.target.value)} placeholder="–"/>
        </div>
        return <article key={item.key} data-flow-item={index} data-flow-set={0} style={{display:'grid',gap:6,padding:'10px 0',borderTop:'1px solid #8798ab44'}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:6}}>
            <strong>{item.exercise_name}</strong>
            <button type="button" className="text-button" onClick={()=>openResultDetail(index)}>Detaljar</button>
          </div>
          {f.simple&&<div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}>
            {['round','total'].map(scope=><button type="button" key={scope} className="secondary-button" aria-pressed={(erg?f.perRound:repeated)===(scope==='round')}
              style={{opacity:(erg?f.perRound:repeated)===(scope==='round')?1:0.58}}
              onClick={()=>updateExercise(item.key,{measureScope:scope,explicitTotal:scope==='total'})}>{scope==='round'?'Per runde':'Totalt'}</button>)}
          </div>}
          <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center'}}>
          {erg?<>{field('Resultat','rowValue',f.value,value=>updateExercise(item.key,{rowValue:value,measureEdited:true,measureScope:f.perRound?'round':'total'}))}
            <GarageSelect label={item.exercise_name+' eining'} value={f.unit} options={RESULT_UNITS} onChange={value=>updateExercise(item.key,{rowUnit:value,rowValue:'',measureEdited:true})}/>
          </>:!item.is_complex&&<>
            {!carry&&!variableAmrapRow(item)&&(item.sets?.length||0)<=1&&field(repeated?'Reps/runde':'Reps','reps',repeated?f.reps:set.reps,value=>{updateSet(item.key,0,{reps:value});updateExercise(item.key,{repsEdited:true})})}
            {(item.uses_load||carry)&&field(f.paired?'Kg per hand':item.sets?.length>1&&!uniformWorkingWeight(item)?'Kg · sett 1':'Kg','load_kg',kg,value=>setCompactWorkingWeight(item,value))}
            {item.uses_height&&field('Høgd (cm)','height_cm',set.height_cm,value=>updateSet(item.key,0,{height_cm:value}))}
          </>}
          </div>
          {f.implementCount!=null&&!erg&&canChooseTwoWeights(item)&&<label><input type="checkbox" checked={f.paired} onChange={e=>updateExercise(item.key,{implementCount:e.target.checked?2:1,implementCountLevel:wodLevel})}/> To like vekter {f.paired&&entered(kg)&&<strong> · 2 × {kg} kg = {Number(kg)*2} kg</strong>}</label>}
          {erg&&<ErgRecordFields item={item} onChange={patch=>updateExercise(item.key,patch)}/>}
          {(f.count>0||extra>0)&&f.simple&&(erg?f.perRound&&entered(f.value):repeated&&entered(f.reps))&&<small>{f.count} × {erg?f.value:f.reps}{extra>0?' + '+extra:''} = {Number((f.count*Number(erg?f.value:f.reps)+extra).toFixed(6))} {erg?(f.unit==='cal'?'kcal':f.unit):'reps'} {!erg&&Number(kg)>0?' · '+Number((f.count*f.reps*kg*(f.paired?2:1)).toFixed(4))+' kg volum':''}</small>}
          {item.sets?.length>1&&<small>{item.sets.length} sett · juster kvart sett i Detaljar</small>}
        </article>
      })}
      {resultGroupIndices.some(i=>!items[i].is_rest&&(items[i].uses_load||items[i].uses_height))&&
        <details className="gg-flow-score-load">
          <summary>Hurtigval for vekt og høgd</summary>
          {resultGroupIndices.map(i=>{
            const item=items[i],kg=item.sets?.[0]?.load_kg
            if(item.is_rest||item.is_complex||isErgExercise(item)||(!item.uses_load&&!item.uses_height))return null
            return <div key={item.key} style={{paddingBlock:6}}>
              <strong>{item.exercise_name}</strong>
              {item.uses_load&&<div className="gg-acta-height-presets">
                {[-5,-2.5,2.5,5].map(delta=><button type="button" key={delta} disabled={saving||!entered(kg)||Number(kg)+delta<0}
                  onClick={()=>setCompactWorkingWeight(item,String(Math.round((Number(kg)+delta)*100)/100))}>{delta>0?'+':''}{delta.toLocaleString('nn-NO')} {measurements[i].paired?'kg/hand':'kg'}</button>)}
              </div>}
              {item.uses_height&&<div className="gg-acta-height-presets" role="group" aria-label={item.exercise_name+' bokshøgd'}>
                {BOX_HEIGHT_PRESETS.map(cm=><button type="button" key={cm} disabled={saving} aria-pressed={Number(item.sets?.[0]?.height_cm)===cm}
                  onClick={()=>updateSet(item.key,0,{height_cm:String(cm)})}>{cm} cm</button>)}
              </div>}
            </div>
          })}
        </details>}
    </section>
  }

  async function saveWorkout(event, automatic=false) {
    event?.preventDefault()
    if (saving || saveLock.current || mode!=='active') return
    if(invalidFreeSplit){setError('Fellesmåla kan ikkje lesast. Opna WOD-en på nytt før du lagrar.');return}
    const fingerprint=workoutSaveFingerprint(draftSnapshot)
    const conflictingSubmission=()=>[submissionRef.current,readWorkoutSubmission(memberId,saveToken)].some(receipt=>receipt?.memberId===memberId&&workoutSubmissionConflict(receipt,saveToken,fingerprint))
    const stopConflictingSubmission=()=>{
      pendingSave.current=null;clearWorkoutRetry(memberId,saveToken)
      setSyncNotice('Førre lagring er ikkje stadfesta. Kontroller treningsloggen før du forkastar kladden eller gjenopprettar dei innsende tala. Eit endra resultat kan ikkje sendast med same lagringstoken.')
    }
    if(conflictingSubmission()){stopConflictingSubmission();return}
    if(automatic&&(!pendingSave.current||pendingSave.current!==fingerprint||isOffline()))return
    if(!automatic){pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('')}
    if(finishOpen&&!resultSummary&&!dedicatedSamspel&&!directResultSave){nextResult();return}
    if(circuitTarget&&circuitCount==null){
      setError('Stadfest kor mange heile rundar du fullførte.')
      resultBodyRef.current?.scrollTo(0,0)
      return
    }
    const compositeTeamResult=compositeSamspelResults(format===COMPOSITE_FORMAT?activeWodEngine.blocks:[],blockScores,timerSnapshot.block_results||{},manualEntry)
    if(compositeTeamResult.issue){resultCorrectionRef.current=compositeTeamResult.field||null;setError(compositeTeamResult.issue);setResultSummary(true);return}
    const sharedChipper=samspelChipper(sessionSamspel)&&sessionSamspel.team_totals_only===true
    const sharedResult=sharedChipper?teamChipperTotals(sessionSamspel,{...(!manualEntry?chipperConfirmedTotals(sessionSamspel,timerSnapshot):{}),...participantScores.shared?.totals},participantScores.shared?.confirmed===true||!manualEntry&&timerSnapshot.chipper_all_goals_confirmed===true):null
    if(sharedResult?.issue){resultCorrectionRef.current='chipper-total-'+sharedResult.index;setError(sharedResult.issue);setResultSummary(true);return}
    const participantResult=sharedChipper?{rows:[],issue:null}:samspelParticipantResults(sessionSamspel,participantScores,{elapsed:manualEntry?undefined:Number(timerSnapshot.elapsed)||0})
    if(participantResult.issue){resultCorrectionRef.current='samspel-'+participantResult.slot+'-'+participantResult.field;setError(participantResult.issue);setResultSummary(true);return}
    const stationResult=samspelStationResults(sessionSamspel,participantScores)
    if(stationResult.issue){resultCorrectionRef.current='samspel-station-'+stationResult.slot;setError(stationResult.issue);setResultSummary(true);return}
    if(sessionSamspel&&!samspelMixed(sessionSamspel)){const issue=samspelResultIssue(sessionSamspel,sessionSamspel.metric==='distance'?scoreDistance:scoreCalories);if(issue){resultCorrectionRef.current=sessionSamspel.metric==='distance'?'scoreDistance':'scoreCalories';setError(issue);setResultSummary(true);return}}
    if(resultIssues.length){setResultSummary(true);if(resultBodyRef.current)resultBodyRef.current.scrollTop=0;setError('Rett '+resultIssues.length+' felt før du lagrar. Trykk på feilen for å gå direkte dit.');return}
    if(needsStrengthOutcome&&!manualStrengthResult){
      resultCorrectionRef.current='manualStrengthResult'
      setError(strengthOutcomeError)
      if(error===strengthOutcomeError)resultBodyRef.current?.querySelector('[data-result-field=manualStrengthResult]')?.focus()
      return
    }
    if (!title.trim()) { setError('Gi økta eit namn før du lagrar.'); return }
    if(manualEntry&&(!workoutDate||workoutDate>localDateISO())){setError('Vel ein gyldig treningsdato.');return}
    if(personalYgig&&String(scoreRounds).trim()===''){setError('Registrer dine eigne fullførte rundar (0 dersom ingen).');return}
    if(manualLibraryEntry&&format==='AMRAP'&&scoreRounds.trim()===''&&scoreReps.trim()!==''){setError('Registrer også tal fullførte rundar.');return}
    const durationOnly = canSaveDurationOnlyWorkout({format,manualEntry,sourceWodId:source?.id,classSessionId,manualWodCount:manualWodIds.length,elapsedSeconds:timerSnapshot.elapsed})
    if ((!items.length && !durationOnly) || items.some(item => !item.exercise_name.trim())) {
      setError('Alle øvingane må ha namn.'); return
    }
    // Score-based WODs permit an unmeasured exercise alongside actual results.
    if (items.some(item => !Array.isArray(item.sets) || (!item.sets.length && !(source&&flowItemGroup(item,flowSchema,format).reporting==='score')))) {
      setError('Legg til minst eitt sett på kvar øving før du lagrar.'); return
    }
    // The explicit final save is the confirmation; retries are tied to the same protected draft fingerprint.
    const acceptedPlannedEmom=confirmedPlannedEmom||(!manualEntry&&!dedicatedSamspel&&finishOpen&&(resultSummary||directResultSave))
    if(!dedicatedSamspel&&!manualEntry&&items.some(item=>item.prescribed_sets_prefilled)&&!acceptedPlannedEmom){setResultSummary(true);return}
    if(!claimWorkoutAction(saveLock))return
    let protectedDraft=false
    let validated=false
    let savedId=null
    setSaving(true)
    try {
    if(!automatic&&finishOpen&&!pendingSave.current&&!submissionRef.current&&!readWorkoutSubmission(memberId,saveToken)){
      const warnings=[]
      if(source?.id&&previousLogs.some(log=>log.source_wod_id===source.id&&log.workout_date===workoutDate))warnings.push('Same WOD ligg allereie i loggen på denne datoen. Er dette ei ny gjennomføring?')
      for(const item of items){
        if(item.is_rest)continue
        const best=loadHistory?.memberId===memberId&&loadHistory?.get(item.exercise_name)
        if(item.sets?.some(s=>Number(s.load_kg)>400||Number(s.reps)>500||Number(s.height_cm)>250||best>=10&&Number(s.load_kg)>best*2))warnings.push(item.exercise_name+' · kontroller vekt, høgd og repetisjonar.')
      }
      if(warnings.length&&!await flowConfirm.ask({title:'Stemmer registreringa?',message:warnings.slice(0,5).join('\n'),confirmLabel:'Ja, lagra',cancelLabel:'Kontroller'}))return
    }
    if(!automatic&&finishOpen&&!dedicatedSamspel&&pendingWeightItems.length&&!await flowConfirm.ask({title:'Vekt manglar',message:pendingWeightItems.map(item=>flowItemGroup(item,flowSchema,format).title+' · '+item.exercise_name+': sett '+item.sets.map((set,index)=>missingResultWeight(set)?index+1:null).filter(Boolean).join(', ')).join('\n')+'\n\nDu kan lagra utan vekt eller retta første felt.',confirmLabel:'Lagra utan vekt',cancelLabel:'Rett vekt'})){const item=pendingWeightItems[0],itemIndex=items.indexOf(item),setIndex=item.sets.findIndex(missingResultWeight);correctResultIssue({itemIndex,setIndex,part:flowItemGroup(item,flowSchema,format).title,exercise:item.exercise_name,field:'load_kg',message:'Registrer faktisk vekt, eller vel å lagra utan vekt.'});return}
    protectedDraft=saveWorkoutDraft(memberId,draftSnapshot)
    setDraftProtected(protectedDraft)
    // Unlock during the save gesture, not after the asynchronous database call.
    const victoryPrefs=readPRVictoryAudio()
    let victoryContext=null
    // A score-only working weight must not turn prescribed repetitions into a verified lift.
    const verifiedRows=items.filter(item=>{
      const reporting=flowItemGroup(item,flowSchema,format).reporting
      return !isWarmupResultItem(item,flowSchema,format)&&reporting!=='done'&&
        (reviewedResults[item.key]||reporting!=='score'&&acceptedPlannedEmom&&item.prescribed_sets_prefilled)
    })
    if(victoryPrefs.enabled&&victoryPrefs.volume>0&&hasVictoryCandidate(verifiedRows)){
      try{requestTimerAudioMix();const AudioContextClass=window.AudioContext||window.webkitAudioContext;if(AudioContextClass){if(!sharedTrainingAudioContext||sharedTrainingAudioContext.state==='closed')sharedTrainingAudioContext=new AudioContextClass();victoryContext=sharedTrainingAudioContext;unlockSoundPack(victoryContext,victoryPrefs.profile).catch(()=>{})}}catch{}
    }
    setVictoryNotice([]);setVictoryOverlay([])
    setError(''); setNotice('')
      const normalizedFormat = format.toLowerCase()
      const combinationMode = source?.timer_settings?.workout_schema?.combination_mode
      const isAmrapScore = !rowMaxScore&&!flowCompletionOnly&&((!manualLibraryEntry&&normalizedFormat === COMPOSITE_FORMAT.toLowerCase()&&(!flowSchema.wod_engine?.blocks?.some(isSkillPart)||flowSchema.wod_engine.blocks.some(b=>!isSkillPart(b)&&(b.format==='AMRAP'||(['Couplet','Triplet'].includes(b.format)&&b.combinationMode==='AMRAP'))))) || normalizedFormat === 'amrap' || (['couplet','triplet'].includes(normalizedFormat) && combinationMode === 'AMRAP'))
      const isDeathByScore = !flowCompletionOnly&&normalizedFormat === 'death by' && (!manualEntry||manualLibraryEntry)
      const isLadderScore = !flowCompletionOnly&&normalizedFormat === 'ladder' && (!manualEntry||manualLibraryEntry)
      const ladderWasCompleted = isLadderScore && (manualLibraryEntry?manualCompleted:timerSnapshot.ladder_finished===true)
      const retrospectiveTimed=!samspelChipper(sessionSamspel)&&manualLibraryEntry&&(['for time','chipper','ladder'].includes(normalizedFormat)||(['couplet','triplet'].includes(normalizedFormat)&&combinationMode==='For Time'))
      const isForTimeScore = !flowCompletionOnly&&(ladderWasCompleted || ['for time','chipper'].includes(normalizedFormat) || (['couplet','triplet'].includes(normalizedFormat) && combinationMode === 'For Time'))
      const elapsedSeconds = Number(timerSnapshot.elapsed)||0
      const parsedTime = scoreTime.trim() ? parseResultScoreTime(scoreTime) : ((isForTimeScore||durationOnly)&&elapsedSeconds>0?elapsedSeconds:null)
      if(scoreTime.trim()&&!Number.isFinite(parsedTime))throw new Error('Tid må skrivast som mm:ss eller tt:mm:ss, med sekund og minutt mellom 00 og 59.')
      const numericFields=[['rundar',scoreRounds],['repetisjonar',scoreReps],['belastning',scoreLoad],['kaloriar',scoreCalories],['distanse',scoreDistance]]
      for(const [label,value] of numericFields){
        if(String(value??'').trim()==='')continue
        const number=Number(value)
        if(!Number.isFinite(number)||number<0)throw new Error(label+' må vera eit gyldig tal på null eller meir.')
        if(['rundar','repetisjonar'].includes(label)&&!Number.isInteger(number))throw new Error(label+' må vera eit heiltal.')
      }
      for(const item of items){
        if(isErgExercise(item)&&ergAttemptError(item))throw new Error(ergAttemptError(item))
        if(String(item.rowValue??'').trim()!==''&&(!Number.isFinite(Number(item.rowValue))||Number(item.rowValue)<0))throw new Error('Distanse eller varigheit for «'+item.exercise_name+'» må vera null eller eit positivt tal.')
        for(const set of item.sets||[]){
          for(const [label,value] of [['reps',set.reps],['belastning',set.load_kg],['høgd',set.height_cm],['tid',set.time_seconds]]){
            if(String(value??'').trim()==='')continue
            if(!Number.isFinite(Number(value))||Number(value)<0)throw new Error(label+' for «'+item.exercise_name+'» må vera null eller eit positivt tal.')
          }
          if(String(set.height_cm??'').trim()!==''&&(!Number.isFinite(Number(set.height_cm))||Number(set.height_cm)<=0))throw new Error('Høgd for «'+item.exercise_name+'» må vera større enn null centimeter.')
          if(String(set.reps??'').trim()!==''&&!Number.isInteger(Number(set.reps)))throw new Error('Repetisjonar for «'+item.exercise_name+'» må vera eit heiltal.')
          if(String(set.rir??'').trim()!==''&&(!Number.isInteger(Number(set.rir))||Number(set.rir)<-1||Number(set.rir)>10))throw new Error('Opplevd RIR skal vera eit heiltal frå -1 til 10.')
        }
      }
      for(const item of items.filter(x=>x.is_complex&&x.complex_family==='custom')){
        for(const set of item.sets){
          if([set.reps,set.load_kg].some(value=>String(value??'').trim()!=='')&&!['complete','partial','failed'].includes(set.complex_status))throw new Error('Stadfest gjennomføringa av kvart registrerte kompleks: '+item.exercise_name)
          if(set.complex_status==='complete'&&(!Number.isInteger(Number(set.reps))||Number(set.reps)<1))throw new Error('Oppgi tal fullførte komplekssyklusar for '+item.exercise_name)
          if(['partial','failed'].includes(set.complex_status)&&Number(set.reps)>0)throw new Error('Delvise eller mislukka forsøk kan ikkje telja som godkjende komplekssyklusar.')
        }
      }
      const explicitResults=explicitBlockResults(explicitScoreBlocks,blockScores,items)
      const scoredBlocks=mergeCompositeSamspelResults((manualLibraryEntry?retrospectiveBlockResults(manualBlocks,blockScores):compositeScoredBlocks((timerSnapshot.block_summary||[]).filter(b=>b.kind!=='skill'),blockScores)).map(block=>explicitScoreIds.has(block.id)?{...block,scoreMode:explicitScoreBlocks.find(part=>part.id===block.id)?.scoreMode||'auto'}:block),compositeTeamResult.rows)
      const staleFixedRounds=staleFixedRoundDraft(scoredBlocks,blockScores)
      if(staleFixedRounds)throw Error('Rundane er endra etter at reps vart stadfesta i '+staleFixedRounds.title+'. Gå tilbake til delen og stadfest dei nye rundane, eller set tilbake førre rundeskår.')
      for(const block of scoredBlocks){
       if(!block.samspel&&(block.format==='AMRAP'||(['Couplet','Triplet'].includes(block.format)&&block.combination_mode==='AMRAP')||isRoundForTime(block))&&(!Number.isInteger(block.roundsCompleted)||block.roundsCompleted<0||!Number.isInteger(block.extra_reps)||block.extra_reps<0))throw new Error('Registrer gyldige rundar og ekstra repetisjonar for '+block.title)
       if(block.format==='Death By'){const part=activeWodEngine.blocks.find(b=>b.id===block.id);const extra=Number(block.death_by_extra_reps??0),rounds=Number(block.roundsCompleted);const start=Number(part?.ladderStart??part?.ladder?.start??1),step=Number(part?.ladderStep??part?.ladder?.step??1);if(!Number.isInteger(rounds)||rounds<0||!Number.isInteger(extra)||extra<0||extra>=start+rounds*step)throw Error('Registrer gyldige rundar og ekstra reps for '+block.title+' (under neste rundemål).')}
       if(!Number.isFinite(Number(block.elapsed))||Number(block.elapsed)<0)throw new Error('Ugyldig tid i '+block.title)
      }
      const finalAmrap=scoredBlocks.filter(part=>!part.samspel&&!flowRecorded.some(record=>record.id===part.id)&&!explicitScoreIds.has(part.id)&&(part.format==='AMRAP'||(['Couplet','Triplet'].includes(part.format)&&part.combination_mode==='AMRAP'))).slice(-1)[0]
      const finalForTime=scoredBlocks.filter(part=>!part.samspel&&!flowRecorded.some(record=>record.id===part.id)&&!explicitScoreIds.has(part.id)&&isRoundForTime(part)).slice(-1)[0]
      const roundScorePart=finalAmrap||(!sharedPartnerBuyIn?finalForTime:null)
      const incompleteTimedParts=scoredBlocks.some(b=>!b.samspel&&isRoundForTime(b)&&b.completed===false)
      const incompleteGuided=!manualEntry&&((Number(timerSnapshot.guided_rep_total)>0&&Number(timerSnapshot.guided_rep_count)<Number(timerSnapshot.guided_rep_total)&&format!==COMPOSITE_FORMAT)||scoredBlocks.some(b=>Number(b.guided_rep_total)>0&&Number(b.guided_rep_count)<Number(b.guided_rep_total)))
      const effectiveScoreRounds=circuitTarget?String(circuitCount):flowCompletionOnly||rowMaxScore?'':samspelRelay(sessionSamspel)?String(relayTotal(sessionSamspel,participantResult.rows)??''):(samspelStrength(sessionSamspel)||samspelNoncompetitive(sessionSamspel)||samspelClockedEmom(sessionSamspel))?'':format===COMPOSITE_FORMAT&&roundScorePart?String(roundScorePart.roundsCompleted):isLadderScore?(scoreRounds!==''?scoreRounds:manualLibraryEntry?'':String(Number(timerSnapshot.ladder_completed_rounds)||0)):isDeathByScore?(scoreRounds!==''?scoreRounds:manualLibraryEntry?'':String(Number(timerSnapshot.death_by_completed_rounds)||0)):scoreRounds
      let effectiveScoreReps=flowCompletionOnly||rowMaxScore?'':samspelRelay(sessionSamspel)?'':(samspelStrength(sessionSamspel)||samspelNoncompetitive(sessionSamspel)||samspelClockedEmom(sessionSamspel))?'':format===COMPOSITE_FORMAT&&roundScorePart?String(roundScorePart.extra_reps):isDeathByScore&&scoreReps===''&&timerSnapshot.death_by_extra_reps!=null?String(timerSnapshot.death_by_extra_reps):scoreReps
      if(format===COMPOSITE_FORMAT){
        for(const block of scoredBlocks){
          amrapRepScore(amrapItems(block),Number(block.roundsCompleted),Number(block.extra_reps??0),wodLevel)
        }
      }else if(format==='AMRAP'&&!flowCompletionOnly){
        const planned=amrapItems({format})
        const rounds=effectiveScoreRounds===''?(manualLibraryEntry?null:Number(timerSnapshot.roundsCompleted)||0):Number(effectiveScoreRounds)
        const calculated=amrapRepScore(planned,rounds??0,Number(effectiveScoreReps||0),wodLevel)
        if(calculated&&rounds===null&&effectiveScoreReps!=='')throw Error('Oppgi fullførte rundar, også når det er 0.')
        if(calculated&&rounds!==null&&effectiveScoreReps==='')effectiveScoreReps='0'
      }
      const matrixScores=[]
      if(format===COMPOSITE_FORMAT){for(const block of scoredBlocks){const part=activeWodEngine.blocks.find(p=>p.id===block.id);const planned=part?.items||[];if(planned.some(x=>x.amrap_rounds!=null)){const score=scoreAmrapMatrixItems(planned,wodLevel,block.roundsCompleted,block.extra_reps);matrixScores.push({block_id:block.id,...score})}}}else if(format==='AMRAP'&&flowSchema.items?.some(x=>x.amrap_rounds!=null)){matrixScores.push({block_id:'main',...scoreAmrapMatrixItems(flowSchema.items,wodLevel,effectiveScoreRounds===''?Number(timerSnapshot.roundsCompleted)||0:Number(effectiveScoreRounds),effectiveScoreReps===''?0:Number(effectiveScoreReps))})}
      const hasRecordedScore=compositeTeamResult.rows.length>0||participantResult.rows.length>0||(manualLibraryEntry&&scoredBlocks.length>0)||explicitResults.some(result=>result.value!==null)||[effectiveScoreRounds,effectiveScoreReps,scoreTime,scoreLoad,scoreCalories,scoreDistance].some(value=>String(value??'').trim()!=='')||stationResult.rows.length>0||parsedTime!==null||(isAmrapScore&&Number(timerSnapshot.roundsCompleted)>0)||items.some(item=>Number(item.rowValue)>0||isErgExercise(item)&&ergAttempt(item.ergMeters,item.ergSeconds)||item.sets?.some(set=>[set.reps,set.load_kg,set.height_cm,set.time_text,set.time_seconds].some(value=>String(value??'').trim()!=='')))
      if(manualEntry&&!hasRecordedScore&&flowSessionStatus!=='done'&&!flowRecorded.some(part=>part.status==='done'||part.status==='partial')&&!items.some(item=>item.sets?.some(set=>set.flow_status==='done')))throw new Error('Registrer minst eitt faktisk resultat – til dømes reps, kg, høgd, tid, distanse eller kaloriar – før du lagrar etterregistreringa.')
      if(classSessionId&&source?.category!=='warmup'&&!hasRecordedScore&&flowSessionStatus!=='done'&&!flowRecorded.some(part=>part.status==='done'||part.status==='partial')&&!items.some(item=>item.sets?.some(set=>set.flow_status==='done')))throw new Error('Hovud-WOD må ha minst eitt registrert resultat før du kan lagra.')
      const incompleteSamspel=compositeTeamResult.rows.some(r=>!r.completed&&!activeWodEngine.blocks.find(b=>b.id===r.block_id)?.warmup_group)||samspelChipper(sessionSamspel)&&(!(sharedResult?sharedResult.complete:teamChipperComplete(sessionSamspel,participantResult.rows))||!(parsedTime>0))||samspelRelay(sessionSamspel)&&relayTotal(sessionSamspel,participantResult.rows)===null||samspelPairedEmom(sessionSamspel)&&!pairedEmomComplete(sessionSamspel,participantResult.rows,{elapsed:manualEntry?undefined:elapsedSeconds})||samspelDouble(sessionSamspel)&&!doubleEmomComplete(sessionSamspel,participantResult.rows,{elapsed:manualEntry?undefined:elapsedSeconds})||samspelStrength(sessionSamspel)&&!samspelStrengthComplete(sessionSamspel,participantResult.rows)||samspelNoncompetitive(sessionSamspel)&&participantResult.rows.some(r=>r.quality_status!=='done')||samspelEmom(sessionSamspel)&&!samspelEmomComplete(sessionSamspel,participantResult.rows,{elapsed:manualEntry?undefined:elapsedSeconds})
      const personalMetrics=sessionMetricsPatch({}, {minutes:manualEntry?sessionMinutesDraft:'',rpe:sessionRpeDraft}).result_data
      const resultData = {
        ...(personalMetrics.session_rpe!==null?{session_rpe:personalMetrics.session_rpe}:{}),...(personalMetrics.session_duration_seconds!==null?{session_duration_seconds:personalMetrics.session_duration_seconds}:{}),
        ...(flowSchema.platform_studio?{platform_station_counts:timerSnapshot.platform_counts||{},platform_counts_scope:'shared_station_not_personal'}:{}),
        ...(timerSnapshot.partner_station_totals?{participation_verified:'partner',partner_station_totals:timerSnapshot.partner_station_totals}:{}),
        ...(matrixScores.length?{amrap_matrix_scores:matrixScores}:{}),
        ...personalYgigResult(personalYgig),...personalPartnerResult(personalPartnerMode,partnerLog.name),
        ...(personalFreeSplit?{free_split:{completed:timerSnapshot.chipper_all_goals_confirmed===true,confirmed_goals:confirmedChipperCount(splitTargets,timerSnapshot.chipper_confirmed_count),total_goals:splitTargets.length,level:source.personal_free_split_level}}:{}),
        ...(compositeTeam?{samspel_blocks:compositeTeamResult.rows,participation_verified:'team'}:{}),
        ...(sharedPartnerBuyIn?{participation_verified:'partner',team_score:true,score_scope:'team',shared_cap_seconds:sharedBuyInCap(resultPlanBlocks),...(buyInDistance?{buy_in:{block_id:resultPlanBlocks[0].id,planned_team_meters:buyInDistance.meters,team_meters:buyInComplete?buyInDistance.meters:null,personal_meters:String(buyInDistance.item.rowValue??'').trim()?Number(buyInDistance.item.rowValue):null}}:{})}:{}),
        version:3,guided_rep_count:timerSnapshot.guided_rep_count??null,guided_rep_total:timerSnapshot.guided_rep_total??null,guided_confirmed_reps:timerSnapshot.guided_confirmed_reps??null,session_adapted:!!personalPartnerMode||timerSnapshot.shortened===true||scoredBlocks.some(block=>block.shortened===true),...(flowSchema.wod_engine?.blocks?.some(isSkillPart)?{skill_practice:skillPracticeRows(flowSchema.wod_engine.blocks,timerSnapshot.block_results||{})}:{}),chipper_confirmed_count:timerSnapshot.chipper_confirmed_count??null,chipper_splits:!manualEntry&&format==='Chipper'?normalizeChipperSplits(timerSnapshot.chipper_splits,timerSnapshot.chipper_confirmed_count||0,timerSnapshot.elapsed??Infinity):[],ghost_signature:!manualEntry&&!personalPartnerMode?ghostSignature({wodId:source?.id,format,level:wodLevel,seconds:Number(timerSnapshot.ghost_target),parts:source?.id?cardParts(source):null,schema:source?.timer_settings?.workout_schema}):null,report_parts:source?cardParts(source).filter(p=>p.format!=='Progresjon'):null,flow_completion:flowRecorded.filter(part=>!compositeTeamBlocks.some(b=>b.id===part.id)),flow_completion_only:flowCompletionOnly,flow_session_status:flowSessionStatus||null,format,combination_mode:combinationMode||null,manual_entry:manualEntry,training_location:manualEntry?manualLocation.trim()||null:null,prescription_level:wodLevel,prescription_variant:doseVariant,wod_program_snapshot:captureWodPlan(source),block_results:timerSnapshot.block_results||null,block_summary:scoredBlocks.length?scoredBlocks:null,composite_breaks:timerSnapshot.composite_breaks||[],wod_engine:source?.timer_settings?.workout_schema?.wod_engine||null,wod_ids:source?.session_wod_ids||(source?.id?[source.id]:manualWodIds),wod_names:source?.session_wod_names||(source?.id?[source.id]:manualWodIds).map(id=>wods.find(w=>w.id===id)?.name).filter(Boolean),elapsed_seconds:elapsedSeconds,timer_phase:finishSnapshot.phase,...workoutCompletionFields(finishSnapshot,{incomplete:(circuitTarget>0&&circuitCount<circuitTarget)||(needsStrengthOutcome&&manualStrengthResult==='incomplete')||incompleteTimedParts||incompleteGuided||incompleteSamspel||retrospectiveTimed&&!manualCompleted||isLadderScore&&!ladderWasCompleted||normalizedFormat==='chipper'&&!manualEntry&&!sessionSamspel&&timerSnapshot.chipper_all_goals_confirmed===false,manualEntry}),time_cap_reached:timerSnapshot.phase==='TIDSGRENSE',time_cap_seconds:timerSnapshot.phase==='TIDSGRENSE'?elapsedSeconds:null,
        completed_rounds:circuitTarget?circuitCount:sharedPartnerBuyIn&&!finalAmrap?null:(isAmrapScore||isDeathByScore||isLadderScore||Boolean(finalForTime))?(effectiveScoreRounds===''?(manualLibraryEntry?null:Number(timerSnapshot.roundsCompleted)||0):Number(effectiveScoreRounds)):null,
        death_by:isDeathByScore?{completed_rounds:Number(effectiveScoreRounds)||0,failed_round:timerSnapshot.death_by_failed_round??null,interval_seconds:timerSnapshot.death_by_interval_seconds??source?.timer_settings?.workout_schema?.ladder?.interval_seconds??60}:null,
        ladder:isLadderScore?{completed_rounds:Number(effectiveScoreRounds)||0,planned_rounds:Number(source?.timer_settings?.workout_schema?.rounds)||5,finished:ladderWasCompleted}:null,
        extra_reps:sharedPartnerBuyIn&&!finalAmrap?null:samspelRelay(sessionSamspel)?null:(isAmrapScore||isDeathByScore||Boolean(finalForTime))?(effectiveScoreReps===''?(manualLibraryEntry?null:0):Number(effectiveScoreReps)):null,
        split_seconds:Array.isArray(timerSnapshot.laps)?timerSnapshot.laps:[],
        score_time_seconds:parsedTime,
        load_kg:scoreLoad===''?null:Number(scoreLoad),
        calories:samspelMixed(sessionSamspel)||scoreCalories===''?null:Number(scoreCalories),
        distance:samspelMixed(sessionSamspel)||scoreDistance===''?null:Number(scoreDistance),distance_unit:rowMaxScore||sessionSamspel?.metric==='distance'?'m':scoreUnit,samspel:sessionSamspel?{...sessionSamspel,team_score:true,...(samspelMixed(sessionSamspel)?{station_results:stationResult.rows}:{}),...(sharedResult?{team_totals:sharedResult.progress}:sessionSamspel.individual_scores?{participant_results:participantResult.rows}:{}),...(samspelIsManual(sessionSamspel)&&!manualEntry?{manual_swaps:normalizeSamspelSwaps(timerSnapshot.samspel_swaps)}:{})}:null,
        block_primary_results:explicitResults,
        complex_results:items.filter(item=>item.is_complex&&item.complex_family==='custom').map(item=>({block_id:item.block_id||null,name:item.exercise_name,steps:item.complex_steps,...complexResultSummary(item)})),
        exercise_results:items.map(item=>({erg_attempt:isErgExercise(item)?ergAttempt(item.ergMeters,item.ergSeconds):null,block_id:item.block_id||null,exercise_name:item.exercise_name,side_mode:item.side_mode||null,is_complex:!!item.is_complex,complex_family:item.complex_family||null,complex_steps:Array.isArray(item.complex_steps)?item.complex_steps.map(step=>({exercise_id:step.exercise_id||null,name:step.name,reps:Number(step.reps)||1})):[],row_value:item.rowValue===''?null:Number(item.rowValue),row_unit:item.rowUnit||null,meters:item.rowUnit==='m'?Number(item.rowValue)||null:item.rowUnit==='km'?(Number(item.rowValue)||0)*1000||null:null,calories:item.rowUnit==='cal'?Number(item.rowValue)||null:null,work_seconds:item.rowUnit==='s'?Number(item.rowValue)||null:item.rowUnit==='min'?(Number(item.rowValue)||0)*60||null:null,sets:item.sets.map(s=>({flow_status:s.flow_status||null,complex_status:item.is_complex&&item.complex_family==='custom'?s.complex_status||null:null,reps:s.reps===''?null:Number(s.reps),load_kg:s.load_kg===''?null:Number(s.load_kg),time_seconds:s.time_seconds===''?null:Number(s.time_seconds),time_text:s.time_text||null,height_cm:s.height_cm===''?null:Number(s.height_cm),rir:s.rir===''||s.rir==null?null:Number(s.rir)}))}))
      }
      const payload = {
        member_id:memberId,save_token:saveToken,title:title.trim(),source_wod_id:ptSkillSourceId(source,launchLinkContext.programSessionId)||ptAppointmentSourceId(source)||(source?.session_wod_ids?null:source?.id||manualWodIds[0]||null),
        class_live_session_id:classSessionId||null,workout_date:workoutDate||localDateISO(),format,
        rounds:circuitTarget?Math.max(1,circuitCount):Math.max(1,(isAmrapScore||isDeathByScore||isLadderScore)?(effectiveScoreRounds===''?Number(timerSnapshot.roundsCompleted)||0:Number(effectiveScoreRounds)):Number(effectiveScoreRounds)||1),
        score_rounds:circuitTarget?circuitCount:sharedPartnerBuyIn&&!finalAmrap?null:(isAmrapScore||isDeathByScore||isLadderScore)?(effectiveScoreRounds===''?(manualLibraryEntry?null:Number(timerSnapshot.roundsCompleted)||0):Number(effectiveScoreRounds)):effectiveScoreRounds===''?null:Number(effectiveScoreRounds),
        score_reps:sharedPartnerBuyIn&&!finalAmrap?null:samspelRelay(sessionSamspel)?null:effectiveScoreReps===''?((isAmrapScore||isDeathByScore)&&!manualLibraryEntry?0:null):Number(effectiveScoreReps),
        score_time_seconds:parsedTime,score_load_kg:scoreLoad===''?null:Number(scoreLoad),
        score_calories:scoreCalories===''?null:Number(scoreCalories),
        score_distance:scoreDistance===''?null:Number(scoreDistance),score_unit:samspelMixed(sessionSamspel)||scoreDistance===''?null:rowMaxScore||sessionSamspel?.metric==='distance'?'m':scoreUnit,
        result_data:resultData,
        note:[note.trim(),personalPartnerMode?'Partnar: '+personalPartnerMode+(partnerLog.name.trim()?' · '+partnerLog.name.trim().slice(0,120):''):'',scoreTime?'Tid: '+scoreTime:'',manualEntry?'Manuelt etterregistrert':'',manualEntry&&manualLocation.trim()?'Treningsstad: '+manualLocation.trim():'',!manualEntry?`Timer: ${format} · ${clock(elapsedSeconds)} · ${finishSnapshot.phase}`:'',!manualEntry&&timerSnapshot.laps.length?'Mellomtider: '+timerSnapshot.laps.map((lap,i)=>`${i+1}: ${clock(lap)}`).join(', '):''].filter(Boolean).join('\\n')
      }
      payload.exercises=items.map((item,index)=>({
        exercise_id:item.exercise_id||null,exercise_name:item.exercise_name.trim(),sort_order:index+1,row_value:item.rowValue===''?null:Number(item.rowValue),row_unit:item.rowUnit||null,meters:item.rowUnit==='m'?Number(item.rowValue)||null:item.rowUnit==='km'?(Number(item.rowValue)||0)*1000||null:null,calories:item.rowUnit==='cal'?Number(item.rowValue)||null:null,work_seconds:item.rowUnit==='s'?Number(item.rowValue)||null:item.rowUnit==='min'?(Number(item.rowValue)||0)*60||null:null,
        sets:item.sets.map(s=>({reps:s.reps===''?null:Number(s.reps),load_kg:s.load_kg===''||(item.is_complex&&item.complex_family==='custom'&&s.complex_status!=='complete')?null:Number(s.load_kg),time_text:s.time_text.trim()||null,time_seconds:s.time_seconds===''?null:Number(s.time_seconds),height_cm:s.height_cm===''?null:Number(s.height_cm)}))
      }))
      applyMeasurements(payload,items,items.map(item=>measurementFields(item,payload)))
      validated=true
      if(isOffline()){
        pendingSave.current=fingerprint
        const retryProtected=protectedDraft&&rememberWorkoutRetry(memberId,saveToken,fingerprint)
        if(!retryProtected)setDraftProtected(false)
        setSyncNotice(retryProtected?'Resultatet er sikra på eininga. Ventar på nett for automatisk lagring.':'Lokal lagring feila. Hald appen open; prøver igjen når nettet kjem tilbake.')
        return
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if(userError)throw userError
      if(!user||user.id!==memberId)throw new Error('Innlogginga kunne ikkje stadfestast. Kladden er framleis open.')
      let victories=[]
      // Only explicitly verified lift sets; never infer PRs from timer
      // scores, planned weights, estimated 1RM, or combined partner results.
      try{if(!sharedPartnerBuyIn&&!flowCompletionOnly&&!sessionSamspel&&!compositeTeam&&!flowSchema.session_contains_partner&&(!source||activeWodEngine.participation==='individual'))victories=await checkPRVictories(supabase,user.id,verifiedRows)}catch{/* The actual workout remains saveable. */}
      if(victories.length)resultData.pr_victories=victories
      // A different browser tab may have submitted while auth/PR checks were awaiting.
      if(conflictingSubmission()){stopConflictingSubmission();return}
      const receiptProtected=rememberWorkoutSubmission(memberId,saveToken,fingerprint)
      if(!receiptProtected){
        setDraftProtected(false)
        if(conflictingSubmission()){stopConflictingSubmission();return}
      }
      submissionRef.current={memberId,saveToken,fingerprint}
      const shareRecipient=canSharePartnerLog?partnerLog.memberId:null
      const {data:workoutId,error:saveError}=shareRecipient?await supabase.rpc('save_workout_partner_offer',{p_workout:payload,p_recipient:shareRecipient}):await supabase.rpc('save_workout_with_pt_links',{
        p_workout:payload,
        p_assignment_id:launchLinkContext.assignmentId,
        p_program_session_id:launchLinkContext.programSessionId
      })
      if(saveError)throw saveError
      if(!workoutId)throw new Error('Databasen returnerte ikkje ID for den lagra økta.')
      latestDraft.current=null
      savedId=workoutId
      validated=false // Server acknowledged the write; refresh failures must not retry it.
      clearWorkoutSubmission(memberId,saveToken);submissionRef.current=null;clearWorkoutDraft(memberId)
      pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('')
      const programSyncMessage = ''
      // PRs are derived from saved workout sets on Mi side. Older independent
      // personal_records remain visible in the archive but aren't duplicated.
      const prMessage = programSyncMessage+' Rekordoversikta blir oppdatert frå øvingane og resultata i treningsloggen.'
      setNotice('Økta er lagra i treningsloggen.' + (shareRecipient?' Partnaren har fått resultat til godkjenning.':'') + prMessage)
      if(victories.length){setVictoryNotice(victories);setVictoryOverlay(victories);if(readPRVictoryAudio().enabled){stopDirectAudio();const fallback=()=>playDirectPackSignal(victoryPrefs.profile,'pr',victoryPrefs.volume).catch(()=>{});if(victoryContext)playPackSignal(victoryContext,'pr',victoryPrefs.volume,victoryPrefs.profile).then(ok=>{if(!ok)fallback()}).catch(fallback);else fallback()}}
      setFinishOpen(false); setMode('home'); setReviewOpen(false)
      clearTimerSnapshot()
      setSaveToken(crypto.randomUUID())
      // Notify the parent once the save RPC is acknowledged, even if refresh fails.
      onSaved?.({victories,summary:{id:workoutId,workout_date:workoutDate,title:title.trim(),date:workoutDate.split('-').reverse().join('.'),sets:verifiedRows.reduce((n,row)=>n+(row.sets||[]).filter(s=>s.flow_status==='done'||Number(s.reps)>0||Number(s.time_seconds)>0).length,0)}})
      await loadAll()
    } catch (err) {
      if(savedId){pendingSave.current=null;clearWorkoutRetry(memberId,saveToken);setSyncNotice('');setNotice('Økta er lagra. Oppdatering av oversikta feila; opna treningsloggen på nytt.');setError('');return}
      if(validated&&isRetryableWorkoutError(err,isOffline())){
        pendingSave.current=fingerprint
        const retryProtected=protectedDraft&&rememberWorkoutRetry(memberId,saveToken,fingerprint)
        if(!retryProtected)setDraftProtected(false)
        setSyncNotice(retryProtected?'Resultatet er sikra på eininga. Prøver lagring igjen når sambandet er tilbake.':'Lokal lagring feila. Hald appen open medan me prøver igjen.')
      }else{
        pendingSave.current=null;clearWorkoutRetry(memberId,saveToken)
        setSyncNotice(submissionRef.current?.saveToken===saveToken?'Lagring ikkje stadfesta. Kontroller treningsloggen før du endrar eller forkastar resultatet.':'')
        setError(err.message || 'Kunne ikkje lagra økta. Kladden er framleis open.')
      }
    } finally {
      releaseWorkoutAction(saveLock);setSaving(false)
    }
  }
  retrySave.current=()=>saveWorkout(null,true)
  const studioAllowed=Boolean(source)&&canOpenTimerStudio({mode,source,items,snapshot:timerSnapshot,manualEntry,finishOpen,classSessionId,assignmentId:launchLinkContext.assignmentId||launchAssignmentId,programSessionId:launchLinkContext.programSessionId||launchProgramSessionId,appointmentId:launchPTAppointmentId,offline})
  function openTimerStudio(){if(!studioAllowed)return;if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});setTimerStudioDraft({source:mode==='active'?source:null})}
  function applyTimerStudio(wod){if(!studioAllowed)throw Error('Økta er ikkje lenger klar for redigering.');const session=makeTimerStudioSession(wod);setTimerStudioDraft(null);startWorkout(session,{autoStart:true})}
  // Dedicated competition flow; never turn guest data into personal sets.
  const calorieBattle=mode==='active'?battlePlan(source?.timer_settings?.workout_schema):null
  if(calorieBattle)return <GroupCalorieBattle key={saveToken}
    musicPanel={<Music/>} pulsePanel={<HeartRateTrainingPanel settings/>} pulseDisplay={<HeartRateTrainingPanel compact/>}
    visible={visible} onBackground={onBackground} onSnapshot={setTimerSnapshot} plan={calorieBattle} wod={source} memberId={memberId} saveToken={saveToken} workoutDate={workoutDate} retrospective={manualEntry} classSessionId={classSessionId} assignmentId={launchLinkContext.assignmentId} programSessionId={launchLinkContext.programSessionId} onSaved={(workoutId,shared)=>{clearWorkoutDraft(memberId);clearTimerSnapshot();setFinishOpen(false);setReviewOpen(false);setMode('home');setSaveToken(crypto.randomUUID());setNotice(shared?'Økta er lagra og send til godkjenning.':'Mi økt er lagra.');onSaved?.({victories:[],summary:{id:workoutId,workout_date:workoutDate,title:source.name,date:workoutDate.split('-').reverse().join('.')}});loadAll()}} onCancel={()=>{clearWorkoutDraft(memberId);clearTimerSnapshot();setMode('home');setSource(null);setItems([]);setFinishOpen(false);setSessionPrepared(false);setManualEntry(false);setClassSessionId(null);setLaunchLinkContext(emptyTrainingLaunchContext());setSaveToken(crypto.randomUUID())}}/>
  if(timerStudioDraft&&studioAllowed)return <div className="training-module gg-timer-studio-module"><WodBuilder betaMode betaSource={timerStudioDraft.source} onPreview={applyTimerStudio} onCancel={()=>setTimerStudioDraft(null)}/></div>
  if (loading && mode!=='active' && !offline) return <div className="training-state"><LoaderCircle className="spin" size={20}/> Hentar treningsdata …</div>

  return <div ref={trainingRootRef} className={simpleMode && mode === "home" ? "training-module simple-mode" : "training-module"}>
    {offline&&<div className="auth-message" role="status">Nettutfall · {mode==='active'?'Økta held fram.':'Tilkoplinga kjem tilbake automatisk.'}</div>}
    {mode==='active'&&visible&&(wakeStatus==='unsupported'||wakeStatus==='unavailable')&&<div className="auth-message" role="status">Skjermlåsvern ikkje tilgjengeleg. Kontroller skjermtidsavbrot i einingsinnstillingane.</div>}
    {mode==='active'&&!draftProtected&&<div className="auth-error" role="alert">Lokal sikring feila. Hald appen open til økta er lagra på nett.</div>}
    {syncNotice&&!finishOpen&&<div className="auth-message" role="status">{syncNotice}</div>}
    {error && !finishOpen && <div className="auth-error" role="alert">{error}</div>}
    {notice && <div className="auth-message" role="status"><CheckCircle2 size={16}/> {notice}</div>}
    <FlowConfirmDialog dialog={flowConfirm.dialog} onClose={flowConfirm.finish}/>
    {victoryOverlay.length>0&&<PRVictoryOverlay victories={victoryOverlay} onClose={()=>{setVictoryOverlay([]);onVictoryClosed?.()}}/>}
    {victoryNotice.length>0&&<div className="gg-pr-victory-notice" role="status"><Trophy size={22}/><div><strong>Ny personleg rekord · The Big Seven</strong>{victoryNotice.map(p=><small key={p.name}>{p.label}: {p.previous_kg} → {p.load_kg} kg</small>)}</div><button type="button" aria-label="Lukk rekordmelding" onClick={()=>setVictoryNotice([])}><X size={18}/></button></div>}
    {mode === 'active' ? <form className="engine-form gg-training-session" onSubmit={saveWorkout} noValidate={finishOpen}>
      <div className="training-heading"><div><div className="section-kicker">{manualEntry?'RESULTAT · ETTERREGISTRERING':'TRENING · AKTIV ØKT'}</div><h3>{source?.name||title||'Fri trening'}</h3></div><button type="button" className="workout-return-types" disabled={saving} onClick={manualEntry?cancelManualEntry:returnToWorkoutTypes}>{manualEntry?'Avbryt':'← Vel økttype'}</button></div>
       {canSharePartnerLog&&!sessionPrepared&&!finishOpen&&<PartnerLogPicker key={saveToken} value={partnerLog.memberId||''} onChange={id=>setPartnerLog(old=>({...old,memberId:id}))}/>}
       {source&&!manualEntry&&!sessionPrepared&&!finishOpen?<SessionStartReview wod={source} exercises={exercises} level={wodLevel} levels={!samspelPairedEmom(sessionSamspel)&&flowSchema.items?.some(item=>item.levels)?ACTIVE_WOD_LEVELS:[]} onLevel={chooseResultLevel} onAdd={classSessionId?null:addReviewWarmup} onChooseAlternative={classSessionId?null:selectReviewAlternative} onStart={()=>{if(source.personal_synkron||source.personal_ygig||source.personal_free_split_level)setSource(old=>({...old,personal_synkron:false,personal_ygig:false,personal_free_split_level:null}));setSessionPrepared(true);setTimerLaunchId(value=>value+1)}} onStartSynkron={canPersonalSynkron?()=>{setSource(old=>({...old,personal_synkron:true,personal_ygig:false}));setSessionPrepared(true);setTimerLaunchId(value=>value+1)}:null} onStartFreeSplit={splitOptions.length?()=>{setSource(old=>({...old,personal_free_split_level:wodLevel,personal_ygig:false,personal_synkron:false}));setItems(old=>old.map(item=>({...item,rowValue:'',workSeconds:'',prescribed_sets_prefilled:false,sets:item.sets.map(set=>({...set,reps:'',load_kg:'',height_cm:'',time_text:'',time_seconds:'',rir:'',planned_fields:[]}))})));setSessionPrepared(true);setTimerLaunchId(value=>value+1)}:null} onStartYgig={canPersonalYgig?()=>{setSource(old=>({...old,personal_ygig:true,personal_synkron:false}));setItems(old=>old.map(item=>({...item,prescribed_sets_prefilled:false,sets:item.sets.map(set=>({...set,reps:'',load_kg:'',height_cm:'',time_text:'',time_seconds:'',rir:'',planned_fields:[]}))})));setScoreRounds('');setScoreReps('');setSessionPrepared(true);setTimerLaunchId(value=>value+1)}:null} doseVariant={doseVariant}/>:<>
      {source&&activeWodEngine.participation!=='individual'&&<section className="wod-execution-partner"><div><strong>{formatParticipation(activeWodEngine)}</strong><span>{({free_split:'Del repetisjonane',you_go_i_go:'Byt på å arbeide',alternate:'Byt på å arbeide',synchronized:'Samtidig',parallel:'Parallelt arbeid'})[activeWodEngine.collaboration]||'Felles gjennomføring'}</span></div><small>Resultat blir lagra med partner-/teamoppsettet frå WOD-kortet. Scoring: {(activeWodEngine.scoring?.fields||[]).join(' + ')}</small></section>}
      {!samspelPairedEmom(sessionSamspel)&&source?.timer_settings?.workout_schema?.items?.some(item=>item.levels)&&<section className="wod-execution-level"><strong>Doseringsnivå</strong>{timerSnapshot.hasStarted?<span className="gg-active-dose-label">{ACTIVE_WOD_LEVELS.find(level=>level.id===wodLevel)?.label||wodLevel}</span>:<div className="hub-tabs" role="group" aria-label="Doseringsnivå">{ACTIVE_WOD_LEVELS.map(level=><button type="button" key={level.id} className={wodLevel===level.id?'selected':''} aria-pressed={wodLevel===level.id} onClick={()=>{chooseResultLevel(level.id)}}>{level.label}</button>)}</div>}</section>}
      <div className="training-session-workspace">
      {!source&&freeEditorOpen&&<section className="free-session-editor-head"><div><span className="section-kicker">FRI TRENING · {timerSnapshot.running?'KLOKKA GÅR':timerSnapshot.hasStarted?'KLOKKA ER PAUSA':'KLAR TIL START'}</span><strong>Legg til øvingar eller WOD-ar</strong><small>Legg til øvingar når du vil. Medgått tid: {clock(timerSnapshot.elapsed)}</small></div><button type="button" className="primary-button" onClick={()=>setFreeEditorOpen(false)}><Play size={16}/> Tilbake til klokka</button></section>}
      {source&&!manualEntry&&!timerSnapshot.hasStarted&&!finishOpen&&!samspelPairedEmom(sessionSamspel)&&<details className="gg-leonardo-dose-preview"><summary>Dosering før start · {ACTIVE_WOD_LEVELS.find(x=>x.id===wodLevel)?.label||wodLevel}</summary>{cardParts(source).map((part,i)=><section key={part.id||i}><strong>{part.title||part.format}</strong>{part.items.map((item,j)=><div key={j}><span>{item.exercise_name||item.name||'Øving'}</span><small>{cardDose(item,wodLevel,true,doseVariant)||'Ikkje dosert'}</small></div>)}</section>)}</details>}
      {(!sessionPrepared||source||manualEntry||freeEditorOpen)&&<>
      {!source&&freeEditorOpen&&<div className="free-session-editor-actions"><button type="button" className="secondary-button" onClick={()=>{setPickerBrowse(true);requestAnimationFrame(()=>document.querySelector('.gg-training-picker')?.scrollIntoView({behavior:'smooth',block:'start'}))}}><Plus size={17}/> Legg til øving</button><button type="button" className="secondary-button" onClick={()=>{setManualWodPickerOpen(true);requestAnimationFrame(()=>document.querySelector('.manual-wod-picker')?.scrollIntoView({behavior:'smooth',block:'start'}))}}><Plus size={17}/> Legg til WOD</button></div>}
      <div className="engine-fields">
        <label>Namn på økta<input value={title} onChange={e => setTitle(e.target.value)} placeholder="Til dømes Styrke A" required/></label>
        <div className="training-choice-field"><span>Treningsformat</span><GarageSelect label="Treningsformat" value={format} disabled={personalYgig||personalSynkron||personalFreeSplit||Boolean(timerSnapshot.hasStarted)||Boolean(source&&format===COMPOSITE_FORMAT)} options={[...(isEmomFormat(format)&&format!=='EMOM'?[{value:format,label:`${emomDisplayLabel(emomIntervalSeconds(format,source?.timer_settings?.workout_schema?.interval))} · eldre WOD`}]:[]),...FORMATS.map(name=>({value:name,label:name}))]} onChange={setFormat}/>{timerSnapshot.hasStarted&&<small>Formatet er låst medan økta pågår.</small>}</div>
        <label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} disabled={Boolean(classSessionId)} onChange={e=>setWorkoutDate(e.target.value)}/></label>{manualEntry&&!classSessionId&&<label>Treningsstad (valfritt)<input value={manualLocation} onChange={e=>setManualLocation(e.target.value)} placeholder="GarasjeGym, Hardingboksen eller annan stad" list="retro-locations"/><datalist id="retro-locations"><option value="GarasjeGym"/><option value="Hardingboksen"/></datalist></label>}
        {(['AMRAP','Nedteljing'].includes(format)||isEmomFormat(format)) && <label>Øktlengd (minutt)<input type="number" min="1" max="600" disabled={Boolean(timerSnapshot.hasStarted)} value={duration} onChange={e => setDuration(e.target.value)}/></label>}
      </div>
      {source?.timer_settings?.workout_schema?.library_category==='warmup'&&<section className="warmup-execution-guide" aria-label="Oppvarming i to delar"><header><span className="section-kicker">OPPVARMING · TO DELAR</span><strong>Førebu kroppen og finn arbeidsnivået</strong></header><div className="warmup-execution-columns"><article><span>1</span><div><strong>Felles oppvarming</strong><p>Gradvis spissing mot hovud-WOD sin stimulus og rørsleform.</p><ul>{items.filter(item=>item.warmup_phase!=='movement_rehearsal'&&!item.is_rest).map(item=><li key={item.key}>{item.exercise_name}</li>)}</ul></div></article><article><span>2</span><div><strong>Fri teknisk innøving</strong><p>Prøv hovudrørsla med lette vekter. Auk gradvis og finn ditt eige arbeidsnivå for WOD-en.</p><ul>{items.filter(item=>item.warmup_phase==='movement_rehearsal'&&!item.is_rest).map(item=><li key={item.key}>{item.exercise_name}</li>)}</ul></div></article></div></section>}
      </>}
       {warmupChoice&&!finishOpen&&<section className="gg-leonardo-prep" aria-label="Førebu hovudøkta"><WarmupGuide schema={flowSchema} items={items}/></section>}{invalidFreeSplit&&!manualEntry?<div className="auth-error" role="alert">Fellesmåla kan ikkje lesast. Vel økta på nytt.</div>:manualEntry ? <section className="manual-entry-intro" aria-label="Manuell treningsregistrering"><div><span className="section-kicker">ETTERREGISTRERING</span><strong>Registrer ei økt du allereie har gjennomført</strong><p>Legg inn faktisk resultat frå økta. Kontroller eventuelle planlagde WOD-verdiar før du lagrar. Ingen timer blir starta.</p></div><button type="button" className="primary-button" onClick={()=>setFinishOpen(true)}>Registrer resultat</button></section> : sessionPrepared ? <><div style={{display:!source&&freeEditorOpen?'none':undefined}}>{format===COMPOSITE_FORMAT&&(source?.timer_settings?.workout_schema?.wod_engine?.blocks?.length>1||source?.timer_settings?.workout_schema?.parallel_station_plan)?<CompositeTimer onSkipWarmup={blocks=>setBlockScores(old=>({...old,...Object.fromEntries(blocks.map(b=>['flow:'+b.id,{title:b.title,status:'skipped'}]))}))} offline={offline} draftProtected={draftProtected} schema={source.timer_settings.workout_schema} exerciseList={items} previousLogs={previousLogs} prescriptionLevel={wodLevel} doseVariant={doseVariant} wodName={source?.name||''} originLabel={classSessionId?'GRUPPETIME':launchAssignmentId?'TILDELT FRÅ PT':'EIGEN WOD'} visible={visible&&!freeEditorOpen} onBackground={onBackground} onCancelBeforeStart={source&&!manualEntry&&canLeavePreparedWod(timerSnapshot)?returnToWorkoutTypes:null} onPrepareWorkout={source&&!manualEntry&&!finishOpen&&timerSnapshot.countdownDeadline==null&&canLeavePreparedWod(timerSnapshot)?openPreparedWorkoutReview:null} onTimerStudio={studioAllowed?openTimerStudio:null} resumeState={restoredTimerSnapshot} onSnapshot={setTimerSnapshot} stop={finishOpen} onFinish={()=>setFinishOpen(true)}/>:<WarmupAwareTimer warmupBlock={source?{format,title:source.name,flowPurpose:flowSchema.flowPurpose,items:getWodSchemaItems(flowSchema)}:null} warmupSchema={flowSchema} personalYgig={personalYgig} personalSynkron={personalSynkron} freeSplitTargets={splitTargets} ghostWod={personalYgig||personalSynkron||personalFreeSplit?null:source} offline={offline} draftProtected={draftProtected} visible={visible&&!freeEditorOpen} onBackground={onBackground} onCancelBeforeStart={source&&!manualEntry&&canLeavePreparedWod(timerSnapshot)?returnToWorkoutTypes:null} onPrepareWorkout={source&&!manualEntry&&!finishOpen&&timerSnapshot.countdownDeadline==null&&canLeavePreparedWod(timerSnapshot)?openPreparedWorkoutReview:null} onTimerStudio={studioAllowed?openTimerStudio:null} onEditWorkout={!source?()=>{if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});setFreeEditorOpen(true)}:null} autoStartToken={timerLaunchId} resumeState={restoredTimerSnapshot} format={format} minutes={duration} seconds={durationSeconds} activeExercise={items[activeExerciseIndex]?.exercise_name || ''} nextExercise={items[activeExerciseIndex + 1]?.exercise_name || ''} exerciseList={items} previousLogs={previousLogs} prescriptionLevel={wodLevel} doseVariant={doseVariant} pairedLevels={participantScores} onPairedLevelChange={(slot,level)=>updateParticipantScore(slot,'level',level)} timerSettings={source?.timer_settings || null} onSnapshot={setTimerSnapshot} stop={finishOpen} onFinish={snapshot=>{setTimerSnapshot(old=>({...old,...snapshot}));setFinishOpen(true)}} wodName={source?.name||''} originLabel={classSessionId ? 'GRUPPETIME' : launchAssignmentId ? 'TILDELT FRÅ PT' : source ? 'EIGEN WOD' : 'EIGA ØKT'}/>}</div>{!freeEditorOpen&&<HeartRateTrainingPanel />}{!freeEditorOpen&&!finishOpen&&items.length===1&&['1RM','3RM','5RM'].includes(items[0].prProtocol)&&<PRRestPanel key={items[0].key} item={items[0]} showPlan={false}/>}{!freeEditorOpen&&!(format===COMPOSITE_FORMAT&&source?.timer_settings?.workout_schema?.wod_engine?.blocks?.length>1)&&<div className="workout-finish-actions"><button type="button" className="primary-button" onClick={source&&canLeavePreparedWod(timerSnapshot)?returnToWorkoutTypes:()=>setFinishOpen(true)}>{source&&canLeavePreparedWod(timerSnapshot)?'Tilbake utan å starta':'Avslutt økta'}</button></div>}</> : <section className="free-session-setup" aria-label="Førebu fri økt"><div><span className="section-kicker">STEG 1 AV 2 · FRI ØKT</span><strong>Vel øvingar før du startar klokka</strong><p>Søk i øvingsbiblioteket nedanfor, legg til øvingane du vil trene, og juster sett eller belastning. Timeren opnar først når du vel «Start økta».</p></div><button type="button" className="primary-button" onClick={()=>{setSessionPrepared(true);setTimerLaunchId(value=>value+1)}}><Play size={18}/> Start økta{items.filter(item=>item.exercise_name.trim()).length ? ` · ${items.filter(item=>item.exercise_name.trim()).length} øvingar` : ' utan øvingar'}</button></section>}
      {(!sessionPrepared||source||manualEntry||freeEditorOpen)&&<>
      {!source&&!manualEntry&&!timerSnapshot.hasStarted&&<WarmupGuide items={items}/>}
      {!manualEntry&&!timerSnapshot.hasStarted&&previousExerciseReferences(previousLogs,items).length>0&&<details className="engine-section"><summary>Tidlegare resultat · førebu belastning</summary><small>Sist lagra resultat er referanse, ikkje dagens dosering.</small>{previousExerciseReferences(previousLogs,items).map(ref=><div key={ref.key} style={{padding:'4px 0'}}><strong>{ref.name}</strong><div><small>{ref.date} · {ref.summary}</small></div></div>)}</details>}
      {items.length > 0 && format!=='Stasjonssirkel' && <details className="engine-section gg-leonardo-exercise-order" open={!source||undefined}><summary>Øvingsrekkjefølgje · {items.length}</summary>
        <div className="engine-section-title"><h4>{format==='Stasjonssirkel'?'Stasjonane i økta':'WOD / øvingsrekkjefølgje'}</h4><span>{format==='Stasjonssirkel'?'Alle stasjonar – roter etter eiga startplassering':'Vel øvinga du arbeider med'}</span></div>
        <div className={format==='Stasjonssirkel'?'timer-station-grid':'wod-list'}>{items.map((item, index) => format==='Stasjonssirkel' ? <article className="timer-station-card" key={item.key}><span>STASJON {index+1}</span><strong>{item.exercise_name||'Øving'}</strong><small>{item.reps_mode==='amrap'?'AMRAP · maks reps':item.reps?item.reps+' reps':'Valfritt tal reps'}</small></article> : <button type="button" key={item.key} className={index === activeExerciseIndex ? 'secondary-button active' : 'secondary-button'} onClick={() => setActiveExerciseIndex(index)}>{index + 1}. {item.is_rest?'⏸ Pause · '+clock(Number(item.rest_duration_seconds)||30):item.exercise_name || 'Ny øving'}</button>)}</div>
      </details>}
      {!source&&!manualEntry&&<section className="engine-section manual-wod-picker"><div className="engine-section-title"><h4>Legg til WOD i økta</h4><span>Øvingane frå WOD-en blir lagde inn i frie økta. Stoppeklokka held fram.</span></div><div className="manual-wod-picker-row"><button type="button" className="manual-wod-picker-toggle" aria-expanded={manualWodPickerOpen} onClick={()=>setManualWodPickerOpen(value=>!value)}><Search size={17}/><span>{manualWodOptions.find(wod=>wod.id===manualWodSelect)?.name||'Søk og vel WOD frå biblioteket'}</span><ChevronDown size={17}/></button><button type="button" className="secondary-button" disabled={!manualWodSelect} onClick={addManualWod}><Plus size={15}/> Legg til WOD</button></div>{manualWodPickerOpen&&<div className="manual-wod-picker-results"><label><Search size={16}/><input autoFocus value={manualWodQuery} onChange={event=>setManualWodQuery(event.target.value)} placeholder="Søk etter WOD eller format …"/></label><div className="manual-wod-picker-options">{manualWodOptions.filter(wod=>[wod.name,wod.format].some(value=>String(value||'').toLowerCase().includes(manualWodQuery.trim().toLowerCase()))).slice(0,30).map(wod=><button type="button" key={wod.id} className={manualWodSelect===wod.id?'is-selected':''} onClick={()=>{setManualWodSelect(wod.id);setManualWodPickerOpen(false)}}><strong>{wod.name}</strong><small>{wod.format} · {wod.duration_minutes||'–'} min</small></button>)}{!manualWodOptions.some(wod=>[wod.name,wod.format].some(value=>String(value||'').toLowerCase().includes(manualWodQuery.trim().toLowerCase())))&&<p>Ingen WOD-ar passar søket.</p>}</div></div>}{manualWodIds.length>0&&<div className="manual-wod-chips">{manualWodIds.map(id=>{const wod=manualWodOptions.find(item=>item.id===id);return <span key={id}>{wod?.name||'WOD'}<button type="button" aria-label={'Fjern '+(wod?.name||'WOD')} onClick={()=>{setManualWodIds(rows=>rows.filter(value=>value!==id));setItems(rows=>rows.filter(item=>item.manual_wod_id!==id))}}>×</button></span>})}</div>}</section>}
      <section className="engine-section">
        <div className="engine-section-title"><h4>Øvingar og sett</h4><span>Legg inn resultat per sett</span></div>
        <div className="gg-training-picker"><button type="button" className="secondary-button" aria-expanded={pickerBrowse} onClick={()=>setPickerBrowse(v=>!v)}><Plus size={16}/> {pickerBrowse?'Lukk øvingsveljar':'Vel øvingar'}</button>
        {pickerBrowse&&<><CompactExerciseControls inputRef={exerciseSearchRef} query={query} onQuery={setQuery} equipment={pickerEquipment} onEquipment={setPickerEquipment} view={pickerView} onView={v=>{setPickerView(v);setFavoritesOnly(false)}} onReset={()=>{setQuery('');setPickerEquipment('all');setPickerView('all');setFavoritesOnly(false)}}/><div className="exercise-pick-list gg-exercise-pick-with-favorites gg-ce-free-results">{filteredExercises.length?filteredExercises.map(ex=><div className="gg-exercise-pick-row" key={ex.id}><button type="button" onClick={()=>addExercise(ex)}><ExerciseMark exercise={ex} size={36}/><span>{ex.name}</span><small>{ex.category}</small></button><button type="button" className={'gg-exercise-pick-star'+(favoriteNames.includes(ex.name)?' selected':'')} aria-label={favoriteNames.includes(ex.name)?'Fjern favoritt: '+ex.name:'Legg til favoritt: '+ex.name} aria-pressed={favoriteNames.includes(ex.name)} onClick={()=>toggleFavorite(ex)}><Star size={17} fill={favoriteNames.includes(ex.name)?'currentColor':'none'}/></button></div>):<small>{'Ingen øvingar passar filteret.'}</small>}</div></>}
        </div>
        {items.map((item, index) => <article className="engine-exercise" key={item.key}>
          <div className="engine-exercise-head"><strong><ExerciseMark exercise={item} size={32}/> {index + 1}. {item.exercise_name || 'Ny øving'}</strong>{item.is_complex&&<span className="training-complex-tag">COMPLEX</span>}<button type="button" className="danger-icon" aria-label="Fjern øving" onClick={() => setItems(current => current.filter(x => x.key !== item.key))}><Trash2 size={16}/></button></div>
          {item.is_complex&&Array.isArray(item.complex_steps)&&<div className="training-complex-sequence"><strong>Rørslesekvens</strong><ol>{item.complex_steps.map((step,stepIndex)=><li key={stepIndex}><span>{step.name}</span><b>{step.reps} ×</b></li>)}</ol></div>}
          {!item.exercise_id && <input aria-label="Namn på øving" value={item.exercise_name} onChange={e => updateExercise(item.key,{exercise_name:e.target.value})} placeholder="Namn på øving"/>}
          {isSideSelectableExercise({name:item.exercise_name,equipment:item.equipment})&&<div className="training-side-picker training-choice-field"><span>Arm/side</span><GarageSelect label={'Vel arm eller side for '+item.exercise_name} value={item.side_mode||''} options={WOD_SIDE_OPTIONS} onChange={value=>updateExercise(item.key,{side_mode:value})}/></div>}
          {previousExerciseResult(previousLogs,item)&&<small className="gg-previous-result">Sist lagra · {previousExerciseResult(previousLogs,item).date}: {previousExerciseResult(previousLogs,item).summary}</small>}
          {item.prescription_levels&&<div className="wod-prescription-target"><strong>Planlagt dosering · {wodLevel.toUpperCase()}</strong><span>{doseLabel(item,wodLevel,doseVariant)||'Ikkje dosert på dette nivået'}</span></div>}{item.sets.map((set, i) => <div className={item.uses_height&&item.uses_load?"set-grid height-load-set-grid":item.uses_height?"set-grid height-set-grid":"set-grid"} key={i}>
            <span>{item.is_complex?`Syklus ${i+1}`:`Sett ${i+1}`}</span><input type="number" min="0" step="1" value={set.reps} onChange={e => updateSet(item.key,i,{reps:e.target.value})} placeholder={item.is_complex?"Syklusar":"Reps"}/>
            {item.uses_height&&<input type="number" min="1" step="1" value={set.height_cm||''} onChange={e=>updateSet(item.key,i,{height_cm:e.target.value})} placeholder="Høgd (cm)" aria-label={`Høgd i centimeter, sett ${i+1}`}/>}
            {item.uses_load&&<input type="number" min="0" step="0.5" value={set.load_kg} onChange={e => updateSet(item.key,i,{load_kg:e.target.value})} placeholder={workingImplementCount(item,wodLevel)===2?'Kg/hand':'Kg'} aria-label={`Belastning i kilo${workingImplementCount(item,wodLevel)===2?' per hand':''}, sett ${i+1}`}/>}
            {exerciseRecordType(item.exercise_name,item.sets)==='hold'?<input type="number" min="0" step="1" value={set.time_seconds} onChange={e => updateSet(item.key,i,{time_seconds:e.target.value})} placeholder="Sekund" aria-label={`Haldetid i sekund, sett ${i+1}`}/>:!item.uses_height&&<input value={set.time_text} onChange={e => updateSet(item.key,i,{time_text:e.target.value})} placeholder="Tid" aria-label={`Tid, sett ${i+1}`}/>}
          </div>)}
          <details className="exercise-extra-result"><summary>Registrer distanse, kaloriar eller tid</summary><div className="exercise-extra-result-grid"><label>Resultat<input type="number" min="0" step="0.1" value={item.rowValue??''} onChange={e=>updateExercise(item.key,{rowValue:e.target.value})} placeholder="T.d. 500"/></label><div className="training-choice-field"><span>Eining</span><GarageSelect label={'Eining for '+item.exercise_name} value={item.rowUnit||'m'} options={RESULT_UNITS} onChange={value=>updateExercise(item.key,{rowUnit:value})}/></div></div></details>
          <button type="button" className="text-button add-set" onClick={() => addSet(item.key)}><Plus size={14}/> Legg til sett</button>
        </article>)}
        <button type="button" className="secondary-button" onClick={() => setItems(current => [...current, emptyExercise()])}><Plus size={15}/> Legg til eiga øving</button>
      </section>
      {!manualEntry&&!sessionPrepared&&<div className="free-session-setup-bottom"><button type="button" className="primary-button" onClick={()=>{setSessionPrepared(true);setTimerLaunchId(value=>value+1)}}><Play size={18}/> Start økta{items.filter(item=>item.exercise_name.trim()).length ? ` med ${items.filter(item=>item.exercise_name.trim()).length} øvingar` : ' utan øvingar'}</button></div>}
      </>}
      </div>
      </>}
      {finishOpen&&<div className="workout-finish-backdrop" role="presentation">
        <section ref={resultDialogRef} className={"workout-finish-dialog gg-result-wizard gg-acta-result"+(directResultSave?" gg-acta-direct":"")} role="dialog" aria-modal="true" aria-labelledby="finish-workout-title">
          <div className="workout-finish-head gg-result-header"><div><span className="section-kicker">{classSessionId?'GRUPPETIME':manualEntry?'ETTERREGISTRERING':'RESULTAT'} · {(workoutDate||localDateISO()).split('-').reverse().join('.')}</span><h3 id="finish-workout-title" tabIndex={-1} ref={resultTitleRef}>{dedicatedSamspel?samspelTemplateName(sessionSamspel):directResultSave?title:resultSummary?'Oppsummering':((flowGrid||flowCompact)?resultGroup?.title:resultItem?.exercise_name)||title||'Treningsøkt'}</h3><small>{timerSnapshot.session_ended_early?'Avslutta undervegs · før berre utført arbeid':finishSnapshot.standalone_for_time_partial&&!manualEntry&&!circuitTarget?format+' · '+clock(timerSnapshot.elapsed)+' · Ikkje fullført':directResultSave?format+' · '+clock(timerSnapshot.elapsed)+' · '+resultEligibleIndices.filter(i=>!items[i].is_rest).length+' øvingar':dedicatedSamspel||resultSummary?title:source&&resultPages.length?'Del '+(resultPageIndex+1)+' av '+resultPages.length+' · '+title:(resultEligibleIndices.includes(activeExerciseIndex)?'Øving '+(resultEligibleIndices.indexOf(activeExerciseIndex)+1)+' av '+resultEligibleIndices.length:'Resultat')}</small></div><button type="button" className="gg-result-close" aria-label={manualEntry?'Tilbake til registrering utan å lagra':'Tilbake til økta utan å lagra'} onClick={()=>setFinishOpen(false)} title={manualEntry?'Tilbake til registrering':'Tilbake til økta'} disabled={saving}><X size={20}/></button></div>
          {personalFreeSplit&&<small role="status">Fellesmål: {confirmedChipperCount(splitTargets,timerSnapshot.chipper_confirmed_count)} av {splitTargets.length} stadfesta. Registrer berre det du sjølv gjorde.</small>}
          {personalSynkron&&<small role="status">Synkron · registrer berre ditt eige resultat. Partnaren lagrar sjølv.</small>}
          {personalYgig&&<small role="status">YGIG · registrer berre dine eigne rundar, reps og vekter.</small>}
          <div className="gg-result-progress" aria-label="Framdrift" hidden={dedicatedSamspel||singleScoreReview}>{source&&resultPages.length?resultPages.map((page,index)=><button type="button" key={page.id} className={(!resultSummary&&resultPageIndex===index?'current ':'')+(page.indices.every(i=>reviewedResults[items[i].key]||items[i].is_rest)?'reviewed ':'')+'gg-wod-tone-'+cardTone(resultCardParts.find(p=>p.id===page.id)||{format,warm:page.purpose==='prep'})} aria-label={'Del '+String.fromCharCode(65+index)+': '+page.title} aria-current={!resultSummary&&resultPageIndex===index?'step':undefined} onClick={()=>selectResult(page.indices[0])}><span>{page.title||'Del '+String.fromCharCode(65+index)}</span></button>):resultEligibleIndices.map((index,position)=>{const item=items[index];return <button type="button" key={item.key} className={(!resultSummary&&activeExerciseIndex===index?'current ': '')+(reviewedResults[item.key]?'reviewed':'')} aria-label={'Øving '+(position+1)+': '+item.exercise_name} aria-current={!resultSummary&&activeExerciseIndex===index?'step':undefined} onClick={()=>selectResult(index)}><span>{position+1}</span></button>})}</div>
          {error&&<div ref={resultAlertRef} tabIndex={-1} className="auth-error gg-result-error" role="alert"><strong>{resultSummary?'Kontroller registreringa':'Rett dette før du går vidare'}</strong><span>{error}</span></div>}
          <FlowEntryProvider key={String(resultSummary)+':'+activeExerciseIndex+':'+resultSetIndex+':'+flowDetailed}>
           <div ref={resultBodyRef} className="gg-result-body" onTouchStart={e=>{resultTouch.current=null;if(saving||e.touches.length!==1||e.target.closest('input,select,textarea,button'))return;const t=e.touches[0];resultTouch.current={x:t.clientX,y:t.clientY}}} onTouchCancel={()=>{resultTouch.current=null}} onTouchEnd={e=>{const start=resultTouch.current,t=e.changedTouches[0];resultTouch.current=null;if(!start||!t)return;const dx=t.clientX-start.x,dy=t.clientY-start.y;if(!dedicatedSamspel&&Math.abs(dx)>65&&Math.abs(dx)>Math.abs(dy)*1.7)moveResult(dx<0?1:-1)}}>
          {circuitTarget>0&&!flowDetailed&&<section className="gg-flow-score-load" aria-label="Rundar i For Time">
            <strong>Kor mange heile rundar fullførte du?</strong>
            <small>{timerSnapshot.laps?.length||0} registrerte rundetider · {circuitTarget} planlagde rundar</small>
            {circuitTarget<=10?<div className="gg-acta-height-presets" style={{display:'flex',flexWrap:'wrap',gap:6}}>
              {Array.from({length:circuitTarget+1},(_,n)=><button type="button" key={n} disabled={saving}
                aria-label={n+' av '+circuitTarget+' rundar'} aria-pressed={circuitCount===n}
                onClick={()=>{setScoreRounds(String(n));setError('')}}>{circuitCount===n?'✓ ':''}{n}</button>)}
            </div>:<FlowNumberInput floatingLabel="Fullførte rundar" field="scoreRounds" data-result-field="scoreRounds" type="number" inputMode="numeric" min="0" max={circuitTarget} step="1" value={scoreRounds||String(circuitCount??'')} onChange={e=>setScoreRounds(e.target.value)}/>}
            <small>{circuitCount==null?'Vel talet på rundar før lagring.':circuitCount===0?'Før berre det du faktisk gjorde som total.':circuitCount+' av '+circuitTarget+' rundar · '+(circuitCount===circuitTarget?'Fullført':'Delvis gjennomført')}</small>
          </section>}
          {buyInDistance&&(resultSummary||resultBlock?.id===resultPlanBlocks[0]?.id)&&buyInResultPanel}
          {(resultSummary||directResultSave||dedicatedSamspel)&&resultIssues.length>0&&<section className="gg-result-issues" aria-label="Felt som må rettast"><strong>Rett {resultIssues.length} felt før lagring</strong>{resultIssues.map((issue,index)=><button type="button" key={index} className="secondary-button" onClick={()=>correctResultIssue(issue)}><span><strong>{resultIssueLabel(issue)}</strong><small>{issue.message}</small></span><span>Rett <ChevronRight size={16}/></span></button>)}</section>}
          {sessionSamspel&&!samspelPairedEmom(sessionSamspel)&&!samspelChipper(sessionSamspel)&&!samspelStrength(sessionSamspel)&&<section className="gg-samspel-result" aria-label="Felles Samspel-resultat"><strong>{dedicatedSamspel?'Faktiske utøvarbidrag':'Felles resultat · arbeidsstasjonar'}</strong>{samspelRelay(sessionSamspel)?<small>{samspelRoundInstruction(sessionSamspel)} Laget sitt resultat er summen av fullførte rundar; ekstra reps blir ikkje summerte.</small>:samspelRecovery(sessionSamspel)?<small>{samspelRoundInstruction(sessionSamspel)}</small>:samspelDouble(sessionSamspel)?<small>{samspelRoundInstruction(sessionSamspel)} Registrer faktisk fullførte intervall per spor. Ingen felles skår.</small>:samspelMixed(sessionSamspel)?<><small>Registrer utførte reps eller avlesing per stasjon. Ikkje summer ulike stasjonar.</small>{samspelStationRows(sessionSamspel).map(row=><label key={row.slot}>{row.label} · {row.metric==='distance'?'meter':row.metric==='reps'?'reps':'kaloriar'}<FlowNumberInput field="station-result" data-result-field={'samspel-station-'+row.slot} type="number" min="0" step={row.metric==='reps'?'1':'0.1'} value={participantScores['station-'+row.slot]?.erg??''} onChange={e=>updateParticipantScore('station-'+row.slot,'erg',e.target.value)} placeholder="–"/></label>)}</>:<><label>{sessionSamspel.metric==='distance'?'Samla distanse (m)':'Samla kaloriar'}<FlowNumberInput type="number" min="0" step="1" inputMode="numeric" data-result-field={sessionSamspel.metric==='distance'?'scoreDistance':'scoreCalories'} value={sessionSamspel.metric==='distance'?scoreDistance:scoreCalories} onChange={e=>{if(sessionSamspel.metric==='distance'){setScoreDistance(e.target.value);setScoreUnit('m')}else setScoreCalories(e.target.value)}} placeholder={samspelErgSlots(sessionSamspel)>1?'Summer alle maskinene':'Les av maskina'}/></label><small>Samla for heile laget.{samspelErgSlots(sessionSamspel)>1?' Summer berre avlesingane frå dei '+samspelErgSlots(sessionSamspel)+' like maskinene.':''} {samspelQuality(sessionSamspel)?'Ingen AMRAP-skår.':samspelEmom(sessionSamspel)?'Registrer fullførte EMOM-intervall per utøvar, ikkje rundar. Økta er berre stadfesta fullført når alle har registrert alle sine planlagde intervall.':'Rundar og ekstra reps blir registrerte separat.'} {samspelRoundInstruction(sessionSamspel)}</small></>}{sessionSamspel.individual_scores&&<details open={samspelRelay(sessionSamspel)||samspelNoncompetitive(sessionSamspel)||samspelDouble(sessionSamspel)||resultSummary||undefined}><summary>{samspelRelay(sessionSamspel)?'Faktiske rundar og reps per utøvar':samspelNoncompetitive(sessionSamspel)?'Kvalitetsarbeid per utøvar':'Resultat per utøvar (valfritt)'}</summary><small>Plassnummer frå timeren. Tomt felt betyr ikkje registrert. Ingen individuelle PR-ar vert oppretta.</small>{samspelParticipantRows(sessionSamspel,participantScores).map(row=><fieldset key={row.slot} disabled={saving} style={{minWidth:0,margin:'8px 0',padding:8}}><legend>Utøvar {row.slot}</legend><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(85px,1fr))',gap:6}}>{samspelNoncompetitive(sessionSamspel)&&<label>Kvalitetsarbeid<select data-result-field={'samspel-'+row.slot+'-quality'} value={row.quality} onChange={e=>updateParticipantScore(row.slot,'quality',e.target.value)}><option value="">Vel status</option><option value="done">Utført</option><option value="partial">Delvis utført</option><option value="skipped">Ikkje utført</option></select></label>}{(samspelRelay(sessionSamspel)?[['rounds','Fullførte rundar'],['reps','Ekstra reps']]:samspelDouble(sessionSamspel)?[['trackA','Spor A · '+sessionSamspel.tracks[0]],['trackB','Spor B · '+sessionSamspel.tracks[1]]].filter(([field])=>doubleEmomOpportunity(sessionSamspel,row.slot,manualEntry?undefined:Number(timerSnapshot.elapsed)||0)[field==='trackA'?0:1]>0):samspelRecovery(sessionSamspel)?[]:samspelQuality(sessionSamspel)?[['erg','Meter (valfritt)']]:samspelEmom(sessionSamspel)?[['intervals','Fullførte EMOM-intervall'],['erg',sessionSamspel.metric==='distance'?'Meter':'Kaloriar']]:[['rounds','Rundar'],['reps','Ekstra reps'],['erg',sessionSamspel.metric==='distance'?'Meter':'Kaloriar']]).filter(([field])=>field!=='erg'||!samspelMixed(sessionSamspel)).map(([field,label])=><label key={field}>{label}<FlowNumberInput field={'samspel-'+field} data-result-field={'samspel-'+row.slot+'-'+field} aria-label={'Utøvar '+row.slot+' · '+label} type="number" min="0" step={field==='erg'?'0.1':'1'} inputMode={field==='erg'?'decimal':'numeric'} value={row[field]} onChange={e=>updateParticipantScore(row.slot,field,e.target.value)} placeholder="–"/></label>)}</div></fieldset>)}</details>}</section>}
          {source&&!dedicatedSamspel&&!resultSummary&&<div className="gg-flow-level"><div className="gg-flow-level-buttons" role="group" aria-label="Faktisk doseringsnivå">{ACTIVE_WOD_LEVELS.map(level=><button type="button" key={level.id} className={wodLevel===level.id?'selected':''} aria-pressed={wodLevel===level.id} onClick={()=>{chooseResultLevel(level.id)}}>{level.label}</button>)}</div></div>}
          {source&&!manualEntry&&!dedicatedSamspel&&!resultSummary&&doseProfile(doseVariant)==='common'&&resultEligibleIndices.some(index=>{const plan=resultPlan(items[index],wodLevel);return [...(plan?.loads||[]),...(plan?.heights||[])].some(v=>v.id!=='common')})&&<div className="gg-flow-level-buttons" role="group" aria-label="Doseringsprofil for førehandsutfylling">{[['men','M-profil'],['women','K-profil']].map(([id,label])=><button type="button" key={id} className={resultDoseChoice===id?'selected':''} aria-pressed={resultDoseChoice===id} onClick={()=>chooseReviewProfile(id)}>{label}</button>)}</div>}
          {samspelPairedEmom(sessionSamspel)?<section className="gg-samspel-result" aria-label="YGIG EMOM – individuelle bidrag"><strong>Faktisk resultat per utøvar</strong><small>Vel planlagde tal berre dersom dei stemmer med det de gjorde. Ved ulik vekt mellom intervalla, lat kg stå tomt.</small>{samspelParticipantRows(sessionSamspel,participantScores).map(row=><details key={row.slot} open={row.slot===1?true:undefined}><summary>Utøvar {row.slot}</summary><div className="gg-flow-level-buttons" role="group" aria-label={'Dosering P'+row.slot}>{ACTIVE_WOD_LEVELS.map(level=><button type="button" key={level.id} aria-pressed={(row.level||wodLevel)===level.id} className={(row.level||wodLevel)===level.id?'selected':''} onClick={()=>updateParticipantScore(row.slot,'level',level.id)}>{level.label}</button>)}</div>{row.paired.map((value,i)=>{const max=pairedEmomOpportunity(sessionSamspel,i,row.slot,manualEntry?undefined:Number(timerSnapshot.elapsed)||0),item=items[i],level=row.level||wodLevel,plan=resultPlan(item,level),completed=pairedEmomOpportunity(sessionSamspel,i,row.slot,manualEntry?undefined:Math.floor((Number(timerSnapshot.elapsed)||0)/sessionSamspel.switch_seconds)*sessionSamspel.switch_seconds);if(max===0&&!Object.values(value).some(entered))return <small key={i} className="gg-paired-not-reached">{sessionSamspel.tracks[i]} · Ikkje nådd</small>;return <fieldset key={i} disabled={saving} style={{minWidth:0,margin:'6px 0',padding:8}}><legend>{sessionSamspel.tracks[i]} · {max} moglege intervall</legend><div className="gg-paired-result-row">{[['intervals','Intervall','paired-'+i],['reps','Totale reps','paired-reps-'+i],...(item?.uses_load?[['kg','Same kg','paired-kg-'+i]]:[])].map(([field,label,key])=><label key={key}>{label}<FlowNumberInput data-result-field={'samspel-'+row.slot+'-'+key} aria-label={'P'+row.slot+' · '+sessionSamspel.tracks[i]+' · '+label} type="number" min="0" max={field==='intervals'?max:undefined} step={field==='kg'?'any':'1'} inputMode={field==='kg'?'decimal':'numeric'} value={value[field]} onChange={e=>updateParticipantScore(row.slot,key,e.target.value)} placeholder="–"/></label>)}</div>{completed>0&&plan?.values.reps&&<button type="button" className="text-button" onClick={()=>{if(!row.level&&ACTIVE_WOD_LEVELS.some(x=>x.id===level))updateParticipantScore(row.slot,'level',level);if(!entered(value.intervals))updateParticipantScore(row.slot,'paired-'+i,String(completed));if(!entered(value.reps))updateParticipantScore(row.slot,'paired-reps-'+i,String((entered(value.intervals)?Number(value.intervals):completed)*Number(plan.values.reps)))}}>Hent plan · {plan.values.reps} reps/intervall</button>}{item?.uses_load&&plan?.loads.map(load=><button type="button" className="text-button" key={load.id} onClick={()=>{if(!entered(value.kg))updateParticipantScore(row.slot,'paired-kg-'+i,load.value)}}>{load.label}</button>)}</fieldset>})}</details>)}{manualEntry&&<label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} onChange={e=>setWorkoutDate(e.target.value)}/></label>}<small>Resultat er lagdata med separate plassnummer, ikkje personlege PR-ar.</small></section>:samspelChipper(sessionSamspel)?<section className="gg-samspel-result" aria-label="Team Chipper – individuelle bidrag"><strong>Felles arbeidsmål</strong>{sessionSamspel.team_totals_only?<><small>Registrer samla arbeid, ikkje bidrag per person.</small><button type="button" className="primary-button" onClick={()=>updateParticipantScore('shared','totals',Object.fromEntries(sessionSamspel.targets.map((t,i)=>[i,String(t.target_reps)])))}>Alle mål ferdige</button>{sessionSamspel.targets.map((t,i)=><label key={i}>{t.exercise_name} · {t.target_reps} {chipperUnit(t)}{!manualEntry&&timerSnapshot.chipper_splits?.find(s=>s.index===i)?.duration_seconds!=null&&<small>Timer · {clock(timerSnapshot.chipper_splits.find(s=>s.index===i).duration_seconds)}</small>}<FlowNumberInput data-result-field={'chipper-total-'+i} type="number" min="0" max={t.target_reps} step="1" inputMode="numeric" value={participantScores.shared?.totals?.[i]??(!manualEntry?(chipperConfirmedTotals(sessionSamspel,timerSnapshot)[i]??(timerSnapshot.chipper_all_goals_confirmed?String(t.target_reps):'')):'')} onChange={e=>updateParticipantScore('shared','totals',{...participantScores.shared?.totals,[i]:e.target.value})} placeholder="–"/></label>)}</>:<><small>Oppgi faktiske reps for kvar utøvar, også 0. Summen skal ikkje overstiga målet. Delvis gjennomført kan lagrast.</small>{sessionSamspel.targets.map((target,i)=><fieldset key={i} disabled={saving} style={{minWidth:0,margin:'6px 0',padding:8}}><legend>{target.exercise_name} · {target.target_reps} reps</legend><div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(85px,1fr))',gap:8}}>{samspelParticipantRows(sessionSamspel,participantScores).map(row=><label key={row.slot}>Utøvar {row.slot}<FlowNumberInput field="reps" data-result-field={'samspel-'+row.slot+'-chipper-'+i} aria-label={target.exercise_name+' · Utøvar '+row.slot} type="number" inputMode="numeric" min="0" max={target.target_reps} step="1" value={row.chipper[i]} onChange={e=>updateParticipantScore(row.slot,'chipper-'+i,e.target.value)} placeholder="–"/></label>)}</div><small>Registrert {samspelParticipantRows(sessionSamspel,participantScores).reduce((sum,row)=>sum+(Number(row.chipper[i])||0),0)} / {target.target_reps}</small></fieldset>)}</>}<label>Faktisk tid<FlowNumberInput kind="time" data-result-field="scoreTime" value={scoreTime} onChange={e=>setScoreTime(e.target.value)} placeholder={timerSnapshot.elapsed?clock(timerSnapshot.elapsed):'mm:ss'}/></label>{manualEntry&&<label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} onChange={e=>setWorkoutDate(e.target.value)}/></label>}<label>Notat<textarea value={note} onChange={e=>setNote(e.target.value)} rows="2"/></label><small>Fullføring krev alle øvingsmåla og faktisk tid. Ingen personlege PR-ar frå lagresultatet.</small></section>:samspelStrength(sessionSamspel)?<section className="gg-samspel-result" aria-label="Iron Twins – individuelle styrkesett"><strong>{sessionSamspel.exercise_name} · {sessionSamspel.planned_sets} sett per utøvar</strong><small>Registrer berre det de faktisk gjorde. 0 reps = mislukka forsøk. Tomt sett = ikkje registrert. Plassnummer, ikkje personlege rekordar.</small>{samspelParticipantRows(sessionSamspel,participantScores).map(row=><details key={row.slot} open={row.slot===1?true:undefined}><summary>Utøvar {row.slot}</summary>{row.sets.map((set,i)=><fieldset key={i} disabled={saving} style={{minWidth:0,margin:'6px 0',padding:8}}><legend>Sett {i+1}</legend><div className="engine-fields three">{[['reps','Reps',set.reps],['load','Kg',set.load_kg],['rir','RIR (valfritt)',set.rir]].map(([field,label,value])=><label key={field}>{label}<FlowNumberInput field={field==='load'?'load_kg':field} data-result-field={'samspel-'+row.slot+'-'+field+'-'+i} aria-label={'Utøvar '+row.slot+' · sett '+(i+1)+' · '+label} type="number" min={field==='rir'?-1:0} max={field==='rir'?10:undefined} step={field==='load'?'any':'1'} inputMode={field==='load'?'decimal':'numeric'} value={value} onChange={e=>updateParticipantScore(row.slot,field+'-'+i,e.target.value)} placeholder="–"/></label>)}</div></fieldset>)}</details>)}{manualEntry&&<label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} onChange={e=>setWorkoutDate(e.target.value)}/></label>}<label>Notat<textarea value={note} onChange={e=>setNote(e.target.value)} rows="2"/></label><small>Resultat blir lagra i denne lagøkta, ikkje fordelte til medlemskontoar.</small></section>:!resultSummary&&resultBlock?.samspel?<section className="gg-samspel-result"><strong>{resultGroup?.title} · {samspelTemplateName(resultBlock.samspel)}</strong><small>Utøvarbidraga blir registrerte på samla resultatkontroll. Ingen individuelle sett skal registrerast for denne delen.</small><button type="button" className="secondary-button" onClick={()=>setResultSummary(true)}>Gå til resultatkontroll</button></section>:dedicatedSamspel?<section className="workout-finish-results"><small>Lagresultat · {manualEntry?'etterregistrert':clock(timerSnapshot.elapsed)}</small>{manualEntry&&<label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} onChange={e=>setWorkoutDate(e.target.value)}/></label>}<label>Notat<textarea value={note} onChange={e=>setNote(e.target.value)} rows="2" placeholder="Valfritt"/></label></section>:!resultSummary&&resultItem?<section className="workout-result-entry">
            <details className="gg-result-jump" hidden={flowGrid||flowCompact}><summary>Alle øvingar · {reviewedCount} av {resultEligibleIndices.length} gjennomgått <ChevronDown size={16}/></summary>
              <div className="workout-result-tabs" role="tablist" aria-label="Vel øving for resultat">{items.map((item,index)=>resultEligibleIndices.includes(index)&&<button type="button" key={item.key} role="tab" aria-selected={activeExerciseIndex===index} className={activeExerciseIndex===index?'selected':''} title={item.exercise_name||'Øving '+(index+1)} onClick={()=>selectResult(index)}>{index+1}. {item.exercise_name||'Øving'} {reviewedResults[item.key]?'✓':''}</button>)}</div>
            </details>
            {flowGrid?<div className="gg-flow-grid" aria-label="Alle sett i denne delen">
 
 {resultGroupIndices.map(index=>{const item=items[index],complex=item.is_complex&&item.complex_family==='custom',hold=exerciseRecordType(item.exercise_name,item.sets)==='hold',columns=[...(complex?[]:!hold?[['reps','Reps','numeric','1']]:[['time_seconds','Sek','numeric','1']]),...(item.uses_load?[['load_kg',workingImplementCount(item,wodLevel)===2?'kg/hand':'kg','decimal','any']]:[]),...(item.uses_height?[['height_cm','cm','numeric','1']]:[])];return <article key={item.key} className="gg-flow-grid-exercise" data-flow-item={index}>
  <div className="gg-flow-grid-name">{(resultGroupIndices.length>1||!String(resultGroup.title).includes(item.exercise_name))&&<strong><ExerciseMark exercise={item} size={30}/> {item.exercise_name}</strong>}{item.prescription_label&&<small className="gg-flow-info">Planlagt: {item.prescription_label}</small>}</div>
  {item.is_rest?<small>Pause · inga registrering nødvendig</small>:isErgExercise(item)?<div className="gg-flow-grid-erg"><label>Resultat<FlowNumberInput field="rowValue" data-result-field="rowValue" type="number" inputMode="decimal" min="0" step="any" value={item.rowValue??''} onChange={e=>updateExercise(item.key,{rowValue:e.target.value})} placeholder="–"/></label><GarageSelect label="Eining" value={item.rowUnit||'m'} options={RESULT_UNITS} onChange={value=>updateExercise(item.key,{rowUnit:value})}/><ErgRecordFields item={item} onChange={patch=>updateExercise(item.key,patch)}/></div>:<>
  {(()=>{const plan=resultPlan(item,wodLevel),count=planCount(item);if(variableAmrapRow(item)||personalFreeSplit||isOwnSplitItem(item)||!plan||count<=0||complex)return null;return <div className="gg-result-plan-actions"><button type="button" className="text-button" onClick={()=>useResultPlan(item)}>Hent plan</button>{[...plan.loads,...(plan.heights||[])].filter(load=>load.id!=='common').map(load=><button type="button" className="text-button" key={load.id+load.label} onClick={()=>useResultPlan(item,load.id)}>{load.label}</button>)}</div>})()}
  <div className={"gg-flow-grid-table"+(complex?" gg-flow-complex-table":"")} style={{'--result-columns':columns.length}}>
    <div className="gg-flow-grid-row gg-flow-grid-labels"><span>{isEmomFormat(resultBlock?.format)?'Nr.':'Sett'}</span>{columns.map(([field,label])=><span key={field}>{label}</span>)}<span>{complex?'Gjennomføring':'Utført'}</span></div>
    {(item.sets?.length?item.sets:[emptyFlowSet()]).map((set,setIndex)=><div className="gg-flow-grid-row" key={setIndex} data-flow-set={setIndex}><strong>{setIndex+1}</strong>{columns.map(([field,label,keyboard,step])=>{const issue=resultIssues.find(i=>i.itemIndex===index&&i.setIndex===setIndex&&i.field===field);return <FlowNumberInput key={field} floatingLabel={label} field={field} data-result-field={field} type="number" inputMode={keyboard} min={field==='height_cm'?1:0} step={step} aria-label={item.exercise_name+' · sett '+(setIndex+1)+' · '+label} aria-invalid={Boolean(issue)} value={set[field]??''} disabled={set.flow_status==='done'} onChange={e=>updateSet(item.key,setIndex,{[field]:e.target.value})} placeholder="–" />})}{complex?<div className="gg-flow-complex-status" role="group" aria-label={item.exercise_name+' · sett '+(setIndex+1)+' gjennomføring'}>{[{id:'complete',label:'Fullført',symbol:'✓'},{id:'partial',label:'Delvis',symbol:'−'},{id:'failed',label:'Mislukka',symbol:'×'}].map(s=><button type="button" key={s.id} data-status={s.id} data-result-field="complex_status" aria-label={s.label+' · sett '+(setIndex+1)} title={s.label} aria-pressed={set.complex_status===s.id} onClick={()=>changeComplexStatus(item,setIndex,s.id)}>{s.symbol}</button>)}</div>:<button type="button" className={'gg-flow-grid-done'+(set.flow_status==='done'?' is-done':'')} aria-label={item.exercise_name+' sett '+(setIndex+1)+' berre utført'} aria-pressed={set.flow_status==='done'} onClick={()=>markGridSet(item,setIndex)}><CheckCircle2 size={20}/></button>}</div>)}
  </div>
  {complex&&<small className="gg-flow-complex-caption">✓ Fullført · − Delvis · × Mislukka{complexResultSummary(item).best_load_kg!=null?' · Beste '+complexResultSummary(item).best_load_kg+' kg':''}</small>}
   <div className="gg-flow-grid-tools">{!hold&&!complex&&item.sets.length>1&&canCopyFirstResultReps(item.sets)&&<button type="button" className="secondary-button" disabled={saving} onClick={()=>copyGridReps(item)} aria-label="Kopier repetisjonane frå sett 1 til tomme felt">Fyll tomme reps</button>}{item.uses_load&&item.sets.length>1&&<button type="button" className="secondary-button" disabled={saving||!canCopyFirstResultWeight(item.sets)} onClick={()=>copyGridWeight(item)} aria-label="Kopier vekta frå sett 1 til tomme felt">Fyll tomme kg</button>}<button type="button" className="secondary-button" disabled={saving} onClick={()=>addSet(item.key)}><Plus size={15}/> Sett</button><button type="button" className="text-button" disabled={saving} onClick={()=>{setActiveExerciseIndex(index);setResultSetIndex(0);setFlowDetailed(true)}}>Detaljar</button></div>
  </>}
 </article>})}
 <small className="gg-flow-grid-hint">{resultGroupIndices.some(index=>!(items[index].is_complex&&items[index].complex_family==='custom'))?'Haka betyr berre utført, utan måleresultat.':'Tomme sett blir ikkje registrerte.'}</small>
 </div>:flowCompact?<div className="gg-flow-part"><details className="gg-flow-info"><summary>Øvingar og opplegg</summary><div className="gg-flow-prescribed">{resultGroupIndices.map(index=>{const actual=items[index],part=resultCardParts.find(p=>p.id===resultGroup.id),candidate=part?.items?.[resultGroupIndices.indexOf(index)],prescribed=candidate?.exercise_name===actual.exercise_name?candidate:null;return <div key={actual.key}><strong><ExerciseMark exercise={actual} size={28}/> {actual.exercise_name}</strong>{prescribed&&<small>{cardDose(prescribed,wodLevel||'rx',true)}</small>}</div>})}</div></details>{flowRecorded.find(part=>part.id===resultGroup.id)&&<small role="status">Registrert: {flowRecorded.find(part=>part.id===resultGroup.id).status==='done'?'Utført':flowRecorded.find(part=>part.id===resultGroup.id).status==='partial'?'Delvis':'Ikkje utført'}</small>}{simpleEmom&&<section className="gg-flow-score-load"><strong>Fullførte EMOM-sett</strong><small>Kontroller reps og før felles arbeidsvekt for kvar øving. Bruk detaljar dersom vekta eller repetisjonane varierte.</small>{resultGroupIndices.map(index=>{const item=items[index],count=planCount(item);if(item.is_rest||isErgExercise(item)||count<=0)return null;return <div key={item.key} className="gg-flow-score-load-row" data-flow-item={index} data-flow-set={0}><span>{item.exercise_name} · {count} sett</span>{item.uses_load&&<div className="gg-flow-compact-measure"><FlowNumberInput floatingLabel="kg · alle sett" field="load_kg" data-result-field="load_kg" type="number" inputMode="decimal" min="0" step="any" aria-label={item.exercise_name+' kg på alle fullførte sett'} value={item.sets[0]?.load_kg??''} onChange={e=>setEmomWorkingWeight(item,e.target.value)} placeholder="–"/></div>}<button type="button" className="secondary-button" onClick={()=>useResultPlan(item)}>Før planlagde reps</button></div>})}</section>}{simpleInterval&&<section className="gg-flow-score-load"><strong>Arbeidsvekt og repetisjonar</strong><small>Valfritt. Før arbeidsvekta direkte; opna detaljar for reps per intervall.</small>{resultGroupIndices.map(index=>{const item=items[index];if(item.is_rest||isErgExercise(item))return null;return <div key={item.key} className="gg-flow-score-load-row" data-flow-item={index} data-flow-set={0}><span>{item.exercise_name}</span>{item.uses_load&&<div className="gg-flow-compact-weight"><small>{uniformWorkingWeight(item)?'Alle sett':'Første sett · ulike vekter i detaljar'}</small><span className="gg-quick-weight"><FlowNumberInput floatingLabel="Vekt (kg)" field="load_kg" data-result-field="load_kg" type="number" inputMode="decimal" min="0" step="any" aria-label={item.exercise_name+' arbeidsvekt kg'} value={item.sets?.[0]?.load_kg??''} onChange={e=>setCompactWorkingWeight(item,e.target.value)} placeholder="–"/><span className="gg-quick-weight-steps">{[-5,-2.5,2.5,5].map(delta=><button key={delta} type="button" disabled={saving||!entered(item.sets?.[0]?.load_kg)||Number(item.sets[0].load_kg)+delta<0} aria-label={item.exercise_name+" endra vekt "+(delta>0?"+":"")+delta+" kg"} onClick={()=>setCompactWorkingWeight(item,String(Math.round((Number(item.sets[0].load_kg)+delta)*100)/100))}>{delta>0?"+":""}{delta.toLocaleString("nn-NO")}</button>)}</span></span></div>}</div>})}<details><summary>Repetisjonar per arbeidsintervall (valfritt)</summary>{resultGroupIndices.map((index,pos)=>{const item=items[index];if(item.is_rest||isErgExercise(item))return null;const planned=Math.max(1,Number(resultBlock?.rounds)||1),live=timerSnapshot.block_summary?.find(b=>b.id===resultGroup.id),count=manualEntry?planned:Math.min(planned,Math.max(0,Math.floor(Number(live?.roundsCompleted??timerSnapshot.roundsCompleted)||0))+((live?.completed||timerSnapshot.phase==='FERDIG')?0:1));return <div key={item.key}><strong>{item.exercise_name}</strong>{Array.from({length:count},(_,i)=><label key={i}>Intervall {i+1}<FlowNumberInput field="reps" data-result-field="reps" type="number" inputMode="numeric" min="0" step="1" value={item.sets[i]?.reps??''} onChange={e=>{const value=e.target.value;setItems(rows=>rows.map(row=>{if(row.key!==item.key)return row;const sets=[...row.sets];while(sets.length<=i)sets.push(emptyFlowSet());sets[i]=editPlannedSet(sets[i],{reps:value});return {...row,sets}}));setReviewedResults(old=>({...old,[item.key]:false}))}} placeholder="–"/></label>)}</div>})}</details></section>}{resultGroup.reporting==='done'?<div className="gg-flow-completion"><button type="button" className="primary-button" onClick={()=>markFlowGroup('done',simpleInterval||simpleEmom)}><CheckCircle2 size={18}/> Utført</button><button type="button" className="secondary-button" onClick={()=>markFlowGroup('partial',simpleInterval||simpleEmom)}>Delvis</button><button type="button" className="secondary-button" onClick={()=>markFlowGroup('skipped')}>Ikkje utført</button></div>:<>{(()=>{const b=resultBlock||{},root=format!==COMPOSITE_FORMAT,mode=b.combinationMode||b.combination_mode||flowSchema.combination_mode,amrap=b.format==='AMRAP'||['Couplet','Triplet'].includes(b.format)&&mode==='AMRAP',steps=['Death By','Ladder'].includes(b.format),timed=['For Time','Chipper','Ladder'].includes(b.format)||['Couplet','Triplet'].includes(b.format)&&mode==='For Time',definition=blockScoreDefinition(b.scoreMode),v=blockScores[b.id]||{},live=timerSnapshot.block_summary?.find(x=>x.id===b.id),change=patch=>setBlockScores(old=>({...old,[b.id]:{...old[b.id],...patch}}));if(root&&rowMaxScore)return rowMaxField;if(!root&&definition.value!=='auto'&&!['none','completion','load'].includes(definition.value))return <label>{definition.label} ({definition.unit})<FlowNumberInput type="number" inputMode="decimal" min="0" step="any" data-result-field="primary" value={v.primary??''} onChange={e=>change({primary:e.target.value})}/></label>;return <>{(amrap||steps||!root&&isRoundForTime(b))&&<div className="gg-composite-score-fields"><label>{steps?'Fullførte trinn / rundar':'Fullførte rundar'}<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field={root?'scoreRounds':'rounds'} value={root?scoreRounds:v.rounds??(live?String(live.roundsCompleted??0):'')} onChange={e=>root?setScoreRounds(e.target.value):change({rounds:e.target.value})}/></label>{(amrap||!root&&isRoundForTime(b))&&<label>Ekstra reps<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field={root?'scoreReps':'extraReps'} value={root?scoreReps:v.extraReps??(live?String(live.extra_reps??0):'')} onChange={e=>root?setScoreReps(e.target.value):change({extraReps:e.target.value})}/></label>}</div>}{amrap&&amrapReview(b,root?scoreRounds:v.rounds??live?.roundsCompleted,root?scoreReps:v.extraReps??live?.extra_reps)}{!root&&(amrap||isRoundForTime(b))&&!resultGroupIndices.some(i=>variableAmrapRow(items[i]))&&fixedRoundDose(resultGroupIndices.map(i=>items[i]),wodLevel)&&<div className="gg-flow-score-load">{isPartnerFreeSplit(resultPlanBlocks.find(p=>p.id===b.id))&&<small>Rundeskår og ekstra reps er laget sine. Stadfest 50 % berre dersom de delte kvar øving likt; elles før eigne faktiske reps i Detaljar.</small>}{!v.fixedRoundDraft&&canUseCommonRoundWeight(resultGroupIndices.map(i=>items[i]),wodLevel)&&<><FlowNumberInput floatingLabel="Arbeidsvekt (kg)" field="load_kg" data-result-field="workingKg" type="number" inputMode="decimal" min="0" max="1000" step="any" value={v.workingKg??''} onChange={e=>change({workingKg:e.target.value})} placeholder="Valfritt"/><small>Felles grunnvekt. Juster avvik i settabellen etterpå.</small></>}<button type="button" className="secondary-button" disabled={saving} onClick={()=>applyFixedRoundResults(b,v.rounds??live?.roundsCompleted??0,v.extraReps??live?.extra_reps??0)}>{isPartnerFreeSplit(resultPlanBlocks.find(p=>p.id===b.id))?'Stadfest mine 50 %':v.fixedRoundDraft?'Oppdater frå rundar':'Fyll sett frå rundar'}</button>{v.fixedRoundDraft&&canUseCommonRoundWeight(resultGroupIndices.map(i=>items[i]),wodLevel)&&<details className="gg-acta-round-table"><summary>Alle sett · {resultGroupIndices.reduce((n,i)=>n+(items[i].sets||[]).length,0)} <small>Juster reps og kg</small></summary>{resultGroupIndices.map(index=>{const item=items[index];return <div className="gg-acta-round-movement" key={item.key}><strong>{item.exercise_name}</strong><table aria-label={item.exercise_name+' sett'}><thead><tr><th scope="col">Sett</th><th scope="col">Reps</th><th scope="col">Kg</th></tr></thead><tbody>{(item.sets||[]).map((set,i)=><tr key={i} data-flow-item={index} data-flow-set={i}><th scope="row">{i+1}</th>{[['reps','Reps','numeric','1'],['load_kg','Kg','decimal','any']].map(([field,label,keyboard,step])=><td key={field}><FlowNumberInput type="number" field={field} data-result-field={field} inputMode={keyboard} step={step} min="0" aria-label={item.exercise_name+' · sett '+(i+1)+' · '+label} value={set[field]??''} onChange={e=>updateSet(item.key,i,{[field]:e.target.value})} disabled={saving} placeholder="–"/></td>)}</tr>)}</tbody></table></div>})}</details>}</div>}{timed&&<><label>{live?.completed===false?'Registrert tid (mm:ss)':'Sluttid (mm:ss)'}<FlowNumberInput kind="time" data-result-field={root?'scoreTime':'time'} value={root?scoreTime:v.time??(live?clock(Number(live.elapsed)||0):'')} onChange={e=>root?setScoreTime(e.target.value):change({time:e.target.value})} placeholder="mm:ss"/></label>{manualEntry&&<label><input type="checkbox" checked={root?manualCompleted:v.completed===true} onChange={e=>root?setManualCompleted(e.target.checked):change({completed:e.target.checked})}/> Fullført etter oppsettet</label>}</>}{!amrap&&!steps&&!timed&&<p>Bruk detaljregistrering eller hovudresultat i oppsummeringa.</p>}</>})()}{!rowMaxScore&&!sharedPartnerBuyIn&&!blockScores[resultBlock?.id]?.fixedRoundDraft?scoreMeasurements():<>{!(blockScores[resultBlock?.id]?.fixedRoundDraft&&canUseCommonRoundWeight(resultGroupIndices.map(i=>items[i]),wodLevel))&&resultGroupIndices.some(index=>{const item=items[index];return !item.is_rest&&!isErgExercise(item)&&!(item.is_complex&&item.complex_family==='custom')&&(item.uses_load||item.uses_height)})&&<details className="gg-flow-score-load"><summary>Vekt og høgd (valfritt)</summary><small>Ingen reps blir lagde til automatisk.</small>{resultGroupIndices.map(index=>{const item=items[index];if(item.is_rest||isErgExercise(item)||item.is_complex&&item.complex_family==='custom'||(!item.uses_load&&!item.uses_height))return null;const measured=item.sets?.[0],heightHint=prescribedHeightLabel(item.prescription_levels?.[wodLevel],resultDoseChoice);return <div key={item.key} className="gg-flow-score-load-row" data-flow-item={index} data-flow-set={0}><span>{item.exercise_name}</span>{item.uses_load&&<div className="gg-flow-compact-weight"><small>{uniformWorkingWeight(item)?'Alle sett':'Første sett · ulike vekter i detaljar'}</small><span className="gg-quick-weight"><FlowNumberInput floatingLabel="Vekt (kg)" field="load_kg" data-result-field="load_kg" type="number" inputMode="decimal" min="0" step="any" aria-label={item.exercise_name+' arbeidsvekt kg'} value={item.sets?.[0]?.load_kg??''} onChange={e=>setCompactWorkingWeight(item,e.target.value)} placeholder="–"/><span className="gg-quick-weight-steps">{[-5,-2.5,2.5,5].map(delta=><button key={delta} type="button" disabled={saving||!entered(item.sets?.[0]?.load_kg)||Number(item.sets[0].load_kg)+delta<0} aria-label={item.exercise_name+" endra vekt "+(delta>0?"+":"")+delta+" kg"} onClick={()=>setCompactWorkingWeight(item,String(Math.round((Number(item.sets[0].load_kg)+delta)*100)/100))}>{delta>0?"+":""}{delta.toLocaleString("nn-NO")}</button>)}</span></span></div>}{item.uses_height&&<div className="gg-flow-compact-measure"><FlowNumberInput field="height_cm" floatingLabel="Høgd (cm)" data-result-field="height_cm" type="number" inputMode="numeric" min="1" step="1" aria-label={item.exercise_name+' høgd cm'} value={measured?.height_cm??''} onChange={e=>updateSet(item.key,0,{height_cm:e.target.value})} placeholder="–"/></div>}{item.uses_height&&<div className="gg-acta-height-presets" role="group" aria-label={item.exercise_name+" bokshøgd"}>{BOX_HEIGHT_PRESETS.map(cm=><button type="button" key={cm} aria-pressed={Number(measured?.height_cm)===cm} onClick={()=>updateSet(item.key,0,{height_cm:String(cm)})}>{cm} cm</button>)}</div>}{item.uses_height&&heightHint&&!measured?.height_cm&&<small className="gg-acta-suggested">Planlagt: {heightHint}</small>}{measured?.planned_fields?.some(f=>["height_cm","load_kg"].includes(f))&&<small className="gg-acta-suggested">Frå WOD · kontroller faktisk verdi</small>}</div>})}</details>}{!rowMaxScore&&resultGroupIndices.some(i=>isErgExercise(items[i]))&&<section className="gg-acta-erg"><strong>Maskinresultat (valfritt)</strong>{resultGroupIndices.filter(i=>isErgExercise(items[i])).map(i=>{const item=items[i];return <div key={item.key} className="gg-acta-erg-row"><span>{item.exercise_name}</span><FlowNumberInput aria-label={item.exercise_name+" resultat"} type="number" inputMode="decimal" min="0" step="any" value={item.rowValue??''} onChange={e=>updateExercise(item.key,{rowValue:e.target.value})} placeholder="–"/><GarageSelect label={item.exercise_name+" eining"} value={item.rowUnit||"m"} options={RESULT_UNITS} onChange={value=>updateExercise(item.key,{rowUnit:value})}/><ErgRecordFields item={item} onChange={patch=>updateExercise(item.key,patch)}/></div>})}</section>}</>}</>}<details className="gg-acta-details"><summary>Juster øvingsresultat</summary>{resultGroupIndices.filter(index=>!items[index].is_rest).map(index=><button type="button" key={items[index].key} onClick={()=>openResultDetail(index)}><ExerciseMark exercise={items[index]} size={25}/><span>{items[index].exercise_name}</span><ChevronRight size={17}/></button>)}</details>{directResultSave&&<><details className="gg-acta-details"><summary>{note?'Treningsnotat · lagt til':'Legg til treningsnotat'}</summary><label>Notat<textarea value={note} onChange={e=>setNote(e.target.value)} rows="2" placeholder="Kommentar eller dagsform …"/></label></details>{items.some(item=>item.prescribed_sets_prefilled)&&<small className="workout-finish-help">Lagring stadfestar førehandsutfylte tal. Rett avvik ved behov.</small>}</>}</div>:<div className="workout-result-exercise gg-result-current" key={resultItem.key}>
              {previousSetAction(resultItem,resultSetIndex)}
              {previousExerciseResult(previousLogs,resultItem)&&<small className="gg-previous-result">Ditt sist lagra · {previousExerciseResult(previousLogs,resultItem).date}: {previousExerciseResult(previousLogs,resultItem).summary}</small>}
              {resultItem.prescription_label&&<div className="gg-result-plan"><span>PLANLAGT I WOD</span><strong>{resultItem.prescription_label}</strong></div>}
              {resultItem.is_rest?<p className="workout-finish-help">Pause · ingen resultat å registrera. Gå vidare.</p>:isErgExercise(resultItem)?<div className="workout-result-erg"><strong>Faktisk resultat</strong><div className="workout-result-erg-fields"><label>Resultat<FlowNumberInput type="number" inputMode="decimal" min="0" step="0.1" data-result-field="rowValue" value={resultItem.rowValue??''} onChange={e=>updateExercise(resultItem.key,{rowValue:e.target.value})} placeholder="Tast tal"/></label><div className="training-choice-field"><span>Eining</span><GarageSelect label="Eining for ro-/ergresultat" value={resultItem.rowUnit||'m'} options={RESULT_UNITS} onChange={value=>updateExercise(resultItem.key,{rowUnit:value})}/></div></div><small>Registrer faktisk resultat dersom du vil logga det.</small><ErgRecordFields item={resultItem} onChange={patch=>updateExercise(resultItem.key,patch)}/></div>:<>
                <div className="gg-result-instruction"><strong>{resultItem.uses_load?'Kva løfta du faktisk?':'Kva gjorde du faktisk?'}</strong><small>{customComplexResult?'Tast vekt og stadfest gjennomføringa. Registrer avvik berre når dei oppstod. Tomme felt blir ikkje registrerte.':<>{resultItem.uses_load?'Kontroller eller juster vekta. ':''}Rett avvik. Tomme felt blir ikkje registrerte.</>}</small></div>
                <div className="gg-result-set-list">{(resultItem.sets?.length?resultItem.sets:[emptyFlowSet()]).map((set,setIndex)=>setIndex===resultSetIndex&&<div className="gg-result-set-row" key={setIndex}>
                  <div className="gg-result-set-heading">
                    <span className="gg-result-set-number">Sett {setIndex+1} av {Math.max(1,resultItem.sets.length)}</span>
                    {(removedSet?.token===saveToken&&removedSet?.key===resultItem.key&&removedSet?.index===setIndex&&removedSet?.blank===set)?
                      <button type="button" className="text-button gg-result-set-remove" aria-label={'Angre fjerning av sett '+(setIndex+1)} disabled={saving} onClick={event=>{if(event.detail<2)editSingleResultSet(resultItem,setIndex,true)}}><Undo2 size={16} aria-hidden="true"/> Angre</button>:
                      (hasMeasuredFlowSet(set)||set.flow_status==='done')&&<button type="button" className="text-button gg-result-set-remove" aria-label={'Fjern resultat for sett '+(setIndex+1)} disabled={saving} onClick={event=>{if(event.detail<2)editSingleResultSet(resultItem,setIndex)}}><Trash2 size={16} aria-hidden="true"/> Fjern resultat</button>}
                  </div>

                  <div className="gg-result-set-fields" data-load={resultItem.uses_load?'yes':'no'}>
                    {customComplexResult?<label>Gjennomføring<select aria-label={'Sett '+(setIndex+1)+' gjennomføring'} data-result-field="complex_status" value={set.complex_status||''} onChange={e=>{const status=e.target.value;updateSet(resultItem.key,setIndex,{complex_status:status,reps:status==='complete'?(Number(set.reps)>0?set.reps:String(plannedComplexCycles(resultItem,wodLevel))):status?'0':''})}}><option value="">Ikkje registrert</option><option value="complete">Fullført</option><option value="partial">Delvis</option><option value="failed">Mislukka</option></select></label>:<FlowNumberInput floatingLabel={resultItem.is_complex?'Syklusar':'Reps'} aria-label={'Sett '+(setIndex+1)+' repetisjonar'} type="number" inputMode="numeric" min="0" step="1" data-result-field="reps" value={set.reps} onChange={e=>updateSet(resultItem.key,setIndex,{reps:e.target.value})} placeholder="Tast reps"/>}
                    {resultItem.uses_load&&<div className="gg-result-weight" data-empty={!entered(set.load_kg)}><FlowNumberInput floatingLabel={workingImplementCount(resultItem,wodLevel)===2?'Kg per hand':'Vekt (kg)'} aria-label={'Sett '+(setIndex+1)+' vekt i kilo'+(workingImplementCount(resultItem,wodLevel)===2?' per hand':'')} type="number" inputMode="decimal" min="0" step="0.5" data-result-field="load_kg" value={set.load_kg} onChange={e=>updateSet(resultItem.key,setIndex,{load_kg:e.target.value})} placeholder="Tast kg"/></div>}
                    {resultItem.uses_height&&<FlowNumberInput aria-label={'Sett '+(setIndex+1)+' høgd i centimeter'} floatingLabel="Høgd (cm)" type="number" inputMode="numeric" min="1" step="1" data-result-field="height_cm" value={set.height_cm} onChange={e=>updateSet(resultItem.key,setIndex,{height_cm:e.target.value})} placeholder="Tast cm"/>}
                    {exerciseRecordType(resultItem.exercise_name,resultItem.sets)==='hold'&&<FlowNumberInput aria-label={'Sett '+(setIndex+1)+' haldetid i sekund'} floatingLabel="Tid (sek)" type="number" inputMode="numeric" min="0" step="1" data-result-field="time_seconds" value={set.time_seconds} onChange={e=>updateSet(resultItem.key,setIndex,{time_seconds:e.target.value})} placeholder="Tast sek"/>}
                  </div>
                  {!variableAmrapRow(resultItem)&&!personalFreeSplit&&!isOwnSplitItem(resultItem)&&!customComplexResult&&!entered(set.reps)&&Number(resultItem.prescription_levels?.[wodLevel]?.reps)>0&&<button type="button" className="secondary-button" onClick={()=>updateSet(resultItem.key,setIndex,{reps:String(resultItem.prescription_levels[wodLevel].reps)})}>Utførte {resultItem.prescription_levels[wodLevel].reps} planlagde reps</button>}
                  {setIndex>0&&entered(resultItem.sets[setIndex-1]?.load_kg)&&resultItem.uses_load&&<button type="button" className="secondary-button" onClick={()=>updateSet(resultItem.key,setIndex,{load_kg:resultItem.sets[setIndex-1].load_kg})}>Same vekt som førre · {resultItem.sets[setIndex-1].load_kg} {workingImplementCount(resultItem,wodLevel)===2?'kg/hand':'kg'}</button>}
                  <button type="button" className="text-button" onClick={markFlowSet}>{set.flow_status==='done'?'Utført · gå vidare':'Berre utført · neste'}</button>
                </div>)}</div>
                {customComplexResult&&resultItem.sets.some(set=>!set.complex_status&&entered(set.load_kg))&&<button type="button" className="secondary-button gg-result-copy" onClick={confirmComplexWeights}>Stadfest alle uavklarte sett med vekt som fullførte</button>}
                {customComplexResult&&resultItem.sets.some(set=>set.complex_status==='complete')&&<details className="gg-result-rir"><summary>Endra tal fullførte syklusar (valfritt)</summary><div>{resultItem.sets.map((set,i)=>set.complex_status==='complete'&&<label key={i}>Sett {i+1}<FlowNumberInput type="number" min="1" step="1" data-result-field={i===resultSetIndex?'reps':undefined} value={set.reps} onChange={e=>updateSet(resultItem.key,i,{reps:e.target.value})}/></label>)}</div></details>}
                {resultItem.is_complex&&resultItem.complex_family==='custom'&&<div className="gg-result-plan"><span>TYNGSTE GODKJENDE KOMPLEKS</span><strong>{complexResultSummary(resultItem).best_load_kg==null?'Ikkje registrert':complexResultSummary(resultItem).best_load_kg+' kg'}</strong><small>{complexResultSummary(resultItem).completed} fullførte · {complexResultSummary(resultItem).partial} delvise · {complexResultSummary(resultItem).failed} mislukka</small></div>}
                {resultItem.uses_load&&resultItem.sets?.length>1&&<button type="button" className="secondary-button gg-result-copy" disabled={saving||!canCopyFirstResultWeight(resultItem.sets)} onClick={copyFirstWeight}>Bruk vekta frå sett 1 i tomme felt</button>}
                {resultItem.uses_load&&<details className="gg-result-rir"><summary>RIR (valfritt) · repetisjonar i reserve <ChevronDown size={16}/></summary><div>{(resultItem.sets||[]).map((set,i)=><label key={i}>Sett {i+1}<FlowNumberInput type="number" inputMode="numeric" aria-label={'Sett '+(i+1)+' RIR'} min="-1" max="10" step="1" data-result-field={i===resultSetIndex?'rir':undefined} value={set.rir??''} onChange={e=>updateSet(resultItem.key,i,{rir:e.target.value})} placeholder="RIR"/></label>)}</div></details>}
                <div className="workout-result-actions"><button type="button" className="secondary-button" onClick={()=>addSet(resultItem.key)}><Plus size={16}/> Legg til sett</button>{missingLoad(resultItem)>0&&<span className="gg-result-weight-note">{missingLoad(resultItem)} sett manglar vekt</span>}</div>
              </>}
            </div>}
          </section>:<>
          <p className="workout-finish-help">{manualEntry?'Registrer berre resultat du faktisk oppnådde. Tomme felt blir ikkje rekna som gjennomførte sett.':'Tid og rundar frå klokka er med automatisk. Trykk på ei øving for å kontrollera eller korrigera.'} Rekordar blir kontrollert ved lagring av stadfesta løft.</p>
          {manualEntry&&<div className="engine-fields"><label>Treningsdato<input type="date" value={workoutDate} max={localDateISO()} disabled={Boolean(classSessionId)} onChange={e=>setWorkoutDate(e.target.value)}/></label>{!classSessionId&&<label>Treningsstad (valfritt)<input value={manualLocation} onChange={e=>setManualLocation(e.target.value)} placeholder="GarasjeGym / Hardingboksen"/></label>}</div>}
          {!compositeTeam&&!timerSnapshot.session_ended_early&&<label className="gg-flow-confirm"><input type="checkbox" checked={flowSessionStatus==='done'} onChange={e=>setBlockScores(old=>({...old,__flow_session:{status:e.target.checked?'done':''}}))}/> Økta er utført · også utan måleresultat</label>}{flowRecorded.length>0&&<div className="gg-flow-summary">{flowRecorded.map(part=><small key={part.id}>{part.title} · {part.status==='done'?'Utført':part.status==='partial'?'Delvis':'Ikkje utført'}</small>)}</div>}
          {resultEligibleIndices.length>0&&<details className="gg-result-review-list gg-result-review-detailed" aria-label="Kontroller øvingar"><summary>Øvingsresultat · {resultEligibleIndices.length}</summary><div className="gg-result-review-heading"><small>{unregisteredCount?unregisteredCount+' øvingar med ufullstendig detaljregistrering':'Detaljregistrering er valfri for skårbaserte delar'}</small></div>{items.map((item,index)=>{if(!resultEligibleIndices.includes(index))return null;const r=resultReviews[index],block=timerSnapshot.block_summary?.find(b=>b.id===item.block_id);return <button type="button" key={item.key} className={'gg-result-row '+r.status} onClick={()=>openResultDetail(index,true)}><span className="gg-result-status-dot" aria-hidden="true">{['recorded','planned','completion'].includes(r.status)?'✓':r.status==='rest'?'–':'!'}</span><span className="gg-result-row-text"><strong>{index+1}. {item.exercise_name||'Øving'}</strong>{block&&<small className="gg-result-block-name">{block.title||block.format}</small>}<small>{r.summary}</small></span><span className="gg-result-row-state">{flowItemGroup(item,flowSchema,format).reporting==='score'&&['missing','partial','unconfirmed'].includes(r.status)?'Valfrie detaljar':r.label}</span><ChevronRight size={16}/></button>})}</details>}
          {pendingWeightItems.length>0&&<p className="gg-result-weight-warning">Nokre sett manglar vekt. Opna øvinga for å endra kg.</p>}
          <div className="workout-finish-summary">
            <div><span>FORMAT</span><strong>{format}</strong></div>
            <div><span>{manualEntry?'REGISTRERING':'TID'}</span><strong>{manualEntry?'Manuell':clock(timerSnapshot.elapsed)}</strong></div>
            <div><span>ØVINGAR</span><strong>{items.length}</strong></div>
            {timerSnapshot.roundsCompleted>0&&<div><span>RUNDER</span><strong>{timerSnapshot.roundsCompleted}</strong></div>}
          </div>
          {needsStrengthOutcome&&<div className="gg-acta-outcome" role="group" aria-label="Kor mykje av økta gjennomførte du?">
            <strong>Kor mykje av økta gjennomførte du?</strong>
            <div className="gg-acta-outcome-options">
              {[['completed','Heile økta'],['incomplete','Delvis gjennomført']].map(([value,label],index)=><button key={value} data-result-field={index===0?'manualStrengthResult':undefined} type="button" className="secondary-button" aria-pressed={manualStrengthResult===value} disabled={saving} onClick={()=>{setManualStrengthResult(value);setError(old=>old===strengthOutcomeError?'':old)}}>{label}</button>)}
            </div>
          </div>}
          {compositeTeamBlocks.map(block=>{const config=compositeSamspelConfig(block),key='samspel:'+block.id,draft=blockScores[key]||{};const blockSnapshot=timerSnapshot.block_results?.[activeWodEngine.blocks.findIndex(b=>b.id===block.id)];if(timerSnapshot.block_summary?.find(b=>b.id===block.id)?.prep_skipped)return <small key={block.id}>{block.title} · hoppa over</small>;if(!config)return <p key={block.id} role="alert">{block.title}: ugyldig Samspel-oppsett.</p>;const change=(slot,field,value)=>setBlockScores(old=>({...old,[key]:{...old[key],participants:{...old[key]?.participants,[slot]:{...old[key]?.participants?.[slot],[field]:value}}}}));return <section key={block.id} className="gg-samspel-result" aria-label={'Samspel · '+block.title}><strong>{block.title} · {samspelTemplateName(config)}</strong><small>Stadfest det kvar utøvar faktisk gjorde. Ingen personlege PR-ar frå denne lagøkta.</small>{samspelChipper(config)?<>{config.team_totals_only?<><small>Registrer samla arbeid.</small><button type="button" className="primary-button" onClick={()=>setBlockScores(old=>({...old,[key]:{...old[key],team_totals:Object.fromEntries(config.targets.map((t,i)=>[i,String(t.target_reps)]))}}))}>Alle mål ferdige</button>{config.targets.map((t,i)=><label key={i}>{t.exercise_name} · {t.target_reps} {chipperUnit(t)}{!manualEntry&&timerSnapshot.block_results?.[activeWodEngine.blocks.findIndex(b=>b.id===block.id)]?.chipper_splits?.find(s=>s.index===i)?.duration_seconds!=null&&<small>Timer · {clock(timerSnapshot.block_results[activeWodEngine.blocks.findIndex(b=>b.id===block.id)].chipper_splits.find(s=>s.index===i).duration_seconds)}</small>}<FlowNumberInput data-result-field={'chipper-block-'+block.id+'-'+i} type="number" min="0" max={t.target_reps} step="1" inputMode="numeric" value={draft.team_totals?.[i]??(!manualEntry?(chipperConfirmedTotals(config,timerSnapshot.block_results?.[activeWodEngine.blocks.findIndex(b=>b.id===block.id)])[i]??(timerSnapshot.block_results?.[activeWodEngine.blocks.findIndex(b=>b.id===block.id)]?.chipper_all_goals_confirmed?String(t.target_reps):'')):'')} onChange={e=>setBlockScores(old=>({...old,[key]:{...old[key],team_totals:{...old[key]?.team_totals,[i]:e.target.value}}}))} placeholder="–"/></label>)}</>:<><small>Oppgi faktiske reps for kvar utøvar, også 0. Summen skal ikkje overstiga målet.</small>{config.targets.map((target,i)=><fieldset key={i} disabled={saving} style={{minWidth:0}}><legend>{target.exercise_name} · {target.target_reps} felles reps</legend><div className="gg-composite-score-fields">{samspelParticipantRows(config,draft.participants||{}).map(row=><label key={row.slot}>Utøvar {row.slot}<FlowNumberInput field="reps" type="number" min="0" max={target.target_reps} step="1" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-chipper-'+i} value={row.chipper[i]} onChange={e=>change(row.slot,'chipper-'+i,e.target.value)} placeholder="–"/></label>)}</div><small>Registrert {samspelParticipantRows(config,draft.participants||{}).reduce((sum,row)=>sum+(Number(row.chipper[i])||0),0)} / {target.target_reps}</small></fieldset>)}</>}{manualEntry?<label>Medgått tid (sekund)<FlowNumberInput type="number" min="0" max={config.duration_seconds} step="1" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-time'} value={draft.timeSeconds??''} onChange={e=>setBlockScores(old=>({...old,[key]:{...old[key],timeSeconds:e.target.value}}))} placeholder="–"/></label>:<small>Medgått tid frå del-timeren: {clock(Number(timerSnapshot.block_results?.[activeWodEngine.blocks.findIndex(b=>b.id===block.id)]?.elapsed)||0)}</small>}</>:samspelRelay(config)?<><small>Registrer faktiske rundar og ekstra reps per utøvar, også 0. Rollebyte er ikkje ei runde. Ekstra reps blir ikkje summerte.</small>{samspelParticipantRows(config,draft.participants||{}).map(row=><fieldset key={row.slot} style={{minWidth:0}}><legend>Utøvar {row.slot}</legend><div className="gg-composite-score-fields">{[['rounds','Rundar'],['reps','Ekstra reps']].map(([field,label])=><label key={field}>{label}<FlowNumberInput type="number" min="0" step="1" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-'+field} value={row[field]} onChange={e=>change(row.slot,field,e.target.value)} placeholder="–"/></label>)}</div></fieldset>)}{manualEntry&&<label><input type="checkbox" checked={draft.completed===true} onChange={e=>setBlockScores(old=>({...old,[key]:{...old[key],completed:e.target.checked}}))}/> Gjennomført heile tidsramma</label>}</>:samspelStrength(config)?<><small>{config.exercise_name} · {config.planned_sets} sett per utøvar. Tomt sett = ikkje registrert. 0 reps = mislukka forsøk.</small>{samspelParticipantRows(config,draft.participants||{}).map(row=><details key={row.slot} open={row.slot===1?true:undefined}><summary>Utøvar {row.slot}</summary>{row.sets.map((set,i)=><fieldset key={i} disabled={saving} style={{minWidth:0}}><legend>Sett {i+1}</legend><div className="engine-fields three">{[['reps','Reps',set.reps],['load','Kg',set.load_kg],['rir','RIR (valfritt)',set.rir]].map(([field,label,value])=><label key={field}>{label}<FlowNumberInput field={field==='load'?'load_kg':field} data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-'+field+'-'+i} aria-label={'Utøvar '+row.slot+' · sett '+(i+1)+' · '+label} type="number" min={field==='rir'?-1:0} max={field==='rir'?10:undefined} step={field==='load'?'any':'1'} inputMode={field==='load'?'decimal':'numeric'} value={value} onChange={e=>change(row.slot,field+'-'+i,e.target.value)} placeholder="–"/></label>)}</div></fieldset>)}</details>)}</>:samspelDouble(config)?<><small>Registrer fullførte intervall på spora de nådde. Skriv 0 dersom ingen vart fullførte. Ingen felles skår.</small>{samspelParticipantRows(config,draft.participants||{}).map(row=>{const limits=doubleEmomOpportunity(config,row.slot,manualEntry?undefined:Number(blockSnapshot?.elapsed)||0);return <fieldset key={row.slot} style={{minWidth:0}}><legend>Utøvar {row.slot}</legend>{['trackA','trackB'].map((field,i)=>{const label=(i===0?'A':'B')+' · '+config.tracks[i];return limits[i]>0?<label key={field}>{label} · {limits[i]===1?'1 mogleg intervall':limits[i]+' moglege intervall'}<FlowNumberInput type="number" min="0" max={limits[i]} step="1" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-'+field} value={row[field]} onChange={e=>change(row.slot,field,e.target.value)} placeholder="–"/></label>:<small className="gg-paired-not-reached" key={field}>{label} · Ikkje nådd</small>})}</fieldset>})}</>:samspelEmom(config)?<><small>Registrer fullførte intervall og maskinresultat per utøvar. Skriv 0 dersom ingen.</small>{samspelParticipantRows(config,draft.participants||{}).map(row=><div className="gg-composite-score-fields" key={row.slot}><strong>Utøvar {row.slot}</strong><label>Fullførte EMOM-intervall<FlowNumberInput type="number" min="0" step="1" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-intervals'} value={row.intervals} onChange={e=>change(row.slot,'intervals',e.target.value)} placeholder="–"/></label><label>{config.metric==='distance'?'Meter':'Kaloriar'}<FlowNumberInput type="number" min="0" step="any" inputMode="decimal" data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-erg'} value={row.erg} onChange={e=>change(row.slot,'erg',e.target.value)} placeholder="–"/></label></div>)}</>:samspelParticipantRows(config,draft.participants||{}).map(row=><label key={row.slot}>Utøvar {row.slot}<select data-result-field={'samspel-block-'+block.id+'-'+row.slot+'-quality'} value={row.quality} onChange={e=>change(row.slot,'quality',e.target.value)}><option value="">Vel status</option><option value="done">Utført</option><option value="partial">Delvis</option><option value="skipped">Ikkje utført</option></select></label>)}{samspelQuality(config)&&!block.warmup_group&&<label>Samla distanse (m)<FlowNumberInput type="number" min="0" inputMode="numeric" data-result-field={'samspel-block-'+block.id+'-distance'} value={draft.distance??''} onChange={e=>setBlockScores(old=>({...old,[key]:{...old[key],distance:e.target.value}}))} placeholder="–"/></label>}</section>})}
          {explicitScoreBlocks.some(block=>!['none','load'].includes(block.scoreMode))&&<section className="gg-composite-result-review" aria-label="Programmerte hovudresultat"><h4>Hovudresultat per del</h4><p>Registrer berre faktiske resultat. Tomme felt blir ikkje registrerte som nullprestasjon.</p>{explicitScoreBlocks.filter(block=>!['none','load'].includes(block.scoreMode)).map(block=>{const definition=blockScoreDefinition(block.scoreMode);const value=blockScores[block.id]?.primary??'';const change=primary=>setBlockScores(old=>({...old,[block.id]:{...old[block.id],primary}}));return <article key={block.id}><strong>{block.title}</strong>{definition.value==='none'?<small>Ingen score</small>:definition.value==='load'?<small>Tyngste godkjende kompleks blir henta frå registrerte komplekssyklusar i denne delen.</small>:definition.value==='completion'?<label>Gjennomføring<select value={value} onChange={e=>change(e.target.value)}><option value="">Ikkje registrert</option><option value="complete">Gjennomført</option><option value="partial">Delvis</option><option value="failed">Ikkje gjennomført</option></select></label>:<label>{definition.label} ({definition.unit})<FlowNumberInput type="number" min="0" step={definition.value==='distance'?'any':'1'} inputMode="decimal" value={value} onChange={e=>change(e.target.value)} placeholder="Ikkje registrert"/></label>}</article>})}</section>}
          {manualLibraryEntry&&manualBlocks.some(b=>!compositeTeamBlocks.some(x=>x.id===b.id)&&flowReporting(b,flowSchema)!=='done'&&['rounds','steps','time'].includes(retrospectiveScoreKind(b)))&&<section className="gg-composite-result-review"><h4>Resultat per del</h4><p>Oppgi faktiske resultat. Stadfest fullføring berre når delen vart gjennomført etter oppsettet.</p>{manualBlocks.filter(b=>!compositeTeamBlocks.some(x=>x.id===b.id)&&flowReporting(b,flowSchema)!=='done'&&['rounds','steps','time'].includes(retrospectiveScoreKind(b))).map(b=>{const kind=retrospectiveScoreKind(b),v=blockScores[b.id]||{},change=patch=>setBlockScores(old=>({...old,[b.id]:{...old[b.id],...patch}}));return <article key={b.id}><strong>{b.title||b.format}</strong>{kind==='time'?<label>Sluttid (mm:ss)<FlowNumberInput kind="time" value={v.time??''} placeholder="Ikkje registrert" onChange={e=>change({time:e.target.value})}/></label>:<div className="gg-composite-score-fields"><label>{kind==='steps'?'Fullførte trinn':'Rundar'}<FlowNumberInput type="number" min="0" step="1" value={v.rounds??''} placeholder="–" onChange={e=>change({rounds:e.target.value})}/></label>{kind==='rounds'&&<label>Ekstra reps<FlowNumberInput type="number" min="0" step="1" value={v.extraReps??''} placeholder="–" onChange={e=>change({extraReps:e.target.value})}/></label>}</div>}{amrapReview(b,v.rounds,v.extraReps)}<label><input type="checkbox" checked={v.completed===true} onChange={e=>change({completed:e.target.checked})}/> Fullført etter oppsettet</label></article>})}</section>}
          {!manualLibraryEntry&&format===COMPOSITE_FORMAT&&timerSnapshot.block_summary?.some(block=>!isWarmupResultBlock(block,flowSchema)&&!explicitScoreIds.has(block.id)&&!compositeTeamBlocks.some(b=>b.id===block.id))&&<section className="gg-composite-result-review" aria-label="Resultat per øktdel"><h4>Resultat per del</h4><p>Klokka har lagra deltidene. Kontroller fullførte rundar, ekstra reps og faktiske tider før du lagrar.</p>{timerSnapshot.block_summary.filter(block=>!isWarmupResultBlock(block,flowSchema)&&!explicitScoreIds.has(block.id)&&!compositeTeamBlocks.some(b=>b.id===block.id)).map((block,index)=><article key={block.id||index}><div><strong>{index+1}. {block.title||block.format}</strong><small>{block.format} · {clock(Number(block.elapsed)||0)} · {block.shortened?'Forkorta':block.completed?'Fullført':'Ikkje fullført'}{Number(block.guided_rep_total)>0?' · '+block.guided_rep_count+'/'+block.guided_rep_total+' trinn · '+block.guided_confirmed_reps+' reps stadfesta':''}</small></div>{(block.format==='AMRAP'||(['Couplet','Triplet'].includes(block.format)&&block.combination_mode==='AMRAP')||isRoundForTime(block))&&<div className="gg-composite-score-fields"><label>Rundar<FlowNumberInput type="number" min="0" step="1" value={blockScores[block.id]?.rounds??String(block.roundsCompleted||0)} onChange={e=>setBlockScores(v=>({...v,[block.id]:{...v[block.id],rounds:e.target.value}}))}/></label><label>Ekstra reps<FlowNumberInput type="number" min="0" step="1" value={blockScores[block.id]?.extraReps??'0'} onChange={e=>setBlockScores(v=>({...v,[block.id]:{...v[block.id],extraReps:e.target.value}}))}/></label></div>}{amrapReview(block,blockScores[block.id]?.rounds??block.roundsCompleted,blockScores[block.id]?.extraReps??block.extra_reps)}{['Death By','Ladder'].includes(block.format)&&<label>{block.format==='Death By'?'Fullførte intervall':'Fullførte stigetrinn'}<FlowNumberInput type="number" min="0" step="1" value={blockScores[block.id]?.rounds??String(block.format==='Death By'?block.death_by_completed_rounds??block.roundsCompleted??0:block.ladder_completed_rounds??block.roundsCompleted??0)} onChange={e=>setBlockScores(v=>({...v,[block.id]:{...v[block.id],rounds:e.target.value}}))}/></label>}{block.format==='Death By'&&<label>Ekstra reps i siste runde<FlowNumberInput type="number" min="0" step="1" value={blockScores[block.id]?.extraReps??String(block.death_by_extra_reps??0)} onChange={e=>setBlockScores(v=>({...v,[block.id]:{...v[block.id],extraReps:e.target.value}}))}/></label>}{(['For Time','Chipper','Ladder'].includes(block.format)||(['Couplet','Triplet'].includes(block.format)&&block.combination_mode!=='AMRAP'&&block.combination_mode!=='Open'))&&<label>{block.completed?'Registrert sluttid (mm:ss)':'Registrert tid (mm:ss)'}<FlowNumberInput kind="time" value={blockScores[block.id]?.time??clock(Number(block.elapsed)||0)} onChange={e=>setBlockScores(v=>({...v,[block.id]:{...v[block.id],time:e.target.value}}))} placeholder="mm:ss"/></label>}</article>)}</section>}
          <section className="workout-finish-results"><h4>Resultat</h4>{format!==COMPOSITE_FORMAT&&Number(timerSnapshot.guided_rep_total)>0&&<div className="gg-guided-score"><strong>{timerSnapshot.guided_rep_count===timerSnapshot.guided_rep_total?'Fullført · '+clock(timerSnapshot.elapsed):'Delvis gjennomført'}</strong><small>{timerSnapshot.guided_rep_count}/{timerSnapshot.guided_rep_total} trinn · {timerSnapshot.guided_confirmed_reps} stadfesta reps. Sluttid er henta frå timeren.</small></div>}<p>{manualEntry?'Fyll inn det du faktisk gjennomførte.':'Resultat frå klokka er med. Fyll berre inn eller korriger det du treng før du lagrar.'}</p>
            <div className="engine-fields three" hidden={flowCompletionOnly}>
              {format==='Ladder'&&<div className="workout-result-death-by"><strong>{manualLibraryEntry?'Registrer fullførte stigetrinn':(timerSnapshot.ladder_completed_rounds??0)+' stigetrinn fullførte'}</strong><small>{manualLibraryEntry?'Stadfest fullføring dersom alle trinn vart utførte.':timerSnapshot.ladder_finished?'Heile Ladder-opplegget er fullført. Tida blir lagra automatisk.':'Avslutta før alle stigetrinn var fullførte. Dette blir ikkje rekna som ein For Time-PR.'}</small><label>Korriger fullførte trinn<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field="scoreRounds" value={scoreRounds} onChange={e=>setScoreRounds(e.target.value)} placeholder={String(timerSnapshot.ladder_completed_rounds??0)}/></label></div>}
              {format==='Death By'&&<div className="workout-result-death-by"><strong>{manualLibraryEntry?'Registrer fullførte rundar':(timerSnapshot.death_by_completed_rounds??0)+' førebelse rundar'}</strong><small>{manualLibraryEntry?'Oppgi dei rundane du faktisk fullførte.':timerSnapshot.death_by_failed_round?`Stoppa i runde ${timerSnapshot.death_by_failed_round}`:'Klokka går automatisk vidare. Kontroller faktisk fullførte rundar før lagring'}</small><label>Korriger fullførte rundar<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field="scoreRounds" value={scoreRounds} onChange={e=>setScoreRounds(e.target.value)} placeholder={String(timerSnapshot.death_by_completed_rounds??0)}/></label><label>Ekstra reps<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field="scoreReps" value={scoreReps!==''?scoreReps:String(timerSnapshot.death_by_extra_reps??'')} onChange={e=>setScoreReps(e.target.value)} placeholder="0"/></label></div>}
              {rowMaxScore&&rowMaxField}{!rowMaxScore&&!samspelRelay(sessionSamspel)&&(format==='AMRAP'||(['Couplet','Triplet'].includes(format)&&source?.timer_settings?.workout_schema?.combination_mode==='AMRAP'))&&<><label>Fullførte rundar<FlowNumberInput type="number" inputMode="numeric" min="0" data-result-field="scoreRounds" value={scoreRounds} onChange={e=>setScoreRounds(e.target.value)} placeholder={String(timerSnapshot.roundsCompleted||0)}/></label><label>Ekstra reps<FlowNumberInput type="number" inputMode="numeric" min="0" data-result-field="scoreReps" value={scoreReps} onChange={e=>setScoreReps(e.target.value)} placeholder="0"/></label>{amrapReview({format},scoreRounds,scoreReps)}</>}
              {(['For Time','Chipper'].includes(format)||manualLibraryEntry&&format==='Ladder'||(['Couplet','Triplet'].includes(format)&&source?.timer_settings?.workout_schema?.combination_mode==='For Time'))&&<label>Sluttid<FlowNumberInput kind="time" data-result-field="scoreTime" value={scoreTime} onChange={e=>setScoreTime(e.target.value)} placeholder={timerSnapshot.elapsed?clock(timerSnapshot.elapsed):'mm:ss'}/></label>}
              {manualLibraryEntry&&(['For Time','Chipper','Ladder'].includes(format)||(['Couplet','Triplet'].includes(format)&&source?.timer_settings?.workout_schema?.combination_mode==='For Time'))&&<label><input type="checkbox" checked={manualCompleted} onChange={e=>setManualCompleted(e.target.checked)}/> Fullført heile økta etter oppsettet</label>}
              {['Strength','Pyramid','Superset','Complex'].includes(format)&&<label>Tungaste løft (kg)<FlowNumberInput type="number" min="0" step="0.5" data-result-field="scoreLoad" value={scoreLoad} onChange={e=>setScoreLoad(e.target.value)} placeholder="Valfritt"/></label>}
              {['Row Intervals','Intervall','Tabata'].includes(format)&&<><label>Kaloriar<FlowNumberInput type="number" min="0" step="0.1" data-result-field="scoreCalories" value={scoreCalories} onChange={e=>setScoreCalories(e.target.value)} placeholder="Totalt"/></label><label>Avstand<FlowNumberInput type="number" inputMode="numeric" min="0" step="1" data-result-field="scoreDistance" value={scoreDistance} onChange={e=>setScoreDistance(e.target.value)} placeholder="Total distanse"/></label><div className="training-choice-field"><span>Eining</span><GarageSelect label="Eining for avstand" value={scoreUnit} options={RESULT_UNITS.filter(option=>option.value==='m'||option.value==='km')} onChange={setScoreUnit}/></div></>}
              {samspelClockedEmom(sessionSamspel)&&<p>Klokka viser planlagde intervall, ikkje stadfesta gjennomføring. Registrer faktisk utførte intervall per utøvar ovanfor.</p>}
              {!samspelClockedEmom(sessionSamspel)&&(isEmomFormat(format)||format==='Stasjonssirkel')&&<p className="workout-finish-help">{manualEntry?'Registrer faktiske sett, repetisjonar og vekter for dei intervalla du gjennomførte.':('Klokka har registrert '+(timerSnapshot.roundsCompleted||0)+' fullførte '+(isEmomFormat(format)?'EMOM-intervall':'stasjonsrundar')+'. Kontroller aktuelle sett og vekter ovanfor.')}</p>}
              {!isEmomFormat(format)&&!['Stasjonssirkel','AMRAP','Death By','Ladder','For Time','Chipper','Couplet','Triplet','Strength','Pyramid','Superset','Complex','Row Intervals','Intervall','Tabata',COMPOSITE_FORMAT].includes(format)&&<><label>Rundar<FlowNumberInput type="number" inputMode="numeric" min="0" data-result-field="scoreRounds" value={scoreRounds} onChange={e=>setScoreRounds(e.target.value)} placeholder="–"/></label><label>Reps<FlowNumberInput type="number" inputMode="numeric" min="0" data-result-field="scoreReps" value={scoreReps} onChange={e=>setScoreReps(e.target.value)} placeholder="–"/></label><label>Tid / sluttid<FlowNumberInput kind="time" data-result-field="scoreTime" value={scoreTime} onChange={e=>setScoreTime(e.target.value)} placeholder="mm:ss"/></label></>}
            </div>
            <label className="engine-note">Notat<textarea value={note} onChange={e=>setNote(e.target.value)} rows="2" placeholder="Kommentar eller dagsform …"/></label>
          </section>
          {items.some(item=>item.prescribed_sets_prefilled)&&!manualEntry&&<small className="workout-finish-help">Lagring stadfestar førehandsutfylte tal. Rett avvik ved behov.</small>}
          </>}
          {canSharePartnerLog&&(resultSummary||directResultSave)&&<PartnerLogPicker key={saveToken+'-result'} value={partnerLog.memberId||''} disabled={saving||!!submissionRef.current} onChange={id=>setPartnerLog(old=>({...old,memberId:id}))}/>}
          {(resultSummary||directResultSave||dedicatedSamspel)&&<details className="gg-edel-finish-metrics"><summary>Eigen intensitet{sessionRpeDraft?" · RPE "+sessionRpeDraft:""}{manualEntry&&sessionMinutesDraft?" · "+sessionMinutesDraft+" min":""}</summary><label>Opplevd intensitet (RPE 1–10)<select value={sessionRpeDraft} disabled={saving} onChange={e=>setSessionRpeDraft(e.target.value)}><option value="">Ikkje registrert</option>{Array.from({length:10},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}{n===1?" · svært lett":n===3?" · moderat":n===5?" · hard":n===7?" · svært hard":n===10?" · maksimal innsats":""}</option>)}</select></label>{manualEntry&&<label>Faktisk treningstid (min)<input type="number" min="1" max="1440" step="1" value={sessionMinutesDraft} disabled={saving} onChange={e=>setSessionMinutesDraft(e.target.value)} placeholder="Valfritt"/></label>}<small>Eigen vurdering. Ingen endring i WOD-skåren.</small></details>}
          {canPersonalPartner&&(resultSummary||directResultSave)&&<section className="gg-flow-score-load" aria-label="Partnar i treningsloggen"><label className="workout-confirm-prescribed"><input type="checkbox" checked={!!personalPartnerMode} disabled={personalYgig||personalSynkron||personalFreeSplit||saving} onChange={e=>setPartnerLog(old=>({mode:e.target.checked?'Vanleg trening saman':'',name:e.target.checked?old.name:''}))}/> Trena med partnar</label>{personalPartnerMode&&<><label>Gjennomføring<select value={personalPartnerMode} disabled={personalYgig||personalSynkron||personalFreeSplit||saving} onChange={e=>setPartnerLog(old=>({...old,mode:e.target.value}))}>{PERSONAL_PARTNER_MODES.map(m=><option key={m} value={m}>{m}</option>)}</select></label><label>Partnar (valfritt)<input value={partnerLog.name} maxLength={120} disabled={saving} onChange={e=>setPartnerLog(old=>({...old,name:e.target.value}))} placeholder="Namn"/></label><small>Dette er informasjon i din eigen treningslogg. Valet endrar ikkje timeren eller lagrar resultat for partnaren. Registrer berre ditt eige arbeid og dine eigne vekter.</small></>}</section>}
          </div>
          <FlowKeypad/>
           <div className="gg-result-footer">
            {(syncNotice||offline||!draftProtected)&&<p role="status" className="workout-finish-help">{syncNotice||(!draftProtected?'Lokal sikring feila. Hald appen open.':'Nettutfall · øktkladden blir sikra lokalt.')}</p>}
            {(resultSummary||dedicatedSamspel||directResultSave)?<>{resultSummary&&!dedicatedSamspel&&resultEligibleIndices.length>0&&<button type="button" className="secondary-button gg-acta-back" onClick={()=>moveResult(-1)}>← Tilbake til registrering</button>}<button type="button" className="primary-button gg-result-save" disabled={saving} onClick={saveWorkout}><Save size={20}/>{classSessionId&&!saving?'Lagre mitt resultat':saving?'Lagrar …':'Lagre økt'}</button></>:<><div className="gg-result-nav"><button type="button" className="secondary-button" disabled={!flowDetailed&&(flowGrid||flowCompact?resultPageIndex===0:activeExerciseIndex===resultEligibleIndices[0]&&resultSetIndex===0)} onClick={()=>moveResult(-1)}>{flowDetailed?'← Tilbake':'← Førre'}</button><button type="button" className="primary-button" onClick={nextResult} title="Stadfest resultata for denne øvinga">{flowGrid||flowCompact?(resultPageIndex<resultPages.length-1?'Neste del':'Kontroller resultat'):resultItem&&resultSetIndex<resultItem.sets.length-1?'Neste sett':flowDetailed&&(resultReturn.current||singleScoreReview)?'Ferdig':resultEligibleIndices.some(index=>index>activeExerciseIndex)?'Neste øving':'Kontroller resultat'} <ChevronRight size={19}/></button></div>{!flowDetailed&&<button type="button" className="text-button gg-result-skip" onClick={()=>setResultSummary(true)}>Samla oversikt</button>}</>}
            <button type="button" className="gg-result-discard" disabled={saving} onClick={leaveWorkout} aria-label={manualEntry?'Avbryt registrering · ikkje lagre':'Forkast økta · ikkje lagre'}><Trash2 size={16}/> Forkast</button>
          </div>
        </FlowEntryProvider>
         </section>
      </div>}
    </form> : <>
      {mode==='pr-test'?<PRTestSetup exercises={exercises} onCancel={()=>setMode('home')} onStart={(exercise,test,target)=>{startWorkout(null,{autoStart:false});setTitle('PR-test · '+exercise.name+' · '+test);setFormat('Fri trening');const flags=getExerciseMeasurementFlags(exercise);setItems([{...emptyExercise(),exercise_id:exercise.id,exercise_name:exercise.name,equipment:exercise.equipment||'',description:exercise.description||'',uses_height:flags.usesHeight,uses_load:flags.usesLoad,prProtocol:test,prTarget:target}])}}/>:mode==='compose'?<SessionComposer wods={availableWods} memberId={memberId} initialSkill={initialSkill} onStart={wod=>{setInitialSkill(null);startWorkout(wod,{autoStart:false})}} onCancel={()=>{setInitialSkill(null);setMode('home')}}/>:mode==='retro-choose'||mode==='retro-library'?<section className="training-choose-hub"><button type="button" className="text-button" onClick={()=>setMode(mode==='retro-library'?'retro-choose':'home')}>← Tilbake</button><div className="training-heading"><div><span className="section-kicker">ETTERREGISTRERING</span><h3>{mode==='retro-choose'?'Kva har du trena?':'Vel WOD frå biblioteket'}</h3><p>Registrer ei gjennomført økt utan timer.</p></div></div>{mode==='retro-choose'?<div className="training-choose-links"><button type="button" onClick={()=>{setRetroQuery('');setMode('retro-library')}}><List size={22}/><span><strong>WOD frå biblioteket</strong><small>Behald format, øktdelar og dosering</small></span><ChevronRight size={18}/></button><button type="button" onClick={startManualWorkout}><Dumbbell size={22}/><span><strong>Fri trening</strong><small>Registrer eigne øvingar, sett og repetisjonar</small></span><ChevronRight size={18}/></button></div>:<><label className="wod-search"><Search size={17}/><input value={retroQuery} onChange={e=>setRetroQuery(e.target.value)} placeholder="Søk etter WOD …"/></label><div className="training-choose-links">{manualWodOptions.filter(w=>[w.name,w.format].some(v=>String(v||'').toLowerCase().includes(retroQuery.trim().toLowerCase()))).map(w=><button type="button" key={w.id} onClick={()=>startWorkout(w,{autoStart:false,forResult:true,retrospective:true})}><List size={20}/><span><strong>{w.name}</strong><small>{w.format} · {w.duration_minutes||'–'} min</small></span><ChevronRight size={18}/></button>)}{!manualWodOptions.some(w=>[w.name,w.format].some(v=>String(v||'').toLowerCase().includes(retroQuery.trim().toLowerCase())))&&<p>Ingen WOD-ar passar søket.</p>}</div></>}</section>:mode==='choose' ? <section className="training-choose-hub">
        <button type="button" className="text-button" onClick={()=>setMode('home')}>← Tilbake til ØKT</button>
        <div className="training-heading"><div><span className="section-kicker">TRENING · OPPLEGG</span><h3>Vel WOD eller opplegg</h3><p>Vel kva du vil trena.</p></div></div>
        <div className="training-choose-links">
          <button type="button" onClick={()=>{setMode('home');onOpenTrainingPlan()}}><CalendarDays size={22}/><span><strong>Min treningsplan</strong><small>PT-program og økter som er tildelte deg</small></span><ChevronDown size={17}/></button>
          <button type="button" onClick={()=>setMode('compose')}><List size={22}/><span><strong>Set saman økta</strong><small>Vel WOD-ar og eventuell progresjon</small></span><ChevronRight size={17}/></button>
          <button type="button" onClick={()=>{setMode('home');onOpenSchedule()}}><Clock3 size={22}/><span><strong>Timeplan</strong><small>PT og gruppetimar</small></span><ChevronDown size={17}/></button>
        </div>
      </section> : <>
        <div className="training-heading"><div><span className="section-kicker">ØKT · START TRENING</span><h3>Kva vil du trena?</h3></div>{!simpleMode&&<span className="count-pill">{RELEASE_NAME}</span>}</div>
        {offline&&<div className="gg-offline-wods">{availableWods.map(w=><button type="button" className="secondary-button" key={w.id} onClick={()=>startWorkout(w,{autoStart:false})}>{w.name} · {w.format}</button>)}</div>}
        <div className="gg-training-home-actions">
          {dailyWodId&&<button type="button" className="gg-training-daily-action" onClick={()=>onOpenDailyWod(dailyWodId)}><Activity size={23}/><span><strong>Dagens WOD</strong><small>{wods.find(w=>w.id===dailyWodId)?.name||'Opne dagens økt'}</small></span><ChevronRight size={18}/></button>}
          <button type="button" onClick={onOpenWodLibrary}><List size={23}/><span><strong>Vel ei økt</strong><small>Finn WOD i biblioteket</small></span><ChevronRight size={18}/></button>
          {!customerNavigation?<button type="button" onClick={()=>setMode('compose')}><List size={23}/><span><strong>Set saman økta</strong><small>Oppvarming, progresjon og WOD-ar</small></span><ChevronRight size={18}/></button>:<details className="gg-train-extra"><summary>Fleire treningsval</summary><button type="button" onClick={()=>setMode('compose')}><List size={23}/><span><strong>Set saman økta</strong><small>Oppvarming, progresjon og WOD-ar</small></span><ChevronRight size={18}/></button></details>}
          <button type="button" onClick={()=>startWorkout(null,{autoStart:false})}><Dumbbell size={23}/><span><strong>Fri trening</strong><small>Start eiga økt</small></span><ChevronRight size={18}/></button>
          <button type="button" onClick={()=>onOpenTrainingPlan()}><CalendarDays size={23}/><span><strong>Tildelte økter</strong><small>Treningsplan og PT</small></span><ChevronRight size={18}/></button>
          
          <button type="button" className="gg-home-pr" onClick={()=>setMode('pr-test')}><Trophy size={23}/><span><strong>PR-test</strong><small>Test ei øving eller maskinresultat</small></span><ChevronRight size={18}/></button>
          
        </div>
        
      </>}
    </>}
  </div>
}
