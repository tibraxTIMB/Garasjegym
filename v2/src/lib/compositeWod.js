import {blockInstruction,instructionTimerSettings} from './partInstruction.js'
import {sharedRoundReps} from './roundReps.js'
import {chipperConfirmedTotals} from './chipperProgress.js'
import {samspelConfig,samspelNoncompetitive,samspelQuality,samspelEmom,samspelEmomComplete,samspelDouble,samspelClockedEmom,doubleEmomComplete,doubleEmomOpportunity,samspelStrength,samspelStrengthComplete,samspelRelay,relayTotal,samspelChipper,teamChipperComplete,teamChipperProgress,teamChipperTotals,samspelIssue,samspelParticipantResults,samspelResultIssue,normalizeSamspelSwaps} from './samspel.js'
import {complexResultSummary} from './wodComplexes.js'
// Multi-part workouts reuse the existing WOD engine and Timer for each part.
// No separate timer is introduced. Blocks, pauses and outcomes live in the WOD schema.
import { emomIntervalSeconds, isEmomFormat, emomLayoutSlots, emomPrescribedSetCount } from './wodEngine.js'
export const COMPOSITE_FORMAT = 'Samansett økt'
export const COMPOSITE_BLOCK_FORMATS = [
 'AMRAP','For Time','Chipper','Couplet','Triplet','Ladder','Death By',
 'EMOM','E1MOM','E1.25MOM','E2MOM','E3MOM','E4MOM','E5MOM','E6MOM','E7MOM',
 'Intervall','Tabata','Row Intervals','Stasjonssirkel',
 'Strength','Superset','Complex','Eigen økt',
]
export const COMPOSITE_INTERVAL_FORMATS = ['Intervall','Tabata','Row Intervals']
export const COMPOSITE_STRENGTH_FORMATS = ['Strength','Superset','Complex']
export const COMPOSITE_FOR_TIME_FORMATS = ['For Time','Chipper','Couplet','Triplet','Ladder']

export const defaultCompositeBlocks = () => [
 {id:'a',title:'Del A',format:'EMOM',emomIntervalSeconds:180,minutes:9,transitionMode:'manual',transitionSeconds:0},
 {id:'b',title:'Del B',format:'AMRAP',minutes:8,transitionMode:'manual',transitionSeconds:0},
]

export function compositeIntervalMinutes(format,block=null) {
 return isEmomFormat(format)?emomIntervalSeconds(format,{work_every_seconds:block?.emomIntervalSeconds??block?.interval?.work_every_seconds,work_every_minutes:block?.interval?.work_every_minutes})/60:null
}

