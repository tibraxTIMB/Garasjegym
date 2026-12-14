import {samspelConfig,samspelParticipantResults,samspelStrengthComplete,doubleEmomComplete,samspelEmomComplete,teamChipperComplete,teamChipperProgress,relayTotal} from './samspel.js'
import {isIndividualPerformance} from './performanceEvidence.js'
import {sortWodItems,getWodSchemaItems} from './wodOrdering.js'
import {isEmomFormat,emomPrescribedSetCount,parseIntervalNotation} from './wodEngine.js'
import {COMPOSITE_FORMAT,plannedFixedEmomSets,compositeSamspelResults} from './compositeWod.js'

const sameMovement=(a,b)=>String(a||'').trim().toLocaleLowerCase('nn-NO')===String(b||'').trim().toLocaleLowerCase('nn-NO')
const stableOrdinal=value=>Number.isSafeInteger(value)&&value>0
const snapshotIssue='Kan ikkje identifisera øvinga eller settet sikkert i den lagra økta. Ingen endringar vart sende.'

// Modern records use the stored ordinal. A legacy positional fallback is safe
// only when both complete exercise lists agree and their names are unambiguous.
export function savedCorrectionSnapshotIndex(snapshots,exercises,exercise){
 const index=exercises.indexOf(exercise)
 if(index<0)return -1
 const named=row=>sameMovement(row?.exercise_name,exercise?.exercise_name)
 if(stableOrdinal(exercise.sort_order)){
  const slot=exercise.sort_order-1
  return named(snapshots[slot])&&exercises.filter(row=>row.sort_order===exercise.sort_order).length===1?slot:-1
 }
 const sameCount=snapshots.length===exercises.length
 return sameCount&&snapshots.every((row,i)=>sameMovement(row?.exercise_name,exercises[i]?.exercise_name))&&snapshots.filter(named).length===1?index:-1
}

// Only the edited rows and measured fields may change. In particular, missing
// normalized rows do not clear skipped status, block identity or historical RIR.
export function mergeSavedExerciseCorrections(snapshots,exercises,changedSets,newValues,substitutions){
 if(snapshots==null)return snapshots
 if(!Array.isArray(snapshots))throw Error(snapshotIssue)
 if(!snapshots.length)return snapshots
 const result=snapshots.slice()
 const edits=[...changedSets.map(s=>({exerciseId:s.exerciseId,number:s.number,values:s.values,added:false})),...newValues.map(({workout_exercise_id,set_number,...values})=>({exerciseId:workout_exercise_id,number:set_number,values,added:true}))]
 for(const exerciseId of new Set([...edits.map(s=>s.exerciseId),...substitutions.map(s=>s.ex.id)])){
  const exercise=exercises.find(e=>e.id===exerciseId)
  const index=savedCorrectionSnapshotIndex(snapshots,exercises,exercise)
  if(index<0||exercises.filter(e=>e.id===exerciseId).length!==1)throw Error(snapshotIssue)
  const before=snapshots[index],change=substitutions.find(s=>s.ex.id===exerciseId)
  const setEdits=edits.filter(e=>e.exerciseId===exerciseId)
  let sets=before.sets
  if(setEdits.length){
   if(sets!=null&&!Array.isArray(sets))throw Error(snapshotIssue)
   const rows=sets||[]
   const numbered=rows.some(row=>row?.set_number!=null)
   const byNumber=new Map()
   rows.forEach((row,i)=>{
    const number=numbered?row?.set_number:i+1
    if(!row||typeof row!=='object'||!stableOrdinal(number)||byNumber.has(number))throw Error(snapshotIssue)
    byNumber.set(number,row)
   })
   const seen=new Set()
   for(const edit of setEdits){
    const old=byNumber.get(edit.number)
    const alreadyMeasured=['reps','load_kg','height_cm','time_seconds','time_text'].some(key=>old?.[key]!=null&&String(old[key]).trim()!=='')
    if(!stableOrdinal(edit.number)||seen.has(edit.number)||edit.added&&alreadyMeasured)throw Error(snapshotIssue)
    seen.add(edit.number)
    byNumber.set(edit.number,{...old,...edit.values})
   }
   const ordered=[...byNumber].sort((a,b)=>a[0]-b[0])
   const explicit=numbered||ordered.some(([number],i)=>number!==i+1)
   sets=ordered.map(([number,row])=>explicit?{...row,set_number:number}:row)
  }
  result[index]={...(change?.snapshot||before),...(change?{exercise_name:change.choice.name}:{}),...(sets!==undefined?{sets}:{})}
 }
 return result
}

