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