// Keep the editor value and legacy engine interval in agreement.
export function normalizeCompositeEmom(block) {
 if(!isEmomFormat(block?.format))return block
 const seconds=Math.round(compositeIntervalMinutes(block.format,block)*60)
 const interval={...block.interval,work_every_seconds:seconds,work_every_minutes:seconds/60,work_seconds:seconds,rest_seconds:0,intervalSeconds:seconds,intervalMinutes:seconds/60}
 const duration=compositeBlockDuration(block,block.itemsCount||1)
 const slots=Math.floor(duration/seconds)
 const title=String(block.title||'').replace(/^E\d+(?:\.\d+)?MOM\s+\d+(?:\.\d+)?\s*·\s*\d+\s+sett$/i,()=> (seconds%60===0?'E'+seconds/60+'MOM':'EMOM '+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'))+' '+duration/60+' · '+slots+' sett')
 return {...block,emomIntervalSeconds:seconds,interval,duration_seconds:duration,title}
}
export function updateCompositeEmom(block,patch) {
 const next={...block,...patch}
 if(!isEmomFormat(next.format))return next
 if(Object.hasOwn(patch,'emomIntervalSeconds')){
  const seconds=Number(patch.emomIntervalSeconds)
  if(!Number.isInteger(seconds)||seconds<5||seconds>3600)return next
  const oldSeconds=Math.round(compositeIntervalMinutes(block.format,block)*60)
  const duration=compositeBlockDuration(block,block.itemsCount||1)
  // For individual training preserve the planned number of intervals; time can be changed separately.
  if(!block.samspel&&!Object.hasOwn(patch,'minutes')&&oldSeconds>0&&duration>0&&duration%oldSeconds===0)next.minutes=duration/oldSeconds*seconds/60
 }
 return normalizeCompositeEmom(next)
}
export function compositeBlockDuration(block, itemsCount=1) {
 if(block?.session_timer_settings&&Number.isFinite(block.session_duration_seconds))return Math.max(0,block.session_duration_seconds)
 const format=String(block?.format||'')
 // Older saved block engines only carried duration_seconds, not minutes/round settings.
 if(block?.minutes==null && Number(block?.duration_seconds)>0)return Math.round(Number(block.duration_seconds))
 if(COMPOSITE_INTERVAL_FORMATS.includes(format) || format==='Stasjonssirkel'){
  const work=Math.max(1,Math.floor(Number(block?.workSeconds) || (format==='Tabata'?20:45)))
  const rest=Math.max(0,Math.floor(Number(block?.restSeconds ?? (format==='Tabata'?10:15))))
  const rounds=Math.max(1,Math.floor(Number(block?.rounds) || (format==='Tabata'?8:3)))
  const slots=Math.max(1,Math.floor(Number(itemsCount)||1))
  const total=rounds*slots
  return work*total+rest*Math.max(0,total-(COMPOSITE_INTERVAL_FORMATS.includes(format)&&block?.includeFinalRest===true?0:1))
 }
 return Math.max(0,Math.round(Number(block?.minutes || 0)*60))
}

export function compositeTransitionSeconds(block) {
 return block?.transitionMode==='timed' ? Math.max(0,Math.floor(Number(block?.transitionSeconds)||0)) : 0
}

// Shared clock v1: a confirmed For Time/Chipper buy-in and one remaining-time AMRAP.
export function sharedBuyInCap(blocks=[]){
 if(!Array.isArray(blocks)||blocks.length!==2)return 0
 const [a,b]=blocks,cap=Number(a.shared_cap_seconds)
 return Number.isSafeInteger(cap)&&cap>=60&&cap<=10800&&['For Time','Chipper'].includes(a.format)&&b.format==='AMRAP'&&!a.warmup_group&&!b.warmup_group&&!a.session_timer_settings&&!b.session_timer_settings&&!a.samspel&&!b.samspel&&a.transitionMode!=='timed'&&!b.shared_cap_seconds?cap:0
}
export function sharedBuyInRemaining(blocks,results={},index=0){
 const cap=sharedBuyInCap(blocks)
 if(!cap)return null
 return Math.max(0,cap-(index===0?0:Math.max(0,Math.floor(Number(results[0]?.elapsed)||0))))
}
function singleShuttleConfirmation(block){
 return !!block?.shared_cap_seconds&&block.format==='For Time'&&block.collaboration==='you_go_i_go'&&/Stadfest éin gong etter alle lengdene/.test(blockInstruction(block))
}
export function sharedBuyInCanAdvance(blocks,snapshot){
 const cap=sharedBuyInCap(blocks)
 return !!cap&&['FULLFØRT','FERDIG'].includes(snapshot?.phase)&&Number.isFinite(Number(snapshot.elapsed))&&Number(snapshot.elapsed)>=0&&Number(snapshot.elapsed)<cap&&(blocks[0].format!=='Chipper'||snapshot.chipper_all_goals_confirmed===true)&&!(Number(blocks[0].rounds)>0&&(Number(snapshot.roundsCompleted)||0)<(singleShuttleConfirmation(blocks[0])?1:Number(blocks[0].rounds)))&&!(Number(snapshot.guided_rep_total)>0&&Number(snapshot.guided_rep_count)<Number(snapshot.guided_rep_total))
}
export function compositeTotalSeconds(blocks) {
 const cap=sharedBuyInCap(blocks);if(cap)return cap
 return (blocks||[]).reduce((total,block,index)=>total+
  compositeBlockDuration(block,block?.itemsCount||block?.items?.length||block?.stationCount||1)+
  (index<(blocks.length-1)?compositeTransitionSeconds(block):0),0)
}

export function isOpenTechniquePart(block){
 return block?.format==='Eigen økt'&&block.flowPurpose==='build'&&block.prep_countdown!==true&&!block.samspel
}

export function validateCompositeBlocks(blocks,items=[],{minimumParts=2}={}) {
 if (!Array.isArray(blocks) || blocks.length<minimumParts || blocks.length>8) return 'Ei samansett økt må ha '+minimumParts+'–8 delar.'
 if(blocks.some(b=>b.shared_cap_seconds!=null&&b.shared_cap_seconds!=='')&&!sharedBuyInCap(blocks))return 'Felles tidsramme krev to delar: For Time/Chipper som buy-in og AMRAP utan pause eller særskild Samspel-mal.'
 const ids=new Set()
 for (const [index,block] of blocks.entries()) {
  const title=block?.title||'Del '+(index+1)
  if(!block?.id||ids.has(block.id))return 'Kvar del må ha ein unik ID.'
  ids.add(block.id)
  if(!COMPOSITE_BLOCK_FORMATS.includes(block.format))return title+': vel eit støtta format.'
  if(block.scoreMode&&!BLOCK_SCORE_OPTIONS.some(option=>option.value===block.scoreMode))return title+': ugyldig resultatformat.'
  const minute=Number(block.minutes??'')
  const minimum=isOpenTechniquePart(block)?0:1/60
  if(!Number.isFinite(minute)||minute<minimum||minute>180||Math.abs(Math.round(minute*60)-minute*60)>0.001)return title+': vel inntil 180 minutt (med sekundpresisjon).'
  const exercises=items.filter(item=>(item.blockId||item.block_id)===block.id&&!item.is_rest)
  if(!exercises.length)return title+': legg til minst éi øving.'
  if(block.samspel){const s=compositeSamspelConfig(block);if(!s){if(samspelChipper(block.samspel))return title+': '+(block.samspel.team_totals_only?'Oppgi eitt gyldig felles mål per øving (reps, meter, kaloriar eller sekund).':'Fordelt arbeid krev faste repetisjonar per øving. Vel «Fordel arbeidet» på nytt for blanda måleeiningar.');if(samspelClockedEmom(block.samspel))return title+': Kontroller tidsintervall, tal øvingar og at alle får like mange turar.';if(samspelStrength(block.samspel))return title+': Vel éi styrkeøving med 1–30 sett.';if(samspelRelay(block.samspel))return title+': Vel 2–8 utøvarar og gyldig tidsramme.';return title+': Kontroller gjennomføringsmåten for denne delen.';}const issue=samspelIssue(s,{format:samspelClockedEmom(s)?'EMOM':block.format,participation:s.participant_count===2?'partner':'team',participantCount:s.participant_count,collaboration:samspelChipper(s)?'free_split':samspelRelay(s)?'you_go_i_go':'parallel',items:(samspelDouble(s)||samspelStrength(s)||samspelChipper(s))?items.filter(item=>(item.blockId||item.block_id)===block.id):exercises});if(issue)return title+': '+issue;if(block.scoreMode&&!['auto','none'].includes(block.scoreMode))return title+': bruk Samspel-resultat, ikkje eit ekstra hovudresultat.'}
  const every=compositeIntervalMinutes(block.format,block)
  if(every && Math.round(minute*60)%Math.round(every*60)!==0)return title+': øktlengda må gå opp i intervalla på '+Math.round(every*60)+' sekund.'
  if(block.format==='For Time'&&block.rounds!=null&&String(block.rounds).trim()!==''&&(!Number.isInteger(Number(block.rounds))||Number(block.rounds)<1||Number(block.rounds)>100))return title+': vel 1–100 rundar eller la feltet stå tomt.'
  if(block.format==='Couplet'&&exercises.length!==2)return title+': Couplet krev to øvingar.'
  if(block.format==='Triplet'&&exercises.length!==3)return title+': Triplet krev tre øvingar.'
  if(block.format==='Stasjonssirkel'&&(exercises.length<2||exercises.length>8))return title+': stasjonssirkel krev 2–8 stasjonar.'
  if(block.format==='Death By'){
   const period=Number(block.deathByIntervalSeconds??60),start=Number(block.ladderStart??1),step=Number(block.ladderStep??1)
   if(!Number.isInteger(period)||period<5||period>3600||!Number.isInteger(start)||start<1||!Number.isInteger(step)||step<1)return title+': Death By krev intervall på 5–3600 sekund, startreps og auking over null.'
  }
  if(COMPOSITE_INTERVAL_FORMATS.includes(block.format)&&exercises.length>8)return title+': intervall støttar høgst åtte øvingar.'
  if((COMPOSITE_INTERVAL_FORMATS.includes(block.format)||block.format==='Stasjonssirkel')&&items.some(item=>(item.blockId||item.block_id)===block.id&&item.is_rest))return title+': bruk feltet for arbeid/kvile, ikkje Pause som ekstra stasjon.'
  if(COMPOSITE_INTERVAL_FORMATS.includes(block.format)||block.format==='Stasjonssirkel'){
   const rounds=Number(block.rounds ?? (block.format==='Tabata'?8:3))
   const work=Number(block.workSeconds ?? (block.format==='Tabata'?20:45))
   const rest=Number(block.restSeconds ?? (block.format==='Tabata'?10:15))
   if(!Number.isInteger(rounds)||rounds<1||rounds>30||!Number.isInteger(work)||work<1||work>600||!Number.isInteger(rest)||rest<0||rest>600)
    return title+': kontroller tal rundar og arbeid/kvile (sekund).'
  }
  if(!['manual','timed',undefined,null].includes(block.transitionMode))return title+': ugyldig overgang.'
  if(index<blocks.length-1&&block.transitionMode==='timed'){
   const seconds=Number(block.transitionSeconds)
   if(!Number.isInteger(seconds)||seconds<1||seconds>3600)return title+': pause mellom delane må vera 1–3600 sekund.'
  }
 }
 if(items.some(item=>!ids.has(item.blockId||item.block_id)))return 'Alle øvingar må høyra til ein gyldig øktdel.'
 return ''
}

export function compositeBlockForTimer(block,index=0){
 const items=Array.isArray(block?.items)?block.items:[]
 const every=compositeIntervalMinutes(block.format,block)
 const duration=compositeBlockDuration(block,items.filter(x=>!x.is_rest).length||items.length)
 const slots=every?Math.floor(duration/Math.round(every*60)):0
 return {
  ...normalizeCompositeEmom(block), ...(block.samspel?{samspel:compositeSamspelConfig(block)||block.samspel}:{}), title:block.title||'Del '+(index+1),
  duration_seconds:duration,
  items:every&&!block.samspel&&!block.session_timer_settings&&['all','rotate'].includes(block.emomLayout)?items.map(item=>({...item,minute_slot:emomLayoutSlots(block.emomLayout,duration,Math.round(every*60),item.minute_slot)})):every&&!block.session_preserve_items&&!samspelDouble(block.samspel)?items.map(item=>({...item,minute_slot:item.minute_slot||Array.from({length:slots},(_,i)=>i+1).join(',')})):items,
 }
}

/** Build the block settings consumed by the existing Timer, not a new timer. */
export function compositeTimerConfig(block) {
 const current=compositeBlockForTimer(block)
 if(current.session_timer_settings){const seconds=current.duration_seconds;return {format:current.format,minutes:String(Math.floor(seconds/60)),seconds:String(seconds%60),timerSettings:instructionTimerSettings(current.session_timer_settings,current)}}
 const every=compositeIntervalMinutes(current.format,current)
 const interval=COMPOSITE_INTERVAL_FORMATS.includes(current.format)
 const station=current.format==='Stasjonssirkel'
 const deathBy=current.format==='Death By'
 const items=current.items||[]
 const rounds=Number(current.rounds)||(current.format==='Tabata'?8:3)
 const work=Number(current.workSeconds)||(current.format==='Tabata'?20:45)
 const rest=Number(current.restSeconds ?? (current.format==='Tabata'?10:15))
 const stationPlan=station?{
  station_count:items.length,rounds,work_seconds:work,transition_seconds:rest,
  rotation:'all_rotate_together',
  stations:items.map((item,i)=>({...item,station_number:i+1})),
 }:null
 const timedCap=current.format==='AMRAP'||deathBy||every!==null||(['Couplet','Triplet'].includes(current.format)?current.combinationMode!=='Open':COMPOSITE_FOR_TIME_FORMATS.includes(current.format))
 const roundSequence=!current.samspel&&['For Time','AMRAP','EMOM'].includes(current.format)?sharedRoundReps(items):[]
 const plannedRounds=singleShuttleConfirmation(current)?1:current.format==='For Time'?(roundSequence.length||(Number.isInteger(Number(current.rounds))&&Number(current.rounds)>0?Number(current.rounds):null)):null
 const samspel=compositeSamspelConfig(current)
 const schema={
  ...(samspel?{samspel}:{}),
  ...(current.shared_cap_seconds&&current.format==='For Time'&&current.collaboration==='you_go_i_go'&&plannedRounds?{shared_buyin_turns:plannedRounds,...(plannedRounds===1?{shared_buyin_single_confirm:true}:{})}:{}),
  part_instruction:blockInstruction(current),
  prep_countdown:current.prep_countdown===true&&current.flowPurpose==='prep',
  prep_only:['prep','build','recovery'].includes(current.flowPurpose),
  format:current.format,
  include_final_rest:interval&&current.includeFinalRest===true,
  planned_for_time_rounds:plannedRounds,
  ...(roundSequence.length?{round_rep_sequence:roundSequence}:{}),
  wod_engine:{version:2,participation:samspel?(samspel.participant_count===2?'partner':'team'):current.participation||'individual',participant_count:samspel?.participant_count||Number(current.participant_count)||1,collaboration:samspelChipper(samspel)?'free_split':samspelRelay(samspel)?'you_go_i_go':samspel?'parallel':current.collaboration||'solo',scoring:current.scoring||{type:'reps',fields:['reps']},blocks:[]},
  duration_seconds:current.duration_seconds,
  time_cap_seconds:timedCap ? current.duration_seconds:null,
  interval:{work_every_minutes:every,work_every_seconds:every?Math.round(every*60):null,work_seconds:every?Math.round(every*60):interval?work:null,rest_seconds:interval?rest:0},
  structure:station?'station_circuit':interval?'interval':COMPOSITE_STRENGTH_FORMATS.includes(current.format)?'strength':'metcon',
  station_circuit:stationPlan,
  rounds:interval||station?rounds:current.format==='Ladder'?Math.max(1,Number(current.rounds)||5):plannedRounds,
  interval_exercise_count:interval?items.length:null,
  combination_mode:['Couplet','Triplet'].includes(current.format)?(current.combinationMode||'For Time'):null,
  ladder:['Ladder','Death By'].includes(current.format)?{type:current.format,start:Number(current.ladderStart)||(deathBy?1:2),step:Number(current.ladderStep)||(deathBy?1:2),direction:deathBy?'up':current.ladderDirection==='down'?'down':'up',...(deathBy?{interval_seconds:Number(current.deathByIntervalSeconds)||60}:{})}:null,
  items,
 }
 return {
  format:current.format,
  minutes:String(Math.floor(current.duration_seconds/60)),
  seconds:String(current.duration_seconds%60),
  timerSettings:{workout_schema:schema,work_seconds:interval||station?work:every?every*60:null,rest_seconds:interval||station?rest:0,rounds:interval||station?rounds:current.format==='Ladder'?Math.max(1,Number(current.rounds)||5):every?Math.round(current.duration_seconds/(every*60)):plannedRounds,duration_seconds:current.duration_seconds}
 }
}

/** RIR 0 is failure; -1 is only an explicit PT-specific convention. */
export function isValidRirTarget(value){
 const normalized=String(value??'').trim().replace(/[–—]/g,'-')
 const parsed=normalized.match(/^(-1|10|[0-9])(?:\s*-\s*(10|[0-9]))?$/)
 if(!parsed)return false
 return !parsed[2]||(Number(parsed[1])>=0&&Number(parsed[1])<=Number(parsed[2]))
}

/** Keep WOD part results separate and never infer a result from prescribed work. */
export function parseCompositeScoreTime(value) {
 const raw=String(value??'').trim()
 const match=raw.match(/^(\d{1,3}):([0-5]\d)$/)
 return match?Number(match[1])*60+Number(match[2]):NaN
}

export function isRoundForTime(block={}){
 return block.format==='For Time'||['Couplet','Triplet'].includes(block.format)&&(block.combination_mode||block.combinationMode)==='For Time'
}
export function compositeScoredBlocks(blockSummary=[],overrides={}) {
 return (Array.isArray(blockSummary)?blockSummary:[]).map(block=>{
  const changed=overrides?.[block.id]||{}
  const format=String(block.format||'')
  const next={...block}
  if(format==='AMRAP'||(['Couplet','Triplet'].includes(format)&&block.combination_mode==='AMRAP')||isRoundForTime(block)){
   next.roundsCompleted=changed.rounds===''||changed.rounds==null ? Number(block.roundsCompleted)||0 : Number(changed.rounds)
   next.extra_reps=changed.extraReps===''||changed.extraReps==null ? Number(block.extra_reps)||0 : Number(changed.extraReps)
  }
  if(format==='Death By'||format==='Ladder'){
   const current=Number(format==='Death By'?block.death_by_completed_rounds??block.roundsCompleted:block.ladder_completed_rounds??block.roundsCompleted)
   const value=changed.rounds==null||changed.rounds===''?current:Number(changed.rounds)
   if(Number.isInteger(value)&&value>=0){next.roundsCompleted=value;if(format==='Death By'){next.death_by_completed_rounds=value;const extra=changed.extraReps==null||changed.extraReps===''?Number(block.death_by_extra_reps??0):Number(changed.extraReps);next.death_by_extra_reps=extra;next.extra_reps=extra}else next.ladder_completed_rounds=value}
  }
  if(['For Time','Chipper','Couplet','Triplet','Ladder'].includes(format)){
   if(String(changed.time||'').trim())next.elapsed=parseCompositeScoreTime(changed.time)
  }
  return next
 })
}


/** Result entry for fixed E3MOM-style parts: scheduled reps are editable, not AMRAP scores. */
export function plannedFixedEmomSets(item, blocks=[], level='rx', manualEntry=false, group=[]) {
 const block=(blocks||[]).find(part=>part.id===item?.block_id)
 const intervalSeconds=block&&isEmomFormat(block.format)?emomIntervalSeconds(block.format,{work_every_seconds:block.emomIntervalSeconds??block.interval?.work_every_seconds,work_every_minutes:block.interval?.work_every_minutes}):0
 const durationSeconds=Number(block?.duration_seconds)||Number(block?.minutes||0)*60
 const slots=intervalSeconds?Math.floor(durationSeconds/intervalSeconds):0
 const assigned=String(item?.minute_slot??'').split(/[,;\s/]+/).map(Number).filter(n=>Number.isInteger(n)&&n>0&&n<=slots)
 const scheduledSets=block?.emomLayout==='rotate'&&!block.samspel&&group.includes(item)?emomPrescribedSetCount({format:block.format,interval:{work_every_seconds:intervalSeconds},durationSeconds,exerciseIndex:group.indexOf(item),exerciseCount:group.length}):assigned.length?new Set(assigned).size:slots
 const levelReps=item?.levels?.[level]?.reps
 const reps=Number(levelReps!==''&&levelReps!=null?levelReps:item?.reps)
 const configuredSets=Array.isArray(item?.sets)&&item.sets.length?item.sets:[]
 const autoFill=!block?.parallel_station_round&&!block?.samspel&&!manualEntry&&scheduledSets>0&&Number.isInteger(reps)&&reps>0&&item?.reps_mode!=='amrap'&&!item?.is_rest
 const sets=autoFill?Array.from({length:scheduledSets},(_,i)=>configuredSets[i]||configuredSets[0]||{}):configuredSets
 return {autoFill,reps,sets}
}

export const BLOCK_SCORE_OPTIONS=Object.freeze([
 {value:'auto',label:'Standard for formatet'},
 {value:'none',label:'Ingen score'},
 {value:'completion',label:'Gjennomføring'},
 {value:'load',label:'Tyngste godkjende kompleks (kg)'},
 {value:'reps',label:'Totale repetisjonar',unit:'reps'},
 {value:'calories',label:'Totale kaloriar',unit:'cal'},
 {value:'distance',label:'Total distanse',unit:'m'},
 {value:'time',label:'Registrert tid',unit:'sek'},
 {value:'slowest',label:'Seinaste rundetid',unit:'sek'},
 {value:'fastest',label:'Raskaste rundetid',unit:'sek'}
])
export function blockScoreDefinition(mode){
 return BLOCK_SCORE_OPTIONS.find(option=>option.value===mode)||BLOCK_SCORE_OPTIONS[0]
}
// A programmed score is independent of elapsed time and prescribed movements.
// Blank manual results remain null; a timed interval is not proof of completed work.
export function explicitBlockResults(blocks=[],overrides={},items=[]){
 return blocks.filter(block=>blockScoreDefinition(block.scoreMode).value!=='auto').map(block=>{
  const definition=blockScoreDefinition(block.scoreMode),raw=overrides?.[block.id]?.primary
  let value=null,unit=definition.unit||null
  if(definition.value==='completion'){
   if(raw!=null&&raw!==''&&!['complete','partial','failed'].includes(raw))throw Error('Ugyldig gjennomføring i '+block.title)
   value=raw||null
  }else if(definition.value==='load'){
   const loads=items.filter(item=>item.block_id===block.id&&item.is_complex&&item.complex_family==='custom').map(item=>complexResultSummary(item).best_load_kg).filter(v=>v!=null)
   value=loads.length?Math.max(...loads):null;unit='kg'
  }else if(definition.value!=='none'&&raw!=null&&String(raw).trim()!==''){
   value=Number(raw)
   if(!Number.isFinite(value)||value<0||(['reps','calories','time','slowest','fastest'].includes(definition.value)&&!Number.isInteger(value))||(['time','slowest','fastest'].includes(definition.value)&&value===0))throw Error('Ugyldig resultat i '+block.title)
  }
  return {block_id:block.id,title:block.title||'Øktdel',type:definition.value,label:definition.label,value,unit}
 })
}

// Composite Samspel parts own their clock and measured participant evidence.
// Build explicit track names from the builder's current ordered exercise selection.
export function compositeChipperTargets(block,items=[],repsFor=item=>item.reps,targetFor=null){
 if(!samspelChipper(block?.samspel))return block
 return {...block,samspel:{...block.samspel,targets:items.filter(item=>(item.blockId||item.block_id)===block.id).map(item=>block.samspel.team_totals_only&&targetFor?targetFor(item):({exercise_name:String(item.name||item.exercise_name||'').trim(),target_reps:item.is_rest||item.is_complex||item.repsMode==='amrap'||item.reps_mode==='amrap'?0:Number(repsFor(item))}))}}
}
export function compositeIronTwinsDose(block,items=[],level='rx'){
 if(!samspelStrength(block?.samspel))return block
 const item=items.find(item=>(item.blockId||item.block_id)===block.id&&!item.is_rest)
 const count=item?.levels?.[level]?.sets??item?.levels?.rx?.sets??(Array.isArray(item?.sets)&&item.sets.length?item.sets.length:1)
 return {...block,samspel:{...block.samspel,exercise_name:String(item?.name||item?.exercise_name||'').trim(),planned_sets:Number(count)}}
}
export function compositeDoubleTracks(block,items=[]){
 if(!samspelDouble(block?.samspel))return block
 return {...block,samspel:{...block.samspel,tracks:items.filter(item=>(item.blockId||item.block_id)===block.id).map(item=>String(item.name||item.exercise_name||'').trim())}}
}
export function compositeSamspelConfig(block){
 if(!block?.samspel)return null
 const config={...block.samspel,duration_seconds:compositeBlockDuration(block)}
 if(samspelClockedEmom(config)){
  if(!isEmomFormat(block.format)||block.warmup_group)return null
  config.switch_seconds=emomIntervalSeconds(block.format,{work_every_seconds:block.emomIntervalSeconds??block.interval?.work_every_seconds??config.switch_seconds,work_every_minutes:block.interval?.work_every_minutes})
 }else if(samspelChipper(config)){
  if(block.format!=='Chipper'||block.warmup_group||!Number.isSafeInteger(config.duration_seconds)||config.duration_seconds<=0||config.duration_seconds>10800)return null
 }else if(samspelRelay(config)){
  if(block.format!=='AMRAP'||block.warmup_group||!Number.isSafeInteger(config.duration_seconds)||config.duration_seconds<=0||config.duration_seconds>10800)return null
 }else if(samspelStrength(config)){
  if(block.format!=='Strength'||block.warmup_group)return null
 }else if(block.format!=='Eigen økt'||!samspelNoncompetitive(config))return null
 return samspelConfig({samspel:config})
}
export function compositeSamspelResults(blocks=[],scores={},timerResults={},manual=false){
 const rows=[]
 for(const [index,block] of blocks.entries()){
  if(!block.samspel)continue
  const s=compositeSamspelConfig(block),title=block.title||'Del '+(index+1)
  if(!s)return {rows:[],issue:title+': Samspel-oppsettet er ikkje støtta.'}
  const snapshot=timerResults[index]||{}
  const draft=snapshot.prep_skipped&&block.warmup_group?{participants:Object.fromEntries(Array.from({length:s.participant_count},(_,i)=>[i+1,{quality:'skipped'}]))}:scores['samspel:'+block.id]||{}
  if(samspelChipper(s)){
   const result=s.team_totals_only?{rows:[],issue:null}:samspelParticipantResults(s,draft.participants||{})
   if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
   const totals=s.team_totals_only?teamChipperTotals(s,{...(!manual?chipperConfirmedTotals(s,snapshot):{}),...draft.team_totals},draft.confirmed===true||!manual&&snapshot.chipper_all_goals_confirmed===true):null
   if(totals?.issue)return {rows:[],issue:title+' · '+totals.issue,field:'chipper-block-'+block.id+'-'+totals.index}
   const progress=totals?totals.progress:teamChipperProgress(s,result.rows),allDone=totals?totals.complete:teamChipperComplete(s,result.rows)
   const raw=manual?draft.timeSeconds:snapshot.elapsed
   const elapsed=raw==null||String(raw).trim()===''?null:Number(raw)
   if(elapsed!==null&&(!Number.isSafeInteger(elapsed)||elapsed<0||elapsed>s.duration_seconds))return {rows:[],issue:title+': oppgi gyldig medgått tid innan tidsgrensa.',field:'samspel-block-'+block.id+'-time'}
   if(progress.some(r=>r.reps>0)&&!(elapsed>0))return {rows:[],issue:title+': registrer faktisk medgått tid for utført arbeid.',field:'samspel-block-'+block.id+'-time'}
   rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,...(totals?{team_totals:progress}:{}),manual_swaps:[]},chipper_progress:progress,distance:null,calories:null,elapsed,completed:allDone&&elapsed>0})
   continue
  }
  if(samspelRelay(s)){
   const elapsed=manual?null:Math.max(0,Number(snapshot.elapsed)||0)
   const result=samspelParticipantResults(s,draft.participants||{})
   if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
   const total=relayTotal(s,result.rows)
   if(!Number.isSafeInteger(total)||total<0)return {rows:[],issue:title+': ugyldig samla rundetal.',field:'samspel-block-'+block.id+'-1-rounds'}
   if(!manual&&elapsed===0&&result.rows.some(r=>r.rounds>0||r.extra_reps>0))return {rows:[],issue:title+': ingen medgått arbeidstid. Etterregistrer dersom arbeidet vart utført.',field:'samspel-block-'+block.id+'-1-rounds'}
   rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,manual_swaps:manual?[]:normalizeSamspelSwaps(snapshot.samspel_swaps).filter(t=>t<=elapsed)},relay_rounds:total,distance:null,calories:null,elapsed,completed:manual?draft.completed===true:elapsed>=s.duration_seconds})
   continue
  }
  if(samspelStrength(s)){
   const elapsed=manual?undefined:Math.max(0,Number(snapshot.elapsed)||0)
   const result=samspelParticipantResults(s,draft.participants||{},{elapsed})
   if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
   if(!manual&&snapshot.hasStarted!==true&&elapsed===0&&result.rows.length)return {rows:[],issue:title+': delen vart ikkje starta. Etterregistrer økta dersom arbeidet vart utført.',field:'samspel-block-'+block.id+'-'+result.rows[0].slot+'-reps-'+(result.rows[0].strength_sets[0].set_number-1)}
   rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,manual_swaps:[]},distance:null,calories:null,elapsed:manual?null:elapsed,completed:samspelStrengthComplete(s,result.rows)})
   continue
  }
  if(samspelDouble(s)){
   const elapsed=manual?undefined:Math.max(0,Number(snapshot.elapsed)||0)
   const result=samspelParticipantResults(s,draft.participants||{},{elapsed})
   if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
   for(const slot of [1,2]){
    const r=result.rows.find(row=>row.slot===slot)
    const [a,b]=doubleEmomOpportunity(s,slot,elapsed)
    for(const [field,value,opportunities] of [['trackA',r?.track_a_intervals,a],['trackB',r?.track_b_intervals,b]])if(opportunities>0&&value==null)return {rows:[],issue:title+' · Utøvar '+slot+': registrer faktisk fullførte intervall på spor '+(field==='trackA'?'A':'B')+' (0 dersom ingen).',field:'samspel-block-'+block.id+'-'+slot+'-'+field}
   }
   rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,manual_swaps:[]},distance:null,calories:null,elapsed:manual?null:elapsed,completed:doubleEmomComplete(s,result.rows,{elapsed})})
   continue
  }
  if(samspelEmom(s)){
   const elapsed=manual?undefined:Math.max(0,Number(snapshot.elapsed)||0)
   const result=samspelParticipantResults(s,draft.participants||{},{elapsed})
   if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
   for(let slot=1;slot<=s.participant_count;slot++){
    const r=result.rows.find(row=>row.slot===slot)
    for(const [field,value] of [['intervals',r?.completed_intervals],['erg',r?.erg_value]])if(value==null)return {rows:[],issue:title+' · Utøvar '+slot+': registrer faktisk '+(field==='intervals'?'fullførte intervall':'maskinresultat')+' (0 dersom ingen).',field:'samspel-block-'+block.id+'-'+slot+'-'+field}
   }
   const total=result.rows.reduce((sum,row)=>sum+row.erg_value,0)
   if(!Number.isFinite(total))return {rows:[],issue:title+': ugyldig samla maskinresultat.',field:'samspel-block-'+block.id+'-1-erg'}
   rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,manual_swaps:[]},distance:s.metric==='distance'?total:null,calories:s.metric==='calories'?total:null,elapsed:manual?null:elapsed,completed:samspelEmomComplete(s,result.rows,{elapsed})})
   continue
  }
  const result=samspelParticipantResults(s,draft.participants||{})
  if(result.issue)return {rows:[],issue:title+' · '+result.issue,field:'samspel-block-'+block.id+'-'+result.slot+'-'+result.field}
  const issue=block.warmup_group&&String(draft.distance??'').trim()===''?null:samspelResultIssue(s,draft.distance)
  if(issue)return {rows:[],issue:title+' · '+issue,field:'samspel-block-'+block.id+'-distance'}
  const started=manual||snapshot.hasStarted===true||Number(snapshot.elapsed)>0
  if(!started&&result.rows.some(r=>r.quality_status!=='skipped'))return {rows:[],issue:title+': delen vart ikkje starta. Stadfest ikkje utført eller etterregistrer økta.',field:'samspel-block-'+block.id+'-1-quality'}
  if(!started&&samspelQuality(s)&&Number(draft.distance||0)!==0)return {rows:[],issue:title+': delen vart ikkje starta. Distanse må vera 0.',field:'samspel-block-'+block.id+'-distance'}
  rows.push({block_id:block.id,title,samspel:{...s,team_score:true,participant_results:result.rows,manual_swaps:manual?[]:normalizeSamspelSwaps(snapshot.samspel_swaps)},distance:samspelQuality(s)&&String(draft.distance??'').trim()!==''?Number(draft.distance):null,elapsed:manual?null:Number(snapshot.elapsed)||0,completed:result.rows.every(r=>r.quality_status==='done')})
 }
 return {rows,issue:null}
}

export function mergeCompositeSamspelResults(blocks=[],actual=[]){
 const byId=new Map(actual.map(row=>[row.block_id,row]))
 const merge=(block,row)=>({...block,id:row.block_id,title:row.title,format:samspelChipper(row.samspel)?'Chipper':samspelRelay(row.samspel)?'AMRAP':samspelStrength(row.samspel)?'Strength':samspelClockedEmom(row.samspel)?'EMOM':'Eigen økt',scoreMode:'none',samspel:row.samspel,elapsed:row.elapsed??block.elapsed??null,distance:row.distance,...(row.calories!=null?{calories:row.calories}:{}),completed:row.completed,...(samspelChipper(row.samspel)?{chipper_progress:row.chipper_progress,laps:[]}:{}),...(samspelRelay(row.samspel)?{relay_rounds:row.relay_rounds,laps:[]}:{}),roundsCompleted:null,extra_reps:null})
 return [...blocks.map(block=>byId.has(block.id)?merge(block,byId.get(block.id)):block),...actual.filter(row=>!blocks.some(b=>b.id===row.block_id)).map(row=>merge({},row))]
}