const knownIdentity=value=>typeof value==='string'&&value.trim().length>0
const performedRepCount=value=>/^\d{1,4}$/.test(String(value??''))&&Number(value)>0?Number(value):null
const performedSequenceLimit=12
const revisionTimestamp=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})$/

// Date.parse is validation only. The CAS token is the original server string,
// including the fractional microseconds and time zone supplied by PostgREST.
export function performedCorrectionRevision(workout,memberId){
 const token=workout?.updated_at
 return knownIdentity(memberId)&&workout?.member_id===memberId&&typeof token==='string'&&revisionTimestamp.test(token)&&Number.isFinite(Date.parse(token))?token:null
}
export function isLaterCorrectionRevision(next,previous){
 const instant=value=>{
  const ms=Date.parse(value)
  const lastThree=(value.match(/\.(\d{1,6})/)?.[1]||'').padEnd(6,'0').slice(3)
  return [ms,Number(lastThree)]
 }
 if(typeof next!=='string'||typeof previous!=='string'||!revisionTimestamp.test(next)||!revisionTimestamp.test(previous))return false
 const [after,afterMicros]=instant(next),[before,beforeMicros]=instant(previous)
 return after>before||after===before&&afterMicros>beforeMicros
}
const performedCorrectionIssue='Kan ikkje identifisera den lagra EMOM-delen eller øvingane sikkert. Ingen endringar vart sende.'

/** ACTA records the athlete's actual order within one interval as a separate
 * fact. The original timing, measurements and WOD are never reinterpreted. */
