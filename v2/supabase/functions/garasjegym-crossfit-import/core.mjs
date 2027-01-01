import {createWodEngineConfig,buildLegacyCompatibleBlock,scoreForWodFormat} from '../../../src/lib/wodEngine.js'

export const CATEGORY='CrossFit.com'
export const LEVELS={rx:'RX',intermediate:'Intermediate',beginner:'Beginner',adapted:'GG Adapted'}
export const ALLOWED_FORMATS=['AMRAP','For Time','Chipper','EMOM','Strength']
export function osloClock(now=new Date()){
 const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Oslo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hourCycle:'h23'}).formatToParts(now).map(x=>[x.type,x.value]))
 return {date:parts.year+'-'+parts.month+'-'+parts.day,hour:Number(parts.hour)}
}
export const isImportWindow=hour=>[5,6,7,8].includes(hour)
const assert=(ok,msg)=>{if(!ok)throw new Error(msg)}
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max
const number=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max
const plain=x=>x&&typeof x==='object'&&!Array.isArray(x)
const clean=(x,max=180)=>typeof x==='string'&&x.trim().length>0&&x.length<=max&&!/[\x00-\x1f]/.test(x)
const norm=x=>String(x||'').normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')
const round=x=>Math.round(x*100)/100
const only=(obj,keys)=>plain(obj)&&Object.keys(obj).every(k=>keys.includes(k))
const checkUrl=value=>{let u;try{u=new URL(value)}catch{throw Error('Ugyldig kjeldelenkje')}assert(u.protocol==='https:'&&['crossfit.com','www.crossfit.com'].includes(u.hostname)&&!u.username&&!u.password&&!u.port,'Kjeldelenkja må peike til crossfit.com');return u.href}
export async function stableId(date,level){
 const input=new TextEncoder().encode('gg-crossfit-com/v1/'+date+'/'+level)
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',input)).slice(0,16)
 bytes[6]=(bytes[6]&15)|128;bytes[8]=(bytes[8]&63)|128
 const hex=Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
 return hex.slice(0,8)+'-'+hex.slice(8,12)+'-'+hex.slice(12,16)+'-'+hex.slice(16,20)+'-'+hex.slice(20)
}
function convert(value,units,min,max,tag){
 assert(only(value,['value','unit'])&&number(value.value,min,max)&&Object.hasOwn(units,value.unit),'Ugyldig '+tag)
 return round(value.value*units[value.unit])
}
function itemFor(row,catalog,format,index,slots){
 assert(only(row,['exercise','reps','distance','calories','durationSeconds','load','loadMen','loadWomen','height','heightMen','heightWomen','implementCount','sets','slots','sideMode']),'Ustøtta øvingsdosering')
 assert(clean(row.exercise),'Øvingsnamn manglar')
 const candidates=catalog.filter(e=>e.is_active===true&&norm(e.name)===norm(row.exercise)&&e.id)
 assert(candidates.length===1,'Uavklart katalogtreff: '+row.exercise)
 const exercise=candidates[0]
 const targets=['reps','distance','calories','durationSeconds'].filter(k=>row[k]!=null)
 assert(targets.length===1,'Nøyaktig eitt arbeidsmål per øving er kravd')
 let reps='',distance='',calories='',seconds=''
 if(row.reps!=null){
  if(Array.isArray(row.reps)){assert(format==='For Time'&&row.reps.length>=2&&row.reps.length<=100&&row.reps.every(v=>integer(v,1,10000)),'Ustøtta repstige');reps=row.reps.join('-')}
  else{assert(integer(row.reps,1,10000),'Ugyldig repetisjonstal');reps=String(row.reps)}
 }
 if(row.distance!=null)distance=String(convert(row.distance,{m:1,km:1000,mi:1609.344,ft:0.3048,yd:0.9144},0.01,100000,'distanse'))
 if(row.calories!=null){assert(integer(row.calories,1,10000),'Ugyldige kaloriar');calories=String(row.calories)}
 if(row.durationSeconds!=null){assert(integer(row.durationSeconds,1,3600),'Ugyldig arbeidstid');seconds=String(row.durationSeconds)}
 const weighted=row.load!=null||row.loadMen!=null||row.loadWomen!=null
 assert(!weighted||row.load!=null&&row.loadMen==null&&row.loadWomen==null||row.load==null&&row.loadMen!=null&&row.loadWomen!=null,'Ufullstendig vektval')
 const kg=x=>{
  const exact=convert(x,{kg:1,lb:0.45359237},0,2000,'vekt')
  const bar=/^(stong|vektstang|barbell)$/i.test(exercise.equipment||'')
  return String(x.unit==='lb'&&bar?(Math.round(exact/2.5)*2.5||exact):exact)
 }
 const height=x=>String(convert(x,{cm:1,in:2.54},1,200,'høgd'))
 const hasHeight=row.height!=null||row.heightMen!=null||row.heightWomen!=null
 assert(!hasHeight||row.height!=null&&row.heightMen==null&&row.heightWomen==null||row.height==null&&row.heightMen!=null&&row.heightWomen!=null,'Ufullstendig høgdeval')
 assert(row.implementCount==null||[1,2].includes(row.implementCount),'Ugyldig tal på reiskapar')
 assert(row.implementCount!==2||/dumbbell|kettlebell|manual|hantel/i.test(exercise.name+' '+exercise.equipment),'To vekter krev manual eller kettlebell')
 assert(row.sideMode==null||['none','both','left','right','alternating'].includes(row.sideMode),'Ustøtta sidemodus')
 assert(format==='Strength'?integer(row.sets,1,30)&&integer(row.reps,1,100):row.sets==null,'Styrkesett krev eige format')
 const dose={reps,sets:format==='Strength'?String(row.sets):'',distanceMeters:distance,calories,durationSeconds:seconds,loadMode:weighted?'kg':'none',loadKg:row.load!=null?kg(row.load):'',loadKgMen:row.loadMen!=null?kg(row.loadMen):'',loadKgWomen:row.loadWomen!=null?kg(row.loadWomen):'',heightCm:row.height!=null?height(row.height):'',heightCmMen:row.heightMen!=null?height(row.heightMen):'',heightCmWomen:row.heightWomen!=null?height(row.heightWomen):'',implementCount:row.implementCount??1,repsOverride:false}
 const assigned=row.slots??(slots?Array.from({length:slots},(_,i)=>i+1):null)
 assert(format==='EMOM'?Array.isArray(assigned)&&assigned.length>0&&assigned.every(x=>integer(x,1,slots))&&new Set(assigned).size===assigned.length:row.slots==null,'Ugyldig EMOM-stasjon')
 const loadKg=weighted?Number(dose.loadKg||dose.loadKgMen):null
 const isRow=/^(row|rowing|romaskin|rowerg)\b/i.test(exercise.name)||/romaskin|rowerg/i.test(exercise.equipment||'')
 const qty=distance?Number(distance):calories?Number(calories):seconds?Number(seconds):null
 const unit=distance?'m':calories?'cal':seconds?'s':null
 return {sort_order:index+1,exercise_id:exercise.id,exercise_name:exercise.name,category:exercise.category??null,body_area:exercise.body_area??null,equipment:exercise.equipment??null,side_mode:row.sideMode??null,is_rest:false,is_complex:false,block_id:null,reps:format==='Strength'?null:integer(row.reps,1,10000)?row.reps:null,load_mode:weighted?'kg':null,load_kg:loadKg,meters:distance?Number(distance):null,calories:calories?Number(calories):null,work_seconds:seconds?Number(seconds):null,row_value:isRow?qty:null,row_unit:isRow?unit:null,minute_slot:assigned?.join(',')??null,sets:format==='Strength'?Array.from({length:row.sets},()=>({reps:row.reps,load_mode:weighted?'kg':null,load_kg:loadKg,rest_seconds:0})):null,levels:Object.fromEntries(['rx','intermediate','scaled','foundation'].map(k=>[k,{...dose}]))}
}
function variantToSchema(v,catalog){
 assert(only(v,['level','title','format','durationSeconds','timeCapSeconds','rounds','periodSeconds','items']),'Ustøtta WOD-felt')
 assert(Object.hasOwn(LEVELS,v.level)&&clean(v.title)&&ALLOWED_FORMATS.includes(v.format),'Ustøtta variant eller WOD-format')
 const f=v.format,timed=['AMRAP','EMOM'].includes(f),strength=f==='Strength'
 assert(timed?integer(v.durationSeconds,60,36000):v.durationSeconds==null,'Ugyldig varigheit')
 assert(v.timeCapSeconds==null||!timed&&integer(v.timeCapSeconds,60,36000),'Ugyldig tidsgrense')
 assert(f==='EMOM'?integer(v.periodSeconds,5,3600)&&v.durationSeconds%v.periodSeconds===0&&v.durationSeconds/v.periodSeconds<=120:v.periodSeconds==null,'Ugyldig EMOM-klokke')
 assert(['For Time','Chipper'].includes(f)?integer(v.rounds,1,100)&&(f!=='Chipper'||v.rounds===1):v.rounds==null,'Ugyldig rundetal')
 assert(Array.isArray(v.items)&&v.items.length>0&&v.items.length<=30,'Ingen eller for mange øvingar')
 const slots=f==='EMOM'?v.durationSeconds/v.periodSeconds:null
 const items=v.items.map((row,i)=>itemFor(row,catalog,f,i,slots))
 if(slots)assert(Array.from({length:slots},(_,i)=>i+1).every(s=>items.some(x=>x.minute_slot.split(',').includes(String(s)))),'EMOM har tomme intervall')
 const sequences=v.items.filter(x=>Array.isArray(x.reps))
 assert(sequences.every(x=>x.reps.length===v.rounds),'Repstige og rundetal samsvarar ikkje')
 if(sequences.length)assert(sequences.length===v.items.length&&sequences.every(x=>x.reps.join('-')===sequences[0].reps.join('-')),'Ulik repstige krev manuell kontroll')
 const duration=timed?v.durationSeconds:null,cap=f==='AMRAP'?duration:v.timeCapSeconds??null
 const interval={work_seconds:f==='EMOM'?v.periodSeconds:null,rest_seconds:0,work_every_seconds:f==='EMOM'?v.periodSeconds:null,work_every_minutes:f==='EMOM'?v.periodSeconds/60:null}
 const scoring=scoreForWodFormat(f),engine=createWodEngineConfig({scoreType:scoring.type,scoreFields:scoring.fields})
 const schema={version:6,format:f,library_category:CATEGORY,structure:strength?'strength':f==='EMOM'?'interval_clock':'metcon',duration_minutes:duration?Math.ceil(duration/60):null,duration_seconds:duration,time_cap_minutes:cap?cap/60:null,time_cap_seconds:cap,rounds:v.rounds??null,planned_for_time_rounds:v.rounds??null,interval,items,wod_engine:{...engine,blocks:[buildLegacyCompatibleBlock({format:f,items,durationSeconds:duration,engine,interval})]},...(f==='EMOM'?{emom_layout:'manual'}:{}),...(sequences.length?{round_rep_sequence:sequences[0].reps}:{})}
 return {schema,timer:{workout_schema:schema,duration_seconds:duration,work_seconds:interval.work_seconds,rest_seconds:0,rounds:slots??v.rounds??null}}
}
export async function buildDailyImport(payload,expectedDate,catalog,published=false){
 assert(only(payload,['version','source','date','url','kind','variants'])&&payload.version===1&&payload.source===CATEGORY&&payload.date===expectedDate,'Kjelde, versjon eller dato samsvarar ikkje')
 assert(/^\d{4}-\d{2}-\d{2}$/.test(expectedDate),'Ugyldig dato')
 const url=checkUrl(payload.url)
 if(payload.kind==='rest'){assert(!payload.variants||Array.isArray(payload.variants)&&payload.variants.length===0,'Kviledag med øvingar');return {date:expectedDate,url,status:'rest_day',rows:[]}}
 assert(payload.kind==='workout'&&Array.isArray(payload.variants)&&payload.variants.length>0&&payload.variants.length<=4,'Ufullstendig dagsøkt')
 assert(new Set(payload.variants.map(v=>v.level)).size===payload.variants.length&&payload.variants.some(v=>v.level==='rx'),'RX manglar eller variant er duplisert')
 const rows=[]
 for(const v of payload.variants){
  const {schema,timer}=variantToSchema(v,catalog)
  schema.external_source={source:CATEGORY,date:expectedDate,variant:v.level,url}
  const movements=schema.items.map(i=>{const d=i.levels.rx;return [i.exercise_name,d.reps&&d.reps+' reps',d.sets&&d.sets+' sett',d.distanceMeters&&d.distanceMeters+' m',d.calories&&d.calories+' cal',d.durationSeconds&&d.durationSeconds+' s',d.loadKg&&d.loadKg+' kg',d.loadKgMen&&d.loadKgMen+'/'+d.loadKgWomen+' kg'].filter(Boolean).join(' · ')}).join('\n')
  rows.push({id:await stableId(expectedDate,v.level),name:expectedDate+' · '+LEVELS[v.level]+' · '+v.title,format:v.format,category:'main',duration_minutes:schema.duration_minutes,movements,notes:'Kjelde: '+CATEGORY+' – '+url+'\nVariant: '+LEVELS[v.level]+'. Doseringa høyrer til denne varianten. GarasjeGym er ikkje tilknytt eller godkjend av CrossFit.',audience:'Alle medlemmar',is_published:published===true,is_archived:false,timer_settings:timer})
 }
 return {date:expectedDate,url,status:'imported',rows:[combineDailyRows(rows)]}
}
// Preserve the RX identity so existing references survive consolidation.
export function combineDailyRows(rows){
 const byLevel=Object.fromEntries(rows.map(r=>[r.timer_settings.workout_schema.external_source.variant,r]))
 const row=structuredClone(byLevel.rx)
 const schema=row.timer_settings.workout_schema
 const timing=s=>JSON.stringify([s.format,s.duration_seconds,s.time_cap_seconds,s.rounds,s.interval,s.items.map(i=>i.minute_slot)])
 for(const r of rows){
  const s=r.timer_settings.workout_schema
  assert(s.external_source.date===schema.external_source.date&&timing(s)===timing(schema),'Ulik klokke eller øvingsrekkje krev kontroll')
 }
 const mapping={rx:'rx',intermediate:'intermediate',scaled:byLevel.intermediate?'intermediate':'adapted',foundation:'beginner'}
 assert(!byLevel.adapted||!byLevel.intermediate,'Avklar tilpassa nivå')
 if(byLevel.adapted)mapping.scaled='adapted'
 for(const [index,item] of schema.items.entries()){
  const levels={}
  for(const [key,source] of Object.entries(mapping)){
   if(!byLevel[source])continue
   const alt=byLevel[source].timer_settings.workout_schema.items[index]
   const dose=structuredClone(alt.levels.rx)
   if(alt.exercise_id!==item.exercise_id){
    assert(item.exercise_name==='Push-up'&&alt.exercise_name==='Box Incline Push-up','Kontroller øvingsbyte')
    dose.variant=alt.exercise_name
    dose.instruction='Armhevingar med hendene på boks'
   }
   dose.repsOverride=dose.reps!==item.levels.rx.reps
   levels[key]=dose
  }
  item.levels=levels
 }
 schema.wod_engine.blocks[0].items=structuredClone(schema.items)
 schema.external_source.variant='combined'
 schema.external_source.levels=Object.keys(byLevel)
 row.name=row.name.replace(' · RX · ',' · ')
 row.movements=row.movements.replace(/(\d)\.(?=\d)/g,'$1,')
 row.notes=row.notes.split('\\n')[0]+'\\nVel nivå i GG. Scaled svarar til Intermediate når det er oppgitt, Foundation til Beginner.'
 return row
}
// Check the full date and terminal receipt before contacting the licensed source.
// No upstream I/O at all if the operator has not enabled the approved source.
export async function runDaily({now=new Date(),enabled=false,published=false,readReceipt,fetchDaily,readCatalog,insertRows,recordReceipt}){
 const {date,hour}=osloClock(now)
 if(!enabled)return {status:'disabled',date}
 if(!isImportWindow(hour))return {status:'outside_window',date}
 const receipt=await readReceipt(date)
 if(receipt)return {status:'already_recorded',date}
 const payload=await fetchDaily(date)
 if(payload==null)return {status:'not_ready',date}
 const built=await buildDailyImport(payload,date,payload.kind==='rest'?[]:await readCatalog(),published)
 if(built.rows.length)await insertRows(built.rows)
 await recordReceipt({source_date:date,source_url:built.url,status:built.status,wod_count:built.rows.length})
 return {status:built.status,date,count:built.rows.length}
}
