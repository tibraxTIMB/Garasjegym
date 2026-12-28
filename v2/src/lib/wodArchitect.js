import {cardDose,cardTone,formatCardTime} from './wodCard.js'
import {syncRowPrescription} from './rowingPrescription.js'
import {flowPurpose,flowReporting} from './workoutFlow.js'
import {compositeBlockDuration,COMPOSITE_INTERVAL_FORMATS,isValidRirTarget} from './compositeWod.js'
import {isEmomFormat,emomDisplayLabel} from './wodEngine.js'
import {compositePartLabel} from './zuendung.js'

// Adapt editable rows to the same presentation contract as persisted WOD cards.
export function architectCardItem(item){
 const erg=item.equipment==='Romaskin'||/^(row|rowing|rowerg|row erg|roing|romaskin)$/i.test(String(item.name||'').trim())
 const row=erg?syncRowPrescription(item):item
 const levels=row.levels||{}
 return {...row,...(erg?{meters:'',calories:'',work_seconds:''}:{}),exercise_name:row.name,block_id:row.blockId,is_complex:!!row.is_complex&&!!row.complex_steps?.length,rest_duration_seconds:row.is_rest?Number(row.pauseSeconds):null,side_mode:row.sideMode||'none',reps_mode:row.repsMode,coach_note:row.coachNote,levels:{...levels,rx:{...(levels.rx||{})}}}
}