export function performedEmomCorrectionParts(workout){
 const data=workout?.result_data,exercises=workout?.exercises
 if(workout?.format!==COMPOSITE_FORMAT||!isIndividualPerformance(workout)||workout.detailLoading||workout.detailError||
  !knownIdentity(workout.id)||!Array.isArray(exercises)||!Array.isArray(data?.report_parts)||!Array.isArray(data?.block_summary)||!Array.isArray(data?.exercise_results))return []
 if(exercises.some(e=>!knownIdentity(e?.id))||new Set(exercises.map(e=>e.id)).size!==exercises.length)return []
 return data.report_parts.flatMap(part=>{
  const blockId=part?.id
  if(!knownIdentity(blockId)||part.warm||['prep','rest','skill'].includes(part.purpose)||!isEmomFormat(part.format)||data.report_parts.filter(p=>p?.id===blockId).length!==1)return []
  const summaries=data.block_summary.filter(b=>b?.id===blockId)
  const summary=summaries[0]
  if(summaries.length!==1||!isEmomFormat(summary.format)||summary.prep_skipped||!Number.isSafeInteger(summary.elapsed)||summary.elapsed<=0)return []
  const intervalSeconds=part.intervalSeconds||parseIntervalNotation(part.format)?.intervalSeconds||parseIntervalNotation(part.formatLabel)?.intervalSeconds
  const title=String(part.title||summary.title||part.format)
  const summaryInterval=summary.intervalSeconds||parseIntervalNotation(summary.format)?.intervalSeconds
  if(!Number.isSafeInteger(intervalSeconds)||intervalSeconds<5||intervalSeconds>3600||summaryInterval&&summaryInterval!==intervalSeconds)return []
  const choices=[]
  let measuredSets=0
  for(const [index,snapshot] of data.exercise_results.entries()){
   if(snapshot?.block_id!==blockId||!knownIdentity(snapshot.exercise_name)||/^(pause|rest|kvile)$/i.test(snapshot.exercise_name.trim()))continue
   const matched=exercises.filter(e=>e.sort_order===index+1)
   if(matched.length!==1||!sameMovement(matched[0].exercise_name,snapshot.exercise_name)||!Array.isArray(matched[0].workout_sets))return []
   const exercise=matched[0]
   if(exercise.workout_sets.some(set=>!stableOrdinal(set?.set_number))||new Set(exercise.workout_sets.map(s=>s.set_number)).size!==exercise.workout_sets.length)return []
   measuredSets+=exercise.workout_sets.length
   const keep=(name,stepIndex)=>{
    const choice={id:JSON.stringify([exercise.id,stepIndex]),workout_exercise_id:exercise.id,exercise_sort_order:index+1,complex_step_index:stepIndex,exercise_name:name.trim()}
    choices.push(choice)
   }
   if(snapshot.is_complex){
    if(!Array.isArray(snapshot.complex_steps)||snapshot.complex_steps.length<2||snapshot.complex_steps.some(step=>!knownIdentity(step?.name)))return []
    snapshot.complex_steps.forEach((step,i)=>keep(step.name,i))
   }else keep(snapshot.exercise_name,null)
  }
  if(choices.length<2||!measuredSets)return []
  return [{id:blockId,title,intervalSeconds,elapsed:summary.elapsed,measuredSets,choices}]
 })
}
function storedPerformedCorrections(data){
 const stored=data?.performed_emom_corrections
 if(stored==null)return []
 if(stored.version!==1||!Array.isArray(stored.parts)||stored.parts.some(p=>!knownIdentity(p?.block_id))||new Set(stored.parts.map(p=>p.block_id)).size!==stored.parts.length)return null
 return stored.parts
}
function canonicalPerformedSteps(part,rows){
 if(!Array.isArray(rows)||rows.length<2||rows.length>performedSequenceLimit||new Set(rows.map(row=>row?.choice)).size<2)return null
 const steps=[]
 for(const row of rows){
  const match=part.choices.find(c=>c.id===row?.choice)
  const reps=performedRepCount(row?.reps)
  if(!match||reps===null)return null
  const {id,...identity}=match
  steps.push({...identity,reps})
 }
 return steps
}
export function performedEmomCorrectionPatch(workout,{blockId,steps,confirmed}={}){
 const data=workout?.result_data,current=storedPerformedCorrections(data)
 const part=performedEmomCorrectionParts(workout).find(p=>p.id===blockId)
 if(!part||current===null)return {issue:performedCorrectionIssue}
 const checked=canonicalPerformedSteps(part,steps)
 if(!checked||confirmed!==true)return {issue:'Vel minst to øvingar, før faktiske reps og stadfest rekkja i eitt intervall.'}
 const saved={block_id:blockId,interval_seconds:part.intervalSeconds,steps:checked}
 const existing=current.find(p=>p.block_id===blockId)
 if(existing?.interval_seconds===part.intervalSeconds&&Array.isArray(existing.steps)&&existing.steps.length===checked.length&&
  checked.every((step,i)=>Object.entries(step).every(([key,value])=>existing.steps[i]?.[key]===value)))return {unchanged:true}
 return {patch:{result_data:{...data,performed_emom_corrections:{version:1,parts:[...current.filter(p=>p.block_id!==blockId),saved]}}}}
}
export function performedEmomCorrectionReadback(workout,parts=performedEmomCorrectionParts(workout)){
 const current=storedPerformedCorrections(workout?.result_data)||[]
 return current.flatMap(saved=>{
  const part=parts.find(p=>p.id===saved.block_id)
  if(!part||part.intervalSeconds!==saved.interval_seconds||!Array.isArray(saved.steps))return []
  const steps=canonicalPerformedSteps(part,saved.steps.map(step=>({choice:JSON.stringify([step?.workout_exercise_id,step?.complex_step_index]),reps:step?.reps})))
  return steps&&steps.every((step,i)=>step.exercise_name===saved.steps[i].exercise_name&&step.exercise_sort_order===saved.steps[i].exercise_sort_order)?[{...saved,steps}]:[]
 })
}

/** Proposed historical EMOM sets; NEVER update a training log without athlete approval. */
export function suggestedEmomSets(workout,schema,exercise,index){
 if(!schema||!isIndividualPerformance(workout))return null
 const items=sortWodItems(getWodSchemaItems(schema))
 const item=sameMovement(items[index]?.exercise_name,exercise.exercise_name)?items[index]:items.find(x=>sameMovement(x.exercise_name,exercise.exercise_name))
 if(!item)return null
 const level=workout.result_data?.prescription_level||schema.prescription||'rx'
 const prescribed=Number(item.levels?.[level]?.reps??item.reps)
 if(!Number.isInteger(prescribed)||prescribed<=0||item.is_rest||item.reps_mode==='amrap')return null
 if(workout.format==='Samansett økt'){
   const part=(schema.composite_blocks||[]).find(b=>b.id===item.block_id)
   if(!part||!(workout.result_data?.block_summary||[]).some(s=>s.id===part.id&&s.completed===true))return null
   const plan=plannedFixedEmomSets(item,schema.composite_blocks,level,false)
   return plan.autoFill?{count:plan.sets.length,reps:prescribed}:null
 }
 if(!isEmomFormat(workout.format)||workout.result_data?.completed===false)return null
 const count=emomPrescribedSetCount({format:workout.format,interval:schema.interval,durationSeconds:schema.duration_seconds,minuteSlot:item.minute_slot,exerciseIndex:items.indexOf(item),exerciseCount:items.length})
 return count>0?{count,reps:prescribed}:null
}

