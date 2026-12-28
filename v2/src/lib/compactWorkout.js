import {heightChoices,prescribedKgLabel} from './doseProfile.js'
export const ACTIVE_WOD_LEVELS=Object.freeze([{id:'rx',label:'RX'},{id:'scaled',label:'Scaled'},{id:'foundation',label:'Foundation'}])
const entered=v=>v!=null&&String(v).trim()!==''
const positive=v=>entered(v)&&Number.isFinite(Number(v))&&Number(v)>0
const nonnegative=v=>entered(v)&&Number.isFinite(Number(v))&&Number(v)>=0
// Missing levels remain missing. Never convert a percent or RIR to guessed kg.
export function resultPlan(item,level){
 const dose=item?.prescription_levels?.[level]||item?.levels?.[level]
 if(!dose||item?.is_rest||item?.is_complex)return null
 const values={}
 if(item.reps_mode!=='amrap'&&positive(dose.reps)&&Number.isInteger(Number(dose.reps)))values.reps=String(Number(dose.reps))
 const heights=item.uses_height?heightChoices(dose):[]
 const commonHeight=heights.find(x=>x.id==='common');if(commonHeight)values.height_cm=commonHeight.value
 const loads=[]
 if(item.uses_load&&dose.loadMode==='kg'){
  const m=nonnegative(dose.loadKgMen)?String(Number(dose.loadKgMen)):null
  const k=nonnegative(dose.loadKgWomen)?String(Number(dose.loadKgWomen)):null
  const kg=id=>prescribedKgLabel(dose,id,item)
  if(m!==null&&k!==null&&m===k)loads.push({id:'common',label:kg('common'),value:m})
  else {
   if(m!==null)loads.push({id:'men',label:'M '+kg('men'),value:m})
   if(k!==null)loads.push({id:'women',label:'K '+kg('women'),value:k})
  }
  if(!loads.length&&nonnegative(dose.loadKg))loads.push({id:'common',label:kg('common'),value:String(Number(dose.loadKg))})
 }
 return Object.keys(values).length||loads.length||heights.length?{values,loads,...(heights.length?{heights}:{})}:null
}
export function fillResultPlan(item,level,choice=null,{count=Infinity,replace=false}={}){
 const plan=resultPlan(item,level)
 if(!plan||!Array.isArray(item.sets))return item
 const fields={...plan.values};const height=plan.heights?.find(x=>x.id===choice)||plan.heights?.find(x=>x.id==='common');if(height)fields.height_cm=height.value
 const load=plan.loads.find(x=>x.id===choice)||plan.loads.find(x=>x.id==='common')
 if(load)fields.load_kg=load.value
 let changed=false
 const sets=item.sets.map((set,index)=>{
  if(index>=count||set.flow_status==='done')return set
  const patch={}
  // A different or unselected profile must not retain a previous suggested kg.
  // Explicitly edited weights and completed sets remain untouched.
  if(!load&&item.uses_load&&set.planned_fields?.includes('load_kg')&&entered(set.load_kg))patch.load_kg='';if(!height&&item.uses_height&&set.planned_fields?.includes('height_cm')&&entered(set.height_cm))patch.height_cm=''
  for(const [field,value] of Object.entries(fields))if(replace||!entered(set[field])||set.planned_fields?.includes(field))patch[field]=value
  if(!Object.keys(patch).length)return set
  changed=true
  return {...set,...patch,planned_fields:[...new Set([...(set.planned_fields||[]),...Object.keys(patch)])]}
 })
 return changed?{...item,sets,prescribed_sets_prefilled:true}:item
}
export function editPlannedSet(set,patch){
 const planned=(set.planned_fields||[]).filter(field=>!Object.hasOwn(patch,field))
 return {...set,flow_status:'',...patch,planned_fields:planned}
}
export function refreshResultPlan(item,level,choice=null){
 // A level change affects suggested values only, never manually entered values.
 const plan=resultPlan(item,level)
 return {...item,sets:(item.sets||[]).map(set=>{
  if(set.flow_status==='done')return set
  const patch={}
  for(const field of set.planned_fields||[])patch[field]=plan?.values[field]??(field==='load_kg'?(plan?.loads.find(x=>x.id===choice)||plan?.loads.find(x=>x.id==='common'))?.value??'':field==='height_cm'?(plan?.heights?.find(x=>x.id===choice)||plan?.heights?.find(x=>x.id==='common'))?.value??'':'')
  return {...set,...patch}
 })}
}
export function clearUnfinishedPlan(item,count){return {...item,sets:(item.sets||[]).map((set,index)=>{if(index<count||set.flow_status==='done'||!set.planned_fields?.length)return set;return {...set,...Object.fromEntries(set.planned_fields.map(field=>[field,''])),planned_fields:[]}})}}

// Suggest kg for existing planned reps or the optional working-weight field.
// Preserve explicit edits and never fill unperformed empty sets with repetitions.
export function suggestResultWeight(item,level,choice=null,{workingWeight=false,includeHeight=true}={}){
 const plan=resultPlan(item,level),load=plan?.loads.find(x=>x.id===choice)||plan?.loads.find(x=>x.id==='common')
 const height=includeHeight&&item.uses_height?(plan?.heights?.find(x=>x.id===choice)||plan?.heights?.find(x=>x.id==='common')):null
 if((!load&&!height)||!Array.isArray(item.sets))return item
 let changed=false
 const sets=item.sets.map((set,index)=>{
  if(set.flow_status==='done'||(!positive(set.reps)&&!(workingWeight&&index===0)))return set
  const patch={};if(load&&item.uses_load&&(!entered(set.load_kg)||set.planned_fields?.includes('load_kg')))patch.load_kg=load.value;if(height&&(!entered(set.height_cm)||set.planned_fields?.includes('height_cm')))patch.height_cm=height.value;if(!Object.keys(patch).length)return set;
  changed=true
  return {...set,...patch,planned_fields:[...new Set([...(set.planned_fields||[]),...Object.keys(patch)])]}
 })
 return changed?{...item,sets,prescribed_sets_prefilled:true}:item
}

/** Hide unused planned rows without removing explicitly entered work. Keep one editable blank row when none were completed. */
export function trimUnfinishedEmom(item,count){
 const cleared=clearUnfinishedPlan(item,count)
 const actual=(set)=>set.flow_status==='done'||['reps','load_kg','height_cm','time_seconds','time_text','rir','complex_status'].some(field=>entered(set[field]))
 const sets=cleared.sets.filter((set,index)=>index<count||actual(set))
 return {...cleared,sets:sets.length?sets:[cleared.sets[0]||{reps:'',load_kg:'',height_cm:'',time_text:'',time_seconds:'',rir:'',planned_fields:[]}]}
}
export function completedEmomSlots(elapsed,cycle,target,includeCurrent=false){
 const period=Math.max(1,Number(cycle)||1),limit=Math.max(0,Math.floor(Number(target)/period)||0),time=Math.max(0,Number(elapsed)||0)
 return Math.min(limit,Math.floor(time/period)+(includeCurrent&&time%period>0?1:0))
}
