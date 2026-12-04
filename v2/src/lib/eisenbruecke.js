import {Profile} from '@garmin/fitsdk'
import {FIT_PROFILE_VERSION,GG_GARMIN_CATALOGUE} from './eisenbrueckeCatalogue.js'
const byId=new Map(GG_GARMIN_CATALOGUE.map(r=>[r.exerciseId,r]))
const norm=s=>String(s??'').normalize('NFKC').trim().toLowerCase()
const byName=new Map(GG_GARMIN_CATALOGUE.map(r=>[norm(r.name),r]))
const currentVersion=[Profile.version.major,Profile.version.minor,Profile.version.patch].join('.')
const uuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)
const enumCode=(type,name)=>Object.entries(Profile.types[type]||{}).find(([,v])=>v===name)?.[0]
export function checkedFitPair(pair){
 if(currentVersion!==FIT_PROFILE_VERSION||!Array.isArray(pair)||pair.length!==2||pair.some(x=>typeof x!=='string'))return null
 const [category,subtype]=pair,a=enumCode('exerciseCategory',category),b=enumCode(category+'ExerciseName',subtype)
 return a==null||b==null||category==='unknown'?null:{category,subtype,categoryCode:Number(a),subtypeCode:Number(b)}
}
// A default approximation is permitted only for an audited fixed-equipment movement.
// Multi-equipment exercises always require a deliberate selection for the actual performed occurrence.
const fixedDefault=new Set(['9630ac24-7fd4-4327-a116-3fad31330ab0']) // Pendlay Row
export function catalogueExercise(ex){
 if(ex?.exercise_id!=null){const row=byId.get(ex.exercise_id);return row&&norm(row.name)===norm(ex.exercise_name)?row:null}
 return byName.get(norm(ex?.exercise_name))||null
}
export function variantKey(pair){return pair.join(':')}
export function canSaveDefault(row){return !!row&&fixedDefault.has(row.exerciseId)&&row.status==='review'}
export function isStrengthMapping(row,mapping){
 return !!row&&!!mapping&&['Styrke','CrossFit','Kjerne'].includes(row.category)&&!['pose','move','warmUp','run','bike','indoorRow','indoorBike','cardioSensors'].includes(mapping.category)
}
function validApproval(row,approval){
 if(!row||!approval||approval.exercise_id!==row.exerciseId||approval.profile_version!==FIT_PROFILE_VERSION||approval.equipment!==row.equipment)return null
 const pair=[approval.fit_category,approval.fit_subtype],mapping=checkedFitPair(pair)
 if(!mapping)return null
 if(approval.variant_key==='default'){if(!canSaveDefault(row)||!row.candidates.some(p=>variantKey(p)===variantKey(pair)))return null}
 else if(approval.variant_key!==variantKey(pair))return null
 return mapping
}
export function resolveGarminExercise(ex,approvals=[],selectedPair=null){
 const row=catalogueExercise(ex)
 if(!row)return {row:null,mapping:null,status:'unmapped',reason:'Ukjend eller endra øvingsidentitet – kontroller den faktiske øvinga.'}
 const persisted=ex.exercise_id===row.exerciseId?approvals.filter(a=>a.exercise_id===row.exerciseId):[]
 if(selectedPair!=null){
  const m=checkedFitPair(selectedPair)
  const approved=persisted.some(a=>{const v=validApproval(row,a);return v&&variantKey([v.category,v.subtype])===variantKey(selectedPair)})
  return {row,mapping:m,status:m?(approved?'approved-variant':'session-confirmed'):'unmapped',reason:m?null:'Ugyldig FIT-kode'}
 }
 const preferred=persisted.find(a=>a.variant_key==='default'&&validApproval(row,a))
 if(preferred)return {row,mapping:validApproval(row,preferred),status:'approved-default',reason:null}
 if(row.status==='exact'){const mapping=checkedFitPair(row.mapping);return {row,mapping,status:mapping?'exact':'unmapped',reason:mapping?null:'FIT-profilen må kontrollerast på nytt.'}}
 return {row,mapping:null,status:row.status,reason:'Vel faktisk Garmin-variant. Ingen automatisk tilnærming.'}
}
export function approvalRecord(owner,ex,pair,{asDefault=false,confirmed=false}={}){
 const row=catalogueExercise(ex),m=checkedFitPair(pair)
 if(!uuid(owner)||!row||ex.exercise_id!==row.exerciseId||!m||!confirmed||asDefault&&(!canSaveDefault(row)||!row.candidates.some(p=>variantKey(p)===variantKey(pair))))throw Error('Stadfest ei gyldig kopling for den faktiske øvinga.')
 return {owner_id:owner,exercise_id:row.exerciseId,variant_key:asDefault?'default':variantKey(pair),fit_category:m.category,fit_subtype:m.subtype,profile_version:FIT_PROFILE_VERSION,equipment:row.equipment}
}
// A bulk confirmation is confined to one logged exercise occurrence, never other parts or sessions.
export function applyConfirmedVariant(existing,rows,row,pair,{allSets=false,confirmed=false}={}){
 if(!confirmed||!row?.id||!row.exerciseRecord?.id||!isStrengthMapping(row.catalogue,checkedFitPair(pair)))throw Error('Stadfest faktisk øving og utstyr.')
 const targets=allSets?rows.filter(r=>r.exerciseRecord?.id===row.exerciseRecord.id&&r.exerciseId===row.exerciseId):rows.filter(r=>r.id===row.id)
 if(!targets.length||targets.some(r=>r.catalogue?.exerciseId!==row.catalogue.exerciseId))throw Error('Øvingsidentiteten er endra.')
 return {...existing,...Object.fromEntries(targets.map(r=>[r.id,[...pair]]))}
}
export async function loadGarminApprovals(client,owner){
 if(!uuid(owner))throw Error('Ugyldig brukar')
 const rows=[]
 for(let from=0;from<10000;from+=200){
  const {data,error}=await client.from('garmin_exercise_approvals').select('owner_id,exercise_id,variant_key,fit_category,fit_subtype,profile_version,equipment').eq('owner_id',owner).order('exercise_id').order('variant_key').range(from,from+199)
  if(error)throw error
  if(!Array.isArray(data)||data.some(r=>r.owner_id!==owner))throw Error('Uventa svar frå øvingskoplingar')
  rows.push(...data);if(data.length<200)return rows
 }
 throw Error('For mange koplingar')
}
export async function saveGarminApproval(client,owner,ex,pair,options){
 const record=approvalRecord(owner,ex,pair,options)
 const {data,error}=await client.from('garmin_exercise_approvals').upsert(record,{onConflict:'owner_id,exercise_id,variant_key'}).select('owner_id,exercise_id,variant_key,fit_category,fit_subtype,profile_version,equipment').single()
 if(error)throw error
 if(!data||Object.keys(record).some(k=>record[k]!==data[k]))throw Error('Koplinga vart ikkje stadfesta')
 return data
}
export async function removeGarminApproval(client,owner,exerciseId,variant){
 const {data,error}=await client.from('garmin_exercise_approvals').delete().eq('owner_id',owner).eq('exercise_id',exerciseId).eq('variant_key',variant).select('owner_id,exercise_id,variant_key').maybeSingle()
 if(error)throw error
 if(data?.owner_id!==owner||data?.exercise_id!==exerciseId||data?.variant_key!==variant)throw Error('Fjerning vart ikkje stadfesta. Hent koplingane på nytt.')
}
