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

// Reconfirm generated reps explicitly, preserving actual edits in retained sets.
// A manually edited set outside the new score must be resolved in Details.
export function verifyFixedRoundDraft(items,level,rounds,extra,prior=null){
 const originals=items.map(item=>{
  const row=prior?.rows?.find(r=>r.key===item.key)
  return row?{...item,sets:row.before,prescribed_sets_prefilled:row.prefilled}:item
 })
 const generated=confirmFixedRounds(originals,level,rounds,extra)
 const confirmed=generated.map((item,i)=>{
  const actual=items[i],row=prior?.rows?.find(r=>r.key===actual.key)
  if(!row)return item
  const previous=JSON.parse(row.generated)
  const sets=[...(item.sets||[])]
  for(const [index,set] of (actual.sets||[]).entries()){
   const old=previous[index]
   if(old&&JSON.stringify(set)===JSON.stringify(old))continue
   const target=sets[index]
   const noWork=!['reps','load_kg','height_cm','time_text','time_seconds','rir','complex_status'].some(k=>entered(set[k]))&&set.flow_status!=='done'
   if(!target||!entered(target.reps)){
    if(noWork)continue
    throw Error('Kontroller '+(actual.exercise_name||'øvinga')+' · sett '+(index+1)+' i Detaljar: dette settet har eigne mål og er ikkje med i dei nye rundane.')
   }
   if(!old||set.reps!==old.reps&&(!entered(set.reps)||Number(set.reps)!==Number(target.reps))){
    throw Error('Kontroller repetisjonane i Detaljar for '+(actual.exercise_name||'øvinga')+' · sett '+(index+1)+' før du stadfestar dei nye rundane.')
   }
   const edited=Object.fromEntries(Object.keys({...old,...set}).filter(k=>JSON.stringify(set[k])!==JSON.stringify(old[k])).map(k=>[k,set[k]]))
   sets[index]={...target,...edited}
  }
  return {...item,sets}
 })
 return {confirmed,receipt:{rounds,extra,rows:generated.flatMap((item,i)=>item===originals[i]&&!prior?.rows?.some(r=>r.key===item.key)?[]:[{
  key:item.key,before:originals[i].sets||[],prefilled:originals[i].prescribed_sets_prefilled,
  generated:JSON.stringify(item.sets||[]),
 }])}}
}

export function staleFixedRoundDraft(blocks,scores){
 return blocks.find(b=>{
  const draft=scores?.[b.id]?.fixedRoundDraft
  return draft&&(b.roundsCompleted!==draft.rounds||b.extra_reps!==draft.extra)
 })||null
}

// One explicitly entered actual barbell weight, only for homogeneous fixed-rep blocks.
export function canUseCommonRoundWeight(items,level){
 return !!fixedRoundDose(items,level)&&items.length>1&&items.every(item=>item.uses_load&&/^(?:vektstong|stong|barbell)(?:\s+og\s+rack)?$/i.test(String(item.equipment||'').trim())&&!item.load_per_implement&&!item.uses_height)
}
export function applyCommonRoundWeight(items,level,value){
 if(!entered(value))return items
 const kg=Number(value)
 if(!canUseCommonRoundWeight(items,level)||!Number.isFinite(kg)||kg<0||kg>1000)throw Error('Oppgi gyldig felles stongvekt.')
 return items.map(item=>{
  const sets=item.sets||[],first=sets[0]||{}
  if(sets.some(s=>entered(s.reps)||s.flow_status==='done'||['time_seconds','time_text','rir','complex_status'].some(k=>entered(s[k]))))throw Error('Det finst allereie detaljresultat. Bruk Detaljar.')
  if(sets.slice(1).some(s=>entered(s.load_kg)&&!s.planned_fields?.includes('load_kg')))throw Error('Det finst allereie eigne settvekter. Bruk Detaljar.')
  if(entered(first.load_kg)&&!first.planned_fields?.includes('load_kg')&&Number(first.load_kg)!==kg)throw Error('Ei øving har anna registrert vekt. Bruk Detaljar.')
  return {...item,sets:[editPlannedSet(first,{load_kg:String(kg)}),...sets.slice(1).map(s=>s.planned_fields?.includes('load_kg')?{...s,load_kg:'',planned_fields:s.planned_fields.filter(f=>f!=='load_kg')}:s)]}
 })
}
