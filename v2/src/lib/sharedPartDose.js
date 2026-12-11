// Blank fields mean keep the existing per-exercise value. No coercion of sequences or timed doses.
export function sharedPartDosePatch(values={},allowSets=false){
 const patch={}
 for(const [field,max] of [['reps',10000],['sets',100]]){
  const value=String(values[field]??'').trim()
  if(field==='sets'&&!allowSets){if(value)return null;continue}
  if(!value)continue
  if(!/^\d+$/.test(value)||Number(value)<1||Number(value)>max)return null
  patch[field]=String(Number(value))
 }
 return Object.keys(patch).length?patch:null
}