// Corrections are limited to the existing team-result row. Never silently change
// completion/linked plan state, elapsed clock, or personal exercise records.
// Composite corrections use the saved part configuration, not the current WOD.
// Only supported Samspel parts with historical evidence are editable.
function correctableCompositeParts(data={}){
 if(data.samspel||!Array.isArray(data.samspel_blocks)||!Array.isArray(data.block_summary))return []
 const ids=data.samspel_blocks.map(p=>p?.block_id)
 if(ids.some(id=>typeof id!=='string'||!id)||new Set(ids).size!==ids.length)return []
 return data.samspel_blocks.filter(part=>{
  const config=samspelConfig({samspel:part.samspel})
  const matches=data.block_summary.filter(b=>b.id===part.block_id)
  const summary=matches[0],stored=summary?.samspel
  return ['emom','double_emom','strength','relay','chipper'].includes(config?.main_track)&&typeof part.completed==='boolean'&&matches.length===1&&summary.completed===part.completed&&stored?.main_track===config.main_track&&stored.participant_count===config.participant_count&&stored.duration_seconds===config.duration_seconds&&stored.switch_seconds===config.switch_seconds&&stored.switch_rule===config.switch_rule&&(config.main_track==='emom'?stored.task===config.task&&stored.metric===config.metric:config.main_track==='strength'?stored.exercise_name===config.exercise_name&&stored.planned_sets===config.planned_sets:config.main_track==='chipper'?JSON.stringify(stored.targets)===JSON.stringify(config.targets)&&Number.isSafeInteger(config.duration_seconds)&&config.duration_seconds>0&&Number.isSafeInteger(part.elapsed)&&part.elapsed>=0&&part.elapsed<=config.duration_seconds&&summary.elapsed===part.elapsed&&JSON.stringify(part.chipper_progress)===JSON.stringify(teamChipperProgress(config,config.participant_results))&&JSON.stringify(summary.chipper_progress)===JSON.stringify(part.chipper_progress)&&JSON.stringify(stored.participant_results)===JSON.stringify(config.participant_results)&&part.completed===(teamChipperComplete(config,config.participant_results)&&part.elapsed>0):config.main_track==='relay'?Number.isSafeInteger(config.duration_seconds)&&config.duration_seconds>0&&Number.isSafeInteger(part.relay_rounds)&&part.relay_rounds>=0&&summary.relay_rounds===part.relay_rounds&&relayTotal(config,config.participant_results)===part.relay_rounds&&JSON.stringify(stored.manual_swaps||[])===JSON.stringify(config.manual_swaps||[]):JSON.stringify(stored.tracks)===JSON.stringify(config.tracks))&&(data.manual_entry===true||Number.isFinite(part.elapsed)&&part.elapsed>=0&&summary.elapsed===part.elapsed)
 })
}
export function samspelCorrectionFields(workout){
 const data=workout?.result_data||{}
 if(!data.samspel&&Array.isArray(data.samspel_blocks)){
  return correctableCompositeParts(data).flatMap(part=>samspelCorrectionFields({result_data:{samspel:part.samspel}}).map(f=>({...f,slot:JSON.stringify([part.block_id,f.slot]),groupLabel:(part.title||'Øktdel')+' · Utøvar '+f.slot})))
 }
 const s=samspelConfig({samspel:workout?.result_data?.samspel})
 if(!s||!['quality','recovery','emom','double_emom','strength','relay','chipper'].includes(s.main_track))return []
 const rows=Array.isArray(s.participant_results)?s.participant_results:[]
 const fields=[]
 for(let slot=1;slot<=s.participant_count;slot++){
  const row=rows.find(r=>r.slot===slot)||{}
  const add=(key,label,value,kind='int',min=0,max)=>fields.push({slot,key,label,value:value??'',kind,min,max})
  if(s.main_track==='quality'||s.main_track==='recovery'){add('quality','Gjennomføring',row.quality_status,'status');if(s.main_track==='quality')add('erg','Meter',row.erg_value,'decimal')}
  if(s.main_track==='emom'){add('intervals','Fullførte intervall',row.completed_intervals);add('erg',s.metric==='distance'?'Meter':'Kaloriar',row.erg_value,'decimal')}
  if(s.main_track==='double_emom'){add('trackA','Spor A · '+s.tracks[0],row.track_a_intervals);add('trackB','Spor B · '+s.tracks[1],row.track_b_intervals)}
  if(s.main_track==='relay'){add('rounds','Rundar',row.rounds);add('reps','Ekstra reps',row.extra_reps)}
  if(s.main_track==='chipper')s.targets.forEach((target,i)=>add('chipper-'+i,target.exercise_name+' · reps',row.chipper_reps?.[i],'int',0,target.target_reps))
  if(s.main_track==='strength')for(let i=0;i<s.planned_sets;i++){
   const set=row.strength_sets?.find(x=>x.set_number===i+1)||{}
   add('reps-'+i,'Sett '+(i+1)+' · reps',set.reps);add('load-'+i,'Sett '+(i+1)+' · kg',set.load_kg,'decimal');add('rir-'+i,'Sett '+(i+1)+' · RIR',set.rir,'int',-1,10)
  }
 }
 return fields
}
export function samspelCorrectionDraft(workout){
 const draft={}
 for(const f of samspelCorrectionFields(workout))(draft[f.slot]??={})[f.key]=String(f.value)
 return draft
}
function compositeCorrectionPatch(data,draft){
 const parts=correctableCompositeParts(data)
 if(!parts.length)return {issue:'Ingen støtta Engine Swap-, Double EMOM-, Iron Twins- You Go I Go- eller Team Chipper-del med samsvarande lagra oppsett og gjennomføringsstatus kan korrigerast.'}
 const updated=new Map()
 for(const part of parts){
  const config=part.samspel
  const participants=Object.fromEntries(Array.from({length:config.participant_count},(_,i)=>[i+1,draft?.[JSON.stringify([part.block_id,i+1])]||{}]))
  const result=compositeSamspelResults([{id:part.block_id,title:part.title,format:config.main_track==='chipper'?'Chipper':config.main_track==='relay'?'AMRAP':config.main_track==='strength'?'Strength':'EMOM',duration_seconds:config.duration_seconds,emomIntervalSeconds:config.switch_seconds,samspel:config}],{['samspel:'+part.block_id]:{participants,completed:part.completed,timeSeconds:part.elapsed}},{0:{elapsed:part.elapsed,samspel_swaps:config.manual_swaps}},data.manual_entry===true)
  if(result.issue)return {issue:result.issue}
  const actual=result.rows[0]
  if(!actual||actual.completed!==part.completed)return {issue:(part.title||'Øktdel')+': korrigeringa ville endra gjennomføringsstatus. PT- og planlenkjer må rettast samordna.'}
  updated.set(part.block_id,{...part,samspel:{...part.samspel,participant_results:actual.samspel.participant_results},distance:actual.distance,calories:actual.calories,...(config.main_track==='relay'?{relay_rounds:actual.relay_rounds}:{}),...(config.main_track==='chipper'?{chipper_progress:actual.chipper_progress}:{})})
 }
 return {patch:{result_data:{...data,samspel_blocks:data.samspel_blocks.map(part=>updated.get(part.block_id)||part),block_summary:data.block_summary.map(block=>{
  const part=updated.get(block.id)
  return part?{...block,samspel:{...block.samspel,participant_results:part.samspel.participant_results},distance:part.distance,calories:part.calories,...(part.samspel.main_track==='relay'?{relay_rounds:part.relay_rounds}:{}),...(part.samspel.main_track==='chipper'?{chipper_progress:part.chipper_progress}:{})}:block
 })}}}
}
export function samspelCorrectionPatch(workout,draft){
 if(!workout?.result_data?.samspel&&Array.isArray(workout?.result_data?.samspel_blocks))return compositeCorrectionPatch(workout.result_data,draft)
 const data=workout?.result_data||{},s=samspelConfig({samspel:data.samspel})
 if(!s||!samspelCorrectionFields(workout).length)return {issue:'Dette lagoppsettet kan ikkje korrigerast her enno.'}
 const elapsed=data.manual_entry?undefined:typeof data.elapsed_seconds==='number'?data.elapsed_seconds:undefined
 if(!data.manual_entry&&['emom','double_emom'].includes(s.main_track)&&elapsed===undefined)return {issue:'Registrert timertid manglar. Kan ikkje kontrollera intervalla.'}
 const result=samspelParticipantResults(s,draft,{elapsed})
 if(result.issue)return {issue:result.issue,slot:result.slot,field:result.field}
 if(!result.rows.length)return {issue:'Registrer minst eitt faktisk utøvarbidrag.'}
 const rows=result.rows
 const complete=s.main_track==='strength'?samspelStrengthComplete(s,rows):s.main_track==='double_emom'?doubleEmomComplete(s,rows,{elapsed}):s.main_track==='emom'?samspelEmomComplete(s,rows,{elapsed}):s.main_track==='chipper'?teamChipperComplete(s,rows)&&Number(workout.score_time_seconds)>0:s.main_track==='relay'?relayTotal(s,rows)!==null:rows.length===s.participant_count&&rows.every(r=>r.quality_status==='done')
 if(typeof data.completed!=='boolean'||complete!==data.completed)return {issue:'Korrigeringa ville endra gjennomføringsstatus. Dette krev samordna retting av eventuelle PT- og planlenkjer og er ikkje tilgjengeleg her enno.'}
 const result_data={...data,samspel:{...s,participant_results:rows}}
 const patch={result_data}
 if(s.main_track==='relay'){const rounds=relayTotal(s,rows);patch.score_rounds=rounds;patch.score_reps=null;result_data.completed_rounds=rounds;result_data.extra_reps=null}
 return {patch}
}


