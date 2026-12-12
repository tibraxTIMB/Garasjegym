// One authoritative metric for a rowing prescription: m, cal or seconds.
// Never keep an old 500 m target when a coach selects a fixed time.
const MEASURES=['distanceMeters','calories','durationSeconds']
const metricKey=unit=>unit==='cal'?'calories':unit==='s'||unit==='min'?'durationSeconds':'distanceMeters'
export function rowingDosePatch(unit,value){
 const raw=String(value??'').trim()
 const amount=unit==='min'&&raw!==''&&Number.isFinite(Number(raw))?String(Number(raw)*60):raw
 return {reps:'',distanceMeters:unit==='m'?raw:'',calories:unit==='cal'?raw:'',durationSeconds:unit==='s'||unit==='min'?amount:''}
}
// Preserves explicitly different values for the SAME metric at Scaled/Foundation.
// A change of unit intentionally clears incompatible measurements on all levels.
export function syncRowPrescription(item,previous=item){
 const unit=item.rowUnit||'m',prevUnit=previous.rowUnit||'m'
 const value=String(item.rowValue??'')
 const metric=metricKey(unit),patch=rowingDosePatch(unit,value)
 const was=previous.levels||{},priorRx=was.rx||{}
 const levels=Object.fromEntries(Object.entries(item.levels||{}).map(([level,dose])=>{
  if(level==='rx')return [level,{...dose,...patch}]
  const before=was[level]||{}
  const oldValue=before[metric]
  const independent=unit===prevUnit&&oldValue!=null&&String(oldValue)!==''&&String(oldValue)!==String(priorRx[metric]??'')
  return [level,{...dose,...patch,...(independent?{[metric]:oldValue}:{})}]
 }))
 return {...item,rowUnit:unit,rowValue:value,meters:'',calories:'',workSeconds:'',levels}
}
