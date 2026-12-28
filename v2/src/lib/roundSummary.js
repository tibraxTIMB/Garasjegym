import {isErgExercise} from './exerciseMeasurements.js'
const fmt=n=>Number(n).toLocaleString('nn-NO',{maximumFractionDigits:6})
const finite=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0

// New snapshots carry row_value in the chosen unit. Older ones may carry only
// the base unit. Never interpret a box height or a repetition count as distance.
export function savedMeasure(row){
 const unit=row.row_unit||(finite(row.meters)?'m':finite(row.calories)?'cal':finite(row.work_seconds)?'s':null)
 if(!['m','km','cal','s','min'].includes(unit))return null
 const base=unit==='m'||unit==='km'?row.meters:unit==='cal'?row.calories:row.work_seconds
 const divisor=unit==='km'?1000:unit==='min'?60:1
 const value=finite(row.row_value)?Number(row.row_value):finite(base)?Number(base)/divisor:null
 if(value===null)return null
 const suffix=unit==='cal'?' kcal':' '+unit
 return {unit,value,suffix,total:fmt(value)+suffix}
}

export function ergMeasure(row){
 return isErgExercise(row)||/^roing\b/i.test(row.exercise_name||row.name||'')?savedMeasure(row):null
}

export function roundMeasure(row){
 const n=Number(row.measurement_rounds),each=Number(row.per_round_value)
 const m=savedMeasure(row)
 const extra=Number(row.partial_round_value??0)
 if(!Number.isSafeInteger(extra)||extra<0||extra>each||(extra&&m?.unit!=='cal'))return null
 if(!m||!Number.isSafeInteger(n)||n<(extra?1:2)||!Number.isFinite(each)||each<=0||
   Math.abs(n*each+extra-m.value)>0.000001)return null
 const perRound=fmt(each)+m.suffix
 return {n,each:perRound,total:m.total,...(extra?{extra:fmt(extra)+m.suffix}:{}),label:n+' × '+perRound+(extra?' + '+fmt(extra)+m.suffix:'')+' · '+m.total+' totalt'}
}

export function roundSummary(rows){
 const measured=rows.map(roundMeasure)
 const n=measured.find(Boolean)?.n
 if(!n||n>100||new Set(rows.map(r=>r.block_id)).size>1||measured.some(m=>m&&m.n!==n))return null
 const columns=[]
 let volume=0
 rows.forEach((r,i)=>{
  const name=r.exercise_name||r.name||'Øving'
  const m=measured[i]
  if(m){columns.push({name,values:Array(n).fill(m.each),total:m.total,...(m.extra?{extra:m.extra}:{})});return}
  if(ergMeasure(r))return
  const sets=r.sets?.length?r.sets:r.workout_sets
  if(!Array.isArray(sets)||sets.length!==n||Number(r.measurement_rounds)!==n||
    !sets.every(s=>s?.reps>0&&s.flow_status!=='skipped'&&(!s.complex_status||s.complex_status==='complete')))return
  const reps=sets.reduce((sum,s)=>sum+Number(s.reps),0)
  volume+=sets.reduce((sum,s)=>sum+s.reps*(Number(s.load_kg)||0),0)*(r.implement_count===2?2:1)
  columns.push({name,values:sets.map(s=>fmt(s.reps)),total:fmt(reps)+' rep'})
 })
 return {n,columns,volume}
}
