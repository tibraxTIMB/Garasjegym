// A round sequence is deliberately stored in existing level reps strings.
// All RX rows must agree before treating the sequence as a shared round plan.
export function parseRoundReps(value){
 const raw=String(value??'').trim()
 if(!/^\d+(?:\s*[-–—/,]\s*\d+){1,99}$/.test(raw))return []
 const result=raw.split(/\s*[-–—/,]\s*/).map(Number)
 return result.every(n=>Number.isInteger(n)&&n>0&&n<=10000)?result:[]
}
export function sharedRoundReps(items=[]){
 const rows=items.filter(x=>!x.is_rest)
 if(!rows.length)return []
 const values=rows.map(x=>parseRoundReps((x.levels||x.prescription_levels)?.rx?.reps??x.reps))
 const first=values[0]
 return first.length&&values.every(v=>v.join('-')===first.join('-'))?first:[]
}
export function repsAtRound(value,index,{cycle=false}={}){
 const values=parseRoundReps(value)
 if(!values.length)return String(value??'').trim()
 const n=Math.max(0,Math.floor(Number(index)||0))
 return String(values[cycle?n%values.length:Math.min(n,values.length-1)])
}
export function applyRoundReps(item,sequence,applySharedReps){
 const reps=sequence.join('-')
 return {...item,reps,levels:applySharedReps(item.levels,reps)}
}

// A guided For Time sequence can have different reps per movement, but all
// explicit sequences must have the same number of rounds. Never infer a
// movement or completion from elapsed time.
export function guidedRepPlan(items=[],level='rx'){
 if(!Array.isArray(items)||!items.length||items.length>30||Array.from(items).some(x=>!x||typeof x!=='object'||Array.isArray(x)||x.is_rest))return []
 const rows=items.map((item,index)=>{
  const levels=item.prescription_levels||item.levels
  const dose=levels?.[level]
  if(levels&&!dose)return null
  const raw=dose?.reps??item.reps
  const seq=parseRoundReps(raw)
  const fixed=/^\d+$/.test(String(raw??'').trim())?Number(raw):0
  return {index,name:item.exercise_name||item.name||'Øving',seq,fixed}
 })
 if(rows.some(r=>!r||!r.seq.length&&!(r.fixed>0&&r.fixed<=10000)))return []
 const count=rows.find(r=>r.seq.length)?.seq.length||0
 if(!count||rows.some(r=>r.seq.length&&r.seq.length!==count))return []
 return Array.from({length:count},(_,round)=>rows.map(r=>({index:r.index,name:r.name,round:round+1,reps:r.seq.length?r.seq[round]:r.fixed}))).flat()
}
export function guidedRepProgress(plan=[],confirmed=0){
 const count=Math.max(0,Math.min(plan.length,Number.isInteger(confirmed)?confirmed:0))
 const done=plan.slice(0,count)
 return {count,total:plan.length,current:plan[count]||null,next:plan[count+1]||null,rounds:done.filter((step,i)=>!plan[i+1]||plan[i+1].round!==step.round).length,reps:done.reduce((n,s)=>n+s.reps,0),complete:plan.length>0&&count===plan.length}
}
