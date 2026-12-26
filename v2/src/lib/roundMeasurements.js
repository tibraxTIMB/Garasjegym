import {roundMeasure,savedMeasure} from './roundSummary.js'
const filled=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))
export const farmer=item=>/\bfarmer(?:['’]?s)?[ -]*(carry|walk|hold)\b/i.test(item.exercise_name||'')
export function roundFields(item,level,rounds,eligible,erg){
 const dose=item.prescription_levels?.[level]||{}
 const set=item.sets?.[0]||{}
 const simple=eligible&&rounds!=null&&!item.is_complex&&!item.is_rest&&!item.amrap_rounds&&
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
 return {erg,simple,count,unit,perRound,value,reps,paired:farmer(item)&&item.implementCount!==1}
}

// Prepare a fresh payload. Never expand the live draft or PR candidates on retries.
export function applyMeasurements(payload,items,fields){
 const snapshots=payload.result_data.exercise_results
 items.forEach((item,i)=>{
  const f=fields[i]
  if(!f||item.is_rest)return
  const row=payload.exercises[i],snap=snapshots[i]
  if(farmer(item)){
   const kg=row.sets[0]?.load_kg
   snap.implement_count=f.paired?2:1
   if(f.paired&&filled(kg)&&row.sets.every(s=>s.load_kg===kg)){
    snap.load_per_hand_kg=Number(kg)
    snap.total_load_kg=Number(kg)*2
   }
  }
  if(!f.simple)return
  const n=f.count
  if(!Number.isInteger(n)||n<0||n>1000)throw new Error('Kontroller talet på fullførte rundar.')
  if(!n){
   if(f.perRound&&filled(item.rowValue))throw new Error('Vel totalt for å føra måling utan ein heil runde.')
   if(!item.explicitTotal&&row.sets.some(s=>filled(s.reps)||filled(s.load_kg)||filled(s.height_cm)))throw new Error('Vel totalt eller fjern målingane ved null rundar.')
   return
  }
  if(f.perRound&&filled(f.value)){
   if(Number(f.value)<0)throw new Error('Kontroller målinga for '+item.exercise_name)
   const total=Number((n*Number(f.value)).toFixed(6))
   const measure={row_value:total,row_unit:f.unit,calories:f.unit==='cal'?total:null,
    meters:f.unit==='m'?total:f.unit==='km'?1000*total:null,
    work_seconds:f.unit==='s'?total:f.unit==='min'?60*total:null}
   Object.assign(row,measure)
   Object.assign(snap,measure,{per_round_value:Number(f.value),measurement_rounds:n})
  }
  if(f.erg&&filled(f.value)){
   // The compact erg form only records its measurement, never box height or repetitions.
   for(const target of [row,snap])for(const set of target.sets){
    set.reps=null
    set.height_cm=null
   }
   return
  }
  if(item.explicitTotal||!row.sets.length)return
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
 const breakdown=roundMeasure(row)?' ('+row.measurement_rounds+' × '+row.per_round_value+')':''
 const kg=row.implement_count===2&&weights.length?weights.map(w=>'2 × '+w+' kg ('+Number((2*w).toFixed(4))+' kg)').join(' / '):''
 return [kg,measure&&measure+breakdown].filter(Boolean).join(' · ')
}