/** Recover only missing fixed-rep sets from the frozen plan and completed round evidence.
 * The caller must explicitly confirm the suggested work. No load is inferred. */
export function suggestedCompletedRoundSets(workout,exercises,exercise){
 const data=workout?.result_data||{}
 if(!isIndividualPerformance(workout)||data.samspel_blocks?.length||!Array.isArray(data.exercise_results)||!Array.isArray(data.wod_engine?.blocks))return null
 const index=savedCorrectionSnapshotIndex(data.exercise_results,exercises,exercise)
 const snapshot=data.exercise_results[index]
 if(!snapshot||snapshot.substitution||!snapshot.block_id)return null
 const matches=data.wod_engine.blocks.filter(b=>b.id===snapshot.block_id)
 const summaries=(data.block_summary||[]).filter(b=>b.id===snapshot.block_id)
 if(matches.length!==1||summaries.length!==1)return null
 const block=matches[0],score=summaries[0],rounds=Number(score.roundsCompleted)
 if(block.format!=='For Time'||score.completed!==true||block.samspel||!Number.isInteger(rounds)||rounds<1||rounds>60||Number(block.rounds)!==rounds)return null
 const candidates=(block.items||[]).filter(i=>sameMovement(i.exercise_name,exercise.exercise_name)&&i.exercise_id===exercise.exercise_id)
 if(candidates.length!==1)return null
 const item=candidates[0]
 if(item.is_rest||item.is_complex||item.amrap_rounds||item.reps_mode==='amrap'||!['none',null,undefined].includes(item.side_mode))return null
 const d=item.levels?.[data.prescription_level||'rx']
 if(item.levels&&!d||['durationSeconds','distanceMeters','calories'].some(k=>Number(d?.[k])>0))return null
 const raw=String(d?.reps??item.reps??'').trim()
 const seq=/^\d+(?:\s*[-–—/,]\s*\d+)*$/.test(raw)?raw.split(/\s*[-–—/,]\s*/).map(Number):[]
 if(!seq.length||seq.some(n=>!Number.isInteger(n)||n<1||n>2000)||seq.length!==1&&seq.length!==rounds)return null
 const planned=seq.length===1?Array(rounds).fill(seq[0]):seq
 const seen=new Set()
 for(const s of exercise.workout_sets||[]){
  const n=Number(s.set_number)
  if(!Number.isInteger(n)||n<1||n>rounds||seen.has(n))return null
  seen.add(n)
  if(s.reps!=null&&String(s.reps).trim()!==''&&Number(s.reps)!==planned[n-1])return null
 }
 return planned.map((reps,i)=>({set_number:i+1,reps})).filter(s=>!seen.has(s.set_number)||(exercise.workout_sets||[]).some(x=>Number(x.set_number)===s.set_number&&(x.reps==null||String(x.reps).trim()==='')))
}
