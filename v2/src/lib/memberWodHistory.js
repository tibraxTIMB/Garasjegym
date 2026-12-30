// Historical WOD evidence only. Never consult today's WOD or profile to fill a gap.
import {prescribedKg} from './doseProfile.js'
import {isIndividualPerformance,isUsablePerformedSet,recordedSetsWithStatus} from './performanceEvidence.js'
const arr=v=>Array.isArray(v)?v:[]
const obj=v=>v&&typeof v==='object'&&!Array.isArray(v)?v:{}
const n=v=>v==null||String(v).trim()===''||!Number.isFinite(Number(v))?null:Number(v)
const scalar=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'?v:typeof v==='boolean'?(v?'Ja':'Nei'):null
const norm=v=>String(v??'').trim().toLowerCase()
const name=i=>i?.exercise_name||i?.name||''
const itemFields=['sort_order','block_id','exercise_id','exercise_name','name','equipment','category','side_mode','is_rest','rest_duration_seconds','is_complex','complex_family','complex_steps','reps','reps_mode','load_mode','load_kg','percent_1rm','percent_1rm_min','percent_1rm_max','reference_rm','rir','rpe','row_value','row_unit','meters','calories','work_seconds','rest_seconds','tempo','coach_note','minute_slot','superset_group','levels','sets','round_rep_sequence','amrap_rounds','amrap_ladder','warmup_phase','prep_alternatives','load_per_implement']
const frameFields=['version','format','library_category','structure','duration_minutes','duration_seconds','time_cap_minutes','time_cap_seconds','rounds','combination_mode','emom_layout','interval','interval_exercise_count','interval_exercises','station_circuit','ladder','stimulus','coach_notes','prescription','custom_instructions','rx_notes','scaled_notes','superset_groups','complex_order','round_rep_sequence','planned_for_time_rounds','flowPurpose','flowReporting','warmup_plan']
const partFields=['id','title','format','formatLabel','partLabel','minutes','duration_seconds','seconds','time_cap_seconds','rounds','workSeconds','restSeconds','intervalSeconds','emomIntervalSeconds','emomLayout','interval','ladder','ladderStart','ladderStep','ladderDirection','deathByIntervalSeconds','combinationMode','combination_mode','station_circuit','purpose','reporting','flowPurpose','flowReporting','warm','warmup_group','participation','participant_count','collaboration','scoreMode','scoring','instruction','includeFinalRest','round_rep_sequence']
const safeSamspelFields=['version','main_track','participant_count','duration_seconds','switch_seconds','switch_rule','task','metric','tracks','targets','planned_sets','exercise_name','team_totals_only','erg_slots']
const pick=(v,keys)=>Object.fromEntries(keys.filter(k=>Object.hasOwn(obj(v),k)&&v[k]!=null).map(k=>[k,v[k]]))
const planPart=b=>({...pick(b,partFields),...(b.samspel?{samspel:pick(b.samspel,safeSamspelFields)}:{}),items:arr(b.items).map(i=>pick(i,itemFields))})
export function captureWodPlan(source){
 const schema=source?.timer_settings?.workout_schema
 if(!schema)return null
 return {version:1,wod_id:source.id||null,wod_name:source.name||null,frame:pick(schema,frameFields),items:arr(schema.items).map(i=>pick(i,itemFields)),blocks:arr(schema.composite_blocks).map(planPart),engine:pick(schema.wod_engine,['version','participation','collaboration','participant_count','scoring']),...(schema.samspel?{samspel:pick(schema.samspel,safeSamspelFields)}:{})}
}
export function historicalPlan(log){
 const d=obj(log.result_data),saved=obj(d.wod_program_snapshot),reports=arr(d.report_parts),engine=arr(d.wod_engine?.blocks)
 const useSaved=saved.version===1
 const frame=useSaved?obj(saved.frame):{}
 // The report is the contemporaneous part/item snapshot; engine is fallback, not today's library.
 const raw=reports.length?reports:useSaved&&arr(saved.blocks).length?saved.blocks:engine.length?engine:useSaved&&arr(saved.items).length?[{id:'main',format:frame.format||log.format,items:saved.items}]:[]
 const parts=raw.map((p,index)=>{
  const id=p.id||p.block_id||String(index)
  const extra=engine.find(b=>b.id===id)||((raw.length===1&&engine.length===1)?engine[0]:{})
  const original=arr(saved.blocks).find(b=>b.id===id)||{}
  const items=arr(p.items).length?p.items:arr(original.items).length?original.items:arr(extra.items).length?extra.items:raw.length===1?arr(saved.items):[]
  return {...planPart(extra),...planPart(original),...planPart(p),id,title:p.title||original.title||extra.title||'Del '+(index+1),items:items.map(i=>pick(i,itemFields))}
 })
 return {source:useSaved?'Lagra WOD-program':reports.length?'Lagra rapportdelar':engine.length?'Lagra treningsmotor':'Manglar historisk WOD',frame,parts,level:typeof d.prescription_level==='string'?d.prescription_level:null,variant:['common','men','women'].includes(d.prescription_variant)?d.prescription_variant:null,wodId:saved.wod_id||log.source_wod_id||null,wodNames:arr(d.wod_names).filter(v=>typeof v==='string').join(' / ')||saved.wod_name||null,engine:useSaved?obj(saved.engine):pick(d.wod_engine,['version','participation','collaboration','participant_count','scoring']),samspel:useSaved?saved.samspel:null}
}
// Preserve nested programming details as inspectable, chunked JSON, never executable formula cells.
// Excel permits at most 32767 UTF-16 characters in a cell.
function pieces(value){const s=typeof value==='string'?value:JSON.stringify(value);if(!s)return [''];const a=[];let current='';for(const c of s){if(current.length+c.length>30000){a.push(current);current=''}current+=c}if(current)a.push(current);return a}
const levels=i=>Object.entries(obj(i.levels)).filter(([k,v])=>typeof k==='string'&&v&&typeof v==='object')
function targetKg(item,dose,variant){
 if(dose){if(dose.loadMode!=='kg')return null
  if(variant)return n(prescribedKg(dose,variant))
  // Unknown historical variant is not an invitation to use the current profile.
  if(n(dose.loadKgMen)==null&&n(dose.loadKgWomen)==null)return n(dose.loadKg)
  return n(dose.loadKgMen)!=null&&n(dose.loadKgMen)===n(dose.loadKgWomen)?n(dose.loadKgMen):null
 }
 return null
}
export function historyTables(members,logs,exercises,sets){
 const mm=new Map(members.map(m=>[m.id,m])),by=(rows,k)=>{const map=new Map();for(const r of rows){const a=map.get(r[k])||[];a.push(r);map.set(r[k],a)}return map},es=by(exercises,'workout_log_id'),ss=by(sets,'workout_exercise_id')
 const tables=[
 ['WOD-historikk',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','WOD-ID','WOD-namn','Historisk kjelde','Vald nivå','Vald vektprofil','Programdelar','Planlagde øvingar']], [38,24,38,15,32,38,32,25,15,16,15,19]],
 ['WOD-delar',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Del-ID','Del','Format','Planlagd tid sek','Intervall sek','Rundar','Føremål','Rapportering','Instruksjon']], [38,24,38,15,32,24,24,18,18,16,12,16,18,55]],
 ['WOD-dosering',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Del-ID','Nr i del','Øving','Nivå','Sett','Reps / mønster','Lasttype','Felles kg','M kg','K kg','% 1RM','RIR','Sek','Meter','Cal','Cm','M cm','K cm','Tempo','Variant','Instruksjon']], [38,24,38,15,32,24,10,30,16,10,18,15,12,12,12,14,14,12,12,12,10,10,10,14,24,55]],
 ['WOD-planlagde sett',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Del-ID','Nr i del','Øving','Sett','Reps','Lasttype','Kg (lagra mal)','% 1RM','RIR','RPE','Pause sek','Tempo']], [38,24,38,15,32,24,10,30,10,12,15,20,14,14,12,14,14]],
 ['Plan mot faktisk',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Del-ID','Nr i del','Planlagd øving','Registrert øving','Øving-ID logg','Nivå','Vektprofil','Planlagde sett','Planlagde reps per dose','Planlagd kg','Registrert sett','Faktisk reps','Faktisk kg','RIR registrert','Avvik kg','Koplingsstatus']], [38,24,38,15,32,24,10,30,30,38,14,14,16,24,14,16,14,14,16,14,40]],
 ['WOD-programdata',[['Brukar-ID','Brukar','Økt-ID','Dato','Økt','Omfang','Del-ID','Nr i del','Felt','Bit','Verdi (tekst/JSON)']], [38,24,38,15,32,18,24,10,28,10,100]]
 ]
 for(const l of logs){
  const d=obj(l.result_data),p=historicalPlan(l),prefix=[l.member_id,mm.get(l.member_id)?.display_name||'Utan namn',l.id,l.workout_date,l.title]
  tables[0][1].push([...prefix,p.wodId,p.wodNames,p.source,p.level,p.variant,p.parts.length,p.parts.reduce((a,b)=>a+b.items.length,0)])
  const emit=(scope,id,i,o)=>{for(const [key,value] of Object.entries(o)){if(value==null)continue;for(const [j,chunk] of pieces(value).entries())tables[5][1].push([...prefix,scope,id,i,key,j+1,chunk])}}
  emit('WOD',null,null,p.frame);emit('Motor',null,null,p.engine);if(p.samspel)emit('Samspel',null,null,p.samspel)
  const stored=[...(es.get(l.id)||[])].sort((a,b)=>(a.sort_order??0)-(b.sort_order??0)),snap=arr(d.exercise_results)
  const aligned=snap.length===stored.length&&snap.every((s,i)=>norm(name(s))===norm(name(stored[i])))
  const used=new Set()
  for(const part of p.parts){
   tables[1][1].push([...prefix,part.id,part.title,part.format,n(part.seconds??part.duration_seconds??(n(part.minutes)==null?null:n(part.minutes)*60)),n(part.intervalSeconds??part.emomIntervalSeconds??part.interval?.work_every_seconds),n(part.rounds),part.purpose||part.flowPurpose,part.reporting||part.flowReporting,scalar(part.instruction)])
   const {items,...metadata}=part;emit('Del',part.id,null,metadata)
   for(const [index,item] of items.entries()){
    const pos=index+1,lv=levels(item)
    emit('Øving',part.id,pos,item)
    if(lv.length)for(const [key,v] of lv)tables[2][1].push([...prefix,part.id,pos,name(item),key,n(v.sets),scalar(v.reps),scalar(v.loadMode),n(v.loadKg),n(v.loadKgMen),n(v.loadKgWomen),n(v.percent1rm),scalar(v.rirRange??v.rir),n(v.durationSeconds),n(v.distanceMeters),n(v.calories),n(v.heightCm),n(v.heightCmMen),n(v.heightCmWomen),scalar(v.tempo),scalar(v.variant),scalar(v.instruction)])
    else tables[2][1].push([...prefix,part.id,pos,name(item),'Lagra felles mal',null,scalar(item.reps),scalar(item.load_mode),n(item.load_kg),null,null,n(item.percent_1rm),scalar(item.rir),n(item.work_seconds??item.rest_duration_seconds),n(item.meters),n(item.calories),null,null,null,scalar(item.tempo),null,scalar(item.coach_note)])
    arr(item.sets).forEach((s,j)=>tables[3][1].push([...prefix,part.id,pos,name(item),n(s.set_number)??j+1,scalar(s.reps),scalar(s.load_mode),n(s.load_kg),n(s.percent_1rm),scalar(s.rir),n(s.rpe),n(s.rest_seconds),scalar(s.tempo)]))
    // Only link a unique movement occurrence within an explicitly matched block.
    // Repeated names and substitutions are deliberately left unpaired unless unique.
    const single=p.parts.length===1,occurrences=items.filter(i=>norm(name(i))===norm(name(item))).length
    const candidates=aligned&&occurrences===1&&!item.is_rest?stored.map((e,i)=>({e,i,s:snap[i]})).filter(({e,s})=>norm(name(e))===norm(name(item))&&(s.block_id===part.id||single&&!s.block_id)):[]
    const match=candidates.length===1&&!used.has(candidates[0].e.id)?candidates[0]:null
    const level=arr(d.block_summary).find(b=>b.id===part.id)?.prescription_level||p.level
    const dose=level?obj(item.levels)[level]:null
    const kg=targetKg(item,dose,p.variant)
    const base=[...prefix,part.id,pos,name(item),match?name(match.e):null,match?.e.id||null,level,p.variant,n(dose?.sets),scalar(dose?.reps),kg]
    if(!match){tables[4][1].push([...base,null,null,null,null,null,item.is_rest?'Pause – ikkje sett':'Ingen eintydig registrert kopling']);continue}
    used.add(match.e.id)
    const actual=recordedSetsWithStatus({...match.e,workout_sets:[...(ss.get(match.e.id)||[])].sort((a,b)=>(a.set_number??0)-(b.set_number??0))},match.s)
    if(!actual.length){tables[4][1].push([...base,null,null,null,null,null,'Øving kopla – ingen registrerte sett']);continue}
    for(const [j,s] of actual.entries()){
     const previous=arr(match.s.sets),prior=previous.some(x=>x?.set_number!=null)?previous.find(x=>Number(x.set_number)===Number(s.set_number)):previous[(Number(s.set_number)||j+1)-1]
     const eligible=isIndividualPerformance(l)&&isUsablePerformedSet(s),actualKg=n(s.load_kg)
     tables[4][1].push([...base,n(s.set_number),n(s.reps),actualKg,n(prior?.rir),eligible&&kg!=null&&actualKg!=null?actualKg-kg:null,eligible?'Eintydig øvingskopling · nivådose':'Registrert – ikkje stadfesta individuell prestasjon'])
    }
   }
  }
  for(const e of stored.filter(e=>!used.has(e.id))){
   const actual=ss.get(e.id)||[],base=[...prefix,null,null,null,name(e),e.id,p.level,p.variant,null,null,null]
   for(const s of actual.length?actual:[{}])tables[4][1].push([...base,n(s.set_number),n(s.reps),n(s.load_kg),null,null,'Registrert utan eintydig historisk plankopling'])
  }
 }
 return tables
}
