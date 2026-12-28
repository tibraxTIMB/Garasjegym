// Compact editor for the existing prescription schema. Shared repetitions;
// male and female weights only where the exercise has external loading.
import {isValidRirTarget} from './compositeWod.js'
import {parseRoundReps} from './roundReps.js'
import {prescribedImplementCount} from './doseProfile.js'
import {canChooseTwoWeights} from './weightChoice.js'
import {flowKeyValue} from './flowKeypad.js'
const enteredDose=v=>v!=null&&String(v).trim()!==''
// One presentation rule for rep-capable exercises, independent of the editor surface.
export function dosePresentation({ex={},dose={},metric:defaultMetric,format='',timed=false,prep=false}={}){
 const metric=prep&&defaultMetric==='time'&&Number(dose.reps)>0?null:defaultMetric
 const repQuantity=!ex.is_rest&&format!=='Death By'&&!['rowing','distance','calories','time'].includes(metric)
 const timedReps=repQuantity&&timed
 const amrap=timedReps&&ex.repsMode==='amrap'
 return {metric,repQuantity,timedReps,amrap}
}
export function compactDoseRows(items,level){
 return items.map(({ex,dose:d={},metric:defaultMetric,fields={},timed,strength,prep=false,format=''})=>{
  // Saved warmup items can contain both a suggested time and prescribed reps.
  // Match direct editor precedence, without mutating the saved prescription.
  const {metric,repQuantity,timedReps,amrap}=dosePresentation({ex,dose:d,metric:defaultMetric,format,timed,prep})
  const cells=[]
  const quantityPatch=(key,value)=>prep?{reps:'',durationSeconds:'',distanceMeters:'',calories:'',[key]:value}:{[key]:value}
  const add=(id,label,value,patch,{decimal=false,kind='level',max=100000,pattern=false}={})=>cells.push({id,label,value:String(value??''),patch,decimal,kind,max,...(pattern?{pattern}: {})})
  if(ex.is_rest)add('pause','Pause (sek)',ex.pauseSeconds||'30',v=>({pauseSeconds:v}),{kind:'item',max:3600})
  else{
   if(strength)add('sets','Sett',d.sets,v=>({sets:v}),{max:30})
   if(repQuantity&&!amrap)add('reps',ex.is_complex?'Syklusar':'Reps',d.reps,v=>quantityPatch('reps',v))
   if(metric==='rowing'){
    const unit=ex.rowUnit||'m',field=unit==='m'?'distanceMeters':unit==='cal'?'calories':'durationSeconds'
    const value=level==='rx'?ex.rowValue:d[field]!==''&&d[field]!=null&&unit==='min'?String(Number(d[field])/60):d[field]
    add('row',({m:'Meter',cal:'Kaloriar',s:'Sekund',min:'Minutt'})[unit]||'Meter',value,v=>level==='rx'?{reps:'',distanceMeters:unit==='m'?v:'',calories:unit==='cal'?v:'',durationSeconds:unit==='s'?v:unit==='min'&&v!==''?String(Number(v)*60):''}:{[field]:unit==='min'&&v!==''?String(Number(v)*60):v},{kind:level==='rx'?'row':'level',decimal:unit==='min'})
   }
   if(metric==='time')add('time','Sekund',d.durationSeconds,v=>quantityPatch('durationSeconds',v))
   if(metric==='distance')add('distance','Meter',d.distanceMeters,v=>quantityPatch('distanceMeters',v))
   if(metric==='calories')add('cal','Kaloriar',d.calories,v=>quantityPatch('calories',v))
   if(fields.height){if(Object.hasOwn(d,'heightCmMen')||Object.hasOwn(d,'heightCmWomen')){add('heightMen','M cm',d.heightCmMen,v=>({heightCmMen:v,heightCm:''}),{max:300});add('heightWomen','K cm',d.heightCmWomen,v=>({heightCmWomen:v,heightCm:''}),{max:300})}else add('height','Høgd (cm)',d.heightCm,v=>({heightCm:v}),{max:300})}
   if(fields.load&&!['percent','rir','bodyweight'].includes(d.loadMode)){
    const paired=enteredDose(d.loadKgMen)||enteredDose(d.loadKgWomen)
    const shared=d.loadMode==='kg'&&!paired&&enteredDose(d.loadKg)
    const men=shared?d.loadKg:d.loadKgMen,women=shared?d.loadKg:d.loadKgWomen
    add('men','♂ kg',men,v=>({loadMode:'kg',loadKgMen:v,loadKg:'',...(shared?{loadKgWomen:String(women)}:{})}),{decimal:true,max:2000})
    add('women','♀ kg',women,v=>({loadMode:'kg',loadKgWomen:v,loadKg:'',...(shared?{loadKgMen:String(men)}:{})}),{decimal:true,max:2000})
   }
   if(fields.load&&d.loadMode==='rir')add('rir','RIR',d.rirRange||d.rir,v=>({rirRange:v.replace(/[–—]/g,'-'),rir:''}),{pattern:true,max:10})
   if(fields.load&&d.loadMode==='percent')add('percent','% 1RM',d.percent1rm,v=>({percent1rm:v}),{decimal:true,max:150})
  }
  const existingCount=fields.load?prescribedImplementCount(d,ex):undefined
  return {key:ex.key,name:ex.name,implementCount:existingCount??1,existingCount,
   canChooseTwoWeights:!!fields.load&&canChooseTwoWeights(ex),profile:ex.prescription_profiles,category:ex.category,body_area:ex.body_area,is_rest:ex.is_rest,is_complex:ex.is_complex,cells,timedReps,amrap,equipment:ex.equipment||'',special:d.loadMode==='bodyweight'?'Kroppsvekt':''}
 })
}
export function doseKeyAllowed(value,field,{partial=false}={}){
 if(field.id==='rir'&&value!==''){
  if(!partial)return isValidRirTarget(value)
  const max=Math.min(field.max??10,10)
  if(value==='-1'||partial&&value==='-')return true
  const match=typeof value==='string'&&value.match(/^(\d{1,2})(?:[-–—](\d{0,2}))?$/)
  if(!match)return false
  const [,low,high]=match
  return Number(low)<=max&&(high===undefined||high===''&&partial||high!==''&&(partial||Number(high)>=Number(low))&&Number(high)<=max)
 }
 if(value==='')return true
 if(typeof value!=='string'||value.length>10)return false
 if(!(field.decimal?/^\d+(?:\.\d*)?$/:/^\d+$/).test(value))return false
 return Number.isFinite(Number(value))&&Number(value)>=0&&Number(value)<=field.max
}

