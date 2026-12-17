// Suggestions only. A target is not an achieved load or an estimated 1RM.
export function prWarmup(target,step=2.5){
 const t=Number(target),s=Number(step)
 if(!Number.isFinite(t)||t<=0||!Number.isFinite(s)||s<=0)return []
 const seen=new Set()
 return [[.4,5],[.6,3],[.75,2],[.85,1]].flatMap(([fraction,reps])=>{
  const kg=Number((Math.floor(t*fraction/s)*s).toFixed(3))
  if(kg<=0||kg>=t||seen.has(kg))return []
  seen.add(kg);return [{kg,reps}]
 })
}
export function restRemaining(deadline,now){
 return Number.isFinite(deadline)&&Number.isFinite(now)?Math.max(0,Math.ceil((deadline-now)/1000)):0
}

// The goal is a suggested attempt, not an achieved record or a completed set.
export function prAttemptPlan(protocol,target){
 const reps=({'1RM':1,'3RM':3,'5RM':5})[protocol],kg=Number(target)
 if(!reps||!Number.isFinite(kg)||kg<=0)return []
 return [...prWarmup(kg).map(step=>({...step,kind:'warmup'})),{kg,reps,kind:'attempt'}]
}
