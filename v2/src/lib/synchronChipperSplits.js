// Project authoritative, accepted server events. No per-device clock,
// no assignment-based timing, no inferred exercise completion.
export function synchronChipperSplits(state){
 const moves=state?.plan?.movements
 if(!Array.isArray(moves)||!Array.isArray(state?.events)||!Number.isSafeInteger(state.startAt))return []
 let index=0,prev=0,pausedAt=null,pausedMs=0
 const out=[]
 for(const e of state.events){
  if(!Number.isSafeInteger(e.at)||e.at<state.startAt)continue
  if(e.type==='pause'){pausedAt=e.at;continue}
  if(e.type==='resume'){if(pausedAt!==null)pausedMs+=e.at-pausedAt;pausedAt=null;continue}
  if(!['advance','finish'].includes(e.type))continue
  const m=moves[index]
  if(!m)break
  const effectiveAt=pausedAt??e.at
  const raw=Math.max(0,Math.floor((effectiveAt-state.startAt-pausedMs)/1000))
  const elapsed=state.plan.timeCapSeconds?Math.min(raw,state.plan.timeCapSeconds):raw
  if(elapsed<prev)return []
  out.push({index,exercise_name:m.name||m.id,elapsed_seconds:elapsed,duration_seconds:elapsed-prev,completed:e.abort!==true&&Number.isSafeInteger(e.actual)&&e.actual>=m.target})
  prev=elapsed;index++
  if(e.type==='finish')break
 }
 return out
}
