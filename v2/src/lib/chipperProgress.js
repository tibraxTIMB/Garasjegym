// Only explicit, sequential confirmations count; never infer work from time.
export function confirmedChipperCount(targets=[],value=0){
 return Number.isSafeInteger(value)&&value>=0?Math.min(targets.length,value):0
}
export function chipperConfirmedTotals(config,snapshot={}){
 if(config?.team_totals_only!==true||!Array.isArray(config.targets))return {}
 const n=confirmedChipperCount(config.targets,snapshot.chipper_confirmed_count)
 return Object.fromEntries(config.targets.slice(0,n).map((t,i)=>[i,String(t.target_reps)]))
}
export function nextChipperCount(targets,count,{running,elapsed,cap,locked}={}){
 const n=confirmedChipperCount(targets,count)
 if(!running||locked||n>=targets.length||cap>0&&elapsed>=cap)return n
 return n+1
}

// Leo: elapsed active-clock checkpoints, not inferred repetitions or wall time.
// A resumed legacy count may have no known previous checkpoint; do not invent it.
export function normalizeChipperSplits(value,count=Infinity,elapsed=Infinity){
 const rows=[];let last=-1,previous=0
 for(const r of Array.isArray(value)?value:[]){
  if(!Number.isSafeInteger(r?.index)||r.index<0||r.index>=count||r.index<=last||typeof r.exercise_name!=='string'||!r.exercise_name.trim()||!Number.isSafeInteger(r.elapsed_seconds)||r.elapsed_seconds<previous||r.elapsed_seconds>elapsed)continue
  const duration=r.index===last+1?r.elapsed_seconds-previous:null
  rows.push({index:r.index,exercise_name:r.exercise_name,elapsed_seconds:r.elapsed_seconds,duration_seconds:duration})
  last=r.index;previous=r.elapsed_seconds
 }
 return rows
}
export function appendChipperSplit(value,targets,index,elapsed){
 const rows=normalizeChipperSplits(value,index,elapsed)
 const name=targets?.[index]?.exercise_name
 if(!Number.isSafeInteger(index)||index<0||typeof name!=='string'||!name.trim()||!Number.isSafeInteger(elapsed)||elapsed<0)return rows
 return normalizeChipperSplits([...rows,{index,exercise_name:name,elapsed_seconds:elapsed}],index+1,elapsed)
}