// The only forward action in mobile dose editing follows the prescription order.
// On the final field it closes the keypad; it never jumps back to an earlier row.
export function doseNextAction(fields,activeKey){
 const index=fields.findIndex(cell=>cell.key===activeKey)
 const current=fields[index],next=fields[index+1]
 if(!current||!next)return {label:'Ferdig',ariaLabel:'Ferdig',last:true}
 if(current.row?.key!==next.row?.key)return {label:'Neste øving',ariaLabel:'Neste øving',last:false}
 return {label:'Neste felt',ariaLabel:'Neste talfelt',last:false}
}

// Native dose inputs share the same round-sequence grammar as the workout engine.
// A comma is a rep separator, but remains a decimal separator for load and time.
export function normalizeCompactDoseInput(value,field){
 const raw=String(value??'').trim()
 return field.id==='reps'?raw.replace(/\s*[-–—/,]\s*/g,'-'):raw.replace(',','.').replace(/[–—]/g,'-')
}
export function compactDoseInputAllowed(value,field,{partial=false}={}){
 if(doseKeyAllowed(value,field,{partial}))return true
 if(field.id!=='reps')return false
 if(!partial)return parseRoundReps(value).length>0
 return /^\d+(?:-\d+){0,98}-(?:\d+)?$/.test(value)&&value.split('-').every(n=>n===''||Number(n)<=10000)
}

// The touch keypad supports the same repetitions as the direct editor; plain reps
// retain numeric entry, while an explicit separator starts a round sequence.
export function compactRepKeyValue(value,key,{fresh=false}={}){
 const before=normalizeCompactDoseInput(value,{id:'reps'})
 const nextKey=[',','/','-'].includes(key)?'-':key
 const pattern=nextKey==='-'||(!fresh&&before.includes('-'))
 return flowKeyValue(before,nextKey,{pattern,fresh})
}