export function architectDose(item,level='rx'){
 return cardDose(architectCardItem(item),level,true)
}
export function architectSections(blocks,items,{composite=false,format='',seconds=0,category='standard',emomIntervalSeconds=null}={}){
 const rows=composite?blocks:[{id:'main',title:format,format,...(isEmomFormat(format)&&emomIntervalSeconds!=null?{emomIntervalSeconds}:{})}]
 return rows.map((b,index)=>{
  const group=composite?items.filter(x=>x.blockId===b.id):items
  const duration=composite?compositeBlockDuration(b,group.filter(x=>!x.is_rest).length):seconds
  const purpose=flowPurpose(b,{library_category:category})
  return {...b,index,group,seconds:duration,purpose,reporting:flowReporting(b,{library_category:category}),tone:cardTone({...b,warm:purpose==='prep'}),label:COMPOSITE_INTERVAL_FORMATS.includes(b.format)||b.format==='Stasjonssirkel'?`${b.workSeconds??45}/${b.restSeconds??15} × ${b.rounds??3}`:isEmomFormat(b.format)?emomDisplayLabel(Number(b.emomIntervalSeconds)||60):b.format,time:duration>0?formatCardTime(duration):'Open'}
 })
}
// Validate the actual prescribed metric; never require load for bodyweight or
// duplicate time/reps when the interval supplies the work target.
export function architectDoseIssue(item,{metric,format='',timed=false,level='rx',strength=false,optionalQuantity=false}={}){
 if(item.is_rest)return Number(item.pauseSeconds)>=1&&Number(item.pauseSeconds)<=3600?null:'Pause må vera 1–3600 sekund.'
 const d=item.levels?.[level]||{}, reps=String(d.reps??item.reps??'').trim()
 for(const [key,value] of Object.entries(item.levels||{})){
  if(value.loadMode==='rir'&&!isValidRirTarget(value.rirRange||value.rir))return key.toUpperCase()+': RIR må vera 0–10, -1 eller eit intervall.'
 }
 if(optionalQuantity){
  if(d.sets!==''&&d.sets!=null&&(!Number.isInteger(Number(d.sets))||Number(d.sets)<1||Number(d.sets)>30))return 'Sett må vera 1–30.'
  const entered=[reps,...['durationSeconds','distanceMeters','calories'].map(k=>d[k]),...(metric==='rowing'?[item.rowValue]:[])].some(v=>String(v??'').trim()!=='')
  if(!entered)return null
 }
 if(strength&&d.maxReps===true&&!reps){if(!Number.isInteger(Number(d.sets))||Number(d.sets)<1||Number(d.sets)>30)return 'Sett må vera 1–30.';return null}
 const validReps=Number(reps)>0||/^\d+(?:[-–/]\d+)+$/.test(reps)
 const quantity=validReps||['durationSeconds','distanceMeters','calories'].some(k=>Number(d[k])>0)
 if(format==='Death By')return null
 if(timed&&item.repsMode==='amrap')return null
 if(metric==='rowing')return Number(item.rowValue)>0?null:timed?'Vel roing som arbeid i intervallet eller skriv mengd.':'Skriv distanse, tid eller kaloriar.'
 if(metric==='height'&&(!validReps&&!timed))return 'Skriv repetisjonar eller vel maks reps i intervallet.'
 if(!quantity&&!timed)return metric==='time'?'Skriv varigheit i sekund.':metric==='distance'?'Skriv distanse eller repetisjonar.':metric==='calories'?'Skriv kaloriar eller repetisjonar.':'Skriv reps, tid eller annan gyldig mengd.'
 if(strength&&d.sets!==''&&d.sets!=null&&(!Number.isInteger(Number(d.sets))||Number(d.sets)<1||Number(d.sets)>30))return 'Sett må vera 1–30.'
 return null
}
export function hydrateArchitectLevels(item,defaults){
 const stored=item.levels||{},set=Array.isArray(item.sets)?item.sets[0]:null
 const old={...defaults.rx,reps:String(item.reps??set?.reps??''),sets:Array.isArray(item.sets)&&item.sets.length?String(item.sets.length):'',loadMode:set?.load_mode||item.load_mode||'none',loadKg:String(set?.load_kg??item.load_kg??''),percent1rm:String(set?.percent_1rm??item.percent_1rm??''),rir:String(set?.rir??item.rir??''),durationSeconds:String(item.work_seconds??''),distanceMeters:String(item.meters??''),calories:String(item.calories??'')}
 const result={...defaults,...stored,rx:{...old,...stored.rx}}
 // Old WODs may store one common kg value instead of the two visible weight fields.
 for(const level of ['rx','scaled','foundation']){
  // Migrate the old, row-wide two-dumbbell flag when opening a saved WOD.
  // A later choice on an individual level must take precedence.
  if(item.load_per_implement===true&&result[level]&&result[level].implementCount==null){
   result[level]={...result[level],implementCount:2}
  }
  const dose=result[level]
  if(!dose||dose.loadMode!=='kg'||dose.loadKg==null||dose.loadKg===''||dose.loadKgMen||dose.loadKgWomen)continue
  result[level]={...dose,loadKgMen:String(dose.loadKg),loadKgWomen:String(dose.loadKg)}
 }
 return result
}

// A saved warmup is one authoring part. Its timed sub-blocks retain their IDs and
// format so the existing timer, results and SYNCHRON contracts are unchanged.
export function logicalArchitectParts(parts,blocks,composite=true){
 const rows=[]
 for(const part of parts){
  const existing=part.warmup_group&&rows.find(p=>p.warmup_group===part.warmup_group)
  if(existing){existing.blockIds.push(part.id);existing.group.push(...part.group);existing.seconds+=part.seconds;existing.time=formatCardTime(existing.seconds);continue}
  rows.push({...part,group:[...part.group],blockIds:[part.id],partLabel:composite?part.warmup_group?'0':compositePartLabel(blocks,part.index):'A',...(part.warmup_group?{title:part.warmup_source_wod_name||'Oppvarming',label:'Oppvarming'}:{})})
 }
 return rows
}
export function logicalPartLabel(blocks,index){const b=blocks[index];return b?.warmup_group?'0':compositePartLabel(blocks,index)}
// Use the first unused letter, not the physical array offset. Renumbered labels
// are derived at render time; stored titles and IDs remain untouched.
export function nextMainPartLabel(blocks){return String.fromCharCode(65+blocks.filter(b=>!b.warmup_group).length)}
