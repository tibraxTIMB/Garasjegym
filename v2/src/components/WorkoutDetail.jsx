import {amrapRepScore} from '../lib/amrapLadder.js'
import {WorkoutTeammate} from './WorkoutTeammate.jsx'
import BattleMachines from './BattleMachines.jsx'
import {battleMachines,saveBattleMachines} from '../lib/battleMachines.js'
import {battleHistory,battleFloorRows} from '../lib/battleHistory.js'
import {correctedAmrapCalories} from '../lib/roundMeasurements.js'
import RoundTable from './RoundTable.jsx'
import {sessionMetricsPatch,sessionDuration,sessionRpe,durationLabel} from '../lib/trainingActivity.js'
import {useModalKeyboardFocus} from '../lib/useModalKeyboardFocus.js'
import {exerciseDisplayLabel} from '../lib/exerciseDisplayName.js'
import {workoutCompletionLabel} from '../lib/workoutFlow.js'
import {parseRoundReps} from '../lib/roundReps.js'
import {watchAfterEntryComplete,sharedBuyInReceipt,personalBuyInPatch} from '../lib/watchAfterEntry.js'
import {substitutionOptions,actualExerciseSnapshot} from '../lib/benchmarkVariants.js'
import ExerciseMark from './ExerciseMark.jsx'
import {ptSessionMuscleItems} from '../lib/ptWodReview.js'
import {DnaDateTimeInput} from './DesignDNA.jsx'
import {ResultInputPad,ResultNumberInput,ResultInputContext,useResultInputPad} from './ResultInputPad.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import SynchronDisposition from './SynchronDisposition.jsx'
import {synchronHistoryTimeline} from '../lib/synchronDisposition.js'
import {synchronHistoryExposure} from '../lib/synchronAnatomy.js'
import AnatomyEvidence from './AnatomyEvidence.jsx'
import {workoutAnatomyPlanItems,workoutAnatomyExercises,canUseWorkoutAnatomy,documentedExerciseRows} from '../lib/anatomicalIntelligence.js'
import SamspelParticipantResults from './SamspelParticipantResults.jsx'
import {personalPartnerReadbackMode} from '../lib/personalYgig.js'
import {synchronHistoryRows} from '../lib/synchronLog.js'
import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,CalendarDays,Check,ChevronDown,Clock3,Activity,FileText,Dumbbell,Edit3,LoaderCircle,MoreHorizontal,Save,Trash2,Trophy,X} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {deleteWorkoutAndLinkedRecords} from '../lib/deleteWorkout.js'
import {workoutPRVictories} from '../lib/prVictory.js'
import {formatWorkoutSeconds,formatWorkoutSet,optionalNumber,splitWorkoutNote,buildWorkoutReport,reportRepTotals,reportPartLabels,reportPartTiming,compactPartResult,compactExerciseResult,compactExerciseLoad,reportUsesRoundScore} from '../lib/workoutDetail.js'
import {suggestedEmomSets,suggestedCompletedRoundSets,savedCorrectionSnapshotIndex,mergeSavedExerciseCorrections,performedCorrectionRevision,isLaterCorrectionRevision,performedEmomCorrectionParts,performedEmomCorrectionPatch,performedEmomCorrectionReadback,samspelCorrectionFields,samspelCorrectionDraft,samspelCorrectionPatch} from '../lib/workoutCorrections.js'
import {cardParts,cardDose,cardTone,formatCardTime} from '../lib/wodCard.js'
import './workout-detail.css'
import './wod-card.css'

const initialSetValues=set=>({
 reps:set.reps??'',load_kg:set.load_kg??'',height_cm:set.height_cm??'',
 time_seconds:set.time_seconds??'',time_text:set.time_text??''
})
const initialForm=workout=>{
 const {personal,system}=splitWorkoutNote(workout.note)
 return {
  title:workout.title||'',workout_date:workout.workout_date||'',
  note:personal,system,
  score_rounds:workout.score_rounds??'',score_reps:workout.score_reps??'',
  score_time_seconds:workout.score_time_seconds??'',score_load_kg:workout.score_load_kg??'',
  score_calories:workout.score_calories??'',score_distance:workout.score_distance??'',
  score_unit:workout.score_unit||'m'
 }
}
const dateLabel=date=>date?new Date(date+'T12:00:00').toLocaleDateString('nn-NO',{day:'numeric',month:'long',year:'numeric'}):'Dato manglar'
const isAmrap=p=>/amrap/i.test(p.format||'')||p.score?.combination_mode==='AMRAP'
const hasNumber=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))
function ReportRows({rows,interval=false}){return rows.map((exercise,index)=><article key={exercise.id||index} className="acta-exercise"><strong><ExerciseMark exercise={exercise} size={28}/> {exerciseDisplayLabel(exercise.exercise_name)}</strong>{exercise.source_text&&<small>{exercise.source_text}</small>}{(exercise.workout_sets||[]).length?<div className="workout-detail-set-list">{[...exercise.workout_sets].sort((a,b)=>a.set_number-b.set_number).map((set,i)=><div key={set.id||i}><span>{interval&&set.reps==null&&set.load_kg!=null?'Arbeidsvekt':interval?'Intervall '+(set.set_number||i+1):'Sett '+(set.set_number||i+1)}</span><strong>{formatWorkoutSet(set)}{set.reps==null&&set.load_kg!=null&&<small className="acta-missing-reps">Reps ikkje registrerte</small>}</strong></div>)}</div>:<small>Ingen individuelle måleverdiar</small>}</article>)}
function ComplexLines({results}){return results.map((r,i)=><div className="acta-complex" key={i}><strong>{r.name}</strong><span>{r.best_load_kg==null?'Tyngste ikkje registrert':r.best_load_kg+' kg · tyngste godkjende'}</span><small>{r.completed??'–'} fullførte · {r.partial??'–'} delvise · {r.failed??'–'} mislukka</small></div>)}
function PerformedSequence({record}){
 return <div className="acta-status acta-status-neutral"><div><strong>Utført saman i eitt intervall</strong><div>{record.steps.map(step=>step.reps+' × '+step.exercise_name).join(' → ')}</div><small>Oppgitt i etterkant. Lagra sett, tid og opphavleg plan er uendra.</small></div></div>
}
function CompactReportRows({part,totals}){
 const norm=name=>String(name||'').trim().toLowerCase()
 const rows=part.rows||[]
 const calculated=totals||[]
 const unique=(list,name,getName)=>list.filter(item=>norm(getName(item))===norm(name)).length===1
 const matched=new Set()
 const entries=rows.map((row,index)=>{
  const name=row.exercise_name||row.name||'Øving'
  const result=compactExerciseResult(row)
  const total=unique(rows,name,r=>r.exercise_name||r.name)&&unique(calculated,name,r=>r.name)?calculated.find(t=>norm(t.name)===norm(name)):null
  if(total)matched.add(total)
  const derived=total&&result.reps==null
  return {key:row.id||index,name,value:result.text==='Ikkje registrert'?(derived?total.reps+' reps':'Ikkje registrert'):(derived?total.reps+' reps · '+result.text:result.text),derived:!!derived,loads:compactExerciseLoad(row,derived&&!total.variable&&!part.items?.some(x=>x.amrap_rounds)?total.reps:null)}
 })
 calculated.filter(t=>!matched.has(t)).forEach((t,index)=>entries.push({key:'calc-'+index,name:t.name,value:t.reps+' reps',derived:true}))
 if(!entries.length)return null
 return <span className="acta-compact-results">{entries.map(entry=><span className="acta-compact-row" key={entry.key}><span>{exerciseDisplayLabel(entry.name)}</span><strong>{entry.value}{entry.derived&&<small> · utrekna</small>}{entry.loads?.map(load=><small className="acta-compact-load" key={load.unit}>{load.value.toLocaleString('nn-NO',{maximumFractionDigits:2})} {load.unit}{load.calculated?' · utrekna':''}</small>)}</strong></span>)}</span>
}
function ActaReport({report,historical,teamScore=false,victories=[],performed=[]}){const labels=reportPartLabels(report.sections);return <section className="acta-report" aria-label="Treningsrapport per del"><small className="acta-kicker">ØKTDELAR</small>
 {report.sections.map((p,i)=>{const s=p.score,m=p.main,f=p.status,scored=reportUsesRoundScore(p),totals=teamScore?null:p.variableReps?.rows??p.deathByTotals??(historical&&scored?reportRepTotals(p,s,report.level)?.filter(t=>!t.variable):null);const status=f?({done:'Utført',partial:'Delvis utført',failed:'Ikkje utført',skipped:'Ikkje utført'}[f.status]||f.status):null;const duration=Number(p.seconds)||Number(s?.duration_seconds)||0
 const {elapsed,amrapDuration}=reportPartTiming(p,historical)
 const prs=victories.filter(v=>!p.warm&&p.rows.some(row=>String(row.exercise_name||'').toLowerCase()===String(v.name||'').toLowerCase()&&row.workout_sets?.some(set=>Number(set.reps)>0&&Number(set.load_kg)===Number(v.load_kg))));return <details key={p.id||i} className={'acta-part acta-accordion gg-wod-tone-'+cardTone(p)}>
 <summary className="acta-summary"><span className="acta-summary-copy"><span className="acta-summary-label">DEL {labels[i]} · {historical&&p.format==='AMRAP'&&p.items?.[0]?.amrap_ladder?'AMRAP-stige':p.formatLabel||p.format||'Øktdel'}{amrapDuration&&' · '+amrapDuration} {prs.length>0&&<Trophy size={13} aria-label="Personleg rekord"/>}</span><strong>{!p.warm&&!scored&&!p.deathByTotals&&!m&&p.rows.length&&!p.complexes.length?p.rows.length+(p.rows.length===1?' øving':' øvingar'):compactPartResult(p)}</strong>{!teamScore&&p.variableReps&&<small className="acta-summary-status">{p.variableReps.total} reps totalt · utrekna</small>}{(s?.shortened||f&&f.status!=='done')&&<small className="acta-summary-status">{s?.shortened?'Avkorta':status}</small>}</span><span className="acta-summary-time">{elapsed||(amrapDuration?'':'–')}</span><ChevronDown className="acta-chevron" size={17}/>{!p.warm&&<CompactReportRows part={p} totals={totals}/>}</summary>
 <div className="acta-expanded"><header><span>{p.title||'Øktdel'}</span>{duration>0&&<small>Planlagt {formatCardTime(duration)}</small>}</header>
 {prs.map(v=><div className="acta-pr-line" key={v.name}><Trophy size={14}/> Personleg rekord · {v.label||v.name} · {v.load_kg} kg</div>)}
 {performed.filter(row=>row.block_id===p.id).map(record=><PerformedSequence key={record.block_id} record={record}/>)}
 {p.items.length>0&&<details className="acta-prescription"><summary>{historical?'Planlagd dosering':'WOD-oppsett · no'}</summary>{p.items.filter(x=>!x.is_rest).map((item,j)=><div key={j}><span>{exerciseDisplayLabel(item.exercise_name||item.name)}</span><b>{report.level?cardDose(item,report.level,true):'Nivå ikkje lagra'}</b></div>)}</details>}
 {status&&<div className={'acta-status'+(f?.status==='done'?'':' acta-status-neutral')}>{f?.status==='done'&&<Check size={15}/>} {status}</div>}
 {scored&&totals?.length>0&&<small>Utrekna reps byggjer på lagra dosering og score og føreset øvingsrekkjefølgja.</small>}
 {!scored&&elapsed&&<div className="acta-score"><small>{s.completed?'REGISTRERT TID':'REGISTRERT TID · IKKJE STADFESTA FULLFØRT'}</small><strong>{elapsed}</strong>{s.time_cap_reached&&<span>Tidsgrense nådd</span>}</div>}
 {!scored&&s&&/death by|ladder/i.test(p.format||'')&&hasNumber(s.roundsCompleted)&&<div className="acta-score"><small>FULLFØRTE RUNDAR</small><strong>{s.roundsCompleted}</strong></div>}
 {m&&m.type==='completion'&&<div className="acta-score"><small>{m.label||'HOVUDRESULTAT'}</small><strong>{m.value==null?'Ikkje registrert':m.type==='completion'?({complete:'Gjennomført',partial:'Delvis',failed:'Ikkje gjennomført'}[m.value]||'Ikkje registrert'):m.value+' '+(m.unit||'')}</strong></div>}
 {p.deathByTotals?.length>0&&<div className="acta-score"><small>TOTAL REPS</small><strong>{p.deathByTotals[0].reps}</strong><span>Godkjende rundar og eventuelle stadfesta ekstra reps.</span>{s?.death_by_failed_round!=null&&<strong>Timeout i runde {s.death_by_failed_round}</strong>}</div>}
 <ComplexLines results={p.complexes}/>
 {!p.warm&&<RoundTable rows={p.rows}/>}
 {p.rows.length>0&&!p.warm&&<details className="acta-sets"><summary>Registrerte sett og måleverdiar</summary>{p.rows.map((row,j)=>{const result=compactExerciseResult(row);return result.volume!=null&&result.reps>0?<small className="acta-volume" key={j}>{result.name} · {result.sets} sett · {result.reps} reps · {result.volume.toLocaleString('nn-NO')} kg volum</small>:null})}<ReportRows rows={p.rows} interval={/intervall|tabata/i.test(p.format||'')}/></details>}{p.warm&&p.rows.some(row=>row.workout_sets?.length>0)&&<details className="acta-sets"><summary>Registrerte oppvarmingsresultat</summary><ReportRows rows={p.rows}/></details>}
 {!status&&!scored&&!s&&(!m||m.type==='none')&&!p.complexes.length&&!p.rows.length&&<small>Ingen delresultat registrerte.</small>}
 </div></details>})}
 {(report.unassigned.length>0||report.unassignedComplex.length>0)&&<details className="acta-sets acta-unassigned"><summary>Andre registrerte resultat – del ikkje sikkert identifisert</summary><ComplexLines results={report.unassignedComplex}/><ReportRows rows={report.unassigned}/></details>}
 </section>}
