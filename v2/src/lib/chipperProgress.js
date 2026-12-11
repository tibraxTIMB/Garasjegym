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

// A local cue for the current REP goal, never a result or a completion signal.
export function chipperTallyState(target,index,tally){
 const limit=target?.target_reps
 if(target?.unit!=='reps'||!Number.isSafeInteger(limit)||limit<=0)return null
 if(tally?.index!==index||!Number.isSafeInteger(tally.done)||tally.done<0||tally.done>limit)
  return {index,done:0,previous:null}
 return {index,done:tally.done,previous:Number.isSafeInteger(tally.previous)&&tally.previous>=0&&tally.previous<tally.done?tally.previous:null}
}
export function changeChipperTally(target,index,raw,action){
 const tally=chipperTallyState(target,index,raw)
 if(!tally)return null
 if(action==='undo')return tally.previous===null?tally:{index,done:tally.previous,previous:null}
 if(![1,5,10].includes(action)||tally.done===target.target_reps)return tally
 return {index,done:Math.min(target.target_reps,tally.done+action),previous:tally.done}
}
