import {resultPlan,editPlannedSet} from './compactWorkout.js'
const entered=v=>v!=null&&String(v).trim()!==''
export function fixedRoundDose(items,level){
 if(!Array.isArray(items)||!items.length)return null
 const reps=items.map(item=>{
  if(!item||item.is_rest||item.is_complex||item.reps_mode==='amrap'||!['none','alternating',null,undefined].includes(item.side_mode)||entered(item.rowValue)||['cal','m','km','s','min'].includes(item.rowUnit)&&item.prescription_levels?.[level]&&['calories','distanceMeters','durationSeconds'].some(k=>Number(item.prescription_levels[level][k])>0))return 0
  const r=Number(resultPlan(item,level)?.values?.reps)
  return Number.isInteger(r)&&r>0?r:0
 })
 return reps.every(r=>r>0)?reps:null
}
/** Explicit confirmation only. Preserve manually recorded reps, loads and other measurements. */
export function confirmFixedRounds(items,level,rounds,extra=0){
 const dose=fixedRoundDose(items,level)
 if(!dose||!Number.isInteger(rounds)||rounds<0||rounds>200||!Number.isInteger(extra)||extra<0||extra>=dose.reduce((n,r)=>n+r,0))throw Error('Kontroller rundar, ekstra reps og fast rep-dosering.')
 if(items.some(item=>(item.sets||[]).some(set=>entered(set.reps)||set.flow_status==='done'||['time_seconds','time_text','rir','complex_status'].some(k=>entered(set[k])))))throw Error('Det finst allereie detaljresultat. Rett dei manuelt utan å overskriva.')
 let remaining=extra
 return items.map((item,index)=>{
  const rep=dose[index],partial=Math.min(rep,remaining)
  remaining-=partial
  const targets=[...Array(rounds).fill(rep),...(partial?[partial]:[])]
  const source=item.sets||[]
  if(source.slice(1).some(s=>entered(s.load_kg)||entered(s.height_cm)))throw Error('Ulike settbelastningar må registrerast manuelt.')
  if(!targets.length)return item
  const first=source[0]||{}
  const fields={}
  if(entered(first.load_kg))fields.load_kg=first.load_kg
  if(entered(first.height_cm))fields.height_cm=first.height_cm
  return {...item,prescribed_sets_prefilled:false,sets:targets.map(r=>editPlannedSet({...first,planned_fields:[]},{reps:String(r),...fields}))}
 })
}