const blankPerformed=()=>({choice:'',reps:''})
const blankSet=()=>({reps:'',load_kg:'',height_cm:'',time_seconds:'',time_text:''})
export default function WorkoutDetail({workout,onBack,onSaved,onDeleted,memberId}){
 const [editing,setEditing]=useState(false)
 const inputPad=useResultInputPad(editing)
 const [editMode,setEditMode]=useState(null)
 const [menuOpen,setMenuOpen]=useState(false)
 const [removal,setRemoval]=useState(null)
 const [form,setForm]=useState(()=>initialForm(workout))
 const [setDrafts,setSetDrafts]=useState({})
 const [teamDraft,setTeamDraft]=useState({})
 const [performedDraft,setPerformedDraft]=useState(null)
 const [performedBasis,setPerformedBasis]=useState(null)
 const [addedSets,setAddedSets]=useState({})
 const [afterEntry,setAfterEntry]=useState(false),[variantDraft,setVariantDraft]=useState({}),[variantCatalogue,setVariantCatalogue]=useState([]),[confirmedParts,setConfirmedParts]=useState({}),[batchDraft,setBatchDraft]=useState({})
 const [sourceSchema,setSourceSchema]=useState(null)
 const [sourceStatus,setSourceStatus]=useState('')
 const [reportSource,setReportSource]=useState(null)
 const [saving,setSaving]=useState(false)
 const [deleting,setDeleting]=useState(false)
 const [error,setError]=useState('')
 const [notice,setNotice]=useState('')
 const dialogRef=useRef(null),titleRef=useRef(null),menuButtonRef=useRef(null)
 useModalKeyboardFocus(true,dialogRef,titleRef)
 useLayoutEffect(()=>{titleRef.current?.focus({preventScroll:true})},[editing])
 useEffect(()=>{setEditing(false);setEditMode(null);setMenuOpen(false);setForm(initialForm(workout));setSetDrafts({});setAddedSets({});setAfterEntry(false);setVariantDraft({});setConfirmedParts({});setBatchDraft({});setSourceSchema(null);setReportSource(null);setSourceStatus('');setError('');setNotice('')},[workout.id])
 useEffect(()=>{
  if(!workout.exercises)return
  setSetDrafts(Object.fromEntries(workout.exercises.flatMap(ex=>(ex.workout_sets||[]).map(set=>[set.id,initialSetValues(set)]))))
 },[workout.exercises])

 const data=workout.result_data||{}
 const battle=battleHistory(data.group_calorie_battle)
 const [battleEdit,setBattleEdit]=useState(null)
 const [battleAccess,setBattleAccess]=useState(null)
 const [accessRetry,setAccessRetry]=useState(0)
 const battleId=battle&&!workout.detailLoading&&!workout.detailError&&workout.id
 useEffect(()=>{
  let live=true
  setBattleAccess(null)
  if(!battleId)return
  async function check(){
   try{
    const {data,error}=await supabase.rpc('battle_machine_access',{p_log:battleId})
    if(live)setBattleAccess({id:battleId,mode:error?'error':data})
   }catch{if(live)setBattleAccess({id:battleId,mode:'error'})}
  }
  check()
  return()=>{live=false}
 },[battleId,memberId,accessRetry])
 const access=battleAccess?.id===battleId?battleAccess?.mode:null
 function editBattle(){
  if(!battleId||!['owner','shared'].includes(access))return
  setError('');setNotice('');setMenuOpen(false)
  setBattleEdit({id:battleId,version:workout.updated_at,values:battleMachines(data.group_calorie_battle).values})
  setEditMode('battle');setEditing(true)
 }
 function changeMachine(index,value){
  setError('')
  setBattleEdit(d=>({...d,values:d.values.map((v,i)=>index===i?value:v)}))
 }
 const buyIn=sharedBuyInReceipt(data)
 const [metricDraft,setMetricDraft]=useState({minutes:'',rpe:''}),[metricBasis,setMetricBasis]=useState(null)
 const [buyInDraft,setBuyInDraft]=useState(''),[buyInBasis,setBuyInBasis]=useState(null)
 const compositeSamspel=Array.isArray(data.samspel_blocks)&&data.samspel_blocks.length>0
 const isSynchron=data.synchron_result!=null
 const synchronRows=synchronHistoryRows(workout)
 const isSamspel=!!data.samspel||compositeSamspel||isSynchron
 const anatomyPlan=workoutAnatomyPlanItems(workout).items
 const savedParts=Array.isArray(data.report_parts)&&data.report_parts.length?data.report_parts:data.wod_engine?.blocks?.length?cardParts({format:workout.format,timer_settings:{workout_schema:{wod_engine:data.wod_engine,items:data.wod_engine.blocks.flatMap(b=>b.items||[])}}}):[]
 useEffect(()=>{let alive=true;if(data.group_calorie_battle||savedParts.length||!workout.source_wod_id||data.wod_ids?.length>1)return;supabase.from('wods').select('id,name,format,duration_minutes,movements,timer_settings').eq('id',workout.source_wod_id).maybeSingle().then(({data:row,error})=>{if(alive&&!error&&row)setReportSource(row)}).catch(()=>{});return()=>{alive=false}},[workout.id,workout.source_wod_id,savedParts.length,data.group_calorie_battle])
 const historical=Boolean(savedParts.length)
 const report=isSamspel?null:battle?null:buildWorkoutReport(workout,historical?savedParts:reportSource?cardParts(reportSource):[])
 const note=splitWorkoutNote(workout.note)
 const partnerReadbackMode=personalPartnerReadbackMode(data,note.personal)
 const victories=workoutPRVictories({...workout,workout_exercises:workout.exercises||workout.workout_exercises,result_data:{...data,pr_victories:data.pr_victories?.length?data.pr_victories:workout.historicalPRDisplay||[]}})
 const plannedSeconds=report?.sections.reduce((sum,p)=>sum+(Number(p.seconds)||Number(p.score?.duration_seconds)||0),0)||0
 const adapted=data.session_adapted===true||Array.isArray(data.block_summary)&&data.block_summary.some(p=>p.shortened===true)
 const completion=workoutCompletionLabel(data)
 const CompletionMark=completion==='Fullført'?Check:completion==='Tidsgrense'?Clock3:Activity
 const relevantRoundScore=workout.format!=='Samansett økt'&&(!report||report.sections.filter(p=>!p.warm&&p.purpose!=='prep').length<=1)&&((!report&&(/amrap|for time|death by|ladder|couplet|triplet/i.test(workout.format||'')||isSamspel))||report?.sections.some(p=>isAmrap(p)||/death by|ladder/i.test(p.format||'')||p.format==='For Time'&&Number(p.score?.roundsCompleted)>0))
 const topStats=report?[...(plannedSeconds>0&&historical?[{label:'Planlagt · øktdelar',value:formatCardTime(plannedSeconds)}]:[]),...(victories.length?[{label:'Personlege rekordar',value:victories.length}]:[])]:[]
 const exercises=workout.exercises||[]
 const shownExercises=battle?battleFloorRows(exercises):exercises
 const canAfterEntry=!isSamspel&&!workout.detailLoading&&!workout.detailError&&!data.complex_results?.length&&!data.block_primary_results?.length&&data.source==='handgelenk'&&exercises.length>0
 const recordedParts=Array.isArray(data.block_summary)?data.block_summary:[]
 const snapshotFor=ex=>{const snapshots=Array.isArray(data.exercise_results)?data.exercise_results:[];return snapshots[savedCorrectionSnapshotIndex(snapshots,exercises,ex)]}
 const originalFor=ex=>snapshotFor(ex)?.substitution?.original?.exercise_name||ex.exercise_name
 const variantsFor=ex=>substitutionOptions(originalFor(ex),variantCatalogue)
 const battleTime=data.elapsed_seconds??workout.score_time_seconds
 const resultStats=battle?[...battle.stats.filter(s=>s.label==='Eigne golvrundar'),...(battleTime!=null?[{label:'Felles tid',value:formatWorkoutSeconds(battleTime)}]:[])]:[
  workout.score_rounds!=null&&{label:'Rundar',value:workout.score_rounds},
  workout.score_reps!=null&&{label:'Ekstra reps',value:workout.score_reps},
  workout.score_time_seconds!=null&&{label:'Sluttid',value:formatWorkoutSeconds(workout.score_time_seconds)},
  workout.score_load_kg!=null&&{label:'Tungaste løft',value:workout.score_load_kg+' kg'},
  workout.score_calories!=null&&{label:'Kaloriar',value:workout.score_calories},
  workout.score_distance!=null&&{label:'Avstand',value:workout.score_distance+' '+(workout.score_unit||'m')}
 ].filter(Boolean).filter(stat=>!isSamspel||stat.label==='Sluttid')
 const splitSeconds=workout.result_data?.split_seconds||[]
 const complexResults=workout.result_data?.complex_results||[]
 const primaryResults=workout.result_data?.block_primary_results||[]
 const performedRevision=performedCorrectionRevision(workout,memberId)
 const performedParts=performedRevision?performedEmomCorrectionParts(workout):[]
 const performedReadback=performedEmomCorrectionReadback(workout,performedParts)
 const selectedPerformed=performedParts.find(part=>part.id===performedDraft?.blockId)
 function choosePerformedPart(blockId){
  const previous=performedReadback.find(row=>row.block_id===blockId)
  setPerformedDraft({blockId,confirmed:false,steps:previous?.steps.map(s=>({choice:JSON.stringify([s.workout_exercise_id,s.complex_step_index]),reps:String(s.reps)}))||[blankPerformed(),blankPerformed()]})
 }
 function beginPerformed(){
  if(!performedParts.length)return
  setError('');setNotice('');setMenuOpen(false);setAfterEntry(false)
  setPerformedBasis({id:workout.id,memberId,updatedAt:performedRevision,resultData:JSON.stringify(workout.result_data)})
  choosePerformedPart(performedParts.length===1?performedParts[0].id:'')
  setEditMode('performed');setEditing(true)
 }
 function changePerformedStep(index,patch){
  setPerformedDraft(d=>({...d,confirmed:false,steps:d.steps.map((s,i)=>i===index?{...s,...patch}:s)}))
 }
 const setField=(id,field,value)=>setSetDrafts(previous=>({...previous,[id]:{...previous[id],[field]:value}}))
 useEffect(()=>{const handle=e=>{e.preventDefault();if(menuOpen){setMenuOpen(false);return}requestBack()};window.addEventListener('gg:workout-back',handle);return()=>window.removeEventListener('gg:workout-back',handle)},[editing,menuOpen,onBack,saving,deleting])
 function onDetailKey(event){
  if(event.key!=='Escape'||event.defaultPrevented)return
  event.preventDefault()
  event.stopPropagation()
  if(inputPad.active){inputPad.close();return}
  if(menuOpen){setMenuOpen(false);menuButtonRef.current?.focus({preventScroll:true});return}
  requestBack()
 }
 function requestBack(){if(saving||deleting)return;if(editing&&!window.confirm('Gå tilbake utan å lagra endringane?'))return;onBack()}
 function cancelEdit(){setRemoval(null);setEditing(false);setEditMode(null);setForm(initialForm(workout));setSetDrafts(Object.fromEntries(exercises.flatMap(ex=>(ex.workout_sets||[]).map(set=>[set.id,initialSetValues(set)]))));setAddedSets({});setError('')}
 function beginEdit(nextMode,completeEntry=false){setRemoval(null);
  setError('');setNotice('');setMenuOpen(false)
  if(nextMode==='correction'&&isSynchron){setError('SYNCHRON-resultat krev samordna korrigering av lagfordelinga. Notat kan redigerast.');return}
  if(nextMode==='correction'&&isSamspel){if(!samspelCorrectionFields(workout).length){setError('Dette eldre lagoppsettet kan ikkje korrigerast her. Notat kan redigerast.');return}setTeamDraft(samspelCorrectionDraft(workout));setForm(initialForm(workout));setEditMode('team');setEditing(true);return}
  if(nextMode==='correction'&&(complexResults.length||primaryResults.length)){if(!completeEntry&&performedParts.length){beginPerformed();return}setError('Programmerte delresultat krev eiga resultatkorrigering. Notat kan framleis redigerast.');return}
  setAfterEntry(completeEntry);setVariantDraft({});setConfirmedParts({});setBatchDraft({});setForm(initialForm(workout));setEditMode(nextMode);setEditing(true)
  if(nextMode==='correction')supabase.from('exercises').select('id,name,is_active').eq('is_active',true).order('name').then(({data,error})=>{if(!error)setVariantCatalogue(data||[]);else setSourceStatus('Øvingsvariantane kunne ikkje hentast. Prøv på nytt.');})
  if(nextMode==='correction'&&workout.source_wod_id){
   setSourceStatus('Hentar oppsett frå WOD-biblioteket …')
   supabase.from('wods').select('timer_settings').eq('id',workout.source_wod_id).maybeSingle().then(({data,error:loadError})=>{
    if(loadError||!data?.timer_settings?.workout_schema){setSourceStatus('WOD-oppsettet er ikkje tilgjengeleg. Du kan leggja inn sett manuelt.');return}
    setSourceSchema(data.timer_settings.workout_schema);setSourceStatus('')
   })
  }
 }
 const updateAdded=(exerciseId,localId,field,value)=>setAddedSets(prev=>({...prev,[exerciseId]:(prev[exerciseId]||[]).map(row=>row.localId===localId?{...row,[field]:value}:row)}))
 const addSet=(exercise,values=blankSet())=>setAddedSets(prev=>{
  const existing=exercise.workout_sets||[],added=prev[exercise.id]||[]
  const set_number=Math.max(0,...existing.map(x=>Number(x.set_number)||0),...added.map(x=>x.set_number))+1
  return {...prev,[exercise.id]:[...added,{...blankSet(),...values,localId:crypto.randomUUID(),set_number}]}
 })
 function batchSets(ex){
  const draft=batchDraft[ex.id]||{},sequence=parseRoundReps(draft.reps),count=sequence.length||Number(draft.count),reps=Number(draft.reps)
  if(!Number.isInteger(count)||count<1||count>60||!sequence.length&&(!String(draft.reps??'').trim()||!/^\d+$/.test(String(draft.reps).trim())||!Number.isInteger(reps)||reps<1||reps>10000)){setError('Vel 1–60 sett og eit positivt heilt repetisjonstal.');return}
  if(addedSets[ex.id]?.length&&!window.confirm('Erstatta dei nye setta i kladden?'))return
  if(ex.workout_sets?.length){setError('Bruk setta som allereie er lagra når du korrigerer eksisterande resultat.');return}
  if(draft.load!==undefined&&String(draft.load).trim()!==''&&(!Number.isFinite(Number(draft.load))||Number(draft.load)<0)){setError('Oppgi ei gyldig vekt.');return}
  setError('');setAddedSets(prev=>({...prev,[ex.id]:Array.from({length:count},(_,i)=>({...blankSet(),localId:crypto.randomUUID(),set_number:i+1,reps:String(sequence.length?sequence[i]:reps),load_kg:draft.load??''}))}))
 }
 function fillMissingRoundSets(){
  const drafts={...setDrafts},fresh={...addedSets};let count=0
  for(const exercise of exercises){
   const rows=suggestedCompletedRoundSets(workout,exercises,exercise)
   if(!rows?.length)continue
   const existing=exercise.workout_sets||[],newRows=[...(fresh[exercise.id]||[])]
   for(const row of rows){
    const old=existing.find(s=>Number(s.set_number)===row.set_number)
    if(old){const value=drafts[old.id]||initialSetValues(old);if(String(value.reps??'').trim()!=='')continue;drafts[old.id]={...value,reps:String(row.reps)};count++;continue}
    if(newRows.some(s=>s.set_number===row.set_number))continue
    newRows.push({...blankSet(),localId:crypto.randomUUID(),set_number:row.set_number,reps:String(row.reps)});count++
   }
   fresh[exercise.id]=newRows.sort((a,b)=>a.set_number-b.set_number)
  }
  setSetDrafts(drafts);setAddedSets(fresh)
  setNotice(count?count+' manglande sett/reps er lagde i kladden. Kontroller faktisk belastning før lagring.':'Ingen manglande sett å fylla.')
 }
 function fillPlannedEmom(){
  if(!sourceSchema||!window.confirm('Leggja inn planlagde sett og repetisjonar frå WOD-en? Stadfest berre dersom du faktisk fullførte desse setta. Eksisterande vekter blir ikkje endra.'))return
  const drafts={...setDrafts},newRows={...addedSets};let changed=0
  exercises.forEach((exercise,index)=>{
   const suggestion=suggestedEmomSets(workout,sourceSchema,exercise,index)
   if(!suggestion)return
   const existing=[...(exercise.workout_sets||[])].sort((a,b)=>a.set_number-b.set_number)
   existing.forEach(set=>{
    if(Number(set.set_number)>suggestion.count)return
    const value=drafts[set.id]||initialSetValues(set)
    if(String(value.reps??'').trim()===''){drafts[set.id]={...value,reps:String(suggestion.reps)};changed++}
   })
   const fresh=[...(newRows[exercise.id]||[])];const taken=new Set([...existing.map(s=>Number(s.set_number)),...fresh.map(s=>Number(s.set_number))])
   for(let n=1;n<=suggestion.count;n++){
    if(taken.has(n))continue
    fresh.push({...blankSet(),localId:crypto.randomUUID(),set_number:n,reps:String(suggestion.reps)})
    taken.add(n);changed++
   }
   newRows[exercise.id]=fresh.sort((a,b)=>a.set_number-b.set_number)
  })
  setSetDrafts(drafts);setAddedSets(newRows)
  setNotice(changed?changed+' felt/sett vart lagde inn som forslag. Kontroller alle før lagring.':'Ingen manglande planlagde EMOM-sett vart funne.')
 }

 async function deleteWorkout(){
  setMenuOpen(false)
  if(deleting||!window.confirm('Sletta «'+(workout.title||'Treningsøkt')+'» og PR-resultata frå denne økta? Andre økter og sjølvstendige PR-noteringar blir behaldne.'))return
  setError('');setDeleting(true)
  try{
   const result=await deleteWorkoutAndLinkedRecords(supabase,workout.id,memberId)
   if(result.cleanupError)window.alert('Økta er sletta, men eldre tilknytte PR-noteringar må kontrollerast i PR-senteret: '+result.cleanupError)
   onDeleted?.()
  }catch(deleteError){setError('Økta blei ikkje sletta: '+(deleteError.message||'Ukjend feil'))}
  finally{setDeleting(false)}
 }
 function beginMetrics(){if(isSynchron||workout.detailLoading||workout.detailError||!workout.result_data)return;setMetricDraft({minutes:data.session_duration_seconds>0?String(Math.round(data.session_duration_seconds/60)):'',rpe:sessionRpe(workout)==null?'':String(sessionRpe(workout))});setMetricBasis({id:workout.id,memberId,version:workout.updated_at,resultData:JSON.stringify(workout.result_data)});setMenuOpen(false);setError('');setNotice('');setEditMode('metrics');setEditing(true)}
 function beginBuyIn(){
  if(!buyIn||workout.detailLoading||workout.detailError)return
  setError('');setNotice('');setMenuOpen(false);setBuyInDraft(buyIn.personal_meters==null?'':String(buyIn.personal_meters));setBuyInBasis({id:workout.id,memberId,version:workout.updated_at,resultData:JSON.stringify(workout.result_data)});setEditMode('buyin');setEditing(true)
 }
 async function save(event){
  event.preventDefault()
  if(saving)return
  setError('');setNotice('');setSaving(true)
  let updatedCount=0
  try{
   if(isSynchron&&editMode!=='note')throw new Error('SYNCHRON-resultat kan ikkje korrigerast i den vanlege treningsloggen.')
   if(editMode==='battle'){
    const saved=await saveBattleMachines(supabase,workout,battleEdit)
    setEditing(false);setEditMode(null);setBattleEdit(null)
    setNotice('Lagresultatet er oppdatert.')
    await onSaved?.(saved)
    return
   }
   if(editMode==='metrics'){
    if(!metricBasis?.version||metricBasis.version!==workout.updated_at||metricBasis.id!==workout.id||metricBasis.memberId!==memberId||metricBasis.resultData!==JSON.stringify(workout.result_data))throw Error('Resultatet kan ha blitt endra. Opna økta på nytt.')
    const patch=sessionMetricsPatch(data,metricDraft)
    const {data:saved,error:saveError}=await supabase.from('workout_logs').update(patch).eq('id',workout.id).eq('member_id',memberId).eq('updated_at',metricBasis.version).select('id,updated_at,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,note,result_data').maybeSingle()
    if(saveError||!saved)throw saveError||Error('Økta kan ha blitt endra. Opna henne på nytt.')
    setEditing(false);setEditMode(null);setNotice('Treningstid og eigenvurdering er lagra.');await onSaved?.(saved);return
   }
   if(editMode==='buyin'){
    if(!buyInBasis?.version||buyInBasis.version!==workout.updated_at||buyInBasis.id!==workout.id||buyInBasis.memberId!==memberId||buyInBasis.resultData!==JSON.stringify(workout.result_data))throw Error('Resultatet kan ha blitt endra. Opna økta på nytt.')
    const patch=personalBuyInPatch(data,buyInDraft)
    const {data:saved,error:saveError}=await supabase.from('workout_logs').update(patch).eq('id',workout.id).eq('member_id',memberId).eq('updated_at',buyInBasis.version).select('id,updated_at,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,note,result_data').maybeSingle()
    if(saveError||!saved)throw saveError||Error('Resultatet kan ha blitt endra. Opna økta på nytt.')
    setEditing(false);setEditMode(null);setNotice('Personleg distanse er lagra. Lagresultatet er uendra.');await onSaved?.(saved);return
   }
   if(editMode==='performed'){
    if(!performedRevision||!performedBasis||performedBasis.id!==workout.id||performedBasis.memberId!==memberId||performedBasis.updatedAt!==performedRevision||performedBasis.resultData!==JSON.stringify(workout.result_data))throw Error('Resultatet kan ha blitt endra. Opna økta på nytt før du prøver igjen.')
    const correction=performedEmomCorrectionPatch(workout,performedDraft)
    if(correction.issue)throw Error(correction.issue)
    if(correction.unchanged){setEditing(false);setEditMode(null);setNotice('Rekkja er allereie lagra.');return}
    const {data:saved,error:saveError}=await supabase.from('workout_logs').update(correction.patch)
     .eq('id',workout.id).eq('member_id',memberId).eq('updated_at',performedBasis.updatedAt)
     .select('id,member_id,updated_at,result_data').maybeSingle()
    if(saveError||!saved)throw saveError||Error('Resultatet kan ha blitt endra. Opna økta på nytt før du prøver igjen.')
    if(saved.id!==workout.id||!isLaterCorrectionRevision(performedCorrectionRevision(saved,memberId),performedBasis.updatedAt))
      throw Error('Lagringa kunne ikkje stadfestast. Opna økta på nytt før du prøver igjen.')
    setEditing(false);setEditMode(null);setNotice('Utført rekkje er lagra. Sett, tid og WOD er uendra.');await onSaved?.(saved);return
   }
   if(editMode==='team'){
    const correction=samspelCorrectionPatch(workout,teamDraft)
    if(correction.issue)throw new Error(correction.issue)
    // One guarded update of the existing log row; no insert, set write or plan-status mutation.
    const {data,error:saveError}=await supabase.from('workout_logs').update(correction.patch).eq('id',workout.id).eq('member_id',memberId).eq('result_data',JSON.stringify(workout.result_data)).select('id,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,note,result_data').maybeSingle()
    if(saveError||!data)throw saveError||new Error('Resultatet kan ha blitt endra. Opna økta på nytt før du prøver igjen.')
    setEditing(false);setEditMode(null);setNotice('Utøvarbidraga er korrigerte.');await onSaved?.(data);return
   }
   if(editMode==='correction'&&isSamspel)throw new Error('Lagresultat krev eiga korrigering av utøvarbidrag.')
   if(editMode==='correction'&&!form.title.trim())throw new Error('Økta må ha eit namn.')
   if(editMode==='correction'&&!/^\d{4}-\d{2}-\d{2}$/.test(form.workout_date))throw new Error('Vel ein gyldig dato.')
   const patch=afterEntry?{note:[form.note.trim(),...form.system].filter(Boolean).join('\n')}:editMode==='note'?{note:[form.note.trim(),...form.system].filter(Boolean).join('\n')}:{
    title:form.title.trim(),workout_date:form.workout_date,
    note:[form.note.trim(),...form.system].filter(Boolean).join('\n'),
    ...(workout.result_data?.group_calorie_battle?{}:{
    score_rounds:optionalNumber(form.score_rounds),score_reps:optionalNumber(form.score_reps),
    score_time_seconds:optionalNumber(form.score_time_seconds),
    score_load_kg:optionalNumber(form.score_load_kg),
    score_calories:optionalNumber(form.score_calories),
     score_distance:optionalNumber(form.score_distance),
     score_unit:form.score_unit.trim()||'m'
    })
   }
   if(editMode==='correction'&&patch.score_rounds!=null&&!Number.isInteger(patch.score_rounds))throw new Error('Rundar må vera eit heilt tal.')
   if(editMode==='correction'&&patch.score_reps!=null&&!Number.isInteger(patch.score_reps))throw new Error('Reps må vera eit heilt tal.')
   if(editMode==='correction'&&!afterEntry&&workout.format==='AMRAP'&&historical&&savedParts.length===1&&
      (patch.score_rounds!==workout.score_rounds||patch.score_reps!==workout.score_reps)&&
      (patch.score_reps!=null||patch.score_rounds!=null)){
    const result=amrapRepScore(savedParts[0].items||[],patch.score_rounds,patch.score_reps??0,data.prescription_level||'rx')
    if(result&&patch.score_reps==null)patch.score_reps=0
   }
   // Validate all set values before writing anything.
   const changedSets=editMode==='note'?[]:exercises.flatMap(ex=>(ex.workout_sets||[]).flatMap((set,index)=>{
    const draft=setDrafts[set.id]||initialSetValues(set)
    const changes=Object.entries(draft).filter(([key,value])=>String(value??'')!==String(set[key]??''))
    if(!changes.length)return []
    const number=set.set_number??((ex.workout_sets||[]).every(row=>row.set_number==null)?index+1:null)
    return [{id:set.id,exerciseId:ex.id,number,values:Object.fromEntries(changes.map(([key,value])=>[key,key==='time_text'?String(value??'').trim()||null:optionalNumber(value)]))}]
   }))
   const newValues=editMode==='note'?[]:exercises.flatMap(ex=>(addedSets[ex.id]||[]).filter(row=>['reps','load_kg','height_cm','time_seconds','time_text'].some(key=>String(row[key]??'').trim()!=='')).map(row=>({
     workout_exercise_id:ex.id,set_number:row.set_number,reps:optionalNumber(row.reps),
     load_kg:optionalNumber(row.load_kg),height_cm:optionalNumber(row.height_cm),
     time_seconds:optionalNumber(row.time_seconds),time_text:String(row.time_text||'').trim()||null
   })))
   for(const row of [...changedSets.map(s=>s.values),...newValues]){
     if(row.reps!=null&&!Number.isInteger(row.reps))throw new Error('Repetisjonar må vera heile tal.')
     if(row.height_cm!=null&&row.height_cm<=0)throw new Error('Bokshøgd må vera større enn null.')
   }
   const substitutions=editMode==='correction'?exercises.flatMap(ex=>{
    const draft=variantDraft[ex.id];if(!draft?.id)return []
    const choice=variantsFor(ex).find(x=>x.id===draft.id)
    if(!choice)throw Error('Øvingsvarianten er ikkje tilgjengeleg.')
    const snapshot=snapshotFor(ex)
    if(!snapshot||snapshot.exercise_name!==ex.exercise_name)throw Error('Kan ikkje identifisera øvinga sikkert i den lagra økta.')
    return [{ex,choice,snapshot:actualExerciseSnapshot(ex,snapshot,choice,draft.standard||'')}]
   }):[]
   if(editMode==='correction'&&removal){
    if(changedSets.length||newValues.length||substitutions.length||Object.values(confirmedParts).some(Boolean)||JSON.stringify(form)!==JSON.stringify(initialForm(workout)))throw Error('Lagra andre endringar separat. Du kan angra fjerninga først.')
    const {set,exercise}=removal
    const {data:saved,error:err}=await supabase.rpc('gg_remove_saved_set',{p_log:workout.id,p_set:set.id,p_values:Object.fromEntries(['set_number','reps','load_kg','height_cm','time_seconds','time_text'].filter(k=>set[k]!==undefined).map(k=>[k,set[k]])),p_previous:workout.result_data??null,p_index:savedCorrectionSnapshotIndex(data.exercise_results||[],exercises,exercise)??-1})
    if(err||saved?.id!==workout.id)throw err||Error('Kunne ikkje stadfesta fjerning.')
    setRemoval(null);setEditing(false);setEditMode(null);setNotice('Settet er fjerna.');await onSaved?.(saved);return
   }
   if(editMode==='correction'&&workout.result_data&&(changedSets.length||newValues.length||substitutions.length||Object.values(confirmedParts).some(Boolean))){
     const snapshots=mergeSavedExerciseCorrections(data.exercise_results,exercises,changedSets,newValues,substitutions)
     if(!data.group_calorie_battle||snapshots!==undefined||substitutions.length||Array.isArray(data.block_summary))
      patch.result_data={...workout.result_data,...(snapshots!==undefined?{exercise_results:snapshots}:{})}
     const changedBlocks=new Set(substitutions.map(s=>s.snapshot.block_id))
     if(substitutions.length)patch.result_data.prescription_level='scaled'
     if(Array.isArray(data.block_summary)){
      patch.result_data.block_summary=data.block_summary.map(b=>({...b,...(changedBlocks.has(b.id)?{prescription_level:'scaled'}:{}),...(confirmedParts[b.id]?{completed:true,completion_confirmed_by_athlete:true}:{})}))
      const complete=data.source==='handgelenk'?watchAfterEntryComplete(data,patch.result_data.block_summary,workout.format):patch.result_data.block_summary.every(b=>b.completed===true)
      if(Object.values(confirmedParts).some(Boolean)&&complete){patch.result_data.completed=true;patch.result_data.completion_status='completed'}
     }
   }
   if(workout.format==='AMRAP'&&editMode==='correction'&&!afterEntry&&!substitutions.length){
    const original=patch.result_data||workout.result_data
    const updated=correctedAmrapCalories(workout,original,patch)
    if(updated!==original)patch.result_data=updated
   }
   for(const set of changedSets){
    const {data,error:saveError}=await supabase.from('workout_sets').update(set.values).eq('id',set.id).eq('workout_exercise_id',set.exerciseId).select('id').maybeSingle()
    if(saveError||!data)throw saveError||new Error('Eitt sett kunne ikkje lagrast.')
    updatedCount++
   }
   if(newValues.length){
     const {data:created,error:insertError}=await supabase.from('workout_sets').insert(newValues).select('id')
     if(insertError||created?.length!==newValues.length)throw insertError||new Error('Nye sett kunne ikkje stadfestast. Opna økta på nytt før du prøver igjen.')
     updatedCount+=newValues.length
   }
   for(const change of substitutions){
    const {data:updated,error:variantError}=await supabase.from('workout_exercises').update({exercise_id:change.choice.id,exercise_name:change.choice.name,source_text:'Skalert frå '+change.snapshot.substitution.original.exercise_name+(change.snapshot.substitution.standard?' · '+change.snapshot.substitution.standard:'')}).eq('id',change.ex.id).eq('workout_log_id',workout.id).select('id').maybeSingle()
    if(variantError||!updated)throw variantError||Error('Øvingsvarianten kunne ikkje lagrast.')
    updatedCount++
   }
   let write=supabase.from('workout_logs').update(patch).eq('id',workout.id).eq('member_id',memberId)
   if(workout.result_data?.group_calorie_battle&&patch.result_data&&workout.updated_at)write=write.eq('updated_at',workout.updated_at)
   const {data:savedWorkout,error:saveError}=await write.select('id,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,note,result_data').single()
   if(saveError||!savedWorkout)throw saveError||new Error('Økta kunne ikkje lagrast.')
   setEditing(false);setEditMode(null);setNotice(editMode==='note'?'Notatet er lagra i treningsloggen.':'Korrigeringane er lagra i treningsloggen.')
   await onSaved?.(savedWorkout)
  }catch(saveError){
   setError((saveError.message||'Kunne ikkje lagra økta.')+(updatedCount?' Nokre sett kan vera oppdaterte. Opna økta på nytt for å kontrollera.':''))
  }finally{setSaving(false)}
 }

 return <div className="modal-backdrop workout-detail-backdrop" role="presentation" onClick={requestBack}>
  <ResultInputContext.Provider value={inputPad}><section ref={dialogRef} onKeyDown={onDetailKey} className={'workout-detail-dialog'+(inputPad.custom&&inputPad.active?' gg-result-pad-open':'')} role="dialog" aria-modal="true" aria-label="Detaljar om treningsøkt" onClick={event=>event.stopPropagation()}>
   <header className="workout-detail-header">
    <button type="button" className="workout-detail-back" onClick={requestBack}><ArrowLeft size={19}/> Tilbake</button>
    <span className="workout-detail-header-tag">{workout.detailLoading?<LoaderCircle className="spin" size={14} aria-hidden="true"/>:<CompletionMark size={14} aria-hidden="true"/>} {workout.detailLoading?'Hentar øktresultatet':workout.detailError?'Resultatet kunne ikkje hentast':completion==='Fullført'&&adapted?'Fullført med tilpassing':completion||'Gjennomføring ikkje stadfesta'}</span>{victories.length>0&&<span className="gg-pr-marker" title={victories.map(p=>p.label+' '+p.load_kg+' kg').join(' · ')}><Trophy size={14}/> PR</span>}
    {!editing&&<div className="workout-detail-options"><button type="button" ref={menuButtonRef} className="workout-detail-more" aria-expanded={menuOpen} aria-label="Fleire val for økta" disabled={workout.detailLoading||!!workout.detailError||deleting} onClick={()=>setMenuOpen(value=>!value)}><MoreHorizontal size={22}/></button>{menuOpen&&<div className="workout-detail-menu"><button type="button" onClick={()=>beginEdit('note')}><Edit3 size={15}/> Rediger notat</button>{(canAfterEntry||isSynchron)&&<button type="button" onClick={()=>beginEdit('correction')}><Trophy size={15}/> Rett resultat</button>}{!!performedParts.length&&<button type="button" onClick={beginPerformed}><Edit3 size={15}/> Rett utført kompleks</button>}<button type="button" className="workout-detail-menu-delete" onClick={deleteWorkout}><Trash2 size={15}/> Slett økt og tilknytte PR</button></div>}</div>}
   </header>
   <div className="workout-detail-scroll">
    <div className="workout-detail-intro">
     <span className="section-kicker">DI TRENINGSLOGG</span>
     <h2 ref={titleRef} tabIndex={-1}>{editing?(editMode==='battle'?'Rediger lagresultat':editMode==='buyin'?'Mi Buy-in-distanse':editMode==='note'?'Rediger notat':editMode==='performed'?'Rett utført kompleks':afterEntry?'Fullfør resultatregistrering':'Korriger feil i økta'):workout.title||'Treningsøkt'}</h2>
     <div className="workout-detail-subtitle"><CalendarDays size={15}/>{dateLabel(workout.workout_date)}<span>·</span>{workout.format||'Trening'}</div>
     {!workout.detailLoading&&!workout.detailError&&<WorkoutTeammate workout={workout} memberId={memberId}/>}
    </div>
    {error&&<div className="auth-error" role="alert">{error}</div>}
    {notice&&<div className="auth-message" role="status">{notice}</div>}
    {editing?<form id="workout-detail-edit-form" onSubmit={save} onFocusCapture={inputPad.onFormFocus} className="workout-detail-form">
     {editMode!=='note'&&<button type="button" className="gg-history-keypad-mode" aria-pressed={inputPad.custom} onClick={inputPad.toggleCustom}>{inputPad.custom?'Skriv direkte':'Bruk eige taltastatur'}</button>}
     {editMode==='battle'?<BattleMachines battle={data.group_calorie_battle} edit={battleEdit} access={access} onChange={changeMachine} busy={saving}/>:editMode==='metrics'?<section className="workout-detail-edit-card"><h3>Øktintensitet og faktisk tid</h3><label>Faktisk tid (minutt, valfritt)<ResultNumberInput field="session-minutes" aria-label="Faktisk tid i minutt" value={metricDraft.minutes} onValueChange={value=>setMetricDraft(d=>({...d,minutes:value}))} placeholder="Bruk registrert timer dersom tilgjengeleg"/></label><label>Opplevd intensitet (RPE 1–10)<select value={metricDraft.rpe} onChange={e=>setMetricDraft(d=>({...d,rpe:e.target.value}))}><option value="">Ikkje registrert</option>{Array.from({length:10},(_,i)=>i+1).map(n=><option key={n} value={n}>{n}{n===1?' · svært lett':n===3?' · moderat':n===5?' · hard':n===7?' · svært hard':n===10?' · maksimal innsats':''}</option>)}</select></label><small>Berre faktisk tid og eiga vurdering. Ingen endring av konkurranseresultat.</small></section>:editMode==='buyin'?<section className="workout-detail-edit-card"><h3>Mine meter</h3><small>Før faktisk utført distanse. Lagresultatet og tida blir ikkje endra. Tomt felt betyr ikkje registrert.</small><ResultNumberInput floatingLabel="Mine meter" aria-label="Mine meter" decimal value={buyInDraft} onValueChange={setBuyInDraft} placeholder="Ikkje registrert"/></section>:editMode==='performed'?<section className="workout-detail-edit-card" aria-label="Utført kompleks">
      <h3>Øvingar i same intervall</h3>
      <small>Før det du gjorde i eitt intervall, i rett rekkjefølgje. Det endrar ikkje tid, sett, rundar, skår eller WOD-en i biblioteket.</small>
      {performedParts.length>1&&<label>Øktdel<select value={performedDraft?.blockId||''} onChange={e=>choosePerformedPart(e.target.value)}><option value="">Vel del</option>{performedParts.map(part=><option key={part.id} value={part.id}>{part.title}</option>)}</select></label>}
      {selectedPerformed&&<>
       <p>{selectedPerformed.title} · {formatWorkoutSeconds(selectedPerformed.intervalSeconds)} per intervall · {formatWorkoutSeconds(selectedPerformed.elapsed)} registrert tid</p>
       {performedDraft.steps.map((row,index)=><div key={index} className={'acta-performed-row'+(performedDraft.steps.length>2?' removable':'')}>
        <label>{index+1}. Øving<select aria-label={'Øving '+(index+1)} value={row.choice} onChange={e=>changePerformedStep(index,{choice:e.target.value})}><option value="">Vel øving</option>{selectedPerformed.choices.map(option=><option key={option.id} value={option.id}>{option.exercise_name}</option>)}</select></label>
        <label>Reps<ResultNumberInput aria-label={'Reps i øving '+(index+1)} field="performed-reps" value={row.reps} placeholder="–" onValueChange={value=>changePerformedStep(index,{reps:value})}/></label>
        {performedDraft.steps.length>2&&<button type="button" className="secondary-button acta-performed-remove" aria-label={'Fjern øving '+(index+1)} onClick={()=>setPerformedDraft(d=>({...d,confirmed:false,steps:d.steps.filter((_,i)=>i!==index)}))}><Trash2 size={16} aria-hidden="true"/></button>}
       </div>)}
       {performedDraft.steps.length<12&&<button type="button" className="secondary-button" onClick={()=>setPerformedDraft(d=>({...d,confirmed:false,steps:[...d.steps,blankPerformed()]}))}>Legg til øving</button>}
       <label className="acta-performed-confirm"><input type="checkbox" checked={performedDraft.confirmed} onChange={e=>setPerformedDraft(d=>({...d,confirmed:e.target.checked}))}/><span>Eg stadfestar at eg gjorde øvingane i denne rekkja, i same intervall.</span></label>
      </>}
     </section>:editMode==='team'?<section className="workout-detail-edit-card"><h3>Korriger utøvarbidrag</h3><small>Berre faktiske bidrag. Gjennomføringsstatus, felles klokke og planlenkjer blir ikkje endra. Utøvarnummer er ikkje medlemsidentitet.</small>{Array.from(new Set(samspelCorrectionFields(workout).map(f=>f.slot))).map(slot=><details key={slot} open={slot===1||slot===samspelCorrectionFields(workout)[0]?.slot||undefined}><summary>{samspelCorrectionFields(workout).find(f=>f.slot===slot)?.groupLabel||'Utøvar '+slot}</summary><div className="workout-detail-edit-grid">{samspelCorrectionFields(workout).filter(f=>f.slot===slot).map(f=><label key={f.key}>{f.label}{f.kind==='status'?<select value={teamDraft[slot]?.[f.key]??''} onChange={e=>setTeamDraft(prev=>({...prev,[slot]:{...prev[slot],[f.key]:e.target.value}}))}><option value="">Vel status</option><option value="done">Utført</option><option value="partial">Delvis</option><option value="skipped">Ikkje utført</option></select>:<ResultNumberInput aria-label={(f.groupLabel||'Utøvar '+slot)+' · '+f.label} decimal={f.kind==='decimal'} negative={f.min<0} value={teamDraft[slot]?.[f.key]??''} onValueChange={value=>setTeamDraft(prev=>({...prev,[slot]:{...prev[slot],[f.key]:value}}))} placeholder="–"/>}</label>)}</div></details>)}</section>:<div className="workout-detail-edit-card"><h3>{editMode==='note'?'Mine notat':'Om økta'}</h3>{editMode==='correction'&&!afterEntry&&<><FloatingLabelInput label="Namn" required maxLength={120} value={form.title} onChange={e=>setForm(v=>({...v,title:e.target.value}))}/><label>Dato<DnaDateTimeInput type="date" required value={form.workout_date} onChange={e=>setForm(v=>({...v,workout_date:e.target.value}))}/></label></>}<FloatingLabelInput multiline label="Mine notat" rows={3} value={form.note} onChange={e=>setForm(v=>({...v,note:e.target.value}))} hint="Korleis gjekk økta?"/></div>}
     {editMode==='correction'&&<><p className="workout-detail-correction-warning">Rett berre resultat du faktisk gjennomførte. Målbare PR-ar blir rekna om frå den oppdaterte treningsloggen når PR-senteret blir lasta på nytt. Manuellt lagra PR-notat blir ikkje endra.</p>{!afterEntry&&!battle&&<details className="workout-detail-edit-card workout-detail-score-editor"><summary><Trophy size={17}/> Korriger resultat</summary><div className="workout-detail-edit-grid">{[
      ['score_rounds','Rundar'],['score_reps','Ekstra reps'],['score_time_seconds','Sluttid (sek)'],
      ['score_load_kg','Tungaste løft (kg)'],['score_calories','Kaloriar'],['score_distance','Avstand']
     ].map(([field,label])=><label key={field}>{label}<ResultNumberInput aria-label={label} decimal={!['score_rounds','score_reps'].includes(field)} value={form[field]} onValueChange={value=>setForm(v=>({...v,[field]:value}))} placeholder="Ikkje registrert"/></label>)}<label>Eining for avstand<input value={form.score_unit} maxLength={12} onChange={e=>setForm(v=>({...v,score_unit:e.target.value}))}/></label></div><small>Rett oppføringar blir viste i Benchmark-PR dersom WOD-en er merkt Benchmark-WOD.</small></details>}
     {afterEntry&&recordedParts.map(b=>{
      const saved=savedParts.find(p=>p.id===b.id)
      const {elapsed,amrapDuration}=reportPartTiming({...saved,format:saved?.format||b.format,score:b},historical)
      return <section className="workout-detail-edit-card" key={b.id}>
       <strong>{b.title||b.format}{elapsed?' · '+elapsed:amrapDuration?' · planlagt '+amrapDuration:''}</strong>
       {b.completed!==true&&<label><input type="checkbox" checked={!!confirmedParts[b.id]} onChange={e=>setConfirmedParts(v=>({...v,[b.id]:e.target.checked}))}/> Eg stadfestar at denne delen vart fullført</label>}
      </section>
     })}
     <div className="workout-detail-exercises-head"><h3><Dumbbell size={18}/> Øvingar og sett</h3><span>{shownExercises.length} øvingar</span></div>
     {sourceStatus&&<p className="workout-finish-help">{sourceStatus}</p>}
     {exercises.some(ex=>suggestedCompletedRoundSets(workout,exercises,ex)?.length>0)&&<section className="workout-detail-edit-card"><small>Klokka har registrert fullførte rundar. Stadfest berre dersom alle dei planlagde repetisjonane faktisk vart utførte.</small><button type="button" className="secondary-button" onClick={fillMissingRoundSets}>Fyll manglande sett frå fullførte rundar</button></section>}
     {sourceSchema&&<button type="button" className="secondary-button" onClick={fillPlannedEmom}><Dumbbell size={16}/> Hent planlagde EMOM-sett og reps</button>}
     <p className="workout-finish-help">Kontroller kvar øving. Legg til sett der resultat manglar; inga vekt blir gjetta.</p>
     {removal&&<p role="status">{removal.exercise.exercise_name} · sett {removal.set.set_number} blir fjerna når du lagrar. <button type="button" onClick={()=>setRemoval(null)}>Angra</button></p>}
     <div className="workout-detail-exercise-list">
      {shownExercises.map((exercise,index)=><article className="workout-detail-exercise" key={exercise.id}>
       <div className="workout-detail-exercise-title"><span>{String(index+1).padStart(2,'0')}</span><strong><ExerciseMark exercise={exercise} size={28}/> {exercise.exercise_name}</strong></div>
       {variantsFor(exercise).length>0&&<div className="workout-detail-edit-card"><label>Faktisk utført øving<select value={variantDraft[exercise.id]?.id||''} onChange={e=>setVariantDraft(v=>({...v,[exercise.id]:{id:e.target.value,standard:''}}))}><option value="">{exercise.exercise_name} · uendra</option>{variantsFor(exercise).filter(x=>x.id!==exercise.exercise_id).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>{variantDraft[exercise.id]?.id&&<label>Standard / oppsett (t.d. ringhøgd, fotplassering, strikk)<input maxLength={120} value={variantDraft[exercise.id]?.standard||''} onChange={e=>setVariantDraft(v=>({...v,[exercise.id]:{...v[exercise.id],standard:e.target.value}}))}/></label>}</div>}
       {afterEntry&&!exercise.workout_sets?.length&&<div className="workout-detail-edit-grid">{[['count','Sett'],['reps','Reps / mønster'],['load','Kg per sett']].map(([field,label])=><ResultNumberInput key={field} floatingLabel={label} aria-label={exercise.exercise_name+' · '+label} pattern={field==='reps'} decimal={field==='load'} field={'batch-'+field} placeholder={field==='reps'?'6 eller 21-15-9':''} value={batchDraft[exercise.id]?.[field]||''} onValueChange={value=>setBatchDraft(v=>({...v,[exercise.id]:{...v[exercise.id],[field]:value}}))}/>)}<button type="button" className="secondary-button" onClick={()=>batchSets(exercise)}>Fyll inn sett</button></div>}
       {[...(exercise.workout_sets||[])].sort((a,b)=>a.set_number-b.set_number).map(set=><div className="workout-detail-edit-set" key={set.id}>
        <span>Sett {set.set_number}{editMode==='correction'&&!afterEntry&&!workout.class_live_session_id&&exercise.workout_sets.length>1&&<button className="text-button" type="button" disabled={saving||!!removal&&removal.set.id!==set.id} onClick={()=>setRemoval(removal?null:{exercise,set})}>{removal?.set.id===set.id?'Angra fjerning':'Fjern'}</button>}</span>
        {[['reps','Reps'],['load_kg','Kg'],['height_cm','Cm'],['time_seconds','Sek']].map(([field,label])=><ResultNumberInput key={field} floatingLabel={label} aria-label={label+' · sett '+set.set_number+' · '+exercise.exercise_name} decimal={field!=='reps'} field={field} value={setDrafts[set.id]?.[field]??''} onValueChange={value=>setField(set.id,field,value)}/>)}
        <label className="workout-detail-edit-time">Tidsnotat<input aria-label={'Tidsnotat for sett '+set.set_number} value={setDrafts[set.id]?.time_text??''} onChange={e=>setField(set.id,'time_text',e.target.value)}/></label>
       </div>)}
       {(addedSets[exercise.id]||[]).map(row=><div className="workout-detail-edit-set" key={row.localId}>
        <span>Sett {row.set_number} · nytt</span>
        {[['reps','Reps'],['load_kg','Kg'],['height_cm','Cm'],['time_seconds','Sek']].map(([field,label])=><ResultNumberInput key={field} floatingLabel={label} aria-label={label+' · nytt sett '+row.set_number+' · '+exercise.exercise_name} decimal={field!=='reps'} field={field} value={row[field]??''} onValueChange={value=>updateAdded(exercise.id,row.localId,field,value)}/>)}
        <label className="workout-detail-edit-time">Tidsnotat<input value={row.time_text??''} onChange={e=>updateAdded(exercise.id,row.localId,'time_text',e.target.value)}/></label>
        <button type="button" className="secondary-button" onClick={()=>setAddedSets(prev=>({...prev,[exercise.id]:(prev[exercise.id]||[]).filter(x=>x.localId!==row.localId)}))}>Fjern nytt sett</button>
       </div>)}
       <button type="button" className="secondary-button" onClick={()=>addSet(exercise)}><Dumbbell size={15}/> Legg til sett</button>
      </article>)}
     </div></>}
    </form>:workout.detailLoading?<div className="training-state" role="status"><LoaderCircle className="spin" size={17}/> Hentar øktresultatet …</div>:workout.detailError?<div className="auth-error" role="alert">{workout.detailError}</div>:<>
     {battle&&<BattleMachines battle={data.group_calorie_battle} access={access} onEdit={['owner','shared'].includes(access)?editBattle:null} retry={()=>setAccessRetry(n=>n+1)}/>}
     {resultStats.filter(stat=>!['Rundar','Ekstra reps'].includes(stat.label)||relevantRoundScore&&(!report||report.showOverall)).length>0&&<div className="workout-detail-stats">{resultStats.filter(stat=>!['Rundar','Ekstra reps'].includes(stat.label)||relevantRoundScore&&(!report||report.showOverall)).map(stat=><div key={stat.label}><span>{stat.label}</span><strong>{stat.value}</strong></div>)}</div>}
     {topStats.length>0&&<div className="acta-overview">{topStats.map(stat=><div key={stat.label}><small>{stat.label}</small><strong>{stat.value}</strong></div>)}</div>}
     {!workout.detailLoading&&!workout.detailError&&!isSynchron&&data&&workout.result_data&&<div className="gg-edel-detail-metrics"><span><small>Registrert tid</small><strong>{durationLabel(sessionDuration(workout))}</strong></span><span><small>Eigen RPE</small><strong>{sessionRpe(workout)??'–'}</strong></span><button type="button" className="secondary-button" onClick={beginMetrics}>Rett tid / RPE</button></div>}
     {canAfterEntry?<button type="button" className="primary-button" onClick={()=>beginEdit('correction',true)}><Edit3 size={17}/> Fullfør resultatregistrering</button>:!workout.detailLoading&&!workout.detailError&&!isSynchron&&<button type="button" className="acta-edit-result" onClick={()=>beginEdit('correction')}><Edit3 size={15}/> {battle?'Rett eigne sett':'Rett resultat'}</button>}
 
     {buyIn&&<section className="workout-detail-timing" aria-label="Buy-in · lag og personleg resultat"><h3>Buy-in · lag og personleg resultat</h3><p>Planlagd lagdistanse: {buyIn.planned_team_meters} m</p><p>Stadfesta lagdistanse: {buyIn.team_meters==null?'Ikkje stadfesta':buyIn.team_meters+' m'}</p><p>Mine meter: {buyIn.personal_meters==null?'Ikkje registrert':buyIn.personal_meters+' m'}</p><button type="button" className="secondary-button" disabled={workout.detailLoading||!!workout.detailError||deleting} onClick={beginBuyIn}><Edit3 size={15}/> Registrer mine meter</button></section>}
      {isSynchron&&<SynchronDisposition timeline={synchronHistoryTimeline(workout)}/>}
     {Array.isArray(data.skill_practice)&&data.skill_practice.length>0&&<section className="workout-detail-timing" aria-label="Ferdigheitstrening"><h3>Progresjonstrening</h3>{data.skill_practice.filter(p=>['practiced','skipped'].includes(p.status)).map(p=><div className="gg-skill-progress-row" key={p.block_id}><div><strong>{p.title||p.concept_id}</strong><small>Steg {p.stage} · {p.status==='practiced'?'Øvd':'Hoppa over'}</small></div></div>)}<small>Øvingshistorikk, ikkje PT-godkjend meistring.</small></section>}
     {isSynchron&&<section className="workout-detail-timing" aria-label="Samspel · mitt resultat"><h3>Samspel · mitt resultat</h3><p>{data.completed===true?'Lagets mål nådd':'Delvis / ikkje stadfesta fullført'}{Number.isFinite(data.elapsed_seconds)?' · Felles økttid '+formatWorkoutSeconds(data.elapsed_seconds):''}</p><small>Individuelt kontrollert bidrag. Estimat og sjølvrapporterte lagbidrag gir ikkje personleg rekord.</small>{synchronRows.length===0?<p>Individuelle resultatdata manglar eller har ukjent versjon.</p>:synchronRows.map((row,i)=><article key={i} className="workout-detail-edit-card"><strong>{row.exercise_name}</strong><p>{row.amount===null?'Ukjend mengd':row.amount+' '+({reps:'reps',seconds:'sek',meters:'m',calories:'cal'}[row.unit])} · {row.quality==='confirmed'?'Sjølvrapportert faktisk mengd':row.quality==='estimated'?'Estimert':'Ukjend'}</p><small>Arbeidsbolk {formatWorkoutSeconds(Math.round(row.assigned_seconds))}{row.team_actual!==null?' · Lagresultat '+row.team_actual+' '+({reps:'reps',seconds:'sek',meters:'m',calories:'cal'}[row.unit]):''}</small>{row.segments.length>0&&<details><summary>Belastning og arbeidsbolkar</summary>{row.segments.map((seg,j)=><p key={j}>{formatWorkoutSeconds(Math.round(seg.seconds))} · {seg.variant}{seg.loadKg!==null?' · '+seg.loadKg+' kg':''}{seg.relativeLoad&&<small> · {seg.relativeLoad.percent} % av dokumentert 1RM ({seg.relativeLoad.referenceKg} kg, {seg.relativeLoad.ageDays} dagar før økta)</small>}</p>)}</details>}</article>)}</section>}
     {partnerReadbackMode&&<p className="workout-detail-timing">Partnarformat: {partnerReadbackMode}</p>}
     {data.samspel&&<section className="workout-detail-timing"><h3>Samspel · lagresultat</h3><p>{data.completed===false||data.completion_status==='incomplete'?'Delvis / ikkje stadfesta':data.completed===true?'Registrert fullført':'Gjennomføringsstatus ikkje registrert'}</p>{data.samspel.main_track==='relay'&&workout.score_rounds!=null&&<p>{workout.score_rounds} fullførte lagrundar</p>}{!data.samspel.main_track&&workout.score_rounds!=null&&<p>{workout.score_rounds} rundar{workout.score_reps!=null?' + '+workout.score_reps+' reps':''}</p>}{['quality','emom',undefined].includes(data.samspel.main_track)&&!Array.isArray(data.samspel.station_tasks)&&<p>{data.samspel.metric==='distance'?workout.score_distance!=null?workout.score_distance+' m':'Distanse ikkje registrert':workout.score_calories!=null?workout.score_calories+' cal':'Kaloriar ikkje registrerte'}</p>}<small>Lagresultat, ikkje individuell prestasjon. Sjå registrerte utøvarbidrag nedanfor.</small></section>}<SamspelParticipantResults samspel={workout.result_data?.samspel}/>{compositeSamspel&&data.samspel_blocks.map(part=><section className="workout-detail-timing" key={part.block_id}><h3>{part.title} · Samspel</h3><p>{part.completed?'Registrert fullført':'Delvis / ikkje utført'}{part.distance!=null?' · '+part.distance+' m':''}{part.calories!=null?' · '+part.calories+' cal':''}{part.relay_rounds!=null?' · '+part.relay_rounds+' lagrundar':''}</p><SamspelParticipantResults samspel={part.samspel}/></section>)}{report&&<ActaReport key={workout.id} report={report} historical={historical} teamScore={data.team_score===true} victories={victories} performed={performedReadback}/>}     {!workout.detailLoading&&!workout.detailError&&<details className="acta-aux"><summary><Activity size={18}/><span>Muskelkart<small>Øvingsprofil</small></span><ChevronDown className="acta-chevron" size={17}/></summary><div className="acta-aux-content">{isSynchron?<AnatomyEvidence observedSegments={synchronHistoryExposure(workout)} scope="Observerte Samspel-bolkar"/>:canUseWorkoutAnatomy(workout)?<><AnatomyEvidence exercises={workoutAnatomyExercises(workout)} scope="Registrert personleg arbeid" compact/>{!documentedExerciseRows(workoutAnatomyExercises(workout)).length&&anatomyPlan.length>0&&<AnatomyEvidence exercises={anatomyPlan} scope="Lagra øvingsplan · ikkje stadfesta utført" planned compact/>}</>:<AnatomyEvidence exercises={anatomyPlan.length?anatomyPlan:ptSessionMuscleItems(workout)} scope="Lagøkta · øvingsprofil" planned compact/>}</div></details>}{note.personal&&<details className="acta-aux"><summary><FileText size={18}/><span>Notat frå økta<small>{note.personal.split('\n')[0]}</small></span><ChevronDown className="acta-chevron" size={17}/></summary><div className="acta-aux-content"><p className="acta-note-text">{note.personal}</p></div></details>} {!isSamspel&&!report&&(workout.result_data?.flow_session_status==='done'||workout.result_data?.flow_completion?.length>0)&&<section className="workout-detail-timing"><h3>Gjennomføring</h3>{workout.result_data.flow_session_status==='done'&&<p>Økta er stadfesta utført.</p>}{(workout.result_data.flow_completion||[]).map(part=><div key={part.id}><strong>{part.title}</strong><p>{part.status==='done'?'Utført':part.status==='partial'?'Delvis utført':'Ikkje utført'}</p></div>)}</section>}{!isSamspel&&!report&&primaryResults.length>0&&<section className="workout-detail-timing"><h3>Hovudresultat per del</h3>{primaryResults.map((result,index)=><div key={result.block_id||index}><strong>{result.title}</strong><p>{result.label}: {result.type==='none'?'Ingen score':result.value==null?'Ikkje registrert':result.type==='completion'?({complete:'Gjennomført',partial:'Delvis',failed:'Ikkje gjennomført'}[result.value]||'Ikkje registrert'):result.value+' '+(result.unit||'')}</p></div>)}</section>}
     {!isSamspel&&!report&&complexResults.length>0&&<section className="workout-detail-timing"><h3>Kompleksresultat</h3>{complexResults.map((result,i)=><div key={i}><strong>{result.name}</strong><p>Tyngste godkjende: {result.best_load_kg==null?'Ikkje registrert':result.best_load_kg+' kg'} · {result.completed} fullførte · {result.partial} delvise · {result.failed} mislukka</p></div>)}</section>}
     {(splitSeconds.length>0||note.system.length>0)&&<details className="acta-aux"><summary><Clock3 size={17}/><span>Timer og rundetider</span><ChevronDown className="acta-chevron" size={17}/></summary><div className="acta-aux-content">{note.system.filter(line=>!/^Mellomtider:/i.test(line)).map((line,index)=><p key={index}>{line}</p>)}{splitSeconds.length>0?<div className="workout-detail-splits">{splitSeconds.map((seconds,index)=><span key={index}>R{index+1} <b>{formatWorkoutSeconds(seconds)}</b></span>)}</div>:note.system.filter(line=>/^Mellomtider:/i.test(line)).map((line,index)=><p key={index}>{line}</p>)}</div></details>}
     {!isSamspel&&!report&&<div className="workout-detail-exercises-head"><h3><Dumbbell size={18}/> Øvingar og sett</h3><span>{shownExercises.length} øvingar</span></div>}
     {!isSamspel&&!report&&<div className="workout-detail-exercise-list">{shownExercises.map((exercise,index)=><article className="workout-detail-exercise" key={exercise.id}>
      <div className="workout-detail-exercise-title"><span>{String(index+1).padStart(2,'0')}</span><strong><ExerciseMark exercise={exercise} size={28}/> {exercise.exercise_name}</strong></div>
      {exercise.source_text&&<p>{exercise.source_text}</p>}
      <div className="workout-detail-set-list">{[...(exercise.workout_sets||[])].sort((a,b)=>a.set_number-b.set_number).map(set=><div key={set.id}><span>Sett {set.set_number}</span><strong>{formatWorkoutSet(set)}</strong></div>)}</div>
     </article>)}</div>}
     {!isSamspel&&!report&&!workout.detailLoading&&!shownExercises.length&&<div className="empty-state">Ingen øvingsdetaljar er lagra på denne økta.</div>}
    </>}
   </div>
   {editing&&inputPad.custom&&inputPad.active&&<ResultInputPad pad={inputPad}/>}
   {editing&&<footer className="workout-detail-footer"><button type="button" className="workout-detail-cancel" disabled={saving} onClick={cancelEdit}><X size={17}/> Avbryt</button><button type="submit" form="workout-detail-edit-form" className="workout-detail-save" disabled={saving}>{saving?<LoaderCircle className="spin" size={16}/>:<Save size={17}/>} {saving?'Lagrar …':'Lagre endringar'}</button></footer>}
  </section></ResultInputContext.Provider>
 </div>
}
