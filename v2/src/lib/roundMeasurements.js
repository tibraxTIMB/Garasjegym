import {roundMeasure,savedMeasure} from './roundSummary.js'
import {prescribedImplementCount} from './doseProfile.js'
const filled=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))
export const farmer=item=>/\bfarmer(?:['’]?s)?[ -]*(carry|walk|hold)\b/i.test(item.exercise_name||'')
// Keep the chosen count on the dose. Only a result edit may override it, and
// only on the level being edited. Older Farmer Carry drafts have no level tag.
export function workingImplementCount(item,level){
 if(!item||item.is_rest)return undefined
 const dose=item.prescription_levels?.[level]||item.levels?.[level]
 const carry=farmer(item)
 if(['percent','rir','bodyweight'].includes(dose?.loadMode))return undefined
 const planned=prescribedImplementCount(dose,item)
 if(!carry&&planned==null)return undefined
 if((item.implementCountLevel===level||carry&&!item.implementCountLevel)&&[1,2].includes(item.implementCount))return item.implementCount
 return planned??2
}
export function roundFields(item,level,rounds,eligible,erg){
 const dose=item.prescription_levels?.[level]||{}
 const set=item.sets?.[0]||{}
 const simple=eligible&&rounds!=null&&!item.is_complex&&!item.is_rest&&!item.amrap_rounds&&!item.amrap_ladder&&!item.amrap_variable_reps&&
   (item.sets?.length||0)<=1&&!set.flow_status&&!set.time_text&&!set.time_seconds&&
   (!item.reps_mode||item.reps_mode==='fixed')
 const count=Number(rounds)
 const unit=item.rowUnit||'m'
 const plan=({cal:dose.calories,m:dose.distanceMeters,s:dose.durationSeconds,
   km:filled(dose.distanceMeters)?Number(dose.distanceMeters)/1000:null,
   min:filled(dose.durationSeconds)?Number(dose.durationSeconds)/60:null})[unit]
 // Pre-existing manual measurements are totals unless explicitly marked per round.
 const perRound=simple&&(item.measureScope==='round'||(!item.measureScope&&!filled(item.rowValue)))
 const value=filled(item.rowValue)?item.rowValue:perRound&&erg&&!item.measureEdited&&filled(plan)?plan:''
 const reps=set.reps===''&&!item.repsEdited&&simple&&!erg&&/^\d+$/.test(String(dose.reps))?dose.reps:set.reps
 const implementCount=workingImplementCount(item,level)
 return {simple,count,unit,perRound,value,reps,erg,implementCount,paired:implementCount===2}
}


// Walk the scored prefix once. A calorie is one rep, but a metre or second
// has no implied rep conversion. Never allocate across an unknown station.
export function amrapCalories(format,extra,items,fields){
 const add=items.map(()=>0)
 if(format!=='AMRAP'||!Number.isSafeInteger(Number(extra))||Number(extra)<=0)return add
 let remaining=Number(extra)
 for(let i=0;i<items.length;i++){
  const item=items[i],f=fields[i]
  if(!f?.simple||item.explicitTotal||item.is_rest||item.round_rep_sequence?.length||
    (item.side_mode&&item.side_mode!=='none')||item.block_id!==items[0].block_id)return add
  const cal=f.unit==='cal'&&f.perRound&&filled(f.value)
  if(!cal&&(f.erg||filled(f.value)||item.rowUnit==='cal'))return add
  const size=Number(cal?f.value:f.reps)
  if(!Number.isSafeInteger(size)||size<=0)return add
  if(cal)add[i]=Math.min(size,remaining)
  remaining-=size
  if(remaining<0||(remaining===0&&i<items.length-1))return add
 }
 // A full extra round must be recorded in score_rounds.
 return items.map(()=>0)
}

// Only revise an existing derived measurement when its old total is intact.
// Manually entered totals have no per-round metadata.
export function correctedAmrapCalories(workout,data,patch){
 if(patch.score_rounds===workout.score_rounds&&patch.score_reps===workout.score_reps)return data
 return recalculate(workout,data,patch)
}

// Legacy logs kept the extra reps only in the score. Project them on read
// only if both copies of the score agree and the original totals are intact.
export function reportedAmrapRows(workout,data){
 const rows=data?.exercise_results
 if(!Array.isArray(rows))return []
 if(!(workout.score_reps>0)||data.extra_reps!==workout.score_reps||
  data.completed_rounds!==workout.score_rounds||rows.some(r=>r?.partial_round_value!=null))return rows
 return recalculate(workout,data,workout,true).exercise_results
}

function recalculate(workout,data,patch,readOnly=false){
 const rounds=patch.score_rounds,extra=patch.score_reps,rows=data?.exercise_results
 if(workout.format!=='AMRAP'||data?.format!=='AMRAP'||data.samspel||data.samspel_blocks?.length||
   !Array.isArray(rows)||!rows.length||!Number.isSafeInteger(rounds)||rounds<0||rounds>1000||
   !Number.isSafeInteger(extra)||extra<0||rows.some(r=>!r||r.is_complex||r.amrap_rounds||r.amrap_ladder||r.block_id))return data
 const fields=rows.map(row=>{
  const n=row.measurement_rounds,each=row.per_round_value,partial=row.partial_round_value??0
  if(!Number.isInteger(n)||n!==workout.score_rounds||row.substitution||row.erg_attempt)return null
  if(row.row_unit==='cal'&&Number.isSafeInteger(each)&&each>0&&
     row.row_value===n*each+partial&&row.calories===row.row_value){
   return {simple:true,erg:true,unit:'cal',value:each,perRound:true}
  }
  const sets=row.sets,reps=sets?.[0]?.reps
  if(row.row_value==null&&n>0&&Array.isArray(sets)&&sets.length===n&&reps>0&&sets.every(s=>s?.reps===reps&&!s.flow_status)){
   return {simple:true,reps}
  }
  return null
 })
 const add=amrapCalories('AMRAP',extra,rows,fields)
 if(!fields.some(f=>f?.erg)||(readOnly&&!add.some(Boolean)))return data
 const exercise_results=rows.map((row,i)=>{
  if(!fields[i]?.erg)return row
  const total=rounds*fields[i].value+add[i]
  const updated={...row,measurement_rounds:rounds,calories:total,row_value:total}
  if(add[i])updated.partial_round_value=add[i]
  else delete updated.partial_round_value
  return updated
 })
 return {...data,exercise_results,completed_rounds:rounds,extra_reps:extra}
}

// Prepare a fresh payload. Never expand the live draft or PR candidates on retries.
export function applyMeasurements(payload,items,fields){
 const snapshots=payload.result_data.exercise_results
 const extras=amrapCalories(payload.format,payload.score_reps,items,fields)
 items.forEach((item,i)=>{
  const f=fields[i]
  if(!f||item.is_rest)return
  const row=payload.exercises[i],snap=snapshots[i]
  if(f.implementCount!=null){
   const kg=row.sets[0]?.load_kg
   snap.implement_count=f.implementCount
   if(f.paired&&filled(kg)&&row.sets.every(s=>s.load_kg===kg)){
    snap.load_per_hand_kg=Number(kg)
    snap.total_load_kg=Number(kg)*2
   }
  }
  if(!f.simple)return
  const n=f.count
  if(!Number.isInteger(n)||n<0||n>1000)throw new Error('Kontroller talet på fullførte rundar.')
  const partial=extras[i]
  if(!n&&!partial){
   if(f.perRound&&filled(item.rowValue))throw new Error('Vel totalt for å føra måling utan ein heil runde.')
   if(!item.explicitTotal&&row.sets.some(s=>filled(s.reps)||filled(s.load_kg)||filled(s.height_cm)))throw new Error('Vel totalt eller fjern målingane ved null rundar.')
   return
  }
  if(f.perRound&&filled(f.value)){
   if(Number(f.value)<0)throw new Error('Kontroller målinga for '+item.exercise_name)
   const total=Number((n*Number(f.value)+partial).toFixed(6))
   const measure={row_value:total,row_unit:f.unit,calories:f.unit==='cal'?total:null,
    meters:f.unit==='m'?total:f.unit==='km'?1000*total:null,
    work_seconds:f.unit==='s'?total:f.unit==='min'?60*total:null}
   Object.assign(row,measure)
   Object.assign(snap,measure,{per_round_value:Number(f.value),measurement_rounds:n})
   if(partial)snap.partial_round_value=partial
   else delete snap.partial_round_value
  }
  if(f.erg&&filled(f.value)){
   // The compact erg form only records its measurement, never box height or repetitions.
   for(const target of [row,snap])for(const set of target.sets){
    set.reps=null
    set.height_cm=null
   }
   return
  }
  if(!n||item.explicitTotal||!row.sets.length)return
  const reps=filled(f.reps)?Number(f.reps):null
  if(reps!=null&&(!Number.isInteger(reps)||reps<0))throw new Error('Kontroller reps for '+item.exercise_name)
  if(reps==null&&row.sets[0].load_kg==null&&row.sets[0].height_cm==null)return
  for(const target of [row,snap]){
   const first=target.sets[0]
   target.sets=Array.from({length:n},()=>({...first,reps}))
  }
  snap.measurement_rounds=n
 })
}

export function measurementLabel(row,weights){
 const saved=savedMeasure(row)
 const measure=saved?saved.value+saved.suffix:filled(row.row_value)?row.row_value+' '+(row.row_unit||''):''
 const breakdown=roundMeasure(row)?' ('+row.measurement_rounds+' × '+row.per_round_value+(row.partial_round_value>0?" + "+row.partial_round_value:"")+')':''
 const kg=row.implement_count===2&&weights.length?weights.map(w=>'2 × '+w+' kg ('+Number((2*w).toFixed(4))+' kg)').join(' / '):''
 return [kg,measure&&measure+breakdown].filter(Boolean).join(' · ')
}
