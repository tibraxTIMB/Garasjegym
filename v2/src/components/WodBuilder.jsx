import {battlePlan} from '../lib/groupCalorieBattle.js'
import {supportsMax,maxLabel,setMaxDose,maxPrescription} from '../lib/ergMax.js'
import {canChooseTwoWeights} from '../lib/weightChoice.js'
import {trainingGoal} from '../lib/partInstruction.js'
import {ownedPersonal} from '../lib/ownedPersonal.js'
import OwnWodRecoveryReview from './OwnWodRecoveryReview.jsx'
import {useHoldMenu} from './WodStudioSurface.jsx'
import GroupStationBuilder from './GroupStationBuilder.jsx'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {deathByDoseLevels,deathByRepPreview} from '../lib/deathBy.js'
import {wodPartCopies} from '../lib/wodPartCopies.js'
import DesktopWodWorkbench from './DesktopWodWorkbench.jsx'
import EmomMatrix from './EmomMatrix.jsx'
import ComplexComposer from './ComplexComposer.jsx'
import PartBasics from './PartBasics.jsx'
import {BOX_HEIGHT_PRESETS,boxHeightExercise,boxHeightDefaults,prescribedHeight,prescribedHeightLabel,prescribedKgLabel,prescribedImplementCount} from '../lib/doseProfile.js'
import {DnaChoice} from './DesignDNA.jsx'
import {authorizeLibrary,same,stableJson} from '../lib/stacheldraht.js'
import {applyQualityStarter,isMetconCandidate,hasQualityDuration} from '../lib/qualityPrescription.js'
import { isMobilityExercise } from '../lib/exerciseQuality.js'
import {randomWodName,uniqueWodName} from '../lib/wodNaming.js'
import {ZUENDUNG_PRESETS,buildZuendung,compositePartLabel} from '../lib/zuendung.js'
import WarmupGuide from './WarmupGuide.jsx'
import {equipmentItemsForSamspel,equipmentPlanSnapshot} from '../lib/equipmentPreparation.js'
import {qualityRowConfig,activeRecoveryConfig,engineSwapConfig,doubleEmomConfig,ironTwinsConfig,youGoIGoConfig,teamChipperConfig,sharedChipperTarget,chipperUnit,samspelTemplateOptions,samspelTemplateName,samspelTemplateChoice,samspelPairedEmom,samspelChipper,samspelRelay,samspelRecovery,samspelNoncompetitive,samspelDouble,samspelClockedEmom,samspelStrength,samspelEmom,samspelQuality,samspelConfig,samspelIssue,samspelScoring,samspelWithCount,samspelWithSwitch,samspelRoundInstruction,samspelMixed,samspelWithStations,samspelStationRows,samspelStationCapacityKeys,SAMSPEL_STATION_TASKS,SAMSPEL_TASKS,SAMSPEL_METRICS} from '../lib/samspel.js'
import {architectSections,architectDose,architectDoseIssue,hydrateArchitectLevels,logicalArchitectParts,logicalPartLabel,nextMainPartLabel} from '../lib/wodArchitect.js'
import ExerciseMark from './ExerciseMark.jsx'
import CompactExerciseControls from './CompactExerciseControls.jsx'
import WodPickerInfo from './WodPickerInfo.jsx'
import {matchesPickerEquipment,pickerSearchMatch,pickerViewMatch,readPickerRecent,rememberPickerRecent} from '../lib/exercisePicker.js'
import {partWorkOptions,partWorkIntent,partWorkPatch,partWorkLabel} from '../lib/partWorkIntent.js'
import './wod-architect.css'
import './klarwerk-wod.css'
import './wod-picker-repair.css'
import {insertFlowPart,moveFlowPart,orderFlowRows} from '../lib/flowPartOrder.js'
import RoundRepControl from './RoundRepControl.jsx'
import SharedPartDose from './SharedPartDose.jsx'
import {sharedPartDosePatch} from '../lib/sharedPartDose.js'
import AmrapLadderControl,{AmrapLadderReview} from './AmrapLadderControl.jsx'
import {amrapLadderLabel,amrapLadderReps,readAmrapLadder} from '../lib/amrapLadder.js'
import {sharedRoundReps,applyRoundReps} from '../lib/roundReps.js'
import {decodeAmrapMatrix,encodeAmrapMatrix} from '../lib/amrapMatrix.js'
import AmrapMatrixControl,{AmrapMatrixReview} from './AmrapMatrixControl.jsx'
import {formatCardTime} from '../lib/wodCard.js'
import {prepCardioExercise,prepAlternativeIdentity} from '../lib/prepAlternatives.js'
import {copyWodPart} from '../lib/programReuse.js'
import {BLOCK_SCORE_OPTIONS,blockScoreDefinition} from '../lib/compositeWod.js'
import {FLOW_PURPOSES,FLOW_REPORTING,flowPurpose,flowReporting} from '../lib/workoutFlow.js'
import {buildCustomComplex,canAddComplex} from '../lib/wodComplexes.js'
import {useEffect,useId,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {Plus,Search,Trash2,ArrowUp,ArrowDown,Save,LoaderCircle,WandSparkles,Dices,Info,Copy,Dumbbell,X,Timer,Layers,Flag,ListChecks,Repeat,Activity,Clock,Users,User,ArrowLeft,ArrowRight,Settings2,RefreshCw,Pause,CheckCircle2,ChevronRight,SlidersHorizontal} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {openWodSessionDraft,wodSessionDraftKey} from '../lib/wodSessionDraft.js'
import {addWodSortOrder,getWodSchemaItems,moveWodItemByKey,sortWodItems} from '../lib/wodOrdering.js'
import {COMPLEX_EXERCISES,formatComplexSequence} from '../lib/wodComplexes.js'
import {fixedIntervalSummary,fixedIntervalLabel,intervalAdvice,clockLabel,isFixedInterval} from '../lib/wodFormatAdvisor.js'
import { createWodEngineConfig, buildLegacyCompatibleBlock, normalizeWodEngine, scoreForWodFormat, scoreForWodPart, PARTICIPATION_MODES, COLLABORATION_MODES, SCORE_TYPES, isEmomFormat, emomIntervalSeconds, emomDisplayLabel, emomLayoutSlots } from '../lib/wodEngine.js'
import { getFixedSlotTimerState } from '../lib/timerClock.js'
import { wodFormatNeedsTime } from '../lib/wodTimeDial.js'
import { applySharedReps, hasIndependentReps, inheritRxDoseFields  ,matchingPrepDoseLevels} from '../lib/wodReps.js'
import { rowingDosePatch, syncRowPrescription } from '../lib/rowingPrescription.js'
import { WOD_SIDE_OPTIONS, getWodSideLabel, getWodSideMode, isSideSelectableExercise } from '../lib/wodSides.js'
import { exerciseBrowseCategory } from '../lib/exerciseCategories.js'
import {clampWodDuration} from '../lib/wodTimeDial.js'
import {COMPOSITE_FORMAT, COMPOSITE_BLOCK_FORMATS, defaultCompositeBlocks, compositeBlockDuration, compositeTotalSeconds, sharedBuyInCap, validateCompositeBlocks, isOpenTechniquePart, compositeDoubleTracks, compositeIronTwinsDose, compositeChipperTargets, normalizeCompositeEmom, compositeBlockForTimer, isValidRirTarget, COMPOSITE_INTERVAL_FORMATS, COMPOSITE_STRENGTH_FORMATS} from '../lib/compositeWod.js'
import {prepareLibraryWodPart,prepareLibraryWarmup} from '../lib/compositeLibrary.js'
import {mainPartFromDraft,singleDraftFromPart} from '../lib/naturalWodComposition.js'
import './wod-ordering.css'
import './wod-builder-contrast.css'
import './wod-wizard-refine.css'
import CompactDoseGrid,{InlineDoseInput} from './CompactDoseGrid.jsx'
import WodPartTiming,{PartNumberField} from './WodPartTiming.jsx'
import {savedLibraryCategories,resolveLibraryCategory,libraryCategoryForEdit} from '../lib/wodLibraryCategories.js'
import {StudioFormatPicker,StudioNameField,StudioClockField} from './WodStudioSurface.jsx'
import {studioTemplates,studioTemplateSelection} from '../lib/studioWorkChoices.js'
import {compactDoseRows,dosePresentation} from '../lib/compactDoseRows.js'
import './compact-dose-grid.css'
import './klarwerk-focus.css'
import {compositeAuthoringEmomIssue,standaloneEmomTimingIssue,updateBuilderCompositeEmom} from '../lib/builderEmomTiming.js'
import './klarwerk-emom.css'
import './box-height.css'
import './wod-visual-hierarchy.css'
import {Settings, ChevronDown, Undo2, Pencil, PersonStanding, StepForward, Link2, Layers3, CalendarDays, Network, BarChart} from 'lucide-react'
import {StationTiming,ReviewEquipment} from './WodSketch.jsx'
import './wod-sketch.css'
import './wod-sketch-shell.css'

function DeathByPartFields({block,onChange}){const seconds=Number(block.deathByIntervalSeconds??60);return <><div className="gg-death-by-input-pair"><FloatingLabelInput label="Startreps" type="text" inputMode="numeric" value={String(block.ladderStart??1)} onChange={e=>onChange({ladderStart:e.target.value})}/><FloatingLabelInput label="Auking per runde" type="text" inputMode="numeric" value={String(block.ladderStep??1)} onChange={e=>onChange({ladderStep:e.target.value})}/></div><div className="gg-death-by-input-pair"><FloatingLabelInput label="Intervall · minutt" type="text" inputMode="numeric" value={String(Math.floor(seconds/60))} onChange={e=>{if(/^\d{0,2}$/.test(e.target.value)&&Number(e.target.value)<=60)onChange({deathByIntervalSeconds:Number(e.target.value)*60+seconds%60})}}/><FloatingLabelInput label="Intervall · sekund" type="text" inputMode="numeric" value={String(seconds%60)} onChange={e=>{if(/^\d{0,2}$/.test(e.target.value)&&Number(e.target.value)<=59)onChange({deathByIntervalSeconds:Math.floor(seconds/60)*60+Number(e.target.value)})}}/></div><small role="status">Rundemål: {deathByRepPreview(block.ladderStart,block.ladderStep)} · {seconds} sek / runde</small></>}
const compositeIntervalSecondsForEditor=b=>emomIntervalSeconds(b.format,{work_every_seconds:b.emomIntervalSeconds??b.interval?.work_every_seconds,work_every_minutes:b.interval?.work_every_minutes})
function PartIntervalCount({block,onChange}){
 if(!isEmomFormat(block.format)||block.session_timer_settings||block.samspel)return null
 const every=Number(block.emomIntervalSeconds??compositeIntervalSecondsForEditor(block))
 if(!Number.isInteger(every)||every<5||every>3600)return null
 const total=compositeBlockDuration(block,block.itemsCount)
 const count=total/every
 const max=Math.floor(180*60/every)
 return <div className="gg-part-timing">
  <PartNumberField label="Tal intervall" value={Number.isInteger(count)&&count>0?count:''} min={1} max={max}
   presets={[3,4,5,6,8,10]} onChange={v=>onChange({minutes:Number(v)*every/60})}/>
  {total>0&&<small>{clockLabel(total)} totalt</small>}
 </div>
}
const newDraftPart=(id='a',title='Del A')=>({id,title,format:'',minutes:'',transitionMode:'manual',transitionSeconds:0})
const freshCompositeDraft=()=>[newDraftPart()]
const mobileFormatGlyph={AMRAP:Repeat,EMOM:Clock,'For Time':Flag,Chipper:ListChecks,Couplet:Link2,Triplet:Network,Ladder:StepForward,'Death By':BarChart,Stasjonssirkel:RefreshCw,Intervall:Activity,Tabata:Layers,'Row Intervals':PersonStanding,Strength:Dumbbell,Superset:Link2,Complex:Layers3,'Eigen økt':CalendarDays,[COMPOSITE_FORMAT]:Layers}
function MobileFormatIcon({format}){const Glyph=mobileFormatGlyph[format]||Timer;return <Glyph size={18} strokeWidth={1.8} aria-hidden="true"/>}
const MOBILE_MAIN_FORMATS=['AMRAP','EMOM','For Time','Chipper','Intervall','Tabata','Stasjonssirkel','Strength','Row Intervals','Eigen økt']
const WodTimeDial=props=><StudioClockField {...props} includeFourMinutes/>

const categories=['Alle','CrossFit','Burpees','Olympiske løft','TRX','Kettlebell','Manualar','Vektstong','Styrke','Complex','Kjerne','Kondisjon','Gymnastikk','Pilates','Yoga','Mobilitet','Rehab','Golf']
const areas=['Alle område','Heile kroppen','Overkropp','Underkropp','Kjerne','Hofte og sete','Rygg','Skuldrer og armar','Bryst','Fullkropp','Bein','Mage']
const formatIcons={'Samansett økt':'▦','AMRAP':'⏱','For Time':'🏁','Chipper':'☷','Couplet':'2×','Triplet':'3×','Ladder':'↗','Death By':'☠','EMOM':'◷','Stasjonssirkel':'⌘','E1MOM':'◷','E1.25MOM':'◷','E2MOM':'◷','E3MOM':'◷','E4MOM':'◷','E5MOM':'◷','E6MOM':'◷','E7MOM':'◷','Intervall':'▥','Tabata':'▥','Row Intervals':'🚣','Strength':'🏋','Superset':'⇄','Complex':'▤','Eigen økt':'✳'}
const formats=[
 {group:'Metcon',items:['AMRAP','For Time','Chipper','Couplet','Triplet','Ladder','Death By']},
 {group:'Gruppetime',items:['Stasjonssirkel','EMOM']},
 {group:'Intervall',items:['Intervall','Tabata','Row Intervals']},
 {group:'Styrke',items:['Strength','Superset','Complex']},
 {group:'Anna',items:['Eigen økt']}
]
const allFormats=formats.flatMap(x=>x.items)
const featuredFormats=[
 {name:'Chipper',description:'Øvingar etter kvarandre'},
 {name:'AMRAP',description:'Flest mogleg rundar på fast tid'},
 {name:'For Time',description:'Fullfør arbeidet raskast mogleg'},
 {name:'EMOM',description:'Vel intervall i minutt og sekund'},
 {name:'Tabata',description:'Arbeid og pause i intervall'},
 {name:'Stasjonssirkel',description:'Roter mellom stasjonar'},
 {name:'Strength',description:'Sett, repetisjonar og belastning'},
]
const otherFormats=allFormats.filter(item=>!featuredFormats.some(x=>x.name===item))
const GOLF_EXERCISES=[
 ['Golf – Open Book','Mobilitet','Rygg','Matte','Rotasjon i brystrygg. Ligg på sida med knær samla, før øvste arm roleg bakover og følg handa med blikket. 8–10 per side.'],
 ['Golf – Thread the Needle','Mobilitet','Rygg','Matte','Rotasjon og kontroll i brystrygg på alle fire. Før armen under kroppen og opna opp. 8 per side.'],
 ['Golf – Half-kneeling Thoracic Rotation','Mobilitet','Rygg','Matte','Halvkneståande rotasjon med hofter stabile. 8 per side.'],
 ['Golf – Standing Club Rotation','Mobilitet','Rygg','Golfkølle','Kontrollert rotasjon med kølle over skuldrene, utan å tvinga ytterstilling. 10 per side.'],
 ['Golf – Hip 90/90 Switch','Mobilitet','Hofte','Matte','Aktiv inn- og utrotasjon i hofta frå 90/90-sit. 8–10 skifte.'],
 ['Golf – Hip Airplane (assistert)','Mobilitet','Hofte','Kroppsvekt','Eittbeins hofterotasjon med støtte. Hald bekkenet kontrollert. 5–6 per side.'],
 ['Golf – Half-kneeling Hip Flexor Stretch','Mobilitet','Hofte','Matte','Tipp bekkenet lett bakover og flytt hofta fram. 30–40 sekund per side.'],
 ['Golf – Adductor Rock Back','Mobilitet','Hofte','Matte','På alle fire med eitt bein ut til sida, før hofta roleg bakover. 10 per side.'],
 ['Golf – Ankle Knee-to-Wall','Mobilitet','Bein','Kroppsvekt','Ankelmobilitet med hælen i golvet. 10–12 per side.'],
 ['Golf – Shoulder CARs','Mobilitet','Skulder','Kroppsvekt','Kontrollerte store skuldersirklar med ribbein og bekken stabile. 5 per retning.'],
 ['Golf – Wall Slide','Mobilitet','Skulder','Vegg','Før underarmane opp langs veggen utan å svaia i korsryggen. 10 reps.'],
 ['Golf – Goblet Squat','Styrke','Bein','Kettlebell / manual','Knebøy med last framfor brystet. Bygg bein- og hoftestyrke. 3 × 8–10.'],
 ['Golf – Split Squat','Styrke','Bein','Manualar / kroppsvekt','Kontrollert utfall på staden. 3 × 8 per side.'],
 ['Golf – Single-leg Romanian Deadlift','Styrke','Bein','Manual','Eittbeins hoftehinge for bakside lår, sete og balanse. 3 × 8 per side.'],
 ['Golf – Hip Thrust','Styrke','Hofte','Stong / manual','Seteløft med kontrollert topposisjon. 3 × 10.'],
 ['Golf – Lateral Lunge','Styrke','Bein','Manual / kroppsvekt','Sideutfall for adduktorar og sideveis kraft. 3 × 8 per side.'],
 ['Golf – Calf Raise','Styrke','Bein','Trapp / manual','Tåhev med full kontroll i botn og topp. 3 × 12–15.'],
 ['Golf – Pallof Press','Kjerne','Mage','Strikk / kabel','Anti-rotasjon: press rett fram utan at overkroppen roterer. 3 × 10 per side.'],
 ['Golf – Dead Bug','Kjerne','Mage','Matte','Stabiliser korsryggen medan motsett arm og bein strekkjer seg ut. 3 × 8 per side.'],
 ['Golf – Side Plank','Kjerne','Mage','Matte','Sideplanke for lateral kjernestabilitet. 3 × 20–40 sekund per side.'],
 ['Golf – Bird Dog','Kjerne','Rygg','Matte','Strekk motsett arm og bein utan rotasjon i bekkenet. 3 × 8 per side.'],
 ['Golf – Cable/Band Chop','Kjerne','Mage','Kabel / strikk','Diagonal kraftoverføring frå høgt til lågt med kontrollert hofte- og overkroppsrotasjon. 3 × 8 per side.'],
 ['Golf – Cable/Band Lift','Kjerne','Mage','Kabel / strikk','Diagonal løft frå lågt til høgt. Kontroller rotasjonen og hald balansen. 3 × 8 per side.'],
 ['Golf – Medicine Ball Rotational Throw','Golf','Fullkropp','Medisinball','Eksplosiv rotasjon med hofte- og overkroppssamspel. Kast mot vegg berre med trygg plass og lett ball. 3 × 5 per side.'],
 ['Golf – Step-and-Rotate','Golf','Fullkropp','Medisinball','Steg inn i kontrollert rotasjon og kast/overføring. 3 × 5 per side.'],
 ['Golf – Farmer Carry','Styrke','Fullkropp','Manualar','Gå med tunge manualar, høg haldning og stabil kjerne. 3 × 30–40 meter.'],
 ['Golf – Suitcase Carry','Kjerne','Fullkropp','Kettlebell / manual','Gå med last på éi side utan å lene deg. 3 × 20–30 meter per side.'],
 ['Golf – Band External Rotation','Styrke','Skulder','Strikk','Rotatorcuff med albogen inntil sida. 2–3 × 12–15.'],
 ['Golf – Band Row','Styrke','Rygg','Strikk','Trekk skulderblada roleg saman og hald overkroppen stabil. 3 × 12.'],
 ['Golf – Single-leg Balance with Reach','Golf','Bein','Kroppsvekt','Balanse på eitt bein med kontrollert rekkeøving i fleire retningar. 3 × 5 per side.']
].map(([name,focus,body_area,equipment,description],i)=>({id:'golf-'+i,name,category:'Golf',golf_focus:focus,body_area,equipment,description,video_url:null,is_rehab:false,is_golf:true}))

const REHAB_EXERCISES=[
 ['Fysio – Hælløft','Bein','Bein','Trapp / støtte','Stå med støtte. Løft hælane roleg, hald eit sekund på toppen og senk kontrollert. Start med 2 × 10.','https://www.ouh.nhs.uk/physiotherapy/outpatients/videos/'],
 ['Fysio – Ankelmobilitet mot vegg','Bein','Bein','Vegg','Hald hælen i golvet og før kneet kontrollert fram mot veggen over tærne. 2 × 10 per side.','https://www.ouh.nhs.uk/physiotherapy/outpatients/videos/'],
 ['Fysio – Sittande knestrekk','Bein','Kne','Stol','Sit oppreist. Strekk eitt kne roleg, spenn framsida av låret og senk kontrollert. 2 × 10 per side.','https://patient.info/video/patient-physio'],
 ['Fysio – Setehev','Bein','Hofte','Matte','Ligg på ryggen med bøygde kne. Spenn setet og løft hofta utan å svaie i korsryggen. 2 × 10.','https://www.ouh.nhs.uk/physiotherapy/outpatients/videos/'],
 ['Fysio – Clamshell','Hofte','Hofte','Matte','Ligg på sida med bøygde kne og føtene samla. Opne øvste kne utan å rulle bekkenet bakover. 2 × 12 per side.','https://patient.info/video/patient-physio'],
 ['Fysio – Hofteabduksjon ståande','Hofte','Hofte','Stol / støtte','Stå stødig og før beinet roleg ut til sida utan å lene overkroppen. 2 × 10 per side.','https://patient.info/video/patient-physio'],
 ['Fysio – Hoftebøyarstrekk','Hofte','Hofte','Matte','Stå i halvt kneståande. Tipp bekkenet lett bakover og flytt kroppen varsamt fram til du kjenner strekk framme i hofta. 20–30 sek per side.','https://patient.info/video/patient-physio'],
 ['Fysio – Bekkenvipp','Rygg','Rygg','Matte','Ligg med bøygde kne. Vipp bekkenet slik at korsryggen nærmar seg underlaget, slepp roleg tilbake. 10–12 repetisjonar.','https://www.nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/neck-and-back-problems-and-conditions/exercises-for-back-pain/'],
 ['Fysio – Kne til bryst','Rygg','Rygg','Matte','Ligg på ryggen og før eitt kne varsamt mot brystet. Hald kort og byt side. 5–8 per side.','https://www.csp.org.uk/conditions/back-pain/video-exercises-back-pain'],
 ['Fysio – Cat Camel','Rygg','Rygg','Matte','Stå på alle fire. Rund ryggen roleg og før han deretter varsamt mot ein lett svai. 8–10 repetisjonar.','https://www.nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/neck-and-back-problems-and-conditions/exercises-for-back-pain/'],
 ['Fysio – Kne-rulling','Rygg','Rygg','Matte','Ligg på ryggen med bøygde kne og føtene i golvet. La knærne falle roleg frå side til side innanfor komfortabelt utslag. 8–10 per side.','https://www.nhsinform.scot/illnesses-and-conditions/muscle-bone-and-joints/neck-and-back-problems-and-conditions/exercises-for-back-pain/'],
 ['Fysio – Nakkedreiing','Nakke','Nakke','Stol','Sit med avslappa skuldrer. Drei hovudet roleg mot høgre og venstre utan å presse ytterstillinga. 5–8 per side.','https://patient.info/video/patient-physio'],
 ['Fysio – Nakkebøy sidevegs','Nakke','Nakke','Stol','Før øyret varsamt mot skuldra utan å løfte skuldra. Hald 5 sekund og byt side. 5 per side.','https://www.whittington.nhs.uk/default.asp?c=26915'],
 ['Fysio – Hakeinntrekk','Nakke','Nakke','Stol / vegg','Trekk haka rett bakover som om du lagar dobbelthake. Hald 3–5 sekund utan å bøye hovudet ned. 8–10 repetisjonar.','https://patient.info/video/patient-physio']
].map(([name,body_area,region,equipment,description,video_url],i)=>({id:'rehab-'+i,name,category:'Rehab / fysio',body_area,equipment,description,video_url,is_rehab:true,is_golf:false,rehab_region:region}))
const CLASSIC_WODS=[
 {name:'Fran',group:'The Girls',format:'For Time',minutes:10,rounds:3,items:[['Thruster','21-15-9'],['Pull-up','21-15-9']],notes:'Original benchmark: 21-15-9 thrusters og pull-ups. RX-vekt: 95/65 lb (ca. 43/30 kg).'},
 {name:'Cindy',group:'The Girls',format:'AMRAP',minutes:20,items:[['Pull-up','5'],['Push-up','10'],['Air squat','15']],notes:'20 minutt AMRAP: 5 pull-ups, 10 push-ups, 15 air squats.'},
 {name:'Grace',group:'The Girls',format:'For Time',minutes:10,items:[['Clean and jerk','30']],notes:'30 clean & jerks for time. RX-vekt: 135/95 lb (ca. 61/43 kg).'},
 {name:'Helen',group:'The Girls',format:'For Time',minutes:20,rounds:3,items:[['Run','400 m'],['Kettlebell swing','21'],['Pull-up','12']],notes:'3 rundar: 400 m løp, 21 kettlebell swings, 12 pull-ups.'},
 {name:'Diane',group:'The Girls',format:'For Time',minutes:10,rounds:3,items:[['Deadlift','21-15-9'],['Handstand push-up','21-15-9']],notes:'21-15-9 deadlifts og handstand push-ups. RX deadlift: 225/155 lb.'},
 {name:'Elizabeth',group:'The Girls',format:'For Time',minutes:10,rounds:3,items:[['Clean','21-15-9'],['Ring dip','21-15-9']],notes:'21-15-9 cleans og ring dips. RX clean: 135/95 lb.'},
 {name:'Annie',group:'The Girls',format:'For Time',minutes:15,items:[['Double-under','50-40-30-20-10'],['Sit-up','50-40-30-20-10']],notes:'50-40-30-20-10 double-unders og sit-ups.'},
 {name:'Angie',group:'The Girls',format:'For Time',minutes:30,items:[['Pull-up','100'],['Push-up','100'],['Sit-up','100'],['Air squat','100']],notes:'100 pull-ups, 100 push-ups, 100 sit-ups, 100 squats.'},
 {name:'Barbara',group:'The Girls',format:'For Time',minutes:40,rounds:5,items:[['Pull-up','20'],['Push-up','30'],['Sit-up','40'],['Air squat','50']],notes:'5 rundar. Kvile nøyaktig 3 minutt mellom rundane.'},
 {name:'Jackie',group:'The Girls',format:'For Time',minutes:15,items:[['Row','1000 m'],['Thruster','50'],['Pull-up','30']],notes:'1000 m roing, 50 thrusters, 30 pull-ups. RX thruster: 45/35 lb.'},
 {name:'Karen',group:'The Girls',format:'For Time',minutes:15,items:[['Wall ball','150']],notes:'150 wall-ball shots for time.'},
 {name:'Nancy',group:'The Girls',format:'For Time',minutes:20,rounds:5,items:[['Run','400 m'],['Overhead squat','15']],notes:'5 rundar: 400 m løp og 15 overhead squats.'},
 {name:'Isabel',group:'The Girls',format:'For Time',minutes:10,items:[['Snatch','30']],notes:'30 snatches for time. RX-vekt: 135/95 lb (ca. 61/43 kg).'},
 {name:'Murph',group:'Hero WODs',format:'For Time',minutes:60,items:[['Run','1 mile'],['Pull-up','100'],['Push-up','200'],['Air squat','300'],['Run','1 mile']],notes:'Hero WOD til minne om Lt. Michael Murphy. Del gjerne opp pull-ups, push-ups og squats. Vektvest er valfri; RX 20 lb.'},
 {name:'DT',group:'Hero WODs',format:'For Time',minutes:20,rounds:5,items:[['Deadlift','12'],['Hang power clean','9'],['Push jerk','6']],notes:'5 rundar: 12 deadlifts, 9 hang power cleans, 6 push jerks. RX-vekt: 155/105 lb.'},
 {name:'Michael',group:'Hero WODs',format:'For Time',minutes:30,rounds:3,items:[['Run','800 m'],['Back extension','50'],['Sit-up','50']],notes:'3 rundar: 800 m løp, 50 back extensions, 50 sit-ups.'},
 {name:'JT',group:'Hero WODs',format:'For Time',minutes:20,rounds:3,items:[['Handstand push-up','21-15-9'],['Ring dip','21-15-9'],['Push-up','21-15-9']],notes:'21-15-9 handstand push-ups, ring dips og push-ups.'},
 {name:'Nate',group:'Hero WODs',format:'AMRAP',minutes:20,items:[['Muscle-up','2'],['Handstand push-up','4'],['Kettlebell swing','8']],notes:'20 minutt AMRAP: 2 muscle-ups, 4 handstand push-ups, 8 kettlebell swings.'},
 {name:'Randy',group:'Hero WODs',format:'For Time',minutes:15,items:[['Power snatch','75']],notes:'75 power snatches for time. RX-vekt: 75/55 lb.'},
 {name:'Badger',group:'Hero WODs',format:'For Time',minutes:35,rounds:3,items:[['Squat clean','30'],['Pull-up','30'],['Run','800 m']],notes:'3 rundar: 30 squat cleans, 30 pull-ups, 800 m løp. RX clean: 95/65 lb.'}
]
const shuffle=items=>[...items].sort(()=>Math.random()-.5)
const newSet=()=>({reps:'8',loadMode:'none',loadKg:'',percent1rm:'',restSeconds:'120',tempo:''})
const makeLevels=(reps='10',profile={},exercise=null,quick=false)=>{
 const levels={}
 // New quick workouts start with a common kg input. Keep profile heights
 // and let the PT editor apply the saved weight suggestions on request.
 const count=quick&&canChooseTwoWeights(exercise)?{implementCount:exercise.load_per_implement===true?2:1}:{}
 for(const level of ['rx','scaled','foundation']){
  const p=quick?{}:profile?.levels?.[level]||{}
  const hasKg=p.men_kg!=null||p.women_kg!=null
  const height=exercise&&boxHeightExercise(exercise)?boxHeightDefaults({...exercise,prescription_profiles:profile},level):{heightCm:''}
  levels[level]={sets:'',reps,loadMode:hasKg?'kg':'none',loadKg:'',...count,
   loadKgMen:p.men_kg==null?'':String(p.men_kg),loadKgWomen:p.women_kg==null?'':String(p.women_kg),
   percent1rm:'',tempo:'',instruction:'',variant:'',rir:'',rirRange:'',...height,durationSeconds:'',distanceMeters:'',calories:''}
 }
 return levels
}
const blankItem=(ex,{quick=false}={})=>{const item=({key:crypto.randomUUID(),...ex,sideMode:/\balternating\b/i.test(ex.name||'')?'alternating':'',reps:ex.is_complex?'5':ex.equipment==='Romaskin'?'':'10',repsMode:'fixed',rowValue:ex.equipment==='Romaskin'?'500':'',rowUnit:'m',loadMode:'none',loadKg:'',percent1rm:'',rir:'',rpe:'',meters:ex.equipment==='Romaskin'?'500':'',calories:'',workSeconds:'',restSeconds:'',tempo:'',coachNote:'',sets:[newSet()],minuteSlot:'',group:'A',levels:makeLevels(ex.is_complex?'5':ex.equipment==='Romaskin'?'500':'10',ex.prescription_profiles||{},ex,quick)});return applyQualityStarter(ex,item)}
const doseFieldsFor=ex=>{if(isRow(ex))return {height:false,time:true,distance:true,calories:true,load:false,tempo:false};if(isMobilityExercise(ex)&&!ex.is_complex&&!/manual|dumbbell|barbell|vektstong|kettlebell|medisinball|landmine/.test((ex.equipment||'').toLowerCase()))return {height:false,time:true,distance:false,calories:false,load:false,tempo:false};const n=(ex.name||'').toLowerCase(),eq=(ex.equipment||'').toLowerCase();const height=boxHeightExercise(ex);const time=hasQualityDuration(ex)||/plank|stretch|hold|hundred|balance|dead hang|active hang|flexed.arm hang|wall sit/.test(n);const erg=/(?:^|\s)rowerg|bike erg|ski erg|romaskin/.test(n)||/bikeerg|ski.?erg|romaskin/.test(eq);const distance=erg||/carry|walk|run|crawl/.test(n);const calories=erg;const bodyOnly=/^(?:kroppsvekt|matte|vegg|strikk|miniband|ingen)(?:\s*\/\s*(?:kroppsvekt|matte|vegg|strikk|miniband))*$/.test(eq.trim())||/air squat|burpee|double under|single under|toes-to-bar|pull-up|push-up|handstand push-up/.test(n)||/^trx\b/.test(n)||time||/ab wheel|rollout/.test(n);const externalLoad=/manual|dumbbell|barbell|vektstong|kettlebell|medisinball|medicine.?ball|landmine|weight vest|vektvest/.test(eq);const load=!!ex.is_complex||externalLoad||((!height||/step.?up/.test(n))&&!bodyOnly&&(/squat|deadlift|press|curl|row|clean|snatch|jerk|thrust|pulldown|leg press|swing|lunge|carry|wall ball|step.?up/.test(n)||externalLoad));return{height,time,distance,calories,load,tempo:load&&!erg}};
const fmtLoad=x=>x.loadMode==='kg'&&x.loadKg?x.loadKg+' kg':x.loadMode==='percent'&&x.percent1rm?x.percent1rm+' % 1RM':x.loadMode==='bodyweight'?'Kroppsvekt':''

const movementTagsFor=ex=>{const n=(ex.name||'').toLowerCase(),b=(ex.body_area||'').toLowerCase(),t=[];if(/deadlift|swing|hinge|romanian deadlift|clean|snatch|good morning/.test(n))t.push('hinge');if(/squat|thruster|lunge|wall ball|step.?up|box jump/.test(n))t.push('squat');if(/press|push.?up|dip|jerk|handstand/.test(n))t.push('push');if(/pull.?up|row|chin.?up|rope climb/.test(n))t.push('pull');if(/sit.?up|toes.?to.?bar|plank|hollow|crunch|dead bug/.test(n)||/mage|kjerne/.test(b))t.push('core');if(/run|rower|romaskin|bike|ski erg|burpee|crawl|double.?under/.test(n))t.push('conditioning');if(/overhead|snatch|jerk|handstand/.test(n))t.push('overhead');const own=[...new Set(t)];return ex.is_complex?[...new Set([...own,...(ex.complex_steps||[]).flatMap(step=>movementTagsFor({name:step.name}))])]:own}
const loadPairFor=ex=>ex.prescription_profiles||null
const analyseWorkout=(items,minutes)=>{const tags=items.flatMap(movementTagsFor),counts=tags.reduce((a,t)=>(a[t]=(a[t]||0)+1,a),{}),warnings=[],volume=items.reduce((s,x)=>s+(Number(x.reps)||0),0);const repeated=Object.entries(counts).filter(([,n])=>n>=2).map(([t])=>t);if(repeated.length)warnings.push('Fleire øvingar belastar same rørslemønster: '+repeated.join(', ')+'. Vurder samla volum og intensitet.');if(minutes>=20&&items.some(x=>x.loadMode==='kg'&&Number(x.loadKg)>=60))warnings.push('Lang økt med tung ekstern belastning: vurder om belastninga held ønskja stimulus.');if(volume>200)warnings.push('Høgt repetisjonsvolum (>200). Vurder reps og belastning.');if(tags.includes('overhead')&&tags.includes('push'))warnings.push('Overlapp mellom press og arbeid over hovudet kan gi lokal skuldertrøyttleik.');return{tags:[...new Set(tags)],volume,warnings}}
const strengthFormats=['Strength','Pyramid','Superset','Complex']
const strengthLike=f=>strengthFormats.includes(f)
const intervalFormats=['Intervall','Tabata','Row Intervals']
const timedFormats=['EMOM','E1MOM','E1.25MOM','E2MOM','E3MOM','E4MOM','E5MOM','E6MOM','E7MOM']
const isRow=x=>/^(romaskin|rowerg|row erg|rowing machine)$/i.test(String(x.equipment||'').trim())||/^(row|rowing|rowerg|row erg|roing|romaskin)$/i.test(String(x.name||'').trim())
const quickDoseMetricFor=ex=>{const fields=doseFieldsFor(ex),name=(ex.name||'').toLowerCase();const dynamicMobility=/shoulder pass.through|thread (?:the )?needle|shoulder dislocat/.test(name);return isRow(ex)?'rowing':dynamicMobility&&!(Number(ex.levels?.rx?.durationSeconds)>0)?null:fields.height?'height':fields.calories&&/bike|sykkel|assault|echo/.test(name)?'calories':fields.distance?'distance':fields.calories?'calories':fields.time?'time':null}
const equipmentIcon=value=>{const v=(value||'').toLowerCase();if(/power.?rack|squat.?rack|rig|rack/.test(v))return '🏗️';if(/bike|sykkel|spinning|ergometersykkel|air.?bike|echo.?bike|assault.?bike/.test(v))return '🚴';if(/ski.?erg|skierg/.test(v))return '🎿';if(/row|romaskin|ro.?erg|rowing/.test(v))return '🚣';if(/mølle|tredemølle|treadmill|løping|running/.test(v))return '🏃';if(/hoppetau|jump.?rope|skipping/.test(v))return '🪢';if(/ringar|ringar|gymnastic.?rings/.test(v))return '⭕';if(/klatretau|tau|rope climb/.test(v))return '🧗';if(/manual/.test(v))return '💪';if(/kettlebell/.test(v))return '🔔';if(/stong|stang|barbell|vektskive|bumper/.test(v))return '🏋️';if(/medisinball|medicine.?ball/.test(v))return '🏐';if(/strikk|band/.test(v))return '〰️';if(/trx|slynge/.test(v))return '⛓';if(/box|kasse|step.?kasse/.test(v))return '📦';if(/vegg|wall/.test(v))return '🧱';if(/matte|kroppsvekt/.test(v))return '🤸';if(/kabel|cable/.test(v))return '🛠️';if(/benk|bench/.test(v))return '🪑';if(/stige|agility/.test(v))return '🪜';if(/ball/.test(v))return '🏐';return '•'}
const equipmentItems=value=>(value||'Kroppsvekt').split(/[,;+\\/\\n]+/).map(x=>x.trim()).filter(Boolean);
const categoryTone=value=>{const v=(value||'').toLowerCase();return v.includes('kond')||v.includes('cardio')||v.includes('crossfit')?'conditioning':v.includes('kjern')||v.includes('core')||v.includes('pilates')?'core':v.includes('styr')||v.includes('strength')?'strength':v.includes('mobil')?'mobility':v.includes('golf')?'golf':v.includes('rehab')||v.includes('fysio')?'rehab':'other'}

const quickReps=[5,8,10,12,15]
function RepsPicker({value,label,onChange}) {
 const textValue=String(value??'')
 const singleNumber=/^\d+$/.test(textValue)
 const amount=Number(textValue)
 return <div className="gg-reps-picker" role="group" aria-label={label}>
  <span className="gg-reps-label">{label}</span>
  <div className="gg-reps-controls">
   <button type="button" aria-label="Ein repetisjon mindre" disabled={!singleNumber||amount<=1} onClick={()=>onChange(String(Math.max(1,amount-1)))}>−</button>
   <input aria-label={`${label} · skriv repetisjonar`} type="text" inputMode="numeric" value={textValue} onChange={e=>onChange(e.target.value)} placeholder="Reps"/>
   <button type="button" aria-label="Ein repetisjon meir" disabled={!singleNumber} onClick={()=>onChange(String(amount+1))}>+</button>
  </div>
  <div className="gg-reps-quick-values" role="group" aria-label="Hurtigval repetisjonar">{quickReps.map(n=><button type="button" key={n} aria-pressed={textValue===String(n)} className={textValue===String(n)?'selected':''} onClick={()=>onChange(String(n))}>{n}</button>)}</div>
 </div>
}

function QuickDoseLevels({exercise,isStationCircuit,updateLevel,updateItem,copyRxToLevels,compact=false,activeLevel='rx',onLevel,allowSets=false,roundTarget=false}) {
 const fields=doseFieldsFor(exercise)
 const [separate,setSeparate]=useState({})
 const levels=exercise.levels||makeLevels(exercise.reps,exercise.prescription_profiles||{})
 const labels={rx:'RX',scaled:'Scaled',foundation:'Foundation'}
 const rowing=isRow(exercise)
 const metric=quickDoseMetricFor(exercise)
 const metricField={m:'distanceMeters',cal:'calories',s:'durationSeconds',min:'durationSeconds'}
 const renderDose=level=>{
  const dose=levels[level]||{}
  const count=prescribedImplementCount(dose,exercise)??1
  const split=separate[level]||String(dose.loadKgMen??'')!==String(dose.loadKgWomen??'')
  const update=patch=>updateLevel(exercise.key,level,patch)
  const noReps=roundTarget||exercise.amrap_ladder||rowing||['distance','calories','time'].includes(metric)||(isStationCircuit&&(exercise.repsMode||'fixed')==='amrap')
  const independent=level!=='rx'&&hasIndependentReps(levels,level)
  const rowUnit=exercise.rowUnit||'m'
  const rowField=metricField[rowUnit]||'distanceMeters'
  const storedRowAmount=level==='rx'?exercise.rowValue??'':dose[rowField]??''
  const rowAmount=level!=='rx'&&rowUnit==='min'&&storedRowAmount!==''?String(Number(storedRowAmount)/60):storedRowAmount
  return <section key={level} className={'gg-level-row gg-level-'+level}>
   <strong>{labels[level]}</strong>
   <div className="gg-level-fields">
    {!noReps&&(level==='rx'?(compact?<FloatingLabelInput label={exercise.is_complex?'Syklusar':'Reps'} type="text" inputMode="text" value={dose.reps??''} onChange={e=>update({reps:e.target.value})}/>:<RepsPicker value={dose.reps??''} label={exercise.is_complex?'Syklusar':'Reps'} onChange={reps=>update({reps})}/>):<div className="gg-reps-level-override">{independent?<><FloatingLabelInput label={exercise.is_complex?'Syklusar':'Reps'} type="text" inputMode="numeric" value={dose.reps??''} onChange={e=>update({reps:e.target.value,repsOverride:true})}/><button type="button" onClick={()=>update({reps:levels.rx?.reps??'',repsOverride:false})}>Bruk RX-reps</button></>:<button type="button" onClick={()=>update({reps:levels.rx?.reps??'',repsOverride:true})}>Endra reps <span>({levels.rx?.reps??''} som RX)</span></button>}</div>)}
    {rowing&&<><label>{rowUnit==='cal'?'Kaloriar':rowUnit==='m'?'Distanse (m)':rowUnit==='min'?'Tid (min)':'Tid (sek)'}<input type="number" min="1" value={rowAmount} onChange={e=>{if(level==='rx'){updateItem(exercise.key,{rowValue:e.target.value});update(rowingDosePatch(rowUnit,e.target.value))}else update({[rowField]:rowUnit==='min'&&e.target.value!==''?String(Number(e.target.value)*60):e.target.value})}}/></label>{level==='rx'&&<div className="gg-fw-choice-field"><strong>Mål</strong><DnaChoice label="Mål" value={rowUnit} onChange={value=>{if(value!==rowUnit){updateItem(exercise.key,{rowUnit:value,rowValue:''});update(rowingDosePatch(value,''))}}} options={[{value:'m',label:'Meter'},{value:'cal',label:'Kaloriar'},{value:'s',label:'Sekund'},{value:'min',label:'Minutt'}]}/></div>}</>}
    {!rowing&&metric==='time'&&<FloatingLabelInput label="Tid (sek)" type="number" min="1" value={dose.durationSeconds??''} onChange={e=>update({durationSeconds:e.target.value})}/>}
    {!rowing&&metric==='distance'&&<FloatingLabelInput label="Distanse (m)" type="number" min="1" value={dose.distanceMeters??''} onChange={e=>update({distanceMeters:e.target.value})}/>}
    {!rowing&&metric==='calories'&&<FloatingLabelInput label="Kaloriar" type="number" min="1" value={dose.calories??''} onChange={e=>update({calories:e.target.value})}/>}
    {!rowing&&fields.height&&<div className="gg-height-pair"><div><FloatingLabelInput label="Høgd M (cm)" type="number" min="1" max="300" value={dose.heightCmMen??dose.heightCm??''} onChange={e=>update({heightCmMen:e.target.value,heightCmWomen:dose.heightCmWomen??dose.heightCm??'',heightCm:''})}/><span className="gg-height-presets" role="group" aria-label="Hurtigval høgd M">{BOX_HEIGHT_PRESETS.map(h=><button type="button" key={h} aria-pressed={Number(dose.heightCmMen??dose.heightCm)===h} onClick={()=>update({heightCmMen:String(h),heightCmWomen:dose.heightCmWomen??dose.heightCm??'',heightCm:''})}>{h}</button>)}</span></div><div><FloatingLabelInput label="Høgd K (cm)" type="number" min="1" max="300" value={dose.heightCmWomen??dose.heightCm??''} onChange={e=>update({heightCmWomen:e.target.value,heightCmMen:dose.heightCmMen??dose.heightCm??'',heightCm:''})}/><span className="gg-height-presets" role="group" aria-label="Hurtigval høgd K">{BOX_HEIGHT_PRESETS.map(h=><button type="button" key={h} aria-pressed={Number(dose.heightCmWomen??dose.heightCm)===h} onClick={()=>update({heightCmWomen:String(h),heightCmMen:dose.heightCmMen??dose.heightCm??'',heightCm:''})}>{h}</button>)}</span></div>{level==='foundation'&&<small className="gg-height-note">Vel lågare stabilt underlag eller step-up ved behov.</small>}</div>}
    {fields.load&&<div className="gg-fw-choice-field" style={{gridColumn:"1 / -1",minWidth:0}}><strong>Belastning</strong>{compact?<div className="gg-dna-choice gg-dose-mode-options" role="group" aria-label="Belastning">
    <button type="button" aria-pressed={(dose.loadMode||'none')==='none'} onClick={()=>update({loadMode:'none'})}>Ikkje oppgitt</button>
    <button type="button" aria-pressed={dose.loadMode==='kg'} onClick={()=>update({loadMode:'kg'})}>Kg</button>
    <div className="gg-direct-load-mode" data-selected={dose.loadMode==='percent'}><InlineDoseInput label="% av 1RM" cell={{id:'percent',label:'% av 1RM',decimal:true,max:150,value:dose.loadMode==='percent'?String(dose.percent1rm??''):''}} onCommit={v=>update({loadMode:'percent',percent1rm:v})}/></div>
    <div className="gg-direct-load-mode" data-selected={dose.loadMode==='rir'}><InlineDoseInput label="RIR" cell={{id:'rir',label:'RIR',pattern:true,max:10,value:dose.loadMode==='rir'?(dose.rirRange||String(dose.rir??'')):''}} onCommit={v=>update({loadMode:'rir',rirRange:v,rir:''})}/></div>
    <button type="button" aria-pressed={dose.loadMode==='bodyweight'} onClick={()=>update({loadMode:'bodyweight'})}>Kroppsvekt</button>
   </div>:<DnaChoice label="Belastning" value={dose.loadMode||"none"} onChange={value=>update({loadMode:value})} options={[{value:"none",label:"Ikkje oppgitt"},{value:"kg",label:"Kg"},{value:"percent",label:"% av 1RM"},{value:"rir",label:"RIR"},{value:"bodyweight",label:"Kroppsvekt"}]}/>}</div>}
    {fields.load&&!['percent','rir','bodyweight'].includes(dose.loadMode)&&<>
     {canChooseTwoWeights(exercise)&&<div className="gg-fw-choice-field" style={{gridColumn:'1 / -1',minWidth:0}}>
      <strong>{count===2?'Kg per vekt':'Talet på vekter'}</strong>
      <DnaChoice label="Talet på vekter" value={count} onChange={implementCount=>update({implementCount})} options={[{value:1,label:'Éi vekt'},{value:2,label:'To vekter'}]}/>
     </div>}
     {split?<><FloatingLabelInput label="Vekt M (kg)" type="number" min="0" step="0.5" value={dose.loadKgMen??''} onChange={e=>update({loadMode:'kg',loadKgMen:e.target.value,loadKg:''})}/><FloatingLabelInput label="Vekt K (kg)" type="number" min="0" step="0.5" value={dose.loadKgWomen??''} onChange={e=>update({loadMode:'kg',loadKgWomen:e.target.value,loadKg:''})}/></>:<>
      <FloatingLabelInput label={count===2?'Kg per vekt':'Vekt (kg)'} type="number" min="0" max="2000" step="any" value={dose.loadKgMen||dose.loadKg||''} onChange={e=>update({loadMode:e.target.value?'kg':'none',loadKgMen:e.target.value,loadKgWomen:e.target.value,loadKg:''})}/>
      <button type="button" className="secondary-button" onClick={()=>setSeparate(prev=>({...prev,[level]:true}))}>Menn og kvinner</button>
     </>}
    </>}
     {!compact&&fields.load&&dose.loadMode==='percent'&&<FloatingLabelInput label="% av 1RM" type="number" inputMode="decimal" min="1" max="150" value={dose.percent1rm??''} onChange={e=>update({percent1rm:e.target.value})}/>}
     {!compact&&fields.load&&dose.loadMode==='rir'&&<FloatingLabelInput label="RIR" type="text" value={dose.rirRange||String(dose.rir??'')} onChange={e=>update({rirRange:e.target.value,rir:''})} placeholder="T.d. 2–4"/>}
   </div>
  </section>
 }
 return <div className="gg-quick-dosage">
  {!compact&&<div className="gg-quick-dose-heading"><strong>Dosering per nivå</strong><small>RX · Scaled · Foundation</small></div>}
  {isSideSelectableExercise(exercise)&&<label className="gg-dose-side-choice">Arm / side<select value={exercise.sideMode||''} onChange={e=>updateItem(exercise.key,{sideMode:e.target.value})}>{WOD_SIDE_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label>}
  {compact?<><div className="gg-klar-levels" role="group" aria-label="Rediger doseringsnivå">{Object.entries(labels).map(([id,label])=><button type="button" key={id} aria-pressed={activeLevel===id} onClick={()=>onLevel(id)}>{label}</button>)}</div>{allowSets&&<FloatingLabelInput className="gg-klar-sets" label="Sett" type="number" inputMode="numeric" min="1" max="30" value={levels[activeLevel]?.sets??''} placeholder="1" onChange={e=>updateLevel(exercise.key,activeLevel,{sets:e.target.value})}/>}{renderDose(activeLevel)}</>:<>{renderDose('rx')}{renderDose('scaled')}{renderDose('foundation')}</>}
   {(!compact||activeLevel==='rx')&&<button type="button" className="gg-copy-rx" onClick={()=>{if(window.confirm('Kopiera RX-dosering til Scaled og Foundation? Eksisterande tilpassingar på desse to nivåa blir erstatta.'))copyRxToLevels(exercise.key)}}>Kopier RX til andre nivå</button>}
 </div>
}

const EMOM_LAYOUT_OPTIONS = [
 ['all','Alle i same intervall','Alle øvingane i kvart intervall'],
 ['rotate','Byt øving kvar gong','Éi øving per intervall, i rekkjefølgje'],
]
const emomLayoutSummary = value => EMOM_LAYOUT_OPTIONS.find(([id])=>id===value)?.[2] || null
const emomPartLayoutSummary = part => part&&isEmomFormat(part.format)&&!part.samspel&&!part.session_timer_settings ? emomLayoutSummary(part.emomLayout) : null

export function EmomLayoutChoice({value='legacy',onChange,legacyLabel='Behald eksisterande oppsett',requireConfirmation=true}){
 return <div className="gg-emom-layout"><strong>Kva skjer i kvart intervall?</strong><div role="group" aria-label="Øvingsstruktur i EMOM">{EMOM_LAYOUT_OPTIONS.map(([id,label])=><button type="button" key={id} aria-pressed={value===id} onClick={()=>{if(value===id)return;if(!requireConfirmation||window.confirm('Bruka denne øvingsstrukturen? Eventuelle manuelle intervallnummer blir erstatta ved lagring.'))onChange(id)}}>{label}</button>)}</div><small>{emomLayoutSummary(value)||legacyLabel}</small></div>
}
function FocusDoseSheet({mobile,children,onClose,name}){
 const dialog=useRef(null)
 useEffect(()=>{if(!mobile)return;const el=dialog.current;if(el&&!el.open)el.showModal();return()=>{if(el?.open)el.close()}},[mobile])
 if(!mobile)return children
 return createPortal(<dialog className="gg-focus-dose-sheet" ref={dialog} aria-label={'Dosering · '+name} onCancel={e=>{e.preventDefault();onClose()}}><div className="gg-focus-dose-head"><strong>Dosering · {name}</strong><button type="button" aria-label="Lukk dosering" onClick={onClose}>×</button></div><div className="gg-focus-dose-body">{children}</div><footer><button type="button" className="primary-button" onClick={onClose}>Ferdig</button></footer></dialog>,document.body)
}
function ReviewDoseLevels({exercise,describe,level}){
 const rows=[]
 for(const [id,label] of [['rx','RX'],['scaled','Scaled'],['foundation','Foundation']]){
  const d=exercise.levels?.[id]||{}
  const base=describe(id),shown=String(base||'').split(' · ')
  const extra=[d.loadMode==='bodyweight'?'Kroppsvekt':'',d.tempo?'Tempo '+d.tempo:'',d.variant?'Variant: '+d.variant:'',d.instruction||''].filter(x=>x&&!shown.includes(x))
  const value=[base,...extra].filter(Boolean).join(' · ')||'Ikkje dosert'
  const same=rows.find(row=>row.value===value)
  if(same)same.labels.push(label);else rows.push({value,labels:[label]})
 }
 return <div className="gg-review-levels gg-review-levels-grouped">{rows.map(row=><div hidden={!row.labels.some(label=>label.toLowerCase()===level)} key={row.labels.join('-')}><b>{row.labels.join(' / ')}</b><span>{row.value}</span></div>)}</div>
}
function WodReviewOrder({ selected, onMove, onEdit }) {
 const labels={rx:'RX',scaled:'Scaled',foundation:'Foundation'}
 const describe=(ex,level)=>{
  if(ex.is_rest)return `${Number(ex.pauseSeconds)||30} sek pause`
  const d=ex.levels?.[level]||{}
  const kg=prescribedKgLabel(d,'common',ex)
  const rowField=ex.rowUnit==='cal'?'calories':ex.rowUnit==='s'||ex.rowUnit==='min'?'durationSeconds':'distanceMeters'
  const rawRowAmount=level==='rx'?ex.rowValue:(d[rowField]||'')
  const rowAmount=rawRowAmount?level!=='rx'&&ex.rowUnit==='min'?Number(rawRowAmount)/60:rawRowAmount:ex.rowValue
  return [isRow(ex)?`${rowAmount||'–'} ${ex.rowUnit||'m'}`:d.reps?`${d.reps} reps`:d.maxReps?'Maks reps':'',d.sets?`${d.sets} sett`:'',prescribedHeightLabel(d),!isRow(ex)&&d.durationSeconds?`${d.durationSeconds} sek`:'',!isRow(ex)&&d.distanceMeters?`${d.distanceMeters} m`:'',!isRow(ex)&&d.calories?`${d.calories} cal`:'',kg,d.loadMode==='percent'?`${d.percent1rm||'–'} % 1RM`:''].filter(Boolean).join(' · ')||'Ikkje dosert'
 }
 return <section className="gg-review-order" aria-label="Rekkjefølgje og dosering">
  <div className="gg-review-order-head"><strong>Øvingar og rekkjefølgje</strong><small>Flytt øvingane eller endra dosering</small></div>
  {selected.map((ex,i)=><article className="gg-review-item" key={ex.key}>
   <div className="gg-review-item-top"><span className="wod-order">{i+1}</span><strong>{ex.name}</strong><div className="gg-reorder-buttons"><button type="button" aria-label={'Flytt '+ex.name+' opp'} disabled={!i} onClick={()=>onMove(ex.key,-1)}><ArrowUp size={17}/></button><button type="button" aria-label={'Flytt '+ex.name+' ned'} disabled={i===selected.length-1} onClick={()=>onMove(ex.key,1)}><ArrowDown size={17}/></button></div></div>
   <div className="gg-review-levels"><div><b>RX</b><span>{describe(ex,'rx')}</span></div>{!ex.is_rest&&<details className="gg-review-optional"><summary>Scaled / Foundation</summary>{['scaled','foundation'].map(level=><div key={level}><b>{labels[level]}</b><span>{describe(ex,level)}</span></div>)}</details>}</div>
   <button type="button" className="gg-review-edit" onClick={()=>onEdit(ex.key)}>Endra dosering</button>
  </article>)}
 </section>
}

export default function WodBuilder({betaMode=false,betaSource=null,personalBuilder=false,assignedClientId=null,onAssigned,editWodId=null,editTarget=null,copyMode=false,initialImport=null,onImportConsumed,onSaved,onCancel,planContext=null,onSavePlanWod=null,officeMode=false,onPreview,onStage,projectDraft=null,onLaunchWod,sessionDraftId=null}){
 const wizardTopRef=useRef(null)
 const builderFormId=useId()
 const officeSource=useRef(null),officeSaveLock=useRef(false)
 const [officeReview,setOfficeReview]=useState(null),[officeApproved,setOfficeApproved]=useState(false)
 const previousWizardStep=useRef(0)
 const mobileFlow=!officeMode
 const holdPart=useHoldMenu()
 const [officeWorkbench,setOfficeWorkbench]=useState(true)
 const [mobileTimeOpen,setMobileTimeOpen]=useState(true)
 const [overviewLevel,setOverviewLevel]=useState('rx')
 const [equipmentPlan,setEquipmentPlan]=useState({})
 const [inventoryOwner,setInventoryOwner]=useState(null)
 const [groupStationEditor,setGroupStationEditor]=useState(null)
 const [samspel,setSamspel]=useState(null),[samspelHelp,setSamspelHelp]=useState(false),[showArchitectIssues,setShowArchitectIssues]=useState(false),[showArchitectMenu,setShowArchitectMenu]=useState(false)
 const [catalogueReady,setCatalogueReady]=useState(false)
 const [exercises,setExercises]=useState([]),[search,setSearch]=useState(''),[category,setCategory]=useState('Alle'),[area,setArea]=useState('Alle område'),[equipmentFilter,setEquipmentFilter]=useState('all'),[movementFilter,setMovementFilter]=useState('all'),[openFilter,setOpenFilter]=useState('')
 const [pickerView,setPickerView]=useState('all'),[pickerFavorites,setPickerFavorites]=useState([]),[pickerRecent,setPickerRecent]=useState([])
 const rehabBodyAreas=['hofte','skulder','kne','nakke']
 const isRehabExercise=x=>!!(x.is_rehab||x.category==='Rehab / fysio'||rehabBodyAreas.includes((x.body_area||'').toLowerCase()))
 const [partAddPicker,setPartAddPicker]=useState(false)
 const [warmupPicker,setWarmupPicker]=useState(false),[warmupInfo,setWarmupInfo]=useState(null),[partSettings,setPartSettings]=useState(null)
 const [zuendungId,setZuendungId]=useState('panzerbein'),[zuendungMode,setZuendungMode]=useState('individual')
 const [battle,setBattle]=useState(null)
 const [copiedRowMax,setCopiedRowMax]=useState(false)
 const [selected,setSelected]=useState([]),[editingWodId,setEditingWodId]=useState(null),[name,setName]=useState(randomWodName()),[format,setFormat]=useState('AMRAP'),[libraryWods,setLibraryWods]=useState([]),[builderMode,setBuilderMode]=useState(assignedClientId?'library':'build'),[librarySearch,setLibrarySearch]=useState(''),[selectedLibraryWod,setSelectedLibraryWod]=useState(''),[classicChoice,setClassicChoice]=useState(''),[publishToMembers,setPublishToMembers]=useState(false),[libraryCategory,setLibraryCategory]=useState('standard'),[customLibraryCategory,setCustomLibraryCategory]=useState('')
 const [compositeBlocks,setCompositeBlocks]=useState(freshCompositeDraft),[activeBlockId,setActiveBlockId]=useState('a')
 const [minutes,setMinutes]=useState('20'),[durationSeconds,setDurationSeconds]=useState('0'),[notes,setNotes]=useState(''),[stimulus,setStimulus]=useState('')
 const [rounds,setRounds]=useState('5'),[intervalExerciseCount,setIntervalExerciseCount]=useState('1'),[workSeconds,setWorkSeconds]=useState('60'),[restSeconds,setRestSeconds]=useState('10'),[timeCap,setTimeCap]=useState('20'),[timeCapSeconds,setTimeCapSeconds]=useState('0'),[stationCount,setStationCount]=useState('4'),[stationWork,setStationWork]=useState('40'),[stationTransition,setStationTransition]=useState('20'),[stationRounds,setStationRounds]=useState('3')
 const [ladderStart,setLadderStart]=useState('2'),[ladderStep,setLadderStep]=useState('2'),[ladderDirection,setLadderDirection]=useState('up')
 const [emomIntervalMin,setEmomIntervalMin]=useState('1'),[emomIntervalSec,setEmomIntervalSec]=useState('0')
 const [emomLayout,setEmomLayout]=useState('legacy')
 const [deathByIntervalMin,setDeathByIntervalMin]=useState('1'),[deathByIntervalSec,setDeathByIntervalSec]=useState('0')
 const [platformProtected,setPlatformProtected]=useState(false)
 const [partCopyIds,setPartCopyIds]=useState([]),[partCopyError,setPartCopyError]=useState('')
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[canPublishWod,setCanPublishWod]=useState(false),[publishRoleReady,setPublishRoleReady]=useState(false)
 const [prescription,setPrescription]=useState('rx'),[customInstructions,setCustomInstructions]=useState(''),[customUseSets,setCustomUseSets]=useState(false),[combinationMode,setCombinationMode]=useState('For Time')
 const [wizardStep,setWizardStep]=useState(0),[libraryOpen,setLibraryOpen]=useState(false),[pickerFeedback,setPickerFeedback]=useState(null),[rxNotes,setRxNotes]=useState(''),[scaledNotes,setScaledNotes]=useState(''),[intensity,setIntensity]=useState('2')
 useEffect(()=>{if(!libraryOpen||!window.visualViewport)return;const viewport=window.visualViewport;const root=document.documentElement;const update=()=>{root.style.setProperty('--gg-picker-viewport',Math.round(viewport.height)+'px')};update();viewport.addEventListener('resize',update);return()=>{viewport.removeEventListener('resize',update);root.style.removeProperty('--gg-picker-viewport')}},[libraryOpen])
 const [complexSelection,setComplexSelection]=useState({}),[complexDraftBlock,setComplexDraftBlock]=useState(null)
 const [actionKey,setActionKey]=useState(null),[movePartOpen,setMovePartOpen]=useState(false)
 const [replaceKey,setReplaceKey]=useState(null),[structuralUndo,setStructuralUndo]=useState(null)
 const [editingSelectedKey,setEditingSelectedKey]=useState(null),[doseLevelByKey,setDoseLevelByKey]=useState({})
 const [participation,setParticipation]=useState('individual'),[collaboration,setCollaboration]=useState('solo'),[partnerCount,setPartnerCount]=useState('3')
 // Capture unfinished fields as authored, not as the final (and lossy for
 // incomplete doses) database payload. Publishing choice is never restored.
 const draftOrigin=useRef(!initialImport)
 const draftKey=!betaMode&&draftOrigin.current&&!initialImport&&!officeMode&&!assignedClientId&&!planContext&&!editWodId&&!editingWodId&&!copyMode&&!projectDraft&&catalogueReady&&!loading?wodSessionDraftKey(inventoryOwner,'fresh-wod',sessionDraftId):null
 const draftState=useMemo(()=>({
  name,format,equipmentPlan,samspel,selected,libraryCategory,customLibraryCategory,compositeBlocks,activeBlockId,
  minutes,durationSeconds,notes,stimulus,rounds,intervalExerciseCount,workSeconds,restSeconds,timeCap,
  timeCapSeconds,stationCount,stationWork,stationTransition,stationRounds,ladderStart,ladderStep,ladderDirection,emomIntervalMin,
  emomIntervalSec,emomLayout,deathByIntervalMin,deathByIntervalSec,prescription,customInstructions,customUseSets,combinationMode,wizardStep,
  rxNotes,scaledNotes,intensity,participation,collaboration,partnerCount,
  }),[
  name,format,equipmentPlan,samspel,selected,libraryCategory,customLibraryCategory,compositeBlocks,activeBlockId,
  minutes,durationSeconds,notes,stimulus,rounds,intervalExerciseCount,workSeconds,restSeconds,timeCap,
  timeCapSeconds,stationCount,stationWork,stationTransition,stationRounds,ladderStart,ladderStep,ladderDirection,emomIntervalMin,
  emomIntervalSec,emomLayout,deathByIntervalMin,deathByIntervalSec,prescription,customInstructions,customUseSets,combinationMode,wizardStep,
  rxNotes,scaledNotes,intensity,participation,collaboration,partnerCount,
  ])
 const draftBaseline=useRef(draftState)
 const draftHandle=useRef(null)
 const [draftStatus,setDraftStatus]=useState('')
 function restoreDraft(fields){
  const setters={
   name:setName,format:setFormat,equipmentPlan:setEquipmentPlan,samspel:setSamspel,selected:setSelected,
   libraryCategory:setLibraryCategory,customLibraryCategory:setCustomLibraryCategory,compositeBlocks:setCompositeBlocks,activeBlockId:setActiveBlockId,minutes:setMinutes,
   durationSeconds:setDurationSeconds,notes:setNotes,stimulus:v=>setStimulus(trainingGoal(v)),rounds:setRounds,intervalExerciseCount:setIntervalExerciseCount,
   workSeconds:setWorkSeconds,restSeconds:setRestSeconds,timeCap:setTimeCap,timeCapSeconds:setTimeCapSeconds,stationCount:setStationCount,
   stationWork:setStationWork,stationTransition:setStationTransition,stationRounds:setStationRounds,ladderStart:setLadderStart,ladderStep:setLadderStep,
   ladderDirection:setLadderDirection,emomIntervalMin:setEmomIntervalMin,emomIntervalSec:setEmomIntervalSec,emomLayout:setEmomLayout,deathByIntervalMin:setDeathByIntervalMin,
   deathByIntervalSec:setDeathByIntervalSec,prescription:setPrescription,customInstructions:setCustomInstructions,customUseSets:setCustomUseSets,combinationMode:setCombinationMode,
   wizardStep:setWizardStep,rxNotes:setRxNotes,scaledNotes:setScaledNotes,intensity:setIntensity,participation:setParticipation,
   collaboration:setCollaboration,partnerCount:setPartnerCount,
  }
  for(const [field,apply] of Object.entries(setters))apply(fields[field])
  setPublishToMembers(false)
  setLibraryOpen(false);setEditingSelectedKey(null);setDoseLevelByKey({});setPartSettings(null);setReplaceKey(null);setStructuralUndo(null)
 }
 useEffect(()=>{
  if(!draftKey)return
  const baseline=draftBaseline.current
  let handle
  try{handle=openWodSessionDraft(window.sessionStorage,draftKey,baseline)}catch{/* storage can be denied */}
  if(!handle){setDraftStatus('unavailable');return}
  // On first load, never replace user input already entered during catalog load.
  const restored=handle.restored
  const initial=JSON.stringify(baseline)
  if(restored&&JSON.stringify(draftState)!==initial){setDraftStatus('unavailable');return}
  draftHandle.current={handle,key:draftKey,last:JSON.stringify(restored??baseline),closed:false,skipInitialWrite:!!restored}
  if(restored){restoreDraft(restored);setDraftStatus('restored')}else setDraftStatus('')
  return ()=>{draftHandle.current=null}
 },[draftKey])
 useEffect(()=>{
  const active=draftHandle.current
  if(!active||draftKey!==active.key)return
  const next=JSON.stringify(draftState)
  if(active.rearm){active.last=next;active.rearm=false;active.closed=false;return}
  if(active.closed)return
  // Skip only the render that schedules restoration, not later real edits
  // that intentionally return to the editor defaults.
  if(active.skipInitialWrite){active.skipInitialWrite=false;return}
  if(active.last===next)return
  try{
   if(active.handle.write(draftState)){active.last=next;setDraftStatus('saved');return}
  }catch{/* keep the in-memory editor and normal save usable */}
  setDraftStatus('unavailable')
 },[draftKey,draftState])
 function clearDraft(){
  const active=draftHandle.current
  if(!active||active.key!==draftKey)return true
  try{
   if(!active.handle.clear())throw Error('draft changed')
   active.closed=true;setDraftStatus('')
   return true
  }catch{setDraftStatus('unavailable');return false}
 }
 function discardDraft(){
  if(!window.confirm('Forkasta kladden i denne fana?'))return
  if(!clearDraft())return
  if(onCancel){onCancel();return}
  restoreDraft(draftBaseline.current)
  const active=draftHandle.current
  if(active){active.last=JSON.stringify(draftBaseline.current);active.closed=false}
 }
 function exitBuilder(){
  if(draftStatus==='saved'||draftStatus==='restored'){
   // Back leaves the draft intact. Only the dedicated discard action removes it.
   onCancel?.();return
  }
  if((editingWodId||selected.length>0)&&!window.confirm('Avbryta? Ulagra endringar blir forkasta.'))return
  onCancel?.()
 }
 useEffect(()=>{
  if(previousWizardStep.current===wizardStep)return
  previousWizardStep.current=wizardStep
  wizardTopRef.current?.scrollIntoView({block:'start',behavior:'instant'})
 },[wizardStep])

 async function loadWodForEdit(id){
  if(!id)return
  setLoading(true);setError('')
  let request=supabase.from('wods').select('id,name,format,duration_minutes,movements,notes,is_published,timer_settings,category,updated_at,is_archived').eq('id',id)
  if(personalBuilder)request=ownedPersonal(request,inventoryOwner)
  const {data:w,error:e}=await request.single()
  if(e||!w){setError('Kunne ikkje opna WOD for redigering: '+(e?.message||'WOD ikkje funnen'));setLoading(false);return}
  hydrateWod(w,false)
 }
 function hydrateWod(w,localCopy=false){if(w?.timer_settings?.workout_schema?.platform_studio){setPlatformProtected(true);setLoading(false);return}setPlatformProtected(false);setMobileTimeOpen(true);setReplaceKey(null);setStructuralUndo(null);
  officeSource.current=localCopy?null:w
  setOfficeReview(null);setOfficeApproved(false)
  const schema=w.timer_settings?.workout_schema||{}
  if(schema.parallel_station_plan){setGroupStationEditor({source:w,blocked:!!(officeMode||planContext||assignedClientId||copyMode||localCopy||!canPublishWod)});setLoading(false);return}
  setGroupStationEditor(null);
  const config=schema.group_calorie_battle
  setBattle(config||null)
  setCopiedRowMax(schema.row_amrap_max_distance===true)
  setSamspel(samspelConfig(schema));setEquipmentPlan(schema.equipment_plan||{})
  const items=sortWodItems(getWodSchemaItems(schema))
  const engine=normalizeWodEngine(schema,{format:w.format});setParticipation(engine.participation);setCollaboration(engine.collaboration);setPartnerCount(String(engine.participant_count||3));setEditingWodId(copyMode||localCopy?null:w.id);setName(copyMode&&!localCopy&&!planContext?w.name+' (kopi)':w.name);const legacyFormat=w.format||'AMRAP';const emomMatch=/^EMOM(?: ([1-7]))?$/.exec(legacyFormat);const mappedFormat=isEmomFormat(legacyFormat)?'EMOM':legacyFormat==='Pyramid'?'Strength':legacyFormat==='Couplet / Triplet'?(schema.items?.filter(item=>!item.is_rest).length>=3?'Triplet':'Couplet'):legacyFormat==='Ladder / Death By'?(schema.ladder?.type==='Death By'?'Death By':'Ladder'):legacyFormat==='Intervall / Tabata'?(schema.interval?.work_seconds===20&&schema.interval?.rest_seconds===10?'Tabata':'Intervall'):legacyFormat;setFormat(mappedFormat);setPublishToMembers(!planContext&&!localCopy&&!copyMode&&canPublishWod&&!!w.is_published);setLibraryCategory(libraryCategoryForEdit(w));setCustomLibraryCategory('')
  // A minute-only library card rounds up. Prefer the original exact clock on edit.
  const storedEmomSeconds=emomIntervalSeconds(legacyFormat,schema.interval)
  const savedSeconds=Number(schema.duration_seconds)||(isEmomFormat(mappedFormat)?Number(w.timer_settings?.duration_seconds):0)
  const savedRounds=Number(w.timer_settings?.rounds)
  const exactSeconds=savedSeconds>0?savedSeconds:isEmomFormat(mappedFormat)&&Number.isSafeInteger(savedRounds)&&savedRounds>0&&
    Math.ceil(savedRounds*storedEmomSeconds/60)===Number(w.duration_minutes)?savedRounds*storedEmomSeconds:0
  setPendingCount(null)
  setMinutes(String(exactSeconds?Math.floor(exactSeconds/60):w.duration_minutes||20));setDurationSeconds(String(exactSeconds?exactSeconds%60:0))
  setEmomLayout(['all','rotate'].includes(schema.emom_layout)?schema.emom_layout:'legacy')
  setEmomIntervalMin(String(Math.floor(storedEmomSeconds/60)));setEmomIntervalSec(String(storedEmomSeconds%60))
  setNotes(schema.coach_notes??(schema.stimulus&&w.notes===schema.stimulus?'':w.notes||''));setStimulus(trainingGoal(schema.stimulus))
  setIntensity(String(schema.intensity||2));setPrescription(schema.prescription||'rx');setCustomInstructions(schema.custom_instructions||'');setRxNotes(schema.rx_notes||'');setScaledNotes(schema.scaled_notes||'');setWizardStep(!officeMode?2:0);setLibraryOpen(false);setOverviewLevel('rx');setDoseLevelByKey({});setEditingSelectedKey(null);setBuilderMode('build')
  if(config){setTimeCap(String(Math.floor(config.cap_seconds/60)));setTimeCapSeconds(String(config.cap_seconds%60))}
  else if(schema.time_cap_seconds){setTimeCap(String(Math.floor(schema.time_cap_seconds/60)));setTimeCapSeconds(String(schema.time_cap_seconds%60))}else if(mappedFormat==='AMRAP'&&Number(schema.duration_seconds||w.duration_minutes*60)>0){const total=Number(schema.duration_seconds||w.duration_minutes*60);setTimeCap(String(Math.floor(total/60)));setTimeCapSeconds(String(total%60))}else{setTimeCap('');setTimeCapSeconds('0')}
  if(schema.rounds)setRounds(String(schema.rounds))
  if(isFixedInterval(mappedFormat))setIntervalExerciseCount(String(schema.interval_exercise_count||items.length||1))
  if(schema.interval){if(schema.interval.work_seconds)setWorkSeconds(String(schema.interval.work_seconds));if(schema.interval.rest_seconds!=null)setRestSeconds(String(schema.interval.rest_seconds))}
  if(schema.ladder){setLadderStart(String(schema.ladder.start||(mappedFormat==='Death By'?1:2)));setLadderStep(String(schema.ladder.step||(mappedFormat==='Death By'?1:2)));setLadderDirection(schema.ladder.direction||'up')}
  const savedDeathBySeconds=Number(schema.ladder?.interval_seconds)||60
  setDeathByIntervalMin(String(Math.floor(savedDeathBySeconds/60)));setDeathByIntervalSec(String(savedDeathBySeconds%60))
  if(schema.station_circuit){setStationCount(String(schema.station_circuit.station_count||items.length));setStationWork(String(schema.station_circuit.work_seconds||45));setStationTransition(String(schema.station_circuit.transition_seconds??15));setStationRounds(String(schema.station_circuit.rounds||3))}
  const hydrated=items.map(item=>{
   const found=item.is_rest?{id:null,name:'Pause',category:'Pause',body_area:'Heile kroppen',equipment:'Ingen',description:'Planlagd pause mellom øvingar.',is_rest:true}:exercises.find(x=>x.id===item.exercise_id)||{id:item.exercise_id||null,name:item.exercise_name,category:item.category||'Styrke',body_area:item.body_area||'Fullkropp',equipment:item.equipment||'',description:'',video_url:null}
   const base=blankItem(found)
   const sets=(Array.isArray(item.sets)?item.sets:[]).map(s=>({...newSet(),reps:String(s.reps??''),loadMode:s.load_mode||'none',loadKg:String(s.load_kg??''),percent1rm:String(s.percent_1rm??''),rir:s.rir==null?'':String(s.rir),rpe:s.rpe==null?'':String(s.rpe),restSeconds:String(s.rest_seconds??120),tempo:s.tempo||''}))
   return {...base,...(item.amrap_ladder?{amrap_ladder:item.amrap_ladder}:{}),...(item.amrap_rounds?{amrap_rounds:item.amrap_rounds}:{}),prepAlternatives:item.prep_alternatives||[],prep_unlinked:!!item.prep_unlinked&&!base.id,warmup_phase:item.warmup_phase||'specific_prep',is_rest:!!item.is_rest,is_complex:!!item.is_complex||!!item.complex_steps?.length,complex_family:item.complex_family||null,complex_steps:Array.isArray(item.complex_steps)?item.complex_steps:[],pauseSeconds:String(item.rest_duration_seconds??30),sideMode:getWodSideMode(item),levels:hydrateArchitectLevels(item,makeLevels(String(item.reps??''),{})),prescription:item.prescription||{rx_m:null,rx_f:null,scaled_m:null,scaled_f:null,unit:'kg',source:'manual',overridden:false},reps:String(item.reps??''),rowValue:String(item.row_value??item.meters??item.calories??item.work_seconds??''),rowUnit:item.row_unit||(item.calories?'cal':item.work_seconds?'s':'m'),loadMode:item.load_mode||'none',loadKg:String(item.load_kg??''),percent1rm:String(item.percent_1rm??''),percent_1rm_min:item.percent_1rm_min??null,percent_1rm_max:item.percent_1rm_max??null,reference_rm:item.reference_rm||null,rir:item.rir==null?'':String(item.rir),rpe:item.rpe==null?'':String(item.rpe),restSeconds:String(item.rest_seconds??''),tempo:item.tempo||'',coachNote:item.coach_note||'',minuteSlot:item.minute_slot||'',group:item.superset_group||'A',sets:sets.length?sets:[newSet()]}
  }).map((x,i)=>{
   const unit=items[i].erg_max||(config&&items[i].reps==null?(config.unit||'cal'):null)
   return unit?setMaxDose(x,unit):x
  })
  setCompositeBlocks(Array.isArray(schema.composite_blocks)&&schema.composite_blocks.length?schema.composite_blocks.map(block=>isEmomFormat(block.format)?{...block,format:'EMOM',emomIntervalSeconds:emomIntervalSeconds(block.format,{work_every_seconds:block.emomIntervalSeconds??block.interval?.work_every_seconds,work_every_minutes:block.interval?.work_every_minutes})}:({...block})):freshCompositeDraft());setActiveBlockId(schema.composite_blocks?.[0]?.id||'a');setSelected(hydrated.map((item,index)=>({...item,blockId:items[index]?.block_id||schema.composite_blocks?.[0]?.id||'a',repsMode:items[index]?.reps_mode||items[index]?.station_reps_mode||'fixed'})));if(!officeMode&&!localCopy&&!copyMode&&editTarget){
    if(editTarget.kind==='exercise'){
      const matches=items.map((item,index)=>({item,index})).filter(({item})=>Number(item.sort_order)===editTarget.sortOrder&&(item.exercise_id||null)===editTarget.exerciseId&&(item.exercise_name||item.name)===editTarget.exerciseName)
      if(matches.length===1){const {item,index}=matches[0];const key=hydrated[index].key;const level=['rx','scaled','foundation'].includes(editTarget.level)?editTarget.level:'rx';setActiveBlockId(item.block_id||schema.composite_blocks?.[0]?.id||'a');setOverviewLevel(level);setDoseLevelByKey({[key]:level});setEditingSelectedKey(key)}
    }else if(editTarget.kind==='part'){
      const part=schema.composite_blocks?.find(b=>b.id===editTarget.partId)
      if(part){setActiveBlockId(part.id);setPartSettings(part.id)}else if(editTarget.partId==='main'){setMobileTimeOpen(true);setWizardStep(0)}
    }
   }
   setNotice(localCopy?'Lokal arbeidskopi opna. Kontroller dosering og format før ny validering. Originalen blir ikkje endra.':planContext?'Tilpassar berre '+planContext.clientName+' si planøkt.':copyMode?'Kopi opna som kladd. Originalen blir ikkje endra.':'WOD-en er opna for redigering. Endringane blir lagra på same WOD.');setLoading(false)
 }
 useEffect(()=>{load();loadWods()},[])
 const sessionLoaded=useRef(false)
 useEffect(()=>{if(betaMode&&betaSource&&catalogueReady&&publishRoleReady&&!sessionLoaded.current){sessionLoaded.current=true;hydrateWod(betaSource,true);setWizardStep(2);setPublishToMembers(false)}},[betaMode,betaSource,catalogueReady,publishRoleReady])
 useEffect(()=>{if(officeMode&&projectDraft&&catalogueReady&&publishRoleReady){hydrateWod(projectDraft,true)}},[projectDraft,catalogueReady,publishRoleReady])
 useEffect(()=>{if(editWodId&&catalogueReady&&publishRoleReady)loadWodForEdit(editWodId)},[editWodId,copyMode,catalogueReady,publishRoleReady,canPublishWod])
 const reusableCategories=useMemo(()=>savedLibraryCategories(libraryWods,libraryCategory),[libraryWods,libraryCategory])
 async function loadWods(){const {data,error:e}=await supabase.from('wods').select('id,name,format,category,duration_minutes,movements,notes,timer_settings,created_at,is_published,is_archived').eq('is_archived',false).order('created_at',{ascending:false});if(e)setError(e.message);else setLibraryWods((data||[]).filter(w=>!w.is_archived))}
 async function load(){
  setLoading(true)
  setPublishRoleReady(false)
  const {data:{user}}=await supabase.auth.getUser()
  setInventoryOwner(user?.id||null);setPickerRecent(readPickerRecent(user?.id));setPickerFavorites([])
  if(user){
   const {data:memberProfile,error:profileError}=await supabase.from('profiles').select('role').eq('id',user.id).maybeSingle()
   setCanPublishWod(!profileError&&['admin','manager'].includes(memberProfile?.role))
   const fav=await supabase.from('exercise_favorites').select('exercise_name').eq('user_id',user.id);if(!fav.error)setPickerFavorites((fav.data||[]).map(x=>x.exercise_name))
  }else setCanPublishWod(false)
  setPublishRoleReady(true)
  const {data,error:e}=await supabase.from('exercises').select('id,name,category,equipment,video_url,body_area,description,is_rehab,prescription_profiles').eq('is_active',true).order('name')
  if(e)setError(e.message);else setExercises(data||[])
  setCatalogueReady(true);setLoading(false)
 }
 const filtered=useMemo(()=>[...exercises,...GOLF_EXERCISES,...REHAB_EXERCISES,...COMPLEX_EXERCISES].filter(x=>{
  const rehab=isRehabExercise(x)
  const exCategory=(x.category||'').toLowerCase();const matchesCategory=category==='Alle'||(category==='Rehab'?rehab:category==='Golf'?(x.name||'').startsWith('Golf –'):category==='Gymnastikk'?exerciseBrowseCategory(x)==='Gymnastikk':category==='Yoga'?exCategory==='yoga flow'||exCategory==='yoga':!rehab&&exerciseBrowseCategory(x)===category)
   const movementTags=movementTagsFor(x);const matchesMovement=movementFilter==='all'||movementTags.includes(movementFilter)
  const matchesSearch=pickerSearchMatch(x,search)||movementTags.some(tag=>tag.includes(search.trim().toLowerCase()))
  const tags=(x.body_area||'').toLowerCase(),needle=area==='Mage'?'kjerne':area.toLowerCase()
  const matchesEquipment=matchesPickerEquipment(x,equipmentFilter)
  return pickerViewMatch(x,pickerView,pickerFavorites,pickerRecent)&&matchesCategory&&matchesSearch&&matchesMovement&&matchesEquipment&&(category==='Rehab'||area==='Alle område'||tags.includes(needle))
 }).sort((a,b)=>pickerView==='recent'?pickerRecent.indexOf(a.name)-pickerRecent.indexOf(b.name):a.name.localeCompare(b.name,'nn')),[exercises,category,area,search,equipmentFilter,movementFilter,pickerView,pickerFavorites,pickerRecent])
  const showSets=(strengthLike(format)&&format!=='Complex')||(format==='Eigen økt'&&customUseSets)
 const isInterval=intervalFormats.includes(format)||format==='Tabata'||format==='Row Intervals'||format==='Intervall / Tabata'
 const isTimed=isEmomFormat(format)
 const emomEverySeconds=Number(emomIntervalMin)*60+Number(emomIntervalSec)
 const emomTotalSeconds=Number(minutes)*60+Number(durationSeconds)
 // Saved WODs store seconds. Keep the count through incomplete keyboard input.
 const [pendingCount,setPendingCount]=useState(null)
 const exactCount=emomTotalSeconds/emomEverySeconds
 const intervalCount=Number.isInteger(exactCount)&&exactCount>0?String(exactCount):pendingCount??''
 const standaloneEmomIssue=isTimed?emomTotalSeconds===0&&(!Number.isInteger(Number(intervalCount))||Number(intervalCount)<1)
  ?'Skriv inn eit heilt tal intervall frå 1.'
  :emomTotalSeconds>36000?'EMOM kan vara i opptil 600 minutt.':standaloneEmomTimingIssue(emomIntervalMin,emomIntervalSec,minutes,durationSeconds):''
 const isLadder=format==='Ladder'||format==='Death By'
 const isDeathBy=format==='Death By'
 const isAmrap=format==='AMRAP'
 const isForTime=['For Time','Chipper'].includes(format)
 const isCoupletTriplet=['Couplet','Triplet'].includes(format)
 const isTabata=format==='Tabata'
 const isRowIntervals=format==='Row Intervals'
 const isStationCircuit=format==='Stasjonssirkel'
 const isCustom=format==='Eigen økt'
  const isComposite=format===COMPOSITE_FORMAT
  const compositeBlocksWithItems=compositeBlocks.map(block=>{const itemsCount=selected.filter(item=>item.blockId===block.id&&!item.is_rest).length;const configured=compositeChipperTargets(compositeIronTwinsDose(compositeDoubleTracks(block,selected),selected,prescription),selected,x=>quickDoseMetricFor(x)||x.sideMode&&x.sideMode!=='none'?0:Number(doseForItem(x).reps),x=>sharedChipperTarget(x,doseForItem(x),quickDoseMetricFor(x)));return {...normalizeCompositeEmom(configured),itemsCount,...((COMPOSITE_INTERVAL_FORMATS.includes(block.format)||block.format==='Stasjonssirkel')&&!Number(block.minutes)?{minutes:compositeBlockDuration(block,itemsCount)/60}:{})}})
  const isPrepItem=item=>isComposite?compositeBlocks.some(b=>b.id===item.blockId&&(b.warmup_group||flowPurpose(b)==='prep')&&flowReporting(b)==='done'):libraryCategory==='warmup'
  const canUsePrepSets=item=>!item.is_rest&&!item.is_complex&&!quickDoseMetricFor(item)&&isPrepItem(item)&&['Eigen økt','Stoppeklokke'].includes(itemPart(item)?.format)
  const canUsePrepAlternative=item=>!item.is_rest&&isRow(item)&&prepCardioExercise(item)&&['s','min'].includes(item.rowUnit)&&Number(item.rowValue)>0&&(isComposite?compositeBlocks.some(b=>b.id===item.blockId&&(b.warmup_group||flowPurpose(b)==='prep')&&flowReporting(b)==='done'&&['Nedteljing','Eigen økt','Stoppeklokke'].includes(b.format)&&!b.samspel):libraryCategory==='warmup'&&['Nedteljing','Eigen økt','Stoppeklokke'].includes(format)&&!samspel)
  const usesSetsForItem=item=>showSets||(isComposite&&COMPOSITE_STRENGTH_FORMATS.includes(compositeBlocks.find(block=>block.id===item.blockId)?.format))||(canUsePrepSets(item)&&Object.values(item.levels||{}).some(d=>Number(d.sets)>1))
  const isStationItem=item=>isStationCircuit||(isComposite&&compositeBlocks.find(block=>block.id===item.blockId)?.format==='Stasjonssirkel')
  const isOptionalTimedReps=item=>isInterval&&item.repsMode==='amrap'||isComposite&&COMPOSITE_INTERVAL_FORMATS.includes(compositeBlocks.find(block=>block.id===item.blockId)?.format)
  const intervalPlan=isInterval?fixedIntervalSummary({workSeconds,restSeconds,rounds,exerciseCount:intervalExerciseCount}):null
  const timedDoses=selected.flatMap(x=>Object.values(x.levels||{}).map(d=>Number(d.durationSeconds)))
  const commonWork=timedDoses.length&&timedDoses.every(x=>x>0&&x===timedDoses[0])?timedDoses[0]:0
  const formatAdvice=isTimed&&emomLayout!=='all'&&selected.length&&selected.every(x=>!x.is_rest&&!String(x.minuteSlot||'').trim())&&commonWork>0&&commonWork<emomEverySeconds?intervalAdvice({format,periodSeconds:emomEverySeconds,durationSeconds:emomTotalSeconds,workSeconds:commonWork,restSeconds:emomEverySeconds-commonWork,exerciseCount:selected.length,rotating:true}):null
  function useIntervalAdvice(){if(!formatAdvice)return;setFormat('Intervall');setWorkSeconds(String(formatAdvice.workSeconds));setRestSeconds(String(formatAdvice.restSeconds));setRounds(String(formatAdvice.rounds));setIntervalExerciseCount(String(formatAdvice.exerciseCount));setNotice('Format endra. Øvingar og dosering er uendra; siste kvilepause er ikkje med i intervalltimeren.');setError('')}
  const isElapsedFormat=showSets||isLadder||isForTime||(isCoupletTriplet&&combinationMode!=='AMRAP')||isCustom||format==='Complex'
 const standaloneRowMax=copiedRowMax&&isAmrap&&!samspel&&participation==='individual'&&selected.length===1&&isRow(selected[0])&&selected[0].rowUnit==='s'
 const automaticScoring=standaloneRowMax?{type:'distance',fields:['distance']}:scoreForWodFormat(format,combinationMode)
 const stationTotal=isStationCircuit?getFixedSlotTimerState({workSeconds:Number(stationWork),restSeconds:Number(stationTransition),rounds:Number(stationRounds),slotsPerRound:Number(stationCount)}).totalSeconds:0
 const architectParts=architectSections(compositeBlocks,selected,{composite:isComposite,format,category:libraryCategory,emomIntervalSeconds:isTimed?emomEverySeconds:null,seconds:isStationCircuit?stationTotal:isTimed?emomTotalSeconds:isAmrap||isForTime?Number(timeCap)*60:isInterval?intervalPlan?.totalSeconds:0})
 const activeArchitectPart=architectParts.find(p=>p.id===activeBlockId)||architectParts[0]
 const logicalParts=logicalArchitectParts(architectParts,compositeBlocks,isComposite)
 const activeLogicalPart=logicalParts.find(p=>p.blockIds.includes(activeArchitectPart?.id))||logicalParts[0]
 // Keep newly selected parts visible without scrolling the page or stealing focus.
 useEffect(()=>{
  if(!mobileFlow||!isComposite||wizardStep===4)return
  const rail=wizardTopRef.current?.querySelector('.gg-workspace-partline .gg-logical-parts')
  const chip=rail?.querySelector('.gg-part-chip>button[aria-pressed="true"]')
  if(!chip||rail.scrollWidth<=rail.clientWidth)return
  const view=rail.getBoundingClientRect(),item=chip.getBoundingClientRect()
  if(item.left<view.left||item.right>view.right)rail.scrollLeft+=item.left-view.left-(view.width-item.width)/2
 },[activeLogicalPart?.id,logicalParts.length,mobileFlow,isComposite,wizardStep,loading])
 const shownItems=isComposite?activeLogicalPart?.group||[]:selected
 const activePartLabel=isComposite?'Del '+(activeLogicalPart?.partLabel||'A'):''
 const activePartName=activeLogicalPart?.warmup_group?activeLogicalPart.title:activeLogicalPart?.format||'Vel format'
 const targetBlockId=isComposite?activeArchitectPart?.id||compositeBlocks[0]?.id:activeBlockId
 // Keep the search focused until selection click, avoiding a layout shift on blur.
 const preservePickerSearchFocus=event=>{if(event.button!==0||event.isPrimary===false)return;const search=event.currentTarget.closest('.wod-library-portal')?.querySelector('.gg-ce-search input');if(search&&document.activeElement===search)event.preventDefault()}
 const openExercisePicker=()=>{
  // A deliberate return to the catalogue starts a new interaction.
  lastPick.current=null
  if(mobileFlow&&!isComposite&&standaloneEmomIssue){setError(standaloneEmomIssue);return}if(mobileFlow&&!isComposite&&isAmrap&&(!Number.isInteger(Number(timeCap))||Number(timeCap)<1||Number(timeCap)>600)){setError('AMRAP krev ei tidsramme på mellom 1 og 600 minutt.');return}setReplaceKey(null);if(isComposite&&targetBlockId)setActiveBlockId(targetBlockId);setPickerFeedback(null);setError('');setLibraryOpen(true)}
 const blockName=(block,index)=>'Del '+logicalPartLabel(compositeBlocks,index)+(block.warmup_group?' · '+(block.title||block.format):' · '+(block.format||'Vel format'))
 const activatePart=(p)=>{setActiveBlockId(p.id);setEditingSelectedKey(null);setComplexSelection({});setPickerFeedback(null);if(!mobileFlow||![2,3,5].includes(wizardStep))setWizardStep(2);if(!mobileFlow&&isComposite&&!p.format)setPartSettings(p.id)}
 function draftMain(){return {...mainPartFromDraft({format,timeCap,emomTotalSeconds,emomEverySeconds,emomLayout,participation,partnerCount,collaboration,samspel:samspelForSave,rounds,combinationMode,ladderStart,ladderStep,ladderDirection,deathByIntervalSeconds:Number(deathByIntervalMin)*60+Number(deathByIntervalSec),workSeconds,restSeconds,intervalExerciseCount,stationWork,stationTransition,stationRounds,stationCount,customUseSets}),instruction:customInstructions}}
 function promoteParts(parts,rows){setCompositeBlocks(parts);setSelected(rows);setFormat(COMPOSITE_FORMAT);setSamspel(null);setSamspelHelp(false)}
 function addMainPart(nextFormat,sourceWod,anchorId,where='after'){
  try{
   const main=isComposite?compositeBlocks:[draftMain()]
   if(main.length>=8)throw Error('Høgst åtte underdelar i same WOD.')
   const id=crypto.randomUUID(),draft=newDraftPart(id,'Del '+nextMainPartLabel(main))
   const prepared=sourceWod?prepareLibraryWodPart(sourceWod,draft):null
   if(prepared&&!COMPOSITE_BLOCK_FORMATS.includes(prepared.block.format))throw Error('Formatet kan ikkje brukast som øktdel.')
   const block=prepared?{...prepared.block,title:sourceWod.name}:draft
   const rows=selected.map(item=>isComposite?item:{...item,blockId:main[0].id})
   const ordered=insertFlowPart(main,block,!isComposite&&anchorId?main[0].id:anchorId,where)
    promoteParts(ordered,orderFlowRows(ordered,[...rows,...(prepared?prepared.items.map(item=>hydrateLibraryItem(item,id)):[])]))
   if(!prepared&&nextFormat==='Teknikkøving')setCompositeBlocks(rows=>rows.map(row=>row.id===id?{...row,format:'Eigen økt',flowPurpose:'build',prep_countdown:false,minutes:0,scoreMode:'auto',participation:'individual',collaboration:'solo',samspel:null,title:'Teknikkøving'}:row))
   else if(!prepared&&nextFormat)changePartFormat(draft,nextFormat)
   setActiveBlockId(id);setEditingSelectedKey(null);setPartSettings(prepared||mobileFlow?null:id);setPartAddPicker(false);setWizardStep(2);setError('');setNotice('');return id
  }catch(e){setError(e.message||'Kunne ikkje leggja til treningsdel.');setPartAddPicker(false)}
 }
 function applyRemainingParts(parts,rows){
  if(parts.length===1&&!parts[0].warmup_group){
   const d=singleDraftFromPart(parts[0],rows)
   if(parts[0].instruction)setCustomInstructions(parts[0].instruction)
   setEmomLayout(parts[0].emomLayout||(!parts[0].session_preserve_items&&!parts[0].samspel&&!rows.some(x=>x.minuteSlot)?'all':'legacy'));setFormat(d.format);setMinutes(d.minutes);setDurationSeconds(d.durationSeconds);setTimeCap(d.timeCap);setTimeCapSeconds('0');setRounds(d.rounds);setEmomIntervalMin(d.emomIntervalMin);setEmomIntervalSec(d.emomIntervalSec);setDeathByIntervalMin(d.deathByIntervalMin);setDeathByIntervalSec(d.deathByIntervalSec);setLadderStart(d.ladderStart);setLadderStep(d.ladderStep);setLadderDirection(d.ladderDirection);setWorkSeconds(d.workSeconds);setRestSeconds(d.restSeconds);setIntervalExerciseCount(d.intervalExerciseCount);setStationCount(d.stationCount);setStationWork(d.stationWork);setStationTransition(d.stationTransition);setStationRounds(d.stationRounds);setCombinationMode(d.combinationMode);setParticipation(d.participation);setPartnerCount(d.partnerCount);setCollaboration(d.collaboration);setSamspel(d.samspel);setCompositeBlocks(freshCompositeDraft());setSelected(rows.map(item=>({...item,blockId:'a'})));setActiveBlockId('a')
  }else{setCompositeBlocks(parts);setSelected(rows);setActiveBlockId(parts.find(b=>!b.warmup_group)?.id||parts[0]?.id)}
  setEditingSelectedKey(null);setPartSettings(null);setError('')
 }
 function moveMainPart(block,delta){
   const parts=moveFlowPart(compositeBlocks,block.id,delta)
   if(parts===compositeBlocks)return
   let mainIndex=0
   const renamed=parts.map(b=>b.warmup_group?b:{...b,title:/^Del [A-H]$/.test(b.title||'')?'Del '+String.fromCharCode(65+mainIndex++):(mainIndex++,b.title)})
   setCompositeBlocks(renamed);setSelected(rows=>orderFlowRows(renamed,rows))
  }
 function removeMainPart(block){
  if(compositeBlocks.filter(b=>!b.warmup_group).length<=1)return
  if(selected.some(x=>x.blockId===block.id)&&!window.confirm('Fjerna denne treningsdelen og øvingane i han? Dei andre delane blir urørte.'))return
  applyRemainingParts(compositeBlocks.filter(b=>b.id!==block.id),selected.filter(x=>x.blockId!==block.id))
 }
  const inlinePart=mobileFlow&&isComposite?compositeBlocks.find(b=>b.id===targetBlockId&&!b.warmup_group):null
  const rowGoalFor=block=>{
   if(block?.format!=='AMRAP'||block.samspel||block.session_timer_settings||partWorkIntent(block)!=='solo')return null
   const rows=selected.filter(x=>x.blockId===block.id)
   return rows.length===1&&isRow(rows[0])&&!rows[0].is_rest?rows[0]:null
  }
  const inlineRow=rowGoalFor(inlinePart)
  const followsClock=(part,item)=>part.scoreMode==='distance'&&item.rowUnit==='s'&&Number(item.rowValue)===Math.round(Number(part.minutes)*60)
  function applyMaxRow(item,seconds){
   setSelected(rows=>rows.map(x=>x.key!==item.key?x:{...x,rowUnit:'s',rowValue:String(seconds),meters:'',calories:'',workSeconds:'',levels:Object.fromEntries(Object.entries(x.levels||{}).map(([key,dose])=>[key,{...dose,...rowingDosePatch('s',String(seconds))}]))}))
  }
  function changePartSettings(block,patch){
   const value=patch.minutes,item=rowGoalFor(block),seconds=Math.round(Number(value)*60)
   if(Object.hasOwn(patch,'minutes')&&item&&followsClock(block,item))applyMaxRow(item,seconds>0?seconds:'')
   setCompositeBlocks(rows=>rows.map(b=>b.id===block.id?updateBuilderCompositeEmom(b,patch):b))
   setError('')
  }
  const changeInlineMinutes=(block,minutes)=>changePartSettings(block,{minutes})
  function rowGoalAction(item){
   const block=itemPart(item)
   if(rowGoalFor(block)?.key!==item.key)return null
   return {ready:Number(block.minutes)>0,active:followsClock(block,item),apply:()=>setMaxRowGoal(block,item)}
  }
  function setMaxRowGoal(block,item){
   const seconds=Math.round(Number(block.minutes)*60)
   if(!item||seconds<1||seconds>10800)return
   applyMaxRow(item,seconds)
   setCompositeBlocks(rows=>rows.map(b=>b.id===block.id?{...b,scoreMode:'distance'}:b))
   setError('')
  }
  const quickBlock=isComposite?compositeBlocks.find(b=>b.id===partSettings):null
  const quickBlockTimingIssue=compositeAuthoringEmomIssue(quickBlock)
  const sharedCap=sharedBuyInCap(compositeBlocks)
  const canSharedCap=compositeBlocks.length===2&&['For Time','Chipper'].includes(compositeBlocks[0]?.format)&&compositeBlocks[1]?.format==='AMRAP'&&compositeBlocks.every(b=>!b.samspel&&!b.warmup_group&&!b.session_timer_settings)
  function setSharedCap(min){const cap=Math.round(Number(min)*60);setCompositeBlocks(old=>old.map((b,i)=>i===0?{...b,shared_cap_seconds:cap||undefined,...(cap?{minutes:cap/60,transitionMode:'manual',transitionSeconds:0}:{})}:{...b,...(cap?{minutes:cap/60}:{})}));setError('')}
  const quickEmomTotalSeconds=Math.round(Number(quickBlock?.minutes||0)*60)
  const updateQuickBlock=patch=>setCompositeBlocks(rows=>rows.map(b=>b.id===quickBlock?.id?updateBuilderCompositeEmom(b,patch):b))
  const warmupBlocks=isComposite?compositeBlocks.filter(b=>b.warmup_group):[]
  const savedWarmups=libraryWods.filter(w=>w.id!==editingWodId&&!w.is_archived&&(w.category==='warmup'||w.timer_settings?.workout_schema?.library_category==='warmup'))
 const itemPart=x=>isComposite?compositeBlocks.find(b=>b.id===x.blockId):{format}
 const allowsTimedReps=ex=>dosePresentation({ex,dose:doseForItem(ex,overviewLevel),metric:quickDoseMetricFor(ex),format:itemPart(ex)?.format,timed:isStationItem(ex)||isOptionalTimedReps(ex)||isInterval,prep:isPrepItem(ex)}).timedReps
 const deathByItem=x=>!x.is_rest&&itemPart(x)?.format==='Death By'
 const deathByPreview=x=>{const b=itemPart(x);return deathByRepPreview(isComposite?b?.ladderStart:ladderStart,isComposite?b?.ladderStep:ladderStep)}
 const doseSummary=(x,level)=>deathByItem(x)?'Rundemål: '+deathByPreview(x):architectDose(x,level)
 const issueFor=x=>x.erg_max&&supportsMax(x)?null:architectDoseIssue(x,{metric:quickDoseMetricFor(x),format:itemPart(x)?.format,timed:isInterval||isStationItem(x)||isOptionalTimedReps(x),strength:usesSetsForItem(x)||canUsePrepSets(x),optionalQuantity:isOpenTechniquePart(itemPart(x)),level:'rx'})
 const samspelForSave=samspelChipper(samspel)?{...samspel,targets:selected.map(x=>samspel.team_totals_only?sharedChipperTarget(x,doseForItem(x),quickDoseMetricFor(x)):({exercise_name:String(x.name||'').trim(),target_reps:quickDoseMetricFor(x)||x.sideMode&&x.sideMode!=='none'?0:Number(doseForItem(x).reps)}))}:(samspelPairedEmom(samspel)||samspelDouble(samspel))?{...samspel,tracks:selected.map(x=>String(x.name||'').trim()),switch_seconds:emomEverySeconds,duration_seconds:emomTotalSeconds}:samspelStrength(samspel)?{...samspel,exercise_name:String(selected[0]?.name||'').trim(),planned_sets:Number(selected[0]?.levels?.[prescription]?.sets||1)}:samspelEmom(samspel)?{...samspel,switch_seconds:emomEverySeconds,duration_seconds:emomTotalSeconds}:samspel
 const plannedEquipmentItems=equipmentItemsForSamspel(selected,samspelForSave).concat(isComposite?compositeBlocks.flatMap((block,i)=>equipmentItemsForSamspel([],block.samspel).map(x=>({...x,key:x.key+'-'+i}))):[])
 const samspelProblem=samspelIssue(samspelForSave,{format,participation,collaboration,participantCount:Number(partnerCount),items:selected})
 const architectIssues=selected.filter(x=>issueFor(x)).map(x=>({item:x,message:issueFor(x),part:architectParts.find(p=>p.group.some(y=>y.key===x.key))}))
 const automaticScoreLabel=isComposite?'Resultat per del · etter format':isDeathBy?'Fullførte rundar før fristen':SCORE_TYPES.find(item=>item.value===automaticScoring.type)?.label||'Repetisjonar'
 function loadClassicWod(){
  setBattle(null);setCopiedRowMax(false);setEmomLayout('legacy')
  setEquipmentPlan({});setSamspel(null)
  const preset=CLASSIC_WODS.find(x=>x.name===classicChoice)
  if(!preset)return
  const norm=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'')
  const findExercise=name=>{
   const aliases={'run':['run','running'],'row':['row','rowing','romaskin'],'air squat':['air squat','squat'],'pull-up':['pull up','pullup'],'push-up':['push up','pushup'],'double-under':['double under','doubleunder'],'clean and jerk':['clean and jerk'],'hang power clean':['hang power clean'],'power snatch':['power snatch'],'squat clean':['squat clean'],'handstand push-up':['handstand push up','hspu'],'ring dip':['ring dip'],'wall ball':['wall ball','wallball'],'back extension':['back extension']}
   const candidates=[name,...(aliases[name]||[])]
   return exercises.find(ex=>candidates.some(q=>norm(ex.name)===norm(q)))||null
  }
  const rows=preset.items.map(([movement,reps])=>{
   const match=findExercise(movement)
   const base=blankItem(match||{id:null,name:movement,category:'Kondisjon',equipment:'',body_area:'Fullkropp',video_url:null,description:''})
   return {...base,reps,rowValue:'',coachNote:'',loadMode:'none'}
  })
  setSelected(rows);setName(preset.name);setFormat(preset.format);setMinutes(String(preset.minutes));setDurationSeconds('0');setTimeCap(String(preset.minutes));setTimeCapSeconds('0');setRounds(String(preset.rounds||1));setNotes(preset.notes);setStimulus('')
  setPrescription('rx');setClassicChoice('');setWizardStep(2);setNotice(preset.name+' er lasta inn. Kontroller øvingar, RX-belastning og skalering før publisering.');setError('')
 }
 function applyImportedWod(parsed){
  setBattle(null);setCopiedRowMax(false);setEmomLayout(parsed.impuls?'rotate':'legacy')
  const imported=parsed.items.filter(row=>row.exercise).map(row=>{
   const exercise=row.exercise
   const item={...blankItem(exercise),blockId:row.block_id||'a',minuteSlot:row.minuteSlot||''}
   const quantity=row.quantity
   const metric=quickDoseMetricFor(exercise)
   item.reps=quantity?'':String(row.reps??'10')
   if(row.sideMode)item.sideMode=row.sideMode
   if(!quantity&&!item.reps&&(isFixedInterval(parsed.format)||isFixedInterval(parsed.blocks?.find(b=>b.id===row.block_id)?.format)))item.repsMode='amrap'
   if(Number.isInteger(Number(row.sets))&&Number(row.sets)>=1&&Number(row.sets)<=30)item.sets=Array.from({length:Number(row.sets)},()=>({...newSet(),reps:item.reps}))
   const dose={...item.levels.rx,reps:item.reps,...(row.sets?{sets:String(row.sets)}:{}),...(row.rirTarget?{loadMode:'rir',rirRange:row.rirTarget,loadKgMen:'',loadKgWomen:'',loadKg:'',percent1rm:''}:{}),instruction:row.loadKg?'Importert belastning ca. '+row.loadKg.toFixed(1)+' kg. Stadfest korrekt RX/Scaled/Foundation-belastning.':''}
   if(quantity){
    if(metric==='rowing'){item.rowValue=String(quantity.value);item.rowUnit=quantity.unit;Object.assign(dose,rowingDosePatch(quantity.unit,String(quantity.value)))}
    else if(quantity.unit==='cal')dose.calories=String(quantity.value)
    else if(quantity.unit==='m')dose.distanceMeters=String(quantity.value)
    else if(quantity.unit==='s')dose.durationSeconds=String(quantity.value)
    else if(quantity.unit==='min')dose.durationSeconds=String(quantity.value*60)
   }
   item.levels=Object.fromEntries(Object.entries(item.levels).map(([level,existing])=>[level,level==='rx'?dose:{...existing,reps:item.reps,...(quantity?.unit==='m'?{distanceMeters:String(quantity.value)}:{}),...(quantity?.unit==='s'?{durationSeconds:String(quantity.value)}:{}),...(quantity?.unit==='min'?{durationSeconds:String(quantity.value*60)}:{}),...(quantity?.unit==='cal'?{calories:String(quantity.value)}:{})}]))
   if(parsed.impuls){
    item.sideMode='none'
    item.workSeconds=quantity?.unit==='s'?String(quantity.value):''
    item.meters='';item.calories=''
   }
   if(row.importLevels)item.levels=Object.fromEntries(Object.entries(item.levels).map(([key,existing])=>[key,{...existing,...(row.importLevels[key]||{})}]))
   item.levels=Object.fromEntries(Object.entries(item.levels).map(([level,d])=>{
    const pair=row.levelLoads?.[level]
    return [level,{...d,...(row.sets?{sets:String(row.sets)}:{}),...(row.instruction?{instruction:row.instruction}:{}),...(row.instruction&&row.rirTarget?{loadMode:'rir',rirRange:row.rirTarget,loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:''}:{}),...(pair?{loadMode:'kg',loadKg:'',loadKgMen:String(pair.loadKgMen),loadKgWomen:String(pair.loadKgWomen)}:{}),...(row.maxReps?{maxReps:true}:{}),...(row.relativeLoad?{relativeLoad:row.relativeLoad}:{})}]
   }))
   item.coachNote=row.instruction||(row.loadKg?'Importert belastning ca. '+row.loadKg.toFixed(1)+' kg – stadfest belastning per nivå.':'')
   if(parsed.warmupPreset){item.warmup_phase=row.warmup_phase;item.sideMode=row.sideMode||'';item.coachNote=row.coachNote||'';item.levels=Object.fromEntries(Object.entries(item.levels).map(([level,d])=>[level,{...d,loadMode:'none',loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:'',rir:'',rirRange:'',instruction:row.coachNote||''}]))}
   return item
  })
  if(!imported.length){setError('Ingen øvingar er kopla til biblioteket. Gå tilbake til importen og vel øvingar.');return}
  if(isFixedInterval(parsed.format)){setIntervalExerciseCount(String(imported.length));setWorkSeconds(String(parsed.fixedTiming?.workSeconds??''));setRestSeconds(String(parsed.fixedTiming?.restSeconds??''))}
  if(isEmomFormat(parsed.format)){const every=emomIntervalSeconds(parsed.format,{work_every_seconds:parsed.emomIntervalSeconds});setEmomIntervalMin(String(Math.floor(every/60)));setEmomIntervalSec(String(every%60))}
  setEquipmentPlan({});setSamspel(null);const importedSeconds=Math.round((Number(parsed.minutes)||0)*60);setDurationSeconds(String(importedSeconds%60));setTimeCapSeconds(String(importedSeconds%60));
  setCompositeBlocks(Array.isArray(parsed.blocks)&&parsed.blocks.length?parsed.blocks.map(block=>({...block,flowPurpose:flowPurpose(block)})):defaultCompositeBlocks());setActiveBlockId(parsed.blocks?.[0]?.id||'a');setName(parsed.name||'Importert WOD');setFormat(parsed.format||'Eigen økt');setMinutes(String(importedSeconds?Math.floor(importedSeconds/60):20));setTimeCap(importedSeconds?String(Math.floor(importedSeconds/60)):'');setRounds(String(parsed.rounds||1));setSelected(imported);setNotes(parsed.notes||'');setStimulus(trainingGoal(parsed.stimulus));setLibraryCategory(parsed.warmupPreset?'warmup':'standard');if(parsed.warmupPreset){setIntensity('1');setParticipation('individual');setCollaboration('solo')}setPublishToMembers(false);setWizardStep(2);setError('');setNotice(parsed.impuls?'HurtigWOD er klar. Kontroller teknikk, utstyr og belastning før lagring.':'WOD-teksten er tolka og lagd inn i byggjaren. Kontroller alle øvingar, belastningar og doseringsnivå før lagring.')
 }
 useEffect(()=>{
  if(!loading&&initialImport&&!editWodId){draftOrigin.current=!!(initialImport.impuls&&sessionDraftId);applyImportedWod(initialImport);onImportConsumed?.()}
 },[loading,initialImport,editWodId])
 function clearOpenTechniqueDose(item){
  if(!isComposite||!isOpenTechniquePart(compositeBlocks.find(b=>b.id===item.blockId)))return
  Object.assign(item,{erg_max:false,reps:'',rowValue:'',meters:'',calories:'',workSeconds:'',restSeconds:'',loadMode:'none',loadKg:'',percent1rm:'',rir:'',rpe:'',sets:[],prescription:{},levels:makeLevels('')})
 }
 const lastPick=useRef(null)
 function removePickerEntry(matches){
  const last=matches.at(-1)
  if(!last||replaceKey)return
  applyStructuralEdit(selected.filter(row=>row.key!==last.key),'Øving fjerna')
  setPickerFeedback({name:last.name,count:matches.length-1,removed:true})
  if(editingSelectedKey===last.key)setEditingSelectedKey(null)
  lastPick.current=null
 }
 function pickExercise(ex,repeat=false){
  const id=ex.id||ex.name
  const now=performance.now()
  const previous=lastPick.current
  if(previous&&previous.id===id&&previous.block===targetBlockId&&now-previous.at<650)return
  lastPick.current={id,block:targetBlockId,at:now}
  const existing=shownItems.find(x=>(!isComposite||x.blockId===targetBlockId)&&(ex.id?x.id===ex.id:x.name===ex.name))
  if(existing&&!repeat&&!replaceKey){
   setLibraryOpen(false)
   setActiveBlockId(existing.blockId||'a')
   setDoseLevelByKey(levels=>({...levels,[existing.key]:overviewLevel}))
   setEditingSelectedKey(existing.key)
   setWizardStep(3)
   return
  }
  add(ex)
 }
 function add(ex,explicitBlock=targetBlockId,explicitReplacement=replaceKey){if(explicitReplacement){
   const original=selected.find(x=>x.key===explicitReplacement)
   if(!original||!canReplaceItem(original)||ex.is_complex||ex.is_rest||!ex.id){setError('Vel ei vanleg øving frå biblioteket.');return}
   if(original.id===ex.id){setReplaceKey(null);setLibraryOpen(false);return}
   if(!window.confirm('Byta '+original.name+' til '+ex.name+'? Doseringa blir sett til standard for den nye øvinga.'))return
   const next={...blankItem(ex,{quick:mobileFlow}),key:original.key,blockId:original.blockId,warmup_phase:original.warmup_phase,minuteSlot:original.minuteSlot,group:original.group,prescription:loadPairFor(ex)||{}}
   const metric=quickDoseMetricFor(next)
   if(['distance','calories','time','rowing'].includes(metric)){next.reps='';next.levels=Object.fromEntries(Object.entries(next.levels).map(([level,d])=>[level,{...d,reps:'',...(metric==='rowing'?rowingDosePatch(next.rowUnit,next.rowValue):{})}]))}
   clearOpenTechniqueDose(next)
   const updated=selected.map(x=>x.key===explicitReplacement?inheritLadder(next):x)
   applyStructuralEdit(updated,'Øving bytt');setPickerRecent(rememberPickerRecent(inventoryOwner,ex.name));setReplaceKey(null);setLibraryOpen(false);setEditingSelectedKey(next.key);setError('');return
  }if(isInterval&&selected.length>=Number(intervalExerciseCount)){setError(`Du har valt ${intervalExerciseCount} øvingar/drag. Endre talet i oppsettet dersom du vil leggja til fleire.`);return}if(isStationCircuit&&selected.length>=Number(stationCount)){setError(`Du har valt ${stationCount} stasjonar. Fjern ei øving eller auk talet på stasjonar før du legg til fleire.`);return}setError('');const item={...blankItem(ex,{quick:mobileFlow}),blockId:explicitBlock};if(isRow(item)&&isComposite&&compositeBlocks.some(b=>b.id===explicitBlock&&b.format==='AMRAP'&&!b.samspel)){item.rowValue='';item.meters='';}item.prescription=loadPairFor(ex)||{};if(isStationItem(item)||isInterval||isOptionalTimedReps(item)){item.reps='';item.repsMode='amrap';item.levels=Object.fromEntries(Object.entries(item.levels).map(([level,d])=>[level,{...d,reps:''}]))}const metric=quickDoseMetricFor(ex);if(['distance','calories','time','rowing'].includes(metric)){item.reps='';item.levels=Object.fromEntries(Object.entries(item.levels).map(([level,d])=>[level,{...d,reps:'',...(metric==='rowing'&&level==='rx'?rowingDosePatch(item.rowUnit,item.rowValue):{})}]))}clearOpenTechniqueDose(item);const count=selected.filter(x=>(!isComposite||x.blockId===explicitBlock)&&(ex.id?x.id===ex.id:x.name===ex.name)).length+1;setPickerFeedback({name:ex.name,count});setPickerRecent(rememberPickerRecent(inventoryOwner,ex.name));const next=[...selected,{...inheritLadder(item),...(isStationCircuit?{reps:'',repsMode:'amrap'}:{})}]
  setStructuralUndo({before:selected,after:next,label:'Øving lagt til'})
  setSelected(next)}
 function loadZuendung(asPart=false){
  try{
   const group=buildZuendung(zuendungId,zuendungMode,exercises)
   if(asPart&&!isComposite)throw Error('Vel samansett økt først.')
   const previous=asPart?compositeBlocks.filter(b=>!b.warmup_group):[]
   if(asPart&&previous.length+group.blocks.length>8)throw Error('Del 0 treng tre øktdelar. Det kan vera høgst åtte totalt.')
   if(!asPart&&(editingWodId||selected.length)&&!window.confirm('Last oppvarming som ny kladd? Ulagra endringar blir forkasta.'))return
   if(asPart&&compositeBlocks.some(b=>b.warmup_group)&&!window.confirm('Byta eksisterande Del 0? Hovudøkta blir urørt.'))return
   const rows=group.items.map(({exercise,blockId,phase,move,unlinked})=>{
    const item=blankItem(exercise),row=exercise.equipment==='Romaskin',levels=makeLevels(move.reps,{})
    for(const dose of Object.values(levels)){dose.reps=move.reps;dose.durationSeconds=move.seconds?String(move.seconds):'';dose.instruction=move.note;dose.loadMode='none'}
    return {...item,blockId,warmup_phase:phase,sideMode:move.side,reps:move.reps,repsMode:'fixed',rowValue:row?String(move.seconds||180):'',rowUnit:row?'s':'m',meters:'',calories:'',workSeconds:move.seconds?String(move.seconds):'',loadMode:'none',loadKg:'',minuteSlot:move.minuteSlot,coachNote:move.note,levels,prep_unlinked:unlinked,prescription:null}
   })
   if(!asPart){setEditingWodId(null);setName(group.preset.name+(zuendungMode==='partner'?' · Samspel':''));setLibraryCategory('warmup');setParticipation(zuendungMode);setPartnerCount('2');setCollaboration(zuendungMode==='partner'?'parallel':'solo');setIntensity('1');setStimulus('Oppvarming · '+group.preset.focus+' · RPE 3–5.');setNotes('Felles grunnstamme frå introkurset. Ingen konkurranse.');setEquipmentPlan({});setSamspel(null);setFormat(COMPOSITE_FORMAT)}
   setCompositeBlocks([...group.blocks,...previous]);setSelected(old=>[...rows,...(asPart?old.filter(x=>previous.some(b=>b.id===x.blockId)):[])]);setActiveBlockId(group.blocks[0].id);setWizardStep(3);setError('');setNotice('Del 0 · '+group.preset.name+' er lasta i kladden.'+(group.unlinked.length?' Namngjevne førebuingsøvingar utan katalog-ID: '+group.unlinked.join(', ')+'. Kontroller før lagring.':''))
  }catch(e){setError(e.message||'Kunne ikkje lasta oppvarming.')}
 }
 function changePartFormat(block,nextFormat){
  if(nextFormat==='Teknikkøving'&&!block.format){
   setCompositeBlocks(rows=>rows.map(row=>row.id===block.id?{...row,format:'Eigen økt',flowPurpose:'build',prep_countdown:false,minutes:0,scoreMode:'auto',participation:'individual',collaboration:'solo',samspel:null,title:'Teknikkøving'}:row))
   return
  }
  if(nextFormat===block.format)return
  if(selected.some(x=>x.blockId===block.id&&x.amrap_ladder)){setError('Fjern AMRAP-stigen før du byter format.');return}
  const previousDefault=scoreForWodFormat(block.format,block.combinationMode||'For Time').type
   const patch={format:nextFormat,...(!block.scoreMode||block.scoreMode==='auto'||block.scoreMode===previousDefault?{scoreMode:'auto'}:{}),samspel:nextFormat==='Eigen økt'&&samspelNoncompetitive(block.samspel)||nextFormat==='EMOM'&&samspelClockedEmom(block.samspel)||nextFormat==='Strength'&&samspelStrength(block.samspel)||nextFormat==='AMRAP'&&samspelRelay(block.samspel)||nextFormat==='Chipper'&&samspelChipper(block.samspel)?block.samspel:null,workSeconds:nextFormat==='Tabata'?20:45,restSeconds:nextFormat==='Tabata'?10:15,rounds:nextFormat==='For Time'?'':nextFormat==='Tabata'?8:3,includeFinalRest:false,...(nextFormat==='Death By'?{ladderStart:1,ladderStep:1,ladderDirection:'up',deathByIntervalSeconds:60}:{}),...(nextFormat==='EMOM'?{emomIntervalSeconds:60,emomLayout:selected.some(x=>x.blockId===block.id&&x.minuteSlot)?'legacy':'rotate'}:{emomLayout:null})}
  if(block.samspel&&!patch.samspel&&!window.confirm('Byta format og fjerna den Samspel-malen som ikkje passar det nye formatet? Øvingane blir bevarte.'))return
  if(!block.format||!partWorkOptions({...block,format:nextFormat}).some(([id])=>id===partWorkIntent(block))){Object.assign(patch,{participation:'individual',participant_count:1,collaboration:'solo',samspel:null,scoreMode:'auto',flowReporting:'auto'})}
  setCompositeBlocks(rows=>rows.map(row=>row.id===block.id?{...row,...patch}:row))
 }
 function duplicatePart(block){if(compositeBlocks.length>=8)return;const id=crypto.randomUUID();const copy=copyWodPart(block,selected,id,()=>crypto.randomUUID());setCompositeBlocks(rows=>[...rows,copy.block]);setSelected(rows=>[...rows,...copy.items]);setActiveBlockId(id);setNotice('Øktdelen er kopiert til ein ny del i kladden.')}
 function repeatPreviousPart(){
  try{
   if(!selected.length)throw Error('Legg til ei øving før du gjentek delen.')
   if(isComposite){
    const source=compositeBlocks.find(b=>b.id===activeBlockId&&!b.warmup_group)||[...compositeBlocks].reverse().find(b=>!b.warmup_group)
    if(!source)throw Error('Vel ein treningsdel å gjenta.')
    duplicatePart(source)
   }else{
    const original=draftMain(),id=crypto.randomUUID()
    const copy=copyWodPart(original,selected,id,()=>crypto.randomUUID())
    promoteParts([original,copy.block],[...selected.map(item=>({...item,blockId:original.id})),...copy.items])
    setActiveBlockId(id)
   }
   setPartSettings(null);setWizardStep(2);setError('');setNotice('Delen er gjenteken. Juster berre det som skal vera annleis.')
  }catch(e){setError(e.message||'Kunne ikkje gjenta delen.')}
 }
 function hydrateLibraryItem(item,blockId){
     const found=item.is_rest?{id:null,name:'Pause',category:'Pause',equipment:'Ingen',is_rest:true,body_area:'Heile kroppen'}:exercises.find(ex=>ex.id===item.exercise_id)||{id:item.exercise_id||null,name:item.exercise_name||'Øving',category:item.category||'Styrke',equipment:item.equipment||'',body_area:item.body_area||'Fullkropp'}
     const sets=(item.sets||[]).map(s=>({...newSet(),reps:String(s.reps??''),loadMode:s.load_mode||'none',loadKg:String(s.load_kg??''),rir:s.rir==null?'':String(s.rir),tempo:s.tempo||''}))
     return {...blankItem(found),blockId,...(item.amrap_ladder?{amrap_ladder:item.amrap_ladder}:{}),...(item.amrap_rounds?{amrap_rounds:item.amrap_rounds}:{}),prepAlternatives:item.prep_alternatives||[],prep_unlinked:!!item.prep_unlinked&&!found.id,warmup_phase:item.warmup_phase||'specific_prep',is_rest:!!item.is_rest,is_complex:!!item.is_complex,complex_family:item.complex_family||null,complex_steps:item.complex_steps||[],pauseSeconds:String(item.rest_duration_seconds??30),sideMode:getWodSideMode(item),
      reps:String(item.reps??''),repsMode:item.reps_mode||'fixed',percent_1rm_min:item.percent_1rm_min??null,percent_1rm_max:item.percent_1rm_max??null,reference_rm:item.reference_rm||null,
      levels:hydrateArchitectLevels(item,makeLevels(String(item.reps??''),{})),loadMode:item.load_mode||'none',loadKg:String(item.load_kg??''),
      rowValue:String(item.row_value??item.meters??item.calories??item.work_seconds??''),rowUnit:item.row_unit||(item.calories?'cal':item.work_seconds?'s':'m'),
      coachNote:item.coach_note||'',minuteSlot:item.minute_slot||'',group:item.superset_group||'A',
      sets:sets.length?sets:[newSet()],prescription:item.prescription||null}
 }
 function attachSavedWarmup(wod){
  try{
   if(!wod||wod.id===editingWodId)throw Error('Vel ei anna lagra oppvarming.')
   const oldPrep=isComposite?compositeBlocks.filter(b=>b.warmup_group):[]
   const main=isComposite?compositeBlocks.filter(b=>!b.warmup_group):[draftMain()]
   const prepared=prepareLibraryWarmup(wod)
   if(main.length+prepared.blocks.length>8)throw Error('Oppvarminga og hovudøkta kan ha høgst åtte underdelar totalt.')
   if(!main.length)throw Error('Legg til ei hovudøkt først.')
   const copied=prepared.items.map(item=>hydrateLibraryItem(item,item.block_id))
   if(oldPrep.length&&!window.confirm('Byta Del 0? Hovudøkta blir urørt.'))return
   const oldIds=new Set(oldPrep.map(b=>b.id))
   promoteParts([...prepared.blocks,...main],[...copied,...selected.filter(item=>!oldIds.has(item.blockId)).map(item=>isComposite?item:{...item,blockId:main[0].id})])
   setFormat(COMPOSITE_FORMAT);setActiveBlockId(main[0].id);setEditingSelectedKey(null);if(!mobileFlow)setWizardStep(2);else if(wizardStep===4)setWizardStep(2);setWarmupPicker(false);setWarmupInfo(null);setError('');setNotice('Del 0 · '+wod.name+' lagt til. Originalen er uendra.')
  }catch(e){setError(e.message||'Kunne ikkje leggja til oppvarming.');setWarmupPicker(false)}
 }
 function removeSavedWarmup(){
  const ids=new Set(compositeBlocks.filter(b=>b.warmup_group).map(b=>b.id))
  if(!ids.size||!window.confirm('Fjerna Del 0 frå kladden? Hovudøkta og biblioteket blir urørte.'))return
  const main=compositeBlocks.filter(b=>!ids.has(b.id))
  if(!main.length)return
  applyRemainingParts(main,selected.filter(item=>!ids.has(item.blockId)))
 }
 function reuseLibraryWod(block,sourceWod){
   if(!sourceWod)return
   if(sourceWod.timer_settings?.workout_schema?.samspel&&!samspelNoncompetitive(samspelConfig(sourceWod.timer_settings?.workout_schema))&&!samspelClockedEmom(samspelConfig(sourceWod.timer_settings?.workout_schema))&&!samspelStrength(samspelConfig(sourceWod.timer_settings?.workout_schema))&&!samspelRelay(samspelConfig(sourceWod.timer_settings?.workout_schema))&&!samspelChipper(samspelConfig(sourceWod.timer_settings?.workout_schema))){setError('Samspel-oppsettet kan ikkje brukast som øktdel.');return}
   const existing=selected.filter(item=>item.blockId===block.id)
   if(existing.length&&!window.confirm('Byta ut dei '+existing.length+' eksisterande øvingane i «'+(block.title||block.format)+'» med WOD-en «'+sourceWod.name+'»? Dei andre delane blir urørte.'))return
   try{
    const prepared=prepareLibraryWodPart(sourceWod,block)
    const sourceItems=prepared.items.map(item=>hydrateLibraryItem(item,block.id))
    if(!COMPOSITE_BLOCK_FORMATS.includes(prepared.block.format))throw new Error('Formatet kan ikkje nyttast som øktdel enno. Vel ein annan WOD.')
    setCompositeBlocks(rows=>rows.map(row=>row.id===block.id?{...prepared.block,title:/^Del [A-H]$/.test(row.title||'')?sourceWod.name:row.title}:row))
    setSelected(rows=>[...rows.filter(item=>item.blockId!==block.id),...sourceItems].sort((a,b)=>{
      const aIndex=compositeBlocks.findIndex(part=>part.id===a.blockId),bIndex=compositeBlocks.findIndex(part=>part.id===b.blockId)
      return aIndex-bIndex
    }))
    setActiveBlockId(block.id);setError('');setNotice('«'+sourceWod.name+'» er kopiert inn i øktdelen. WOD-ID og oppsett er lagra som referanse og snapshot; den opphavlege WOD-en blir ikkje endra.')
   }catch(e){setError(e.message||'Kunne ikkje henta WOD frå biblioteket.')}
  }
  function addPause(){if(replaceKey){setError('Avbryt øvingsbyte før du legg til pause.');return}setError('');setSelected(rows=>[...rows,{...blankItem({id:null,name:'Pause',category:'Pause',body_area:'Heile kroppen',equipment:'Ingen',description:'Planlagd pause mellom øvingar.',is_rest:true}),is_rest:true,pauseSeconds:'30',reps:'',blockId:targetBlockId}]);setLibraryOpen(false)}
 function suggestUniqueWodName(){return uniqueWodName(libraryWods,name)}
 function addComposedComplex(ex){
  const id=complexDraftBlock
  const currentFormat=isComposite?compositeBlocks.find(block=>block.id===id)?.format:format
  if(!id||!canAddComplex(currentFormat)){setError('Vel ein øktdel som støttar kompleks.');setComplexDraftBlock(null);return}
  const item={...blankItem(ex),blockId:isComposite?id:'a',reps:'1',levels:makeLevels('1',{})}
  applyStructuralEdit([...selected,item],'Kompleks lagt til i øktdelen');setComplexDraftBlock(null)
 }
 function combineSelectedComplex(){
  const picked=shownItems.filter(item=>Object.hasOwn(complexSelection,item.key))
  try{
   if(picked.length<2||picked.some(item=>item.is_rest||item.is_complex||!item.id))throw Error('Vel minst to vanlege bibliotekøvingar.')
   const part=picked[0].blockId
   const partFormat=isComposite?compositeBlocks.find(block=>block.id===part)?.format:format
   if(picked.some(item=>item.blockId!==part))throw Error('Øvingane må høyra til same øktdel.')
   if(['Intervall','Tabata','Row Intervals','Stasjonssirkel','Couplet','Triplet','Ladder','Death By'].includes(partFormat))throw Error('Bruk eit format som tillèt eitt samla kompleks, til dømes EMOM eller Strength.')
   if(picked.some((item,index)=>index>0&&selected.indexOf(item)!==selected.indexOf(picked[index-1])+1))throw Error('Sorter deløvingane etter kvarandre før du lagar komplekset.')
   const exercise=buildCustomComplex(picked.map(item=>({exercise_id:item.id,name:item.name,reps:Number(complexSelection[item.key])})))
   const item={...blankItem({...exercise,equipment:[...new Set(picked.map(x=>x.equipment).filter(Boolean))].join(' / ')}),blockId:part,reps:'1',levels:makeLevels('1',{})}
   const keys=new Set(picked.map(x=>x.key))
   applyStructuralEdit(selected.flatMap(row=>row.key===picked[0].key?[item]:keys.has(row.key)?[]:[row]),'Øvingane samla til kompleks')
   setComplexSelection({});setError('');setNotice('Komplekset er lagt inn. Kontroller sett, syklusar og belastning i doseringssteget.')
  }catch(error){setError(error.message)}
 }
 function applyStructuralEdit(next,label){setStructuralUndo({before:selected,after:next,label});setSelected(next);setNotice(mobileFlow?'':label+'.');setError('')}
 function undoStructuralEdit(){if(structuralUndo?.after!==selected)return;setSelected(structuralUndo.before);setStructuralUndo(null);setEditingSelectedKey(null);setNotice(mobileFlow?'':'Endringa er angra.')}
 function canReplaceItem(x){const b=itemPart(x);return !x.is_rest&&!x.is_complex&&!x.prepAlternatives?.length&&!samspel&&!b?.samspel&&!['Intervall','Tabata','Row Intervals','Stasjonssirkel','Complex'].includes(b?.format)&&!b?.skill}
 function canDuplicateItem(x){const b=itemPart(x);return !x.is_complex&&!b?.skill&&!samspel&&!b?.samspel&&!['Intervall','Tabata','Row Intervals','Stasjonssirkel','Complex','Couplet','Triplet'].includes(b?.format)&&!b?.skill}
 function beginReplace(x){if(!canReplaceItem(x))return;setActiveBlockId(x.blockId||'a');setReplaceKey(x.key);setSearch('');setPickerFeedback(null);setError('');setLibraryOpen(true)}
 function duplicateItem(x){if(!canDuplicateItem(x))return;const index=selected.findIndex(y=>y.key===x.key);const copy={...JSON.parse(JSON.stringify(x)),key:crypto.randomUUID()};applyStructuralEdit([...selected.slice(0,index+1),copy,...selected.slice(index+1)],'Øving duplisert')}
 function removeItem(x){if(!window.confirm('Fjerna '+x.name+' frå kladden?'))return;applyStructuralEdit(selected.filter(y=>y.key!==x.key),'Øving fjerna');setEditingSelectedKey(null)}
 function updateItem(key,patch){setSelected(rows=>rows.map(x=>{if(x.key!==key)return x;const next={...x,...patch};return isRow(x)&&(Object.hasOwn(patch,'rowUnit')||Object.hasOwn(patch,'rowValue'))?syncRowPrescription(next,x):next}))}
 function updateLevel(key,level,patch){
  if(Object.hasOwn(patch,'reps')&&selected.some(x=>x.key===key&&x.amrap_ladder)){
   setError('Endra repetisjonane under AMRAP-stige.');return
  }
  if(patch.loadMode==='rir')patch={...patch,loadKgMen:'',loadKgWomen:'',loadKg:'',percent1rm:''};setSelected(rows=>rows.map(x=>{
  if(x.key!==key)return x
  const originalLevels=x.levels||makeLevels(x.reps,x.prescription_profiles||{})
  const levels=level==='rx'?inheritRxDoseFields(originalLevels,Object.fromEntries(Object.entries(patch).filter(([k])=>k!=='reps'))):originalLevels
  if(level==='rx'&&Object.hasOwn(patch,'reps')){
   const shared=applySharedReps(levels,patch.reps)
   return {...x,reps:String(patch.reps),levels:{...shared,rx:{...shared.rx,...patch}}}
  }
  const original=levels[level]||(level==='intermediate'?levels.rx:{})
  const implicitOverride=level!=='rx'&&Object.hasOwn(patch,'reps')&&!Object.hasOwn(patch,'repsOverride')?{repsOverride:true}:{}
  return {...x,levels:{...levels,[level]:{...original,...patch,...implicitOverride}}}
 }))}
 function copyRxFields(x,level){
  if(x.is_rest)return x
  const levels=x.levels||makeLevels(x.reps,x.prescription_profiles||{})
  const rx={...levels.rx}
  if(isRow(x)){
   const field=x.rowUnit==='cal'?'calories':x.rowUnit==='s'||x.rowUnit==='min'?'durationSeconds':'distanceMeters'
   rx[field]=x.rowUnit==='min'?String(Number(x.rowValue||0)*60):x.rowValue
  }
  if(level){
   const {variant,instruction,tempo}=levels[level]||{}
   return {...x,levels:{...levels,[level]:{...rx,repsOverride:false,variant,instruction,tempo}}}
  }
  return {...x,levels:{...levels,scaled:{...rx,repsOverride:false},foundation:{...rx,repsOverride:false}}}
 }
 function copyRxToLevels(key){
  applyStructuralEdit(selected.map(x=>x.key===key?copyRxFields(x):x),'RX kopiert')
 }
 function copyPartRx(level){
  if(!['scaled','foundation'].includes(level))return
  const keys=new Set(shownItems.map(x=>x.key))
  applyStructuralEdit(selected.map(x=>keys.has(x.key)?copyRxFields(x,level):x),'RX kopiert til '+(level==='scaled'?'Scaled':'Foundation'))
 }
 function recalculateSuggestions(){setSelected(rows=>rows.map(x=>({...x,levels:makeLevels(x.reps,x.prescription_profiles||{},x)})));setNotice('Førehandsprofilar frå øvingsbiblioteket er lasta inn på nytt.')}
 function updateSet(key,index,patch){setSelected(rows=>rows.map(x=>x.key===key?{...x,sets:x.sets.map((s,i)=>i===index?{...s,...patch}:s)}:x))}
 function exerciseOrderGroup(rows,key){
  if(!isComposite)return rows
  const item=rows.find(row=>row.key===key)
  return item?rows.filter(row=>row.blockId===item.blockId):[]
 }
 function canMoveExercise(key,delta){
  const group=exerciseOrderGroup(selected,key)
  const index=group.findIndex(row=>row.key===key)
  return index>=0&&index+delta>=0&&index+delta<group.length
 }
 function moveByKey(key,delta){
  if(!canMoveExercise(key,delta))return false
  const group=exerciseOrderGroup(selected,key)
  const moved=moveWodItemByKey(group,key,delta)
  if(moved===group)return false
  let index=0
  const next=isComposite?selected.map(row=>row.blockId===group[0].blockId?moved[index++]:row):moved
  applyStructuralEdit(next,'Øving flytta')
  setNotice('Ny rekkjefølgje er vist under og blir lagra i same rekkjefølgje.')
  return true
 }
  function randomWod(){
  setBattle(null);setCopiedRowMax(false);setEquipmentPlan({});setSamspel(null)
  const pool=exercises.filter(isMetconCandidate)
  if(!pool.length)return
  const chosen=shuffle(pool).slice(0,3+Math.floor(Math.random()*4))
  setSelected(chosen.map(blankItem));setFormat(['AMRAP','E1MOM','For Time','Chipper','Intervall'][Math.floor(Math.random()*5)])
  setMinutes(String([10,12,15,18,20][Math.floor(Math.random()*5)]));setDurationSeconds('0');setTimeCap('20');setRounds('5')
  setName(suggestUniqueWodName());setNotes('');setStimulus('')
  setNotice('Ny WOD er generert. Kontroller doseringa før publisering.');setError('')
 }
 function reset(){setBattle(null);setCopiedRowMax(false);setReplaceKey(null);setStructuralUndo(null);setPartCopyIds([]);setPartCopyError('');
  setEmomLayout('legacy');setEquipmentPlan({});setSamspel(null);setCompositeBlocks(freshCompositeDraft());setActiveBlockId('a');setSelected([]);setIntensity('2');setNotes('');setCustomInstructions('');setCustomUseSets(false);setCombinationMode('For Time');setStimulus('')
  setName(suggestUniqueWodName());setWizardStep(0);setError('');setNotice('Økta er forkasta. Du kan byrja på nytt.')
 }
  function priorProgrammedReps(ex,level){
  const current=itemPart(ex)?.format,normal=value=>isEmomFormat(value)?'EMOM':value
  if(!ex.id||ex.is_complex||ex.is_rest||ex.amrap_ladder||ex.amrap_rounds||isPrepItem(ex)||ex.repsMode!=='fixed'||quickDoseMetricFor(ex)!=null||!['AMRAP','EMOM','For Time','Strength','Styrke','Chipper'].includes(normal(current)))return null
  for(const w of libraryWods){
   if(w.id===editingWodId||w.id===editWodId||w.is_archived||normal(w.format)!==normal(current))continue
   const schema=w.timer_settings?.workout_schema
   if(!schema||schema.composite_blocks?.length>1||schema.samspel)continue
   const matches=getWodSchemaItems(schema).filter(row=>row.exercise_id===ex.id&&!row.is_complex&&!row.amrap_ladder&&!row.amrap_rounds&&!row.is_rest)
   if(matches.length!==1)continue
   const previous=matches[0],raw=previous.levels?.[level]?.reps??(level==='rx'?previous.reps:null),value=Number(raw)
   if(raw!=null&&String(raw).trim()!==''&&Number.isInteger(value)&&value>=1&&value<=200&&String(value)!==String(doseForItem(ex,level).reps))return {name:w.name,value:String(value)}
  }
  return null
 }
 function doseForItem(x,level=prescription){
   const base=(x.levels||makeLevels(x.reps,x.prescription_profiles||{}))[level]||{}
   return {...base,reps:base.reps??x.reps??'',sets:base.sets??'',loadMode:base.loadMode||'none'}
  }
  function doseLoadLabel(d){
   if(d.loadMode==='kg')return prescribedKgLabel(d)
   if(d.loadMode==='percent'&&d.percent1rm)return d.percent1rm+'% 1RM'
   if(d.loadMode==='rir'&&(d.rirRange||d.rir!==''))return 'RIR '+(d.rirRange||d.rir)
   if(d.loadMode==='bodyweight')return 'Kroppsvekt'
   return ''
  }
  function buildPrescription(x){
   if(x.erg_max)return x.name+' · '+maxLabel(x.erg_max)
   const d=doseForItem(x)
   if(x.is_rest)return 'Pause · '+(Number(x.pauseSeconds)||30)+' sek'
   if(deathByItem(x))return x.name+' – '+deathByPreview(x)+(doseLoadLabel(d)?' · '+doseLoadLabel(d):'')
   if(x.is_complex)return x.name+' – '+(d.reps||5)+' komplekssyklusar · '+formatComplexSequence(x.complex_steps)+(doseLoadLabel(d)?' · '+doseLoadLabel(d):'')
   const metric=quickDoseMetricFor(x)
   const measured=metric==='distance'?`${d.distanceMeters||'–'} m`:metric==='calories'?`${d.calories||'–'} cal`:metric==='time'?`${d.durationSeconds||'–'} sek`:(d.reps||'–')+' reps'
   const target=isStationItem(x)&&x.repsMode==='amrap'?'AMRAP · så mange som mogleg på '+(compositeBlocks.find(block=>block.id===x.blockId)?.workSeconds||stationWork)+' sek.':isRow(x)?(x.rowValue?x.rowValue+' '+({s:'sek',min:'min',m:'m',cal:'cal'}[x.rowUnit]||'m'):'ikkje dosert'):measured
   const dose=usesSetsForItem(x)?[(d.sets?d.sets+' sett':''),(d.reps?d.reps+' reps':d.maxReps?'Maks reps':''),doseLoadLabel(d)].filter(Boolean).join(' · '):target+(doseLoadLabel(d)?' · '+doseLoadLabel(d):'')
   const side=getWodSideLabel(x,prescription)
   return x.name+(x.prepAlternatives?.length?' eller '+x.prepAlternatives.map(a=>a.exercise_name).join(' eller '):'')+' – '+dose+(side?' · '+side:'')+(d.tempo?' · tempo '+d.tempo:'')+(x.coachNote?' · '+x.coachNote:'')
  }
 async function findActiveAssignment(memberId,wodId){
  const {data,error:e}=await supabase.from('pt_wod_assignments')
   .select('id,status')
   .eq('member_id',memberId)
   .eq('wod_id',wodId)
   .in('status',['assigned','in_progress'])
   .limit(1)
   .maybeSingle()
  if(e)throw e
  return data
 }
 async function assignLibraryWod(){
  const wod=libraryWods.find(x=>x.id===selectedLibraryWod)
  if(!wod||!assignedClientId)return
  setBusy(true);setError('');setNotice('')
  try{
   const {data:{user}}=await supabase.auth.getUser()
   if(!user)throw new Error('Logg inn på nytt.')
   const existing=await findActiveAssignment(assignedClientId,wod.id)
   if(existing){
    setNotice('Denne WOD-en er allereie aktivt tildelt kunden. Ingen duplikat vart oppretta.')
    return
   }
   const {error:e}=await supabase.from('pt_wod_assignments').insert({member_id:assignedClientId,wod_id:wod.id,assigned_by:user.id,location:'Valfritt',coach_note:'Tildelt frå PT Studio'})
   if(e)throw e
   setNotice('Eksisterande WOD er tildelt kunden. Biblioteket er ikkje kopiert eller endra.')
   onAssigned?.()
  }catch(e){if(e.code==='23505')setNotice('Denne WOD-en vart nettopp aktivt tildelt kunden. Ingen duplikat vart oppretta.');else setError(e.message||'Kunne ikkje tildela WOD.')}finally{setBusy(false)}
 }
 async function save(event,{previewOnly=false,stageOnly=false,approvedFingerprint=null,publishOverride,launchAfterSave=false,copyParts=false}={}){
  if(betaMode){previewOnly=true;publishOverride=false;copyParts=false;launchAfterSave=false}
  if(projectDraft&&officeMode&&!previewOnly)stageOnly=true
  const shouldPublish=typeof publishOverride==='boolean'?publishOverride:publishToMembers
  event.preventDefault();if(officeSaveLock.current)return;if(platformProtected){setError('Plattformøkter må redigerast i Drift → Plattformstudio.');return}
  if(mobileFlow&&wizardStep!==4&&!previewOnly&&!stageOnly&&!copyParts){setError('Sjå over WOD-en før du lagrar.');return}
  if(copyParts){setPartCopyError('');setNotice('')}
  for(const p of logicalParts){
   if(!hasAmrapLadder(p))continue
   const problem=ladderIssue(p)
   if(problem){
    const message=(isComposite?'Del '+p.partLabel+' · ':'')+problem
    if(copyParts)setPartCopyError(message);else setError(message)
    return
   }
  }
  try{for(const p of logicalParts){if(p.group.some(x=>x.amrap_rounds)){if(p.format!=='AMRAP'||p.samspel||samspel||partWorkIntent(p)!=='solo'||(!isComposite&&participation!=='individual'))throw Error('Varier rundane er berre for individuell AMRAP.');decodeAmrapMatrix(p.group)}}}catch(e){if(copyParts)setPartCopyError(e.message);else setError(e.message);return}
  const copyChoices=copyParts?logicalParts.filter(p=>partCopyIds.includes(p.id)):[]
  const copiedIds=new Set(copyChoices.flatMap(p=>p.blockIds))
  const copiedBlocks=copyParts?compositeBlocksWithItems.filter(b=>copiedIds.has(b.id)):[]
  const copiedItems=copyParts?selected.filter(x=>copiedIds.has(x.blockId)):[]
  if(copyParts){
   if(!isComposite||officeMode||assignedClientId||planContext||!copyChoices.length)return
   if(!name.trim()){setPartCopyError('Gi økta eit namn før du lagrar kopiar.');return}
   for(const p of copyChoices){
    const blocks=copiedBlocks.filter(b=>p.blockIds.includes(b.id)).map((b,i,a)=>i===a.length-1?{...b,transitionMode:'manual'}:b)
    const items=copiedItems.filter(x=>p.blockIds.includes(x.blockId))
    const issue=blocks.map(compositeAuthoringEmomIssue).find(Boolean)||validateCompositeBlocks(blocks,items,{minimumParts:1})||
     (items.some(x=>x.prepAlternatives?.length&&!canUsePrepAlternative(x))?'Rett øvingsalternativet.':'')||
     items.map(x=>issueFor(x)).find(Boolean)
    if(issue){setPartCopyError('Del '+p.partLabel+' · '+issue);return}
   }
   if(copiedItems.some(x=>x.prep_unlinked&&!x.id)&&!window.confirm('Lagre namngjevne oppvarmingsinstruksjonar utan katalog-ID?'))return
  } else {
 if(launchAfterSave&&(!onLaunchWod||officeMode||assignedClientId||planContext||editingWodId)){setError('Start frå WOD-biblioteket for denne økta.');return;}setError('');setNotice('')
   if(!isComposite&&samspelProblem){setError(samspelProblem);setShowArchitectIssues(true);setSamspelHelp(true);return}
   if(samspelPairedEmom(samspel)&&selected.some(x=>quickDoseMetricFor(x)||x.repsMode==='amrap'||!(Number(doseForItem(x).reps)>0))){setError('YGIG EMOM krev faste repetisjonar per øving. Vel Engine Swap eller ein annan mal for andre mål.');setWizardStep(3);return}
   if(isTimed&&!samspel&&participation!=='individual'&&collaboration!=='synchronized'){setError('Vel YGIG EMOM, Engine Swap eller Double EMOM under Samspel, eller samstundes arbeid.');setSamspelHelp(true);return}
  if(!selected.length){setError('Legg minst ei øving til WOD-en.');return}
  if(standaloneEmomIssue){setError(standaloneEmomIssue);setMobileTimeOpen(true);setWizardStep(1);return}
  if(isComposite){
   for(const [index,block] of compositeBlocks.entries()){
    const timingIssue=compositeAuthoringEmomIssue(block)
    if(timingIssue){setError('Del '+logicalPartLabel(compositeBlocks,index)+': '+timingIssue);setActiveBlockId(block.id);setPartSettings(block.id);setWizardStep(2);return}
   }
  }
  if(selected.some(x=>x.prepAlternatives?.length&&!canUsePrepAlternative(x))){setError('Eit øvingsalternativ krev tidsdosert roing i oppvarming. Fjern alternativet eller rett doseringa.');return}
  if(selected.some(x=>x.prep_unlinked&&!x.id)&&!window.confirm('Nokre førebuingsøvingar manglar katalog-ID. Lagra dei som namngjevne oppvarmingsinstruksjonar utan personlege prestasjonsdata?'))return
  if(isCoupletTriplet&&combinationMode!=='Open'&&(!Number.isInteger(Number(timeCap))||Number(timeCap)<1||Number(timeCap)>300)){setError(`${format} i ${combinationMode} krev gyldig tidsramme 1–300 minutt.`);setWizardStep(1);return}
  if(isComposite){const issue=validateCompositeBlocks(compositeBlocksWithItems,selected);if(issue){const block=compositeBlocksWithItems.find(b=>issue.startsWith((b.title||'')+':'));setError(issue);if(block)setActiveBlockId(block.id);setWizardStep(2);return}}

  if(isAmrap&&(!Number.isInteger(Number(timeCap))||Number(timeCap)<1||Number(timeCap)>600)){setError('AMRAP krev ei tidsramme på mellom 1 og 600 minutt.');setWizardStep(1);return}
  if(format==='Ladder'&&(!Number.isInteger(Number(rounds))||Number(rounds)<1||Number(rounds)>100)){setError('Ladder krev 1–100 planlagde rundar.');setWizardStep(1);return}
  if(isDeathBy){const period=Number(deathByIntervalMin)*60+Number(deathByIntervalSec);if(!Number.isInteger(Number(ladderStart))||Number(ladderStart)<1||!Number.isInteger(Number(ladderStep))||Number(ladderStep)<1||!Number.isInteger(Number(deathByIntervalMin))||!Number.isInteger(Number(deathByIntervalSec))||Number(deathByIntervalMin)<0||Number(deathByIntervalSec)<0||Number(deathByIntervalSec)>59||period<5||period>3600){setError('Death By krev startreps og auking over null, og eit intervall på 5 sekund til 60 minutt.');setWizardStep(1);return}}
   if((format==='Couplet'&&selected.length!==2)||(format==='Triplet'&&selected.length!==3)){setError(`${format} krev nøyaktig ${format==='Couplet'?2:3} øvingar.`);return}
  
  if(selected.some(x=>x.is_rest&&(!Number(x.pauseSeconds)||Number(x.pauseSeconds)<1||Number(x.pauseSeconds)>3600))){setError('Alle pausar må ha ei varigheit mellom 1 og 3600 sekund.');return}
  if(!name.trim()){setError('Gi WOD-en eit namn.');return}
   const invalidItem=selected.find(x=>issueFor(x));if(invalidItem){const part=architectParts.find(p=>p.group.some(x=>x.key===invalidItem.key));setError((part?'Del '+logicalPartLabel(compositeBlocks,part.index)+' · ':'')+invalidItem.name+': '+issueFor(invalidItem));setActiveBlockId(invalidItem.blockId||'a');setEditingSelectedKey(invalidItem.key);setWizardStep(3);setShowArchitectIssues(true);return}
   if(selected.some(x=>x.is_rest&&(!Number(x.pauseSeconds)||Number(x.pauseSeconds)<1||Number(x.pauseSeconds)>3600))){setError('Alle pausar må ha ei varigheit mellom 1 og 3600 sekund.');return}
  if(isStationCircuit&&(Number(stationCount)<2||Number(stationCount)>8||selected.length!==Number(stationCount))){setError(`Stasjonssirkel krev ${stationCount} øvingar – éi per stasjon. Vel mellom 2 og 8 stasjonar.`);return}
  if(isStationCircuit&&(
    !Number.isInteger(Number(stationWork))||Number(stationWork)<1||Number(stationWork)>600||
    !Number.isInteger(Number(stationTransition))||Number(stationTransition)<0||Number(stationTransition)>600||
    !Number.isInteger(Number(stationRounds))||Number(stationRounds)<1||Number(stationRounds)>20
  )){setError('Stasjonssirkel krev heile sekund (1–600 arbeid, 0–600 byte) og 1–20 heile rundar.');setWizardStep(1);return}
  if(isInterval&&(
    !Number.isInteger(Number(rounds))||Number(rounds)<1||Number(rounds)>30||
    !Number.isInteger(Number(workSeconds))||Number(workSeconds)<1||Number(workSeconds)>600||
    !Number.isInteger(Number(restSeconds))||Number(restSeconds)<0||Number(restSeconds)>600
  )){setError('Intervall krev 1–30 rundar, 1–600 heile arbeidssekund og 0–600 heile pausesekund.');setWizardStep(1);return}
   if(isInterval&&selected.length!==Number(intervalExerciseCount)){setError(`Du må velja ${intervalExerciseCount} øvingar/drag før du går vidare.`);setWizardStep(2);return}
  if(isTabata&&Number(workSeconds)+Number(restSeconds)<=0){setError('Kontroller arbeid og pause i Tabata.');return}
  if(libraryCategory==='warmup'){const prep=selected.some(x=>!x.is_rest&&x.warmup_phase!=='movement_rehearsal'),rehearsal=selected.some(x=>!x.is_rest&&x.warmup_phase==='movement_rehearsal');if(!prep||!rehearsal){setError('Oppvarminga må ha øvingar i begge delar: Felles oppvarming og Fri teknisk innøving.');setWizardStep(2);return}}
  }
  officeSaveLock.current=true;setBusy(true)
  try{
   const {data:{user}}=await supabase.auth.getUser()
   if(!user)throw new Error('Du må vera innlogga for å publisera WOD.')
   if(copyParts&&user.id!==inventoryOwner)throw Error('Kontoen er endra. Opna WOD-byggjaren på nytt.')
   if(draftKey&&wodSessionDraftKey(user.id,'fresh-wod',sessionDraftId)!==draftKey)throw new Error('Kontoen er endra. Opna WOD-byggjaren på nytt.')
    const savedFormat=isTimed?'EMOM':format
   const schema={
    version:6,format:savedFormat,...(standaloneRowMax?{row_amrap_max_distance:true}:{}),...(isTimed&&!samspel&&['all','rotate'].includes(emomLayout)?{emom_layout:emomLayout}:{}),composite_blocks:isComposite?compositeBlocksWithItems.map(block=>({...block,duration_seconds:compositeBlockDuration(block,block.itemsCount)})):null,library_category:resolveLibraryCategory(libraryCategory,customLibraryCategory,reusableCategories),intensity:Number(intensity),warmup_plan:libraryCategory==='warmup'?{version:1,sections:[{id:'specific_prep',title:'Felles oppvarming',purpose:'Gradvis førebuing mot hovud-WOD sin stimulus og rørsleform',items:selected.filter(x=>!x.is_rest&&x.warmup_phase!=='movement_rehearsal').map(x=>x.name)},{id:'movement_rehearsal',title:'Fri teknisk innøving',purpose:'Individuell øving på hovudrørsla med lette vekter for å finne rett arbeidsnivå',items:selected.filter(x=>!x.is_rest&&x.warmup_phase==='movement_rehearsal').map(x=>x.name)}],main_stimulus:stimulus,coach_guidance:'Start lett. Auk gradvis belastninga individuelt til planlagt arbeidsvekt for hovud-WOD.'}:null,analysis:analyseWorkout(selected,Number(isAmrap?timeCap:minutes)||0),structure:isStationCircuit?'station_circuit':(showSets||format==='Complex')?'strength':isTimed?'interval_clock':isInterval?'interval':isAmrap||isForTime||isLadder?'metcon':'custom',
    duration_minutes:isComposite?Math.ceil(compositeTotalSeconds(compositeBlocksWithItems)/60):(isAmrap||isTimed||(isCoupletTriplet&&combinationMode!=='Open'))?(isTimed?Math.ceil(emomTotalSeconds/60):Number(timeCap))||null:null,time_cap_minutes:isAmrap?(Number(timeCap)||null):((isForTime||format==='Ladder'||showSets||(isCoupletTriplet&&combinationMode!=='Open'))&&Number(timeCap)>0?Number(timeCap):null),time_cap_seconds:isAmrap?(Number(timeCap)>0?Number(timeCap)*60:null):((isForTime||format==='Ladder'||showSets||(isCoupletTriplet&&combinationMode!=='Open'))&&Number(timeCap)>0?Number(timeCap)*60:null),combination_mode:isCoupletTriplet?combinationMode:null,
    rounds:isStationCircuit?Number(stationRounds):isInterval?Number(rounds):isForTime||format==='Ladder'?Number(rounds)||null:null,
     interval_exercise_count:isInterval?Number(intervalExerciseCount):null,
     interval_exercises:isInterval?selected.map((x,i)=>({order:i+1,exercise_name:x.name,is_rest:!!x.is_rest,rest_duration_seconds:x.is_rest?Number(x.pauseSeconds):null})):null,
    station_circuit:isStationCircuit?{rotation:'all_rotate_together',station_count:Number(stationCount),work_seconds:Number(stationWork),transition_seconds:Number(stationTransition),rounds:Number(stationRounds),stations:selected.map((x,i)=>{
       const stationDose=doseForItem(x)
       return {station_number:i+1,exercise_name:x.name,reps_mode:x.repsMode||'fixed',reps:(x.repsMode||'fixed')==='amrap'?null:Number(stationDose.reps)||null,load_mode:stationDose.loadMode,load_kg:stationDose.loadMode==='kg'?(stationDose.loadKgMen?Number(stationDose.loadKgMen):(stationDose.loadKgWomen?Number(stationDose.loadKgWomen):null)):null,load_label:doseLoadLabel(stationDose),height_cm:prescribedHeight(stationDose)!==null?Number(prescribedHeight(stationDose)):null,height_label:prescribedHeightLabel(stationDose),levels:x.levels,equipment:x.equipment||null,description:x.description||null,coach_note:x.coachNote||null}
     })}:null,
    duration_seconds:isComposite?compositeTotalSeconds(compositeBlocksWithItems):isStationCircuit?getFixedSlotTimerState({workSeconds:Number(stationWork),restSeconds:Number(stationTransition),rounds:Number(stationRounds),slotsPerRound:Number(stationCount)}).totalSeconds:isAmrap?(Number(timeCap)||0)*60:(isCoupletTriplet&&combinationMode==='AMRAP')?(Number(timeCap)||0)*60:isTimed?emomTotalSeconds:isInterval?getFixedSlotTimerState({workSeconds:Number(workSeconds),restSeconds:Number(restSeconds),rounds:Number(rounds),slotsPerRound:selected.length}).totalSeconds:null,
     interval:{work_seconds:isStationCircuit?Number(stationWork):isTimed?emomEverySeconds:Number(workSeconds)||null,rest_seconds:isStationCircuit?Number(stationTransition):isTimed?0:Number(restSeconds)||0,work_every_minutes:isTimed?emomEverySeconds/60:null,work_every_seconds:isTimed?emomEverySeconds:null},
     ladder:isLadder?{type:format,start:Number(ladderStart),step:Number(ladderStep),direction:isDeathBy?'up':ladderDirection,...(isDeathBy?{interval_seconds:Number(deathByIntervalMin)*60+Number(deathByIntervalSec)}:{})}:null,
    stimulus,coach_notes:notes,prescription,custom_instructions:customInstructions,rx_notes:rxNotes,scaled_notes:scaledNotes,
    superset_groups:showSets&&format==='Superset'?Array.from(new Set(selected.map(x=>x.group))):[],
    complex_order:format==='Complex'?selected.map(x=>x.name):[],
    items:addWodSortOrder(selected.map(x=>isRow(x)?syncRowPrescription(x):x)).map(x=>({
       ...(x.erg_max?{erg_max:x.erg_max}:{}),sort_order:x.sort_order,block_id:isComposite?x.blockId:null,...(x.amrap_ladder?{amrap_ladder:x.amrap_ladder}:{}),...(x.amrap_rounds?{amrap_rounds:x.amrap_rounds}:{}),...(x.prepAlternatives?.length?{prep_choice_id:x.key,prep_alternatives:x.prepAlternatives}:{}),warmup_phase:libraryCategory==='warmup'||isComposite&&compositeBlocks.some(b=>b.id===x.blockId&&b.warmup_group)?(x.warmup_phase||'specific_prep'):null,prep_unlinked:!!x.prep_unlinked,exercise_id:x.is_rest||x.is_golf||x.is_complex?null:(x.id||null),exercise_name:x.name,category:x.is_rest?'Pause':x.is_complex?'Complex':isRehabExercise(x)?'Rehab':x.category,body_area:x.body_area,equipment:x.equipment,golf_focus:x.golf_focus||null,side_mode:x.sideMode===''?'none':x.sideMode||null,is_rest:!!x.is_rest,rest_duration_seconds:x.is_rest?Number(x.pauseSeconds):null,is_complex:!!x.is_complex,complex_family:x.complex_family||null,complex_steps:Array.isArray(x.complex_steps)?x.complex_steps:[],
      sets:usesSetsForItem(x)?Array.from({length:Math.max(1,Math.min(30,Number(doseForItem(x).sets)||1))},()=>({reps:Number(doseForItem(x).reps)||null,load_mode:doseForItem(x).loadMode,load_kg:doseForItem(x).loadMode==='kg'?(doseForItem(x).loadKgMen?Number(doseForItem(x).loadKgMen):(doseForItem(x).loadKgWomen?Number(doseForItem(x).loadKgWomen):null)):null,percent_1rm:doseForItem(x).percent1rm?Number(doseForItem(x).percent1rm):null,rir:doseForItem(x).rir!==''?Number(doseForItem(x).rir):null,rpe:null,rest_seconds:0,tempo:doseForItem(x).tempo||null})):null,
      reps:usesSetsForItem(x)||x.is_rest||deathByItem(x)?null:(isStationItem(x)&&(x.repsMode||'fixed')==='amrap'?null:Number(doseForItem(x).reps)||null),reps_mode:isStationItem(x)||isInterval||isOptionalTimedReps(x)?(x.repsMode||'fixed'):null,load_mode:usesSetsForItem(x)?null:doseForItem(x).loadMode,load_kg:doseForItem(x).loadMode==='kg'?(doseForItem(x).loadKgMen?Number(doseForItem(x).loadKgMen):(doseForItem(x).loadKgWomen?Number(doseForItem(x).loadKgWomen):null)):null,percent_1rm:doseForItem(x).percent1rm?Number(doseForItem(x).percent1rm):null,rir:doseForItem(x).rir!==''?Number(doseForItem(x).rir):null,rpe:null,
     row_value:isRow(x)&&x.rowValue!==''?Number(x.rowValue):null,row_unit:isRow(x)?x.rowUnit:null,meters:isRow(x)&&x.rowUnit==='m'&&x.rowValue!==''?Number(x.rowValue):null,calories:isRow(x)&&x.rowUnit==='cal'&&x.rowValue!==''?Number(x.rowValue):null,work_seconds:isRow(x)&&(x.rowUnit==='s'||x.rowUnit==='min')&&x.rowValue!==''?Number(x.rowValue)*(x.rowUnit==='min'?60:1):null,
     rest_seconds:usesSetsForItem(x)?null:Number(x.restSeconds)||null,tempo:x.tempo||null,coach_note:x.coachNote||null,
     percent_1rm_min:x.percent_1rm_min??null,percent_1rm_max:x.percent_1rm_max??null,reference_rm:x.reference_rm||null,minute_slot:(()=>{const b=isComposite?compositeBlocksWithItems.find(b=>b.id===x.blockId):null;return b&&isEmomFormat(b.format)&&!b.samspel&&!b.session_timer_settings?emomLayoutSlots(b.emomLayout,compositeBlockDuration(b,b.itemsCount),Math.round(compositeIntervalSecondsForEditor(b)),x.minuteSlot):isTimed&&!samspel?emomLayoutSlots(emomLayout,emomTotalSeconds,emomEverySeconds,x.minuteSlot):x.minuteSlot||null})(),superset_group:x.group||'A',prescription:x.prescription||null,levels:deathByItem(x)?deathByDoseLevels(x.levels||makeLevels(x.reps,x.prescription_profiles||{})):x.levels||makeLevels(x.reps,x.prescription_profiles||{})
    }))
   }
   schema.items=schema.items.map(maxPrescription)
   if(battle){
    const cap=Number(timeCap)*60+Number(timeCapSeconds)
    schema.group_calorie_battle={...battle,cap_seconds:cap}
    const checked=battlePlan(schema)
    if(savedFormat!=='For Time'||samspelForSave||!checked||checked.erg.some(x=>x.erg_max!==checked.unit)||checked.floor.some(x=>supportsMax(x)))
     throw Error('Calorie Battle krev For Time, 1–120 minutt, golvøvingar med reps, sykkel og Row med same maks-eining.')
    schema.duration_seconds=schema.time_cap_seconds=cap
    schema.rounds=4*battle.floor_rounds_per_turn
   }
   if(!battle&&!isComposite&&['For Time','AMRAP','EMOM'].includes(savedFormat)&&!samspelForSave){const seq=sharedRoundReps(schema.items);if(seq.length){schema.round_rep_sequence=seq;if(savedFormat==='For Time'){schema.rounds=seq.length;schema.planned_for_time_rounds=seq.length}}}
   if(copyParts){
    const rows=wodPartCopies({parts:copyChoices,blocks:copiedBlocks,items:schema.items,name:name.trim(),userId:user.id,prescription,intensity:Number(intensity)})
    const {data:saved,error:failure}=await supabase.from('wods').insert(rows).select('id')
    if(failure)throw failure
    if(saved?.length!==rows.length||saved.some(row=>!row.id))throw Error('Sjekk biblioteket før nytt forsøk. Lagringa vart ikkje stadfesta.')
    setPartCopyIds([]);setNotice(rows.length===1?'Éin privat WOD-kopi lagra. Originalen er uendra.':rows.length+' private WOD-kopiar lagra. Originalen er uendra.')
    return
   }
    const engineConfig=createWodEngineConfig({participation:isComposite?'individual':participation,collaboration:isComposite?'solo':collaboration,partnerCount:Number(partnerCount),scoreType:samspelScoring(samspelForSave,automaticScoring).type,scoreFields:samspelScoring(samspelForSave,automaticScoring).fields})
   if(!isComposite&&samspelForSave)schema.samspel=samspelForSave
   if(!isComposite&&samspelNoncompetitive(samspel)){schema.duration_seconds=samspel.duration_seconds;schema.duration_minutes=samspel.duration_seconds/60;schema.flowReporting='done';schema.flowPurpose='prep';schema.warmup_plan=null}
   const plannedEquipment=equipmentPlanSnapshot(plannedEquipmentItems,equipmentPlan)
   if(Object.keys(plannedEquipment).length)schema.equipment_plan=plannedEquipment
   schema.wod_engine={...engineConfig,blocks:isComposite?compositeBlocksWithItems.map((block,index)=>{const timerBlock=compositeBlockForTimer({...block,items:schema.items.filter(item=>item.block_id===block.id)},index);return {...buildLegacyCompatibleBlock({format:block.format,items:timerBlock.items,durationSeconds:timerBlock.duration_seconds,engine:createWodEngineConfig({participation:block.participation||'individual',collaboration:block.collaboration||'solo',partnerCount:block.participant_count,scoreType:scoreForWodPart(block.format,block.combinationMode||'For Time',block.scoreMode).type,scoreFields:scoreForWodPart(block.format,block.combinationMode||'For Time',block.scoreMode).fields})}),...timerBlock,scoring:scoreForWodPart(block.format,block.combinationMode||'For Time',block.scoreMode)}}):[buildLegacyCompatibleBlock({format:savedFormat,items:schema.items,durationSeconds:schema.duration_seconds,engine:engineConfig,interval:schema.interval})]}
   const movements=selected.map((x,i)=>(i+1)+'. '+(x.is_rest?`Pause · ${Number(x.pauseSeconds)||30} sek`:buildPrescription(x))).join('\n')
   const stationDuration=schema.duration_seconds
   const timer_settings={workout_schema:schema,work_seconds:isStationCircuit?Number(stationWork):isTimed?emomEverySeconds:Number(workSeconds)||null,rest_seconds:isStationCircuit?Number(stationTransition):isTimed?0:Number(restSeconds)||null,rounds:isStationCircuit?Number(stationRounds):isTimed?Math.floor(emomTotalSeconds/emomEverySeconds):schema.planned_for_time_rounds||Number(rounds)||null,duration_seconds:stationDuration}
   const wodPayload={name:name.trim(),category:libraryCategory==='warmup'?'warmup':'main',format:savedFormat,duration_minutes:Math.ceil(stationDuration/60)||null,movements,notes:[stimulus,notes,rxNotes?'RX: '+rxNotes:'',scaledNotes?'Scaled: '+scaledNotes:'',customInstructions].filter(Boolean).join('\n\n'),is_published:canPublishWod&&shouldPublish,timer_settings}
   if(stageOnly){if(!officeMode||!onStage)throw Error('Prosjektlageret er ikkje tilgjengeleg.');if(!onStage(wodPayload))throw Error('Prosjektkopien vart ikkje lagra.');setNotice('Validert arbeidskopi lagra lokalt i WOD-prosjektet. Ikkje publisert.');return}
   if(previewOnly){if(!onPreview)throw Error('Nettbrettlaboratoriet er ikkje tilgjengeleg.');onPreview(wodPayload);setNotice('Validert kladd sendt til nettbrettlaboratoriet. Ikkje lagra eller publisert.');return}
   if(officeMode){
     if(assignedClientId||planContext)throw Error('Bruk PT Studio til tildeling og planøkter.')
     if(editingWodId&&(!officeSource.current?.updated_at||officeSource.current.id!==editingWodId||officeSource.current.is_archived))throw Error('Kjelderevisjonen manglar. Opna WOD på nytt.')
     const fingerprint=stableJson({id:editingWodId,version:editingWodId?officeSource.current.updated_at:null,payload:wodPayload})
     if(approvedFingerprint!==fingerprint||!officeApproved){const original=editingWodId?officeSource.current:projectDraft||null;setOfficeReview({fingerprint,name:wodPayload.name,diff:Object.entries(wodPayload).filter(([k,v])=>!original||!same(original[k],v)).map(([k,v])=>({field:k,before:original?.[k]??null,after:v}))});setOfficeApproved(false);setNotice('Erstprüfung bestått. Kontroller nøyaktig endring før Freigabe.');setWizardStep(4);return}
     const {data:currentProfile,error:profileError}=await supabase.from('profiles').select('id,role,active,membership_status').eq('id',user.id).single()
     if(profileError)throw profileError;await authorizeLibrary(supabase,currentProfile);if(currentProfile.role!=='admin')throw Error('Werkstatt krev administrator.')
     if(editingWodId){const {data:current,error:e}=await supabase.from('wods').select('id,updated_at').eq('id',editingWodId).single();if(e||current?.updated_at!==officeSource.current.updated_at)throw Error('WOD-en er endra sidan arbeidskopien vart opna. Opna han på nytt.')}
    }
   if(!editingWodId)wodPayload.created_by=user.id
   if(personalBuilder){
    if(assignedClientId||officeMode||planContext||user.id!==inventoryOwner)throw Error('Opna Mine WOD-ar på nytt.')
    if(editWodId&&(!officeSource.current?.updated_at||editingWodId!==editWodId||officeSource.current.id!==editWodId))throw Error('Økta er ikkje ferdig lasta. Opna henne på nytt.')
    wodPayload.audience='Personleg WOD'
    wodPayload.is_published=false
   }
   let savedWodId=editingWodId||null
   if(planContext&&onSavePlanWod){
    await onSavePlanWod({...wodPayload,is_published:false,created_by:user.id});onSaved?.();return
   }else if(assignedClientId){
    const existingAssignment=editingWodId?await findActiveAssignment(assignedClientId,editingWodId):null
    if(existingAssignment){
     const {data:savedWod,error:e}=await supabase.from('wods').update(wodPayload).eq('id',editingWodId).select('id').single()
     if(e)throw e
     savedWodId=savedWod.id
     setNotice('WOD-en er oppdatert. Den aktive tildelinga til kunden er bevart utan duplikat.')
    }else{
     const {data:assignedWodId,error:e}=await supabase.rpc('save_wod_with_pt_assignment',{
      p_wod:wodPayload,
      p_member_id:assignedClientId,
      p_wod_id:editingWodId||null
     })
     if(e)throw e
     if(!assignedWodId)throw new Error('WOD og PT-tildeling vart ikkje stadfesta av databasen.')
     savedWodId=assignedWodId
     setNotice('WOD-en er lagra og tildelt kunden.')
    }
    onAssigned?.()
   }else{
    let wodRequest=editingWodId?supabase.from('wods').update(wodPayload).eq('id',editingWodId):supabase.from('wods').insert(wodPayload)
    if(personalBuilder&&editingWodId)wodRequest=ownedPersonal(wodRequest,user.id).eq('updated_at',officeSource.current.updated_at)
    if(officeMode&&editingWodId)wodRequest=wodRequest.eq('updated_at',officeSource.current.updated_at)
    wodRequest=wodRequest.select(officeMode?'id,name,category,format,duration_minutes,movements,notes,is_published,timer_settings':'id').single()
    const {data:savedWod,error:e}=await wodRequest
    if(personalBuilder&&editingWodId&&(e||savedWod?.id!==editingWodId))throw Error('Endringa vart ikkje stadfesta. Sjekk tilgangen og opna siste versjon i Mine WOD-ar.')
    if(e)throw e
    savedWodId=savedWod?.id||savedWodId
    if(draftKey&&!savedWodId)throw Error('Lagringa vart ikkje stadfesta. Kladden er framleis i fana. Sjekk biblioteket før du prøver igjen.')
    if(draftKey&&clearDraft()&&draftHandle.current&&!onSaved&&!launchAfterSave)draftHandle.current.rearm=true
    if(officeMode&&(!savedWodId||!Object.entries(wodPayload).filter(([k])=>k!=='created_by').every(([k,v])=>same(savedWod[k],v))))throw Error('Etterkontrollen av WOD avvik. Opna biblioteket før nytt forsøk.')
   }
   if(savedWodId)setLibraryWods(rows=>[{...wodPayload,id:savedWodId,is_archived:false},...rows.filter(w=>w.id!==savedWodId)])
   setNotice(assignedClientId?(canPublishWod&&shouldPublish?'WOD er publisert og tildelt kunden.':'Privat WOD er lagra og tildelt kunden.'):editingWodId?'WOD-en er oppdatert.':canPublishWod&&shouldPublish?'WOD lagra i biblioteket og publisert for medlemmene.':'WOD lagra i det interne biblioteket som utkast.')
   setBattle(null);setCopiedRowMax(false);setPartCopyIds([]);setPartCopyError('');setEmomLayout('legacy');setOfficeReview(null);setOfficeApproved(false);setEquipmentPlan({});setSamspel(null);setSamspelHelp(false);setShowArchitectMenu(false);setShowArchitectIssues(false);setParticipation('individual');setCollaboration('solo');setCompositeBlocks(freshCompositeDraft());setActiveBlockId('a');setSelected([]);setNotes('');setStimulus('');setLibraryCategory('standard');setCustomLibraryCategory('');setCustomInstructions('');setRxNotes('');setScaledNotes('');setWizardStep(0);setName(suggestUniqueWodName());setEditingWodId(null);if(launchAfterSave&&savedWodId)onLaunchWod(savedWodId);else onSaved?.()
  }catch(e){(copyParts?setPartCopyError:setError)(e.message||'Kunne ikkje lagra WOD.')}finally{officeSaveLock.current=false;setBusy(false)}
 }
  function chooseFormat(item,advance=true){
   const changed=item!==format
   if(changed&&item!==COMPOSITE_FORMAT&&selected.some(x=>x.amrap_ladder)){setError('Fjern AMRAP-stigen før du byter format.');return}
   if(changed&&battle){setError('Calorie Battle brukar For Time. Endra tidsgrense og byte i doseringa.');return}
   if(mobileFlow&&changed&&samspel){setSamspelHelp(true);setError('Fjern aktivt Samspel før du byter format. Øvingane blir bevarte.');return}
   if(changed&&isComposite&&item!==COMPOSITE_FORMAT&&selected.length){setError('Samansett kladd har øktdelar. Endra format på den aktive delen for å bevara dei, eller start ein ny kladd.');return}
   setFormat(item);setError('');setNotice('');if(item===COMPOSITE_FORMAT&&changed){setSamspel(null);setParticipation('individual');setCollaboration('solo');setPartnerCount('2')}
   if(changed){
    setEmomLayout(isEmomFormat(item)&&!selected.some(x=>x.minuteSlot)?'rotate':'legacy');setBattle(null);setCopiedRowMax(false);
    if(mobileFlow&&isEmomFormat(item)&&participation!=='individual')setCollaboration('synchronized')
    if((item==='AMRAP'||['Couplet','Triplet'].includes(item))&&!timeCap)setTimeCap('20')
    if(['Strength','Superset','Complex','Eigen økt','Ladder','Death By'].includes(item)){setTimeCap('');setTimeCapSeconds('0')}
    else if(['For Time','Chipper','Couplet','Triplet'].includes(item)&&!timeCap){setTimeCap('20')}
    if(item==='Tabata'){setWorkSeconds('20');setRestSeconds('10');setRounds('8');setIntervalExerciseCount('1')}
    if(item==='Intervall'||item==='Row Intervals'){setWorkSeconds('60');setRestSeconds('10');setRounds('5');setIntervalExerciseCount('1')}
    if(isEmomFormat(item)){
     const every=emomIntervalSeconds(item)
     const count=Number.isSafeInteger(exactCount)&&exactCount>0?exactCount:20
     updateEmomTiming(String(Math.floor(every/60)),String(every%60),count)
     setWorkSeconds(String(every));setRestSeconds('0')
    }
    if(item==='Death By'){setLadderStart('1');setLadderStep('1');setLadderDirection('up');setDeathByIntervalMin('1');setDeathByIntervalSec('0')}
    if(item==='Stasjonssirkel'&&selected.length>Number(stationCount)&&selected.length<=8)setStationCount(String(selected.length))
    if(item==='Stasjonssirkel')setSelected(rows=>rows.map(x=>({...x,repsMode:x.repsMode||'amrap'})))
   }
   if(!advance)return
   if(mobileFlow){setMobileTimeOpen(true);setWizardStep(0);return}
   if(item===COMPOSITE_FORMAT&&changed&&!selected.length){setPartSettings(compositeBlocks[0]?.id||'a')}
   if(editWodId)setWizardStep(wodFormatNeedsTime(item)&&item!==COMPOSITE_FORMAT?1:2)
   else setWizardStep(wodFormatNeedsTime(item)&&item!==COMPOSITE_FORMAT?1:2)
  }
  function goToStep(next){
   setError('')
   if(next===2){
    setLibraryOpen(false)
    if(standaloneEmomIssue){setError(standaloneEmomIssue);return}
    if(isAmrap&&(!Number.isInteger(Number(timeCap))||Number(timeCap)<1||Number(timeCap)>600)){setError('AMRAP krev ei tidsramme på mellom 1 og 600 minutt.');return}
    if(isStationCircuit&&selected.length>Number(stationCount)){setError('Du har fleire øvingar enn stasjonar. Endra stasjonstalet eller fjern ei øving før du held fram.');return}
   }
   if(next===3){setEditingSelectedKey(current=>current&&selected.some(x=>x.key===current)?current:null)}
   if(([4,5].includes(next))&&!selected.length){setError('Legg minst ei øving til WOD-en før du går vidare.');return}
   if(([4,5].includes(next))&&isInterval&&selected.length!==Number(intervalExerciseCount)){setError(`Vel ${intervalExerciseCount} øvingar/drag før du går vidare.`);return}
   if(([4,5].includes(next))&&isStationCircuit&&selected.length!==Number(stationCount)){setError(`Vel ${stationCount} øvingar – éi per stasjon – før du går vidare.`);return}
   if(([4,5].includes(next))&&((format==='Couplet'&&selected.length!==2)||(format==='Triplet'&&selected.length!==3))){setError(`${format} krev nøyaktig ${format==='Couplet'?2:3} øvingar.`);return}
   setWizardStep(next)
  }
 const mobileStage=wizardStep===0||wizardStep===1?0:wizardStep===2||wizardStep===3?2:4
 const mobileSetup=mobileFlow&&mobileStage!==4&&(!selected.length||mobileTimeOpen)
 const mobileBuild=mobileFlow&&mobileStage!==4
 function navigateMobileStage(step){
  if(busy)return
  if(step===4&&!selected.length){setError('Legg til minst éi øving før du ser over WOD-en.');return}
  if(step===4&&standaloneEmomIssue){setError(standaloneEmomIssue);setMobileTimeOpen(true);return}
  if(step===4&&isInterval&&selected.length!==Number(intervalExerciseCount)){setError(`Vel ${intervalExerciseCount} øvingar/drag før du går vidare.`);return}
  if(step===4&&isStationCircuit&&selected.length!==Number(stationCount)){setError(`Vel ${stationCount} øvingar – éi per stasjon – før du går vidare.`);return}
  if(step===4&&((format==='Couplet'&&selected.length!==2)||(format==='Triplet'&&selected.length!==3))){setError(`${format} krev nøyaktig ${format==='Couplet'?2:3} øvingar.`);return}
  setReplaceKey(null);setLibraryOpen(false);setPartSettings(null);setShowArchitectMenu(false);setWarmupPicker(false);setEditingSelectedKey(null);setWizardStep(step);setMobileTimeOpen(step!==4);setError('')
  requestAnimationFrame(()=>wizardTopRef.current?.scrollIntoView({block:'start',behavior:'instant'}))
 }
 function selectStudioTemplate(id){
  const choice=studioTemplateSelection(id,format,participation,{interval:emomEverySeconds,duration:emomTotalSeconds,count:partnerCount})
  if(!choice)return
  if(editingWodId&&!planContext){setEditingWodId(null);setName(n=>n+' · '+choice.name)}
  setSamspel(choice.config);setParticipation(choice.participation);setPartnerCount(String(choice.participantCount));setCollaboration(choice.collaboration)
  if(samspelNoncompetitive(choice.config)){setCustomUseSets(false);setLibraryCategory('flow_prep')}
  setError('');setSamspelHelp(true)
  requestAnimationFrame(()=>wizardTopRef.current?.querySelector('.gg-samspel-setup')?.scrollIntoView({block:'start'}))
 }
 const studioWorkOptions=studioTemplates(format,participation)
 function updateEmomTiming(min,sec,count){
  const period=Number(min)*60+Number(sec)
  const n=Number(count)
  const total=Number.isSafeInteger(n)&&n>0&&Number.isSafeInteger(period*n)&&period>0&&Number.isInteger(period)?period*n:0
  setPendingCount(total?null:String(count))
  setEmomIntervalMin(min)
  setEmomIntervalSec(sec)
  setMinutes(String(Math.floor(total/60)))
  setDurationSeconds(String(total%60))
  if(error===standaloneEmomIssue)setError('')
 }
 const setEmomPeriod=seconds=>updateEmomTiming(String(Math.floor(seconds/60)),String(seconds%60),intervalCount)
 const setIntervalCount=count=>updateEmomTiming(emomIntervalMin,emomIntervalSec,count)
 const countField=<label>Tal intervall<input type="number" inputMode="numeric" min="1" step="1" value={intervalCount} onChange={e=>setIntervalCount(e.target.value)}/></label>
 const countPresets=label=><div className="gg-emom-presets" role="group" aria-label={label}>
  {[3,4,5,6,8,10].map(n=><button type="button" key={n} aria-pressed={Number(intervalCount)===n} onClick={()=>setIntervalCount(n)}>{n}</button>)}
 </div>
 const emomSummary=<p className="gg-emom-readout" role={standaloneEmomIssue?'alert':'status'}>{standaloneEmomIssue||<><strong>{clockLabel(emomTotalSeconds)}</strong> totalt · {intervalCount} intervall à {clockLabel(emomEverySeconds)}</>}</p>
 const renderEmomPresets=(periods,label)=><div className="gg-emom-presets" role="group" aria-label={label}>
  {periods.map(sec=><button type="button" key={sec} aria-pressed={emomEverySeconds===sec} onClick={()=>setEmomPeriod(sec)}>{sec%60?clockLabel(sec):sec/60+' min'}</button>)}
 </div>
 const emomPeriodFields=<div className="gg-emom-clock-pair"><label>Start nytt intervall kvart · minutt<input type="number" inputMode="numeric" min="0" max="60" step="1" value={emomIntervalMin} onChange={e=>updateEmomTiming(e.target.value,emomIntervalSec,intervalCount)}/></label><label>Sekund<input type="number" inputMode="numeric" min="0" max="59" step="1" value={emomIntervalSec} onChange={e=>updateEmomTiming(emomIntervalMin,e.target.value,intervalCount)}/></label></div>
 const TimeSurface=mobileFlow?'section':'details'
 const renderPartFormats=block=><StudioFormatPicker key={block.id} format={block.format||''} onFormat={f=>changePartFormat(block,f)} formats={(block.format?COMPOSITE_BLOCK_FORMATS:[...COMPOSITE_BLOCK_FORMATS,"Teknikkøving"]).filter(f=>!/^E\d+(?:\.\d+)?MOM$/.test(f))} primary={MOBILE_MAIN_FORMATS} renderIcon={f=><MobileFormatIcon format={f}/>} label={f=>f==='Strength'?'Styrke':f==='Row Intervals'?'Ro-intervall':f==='Stasjonssirkel'?'Stasjon':f}/>
 const partNavigation=<>
 <nav className="gg-architect-parts gg-logical-parts" aria-label="Delar i WOD-en">{logicalParts.map(p=><div key={p.id} className={'gg-part-chip'+(p.warmup_group||partWorkIntent(p)!=='solo'||!p.format||p.format.length>8?' gg-part-chip--wide':'')}><button type="button" data-hold="part" {...holdPart(mobileFlow&&!p.warmup_group?()=>{if(isComposite){activatePart(p);setPartSettings(p.id)}else navigateMobileStage(0)}:null)} className={'gg-arch-tone-'+p.tone+(p.id===activeLogicalPart?.id?' active':'')} aria-pressed={p.id===activeLogicalPart?.id} data-complete={Boolean(p.format&&p.group.length&&p.group.every(x=>!issueFor(x)))} aria-label={'Del '+p.partLabel+' · '+(p.warmup_group?p.title:p.format||'Vel format')} onClick={()=>{if(mobileFlow&&!isComposite){if(mobileStage===4){navigateMobileStage(0);return}
     if(!selected.length){setPartAddPicker(true);return}
     setMobileTimeOpen(v=>!v)}else activatePart(p)}}><b>{p.partLabel}{p.format&&p.group.length&&p.group.every(x=>!issueFor(x))?<span className="gg-part-done-mark" aria-label="Dosering klar"> ✓</span>:null}</b><span>{p.warmup_group?p.title:p.format||'Vel format'}</span><small>{p.warmup_group?'Oppvarming · ':partWorkIntent(p)==='solo'?'':partWorkLabel(p)+' · '}{p.time} · {p.group.length} øv.</small></button>{isComposite&&(!mobileFlow||mobileStage===4)&&!p.warmup_group&&<button type="button" className="gg-part-settings-button" aria-label={'Endra format og tid for Del '+p.partLabel} title="Fleire innstillingar" onClick={()=>setPartSettings(p.id)}><Settings2 size={17} aria-hidden="true"/></button>}{p.warmup_group&&<button type="button" className="gg-part-settings-button" aria-label="Byt oppvarming" onClick={()=>{setWarmupInfo(null);setWarmupPicker(true)}}><RefreshCw size={16} aria-hidden="true"/></button>}{p.warmup_group&&<button type="button" className="gg-part-settings-button" aria-label="Fjern oppvarming" onClick={removeSavedWarmup}><Trash2 size={15}/></button>}</div>)}</nav>
   {!mobileFlow&&(!isComposite||compositeBlocks.length<8)&&<button type="button" className="text-button gg-add-main-part" onClick={()=>setPartAddPicker(true)}><Plus size={15}/> Legg til del</button>}
 </>
 const renderComplexAdvanced=()=> <>{(!mobileFlow||format==='Complex'||activeArchitectPart?.format==='Complex')&&shownItems.filter(ex=>!ex.is_rest&&!ex.is_complex&&ex.id).length>=2&&<details className="wod-help"><summary>Lag eige kompleks av valde øvingar</summary><p>Vel deløvingane i rekkjefølgje og skriv reps per syklus. Belastning og sett blir sette etterpå. Tidlegare enkeltdosering blir erstatta.</p>{shownItems.filter(ex=>!ex.is_rest&&!ex.is_complex&&ex.id).map(ex=><div key={ex.key} className="engine-fields two"><label><input type="checkbox" checked={Object.hasOwn(complexSelection,ex.key)} onChange={e=>setComplexSelection(old=>{const next={...old};if(e.target.checked)next[ex.key]='';else delete next[ex.key];return next})}/> {ex.name}</label>{Object.hasOwn(complexSelection,ex.key)&&<label>Reps i komplekset<input type="number" min="1" step="1" value={complexSelection[ex.key]} onChange={e=>setComplexSelection(old=>({...old,[ex.key]:e.target.value}))}/></label>}</div>)}<button type="button" className="secondary-button" onClick={combineSelectedComplex}>Samle til eitt kompleks</button></details>}</>
 const renderPartAdvanced=()=> <>{isComposite&&<section className="gg-composite-editor" aria-label="Øktdelar">
 <div className="engine-section-title"><h4>Delar i økta</h4><span>{logicalParts.length} delar · {Math.ceil(compositeTotalSeconds(compositeBlocksWithItems)/60)} min inkl. pausane</span></div>
 <p className="wod-help">Vel format, øvingar og dosering for kvar del. Pause mellom delane kan vera manuell eller ha eiga nedteljing. Alle øvingane brukar det vanlege biblioteket.</p>
 {compositeBlocks.map((block,index)=>{
  const exerciseCount=selected.filter(x=>x.blockId===block.id&&!x.is_rest).length
  const isIntervalPart=COMPOSITE_INTERVAL_FORMATS.includes(block.format)||block.format==='Stasjonssirkel'
  const duration=compositeBlockDuration(block,exerciseCount)
  const updateBlock=patch=>setCompositeBlocks(rows=>rows.map(x=>x.id===block.id?updateBuilderCompositeEmom(x,patch):x))
  return block.id===activeArchitectPart?.id?<details className="gg-composite-block" key={block.id}><summary>Fleire innstillingar</summary>
   <div className="gg-composite-block-head"><strong>{blockName(block,index)}</strong><small>{exerciseCount} øvingar · {Math.floor(duration/60)}:{String(duration%60).padStart(2,'0')} total tid</small></div>
   <label className="gg-composite-library-pick">Bruk ferdig WOD frå biblioteket
    <select value={block.source_wod_id||''} onChange={e=>{const source=libraryWods.find(w=>w.id===e.target.value);if(source)reuseLibraryWod(block,source)}}>
     <option value="">Vel ein WOD for denne delen …</option>
     {libraryWods.filter(w=>w.id!==editingWodId&&w.format!==COMPOSITE_FORMAT&&COMPOSITE_BLOCK_FORMATS.includes(isEmomFormat(w.format)?'EMOM':w.format)).map(w=><option key={w.id} value={w.id}>{w.name} · {w.format}</option>)}
    </select>
   </label>
   {block.source_wod_id&&<small className="wod-help">Kopla til «{block.source_wod_name}». Originalen ligg uendra i biblioteket; denne delen har eige lagra oppsett.</small>}
   <div className="gg-composite-block-fields">{mobileFlow&&!block.warmup_group&&<button type="button" className="text-button" onClick={()=>setPartSettings(block.id)}>Gjennomføring · {partWorkLabel(block)} <Settings2 size={16}/></button>}
    {block.format==='Eigen økt'&&<>{!mobileFlow&&<label>Samspel i denne delen<select value={block.samspel?.main_track||''} onChange={e=>{const key=e.target.value;updateBlock({samspel:key==='quality'?qualityRowConfig(Number(block.minutes)):key==='recovery'?activeRecoveryConfig(Number(block.minutes)):null,scoreMode:key?'none':'auto',flowReporting:key?'done':'auto'})}}><option value="">Vanleg individuell del</option><option value="quality">Quality &amp; Row</option><option value="recovery">Active Recovery</option></select></label>}{samspelRecovery(block.samspel)&&<div className="gg-fw-choice-field gg-fw-count-choice"><strong>Utøvarar</strong><DnaChoice label="Utøvarar" value={block.samspel.participant_count} onChange={n=>updateBlock({samspel:{...block.samspel,participant_count:n}})} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div>}{block.samspel&&<small>{samspelRoundInstruction(block.samspel)} Resultat per utøvar blir registrerte i Etterøkta.</small>}</>}
    {isEmomFormat(block.format)&&<>{!mobileFlow&&<label>Samspel i denne delen<select value={samspelDouble(block.samspel)?'double':samspelEmom(block.samspel)?'engine':''} onChange={e=>{const choice=e.target.value,every=Number(block.emomIntervalSeconds)||emomIntervalSeconds(block.format);updateBlock({samspel:choice==='double'?doubleEmomConfig(every,duration):choice==='engine'?engineSwapConfig(every,duration):null,scoreMode:choice?'none':'auto',flowReporting:choice?'done':'auto'})}}><option value="">Vanleg individuell EMOM</option><option value="engine">Engine Swap</option><option value="double">Double EMOM</option></select></label>}{samspelDouble(block.samspel)&&<><div className="gg-fw-choice-field"><strong>Arbeidsspor</strong><DnaChoice label="Arbeidsspor" value={block.samspel.switch_rule} onChange={value=>updateBlock({samspel:{...block.samspel,switch_rule:value}})} options={[{value:'time',label:'Byt kvart intervall'},{value:'fixed',label:'Faste spor'}]}/></div><small>To utøvarar. Første øving er spor A, andre er spor B. Vel to vanlege øvingar utan eigne minuttslotar. Kontroller at begge kan utførast samstundes med tilgjengeleg utstyr.</small>{selected.filter(x=>x.blockId===block.id).map((x,i)=><small key={x.key}>{i===0?'A':i===1?'B':'Ekstra øving'} · {x.name}</small>)}</>}{samspelEmom(block.samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Utøvarar</strong><DnaChoice label="Utøvarar" value={block.samspel.participant_count} onChange={n=>updateBlock({samspel:{...block.samspel,participant_count:n}})} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><div className="gg-fw-choice-field"><strong>Maskin</strong><DnaChoice label="Maskin" value={block.samspel.task} onChange={value=>updateBlock({samspel:{...block.samspel,task:value}})} options={SAMSPEL_TASKS.map(([value,label])=>({value,label}))}/></div><div className="gg-fw-choice-field"><strong>Maskinresultat</strong><DnaChoice label="Maskinresultat" value={block.samspel.metric} onChange={value=>updateBlock({samspel:{...block.samspel,metric:value}})} options={SAMSPEL_METRICS.map(([value,label])=>({value,label}))}/></div><small>{samspelRoundInstruction(block.samspel)} Øktlengda må gi alle like mange maskinintervall.</small></>}</>}
    {block.format==='Strength'&&<>{!mobileFlow&&<label>Samspel i denne delen<select value={samspelStrength(block.samspel)?'iron':''} onChange={e=>{const enabled=e.target.value==='iron';updateBlock({samspel:enabled?ironTwinsConfig():null,scoreMode:enabled?'none':'auto',flowReporting:enabled?'done':'auto'})}}><option value="">Vanleg individuell styrke</option><option value="iron">Iron Twins</option></select></label>}{samspelStrength(block.samspel)&&<small>To utøvarar · éi styrkeøving · {compositeIronTwinsDose(block,selected,prescription).samspel.planned_sets} planlagde sett kvar. Doser øvinga som vanleg. Registrer individuelle kg, reps og RIR. Del utstyr og kvil mellom setta.</small>}</>}
    {block.format==='AMRAP'&&<>{!mobileFlow&&<label>Samspel i denne delen<select value={samspelRelay(block.samspel)?'relay':''} onChange={e=>{const enabled=e.target.value==='relay';updateBlock({samspel:enabled?youGoIGoConfig():null,scoreMode:enabled?'none':'auto',flowReporting:enabled?'done':'auto'})}}><option value="">Vanleg individuell AMRAP</option><option value="relay">You Go I Go</option></select></label>}{samspelRelay(block.samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Utøvarar</strong><DnaChoice label="Utøvarar" value={block.samspel.participant_count} onChange={n=>updateBlock({samspel:{...block.samspel,participant_count:n}})} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><small>{samspelRoundInstruction(block.samspel)}</small></>}</>}
    {block.format==='Chipper'&&<>{!mobileFlow&&<label>Samspel i denne delen<select value={samspelChipper(block.samspel)?'chipper':''} onChange={e=>{const enabled=e.target.value==='chipper';updateBlock({samspel:enabled?teamChipperConfig():null,scoreMode:enabled?'none':'auto',flowReporting:enabled?'done':'auto'})}}><option value="">Vanleg individuell Chipper</option><option value="chipper">Team Chipper</option></select></label>}{samspelChipper(block.samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Utøvarar</strong><DnaChoice label="Utøvarar" value={block.samspel.participant_count} onChange={n=>updateBlock({samspel:{...block.samspel,participant_count:n}})} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><small>Doseringa er laget sitt felles mål, ikkje reps per person. Fordel arbeidet etter utstyr og plass.</small>{compositeChipperTargets(block,selected,x=>quickDoseMetricFor(x)||x.sideMode&&x.sideMode!=='none'?0:Number(doseForItem(x).reps),x=>sharedChipperTarget(x,doseForItem(x),quickDoseMetricFor(x))).samspel.targets.map((r,i)=><small key={i}>{r.exercise_name} · {r.target_reps||'–'} {chipperUnit(r)} felles</small>)}</>}</>}
    <label>Føremål<select value={flowPurpose(block)} onChange={e=>updateBlock({flowPurpose:e.target.value})}>{FLOW_PURPOSES.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><label>Resultat<select value={block.flowReporting||'auto'} onChange={e=>updateBlock({flowReporting:e.target.value})}>{FLOW_REPORTING.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select><small>Standard: {flowReporting({...block,flowReporting:'auto'})==='done'?'Berre utført':flowReporting({...block,flowReporting:'auto'})==='score'?'Hovudresultat':'Settvis'}</small></label>
    <details className="wod-help"><summary>{block.scoreMode&&block.scoreMode!=='auto'?'Resultat: '+(BLOCK_SCORE_OPTIONS.find(option=>option.value===block.scoreMode)?.label||'Tilpassa'):'Resultat · automatisk (valfritt å endra)'}</summary><label>Hovudresultat<select value={block.scoreMode||'auto'} onChange={e=>updateBlock({scoreMode:e.target.value})}>{BLOCK_SCORE_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select></label><small>Vanlege økter nyttar standardresultatet. Endra berre når programmeringa krev noko anna.</small></details>
    <label>Namn<input value={block.title} onChange={e=>updateBlock({title:e.target.value})} maxLength={60}/></label>
    <label>Format<select value={isEmomFormat(block.format)?'EMOM':block.format} onChange={e=>changePartFormat(block,e.target.value)}><option value="" disabled>Vel format</option>{COMPOSITE_BLOCK_FORMATS.filter(f=>!/^E\d+(?:\.\d+)?MOM$/.test(f)).map(f=><option key={f} value={f}>{f}</option>)}</select></label>
    {isIntervalPart?<><label>Arbeid (sek)<input type="number" min="1" max="600" value={block.workSeconds??(block.format==='Tabata'?20:45)} onChange={e=>updateBlock({workSeconds:e.target.value})}/></label>
     <label>Byte/kvile (sek)<input type="number" min="0" max="600" value={block.restSeconds??(block.format==='Tabata'?10:15)} onChange={e=>updateBlock({restSeconds:e.target.value})}/></label>
     <label>Rundar<input type="number" min="1" max="30" value={block.rounds??(block.format==='Tabata'?8:3)} onChange={e=>updateBlock({rounds:e.target.value})}/></label>
    </>:<label>{COMPOSITE_STRENGTH_FORMATS.includes(block.format)||block.format==='Eigen økt'?'Planlagd tid (min)':block.format==='Death By'?'Maksimal øktlengd (min)':'Øktlengd / time cap (min)'}<input type="number" min="0.1" max="180" step="any" value={block.minutes} onChange={e=>updateBlock({minutes:e.target.value})}/></label>}

    {COMPOSITE_INTERVAL_FORMATS.includes(block.format)&&<label><input type="checkbox" checked={block.includeFinalRest===true} onChange={e=>updateBlock({includeFinalRest:e.target.checked})}/> Ta med siste kvilepause</label>}
    {block.format==='For Time'&&<label>Planlagde rundar (valfritt)<input type="number" min="1" max="100" step="1" value={block.rounds??''} onChange={e=>updateBlock({rounds:e.target.value})} placeholder="Open"/></label>}
    {isEmomFormat(block.format)&&<><label>Start intervall kvar · minutt<input type="number" min="0" max="60" step="1" value={Math.floor((Number(block.emomIntervalSeconds)||emomIntervalSeconds(block.format))/60)} onChange={e=>{const old=Number(block.emomIntervalSeconds)||emomIntervalSeconds(block.format);updateBlock({emomIntervalSeconds:Math.max(0,Number(e.target.value)||0)*60+old%60})}}/></label><label>Intervall · sekund<input type="number" min="0" max="59" step="1" value={(Number(block.emomIntervalSeconds)||emomIntervalSeconds(block.format))%60} onChange={e=>{const old=Number(block.emomIntervalSeconds)||emomIntervalSeconds(block.format);updateBlock({emomIntervalSeconds:Math.floor(old/60)*60+Math.max(0,Math.min(59,Number(e.target.value)||0))})}}/></label><p className="wod-help">{emomDisplayLabel(block.emomIntervalSeconds||emomIntervalSeconds(block.format))} · øktlengda må gå opp i heile intervall.</p></>}
    {['Couplet','Triplet'].includes(block.format)&&<label>Tidsstruktur<select value={block.combinationMode||'For Time'} onChange={e=>updateBlock({combinationMode:e.target.value})}><option value="For Time">For Time</option><option value="AMRAP">AMRAP</option><option value="Open">Open · stoppeklokke</option></select></label>}
    {block.format==='Ladder'&&<label>Planlagde stigetrinn<input type="number" min="1" max="100" value={block.rounds??5} onChange={e=>updateBlock({rounds:e.target.value})}/></label>}{['Ladder','Death By'].includes(block.format)&&<><label>Startreps<input type="number" min="1" max="100" value={block.ladderStart??(block.format==='Death By'?1:2)} onChange={e=>updateBlock({ladderStart:e.target.value})}/></label><label>Auking per runde<input type="number" min="1" max="100" value={block.ladderStep??(block.format==='Death By'?1:2)} onChange={e=>updateBlock({ladderStep:e.target.value})}/></label>{block.format!=='Death By'&&<div className="gg-fw-choice-field"><strong>Retning</strong><DnaChoice label="Retning" value={block.ladderDirection||'up'} onChange={value=>updateBlock({ladderDirection:value})} options={[{value:'up',label:'Aukande'},{value:'down',label:'Minkande'}]}/></div>}{block.format==='Death By'&&<><label>Intervall · minutt<input type="number" min="0" max="60" value={Math.floor((Number(block.deathByIntervalSeconds)||60)/60)} onChange={e=>updateBlock({deathByIntervalSeconds:Math.max(0,Number(e.target.value)||0)*60+(Number(block.deathByIntervalSeconds)||60)%60})}/></label><label>Intervall · sekund<input type="number" min="0" max="59" value={(Number(block.deathByIntervalSeconds)||60)%60} onChange={e=>updateBlock({deathByIntervalSeconds:Math.floor((Number(block.deathByIntervalSeconds)||60)/60)*60+Math.max(0,Math.min(59,Number(e.target.value)||0))})}/></label><p className="wod-help">Kvar runde tel ned dette intervallet. Stadfest rundemålet før klokka går ut.</p></>}</>}
   </div>
   {isIntervalPart&&<p className="wod-help">{fixedIntervalLabel(fixedIntervalSummary({workSeconds:block.workSeconds??(block.format==='Tabata'?20:45),restSeconds:block.restSeconds??(block.format==='Tabata'?10:15),rounds:block.rounds??(block.format==='Tabata'?8:3),exerciseCount,includeFinalRest:COMPOSITE_INTERVAL_FORMATS.includes(block.format)&&block.includeFinalRest===true}))}</p>}
   {index<compositeBlocks.length-1&&<div className="gg-composite-transition-fields">
    <label>Overgang til neste del<select value={block.transitionMode||'manual'} onChange={e=>updateBlock({transitionMode:e.target.value})}><option value="manual">Manuell · trykk Neste del</option><option value="timed">Fast pause · nedteljing</option></select></label>
    {block.transitionMode==='timed'&&<label>Pause (sek)<input type="number" min="1" max="3600" value={block.transitionSeconds||60} onChange={e=>updateBlock({transitionSeconds:e.target.value})}/></label>}
   </div>}
   <div className="gg-composite-block-actions">
    {!block.warmup_group&&compositeBlocks.length<8&&<button type="button" className="secondary-button" onClick={()=>duplicatePart(block)}>Kopier del</button>}{compositeBlocks.filter(b=>!b.warmup_group).length>1&&!block.warmup_group&&<button type="button" className="secondary-button" onClick={()=>removeMainPart(block)}>Fjern del</button>}
   </div>
  </details>:null
 })}

 </section>}</>
 function hasAmrapLadder(part){return part?.group.some(x=>x.amrap_ladder!=null)}
 function ladderEligible(part){
  return part?.format==='AMRAP'&&!part.warmup_group&&!part.samspel&&!samspel&&!part.session_timer_settings&&
   partWorkIntent(part)==='solo'&&(isComposite||participation==='individual'&&libraryCategory!=='warmup')&&
   part.group.length>0&&part.group.every(x=>!isPrepItem(x)&&!x.is_rest&&!x.is_complex&&!x.erg_max&&
    !x.amrap_rounds&&!isRow(x)&&(!x.sideMode||x.sideMode==='none')&&!quickDoseMetricFor(x)&&
    (!x.repsMode||x.repsMode==='fixed'))
 }
 function ladderIssue(part){
  if(!ladderEligible(part))return 'Vel individuell AMRAP med berre repsøvingar, eller fjern stigen.'
  try{readAmrapLadder(part.group)}catch(e){return e.message}
  return ''
 }
 function withAmrapLadder(item,plan){
  if(!plan){const {amrap_ladder,...plain}=item;return plain}
  const reps=String(plan.start)
  const existing=item.levels||makeLevels(item.reps,item.prescription_profiles||{})
  const levels=Object.fromEntries(Object.entries(existing).map(([key,d])=>[key,{...d,repsOverride:false}]))
  return {...item,amrap_ladder:plan,reps,levels:applySharedReps(levels,reps)}
 }
 function inheritLadder(item){
  const previous=selected.find(x=>x.amrap_ladder&&(!isComposite||x.blockId===item.blockId))
  return previous&&!isRow(item)&&!quickDoseMetricFor(item)&&!item.is_complex&&!item.is_rest&&(!item.sideMode||item.sideMode==='none')
   ?withAmrapLadder(item,previous.amrap_ladder):item
 }
 function renderAmrapLadder(part){
  if(!part)return null
  const existing=part.group.find(x=>x.amrap_ladder)?.amrap_ladder
  if(!existing&&!ladderEligible(part))return null
  const issue=existing?ladderIssue(part):''
  return <AmrapLadderControl key={'ladder-'+part.id} plan={existing} issue={issue} onApply={plan=>{
   const keys=new Set(part.group.map(x=>x.key))
   const next=selected.map(x=>keys.has(x.key)?withAmrapLadder(x,plan):x)
   if(plan){
    const problem=ladderIssue({...part,group:next.filter(x=>keys.has(x.key))})
    if(problem){setError(problem);return false}
   }
   applyStructuralEdit(next,plan?'AMRAP-stige lagra i kladden':'Stigen er fjerna')
   return true
  }}/>
 }
 function canRoundPattern(part){return !!part&&!hasAmrapLadder(part)&&['For Time','AMRAP','EMOM','Ladder'].includes(part.format)&&!part.warmup_group&&!part.samspel&&!samspel&&part.group.length>0&&part.group.every(x=>!x.is_rest&&!x.is_complex&&!isRow(x)&&!['rowing','time','distance','calories'].includes(quickDoseMetricFor(x))&&x.repsMode!=='amrap')}
 function applyPartRoundPattern(part,sequence){if(!canRoundPattern(part)||part.group.some(x=>x.amrap_rounds)){setError('Fjern varierande rundar før du brukar felles repsmønster.');return false;}const keys=new Set(part.group.map(x=>x.key));setSelected(rows=>rows.map(x=>keys.has(x.key)?applyRoundReps({...x,levels:x.levels||makeLevels(x.reps,x.prescription_profiles||{})},sequence,applySharedReps):x));if(isComposite){setCompositeBlocks(rows=>rows.map(b=>b.id===part.id?{...b,format:b.format==='Ladder'?'For Time':b.format,...(['For Time','Ladder'].includes(b.format)?{rounds:String(sequence.length)}:{}),...(b.format==='EMOM'?{emomLayout:'all'}:{})}:b))}else{if(format==='Ladder')setFormat('For Time');if(['For Time','Ladder'].includes(format))setRounds(String(sequence.length));if(format==='EMOM')setEmomLayout('all')}setError('');setNotice('Reps per runde: '+sequence.join('–'));return true}
 function updateDirectLevel(key,level,patch){
  const item=selected.find(x=>x.key===key)
  const shared=level==='rx'&&item&&isPrepItem(item)?matchingPrepDoseLevels(item.levels,patch):[]
  updateLevel(key,level,patch)
  for(const k of shared)updateLevel(key,k,{...patch,...(Object.hasOwn(patch,'reps')?{repsOverride:false}:{})})
 }
 function updateDirectRow(item,unit,value){
  setSelected(rows=>rows.map(x=>x.key===item.key?syncRowPrescription({...x,rowUnit:unit,rowValue:value,reps:''},x):x))
 }
 const complexSheet=complexDraftBlock&&<ComplexComposer key={complexDraftBlock} exercises={exercises} onAdd={addComposedComplex} onClose={()=>setComplexDraftBlock(null)}/>
 const openOfficeDetails=(step,blockId,key=null)=>{setOfficeWorkbench(false);setLibraryOpen(false);setActiveBlockId(blockId||'a');setEditingSelectedKey(key);if(key)setDoseLevelByKey(v=>({...v,[key]:overviewLevel}));setWizardStep(step)}
 const officeRows=(items,level)=>compactDoseRows(items.map(ex=>({ex,dose:doseForItem(ex,level),metric:quickDoseMetricFor(ex),fields:doseFieldsFor(ex),timed:isStationItem(ex)||isOptionalTimedReps(ex)||isInterval,strength:usesSetsForItem(ex)||canUsePrepSets(ex),prep:isPrepItem(ex),format:itemPart(ex)?.format})),level).map(row=>{const ex=items.find(x=>x.key===row.key),dose=doseForItem(ex,level);return {...row,...(ex.amrap_ladder?{special:amrapLadderLabel(ex.amrap_ladder),ladderPreview:ex.amrap_ladder.start+' → '+amrapLadderReps(ex.amrap_ladder,1)+' …',cells:row.cells.filter(c=>c.id!=='reps')}:{}),...(ex.erg_max?{special:maxLabel(ex.erg_max),cells:[]}:{}),blockId:ex.blockId,repsOverride:dose.repsOverride,...(deathByItem(ex)?{special:'Rundemål: '+deathByPreview(ex)}:{}),hasLoad:doseFieldsFor(ex).load,loadMode:dose.loadMode,rirValue:dose.rirRange||String(dose.rir??'')}})
 function renderAmrapMatrix(partId){const part=logicalParts.find(p=>p.id===partId)||(!isComposite?logicalParts[0]:null);if(!part)return null;const hasPlan=part.group.some(x=>x.amrap_rounds);if(hasAmrapLadder(part)&&!hasPlan)return null;const eligible=part.format==='AMRAP'&&canRoundPattern(part)&&partWorkIntent(part)==='solo'&&(isComposite||participation==='individual')&&part.group.every(x=>!x.sideMode||x.sideMode==='none');if(!eligible&&!hasPlan)return null;return <AmrapMatrixControl key={'amrap-'+part.id} items={part.group} level={overviewLevel} eligible={eligible} onApply={plan=>{try{const rows=encodeAmrapMatrix(plan,part.group),byKey=new Map(rows.map(x=>[x.key,x]));setSelected(old=>old.map(x=>byKey.get(x.key)||x));setError('');return true}catch(e){setError(e.message);return false}}}/>}
 function renderEmomMatrix(partId){const block=isComposite?compositeBlocks.find(b=>b.id===partId):null;const partFormat=isComposite?block?.format:format;if(!isEmomFormat(partFormat)||(isComposite?block?.samspel||block?.session_timer_settings:samspel))return null;const items=isComposite?selected.filter(x=>x.blockId===partId):selected;const period=isComposite?Number(block.emomIntervalSeconds??60):emomEverySeconds,total=isComposite?compositeBlockDuration(block,items.length):emomTotalSeconds;return <EmomMatrix key={partId||'main'} items={items} period={period} total={total} layout={isComposite?block.emomLayout||'legacy':emomLayout} summary={x=>doseSummary(x,overviewLevel)} onApply={plan=>{setSelected(rows=>rows.map(x=>Object.hasOwn(plan.slots,x.key)?{...x,minuteSlot:plan.slots[x.key]}:x));if(block){changePartSettings(block,{emomLayout:'legacy',emomIntervalSeconds:plan.period,minutes:plan.total/60})}else{setEmomLayout('legacy');setEmomIntervalMin(String(Math.floor(plan.period/60)));setEmomIntervalSec(String(plan.period%60));setMinutes(String(Math.floor(plan.total/60)));setDurationSeconds(String(plan.total%60))}setError('')}}/>}
 if(groupStationEditor){if(groupStationEditor.blocked||!canPublishWod)return <section><p>Gruppetimen må redigerast frå biblioteket med godkjend driftsrolle. Den gamle byggaren kan ikkje lagra denne stasjonsplanen.</p><button type="button" onClick={()=>onCancel?.()}>Tilbake</button></section>;return <GroupStationBuilder key={groupStationEditor.source?.id||'new-group'} catalogue={exercises} owner={inventoryOwner} source={groupStationEditor.source} canPublish={canPublishWod} onBack={()=>{if(groupStationEditor.source){if(onCancel)onCancel();else setGroupStationEditor({...groupStationEditor,blocked:true});return}setGroupStationEditor(null)}} onSaved={onSaved}/>}
 if(platformProtected)return <section className="engine-section"><h3>Plattformøkt</h3><p>Denne WOD-en har parallelle stasjonar. Opne Drift → Plattformstudio for å lage ein redigert kopi. Originalen er verna mot endringar i den vanlege WOD-byggjaren.</p><button type="button" className="secondary-button" onClick={onCancel}>Tilbake</button></section>
 if(officeMode&&officeWorkbench&&!assignedClientId&&!planContext)return <DesktopWodWorkbench renderEmomMatrix={id=><>{renderAmrapLadder(logicalParts.find(p=>p.id===id)||activeLogicalPart)}{renderEmomMatrix(id)}{renderAmrapMatrix(id)}</>} name={name} setName={setName} format={format} formats={allFormats} onFormat={f=>{if(samspel&&f!==format){setError('Fjern aktivt Samspel i oppsettet før formatbyte.');return}chooseFormat(f,false)}} isComposite={isComposite} parts={architectParts} activeId={activeArchitectPart?.id} onPart={setActiveBlockId} level={overviewLevel} onLevel={setOverviewLevel} doseRows={officeRows} onLevelEdit={updateLevel} onItemEdit={updateItem} onDetails={(id,key)=>openOfficeDetails(3,id,key)} onRowAction={(key,action)=>{const ex=selected.find(x=>x.key===key);if(!ex)return;if(action==='remove')removeItem(ex);else moveByKey(key,action==='up'?-1:1)}} catalogue={[...exercises,...GOLF_EXERCISES,...REHAB_EXERCISES,...COMPLEX_EXERCISES]} onAdd={(ex,id)=>add(ex,isComposite?id:'a',null)} onAddPart={f=>{addMainPart(f,null);setPartSettings(null)}} partFormats={COMPOSITE_BLOCK_FORMATS.filter(f=>!/^E\d+(?:\.\d+)?MOM$/.test(f))} onPartFormat={changePartFormat} onPartPatch={(id,patch)=>setCompositeBlocks(rows=>rows.map(b=>b.id===id?updateBuilderCompositeEmom(b,patch):b))} onPartMove={moveMainPart} onPartRemove={removeMainPart} onPartCopy={duplicatePart} onWarmup={()=>{openOfficeDetails(2,activeArchitectPart?.id);setWarmupPicker(true)}} onAdvanced={openOfficeDetails} onPreview={onPreview?()=>save({preventDefault(){}},{previewOnly:true}):null} onStage={onStage?()=>save({preventDefault(){}},{stageOnly:true}):null} onReview={()=>openOfficeDetails(4,activeArchitectPart?.id)} onCancel={onCancel?()=>{exitBuilder()}:null} canRoundPattern={canRoundPattern} onRoundPattern={applyPartRoundPattern} issueFor={issueFor} notes={notes} setNotes={setNotes} stimulus={stimulus} setStimulus={setStimulus} error={error} notice={notice} busy={busy} loading={loading} undo={structuralUndo?.after===selected?structuralUndo.label:null} onUndo={undoStructuralEdit} mainTiming={isAmrap||isForTime?<label>{isAmrap?'AMRAP-tid (min)':'Tidsgrense (min)'}<input type="number" min="0" max="600" value={timeCap} onChange={e=>setTimeCap(e.target.value)}/></label>:isTimed?<><strong>Nytt intervall kvart</strong><div className="gg-emom-presets" role="group" aria-label="EMOM · hurtigval på PC">{[60,90,120,180,240,300,360,420].map(sec=><button type="button" key={sec} aria-pressed={emomEverySeconds===sec} onClick={()=>setEmomPeriod(sec)}>{sec%60?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):sec/60+' min'}</button>)}</div><div className="gg-emom-clock-pair"><label>Intervall (min)<input type="number" min="0" max="60" step="1" value={emomIntervalMin} onChange={e=>updateEmomTiming(e.target.value,emomIntervalSec,intervalCount)}/></label><label>Ekstra sekund<input type="number" min="0" max="59" step="1" value={emomIntervalSec} onChange={e=>updateEmomTiming(emomIntervalMin,e.target.value,intervalCount)}/></label></div><strong>Tal intervall · {intervalCount}</strong>{countPresets("Tal intervall · hurtigval på PC")}{countField}{emomSummary}</>:null}/>
 const sharedDoseControls=<>
      {canRoundPattern(activeLogicalPart||logicalParts[0])&&<RoundRepControl key={'round-'+(activeLogicalPart?.id||'main')} sequence={sharedRoundReps((activeLogicalPart||logicalParts[0]).group)} onApply={sequence=>applyPartRoundPattern(activeLogicalPart||logicalParts[0],sequence)}/>}
      {!hasAmrapLadder(activeLogicalPart)&&!activeLogicalPart?.warmup_group&&!samspel&&!activeLogicalPart?.samspel&&shownItems.length>1&&!shownItems.some(deathByItem)&&shownItems.every(ex=>!ex.is_rest&&!ex.is_complex&&ex.repsMode!=='amrap'&&!['rowing','distance','calories','time'].includes(quickDoseMetricFor(ex))&&!sharedRoundReps([ex]).length)&&<SharedPartDose key={'shared-'+(activeLogicalPart?.id||'main')+'-'+overviewLevel} level={overviewLevel} count={shownItems.length} allowSets={shownItems.every(usesSetsForItem)} onApply={values=>{const patch=sharedPartDosePatch(values,shownItems.every(usesSetsForItem));if(!patch)return false;for(const ex of shownItems)updateLevel(ex.key,overviewLevel,patch);setNotice('Felles dosering oppdatert for '+shownItems.length+' øvingar.');return true}}/>}
 </>
 return <div ref={wizardTopRef} className={'wod-builder gg-architect wod-builder-step-'+wizardStep+(libraryOpen?' wod-library-open':'')+(officeMode?' gg-desktop-wod-production':' gg-sixstep-mobile')+(editingWodId||editWodId||planContext?' gg-sixstep-edit':'')+(isComposite?' gg-logical-composite':'')+(mobileFlow?' gg-sketch gg-three-stage gg-three-stage-'+mobileStage+(!assignedClientId||builderMode==='build'?' gg-studio-v2':''):'')}>
  {complexSheet}
  {betaMode&&<div className="wod-help">Berre denne økta blir endra. <button type="button" onClick={onCancel}>Avbryt</button></div>}
  {!betaMode&&format==='Stasjonssirkel'&&!selected.length&&!editingWodId&&!editWodId&&!copyMode&&!officeMode&&!assignedClientId&&!planContext&&canPublishWod&&!loading&&<button type="button" className="secondary-button gg-group-builder-entry" onClick={()=>setGroupStationEditor({source:null})}>Fleire øvingar per stasjon · Gruppetime</button>}
  {mobileFlow&&(!assignedClientId||builderMode==='build')&&<header className="gg-sixstep-header gg-workspace-header" role="navigation" aria-label="Trinn i WOD-byggaren" data-view={mobileBuild?'build':'review'}><div className={mobileBuild?"gg-workspace-title-row":undefined}><button type="button" aria-label="Tilbake" aria-description={mobileStage===4?'Til øvingar og dosering':draftKey?'Til kladdar':undefined} title={mobileStage===4?'Til øvingar og dosering':draftKey?'Til kladdar':'Tilbake'} disabled={busy||mobileStage!==4&&!onCancel&&!assignedClientId} onClick={()=>{if(mobileStage===4){navigateMobileStage(2)}else if(onCancel){exitBuilder()}else if(assignedClientId)setBuilderMode('library')}}><ArrowLeft size={22} aria-hidden="true"/></button>{mobileBuild?<div className="gg-workspace-name"><StudioNameField name={name} onName={setName} onSuggest={()=>setName(suggestUniqueWodName())} form={builderFormId}/></div>:<><strong>Sjå WOD <small className="gg-visually-hidden">Førehandsvising</small></strong></>}{mobileBuild&&!libraryOpen&&structuralUndo?.after===selected&&<button type="button" className="gg-head-undo" aria-label="Angra" title={'Angra · '+structuralUndo.label} onClick={undoStructuralEdit}><Undo2 size={18} aria-hidden="true"/><span className="gg-visually-hidden" role="status">{structuralUndo.label}</span></button>}<button type="button" className="text-button" aria-label="WOD-handlingar" aria-expanded={showArchitectMenu} onClick={()=>setShowArchitectMenu(v=>!v)}><Settings size={21} aria-hidden="true"/></button></div>{draftKey&&(draftStatus==='saved'||draftStatus==='restored')&&<small role="status" className="gg-builder-saved-label gg-workspace-draft-status">Kladd lagra</small>}</header>}
  {officeMode&&<nav className="gg-production-ribbon" aria-label="WOD prosjektsteg">{!assignedClientId&&!planContext&&<button type="button" onClick={()=>{setLibraryOpen(false);setPartSettings(null);setWarmupPicker(false);setSamspelHelp(false);setShowArchitectIssues(false);setOfficeWorkbench(true)}}>← Programmeringsbord</button>}<div><strong>WOD PRODUKSJON</strong><small>{editingWodId?'Eksisterande prosjekt':'Ny kladd'} · {selected.length} øvingar</small></div>{['Format','Rammer','Øvingsstruktur','Dosering','Godkjenning'].map((label,i)=><button type="button" key={label} aria-current={wizardStep===i?'step':undefined} onClick={()=>{setLibraryOpen(false);setWizardStep(i)}}>{i+1}. {label}</button>)}{onPreview&&<button type="button" className="primary-button" disabled={busy||loading||!selected.length} onClick={()=>save({preventDefault(){}},{previewOnly:true})}>Test kladd på nettbrett</button>}{onStage&&<button type="button" className="secondary-button" disabled={busy||loading||!selected.length} onClick={()=>save({preventDefault(){}},{stageOnly:true})}>Lagre arbeidskopi i prosjekt</button>}</nav>}
  {officeMode&&<div className="gg-wod-project-inspector" aria-label="WOD prosjektoversikt"><header><strong>{name||'Ny WOD'}</strong><span>{format} · {automaticScoreLabel}</span><small>{architectIssues.length+(samspelProblem?1:0)?'Kontrollpunkt: '+(architectIssues.length+(samspelProblem?1:0)):'Ingen kjende doseringsavvik · full validering ved test/lagring'}</small></header><div className="gg-wod-project-parts">{architectParts.map(part=><section key={part.id}><button type="button" className="gg-wod-project-part-title" onClick={()=>{setActiveBlockId(part.id);setLibraryOpen(false);setWizardStep(2)}}><strong>{part.title||format}</strong><span>{part.group.length} øvingar</span></button>{part.group.map(item=><button type="button" key={item.key} className="gg-wod-project-item" onClick={()=>{setActiveBlockId(part.id);setEditingSelectedKey(item.key);setLibraryOpen(false);setWizardStep(3)}}><span>{item.name}</span><small>{issueFor(item)?'! '+issueFor(item):item.is_rest?'Pause':doseForItem(item).reps?doseForItem(item).reps+' reps':'Dosering'}</small></button>)}</section>)}</div></div>}
  {draftKey&&draftStatus&&(!mobileFlow||draftStatus!=='saved'||assignedClientId&&builderMode!=='build')&&<div className="wod-help gg-studio-draft-status">
   <span role="status">{draftStatus==='unavailable'?'Kan ikkje lagra kladd i denne fana. Lagra WOD-en før du går vidare.':draftStatus==='restored'?'Kladd henta frå denne fana.':'Kladd lagra i denne fana.'}</span>
   {draftStatus!=='unavailable'&&<button type="button" className="text-button" disabled={busy} onClick={discardDraft}>Forkast kladd</button>}
  </div>}
  {(!assignedClientId||builderMode==='build')&&<div className="training-heading wod-builder-heading"><div><div className="section-kicker">GARASJEGYM · PROGRAMMERINGSVERKSTAD</div><h3>{editingWodId?'Rediger WOD':'WOD Studio'}</h3><p>Bygg, tilpass og publiser treningsøkter i GarasjeGym.</p></div><div className="wod-builder-heading-actions"><span className="count-pill"><WandSparkles size={14}/> PRO</span>{onCancel&&<button type="button" className="secondary-button" onClick={()=>{exitBuilder()}}>{projectDraft?'Avbryt · prosjektbord':draftKey?'Til kladdar':'Til bibliotek'}</button>}</div></div>}
  {(!assignedClientId||builderMode==='build')&&(mobileFlow||wizardStep!==0||selected.length>0)&&<section className="gg-architect-overview" aria-label="Heilskap i WOD-en">
   {planContext&&<small className="gg-architect-scope">PT · {planContext.clientName} · {planContext.sessionTitle} · Berre denne planøkta</small>}
   {!mobileFlow&&<div className="gg-architect-heading"><label><span>WOD-namn</span><input aria-label="WOD-namn" value={name} onChange={e=>setName(e.target.value)} maxLength={120}/></label><button type="button" className="primary-button" disabled={busy||loading} onClick={()=>save({preventDefault(){}})}><Save size={16}/>{busy?'Lagrar':projectDraft?'Lagra arbeidskopi':'Lagra'}</button></div>}
   <div className="gg-architect-meta"><span>{format} · {selected.length} øvingar{isComposite?' · '+Math.ceil(compositeTotalSeconds(compositeBlocksWithItems)/60)+' min':''}</span>{!mobileFlow&&<button type="button" className="text-button" onClick={()=>isComposite?setPartSettings(activeArchitectPart?.id):setWizardStep(1)}>Format / tid</button>}{(architectIssues.length>0||samspelProblem||error)&&<button type="button" className="gg-architect-warning" aria-label="Sjå kva som må rettast" onClick={()=>setShowArchitectIssues(true)}>Kontroller {architectIssues.length+(samspelProblem?1:0)||1} punkt</button>}{!mobileFlow&&<button type="button" className="text-button" aria-label="WOD-handlingar" aria-expanded={showArchitectMenu} onClick={()=>setShowArchitectMenu(v=>!v)}>⋯</button>}{samspel&&<small>Samspel · aktiv</small>}</div>
   {showArchitectMenu&&<div className="gg-architect-menu" role="group" aria-label="WOD-handlingar">
    {mobileBuild&&!isComposite&&<button type="button" onClick={()=>{setMobileTimeOpen(true);setShowArchitectMenu(false);requestAnimationFrame(()=>{const field=wizardTopRef.current?.querySelector('.gg-studio-category select');field?.closest('details')?.setAttribute('open','');field?.focus()})}}>Kategori</button>}
    {mobileBuild&&<button type="button" onClick={()=>{setShowArchitectMenu(false);const map=wizardTopRef.current?.querySelector('.gg-architect-map');if(map){map.open=true;map.scrollIntoView({block:'nearest'})}}}>Heile økta</button>}{!mobileBuild&&<button type="button" onClick={()=>{setShowArchitectMenu(false);setWizardStep(0)}}>Endra format</button>}{!isComposite&&<button type="button" onClick={()=>{setShowArchitectMenu(false);setSamspelHelp(true)}}>Samspel {samspel?'· aktiv':''}</button>}{!mobileBuild&&<button type="button" disabled={mobileFlow&&!selected.length} onClick={()=>{setShowArchitectMenu(false);if(mobileFlow)navigateMobileStage(4);else setWizardStep(4)}}>Lagringsval</button>}{mobileFlow&&draftKey&&draftStatus==='saved'&&<><small role="status">Kladd lagra i denne fana.</small><button type="button" disabled={busy} onClick={()=>{setShowArchitectMenu(false);discardDraft()}}>Forkast kladd</button></>}</div>}
   {showArchitectIssues&&createPortal(<div className="gg-architect-issue-backdrop" onClick={()=>setShowArchitectIssues(false)}><section role="dialog" aria-modal="true" aria-label="Kontroller WOD" className="gg-architect-issue-sheet" onClick={e=>e.stopPropagation()}><header><strong>! Kontroller WOD</strong><button type="button" aria-label="Lukk" onClick={()=>setShowArchitectIssues(false)}>×</button></header>{error&&<p>{error}</p>}{samspelProblem&&<button type="button" onClick={()=>{setShowArchitectIssues(false);setSamspelHelp(true)}}>Samspel · {samspelProblem} →</button>}{architectIssues.map(({item,message,part})=><button type="button" key={item.key} onClick={()=>{setShowArchitectIssues(false);setActiveBlockId(part?.id||item.blockId||'a');setEditingSelectedKey(item.key);setWizardStep(3)}}><strong>{part?'Del '+logicalPartLabel(compositeBlocks,part.index)+' · ':''}{item.name}</strong><small>{message} · Rett →</small></button>)}<button type="button" onClick={()=>setShowArchitectIssues(false)}>Tilbake til byggaren</button></section></div>,document.body)}
   {samspelHelp&&<section className="gg-samspel-setup" aria-label="Samspel"><header><strong>Samspel</strong><button type="button" aria-label="Lukk Samspel" onClick={()=>setSamspelHelp(false)}>×</button></header><small>Vel korleis de skal arbeida saman. Berre malar som passar grunnformatet eller roleg kvalitetsarbeid blir viste.</small>
   {samspel?<div><strong>{samspelTemplateName(samspel)}</strong><button type="button" className="text-button" onClick={()=>{setSamspel(null);setParticipation('individual');setCollaboration('solo');setPartnerCount('2');setError('')}}>Fjern Samspel</button></div>:isComposite?<small>Quality & Row og Active Recovery kan veljast i Eigen økt-delar; Engine Swap og Double EMOM i EMOM-delar, Iron Twins i Strength-delar, You Go I Go i AMRAP-delar, og Team Chipper i Chipper-delar. Andre Samspel-malar er førebels sjølvstendige WOD-ar.</small>:<label>Samarbeidsmal<select aria-label="Samarbeidsmal" value="" onChange={e=>{const choice=samspelTemplateChoice(e.target.value,{format,interval:emomEverySeconds,duration:emomTotalSeconds,composite:isComposite});if(!choice)return;if(editingWodId&&!planContext){setEditingWodId(null);setName(n=>n+' · '+choice.name)}setFormat(choice.format);setParticipation('partner');setCollaboration(choice.collaboration);setPartnerCount('2');if(samspelNoncompetitive(choice.config)){setCustomUseSets(false);setLibraryCategory('flow_prep')}setSamspel(samspelChipper(choice.config)?{...choice.config,team_totals_only:true}:choice.config);setError('')}}><option value="">Vel samarbeid</option>{samspelTemplateOptions(format,{composite:isComposite}).map(([id,label])=><option key={id} value={id}>{label}</option>)}</select><small>{planContext?'Endringa gjeld berre denne planøkta.':editingWodId?'Valet opprettar ein kopi; originalen blir ikkje endra.':'Ingen ekstra hovudmeny eller ny timer.'}</small></label>}
   {samspelChipper(samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal utøvarar</strong><DnaChoice label="Tal utøvarar" value={samspel.participant_count} onChange={n=>{setSamspel(v=>({...v,participant_count:n}));setParticipation(n===2?'partner':'team');setPartnerCount(String(n))}} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><small>Doseringa er laget sitt felles mål. Éin jobbar om gongen. De kan dela reps, meter, kaloriar og sekund.</small>{samspelForSave.targets.map((r,i)=><small key={i}>{r.exercise_name} · {r.target_reps||'–'} {chipperUnit(r)} felles</small>)}{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {samspelRelay(samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal utøvarar</strong><DnaChoice label="Tal utøvarar" value={samspel.participant_count} onChange={n=>{setSamspel(v=>({...v,participant_count:n}));setParticipation(n===2?'partner':'team');setPartnerCount(String(n))}} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><small>{samspelRoundInstruction(samspel)}</small>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {samspelRecovery(samspel)&&<div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal utøvarar</strong><DnaChoice label="Tal utøvarar" value={samspel.participant_count} onChange={n=>{setSamspel(v=>({...v,participant_count:n}));setParticipation(n===2?'partner':'team');setPartnerCount(String(n))}} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div>}
   {samspelNoncompetitive(samspel)&&<><label>Felles tidsramme (minutt)<input type="number" inputMode="numeric" min="1" max="180" step="1" value={samspel.duration_seconds/60||''} onChange={e=>setSamspel(v=>({...v,duration_seconds:Number(e.target.value)*60}))}/></label><small>{samspelRoundInstruction(samspel)} {samspelRecovery(samspel)?'Registrer utført, delvis eller ikkje utført per utøvar.':'Registrer kvalitetsstatus per utøvar og faktisk rodd distanse.'}</small>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {samspelPairedEmom(samspel)&&<><small>{samspelRoundInstruction(samspel)} {emomEverySeconds} sek per utøvar · {selected.length&&emomEverySeconds?Math.floor(emomTotalSeconds/(2*emomEverySeconds*selected.length)):0} intervall per øving per utøvar.</small><button type="button" className="text-button" onClick={()=>{setSamspelHelp(false);setWizardStep(1)}}>Endra tidsrammer</button>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {samspelDouble(samspel)&&<><div className="gg-fw-choice-field"><strong>Arbeidsspor</strong><DnaChoice label="Arbeidsspor" value={samspel.switch_rule} onChange={value=>setSamspel(v=>({...v,switch_rule:value}))} options={[{value:'time',label:'Byt kvart intervall'},{value:'fixed',label:'Faste spor'}]}/></div><small>Vel og doser to øvingar: første er spor A, andre spor B. {samspelRoundInstruction(samspel)}</small><button type="button" className="text-button" onClick={()=>{setSamspelHelp(false);setWizardStep(1)}}>Endra tidsrammer</button>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {samspelEmom(samspel)&&<div className="gg-samspel-fields"><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal utøvarar</strong><DnaChoice label="Tal utøvarar" value={samspel.participant_count} onChange={n=>{setSamspel(v=>({...v,participant_count:n}));setParticipation(n===2?'partner':'team');setPartnerCount(String(n))}} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><div className="gg-fw-choice-field"><strong>Maskin</strong><DnaChoice label="Maskin" value={samspel.task} onChange={value=>setSamspel(v=>({...v,task:value}))} options={SAMSPEL_TASKS.map(([value,label])=>({value,label}))}/></div><div className="gg-fw-choice-field"><strong>Maskinresultat</strong><DnaChoice label="Maskinresultat" value={samspel.metric} onChange={value=>setSamspel(v=>({...v,metric:value}))} options={SAMSPEL_METRICS.map(([value,label])=>({value,label}))}/></div><small>Éi maskin · byte kvart EMOM-intervall ({emomEverySeconds} sek). {Math.floor(emomTotalSeconds/Math.max(1,emomEverySeconds))} intervall totalt. Alle skal få like mange maskinintervall.</small><button type="button" className="text-button" onClick={()=>{setSamspelHelp(false);setWizardStep(1)}}>Endra tidsrammer</button>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</div>}
   {samspelStrength(samspel)&&<><small>To utøvarar · éi styrkeøving · {samspelForSave.planned_sets} sett per utøvar. Vel øving og dosering som vanleg. Faktiske vekter og reps blir registrerte kvar for seg.</small>{samspelProblem&&<p role="alert">{samspelProblem}</p>}</>}
   {format!=='AMRAP'&&!samspelChipper(samspel)&&!samspelRelay(samspel)&&!samspelNoncompetitive(samspel)&&!samspelEmom(samspel)&&!samspelPairedEmom(samspel)&&!samspelDouble(samspel)&&!samspelStrength(samspel)&&<small>Andre format brukar dei eksisterande samarbeidsvala. Quality &amp; Row er tilgjengeleg utan AMRAP.</small>}
   {samspel&&!samspelChipper(samspel)&&!samspelRelay(samspel)&&!samspelNoncompetitive(samspel)&&!samspelEmom(samspel)&&!samspelPairedEmom(samspel)&&!samspelDouble(samspel)&&!samspelStrength(samspel)&&<><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal utøvarar</strong><DnaChoice label="Tal utøvarar" value={samspel.participant_count||2} onChange={n=>{setSamspel(v=>{const next=samspelWithCount(v,n);return samspelMixed(next)?n<3?{...samspelWithStations(next,false),erg_slots:1}:samspelWithStations(next,true,Math.min(next.erg_slots??2,n-1)):{...next,erg_slots:Math.min(next.erg_slots??1,n-1)}});setParticipation(n===2?'partner':'team');setPartnerCount(String(n));setCollaboration('parallel')}} options={[2,3,4,5,6,7,8].map(n=>({value:n,label:String(n)}))}/></div><div className="gg-samspel-fields"><div className="gg-fw-choice-field"><strong>Byteregel</strong><DnaChoice label="Byteregel" value={samspel.switch_rule||'round'} onChange={value=>setSamspel(v=>samspelWithSwitch(v,value,v.switch_seconds||60))} options={[{value:'round',label:'Fullført runde'},{value:'time',label:'Fast tidsintervall'},{value:'manual',label:'Manuelt rollebyte'}]}/></div>{samspel.switch_rule==='time'&&<label>Byte kvart (sekund)<input type="number" inputMode="numeric" min="15" max="600" step="1" value={samspel.switch_seconds??''} onChange={e=>setSamspel(v=>({...v,switch_seconds:e.target.value===''?'':Number(e.target.value)}))}/></label>}{!samspelMixed(samspel)&&<><div className="gg-fw-choice-field"><strong>Kondisjonsspor</strong><DnaChoice label="Kondisjonsspor" value={samspel.task} onChange={value=>setSamspel(v=>({...v,task:value}))} options={SAMSPEL_TASKS.map(([value,label])=>({value,label}))}/></div><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Samtidige kondisjonsspor</strong><DnaChoice label="Samtidige kondisjonsspor" value={samspel.erg_slots??1} onChange={n=>setSamspel(v=>({...v,version:2,participant_count:v.participant_count||2,erg_slots:n}))} options={Array.from({length:(samspel.participant_count||2)-1},(_,i)=>({value:i+1,label:String(i+1)}))}/></div><label>Tilgjengelege maskiner (same type)<input type="number" min="1" max="30" step="1" inputMode="numeric" value={samspel.available_ergs??''} placeholder="Oppgi ved fleire spor" onChange={e=>setSamspel(v=>({...v,version:2,participant_count:v.participant_count||2,available_ergs:e.target.value===''?null:Number(e.target.value)}))}/></label><div className="gg-fw-choice-field"><strong>Felles resultat</strong><DnaChoice label="Felles resultat" value={samspel.metric} onChange={value=>setSamspel(v=>({...v,metric:value}))} options={SAMSPEL_METRICS.map(([value,label])=>({value,label}))}/></div></>}</div><label><input type="checkbox" checked={samspelMixed(samspel)} disabled={(samspel.participant_count||2)<3} onChange={e=>setSamspel(v=>samspelWithStations(v,e.target.checked))}/> Separate arbeidsstasjonar (minst 3 utøvarar)</label>{samspelMixed(samspel)&&<div className="gg-samspel-fields"><div className="gg-fw-choice-field gg-fw-count-choice"><strong>Tal stasjonar</strong><DnaChoice label="Tal stasjonar" value={samspel.erg_slots} onChange={n=>{if(n!==samspel.erg_slots)setSamspel(v=>samspelWithStations(v,true,n))}} options={Array.from({length:samspel.participant_count-2},(_,i)=>({value:i+2,label:String(i+2)}))}/></div>{samspelStationRows(samspel).map(row=><fieldset key={row.slot} style={{minWidth:0}}><legend>Stasjon {row.slot}</legend><div className="gg-fw-choice-field"><strong>Arbeidsoppgåve</strong><DnaChoice label="Arbeidsoppgåve" value={row.task} onChange={task=>setSamspel(v=>({...v,station_tasks:v.station_tasks.map((s,i)=>i===row.slot-1&&s.task!==task?{task,metric:task==='strength'?'reps':'distance'}:s)}))} options={SAMSPEL_STATION_TASKS.map(([value,label])=>({value,label}))}/></div>{row.task==='strength'?<><label>Øving<select value={row.exercise_id||''} onChange={e=>{const ex=exercises.find(x=>x.id===e.target.value);setSamspel(v=>({...v,station_tasks:v.station_tasks.map((s,i)=>i===row.slot-1?{...s,exercise_id:ex?.id||'',exercise_name:ex?.name||'',equipment:ex?.equipment||''}:s)}))}}><option value="">Vel øving</option>{exercises.filter(x=>x.id&&!x.is_rehab&&!x.is_complex&&x.equipment).map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>Dosering (reps, sett, kg og pause)<input value={row.instruction||''} placeholder="5 reps · 40 kg · pause ved behov" onChange={e=>setSamspel(v=>({...v,station_tasks:v.station_tasks.map((s,i)=>i===row.slot-1?{...s,instruction:e.target.value}:s)}))}/></label><small>{row.equipment||'Vel øving med utstyr'} · samla utførte reps</small></>:<div className="gg-fw-choice-field"><strong>Måleeining</strong><DnaChoice label="Måleeining" value={row.metric} onChange={metric=>setSamspel(v=>({...v,station_tasks:v.station_tasks.map((s,i)=>i===row.slot-1?{...s,metric}:s)}))} options={SAMSPEL_METRICS.map(([value,label])=>({value,label}))}/></div>}</fieldset>)}{samspelStationCapacityKeys(samspel).map(([id,label])=><label key={id}>Tilgjengeleg · {label}<input type="number" min="1" max="30" step="1" inputMode="numeric" value={samspel.station_capacity?.[id]??''} onChange={e=>setSamspel(v=>({...v,station_capacity:{...v.station_capacity,[id]:e.target.value===''?null:Number(e.target.value)}}))}/></label>)}</div>}<label><input type="checkbox" checked={!!samspel.individual_scores} onChange={e=>setSamspel(v=>({...v,individual_scores:e.target.checked}))}/> Registrer òg resultat per utøvar</label><small>Utøvarresultat er lokale plassnummer i lagøkta, ikkje personlege rekordar.</small><small>AMRAP-spor: øvingane i byggaren. {samspelRoundInstruction(samspel)} Resultat: rundar + ekstra reps {samspelMixed(samspel)?'og separate stasjonsresultat':'og '+(samspel.metric==='distance'?'meter':'kaloriar')}.</small><small>Kondisjonsoppgåva skal ikkje leggjast inn som eit ekstra AMRAP-drag. Separate stasjonar vert aldri summerte.</small>{samspelProblem&&<p className="gg-architect-error" role="alert">! {samspelProblem}</p>}</>}
  </section>}
   {!mobileFlow&&!warmupBlocks.length&&<div className="gg-warmup-compact"><button type="button" className="text-button" onClick={()=>{setWarmupInfo(null);setWarmupPicker(true)}}><Plus size={15}/> Legg til oppvarming</button></div>}
   {warmupPicker&&createPortal(<div className="gg-architect-issue-backdrop" onClick={()=>setWarmupPicker(false)}><section role="dialog" aria-modal="true" aria-label="Vel lagra oppvarming" className="gg-architect-issue-sheet gg-compact-settings" onClick={e=>e.stopPropagation()}><header><strong>Vel oppvarming</strong><button type="button" aria-label="Lukk" onClick={()=>setWarmupPicker(false)}>×</button></header>{!savedWarmups.length&&<p>Ingen lagra oppvarmings-WOD-ar tilgjengelege.</p>}{savedWarmups.map(w=><div key={w.id} className="gg-warmup-choice"><div><button type="button" aria-label={w.name} onClick={()=>attachSavedWarmup(w)}><strong>{w.name}</strong><small>{w.duration_minutes||'–'} min · {getWodSchemaItems(w.timer_settings?.workout_schema||{}).length} øvingar</small></button><button type="button" aria-label={'Info om '+w.name} aria-expanded={warmupInfo===w.id} onClick={()=>setWarmupInfo(warmupInfo===w.id?null:w.id)}><Info size={17}/></button></div>{warmupInfo===w.id&&<ul>{sortWodItems(getWodSchemaItems(w.timer_settings?.workout_schema||{})).map((item,i)=><li key={i}>{item.exercise_name||item.name||'Pause'}{item.reps?' · '+item.reps+' reps':''}{item.work_seconds?' · '+item.work_seconds+' s':''}</li>)}</ul>}</div>)}</section></div>,document.body)}
   {(!mobileFlow||mobileFlow&&mobileStage===4&&isComposite)&&partNavigation}
   {partAddPicker&&createPortal(<div className="gg-architect-issue-backdrop" onClick={()=>setPartAddPicker(false)}><section role="dialog" aria-modal="true" aria-label="Legg til del" className="gg-architect-issue-sheet gg-compact-settings" onClick={e=>e.stopPropagation()}><header><strong>Legg til del</strong><button type="button" aria-label="Lukk" onClick={()=>setPartAddPicker(false)}>×</button></header>{!mobileFlow&&<div className="gg-direct-choices" role="group" aria-label="Nytt format">{[...new Set(['Teknikkøving',...allFormats])].map(f=><button type="button" key={f} onClick={()=>addMainPart(f,null)}>{f==='Strength'?'Styrke':f}</button>)}</div>}<label>Hent WOD frå biblioteket<select value="" onChange={e=>{const w=libraryWods.find(w=>w.id===e.target.value);if(w)addMainPart(null,w)}}><option value="">Vel eksisterande WOD</option>{['benchmark','ordinary'].map(group=><optgroup key={group} label={group==='benchmark'?'Benchmark-WOD':'Andre WOD-ar'}>{libraryWods.filter(w=>!w.is_archived&&w.id!==editingWodId&&w.category!=='warmup'&&w.timer_settings?.workout_schema?.library_category!=='warmup'&&COMPOSITE_BLOCK_FORMATS.includes(isEmomFormat(w.format)?'EMOM':w.format)&&((w.timer_settings?.workout_schema?.library_category||w.category)==='benchmark')===(group==='benchmark')).sort((a,b)=>a.name.localeCompare(b.name,'nn')).map(w=><option key={w.id} value={w.id}>{w.name} · {w.format}</option>)}</optgroup>)}</select></label></section></div>,document.body)}
    {quickBlock&&createPortal(<div className="gg-architect-issue-backdrop" onClick={()=>setPartSettings(null)}><section role="dialog" aria-modal="true" aria-label="Format og tid for øktdelen" className="gg-architect-issue-sheet gg-compact-settings gg-klar-part-sheet" onClick={e=>e.stopPropagation()}><header><strong>Del {logicalPartLabel(compositeBlocks,compositeBlocks.findIndex(b=>b.id===quickBlock.id))}</strong><button type="button" aria-label="Lukk" onClick={()=>setPartSettings(null)}>×</button></header>{quickBlock.warmup_group&&warmupBlocks.length>1&&<label>Tidsoppsett<select aria-label="Tidsoppsett i Del 0" value={quickBlock.id} onChange={e=>setPartSettings(e.target.value)}>{warmupBlocks.map(b=><option key={b.id} value={b.id}>{b.title||b.format}</option>)}</select></label>}{mobileFlow?<details key={quickBlock.id} open={!quickBlock.format||undefined} className="gg-row-more"><summary>Format · {quickBlock.format||'Vel format'}</summary><div className="gg-studio-v2">{renderPartFormats(quickBlock)}</div></details>:<label>Format<select value={isEmomFormat(quickBlock.format)?'EMOM':quickBlock.format} onChange={e=>changePartFormat(quickBlock,e.target.value)}><option value="" disabled>Vel format</option>{COMPOSITE_BLOCK_FORMATS.filter(f=>!/^E\d+(?:\.\d+)?MOM$/.test(f)).map(f=><option key={f} value={f}>{f}</option>)}</select></label>}
   {!quickBlock.warmup_group&&compositeBlocks.filter(b=>!b.warmup_group).length>1&&<details className="gg-klar-part-actions"><summary>Flytt, kopier eller fjern del</summary><div className="gg-direct-choices"><button type="button" disabled={compositeBlocks.length>=8||!quickBlock.format} onClick={()=>{duplicatePart(quickBlock);setPartSettings(null);setEditingSelectedKey(null);setWizardStep(2)}}>Kopier del</button><button type="button" disabled={compositeBlocks.find(b=>!b.warmup_group)?.id===quickBlock.id} onClick={()=>moveMainPart(quickBlock,-1)}><ArrowUp size={15}/> Flytt fram</button><button type="button" disabled={compositeBlocks.filter(b=>!b.warmup_group).at(-1)?.id===quickBlock.id} onClick={()=>moveMainPart(quickBlock,1)}><ArrowDown size={15}/> Flytt bak</button><button type="button" className="text-button" onClick={()=>removeMainPart(quickBlock)}><Trash2 size={15}/> Fjern treningsdel</button></div></details>}
    {quickBlock.id===compositeBlocks[0]?.id&&(canSharedCap||compositeBlocks[0]?.shared_cap_seconds)&&<section className="wod-help"><label><input type="checkbox" checked={!!compositeBlocks[0]?.shared_cap_seconds} onChange={e=>setSharedCap(e.target.checked?25:0)}/> Felles tidsramme · Buy-in + AMRAP</label>{sharedCap>0&&<><WodTimeDial label="Felles time cap (min)" value={sharedCap/60} onChange={setSharedCap} maximum={180}/><small>AMRAP får resttida automatisk. Ingen pause mellom delane.</small></>}</section>}
    {sharedCap>0?<small>{quickBlock.id===compositeBlocks[0]?.id?'Buy-in · innan felles tidsgrense':'AMRAP · resttid etter buy-in'}</small>:isEmomFormat(quickBlock.format)?<><PartIntervalCount key={quickBlock.id} block={quickBlock} onChange={updateQuickBlock}/><WodPartTiming block={quickBlock} section="total" onChange={updateQuickBlock}/></>:quickBlock.format&&!(COMPOSITE_INTERVAL_FORMATS.includes(quickBlock.format)||quickBlock.format==='Stasjonssirkel')&&<WodTimeDial label={['For Time','Chipper'].includes(quickBlock.format)?'Tidsgrense':'Øktlengd'} value={quickBlock.minutes??''} onChange={v=>changeInlineMinutes(quickBlock,v)} maximum={180}/>}
   {quickBlock.format==='For Time'&&<label>Rundar (valfritt)<input type="number" min="1" max="100" value={quickBlock.rounds??''} onChange={e=>updateQuickBlock({rounds:e.target.value})}/></label>}
   {quickBlock.format&&<details className="gg-row-more"><summary>Gjennomføring, resultat og instruksjon</summary><PartBasics block={quickBlock} onChange={patch=>{updateQuickBlock(patch);setError('')}}/><label>Instruksjon til delen<textarea rows="2" maxLength={800} value={quickBlock.instruction||''} onChange={e=>updateQuickBlock({instruction:e.target.value})}/></label></details>}
   {isEmomFormat(quickBlock.format)&&<>{!quickBlock.samspel&&!quickBlock.session_timer_settings&&<EmomLayoutChoice value={quickBlock.emomLayout||'legacy'} onChange={v=>updateQuickBlock({emomLayout:v})} requireConfirmation={!!editingWodId||!!quickBlock.session_preserve_items||selected.some(x=>x.blockId===quickBlock.id&&String(x.minuteSlot||'').trim())} legacyLabel={quickBlock.session_preserve_items?'Eksisterande rotasjon eller manuelle intervall':'Eksisterande oppsett · normalt alle øvingane'}/>}<WodPartTiming block={quickBlock} section="every" onChange={updateQuickBlock}/></>}
   {quickBlock.format==='Death By'&&<DeathByPartFields block={quickBlock} onChange={updateQuickBlock}/>}
   {(COMPOSITE_INTERVAL_FORMATS.includes(quickBlock.format)||quickBlock.format==='Stasjonssirkel')&&<WodPartTiming block={quickBlock} onChange={updateQuickBlock}/>} 
   <button type="button" className="secondary-button" onClick={()=>{setActiveBlockId(quickBlock.id);setEditingSelectedKey(null);setWizardStep(3);setPartSettings(null);setTimeout(()=>{const el=wizardTopRef.current?.querySelector('.gg-composite-block');if(el){el.open=true;el.scrollIntoView({block:'start'})}},0)}}>Avanserte delinnstillingar</button><button type="button" className="primary-button" disabled={!!quickBlockTimingIssue} onClick={()=>{setActiveBlockId(quickBlock.id);setEditingSelectedKey(null);if(!mobileFlow||![1,2,3,5].includes(wizardStep))setWizardStep(2);setPartSettings(null)}}>Ferdig</button></section></div>,document.body)}

   {!mobileFlow&&<div className="gg-architect-levels" role="group" aria-label="Vis doseringsnivå">{[['rx','RX'],['scaled','Scaled'],['foundation','Foundation']].map(([id,label])=><button type="button" key={id} aria-pressed={overviewLevel===id} onClick={()=>setOverviewLevel(id)}>{label}</button>)}</div>}
   {officeMode&&<WarmupGuide schema={{library_category:libraryCategory,composite_blocks:isComposite?compositeBlocks:[]}} items={selected}/>}
   <details className="gg-architect-map"><summary>Heile økta · {logicalParts.length} delar</summary>{logicalParts.map(p=><section key={p.id} className={'gg-arch-tone-'+p.tone}><button type="button" className="gg-architect-part-head" onClick={()=>{setActiveBlockId(p.id);setWizardStep(3);setEditingSelectedKey(null)}}><b>{p.partLabel} · {p.warmup_group?p.title:p.format||p.title}</b><small>{p.label} · {p.time} · {p.reporting==='done'?'Berre utført':p.reporting==='score'?'Hovudresultat':'Settvis'}</small></button>{p.group.map(ex=><button type="button" key={ex.key} className={'gg-architect-map-row'+(issueFor(ex)?' has-issue':'')} onClick={()=>{setActiveBlockId(ex.blockId||p.id);setDoseLevelByKey(rows=>({...rows,[ex.key]:overviewLevel}));setEditingSelectedKey(ex.key);setWizardStep(3)}}><strong>{ex.name}</strong><span>{issueFor(ex)||doseSummary(ex,overviewLevel)}</span></button>)}</section>)}</details>
  </section>}
  {error&&<div className="auth-error gg-builder-error" role="alert"><span>{error}</span>{isComposite&&<button type="button" className="text-button" onClick={()=>{setPartSettings(activeArchitectPart?.id);setError('')}}>Rett oppsett</button>}</div>}{notice&&<div className="auth-message gg-builder-notice" role="status">{notice}<button type="button" aria-label="Lukk melding" onClick={()=>setNotice('')}>×</button></div>}
  {assignedClientId&&<div className="pt-wod-mode-switch"><button type="button" className={builderMode==='library'?'selected':''} onClick={()=>setBuilderMode('library')}>Finn WOD i biblioteket</button><button type="button" className={builderMode==='build'?'selected':''} onClick={()=>setBuilderMode('build')}>Bygg ny WOD</button></div>}
  {assignedClientId&&builderMode==='library'?<section className="pt-wod-library-panel"><div className="engine-section-title"><div><h4>Vel frå WOD-biblioteket</h4><p>Bruk same publiserte WOD på fleire kundar utan å laga kopiar.</p></div><span>{libraryWods.length} WOD-ar</span></div><div className="wod-search"><Search size={16}/><input value={librarySearch} onChange={e=>setLibrarySearch(e.target.value)} placeholder="Søk etter namn eller format …"/></div><div className="pt-wod-library-list">{libraryWods.filter(w=>(w.name+' '+w.format).toLowerCase().includes(librarySearch.toLowerCase())).map(w=><button type="button" key={w.id} className={selectedLibraryWod===w.id?'selected':''} onClick={()=>setSelectedLibraryWod(w.id)}><span><strong>{w.name}</strong><small>{w.format} · {w.duration_minutes||'–'} min · {w.movements?.split('\n').filter(Boolean).length||0} øvingar</small></span><span className="gg-pt-library-choice">{selectedLibraryWod===w.id?'✓':'Vel'}</span></button>)}</div><small role="status">{selectedLibraryWod?'Vald: '+(libraryWods.find(w=>w.id===selectedLibraryWod)?.name||'WOD'):'Vel ei økt frå lista før du tildeler.'}</small><button type="button" className="primary-button" disabled={!selectedLibraryWod||busy} onClick={assignLibraryWod}><Plus size={15}/>{busy?'Tildeler …':'Tildel vald WOD til kunden'}</button></section>:<div className="pt-wod-builder-form">
  {(!mobileFlow&&wizardStep===0)&&<section className="gg-format-wizard" aria-label="Vel WOD-format">
   <div className="gg-wizard-intro"><h2>{mobileFlow?"Oppsett":"Vel øktformat"}</h2></div>
   {!mobileFlow&&editWodId&&selected.length>0&&<div className="gg-wizard-intro"><strong>{name} · {format}</strong><small>Det lagra formatet, øvingane og doseringa er lasta inn.</small><button type="button" className="primary-button" onClick={()=>chooseFormat(format)}>Behald {format} · vidare</button></div>}
   {<><div className="gg-featured-formats">{[...featuredFormats].sort((a,b)=>Number(b.name===COMPOSITE_FORMAT)-Number(a.name===COMPOSITE_FORMAT)).map(item=><button type="button" key={item.name} onClick={()=>chooseFormat(item.name)}><span className="gg-format-icon" aria-hidden="true">{formatIcons[item.name]||'◷'}</span><strong>{item.name==='E1MOM'?'EMOM':item.name==='Strength'?'Styrke':item.name}</strong><small>{item.description}</small></button>)}</div>
   <details className="gg-other-formats"><summary>Fleire WOD-format</summary><div>{otherFormats.map(item=><button type="button" key={item} onClick={()=>chooseFormat(item)}>{item}</button>)}</div><small>Couplet og Triplet er spesialoppsett. Dei kan gjennomførast både på tid og som AMRAP.</small></details>
   <p className="gg-wizard-subtle">Scoring blir automatisk tilpassa det valde formatet. Du kan gå tilbake og endra format seinare.</p></>}
  </section>}
  {(!mobileFlow&&(wizardStep===1||wizardStep===2))&&<section className="wod-engine-setup gg-participation-section gg-compact-participation" aria-label="Gjennomføring">
    <div className="engine-section-title"><h4>{mobileFlow?"Kven skal gjennomføra?":"Gjennomføring"}</h4></div>
    {samspel?<div><small>Samspel · {samspel.participant_count||2} utøvarar · parallelt arbeid</small><button type="button" className="text-button" onClick={()=>setSamspelHelp(true)}>Endra Samspel</button></div>:<><div className="gg-participation-choices" role="group" aria-label="Gjennomføringsform">
      {PARTICIPATION_MODES.map(item=><button type="button" key={item.value} aria-pressed={participation===item.value} className={participation===item.value?'selected':''} onClick={()=>{setParticipation(item.value);setCollaboration(item.value==='individual'?'solo':isTimed||format==='Chipper'&&item.value==='partner'?'synchronized':'free_split');setPartnerCount(item.value==='partner'?'2':'3')}}><span aria-hidden="true">{item.value==='individual'?<User size={18}/>:<Users size={18}/>}</span> {item.label}</button>)}
    </div></>}
    <div className="wod-engine-fields">
      {!samspel&&participation!=='individual'&&<label>Samarbeidsform<select value={collaboration} onChange={e=>{const value=e.target.value;if(isTimed&&value==='you_go_i_go'){const choice=samspelTemplateChoice('paired_emom',{format:'EMOM',interval:emomEverySeconds,duration:emomTotalSeconds});if(editingWodId&&!planContext){setEditingWodId(null);setName(n=>n+' · '+choice.name)}setFormat('EMOM');setParticipation('partner');setPartnerCount('2');setSamspel(choice.config);setSamspelHelp(true)}setCollaboration(value)}}>{COLLABORATION_MODES.filter(x=>x.value!=='solo'&&(!isTimed||x.value==='synchronized'||participation==='partner'&&x.value==='you_go_i_go')).map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>}
      {!samspel&&participation==='team'&&<label>Tal utøvarar<input type="number" min="3" max="30" value={partnerCount} onChange={e=>setPartnerCount(e.target.value)}/></label>}
      <div className="wod-auto-score" role="status"><span>Scoring blir valt automatisk etter format</span><strong>{samspelChipper(samspel)?'Felles øvingsmål, individuelle reps og tid':samspelRelay(samspel)?'Individuelle rundar og ekstra reps':samspelRecovery(samspel)?'Individuell gjennomføringsstatus':samspelPairedEmom(samspel)?'Faktiske intervall og reps per utøvar':samspelDouble(samspel)?'Individuelle fullførte intervall per spor':samspelStrength(samspel)?'Individuelle styrkesett, reps, kg og RIR':samspelQuality(samspel)?'Kvalitetsstatus + rodd distanse':samspelEmom(samspel)?'Individuelle EMOM-intervall + maskinresultat':samspel?'Rundar + reps og '+(samspelMixed(samspel)?'stasjonsresultat':samspel.metric==='distance'?'meter':'kaloriar'):automaticScoreLabel}</strong></div>
    </div>
    {mobileFlow&&!samspel&&studioWorkOptions.length>0&&<div className="gg-studio-samspel-options" role="group" aria-label="Formattilpassa samspel"><details><summary>Avansert samarbeid</summary>{studioWorkOptions.map(([id,label])=><button type="button" key={id} onClick={()=>selectStudioTemplate(id)}>{label}<ChevronRight size={16} aria-hidden="true"/></button>)}</details></div>}
    {!mobileFlow&&<p className="wod-help">Gruppetime er ikkje det same som lagøkt. Ein gruppetime kan godt ha individuell scoring.</p>}{mobileFlow&&participation!=='individual'&&<button type="button" className="text-button" onClick={()=>setSamspelHelp(v=>!v)}>Samspel · fleire samarbeidsmåtar</button>}
  </section>}
  {!mobileFlow&&wizardStep===0&&<details className="engine-section"><summary>ZÜNDUNG · {isComposite&&wizardStep!==0?'Legg til / byt Del 0':'Ferdige oppvarmingsmalar'}</summary><div className="engine-fields"><label>Oppvarming<select aria-label="Oppvarming" value={zuendungId} onChange={e=>setZuendungId(e.target.value)}>{ZUENDUNG_PRESETS.map(p=><option key={p.id} value={p.id}>{p.name} · {p.focus}</option>)}</select></label><label>Gjennomføring<select aria-label="Gjennomføring av oppvarming" value={zuendungMode} onChange={e=>setZuendungMode(e.target.value)}><option value="individual">Individuell</option><option value="partner">Samspel · to</option></select></label></div><small>Tre underdelar i den same timeren. Ingen konkurranseskår. Kontroller oppsett og utstyr før lagring.</small><button type="button" className="secondary-button" disabled={loading} onClick={()=>loadZuendung(isComposite&&wizardStep!==0)}>{isComposite&&wizardStep!==0?'Legg til Del 0':'Last oppvarmings-WOD'}</button></details>}

  {!mobileFlow&&wizardStep===0&&!editWodId&&<div className="wod-studio-tools"><button type="button" className="primary-button" onClick={()=>{randomWod();setWizardStep(2)}}><Dices size={17}/> Generer tilfeldig WOD</button><button type="button" className="secondary-button" onClick={reset}><Trash2 size={15}/> Forkast økt</button></div>}
  <div className="wod-builder-layout">
   {wizardStep===2&&!mobileFlow&&<aside className="wod-setup-summary"><div className="wod-setup-summary-kicker">WOD-OPPSETT</div><h4>{name||'Namlaus WOD'}</h4><div className="wod-setup-summary-row"><span>Format</span><strong>{format}</strong></div><div className="wod-setup-summary-row"><span>Tidsramme</span><strong>{isComposite?Math.round(compositeTotalSeconds(compositeBlocksWithItems)/60)+' min':isAmrap?(timeCap?timeCap+' min':'Open AMRAP'):isForTime?(timeCap?timeCap+' min':'Fri tid'):isElapsedFormat?'Medgått tid':isInterval&&intervalPlan?clockLabel(intervalPlan.totalSeconds)+' min:sek':minutes+' min'}</strong></div><div className="wod-setup-summary-row"><span>Intensitet</span><strong>{intensity==='1'?'Kontrollert':intensity==='3'?'Høg':'Utfordrande'}</strong></div><div className="wod-setup-summary-hint">Oppsettet er klart. Vel øvingar i biblioteket og legg dei til i ønskt rekkjefølgje.</div></aside>}
   {libraryOpen&&createPortal(<section className={"engine-section wod-library wod-library-portal gg-compact-picker gg-sketch-picker"+(mobileFlow?" gg-sixstep-library":"")} aria-label="Vel øvingar til WOD"><div className="wod-library-fullscreen-head">
     <div className="gg-chooser-title">
      <button type="button" aria-label="Tilbake til WOD-byggjaren" onClick={()=>{setReplaceKey(null);setLibraryOpen(false)}}><ArrowLeft size={21}/></button>
      <strong>{replaceKey?'Byt øving':'Vel øvingar'}</strong>
      <button type="button" aria-label="Lukk øvingsveljaren" onClick={()=>{setReplaceKey(null);setLibraryOpen(false)}}><X size={20}/></button>
     </div>
     <button type="button" className="wod-library-ok-top" disabled={!selected.length} onClick={()=>{if(replaceKey){setReplaceKey(null);setLibraryOpen(false);return}setLibraryOpen(false);setWizardStep(mobileFlow?2:3);setMobileTimeOpen(true)}}>
      {replaceKey?'Avbryt byte':<>Ferdig · {shownItems.length} valde <CheckCircle2 size={19} aria-hidden="true"/></>}
     </button>
    </div>
    <div className="gg-picker-part-context">
     <strong>{isComposite?activePartLabel:'Del A'} · {isComposite?activePartName:format}</strong>
     <span>{shownItems.length} valde</span>
     {activeLogicalPart?.warmup_group&&warmupBlocks.length>1&&<label>Øvinga skal liggja i<select aria-label="Arbeidsbolk i Del 0" value={targetBlockId} onChange={e=>{setActiveBlockId(e.target.value);setPickerFeedback(null)}}>{warmupBlocks.map(block=><option key={block.id} value={block.id}>{block.title||block.format}</option>)}</select></label>}</div>
    {pickerFeedback&&<div className="gg-picker-feedback" role="status" aria-live="polite"><CheckCircle2 size={17} aria-hidden="true"/><div><strong>{pickerFeedback.name}</strong> {pickerFeedback.removed?'fjerna':'lagt til'}{pickerFeedback.count>1?` · ${pickerFeedback.count} valde`:''}</div>
    {structuralUndo?.after===selected&&<button type="button" aria-label="Angra siste val" onClick={()=>{undoStructuralEdit();setError('');setPickerFeedback(null);lastPick.current=null}}>Angra</button>}</div>}{error&&<div className="auth-error" role="alert">{error}</div>}<div className="engine-section-title"><h4>Øvingsbibliotek</h4><span>{filtered.length} øvingar</span></div>
    <CompactExerciseControls query={search} onQuery={setSearch} equipment={equipmentFilter} onEquipment={setEquipmentFilter} view={pickerView} onView={v=>{setPickerView(v);if(v==='recent')setPickerRecent(readPickerRecent(inventoryOwner))}} filterOpen={openFilter==='compact'} onFilter={()=>setOpenFilter(v=>v==='compact'?'':'compact')} filterActive={category!=='Alle'||movementFilter!=='all'||area!=='Alle område'} onReset={()=>{setCategory('Alle');setMovementFilter('all');setEquipmentFilter('all');setArea('Alle område');setSearch('');setPickerView('all');setOpenFilter('')}}>
      <div className="wod-filter-panel"><div className="wod-movement-filter">{[{value:'all',label:'Alle'},{value:'squat',label:'Bein'},{value:'hinge',label:'Hoftehinge'},{value:'push',label:'Press'},{value:'pull',label:'Trekk'},{value:'core',label:'Kjerne'},{value:'conditioning',label:'Kondisjon'},{value:'overhead',label:'Overhead'}].map(x=><button type="button" key={x.value} aria-pressed={movementFilter===x.value} className={movementFilter===x.value?'selected':''} onClick={()=>{setMovementFilter(x.value);setOpenFilter('')}}>{x.label}</button>)}</div><details><summary>Kategori og kroppsområde</summary><div className="wod-category-filter">{categories.map(x=><button type="button" key={x} className={category===x?'selected':''} onClick={()=>{setCategory(x);if(x==='Rehab')setArea('Alle område')}}>{x}</button>)}</div><div className="wod-area-filter">{areas.map(x=><button type="button" key={x} className={area===x?'selected':''} onClick={()=>setArea(x)}>{x}</button>)}</div></details></div>
    </CompactExerciseControls>
    <div className="gg-chooser-help">
     <span><Info size={15} aria-hidden="true"/> Teknikk og musklar</span>
     {!replaceKey&&<button type="button" title="Legg inn ein tidsstyrt pause mellom øvingar" onClick={addPause}><Plus size={15}/> Legg til pause</button>}
    </div>
    {loading?<div className="training-state"><LoaderCircle className="spin"/> Hentar øvingar …</div>:filtered.length?<div className="wod-exercise-grid">{filtered.map(ex=>{const matches=shownItems.filter(x=>(!isComposite||x.blockId===targetBlockId)&&(ex.id?x.id===ex.id:x.name===ex.name))
    const pickedCount=matches.length;return <article className={"wod-exercise-card wod-category-"+categoryTone(ex.category)+(pickedCount?' is-picked':'')} key={ex.id||ex.name}><div className="wod-exercise-info"><div className="wod-exercise-card-top"><span className={"wod-stimulus-tag stimulus-"+categoryTone(ex.category)}>{ex.stimulus||ex.category||'Functional Fitness'}</span>{pickedCount>0&&<span className="wod-picked-count">✓ Vald {pickedCount} {pickedCount===1?'gong':'gonger'}{!replaceKey&&" · Namn for å endra, + for fleire"}</span>}</div><button type="button" className="gg-picker-name" onPointerDown={preservePickerSearchFocus} onMouseDown={preservePickerSearchFocus} onClick={()=>pickExercise(ex)} aria-label={(pickedCount&&!replaceKey?'Rediger ':'Vel øving: ')+ex.name}><ExerciseMark exercise={ex}/><span className="gg-exercise-title">{ex.name}</span></button>
       <WodPickerInfo exercise={ex} owner={inventoryOwner} favorite={pickerFavorites.includes(ex.name)} setFavorites={setPickerFavorites}/>
      </div>
     {pickedCount>0&&!replaceKey&&<div className="gg-pick-count">
       <span>Tal i denne delen</span>
       <button type="button" aria-label={'Fjern siste '+ex.name+' i denne delen'} onPointerDown={preservePickerSearchFocus} onMouseDown={preservePickerSearchFocus} onClick={()=>removePickerEntry(matches)}>−</button>
       <b>{pickedCount}</b>
     </div>}
     <button className="wod-add-button" type="button" onPointerDown={preservePickerSearchFocus} onMouseDown={preservePickerSearchFocus} onClick={()=>pickExercise(ex,true)} aria-label={replaceKey?'Byt til '+ex.name:pickedCount?`Legg til ${ex.name} på nytt. Vald ${pickedCount} gonger.`:`Legg til ${ex.name} i WOD`} title={replaceKey?'Byt øving':pickedCount?'Legg til igjen':'Legg til øving i WOD'}>{replaceKey?<RefreshCw size={18} aria-hidden="true"/>:<Plus size={20} aria-hidden="true"/>}</button></article>})}</div>:<div className="empty-state">Ingen øvingar treff søket.</div>}
   </section>,document.body)}
   <aside className="engine-section wod-composer">
    <div className="engine-section-title" hidden={mobileFlow&&mobileSetup}><h4>{wizardStep===0?'Vel format':wizardStep===1?'Format og tid':wizardStep===2?'Vel øvingar':wizardStep===3?'Dosering':'Gjennomgang og lagring'}</h4><span>{isInterval?selected.length+'/'+intervalExerciseCount+' øvingar':selected.length+' øvingar'}</span></div>
    <form id={builderFormId} className="admin-create-form" onSubmit={e=>{if(mobileFlow)e.preventDefault();else save(e)}}>
     {wizardStep===1&&!mobileFlow&&<div className="gg-wizard-intro gg-time-intro"><span className="wod-classic-kicker">TIDSOPPSETT · {format}</span><h2>Still inn økta</h2><p>Vel tid eller skriv inn eit tal.</p></div>}
     {wizardStep===4&&<section className="gg-review-before"><div className="gg-wizard-intro"><span className="wod-classic-kicker">SISTE STEG</span><h2>{mobileFlow?"Gjennomgang før lagring":"Sjå over og lagre"}</h2>{!mobileFlow&&<p>Kontroller WOD-en, flytt øvingar eller gå rett tilbake til dosering.</p>}</div><div className="gg-review-name"><FloatingLabelInput label="WOD-namn" value={name} onChange={e=>setName(e.target.value)} required maxLength={120} placeholderText="Gi økta eit namn"/><button type="button" className="secondary-button" onClick={()=>setName(suggestUniqueWodName())}>Foreslå namn</button></div><p className="gg-review-context">{format} · {isStationCircuit?`${stationCount} stasjonar, ${stationRounds} rundar`:isAmrap?`${timeCap||'–'} minutt`:isTimed?`${minutes} minutt`:isForTime?timeCap?`${timeCap} min tidsgrense`:'Utan tidsgrense':'Etter øvingsoppsettet'} · {selected.length} øvingar{isTimed&&!samspel&&emomLayoutSummary(emomLayout)?' · '+emomLayoutSummary(emomLayout):''}</p>{personalBuilder&&!assignedClientId&&!planContext&&participation==='individual'&&<OwnWodRecoveryReview items={selected}/>}{mobileFlow?<section className="gg-sixstep-review" aria-label="Gjennomgang av WOD">
      <div className="gg-review-level-picker" role="group" aria-label="Vis doseringsnivå">
       {['RX','Scaled','Foundation'].map(label=><button type="button" key={label} aria-pressed={overviewLevel===label.toLowerCase()} onClick={()=>setOverviewLevel(label.toLowerCase())}>{label}</button>)}
      </div>{!selected.length&&<p className="gg-preview-empty">Kladd · ingen øvingar enno. <button type="button" className="text-button" onClick={()=>navigateMobileStage(2)}>Legg til øvingar</button></p>}{!isComposite&&participation!=='individual'&&<small>{collaboration==='synchronized'?'Saman':participation==='partner'?'Partner':'Lag'}</small>}<div className="gg-review-health" role="status"><strong>{architectIssues.length||samspelProblem?'Kontroller før lagring':'Klar til gjennomgang'}</strong><small>{architectIssues.length?architectIssues.length+' doseringspunkt må kontrollerast.':'Kontroller tid, øvingar og alle doseringsnivå.'}</small>{(architectIssues.length>0||samspelProblem)&&<button type="button" className="text-button" onClick={()=>setShowArchitectIssues(true)}>Sjå kontrollpunkt</button>}</div>{logicalParts.map(p=>{const block=isComposite?compositeBlocks.find(b=>b.id===p.id):null;const f=block?.format||format;const every=block?Number(block.emomIntervalSeconds??60):emomEverySeconds;const total=block?compositeBlockDuration(block,p.group.length):emomTotalSeconds;const layout=block?.emomLayout||emomLayout;const period=f==='Death By'?(block?Number(block.deathByIntervalSeconds??60):Number(deathByIntervalMin)*60+Number(deathByIntervalSec)):0;const timed=isEmomFormat(f);const explicit=p.group.some(x=>String(x.minuteSlot||'').trim());const slotCount=timed&&every>0&&Number.isInteger(total/every)?total/every:0;return <section key={p.id} className="gg-review-part"><header><div><h4><MobileFormatIcon format={f}/> Del {p.partLabel} · {p.warmup_group?p.title:f} · {p.time}</h4><small>{p.group.length} øvingar</small></div><button type="button" className="text-button" aria-label={'Rediger Del '+p.partLabel} onClick={()=>{navigateMobileStage(2);setActiveBlockId(p.id)}}>Rediger <ChevronRight size={15}/></button></header><AmrapLadderReview items={p.group}/><AmrapMatrixReview items={p.group}/>{period>0&&<small>{period} sek per runde · {deathByRepPreview(block?.ladderStart??ladderStart,block?.ladderStep??ladderStep)}</small>}{timed&&<><small>{slotCount} intervall à {clockLabel(every)}</small><small>{emomLayoutSummary(layout)||(explicit?'Manuell intervallfordeling':'Éi øving per intervall, i rekkjefølgje')}</small>{slotCount>0&&slotCount<=2160&&<details className="gg-review-intervals"><summary>Sjå intervallplan ({slotCount})</summary><ol>{Array.from({length:slotCount},(_,i)=>{const group=layout==='all'?p.group:layout==='rotate'||!explicit?p.group.length?[p.group[i%p.group.length]]:[]:p.group.filter(x=>String(x.minuteSlot||'').split(/[,;\s/]+/).some(v=>Number(v)===i+1));return <li key={i}><b>{i+1} · {clockLabel(i*every)}</b><span>{group.length?group.map(x=>x.name).join(' + '):'Kvile'}</span></li>})}</ol></details>}</>}{block?.instruction&&<p className="gg-review-instruction">{block.instruction}</p>}{p.group.map((ex,position)=><div key={ex.key} className="gg-review-dose-card"><span className="gg-review-order">{position+1}</span><button type="button" className="gg-review-exercise" onClick={()=>{navigateMobileStage(2);setActiveBlockId(ex.blockId||p.id);setDoseLevelByKey(v=>({...v,[ex.key]:overviewLevel}));setEditingSelectedKey(ex.key);setWizardStep(3)}}><span className="gg-exercise-identity"><ExerciseMark exercise={ex}/><span className="gg-exercise-title">{ex.name}</span></span><ChevronRight size={17} aria-hidden="true"/></button>{ex.is_complex&&<small>{formatComplexSequence(ex.complex_steps)}</small>}{ex.is_rest?<small>Pause · {Number(ex.pauseSeconds)||30} sek</small>:<ReviewDoseLevels exercise={ex} level={overviewLevel} describe={id=>[doseSummary(ex,id),deathByItem(ex)?prescribedHeightLabel(ex.levels?.[id]):'',deathByItem(ex)&&ex.levels?.[id]?.loadMode==='kg'?[ex.levels[id].loadKgMen!==''&&ex.levels[id].loadKgMen!=null?'M '+ex.levels[id].loadKgMen+' kg':'',ex.levels[id].loadKgWomen!==''&&ex.levels[id].loadKgWomen!=null?'K '+ex.levels[id].loadKgWomen+' kg':''].filter(Boolean).join(' / '):''].filter(Boolean).join(' · ')}/>}{issueFor(ex)&&<small className="gg-review-issue">{issueFor(ex)}</small>}</div>)}</section>})}</section>:<>{isComposite&&logicalParts.map(p=>{const summary=emomPartLayoutSummary(compositeBlocks.find(b=>b.id===p.id));return summary?<p className="gg-review-context" key={p.id}>Del {p.partLabel} · {summary}</p>:null})}<WodReviewOrder selected={selected} onMove={moveByKey} onEdit={key=>{setEditingSelectedKey(key);setWizardStep(3)}}/></>}{isComposite&&!officeMode&&!assignedClientId&&!planContext&&<details className="gg-review-notes gg-focus-details">
      <summary>Lagra øktdelar som eigne WOD-ar</summary>
      <p>Éin privat kopi per vald del. Heile økta blir ikkje lagra eller endra.</p>
      <fieldset className="gg-part-copy-choice" disabled={busy}><legend>Vel øktdelar</legend>
       {logicalParts.map(p=><label key={p.id}><input type="checkbox" checked={partCopyIds.includes(p.id)} onChange={e=>{const checked=e.target.checked;setPartCopyError('');setPartCopyIds(ids=>checked?[...ids,p.id]:ids.filter(id=>id!==p.id))}}/> Del {p.partLabel} · {p.warmup_group?p.title:p.format||'Utan format'} · {p.time}</label>)}
      </fieldset>
      {partCopyError&&<p role="alert">{partCopyError}</p>}
      <div className="gg-direct-choices"><button type="button" className="text-button" disabled={busy} onClick={()=>{setPartCopyError('');setPartCopyIds(logicalParts.map(p=>p.id))}}>Vel alle</button><button type="button" className="secondary-button" disabled={busy||!logicalParts.some(p=>partCopyIds.includes(p.id))} onClick={e=>save(e,{copyParts:true})}>Lagra valde privat</button></div>
      </details>}<details className="gg-review-notes gg-focus-details"><summary><span>Treningsmål og instruksjon (valfritt)<small>{['Roleg','Utfordrande','Hard'][Number(intensity)-1]}{notes?' · '+notes:''}</small></span></summary><div className="gg-focus-intensity" role="group" aria-label="Intensitet">{[['1','Roleg'],['2','Utfordrande'],['3','Hard']].map(([id,label])=><button type="button" key={id} aria-pressed={intensity===id} onClick={()=>setIntensity(id)}>{label}</button>)}</div><FloatingLabelInput label="Instruksjon til økta" multiline rows="2" value={notes} onChange={e=>setNotes(e.target.value)} placeholderText="Kva skal utøvaren fokusera på?"/><details><summary>{libraryCategory==='warmup'?'Mål for hovudøkta':'Tilpass treningsmål'}</summary><FloatingLabelInput label="Planlagt treningsmål" multiline rows="2" value={stimulus} onChange={e=>setStimulus(e.target.value)}/></details></details>
      {mobileFlow&&<ReviewEquipment items={plannedEquipmentItems} plan={equipmentPlan} onChange={setEquipmentPlan}/>}
      {mobileFlow&&<button type="button" className="gg-forward-save" onClick={()=>{
       const area=wizardTopRef.current?.querySelector('.wizard-publish-stage')
       area?.scrollIntoView({block:'start'})
       area?.querySelector('select,button:not(:disabled)')?.focus({preventScroll:true})
      }}>Vidare til lagring <ArrowRight size={18}/></button>}
     </section>}
     {mobileBuild&&<div className="gg-workspace-partline">{partNavigation}
      <div className="gg-part-commands">
       {isComposite?<button type="button" disabled={!inlinePart} onClick={()=>setPartSettings(inlinePart.id)}>Rediger del {activeLogicalPart?.partLabel}</button>:null}
       
       <button type="button" className="gg-workspace-new-part" aria-label="Ny øktdel" disabled={isComposite&&(compositeBlocks.length>=8||!inlinePart?.format&&!activeLogicalPart?.warmup_group)} onClick={()=>addMainPart(null,null,activeLogicalPart?.id)}><Plus size={18}/> Ny del</button>
      </div>
     {mobileBuild&&<>{!isComposite&&<details className="gg-row-more gg-sketch-participants"><summary><User size={17} aria-hidden="true"/>{samspel?'Samspel':participation==='individual'?'Solo':participation==='partner'?'Par':'Lag'} <ChevronDown size={14}/><span className="gg-visually-hidden">Endra samarbeid</span></summary><section className="wod-engine-setup gg-participation-section gg-compact-participation" aria-label="Gjennomføring">
    <div className="engine-section-title"><h4>{mobileFlow?"Kven skal gjennomføra?":"Gjennomføring"}</h4></div>
    {samspel?<div><small>Samspel · {samspel.participant_count||2} utøvarar · parallelt arbeid</small><button type="button" className="text-button" onClick={()=>setSamspelHelp(true)}>Endra Samspel</button></div>:<><div className="gg-participation-choices" role="group" aria-label="Gjennomføringsform">
      {PARTICIPATION_MODES.map(item=><button type="button" key={item.value} aria-pressed={participation===item.value} className={participation===item.value?'selected':''} onClick={()=>{setParticipation(item.value);setCollaboration(item.value==='individual'?'solo':isTimed||format==='Chipper'&&item.value==='partner'?'synchronized':'free_split');setPartnerCount(item.value==='partner'?'2':'3')}}><span aria-hidden="true">{item.value==='individual'?<User size={18}/>:<Users size={18}/>}</span> {item.label}</button>)}
    </div></>}
    <div className="wod-engine-fields">
      {!samspel&&participation!=='individual'&&<label>Samarbeidsform<select value={collaboration} onChange={e=>{const value=e.target.value;if(isTimed&&value==='you_go_i_go'){const choice=samspelTemplateChoice('paired_emom',{format:'EMOM',interval:emomEverySeconds,duration:emomTotalSeconds});if(editingWodId&&!planContext){setEditingWodId(null);setName(n=>n+' · '+choice.name)}setFormat('EMOM');setParticipation('partner');setPartnerCount('2');setSamspel(choice.config);setSamspelHelp(true)}setCollaboration(value)}}>{COLLABORATION_MODES.filter(x=>x.value!=='solo'&&(!isTimed||x.value==='synchronized'||participation==='partner'&&x.value==='you_go_i_go')).map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>}
      {!samspel&&participation==='team'&&<label>Tal utøvarar<input type="number" min="3" max="30" value={partnerCount} onChange={e=>setPartnerCount(e.target.value)}/></label>}
      <div className="wod-auto-score" role="status"><span>Scoring blir valt automatisk etter format</span><strong>{samspelChipper(samspel)?'Felles øvingsmål, individuelle reps og tid':samspelRelay(samspel)?'Individuelle rundar og ekstra reps':samspelRecovery(samspel)?'Individuell gjennomføringsstatus':samspelPairedEmom(samspel)?'Faktiske intervall og reps per utøvar':samspelDouble(samspel)?'Individuelle fullførte intervall per spor':samspelStrength(samspel)?'Individuelle styrkesett, reps, kg og RIR':samspelQuality(samspel)?'Kvalitetsstatus + rodd distanse':samspelEmom(samspel)?'Individuelle EMOM-intervall + maskinresultat':samspel?'Rundar + reps og '+(samspelMixed(samspel)?'stasjonsresultat':samspel.metric==='distance'?'meter':'kaloriar'):automaticScoreLabel}</strong></div>
    </div>
    {mobileFlow&&!samspel&&studioWorkOptions.length>0&&<div className="gg-studio-samspel-options" role="group" aria-label="Formattilpassa samspel"><details><summary>Avansert samarbeid</summary>{studioWorkOptions.map(([id,label])=><button type="button" key={id} onClick={()=>selectStudioTemplate(id)}>{label}<ChevronRight size={16} aria-hidden="true"/></button>)}</details></div>}
    {!mobileFlow&&<p className="wod-help">Gruppetime er ikkje det same som lagøkt. Ein gruppetime kan godt ha individuell scoring.</p>}{mobileFlow&&participation!=='individual'&&<button type="button" className="text-button" onClick={()=>setSamspelHelp(v=>!v)}>Samspel · fleire samarbeidsmåtar</button>}
  </section></details>}</>}
      </div>}
     {mobileSetup&&!isComposite&&<section className="gg-format-wizard" aria-label="Vel WOD-format"><StudioFormatPicker name={name} onName={setName} onSuggest={()=>setName(suggestUniqueWodName())} format={isComposite?compositeBlocks.find(b=>!b.warmup_group)?.format||'':format} onFormat={f=>isComposite?changePartFormat(compositeBlocks.find(b=>!b.warmup_group),f):chooseFormat(f,false)} formats={allFormats} primary={MOBILE_MAIN_FORMATS} renderIcon={f=><MobileFormatIcon format={f}/>} label={f=>f==='Strength'?'Styrke':f==='Row Intervals'?'Ro-intervall':f==='Stasjonssirkel'?'Stasjon':f===COMPOSITE_FORMAT?'Samansett økt':f}/></section>}
     {(mobileSetup&&!isComposite||!mobileFlow&&wizardStep===1)&&<TimeSurface className={"gg-sixstep-time-panel"+(mobileFlow?" gg-studio-time":"")} {...(!mobileFlow?{open:wizardStep===1||undefined}:{})}>{!mobileFlow&&<summary>Format og tidsoppsett</summary>}<div className="wizard-format-panel">{!mobileFlow&&<><div className="wod-name-field"><label>WOD-namn<input value={name} onChange={e=>setName(e.target.value)} required placeholder="Gje økta eit namn …"/></label><button type="button" className="secondary-button" onClick={()=>setName(suggestUniqueWodName())}>Nytt namn</button></div>
     
     <details className="wod-setup-format"><summary>Byt format · {format}</summary>
      <div className="wod-setup-field-label">Format <span>*</span></div>
      <div className="wod-format-tiles" role="group" aria-label="Vel WOD-format">
        {formats.map(group=><section className="wod-format-group" key={group.group}><strong className="wod-format-group-label">{group.group}</strong><div className="wod-format-group-options">{group.items.map(item=><button key={item} type="button" className={format===item?'selected':''} aria-pressed={format===item} onClick={()=>{if(isComposite){changePartFormat(compositeBlocks.find(b=>!b.warmup_group),item);return}setFormat(item);setError('');if(['Strength','Superset','Complex','Eigen økt','Ladder','Death By'].includes(item)){setTimeCap('');setTimeCapSeconds('0')}else if(['For Time','Chipper','Couplet','Triplet'].includes(item)&&!timeCap){setTimeCap('20')}if(item==='Tabata'){setWorkSeconds('20');setRestSeconds('10');setRounds('8');setIntervalExerciseCount('1')}if(item==='Intervall'||item==='Row Intervals'){setWorkSeconds('60');setRestSeconds('10');setRounds('5');setIntervalExerciseCount('1')}if(isEmomFormat(item)){setEmomIntervalMin('1');setEmomIntervalSec('0');setWorkSeconds('60');setRestSeconds('0')}if(item==='Death By'){setLadderStart('1');setLadderStep('1');setLadderDirection('up');setDeathByIntervalMin('1');setDeathByIntervalSec('0')}if(item==='Stasjonssirkel'){setSelected(rows=>rows.map(x=>({...x,reps:'',repsMode:'amrap'})))}}}><span className="wod-format-icon">{formatIcons[item]||'○'}</span><strong>{item==='Complex'?'Kompleksstyrke':item}</strong></button>)}</div></section>)}
      </div>
     </details></>}
     <details className="gg-sketch-category" open={!mobileFlow||libraryCategory!=='standard'||undefined}><summary>Kategori</summary><div className="gg-studio-category gg-visible-category"><label className="wod-category-early">Kategori<select value={libraryCategory} onChange={event=>setLibraryCategory(event.target.value)}><option value="warmup">Oppvarming · 2 delar</option><option value="flow_prep">Felles oppvarming · øktdel</option><option value="flow_build">Teknikk / finn arbeidsvekt · øktdel</option><option value="flow_recovery">Nedtrapping · øktdel</option><option value="standard">Standard-WOD</option><option value="benchmark">Benchmark-WOD</option><option value="assessment">Test og evaluering</option><option value="rehab">Rehabilitering / tilpassa</option><option value="recovery">Restitusjon og mobilitet</option><option value="other">Anna / spesialøkt</option>{reusableCategories.map(category=><option key={category} value={category}>{category}</option>)}<option value="custom">+ Ny kategori …</option></select></label>{libraryCategory==='custom'&&<label>Namnet på kategorien<input value={customLibraryCategory} onChange={e=>setCustomLibraryCategory(e.target.value)} maxLength={40} placeholder="Skriv kategorinamn"/></label>}</div></details>{libraryCategory==='warmup'&&<aside className="warmup-builder-guide"><strong>Oppvarminga har to delar</strong><p><b>1. Felles oppvarming:</b> bygg gradvis opp mot hovud-WOD sin stimulus og rørsleform.</p><p><b>2. Fri teknisk innøving:</b> kvar deltakar prøver hovudrørsla med lette vekter og finn sitt eige arbeidsnivå.</p></aside>}{(!mobileFlow||mobileSetup&&!isComposite||mobileTimeOpen&&!isComposite||isTimed||isInterval||isStationCircuit||isLadder||isCoupletTriplet)&&<><div className="engine-fields">{!isTimed&&!isStationCircuit&&!isAmrap&&!isInterval&&!showSets&&!isLadder&&!isForTime&&!(isCoupletTriplet&&combinationMode!=='Open')&&<label>Planlagd tid (minutt)<input type="number" min="1" max="600" value={minutes} onChange={e=>setMinutes(e.target.value)}/></label>}</div>
     {isStationCircuit&&mobileFlow&&<StationTiming work={stationWork} transition={stationTransition} rounds={stationRounds} count={stationCount} selected={selected.length}
      setWork={setStationWork} setTransition={setStationTransition} setRounds={setStationRounds} setCount={setStationCount}/>}
     {isStationCircuit&&!mobileFlow&&<div className="wod-advanced-fields station-circuit-settings"><WodTimeDial label="Arbeid per stasjon" unit="sek" value={stationWork} onChange={setStationWork}/><label>Tal stasjonar<select value={stationCount} onChange={e=>{const count=Number(e.target.value);setStationCount(String(count));if(selected.length>count)setNotice('Du har fleire øvingar enn stasjonar. Gå til øvingsvalet og fjern overflødige øvingar.')}}>{[2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n}</option>)}</select></label><label>Bytetid (sek.)<input type="number" min="0" max="600" step="1" value={stationTransition} onChange={e=>setStationTransition(e.target.value)}/></label><label>Tal rundar<input type="number" min="1" max="20" step="1" value={stationRounds} onChange={e=>setStationRounds(e.target.value)}/></label><p className="wod-help">Vel 2–8 stasjonar, arbeidstid, bytetid og rundar. Alle gruppene roterer samtidig; total tid blir rekna automatisk.</p></div>}
      {isTimed&&<div className={"wod-advanced-fields"+(mobileFlow?" gg-emom-compact":"")}>{!samspel&&<EmomLayoutChoice value={emomLayout} onChange={setEmomLayout} requireConfirmation={!!editingWodId||selected.some(x=>String(x.minuteSlot||'').trim())} legacyLabel={selected.some(x=>String(x.minuteSlot||'').trim())?'Eige oppsett · sjå intervallplanen':'Standard: roter, eller bruk manuelle intervallnummer'}/>}
       <strong>Intervall · {clockLabel(emomEverySeconds)}</strong>
       {renderEmomPresets(mobileFlow?[60,90,120,180,240]:[60,90,120,180,240,300,360,420],"Intervall · hurtigval")}
       {!mobileFlow&&emomPeriodFields}
       <strong>Tal intervall · {intervalCount}</strong>{countPresets("Tal intervall · hurtigval")}
       {emomSummary}
       {mobileFlow?<details className="gg-emom-precision"><summary>Still nøyaktig tid</summary>
        <div className="gg-emom-precision-fields">{renderEmomPresets([300,360,420],"Lengre intervall · hurtigval")}{emomPeriodFields}{countField}</div>
       </details>:countField}
      </div>}
      {isInterval&&<div className="wod-advanced-fields"><WodTimeDial label="Arbeid per intervall" unit="sek" value={workSeconds} onChange={setWorkSeconds}/><label>Tal øvingar / drag<select value={intervalExerciseCount} onChange={e=>{setIntervalExerciseCount(e.target.value);if(selected.length>Number(e.target.value))setNotice('Fjern overflødige øvingar i øvingssteget før du held fram.')}}>{[1,2,3,4,5,6,7,8].map(n=><option key={n} value={n}>{n} {n===1?'øving/drag':'øvingar/drag'}</option>)}</select></label><label>Tal rundar<input type="number" inputMode="numeric" min="1" max="30" step="1" value={rounds} onChange={e=>setRounds(e.target.value)} onBlur={e=>{const n=Number(e.target.value);if(Number.isInteger(n)&&n>=1&&n<=30)setRounds(String(n))}}/></label><label>Pause (sekund)<input type="number" min="0" max="600" step="1" value={restSeconds} onChange={e=>setRestSeconds(e.target.value)}/></label><p className="wod-help">{format==='Tabata'?'Standard Tabata: 20 sek arbeid / 10 sek pause × 8 rundar.':'Vel arbeidstid, pause, tal rundar og drag. Øvingane blir gjennomførte i vald rekkjefølgje.'}</p><p className="wod-help">{fixedIntervalLabel(intervalPlan)}</p></div>}
      {isLadder&&<div className="wod-advanced-fields"><div className="gg-death-by-input-pair"><FloatingLabelInput label="Startreps" type="text" inputMode="numeric" value={ladderStart} onChange={e=>setLadderStart(e.target.value)}/><FloatingLabelInput label="Auking per runde" type="text" inputMode="numeric" value={ladderStep} onChange={e=>setLadderStep(e.target.value)}/></div>{!isDeathBy&&<div className="gg-fw-choice-field"><strong>Retning</strong><DnaChoice label="Retning" value={ladderDirection} onChange={setLadderDirection} options={[{value:'up',label:'Aukande'},{value:'down',label:'Minkande'}]}/></div>}{isDeathBy&&<><div className="gg-death-by-input-pair"><FloatingLabelInput label="Intervall · minutt" type="text" inputMode="numeric" value={deathByIntervalMin} onChange={e=>setDeathByIntervalMin(e.target.value)}/><FloatingLabelInput label="Intervall · sekund" type="text" inputMode="numeric" value={deathByIntervalSec} onChange={e=>setDeathByIntervalSec(e.target.value)}/></div><small role="status">Rundemål: {deathByRepPreview(ladderStart,ladderStep)} · {Number(deathByIntervalMin)*60+Number(deathByIntervalSec)} sek / runde</small></>}</div>}
     {format==='Ladder'&&<div className="wod-advanced-fields"><label>Planlagde rundar / stigetrinn<input type="number" min="1" max="100" step="1" value={rounds} onChange={e=>setRounds(e.target.value)}/></label><p className="wod-help">Fullfør eit stigetrinn og trykk «Runde fullført» for å gå vidare. Klokka tel medgått tid; ho startar ikkje nye trinn automatisk kvart minutt.</p></div>}
      {isAmrap&&<div className="wod-advanced-fields"><WodTimeDial label="AMRAP-tid" value={timeCap} onChange={setTimeCap}/>{!mobileFlow&&<p className="wod-help">AMRAP har alltid fast tid. Resultatet blir registrert som rundar og ekstra repetisjonar.</p>}</div>}
      {(isForTime||format==='Ladder'||showSets)&&<div className="wod-advanced-fields"><div className="gg-cap-choice"><strong>Tidsgrense (valfri)</strong><button type="button" aria-pressed={!timeCap} className={!timeCap?'selected':''} onClick={()=>setTimeCap('')}>Utan tidsgrense</button><button type="button" aria-pressed={!!timeCap} className={timeCap?'selected':''} onClick={()=>setTimeCap(current=>current||'20')}>Med tidsgrense</button></div>{timeCap!==''&&<WodTimeDial label="Tidsgrense" value={timeCap} onChange={setTimeCap}/>} {isForTime&&format!=='Chipper'&&<label>Rundar<input type="number" min="1" max="100" value={rounds} onChange={e=>setRounds(e.target.value)}/></label>}<p className="wod-help">Tidsgrensa er valfri. Når ho går ut, blir utført arbeid lagra.</p>{format==='Chipper'&&<small>Valfri tidsgrense. Ved time cap blir utført arbeid registrert. Fellesøkt på fleire einingar krev kompatibel SYNCHRON-tenar.</small>}</div>}
      {isCoupletTriplet&&<div className="wod-advanced-fields"><div className="gg-fw-choice-field"><strong>Tidsstruktur</strong><DnaChoice label="Tidsstruktur" value={combinationMode} onChange={setCombinationMode} options={[{value:'For Time',label:'For Time'},{value:'AMRAP',label:'AMRAP'},{value:'Open',label:'Utan klokke'}]}/></div>{combinationMode!=='Open'&&<label>Tidsgrense (min)<input type="number" min="1" max="300" value={timeCap} onChange={e=>setTimeCap(e.target.value)}/></label>}<p className="wod-help">{format} krev {format==='Couplet'?2:3} øvingar. Tidsstrukturen avgjer korleis dei blir gjennomførte.</p></div>}
      
     {format==='Superset'&&<p className="wod-help">Gruppér øvingar med same bokstav. Utfør gruppa etter kvarandre, kvil etterpå.</p>}
      {format==='Complex'&&<p className="wod-help">Vel komplekse rørslesekvensar frå øvingsbiblioteket. Repetisjonar, syklusar og belastning blir styrte i doseringssteget. Tida blir registrert som medgått tid.</p>}
     
     {isCustom&&<><label className="wod-custom-sets"><input type="checkbox" checked={customUseSets} onChange={e=>setCustomUseSets(e.target.checked)}/> Bruk sett-programmering på øvingane</label><label>Fri struktur / instruksjon<textarea rows="3" value={customInstructions} onChange={e=>setCustomInstructions(e.target.value)} placeholder="Beskriv struktur, sett, rundar, pausar og gjennomføring …"/></label></>}
      </>}</div></TimeSurface>}

     {(mobileBuild||!mobileFlow&&(wizardStep===2||wizardStep===3))&&!libraryOpen&&<div className="wizard-selected-stage gg-architect-part-settings">
       <div className={mobileFlow?'gg-part-workbench':''}>
       {!mobileFlow&&<div className="gg-active-part-context" role="status" aria-live="polite"><div><strong>{isComposite?activePartLabel:format}</strong>{isComposite&&<span>{activePartName}{activeLogicalPart?.collaboration==='synchronized'?' · Synkron':activeLogicalPart?.participation==='partner'?' · Partner':''}</span>}</div><small>{shownItems.length} {shownItems.length===1?'øving':'øvingar'}{isComposite?' · '+activeLogicalPart?.time:''}</small>{!mobileFlow&&isComposite&&activeLogicalPart&&!activeLogicalPart.warmup_group&&<button type="button" className="text-button" onClick={()=>setPartSettings(activeLogicalPart.id)} aria-label="Endra tid og format for aktiv del"><Settings2 size={18}/></button>}</div>}
       {inlinePart&&(!inlinePart.format||!shownItems.length)&&<section className="gg-inline-part-setup" aria-label="Oppsett for aktiv del">
        {!inlinePart.format?<section className="gg-format-wizard" aria-label="Format for delen">{renderPartFormats(inlinePart)}</section>:<>
         {!isEmomFormat(inlinePart.format)&&!COMPOSITE_INTERVAL_FORMATS.includes(inlinePart.format)&&inlinePart.format!=='Stasjonssirkel'&&!inlinePart.session_timer_settings&&<div className="gg-inline-part-clock">
          <label>{['For Time','Chipper'].includes(inlinePart.format)?'Tidsgrense (min)':'Øktlengd (min)'}<input type="number" inputMode="numeric" min="1" max="180" value={inlinePart.minutes??''} onChange={e=>{const value=e.target.value;if(value===''||Number(value)>0&&Number(value)<=180)changeInlineMinutes(inlinePart,value)}}/></label>
          <button type="button" aria-pressed={Number(inlinePart.minutes)===4} onClick={()=>changeInlineMinutes(inlinePart,'4')}>4 min</button>
         </div>}
         {inlinePart.format==='Death By'&&<DeathByPartFields block={inlinePart} onChange={patch=>changePartSettings(inlinePart,patch)}/>}
         <PartIntervalCount key={inlinePart.id} block={inlinePart} onChange={patch=>changePartSettings(inlinePart,patch)}/>
         {!inlinePart.session_timer_settings&&(isEmomFormat(inlinePart.format)||COMPOSITE_INTERVAL_FORMATS.includes(inlinePart.format)||inlinePart.format==='Stasjonssirkel')&&<WodPartTiming block={inlinePart} onChange={patch=>changePartSettings(inlinePart,patch)}/>}
        </>}
       </section>}
       {inlinePart&&inlineRow&&<button type="button" className="secondary-button" disabled={!(Number(inlinePart.minutes)>0)} aria-pressed={followsClock(inlinePart,inlineRow)} onClick={()=>setMaxRowGoal(inlinePart,inlineRow)}>Maks meter på klokka</button>}
       <div className="gg-exercise-actions"><button type="button" className="primary-button wod-open-library" onClick={openExercisePicker}><Plus size={17}/> Legg til øving</button>{!mobileFlow&&canAddComplex(isComposite?activeArchitectPart?.format:format)&&<button type="button" className="secondary-button gg-lean-complex-add" onClick={()=>setComplexDraftBlock(isComposite?targetBlockId:'a')}><Layers size={16}/> Legg til kompleks</button>}{!mobileFlow&&<button type="button" className="secondary-button gg-add-pause" onClick={addPause}><Pause size={16} aria-hidden="true"/> Pause</button>}</div>
       
       </div>
       {mobileFlow&&isTimed&&!samspel&&!selected.length&&<small className="gg-plan-hint">Eige oppsett · legg til øvingar for å fordela dei på intervall.</small>}
       {renderEmomMatrix(isComposite?targetBlockId:'main')}{!mobileFlow&&renderAmrapMatrix(isComposite?targetBlockId:'main')}
       {!mobileFlow&&renderComplexAdvanced()}
       {!mobileFlow&&wizardStep===2&&<div className="wod-selected-list">
        {shownItems.length?shownItems.map((ex,i)=><article data-order={i+1} className={"wod-selected-card wod-category-"+categoryTone(ex.category)} key={ex.key}>
         <span className={"wod-order wod-order-"+categoryTone(ex.category)}>{i+1}</span>
         <div className="wod-selected-info">
          <div className="wod-selected-title"><strong>{ex.name}</strong><span className={"wod-stimulus-tag stimulus-"+categoryTone(ex.category)}>{ex.is_complex?'COMPLEX':ex.stimulus||ex.category}</span></div>
          <small>{ex.body_area||'Heile kroppen'} · {equipmentItems(ex.equipment).map((item,ei)=><span key={ei} title={item}>{equipmentIcon(item)}{ei<equipmentItems(ex.equipment).length-1?' · ':''}</span>)}</small>
          {isComposite&&<details className="gg-exercise-move"><summary>Flytt øving</summary><label>Del i økta<select value={ex.blockId||compositeBlocks[0].id} onChange={event=>updateItem(ex.key,{blockId:event.target.value})}>{compositeBlocks.map((block,index)=><option key={block.id} value={block.id}>{blockName(block,index)}</option>)}</select></label></details>}
          {libraryCategory==='warmup'&&!ex.is_rest&&<label className="warmup-phase-picker">Del av oppvarming<select value={ex.warmup_phase||'specific_prep'} onChange={event=>setSelected(rows=>rows.map(row=>row.key===ex.key?{...row,warmup_phase:event.target.value}:row))}><option value="specific_prep">1 · Felles oppvarming</option><option value="movement_rehearsal">2 · Fri teknisk innøving</option></select></label>}
          {ex.is_complex&&<small className="wod-complex-sequence">{formatComplexSequence(ex.complex_steps)}</small>}
          {ex.is_rest&&<small className="wod-pause-summary">Pause · {Number(ex.pauseSeconds)||30} sekund · blir justert i doseringssteget</small>}
          {!ex.is_rest&&ex.video_url&&<a href={ex.video_url} target="_blank" rel="noreferrer">Sjå øvingsvideo</a>}
         </div>
         <div className="wod-reorder-controls">
          <button type="button" title="Flytt opp" aria-label={`Flytt ${ex.name} opp`} disabled={!canMoveExercise(ex.key,-1)} onClick={()=>moveByKey(ex.key,-1)}><ArrowUp size={16}/></button>
          <button type="button" title="Flytt ned" aria-label={`Flytt ${ex.name} ned`} disabled={!canMoveExercise(ex.key,1)} onClick={()=>moveByKey(ex.key,1)}><ArrowDown size={16}/></button>
          <button type="button" title="Fjern øving" aria-label={`Fjern ${ex.name}`} onClick={()=>setSelected(rows=>rows.filter(x=>x.key!==ex.key))}><Trash2 size={16}/></button>
         </div>
        </article>):<div className="empty-state">Ingen øvingar her enno. Trykk «Legg til øving».</div>}
       </div>
       }{!mobileFlow&&<p className="wod-order-feedback" role="status" aria-live="polite" aria-atomic="true">Rekkjefølgje: {shownItems.map((ex,i)=>(i+1)+'. '+ex.name).join(' → ')}</p>}
      {!mobileFlow&&renderPartAdvanced()}
       {!mobileFlow&&wizardStep===2&&<div className="wizard-stage-actions wizard-stage-actions-sticky"><button type="button" className="secondary-button" onClick={()=>setWizardStep(mobileFlow?1:wodFormatNeedsTime(format)&&format!==COMPOSITE_FORMAT?1:0)}>Tilbake</button><button type="button" className="primary-button" disabled={!shownItems.length||(isInterval&&selected.length!==Number(intervalExerciseCount))} onClick={()=>goToStep(3)}>Vidare · {shownItems.length} {shownItems.length===1?"øving":"øvingar"}</button></div>}</div>}


     
{!mobileFlow&&wizardStep===1&&<div className="wizard-stage-actions gg-time-next"><button type="button" className="secondary-button" onClick={()=>setWizardStep(0)}>Tilbake til format</button><button type="button" className="primary-button" onClick={()=>goToStep(2)}>Vidare til øvingar</button></div>}
     {(mobileBuild||wizardStep===3)&&!libraryOpen&&<div className="wizard-dose-stage">
      {mobileFlow&&actionKey&&selected.some(x=>x.key===actionKey)&&createPortal(<div className="gg-architect-issue-backdrop" onClick={()=>setActionKey(null)}><section role="dialog" aria-modal="true" aria-label="Øvingshandlingar" className="gg-architect-issue-sheet gg-focus-actions" onClick={e=>e.stopPropagation()}><header><strong>{selected.find(x=>x.key===actionKey)?.name}</strong><button type="button" aria-label="Lukk" onClick={()=>setActionKey(null)}>×</button></header>{(()=>{const ex=selected.find(x=>x.key===actionKey);return <>{canReplaceItem(ex)&&<button type="button" onClick={()=>{setActionKey(null);beginReplace(ex)}}>Byt øving</button>}{canDuplicateItem(ex)&&<button type="button" onClick={()=>{setActionKey(null);duplicateItem(ex)}}>Dupliser</button>}{canMoveExercise(ex.key,-1)&&<button type="button" onClick={()=>{if(moveByKey(ex.key,-1))setActionKey(null)}}>Flytt opp</button>}{canMoveExercise(ex.key,1)&&<button type="button" onClick={()=>{if(moveByKey(ex.key,1))setActionKey(null)}}>Flytt ned</button>}{isComposite&&<><button type="button" onClick={()=>setMovePartOpen(v=>!v)}>Flytt til annan øktdel</button>{movePartOpen&&compositeBlocks.filter(b=>b.id!==ex.blockId).map((b,i)=><button type="button" key={b.id} onClick={()=>{updateItem(ex.key,{blockId:b.id});setActiveBlockId(b.id);setEditingSelectedKey(null);setActionKey(null)}}>{b.title||b.format}</button>)}</>}<button type="button" className="gg-focus-danger" onClick={()=>{removeItem(ex);setActionKey(null)}}>Fjern øving</button></>})()}</section></div>,document.body)}<div className="wizard-dose-intro"><div><h3>{isComposite?'Del '+activeLogicalPart?.partLabel+' · '+(activeLogicalPart?.warmup_group?activeLogicalPart.title:activeLogicalPart?.format||'Vel format'):format} · Dosering</h3></div><span className="wod-dose-count">{shownItems.length} øvingar</span></div>
      {isCustom&&<details className="gg-dose-advanced gg-custom-options"><summary>Eigne instruksjonar og fri struktur</summary><label><input type="checkbox" checked={customUseSets} onChange={e=>setCustomUseSets(e.target.checked)}/> Bruk sett-programmering</label><label>Beskriv gjennomføringa<textarea rows="3" value={customInstructions} onChange={e=>setCustomInstructions(e.target.value)} placeholder="Struktur, sett, rundar og pausar …"/></label></details>}
      {showSets&&<details className="gg-dose-advanced gg-custom-options"><summary>Valfri tidsgrense for styrke</summary><label>Time Cap (minutt)<input type="number" min="0" max="600" value={timeCap} onChange={e=>setTimeCap(e.target.value)}/></label><small>La feltet stå tomt for styrke utan tidsgrense.</small></details>}
      {renderAmrapLadder(activeLogicalPart)}
      {!mobileFlow&&sharedDoseControls}
      {battle&&<section className="engine-section" style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:8}}>
       <strong style={{gridColumn:'1/-1'}}>Calorie Battle · Golv ↔ erg</strong>
       <label>Deltakarar<select value={battle.participant_count} onChange={e=>setBattle({...battle,participant_count:Number(e.target.value)})}><option value="2">2 · Eitt par</option><option value="4">4 · To lag</option></select></label>
       <label>Byte etter<select value={battle.floor_rounds_per_turn} onChange={e=>setBattle({...battle,floor_rounds_per_turn:Number(e.target.value)})}>{Array.from({length:10},(_,i)=><option key={i} value={i+1}>{i+1} {i?'rundar':'runde'}</option>)}</select></label>
       <label>Tidsgrense (min)<input type="number" min="1" max="120" value={timeCap} onChange={e=>{setTimeCap(e.target.value);setTimeCapSeconds('0')}}/></label>
       <label>Begge maskiner<select value={battle.unit||'cal'} onChange={e=>{const unit=e.target.value;setBattle({...battle,unit});setSelected(rows=>rows.map(x=>supportsMax(x)?setMaxDose(x,unit):x))}}><option value="cal">Maks CAL</option><option value="m">Maks meter</option></select></label>
      </section>}
      {!battle&&shownItems.filter(x=>supportsMax(x)&&!usesSetsForItem(x)&&!deathByItem(x)).map(x=><label key={x.key} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,padding:'6px 0'}}>{x.name}<select style={{width:'auto'}} aria-label={x.name+' · mål for alle nivå'} value={x.erg_max||''} onChange={e=>{const unit=e.target.value;setSelected(rows=>rows.map(y=>y.key===x.key?setMaxDose(y,unit):y))}}><option value="">Fast mengd</option><option value="cal">Maks CAL</option><option value="m">Maks meter</option></select></label>)}
      {(!mobileFlow||shownItems.length>0)&&<CompactDoseGrid key={activeLogicalPart?.id||'main'} level={overviewLevel} onLevel={setOverviewLevel}
        rows={officeRows(shownItems,overviewLevel)} onMove={moveByKey} onCopyRx={copyPartRx}
        desktopTable={officeMode} allLevelRows={(mobileFlow||officeMode)?Object.fromEntries(['rx','scaled','foundation'].map(l=>[l,officeRows(shownItems,l)])):null} onLevelEdit={updateDirectLevel} onLoadMode={updateDirectLevel}
        onEdit={(key,patch)=>updateDirectLevel(key,overviewLevel,patch)} onItemEdit={updateItem}
         onDetails={key=>{setDoseLevelByKey(v=>({...v,[key]:overviewLevel}));setEditingSelectedKey(current=>current===key?null:key)}} onActions={mobileFlow?key=>{setActionKey(key);setMovePartOpen(false)}:undefined} activeDetails={editingSelectedKey} rowIssue={key=>{const ex=selected.find(ex=>ex.key===key);return ex?issueFor(ex):null}} unified={mobileFlow}/>}
       <div className="wizard-dose-exercises gg-compact-advanced-exercises">{selected.map((ex,i)=>{const level=doseLevelByKey[ex.key]||'rx';const dose=(ex.levels||makeLevels(ex.reps,ex.prescription_profiles||{}))[level]||makeLevels(ex.reps,ex.prescription_profiles||{})[level];const update=patch=>updateDirectLevel(ex.key,level,patch);const summary=(key)=>{const d=(ex.levels||makeLevels(ex.reps,ex.prescription_profiles||{}))[key]||{};const load=d.loadMode==='kg'?prescribedKgLabel(d,'common',ex):d.loadMode==='percent'&&d.percent1rm?d.percent1rm+' % 1RM':d.loadMode==='rir'&&(d.rirRange||d.rir!=='')?'RIR '+(d.rirRange||d.rir):d.loadMode==='bodyweight'?'Kroppsvekt':'';return [ex.is_rest?'Pause · '+(Number(ex.pauseSeconds)||30)+' sek':ex.is_complex?(d.reps||5)+' komplekssyklusar':isRow(ex)?(ex.rowValue||'–')+' '+ex.rowUnit:d.reps?d.reps+' reps':'Ikkje dosert',prescribedHeightLabel(d),d.durationSeconds?d.durationSeconds+' sek':'',d.distanceMeters?d.distanceMeters+' m':'',d.calories?d.calories+' cal':'',load,].filter(Boolean).join(' · ')};return ((!isComposite||activeLogicalPart?.blockIds.includes(ex.blockId))&&editingSelectedKey===ex.key)?<FocusDoseSheet key={ex.key} mobile={mobileFlow} name={ex.name} onClose={()=>setEditingSelectedKey(null)}><article className="wizard-dose-card" key={ex.key}>
       <div className="gg-dose-card-bar"><button type="button" className="wizard-dose-card-head" aria-expanded={editingSelectedKey===ex.key} onClick={()=>setEditingSelectedKey(current=>current===ex.key?null:ex.key)}><span className="wod-order">{i+1}</span><strong>{ex.name}</strong><span className="wizard-dose-card-summary">{doseSummary(ex,overviewLevel)}</span><span>{editingSelectedKey===ex.key?'⌃':'⌄'}</span></button><div className="gg-reorder-buttons"><button type="button" aria-label={`Flytt ${ex.name} opp`} title="Flytt opp" disabled={!canMoveExercise(ex.key,-1)} onClick={()=>moveByKey(ex.key,-1)}><ArrowUp size={17}/></button><button type="button" aria-label={`Flytt ${ex.name} ned`} title="Flytt ned" disabled={!canMoveExercise(ex.key,1)} onClick={()=>moveByKey(ex.key,1)}><ArrowDown size={17}/></button></div></div>
       {issueFor(ex)&&<small className="gg-architect-error" role="status">{issueFor(ex)}</small>}{editingSelectedKey===ex.key&&!ex.erg_max&&<div className="wizard-dose-card-body">{mobileFlow&&libraryCategory==='warmup'&&!ex.is_rest&&<label>Del av oppvarming<select value={ex.warmup_phase||'specific_prep'} onChange={e=>updateItem(ex.key,{warmup_phase:e.target.value})}><option value="specific_prep">Felles oppvarming</option><option value="movement_rehearsal">Fri teknisk innøving</option></select></label>}{ex.is_complex&&<div className="wizard-dose-complex-sequence"><strong>Kompleksrekkjefølgje</strong><ol>{ex.complex_steps.map((step,stepIndex)=><li key={stepIndex}>{step.reps} × {step.name}</li>)}</ol></div>}
         {!mobileFlow&&isComposite&&<label>Øktdel<select value={ex.blockId||compositeBlocks[0].id} onChange={e=>updateItem(ex.key,{blockId:e.target.value})}>{compositeBlocks.map((block,index)=><option key={block.id} value={block.id}>{blockName(block,index)}</option>)}</select></label>}
         {!mobileFlow&&!ex.is_rest&&usesSetsForItem(ex)&&<label className="gg-architect-sets">Sett · {level.toUpperCase()}<input type="number" min="1" max="30" value={dose.sets??''} onChange={e=>update({sets:e.target.value})}/></label>}
          {ex.is_rest?<label className="wizard-dose-pause">Pausevarigheit · sekund<input type="number" min="1" max="3600" value={ex.pauseSeconds||'30'} onChange={e=>updateItem(ex.key,{pauseSeconds:e.target.value})}/></label>:<><QuickDoseLevels exercise={ex} isStationCircuit={isStationItem(ex)||isOptionalTimedReps(ex)||isInterval} updateLevel={updateDirectLevel} updateItem={updateItem} copyRxToLevels={copyRxToLevels} compact={mobileFlow} activeLevel={level} onLevel={id=>setDoseLevelByKey(v=>({...v,[ex.key]:id}))} allowSets={usesSetsForItem(ex)||canUsePrepSets(ex)} roundTarget={deathByItem(ex)}/>{(canUsePrepAlternative(ex)||ex.prepAlternatives?.length>0)&&<details className="gg-klar-alternative" open={ex.prepAlternatives?.length>0||undefined}><summary>Alternativ øving · same tid</summary><small>Vel éi øving før klokka startar.</small>{ex.prepAlternatives?.map(a=><div key={a.exercise_id}><span>{a.exercise_name}</span><button type="button" className="text-button" onClick={()=>updateItem(ex.key,{prepAlternatives:ex.prepAlternatives.filter(v=>v.exercise_id!==a.exercise_id)})}>Fjern</button></div>)}{canUsePrepAlternative(ex)&&!ex.prepAlternatives?.length&&exercises.filter(a=>a.is_active!==false&&a.id!==ex.id&&prepCardioExercise(a)&&!isRow(a)).slice(0,8).map(a=><button type="button" className="secondary-button" key={a.id} onClick={()=>updateItem(ex.key,{prepAlternatives:[prepAlternativeIdentity(a)]})}><Plus size={16}/> {a.name}</button>)}</details>}{mobileFlow&&priorProgrammedReps(ex,level)&&<button type="button" className="text-button" onClick={()=>update({reps:priorProgrammedReps(ex,level).value})}>Bruk {priorProgrammedReps(ex,level).value} reps frå førre opplegg</button>}{mobileFlow&&allowsTimedReps(ex)&&<label>Mengd<select value={ex.repsMode||"fixed"} onChange={e=>updateItem(ex.key,{repsMode:e.target.value})}><option value="fixed">Fast reps</option><option value="amrap">Maks reps</option></select></label>}<details className="gg-dose-advanced gg-focus-details"><summary>Tempo, variant og instruksjon (valfritt)</summary>{!mobileFlow&&<div className="wizard-dose-level-tabs">{[{id:'rx',label:'RX'},{id:'scaled',label:'Scaled'},{id:'foundation',label:'Foundation'}].map(x=><button type="button" key={x.id} className={level===x.id?'active':''} onClick={()=>setDoseLevelByKey(v=>({...v,[ex.key]:x.id}))}>{x.label}</button>)}</div>}
        {!mobileFlow&&doseFieldsFor(ex).load&&<div className="wizard-dose-suggestion"><strong>Øvingsprofil · {ex.prescription_profiles?.variant_label||ex.equipment||'Uspesifisert variant'}</strong><span>{dose.loadKgMen!==''||dose.loadKgWomen!==''?'Standardverdiar frå øvingsbiblioteket':'Ingen standardverdiar registrerte for dette nivået.'}</span><small>PT-konfigurerte verdiar per øving og variant – ikkje automatisk skalerte frå RX.</small></div>}
        <div className="wizard-dose-fields">
          
           {!mobileFlow&&usesSetsForItem(ex)&&<label>Sett<input type="number" min="1" max="30" value={dose.sets??''} onChange={e=>update({sets:e.target.value})} placeholder="T.d. 3"/></label>}
           {!mobileFlow&&!deathByItem(ex)&&!ex.amrap_ladder&&!isRow(ex)&&(!doseFieldsFor(ex).distance||ex.is_complex)&&(!(isStationItem(ex)||isInterval)||(ex.repsMode||'fixed')==='fixed')&&<label>{ex.is_complex?'Komplekssyklusar':'Reps / mengd'}<input type="text" inputMode="numeric" pattern="[0-9]+([-/][0-9]+)*" value={dose.reps??''} onChange={e=>update({reps:e.target.value})} placeholder={ex.is_complex?'T.d. 5':'T.d. 10 eller 21-15-9'}/></label>}
           {!mobileFlow&&isRow(ex)&&<><label>Roing · mengd<input type="number" min="1" value={ex.rowValue||''} onChange={e=>updateItem(ex.key,{rowValue:e.target.value})} placeholder="T.d. 500"/></label><label>Eining<select value={ex.rowUnit||'m'} onChange={e=>updateItem(ex.key,{rowUnit:e.target.value})}><option value="m">Meter</option><option value="cal">Kaloriar</option><option value="s">Sekund</option><option value="min">Minutt</option></select></label></>}
          
          {(!mobileFlow||quickDoseMetricFor(ex)!=="time")&&doseFieldsFor(ex).time&&<label>Varigheit (sek.)<input type="number" min="1" value={dose.durationSeconds||''} onChange={e=>update({durationSeconds:e.target.value})} placeholder="T.d. 30"/></label>}
           {(!mobileFlow||quickDoseMetricFor(ex)!=="distance")&&!isRow(ex)&&doseFieldsFor(ex).distance&&<label>Distanse (meter)<input type="number" min="1" value={dose.distanceMeters||''} onChange={e=>update({distanceMeters:e.target.value})} placeholder="T.d. 500"/></label>}
           {(!mobileFlow||quickDoseMetricFor(ex)!=="calories")&&!isRow(ex)&&doseFieldsFor(ex).calories&&<label>Kaloriar (cal)<input type="number" min="1" value={dose.calories||''} onChange={e=>update({calories:e.target.value})}/></label>}
           {!mobileFlow&&allowsTimedReps(ex)&&<div className="gg-fw-choice-field"><strong>Doseringstype</strong><DnaChoice label="Doseringstype" value={ex.repsMode||'fixed'} onChange={value=>updateItem(ex.key,{repsMode:value})} options={[{value:'fixed',label:'Fast reps'},{value:'amrap',label:'Maks reps'}]}/></div>}
          {!mobileFlow&&doseFieldsFor(ex).load&&<label>Belastningsmetode<select value={dose.loadMode||'none'} onChange={e=>update({loadMode:e.target.value})}><option value="none">Ikkje oppgitt</option><option value="kg">Fast vekt (kg)</option><option value="percent">% av 1RM</option><option value="rir">RIR – repetisjonar i reserve</option><option value="bodyweight">Kroppsvekt</option></select></label>}
          {!mobileFlow&&dose.loadMode==='kg'&&doseFieldsFor(ex).load&&<><label>Vekt menn (kg)<input type="number" min="0" step="0.5" value={dose.loadKgMen??''} onChange={e=>update({loadKgMen:e.target.value})}/></label><label>Vekt kvinner (kg)<input type="number" min="0" step="0.5" value={dose.loadKgWomen??''} onChange={e=>update({loadKgWomen:e.target.value})}/></label></>}
          {!mobileFlow&&dose.loadMode==='percent'&&doseFieldsFor(ex).load&&<label>Prosent av 1RM (%)<input type="number" min="1" max="150" value={dose.percent1rm||''} onChange={e=>update({percent1rm:e.target.value})}/></label>}
          {!mobileFlow&&dose.loadMode==='rir'&&doseFieldsFor(ex).load&&<label>RIR · repetisjonar i reserve<input type="text" inputMode="text" value={dose.rirRange??(dose.rir??'')} onChange={e=>update({rirRange:e.target.value,rir:''})} placeholder="T.d. 2–4"/><small>Utøvaren vel vekt sjølv. 0 = ingen reps igjen. -1 er ein særskild PT-markør for arbeid utover failure.</small></label>}
          
           {(isTimed?emomLayout==='legacy':isEmomFormat(itemPart(ex)?.format)&&!['all','rotate'].includes(itemPart(ex)?.emomLayout))&&<label>Intervallnummer / oppgåve<input value={ex.minuteSlot||''} onChange={e=>updateItem(ex.key,{minuteSlot:e.target.value})} placeholder="T.d. 1, 2 eller 3 · tomt = roter"/></label>}
          {doseFieldsFor(ex).tempo&&<label>Tempo<input type="text" value={dose.tempo||''} onChange={e=>update({tempo:e.target.value})} placeholder="T.d. 3–1–1–0"/></label>}
           {(format==='Superset'||(isComposite&&compositeBlocks.find(block=>block.id===ex.blockId)?.format==='Superset'))&&<label>Supersett-gruppe<input value={ex.group||'A'} onChange={e=>updateItem(ex.key,{group:e.target.value.toUpperCase().slice(0,2)})}/></label>}{(['Intervall','Row Intervals'].includes(itemPart(ex)?.format||format))&&<label>Pause etter øving · sekund<input type="number" min="0" value={ex.restSeconds||''} onChange={e=>updateItem(ex.key,{restSeconds:e.target.value})}/></label>}
          <label>Alternativ øving / variant<input type="text" value={dose.variant||''} onChange={e=>update({variant:e.target.value})} placeholder="Valfri skalering av rørsla"/></label>
          <label className="wizard-dose-instruction">Instruksjon (valfritt)<textarea rows="2" value={dose.instruction||''} onChange={e=>update({instruction:e.target.value})} placeholder="Teknikk, krav og gjennomføring …"/></label>
         </div>
        <div className="wizard-dose-copy"><span>{level==='rx'?'Føreskriven standard':level==='scaled'?'Tilpassa nivå':'Grunnnivå'}</span><span>Verdiane er uavhengige per nivå</span></div></details>
         </>}
        </div>}
      </article></FocusDoseSheet>:null})}</div>
      {mobileFlow&&<section className="gg-wod-next-part" aria-label="Neste WOD-del" hidden={!showArchitectMenu}>
       {renderAmrapMatrix(isComposite?targetBlockId:'main')}
       {!hasAmrapLadder(activeLogicalPart)&&(shownItems.length>1||canRoundPattern(activeLogicalPart||logicalParts[0]))&&<details className="gg-row-more gg-shared-toggle"><summary>Felles dosering og rundar</summary>{sharedDoseControls}</details>}
       <details className="gg-wod-extra-actions"><summary>Fleire val for delen</summary><div className="gg-wod-extra-buttons" onClick={e=>{if(e.target.closest('button:not(:disabled)'))setShowArchitectMenu(false)}}><button type="button" className="gg-wod-repeat-part" disabled={!shownItems.length||isComposite&&compositeBlocks.length>=8} onClick={repeatPreviousPart}><Copy size={17} aria-hidden="true"/> Gjenta delen</button><button type="button" disabled={!!warmupBlocks.length} onClick={()=>{setWarmupInfo(null);setWarmupPicker(true)}}>Hent oppvarming</button><button type="button" onClick={()=>setPartAddPicker(true)}>Hent WOD frå biblioteket</button><button type="button" onClick={addPause}>Legg til pause</button>{canAddComplex(isComposite?activeArchitectPart?.format:format)&&<button type="button" onClick={()=>setComplexDraftBlock(isComposite?targetBlockId:'a')}>Legg til kompleks</button>}</div><details className="gg-wod-expert-settings"><summary>Avanserte delinnstillingar</summary>{renderPartAdvanced()}{renderComplexAdvanced()}</details></details></section>}
      
       {!mobileFlow&&<p className="wizard-dose-summary-note">RX, Scaled og Foundation blir lagra som separate doseringsnivå for kvar øving.</p>}
      <div className="wizard-stage-actions gg-workspace-save-actions">{!mobileFlow&&<button type="button" className="secondary-button" onClick={()=>setWizardStep(2)}>Øvingsrekkjefølgje</button>}<button type="button" className="primary-button" disabled={mobileFlow&&(busy||loading||!selected.length)} onClick={()=>mobileFlow?navigateMobileStage(4):goToStep(4)}>{mobileFlow?"Sjå WOD":"Lagringsval"}{mobileFlow&&<ArrowRight size={16} aria-hidden="true"/>}</button></div>
     </div>}{wizardStep===4&&<div className="wizard-publish-stage wizard-final-stage">{!mobileFlow&&<div className="wizard-stage-intro"><strong>{personalBuilder?'Lagre eiga økt':assignedClientId&&!canPublishWod?'Ferdigstilling og tildeling':'Ferdigstilling og publisering'}</strong><span>{personalBuilder?'Økta blir ikkje publisert for andre medlemmar.':assignedClientId&&!canPublishWod?'WOD-en blir lagra privat og tildelt den valde kunden.':'Kontroller WOD-en før du lagrar eller publiserer han.'}</span></div>}{formatAdvice&&<div className="wod-help"><strong>Fast arbeid og kvile?</strong><p>{formatAdvice.workSeconds}/{formatAdvice.restSeconds} sek · {fixedIntervalLabel(formatAdvice)}. EMOM: {clockLabel(formatAdvice.sourceSeconds)}. Siste kvilepause fell bort ved byte.</p><button type="button" className="secondary-button" onClick={useIntervalAdvice}>Byt til intervall</button></div>}{isInterval&&<p className="wod-help">{fixedIntervalLabel(intervalPlan)}</p>}{!mobileFlow&&<section className="wod-final-preview"><div><span className="wod-classic-kicker">WOD-FØREHANDSVISNING</span><h2>{name||'Namlaus WOD'}</h2><p>{format} · {isComposite?Math.round(compositeTotalSeconds(compositeBlocksWithItems)/60)+' min':isAmrap?(timeCap?timeCap+' min':'Open AMRAP'):isForTime?(timeCap?timeCap+' min':'Fri tid'):isElapsedFormat?'Medgått tid':minutes+' min'} · {selected.length} øvingar</p></div>{isComposite&&<div className="gg-composite-final-list">{compositeBlocks.map((block,index)=><div key={block.id} className="gg-composite-final-block"><strong>Del {logicalPartLabel(compositeBlocks,index)} · {block.format} · {Math.floor(compositeBlockDuration(block,selected.filter(ex=>ex.blockId===block.id&&!ex.is_rest).length)/60)}:{String(compositeBlockDuration(block,selected.filter(ex=>ex.blockId===block.id&&!ex.is_rest).length)%60).padStart(2,'0')} min:sek</strong><small>{selected.filter(ex=>ex.blockId===block.id).map(ex=>ex.name).join(' · ')||'Ingen øvingar'}</small></div>)}</div>}<ol>{selected.map((ex,i)=><li key={ex.key}><strong>{i+1}. {ex.name}</strong>{ex.is_complex&&<small className="wod-complex-sequence">{formatComplexSequence(ex.complex_steps)}</small>}{ex.is_rest?<span>Pause · {Number(ex.pauseSeconds)||30} sek</span>:isStationCircuit?<span>{ex.repsMode==='amrap'?'AMRAP · maks reps':(ex.reps||'–')+' reps'} · {stationWork}s arbeid{ex.levels?.[doseLevelByKey[ex.key]||'rx']?.heightCm?' · '+ex.levels[doseLevelByKey[ex.key]||'rx'].heightCm+' cm':''}</span>:<div className="wod-final-level-doses">{['rx','scaled','foundation'].map(level=>{const d=ex.levels?.[level]||{};const parts=[d.sets?d.sets+' sett':'',deathByItem(ex)?'Rundemål: '+deathByPreview(ex):ex.is_complex?(d.reps||5)+' komplekssyklusar':d.reps?d.reps+' reps':'',prescribedHeightLabel(d),d.durationSeconds?d.durationSeconds+' sek':'',d.distanceMeters?d.distanceMeters+' m':'',d.calories?d.calories+' cal':'',d.loadMode==='kg'?[d.loadKgMen?'M '+d.loadKgMen+' kg':'',d.loadKgWomen?'K '+d.loadKgWomen+' kg':''].filter(Boolean).join(' / '):d.loadMode==='percent'&&d.percent1rm?d.percent1rm+' % 1RM':d.loadMode==='rir'&&(d.rirRange||d.rir!=='')?'RIR '+(d.rirRange||d.rir):d.loadMode==='bodyweight'?'Kroppsvekt':'',d.tempo?'Tempo '+d.tempo:'',d.variant?'Variant: '+d.variant:'',d.instruction||''].filter(Boolean).join(' · ');return <span key={level}><b>{level.toUpperCase()}</b> · {parts||'Ikkje dosert'}</span>})}</div>}</li>)}</ol><p>{stimulus}</p></section>}<label>{personalBuilder?"Kategori":"Type i medlemsbiblioteket"}<select value={libraryCategory} onChange={e=>setLibraryCategory(e.target.value)}><option value="warmup">Oppvarming-WOD</option><option value="standard">Standard-WOD</option><option value="benchmark">Benchmark-WOD</option><option value="assessment">Test og evaluering</option><option value="rehab">Rehabilitering / tilpassa</option><option value="recovery">Restitusjon og mobilitet</option><option value="other">Anna / spesialøkt</option>{reusableCategories.map(category=><option key={category} value={category}>{category}</option>)}<option value="custom">+ Ny kategori …</option></select></label>{libraryCategory==='custom'&&<FloatingLabelInput label="Namnet på kategorien" value={customLibraryCategory} onChange={e=>setCustomLibraryCategory(e.target.value)} maxLength={40} placeholderText="Skriv kategorinamn" required/>}{planContext?<p className="wod-help">Endringa gjeld berre denne planøkta. Original-WOD blir bevart.</p>:personalBuilder?<p className="wod-help">Administrator og leiar kan sjå økta i PT Studio.</p>:canPublishWod&&mobileFlow&&!editingWodId&&!assignedClientId?null:canPublishWod?<label className={"wod-publish-toggle"+(mobileFlow&&canPublishWod&&!editingWodId&&!planContext&&!assignedClientId?" gg-publish-choice-inline":"")}><input type="checkbox" checked={publishToMembers} onChange={e=>setPublishToMembers(e.target.checked)}/> Publiser for medlemmer</label>:<p className="wod-help">PT-WOD blir lagra privat. Når du byggjer for ein kunde, blir WOD-en tildelt kunden utan å bli publisert i medlemsbiblioteket.</p>}{officeMode&&officeReview&&<section className="gg-werkstatt-preview" aria-label="STACHELDRAHT godkjenning"><h4>STACHELDRAHT · Zweitprüfung</h4><strong>{officeReview.name} · {officeReview.diff.length} endra felt</strong><p>{editingWodId?'Ei oppdatering kan påverka framtidige tildelingar. Lag ny kopi dersom originalen skal bevarast.':'Ny WOD. Ingen eksisterande WOD blir overskriven.'}</p>{officeReview.diff.map(d=><details key={d.field}><summary>{d.field}</summary><div className="gg-werkstatt-table-wrap"><table><thead><tr><th>Før</th><th>Etter</th></tr></thead><tbody><tr><td><pre className="gg-librarium-pre">{JSON.stringify(d.before,null,2)}</pre></td><td><pre className="gg-librarium-pre">{JSON.stringify(d.after,null,2)}</pre></td></tr></tbody></table></div></details>)}<label><input type="checkbox" checked={officeApproved} disabled={busy} onChange={e=>setOfficeApproved(e.target.checked)}/> Eg godkjenner akkurat denne arbeidskopien.</label><div className="gg-werkstatt-toolbar"><button type="button" className="primary-button" disabled={!officeApproved||busy} onClick={e=>save(e,{approvedFingerprint:officeReview.fingerprint})}>Freigabe · send til app</button><button type="button" className="secondary-button" disabled={busy} onClick={()=>{setOfficeReview(null);setOfficeApproved(false)}}>Avbryt kontroll</button></div></section>}{mobileFlow&&onLaunchWod&&!officeMode&&!assignedClientId&&!planContext&&!editingWodId&&!betaMode&&<button type="button" className="secondary-button gg-quick-start-wod" disabled={busy||!selected.length||!name.trim()} onClick={e=>save(e,{publishOverride:false,launchAfterSave:true})} aria-label="Lagra privat og start økta →">Lagra privat og start økta <ArrowRight size={18} aria-hidden="true"/></button>}<div className="wizard-stage-actions"><button type="button" className="secondary-button" onClick={()=>setWizardStep(mobileFlow?2:3)}>{mobileFlow?"Tilbake":"Tilbake til dosering"}</button>{betaMode?<button className="primary-button" type="button" disabled={busy||!selected.length||!name.trim()} onClick={e=>save(e)}>Bruk i timeren</button>:mobileFlow&&canPublishWod&&!editingWodId&&!planContext&&!assignedClientId?<><button type="button" className={publishToMembers?"secondary-button":"primary-button"} disabled={busy||!selected.length||!name.trim()} onClick={e=>save(e,{publishOverride:false})}>Lagra kladd</button><button type="button" className={publishToMembers?"primary-button":"secondary-button"} disabled={busy||!selected.length||!name.trim()} onClick={e=>save(e,{publishOverride:true})}>Publiser ✓</button></>:<button type={mobileFlow?"button":"submit"} onClick={mobileFlow?e=>save(e):undefined} className="primary-button" disabled={busy||!selected.length||!name.trim()}><Save size={16}/>{busy?'Lagrar …':projectDraft?'Lagra validert arbeidskopi':planContext?'Lagra for '+planContext.clientName:editingWodId?'Lagre endringar':assignedClientId&&canPublishWod&&publishToMembers?'Publiser og tildel WOD':canPublishWod&&publishToMembers?'Publiser WOD':assignedClientId?'Lagre og tildel WOD':personalBuilder?'Lagre mi økt':'Lagre WOD som utkast'}</button>}</div></div>}
    </form>
   </aside>
   {!mobileFlow&&wizardStep!==4&&<aside className="wod-live-preview gg-architect-legacy-preview">
    <div className="wod-live-preview-head"><span className="wod-classic-kicker">LIVE WOD</span><strong>{selected.length} / {isStationCircuit?stationCount:'∞'} øvingar</strong></div>
    <h4>{name||'Namlaus WOD'}</h4>
    <div className="wod-live-meta"><span>{format}</span><span>{isStationCircuit?stationWork+'s arbeid / '+stationTransition+'s byte':isComposite?Math.round(compositeTotalSeconds(compositeBlocksWithItems)/60)+' min':isAmrap?(timeCap?timeCap+' min':'Open'):isForTime?(timeCap?timeCap+' min':'Fri tid'):isInterval&&intervalPlan?clockLabel(intervalPlan.totalSeconds)+' min:sek':minutes+' min'}</span></div>
    {isStationCircuit&&<div className="wod-live-station-meta">{stationCount} stasjonar · {stationRounds} rundar</div>}
    <ol className="wod-live-exercises">{selected.map((ex,i)=><li key={ex.key}><span className="wod-live-number">{i+1}</span><div><strong>{ex.name}</strong>{ex.is_complex&&<small className="wod-complex-sequence">{formatComplexSequence(ex.complex_steps)}</small>}<small>{ex.is_rest?`Pause · ${Number(ex.pauseSeconds)||30} sek`:deathByItem(ex)?'Rundemål: '+deathByPreview(ex):isStationCircuit?(ex.repsMode==='amrap'?'AMRAP':(doseForItem(ex).reps||ex.reps||'Reps ikkje sett')+' reps'):showSets?ex.sets.length+' sett':isRow(ex)?(ex.rowValue||'Dosering manglar')+' '+ex.rowUnit:(doseForItem(ex).reps||ex.reps||'Dosering manglar')+' reps'}</small></div></li>)}</ol>
    {!selected.length&&<p className="wod-live-empty">Vel øvingar i biblioteket. Dei kjem opp her i rett rekkjefølgje.</p>}
    {stimulus&&<div className="wod-live-footer"><span>Treningsmål</span><p>{stimulus}</p></div>}
   </aside>}
  </div></div>}
 </div>
}
