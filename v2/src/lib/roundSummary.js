const fmt=n=>Number(n).toLocaleString('nn-NO',{maximumFractionDigits:6})
export function roundMeasure(row){
 const n=Number(row.measurement_rounds),each=Number(row.per_round_value)
 const unit=row.row_unit|| (row.meters!=null?'m':row.calories!=null?'cal':null)
 const total=Number(row.row_value??(unit==='m'?row.meters:unit==='cal'?row.calories:undefined))
 if(!Number.isInteger(n)||n<2||!Number.isFinite(each)||each<=0||!Number.isFinite(total)||
   Math.abs(n*each-total)>0.000001||!['m','km','cal','s','min'].includes(unit))return null
 const suffix=unit==='cal'?' kcal':' '+unit
 return {n,each:fmt(each)+suffix,total:fmt(total)+suffix,label:n+' × '+fmt(each)+suffix+' · '+fmt(total)+suffix+' totalt'}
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
  if(m){columns.push({name,values:Array(n).fill(m.each),total:m.total});return}
  const sets=r.sets||r.workout_sets
  if(!Array.isArray(sets)||sets.length!==n||Number(r.measurement_rounds)!==n||
    !sets.every(s=>s?.reps>0&&s.flow_status!=='skipped'&&(!s.complex_status||s.complex_status==='complete')))return
  const reps=sets.reduce((sum,s)=>sum+Number(s.reps),0)
  volume+=sets.reduce((sum,s)=>sum+s.reps*(Number(s.load_kg)||0),0)
  columns.push({name,values:sets.map(s=>fmt(s.reps)),total:fmt(reps)+' rep'})
 })
 return {n,columns,volume}
}
