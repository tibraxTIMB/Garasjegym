import {battleHistory,battleFloorRows} from './battleHistory.js'
import {workoutCompletionLabel} from './workoutFlow.js'
// Readable member history: historical plan separately from measured results.
import {historicalPlan} from './memberWodHistory.js'
import {cardDose} from './wodCard.js'
import {isIndividualPerformance,isUsablePerformedSet,performanceSnapshot,recordedSetsWithStatus} from './performanceEvidence.js'
const arr=x=>Array.isArray(x)?x:[]
const num=x=>x==null||String(x).trim()===''||!Number.isFinite(Number(x))?null:Number(x)
const fmt=x=>String(x??'')
const norm=x=>fmt(x).trim().toLowerCase()
const name=x=>x?.exercise_name||x?.name||'Øving'
const by=(rows,key)=>{const m=new Map();for(const r of rows){const list=m.get(r[key])||[];list.push(r);m.set(r[key],list)}return m}
const sum=xs=>{const a=xs.map(num).filter(x=>x!==null);return a.length?a.reduce((s,v)=>s+v,0):null}
const seconds=x=>num(x)==null?'':Math.floor(Number(x)/60)+':'+String(Math.floor(Number(x)%60)).padStart(2,'0')
const measured=(s)=>['reps','load_kg','height_cm','time_seconds'].some(k=>num(s[k])!==null)||!!s.time_text
const usable=isUsablePerformedSet
const line=(v,unit)=>num(v)==null?'':v+' '+unit
function dose(item,level,variant){
 if(!level&&item.levels)return 'Nivå ikkje lagra · '+Object.keys(item.levels).map(l=>l.toUpperCase()+': '+cardDose(item,l,true,'common')).join(' / ')
 return cardDose(item,level||'rx',true,variant||'common')
}
function result(log){
 const battle=battleHistory(log.result_data?.group_calorie_battle)
 if(battle)return [battle.line,seconds(log.result_data.elapsed_seconds??log.score_time_seconds)].filter(Boolean).join(' · ')
 const d=log.result_data||{},parts=arr(d.block_summary),primary=arr(d.block_primary_results)
 const lines=parts.map(b=>{const p=primary.find(x=>x.block_id===b.id||x.id===b.id);return [b.title||b.format||'Del',p?.value!=null?String(p.value)+' '+(p.unit||''):'',!p?[line(b.roundsCompleted,'rundar'),line(b.extra_reps,'ekstra reps'),line(b.calories,'cal'),line(b.distance,'m'),seconds(b.elapsed)].filter(Boolean).join(' · '):'',workoutCompletionLabel(b)].filter(Boolean).join(' · ')})
 for(const p of primary.filter(p=>!parts.some(b=>b.id===(p.block_id||p.id))))lines.push([p.title||'Delresultat',p.value,p.unit].filter(x=>x!=null&&x!=='').join(' '))
 if(lines.length)return lines.join('\n')
 return [line(log.score_rounds,'rundar'),line(log.score_reps,'ekstra reps'),seconds(log.score_time_seconds),line(log.score_load_kg,'kg'),line(log.score_calories,'cal'),line(log.score_distance,log.score_unit||'m')].filter(Boolean).join(' · ')||'Ikkje registrert'
}
function actualSummary(ex,snap,sets,individual,statusSnap=snap){
 const rows=recordedSetsWithStatus({...ex,workout_sets:sets},statusSnap),valid=rows.filter(s=>usable(s)&&measured(s)),weights=valid.map(s=>num(s.load_kg)).filter(x=>x!==null)
 const unique=[...new Set(weights)],reps=individual?sum(valid.map(s=>s.reps)):null,volume=individual?sum(valid.filter(s=>num(s.reps)!=null&&num(s.load_kg)!=null).map(s=>num(s.reps)*num(s.load_kg))):null
 const text=rows.filter(s=>measured(s)||s.flow_status||s.complex_status).map((s,i)=>{const old=arr(snap?.sets),prior=old.some(x=>x?.set_number!=null)?old.find(x=>Number(x.set_number)===Number(s.set_number)):old[(Number(s.set_number)||i+1)-1];return ['Sett '+(s.set_number??i+1),line(s.reps,'reps'),line(s.load_kg,'kg'),line(s.height_cm,'cm'),s.time_text||line(s.time_seconds,'sek'),line(prior?.rir,'RIR'),!usable(s)?s.flow_status||s.complex_status:''].filter(Boolean).join(' · ')}).join('\n')
 const row=ex.row_value!=null&&ex.row_unit?ex:!ex.row_unit&&snap?.row_value!=null&&snap?.row_unit?snap:{}
 const metric=[line(row.row_value,row.row_unit||''),row.row_value==null?line(ex.meters??snap?.meters,'m'):'',row.row_value==null?line(ex.calories??snap?.calories,'cal'):'',row.row_value==null?line(ex.work_seconds??snap?.work_seconds,'sek'):''].filter(Boolean).join(' · ')
 return {text:[text,metric].filter(Boolean).join('\n')||'Ikkje registrert',count:individual&&valid.length?valid.length:null,reps,kg:individual&&unique.length===1?unique[0]:null,weightText:unique.length>1?unique.join(' / '):'',volume,metric,meters:individual?num(ex.meters??snap?.meters):null,cal:individual?num(ex.calories??snap?.calories):null,sec:individual?(num(ex.work_seconds??snap?.work_seconds)??sum(valid.map(s=>s.time_seconds))):null,status:!individual?'Lag / ikkje stadfesta individuelt':rows.some(s=>!usable(s))?'Sjå settstatus':valid.length||metric?'Registrert':'Ikkje registrert'}
}
export function readableMemberTables(members,logs,exercises,sets){
 const mm=new Map(members.map(m=>[m.id,m])),es=by(exercises,'workout_log_id'),ss=by(sets,'workout_exercise_id')
 const overview=[['Medlem','Dato','Økt nr.','WOD / treningsøkt','Format','Nivå','WOD-program','Resultat','Registrert varigheit (min)','Status']],detail=[['Medlem','Dato','Økt nr.','WOD / treningsøkt','Del','Øving','Planlagt dosering','Utførte sett og målingar','Sett','Reps totalt','Kg (lik vekt)','Ulike vekter (kg)','Reps × kg','Meter','Cal','Arbeidstid (sek)','Status']]
 const ordered=[...logs].sort((a,b)=>fmt(mm.get(a.member_id)?.display_name).localeCompare(fmt(mm.get(b.member_id)?.display_name),'nn')||fmt(b.workout_date).localeCompare(fmt(a.workout_date))||a.id.localeCompare(b.id))
 for(const [index,l] of ordered.entries()){
  const d=l.result_data||{},plan=historicalPlan(l),individual=isIndividualPerformance(l),prefix=[mm.get(l.member_id)?.display_name||'Utan namn',l.workout_date,index+1,l.title]
  const stored=[...(es.get(l.id)||[])].sort((a,b)=>(a.sort_order??0)-(b.sort_order??0))
  const group=d.group_calorie_battle?battleFloorRows(stored,e=>ss.get(e.id)):stored
  const snaps=d.group_calorie_battle?battleFloorRows(arr(d.exercise_results)):arr(d.exercise_results)
  const aligned=snaps.length===group.length&&snaps.every((s,i)=>norm(name(s))===norm(name(group[i])))
  const used=new Set(),program=[]
  for(const [pi,part] of plan.parts.entries()){
   const label=(part.partLabel||part.title||'Del '+(pi+1))+' · '+(part.formatLabel||part.format||'')
   const level=arr(d.block_summary).find(b=>b.id===part.id)?.prescription_level||plan.level
   program.push(label+(num(part.seconds??part.duration_seconds)>0?' · '+seconds(part.seconds??part.duration_seconds):''))
   for(const item of part.items){
    const prescription=dose(item,level,plan.variant)
    program.push('  '+name(item)+' · '+prescription)
    const hits=aligned&&!item.is_rest&&part.items.filter(x=>norm(name(x))===norm(name(item))).length===1?group.map((e,i)=>({e,s:snaps[i]})).filter(({e,s})=>norm(name(e))===norm(name(item))&&(s.block_id===part.id||plan.parts.length===1&&!s.block_id)&&!used.has(e.id)):[]
    const hit=hits.length===1?hits[0]:null
    if(hit){used.add(hit.e.id);const a=actualSummary(hit.e,hit.s,ss.get(hit.e.id)||[],individual);detail.push([...prefix,label,name(item),prescription,a.text,a.count,a.reps,a.kg,a.weightText,a.volume,a.meters,a.cal,a.sec,a.status])}
    else detail.push([...prefix,label,name(item),prescription,item.is_rest?'Planlagd pause':'Ingen eintydig registrert kopling',null,null,null,null,null,null,null,null,item.is_rest?'Planlagd':'Planlagt – ikkje stadfesta utført'])
   }
  }
  for(const [i,e] of group.entries())if(!used.has(e.id)){
   const snap=aligned?snaps[i]:null
   const candidate=Number.isInteger(e.sort_order)&&e.sort_order>0?performanceSnapshot(l,e,i):null
   // A matched status can rule out performed volume without implying plan alignment.
   const statusSnap=snap||(candidate&&norm(name(candidate))===norm(name(e))&&snaps.filter(s=>norm(name(s))===norm(name(e))).length===1?candidate:null)
   const a=actualSummary(e,snap,ss.get(e.id)||[],individual,statusSnap),p=plan.parts.find(p=>p.id===snap?.block_id);detail.push([...prefix,p?.title||'Utan sikker delkopling',name(e),'–',a.text,a.count,a.reps,a.kg,a.weightText,a.volume,a.meters,a.cal,a.sec,a.status])}
  if(!program.length)program.push('Historisk WOD-program manglar.',...group.map(e=>'Registrert øving: '+name(e)))
  if(!group.length&&!plan.parts.some(p=>p.items.length))detail.push([...prefix,'–','–','–','Ingen øvingar registrerte',null,null,null,null,null,null,null,null,'Sjå øktresultat'])
  overview.push([...prefix,l.format,plan.level?.toUpperCase()||'–',program.join('\n'),result(l),!d.manual_entry&&num(d.elapsed_seconds)!=null?Math.round(num(d.elapsed_seconds)/6)/10:null,[workoutCompletionLabel(d)||'Status ikkje lagra',!individual?'Lag / ikkje stadfesta individuelt':'',!plan.parts.length?'Program manglar':''].filter(Boolean).join(' · ')])
 }
 return [['Treningshistorikk',overview,[23,13,10,31,20,12,62,40,18,28],{readable:true,wrap:[6,7,9],group:2}],['Øvingar og belastning',detail,[23,13,10,31,24,26,42,48,9,12,13,16,14,12,12,16,28],{readable:true,wrap:[4,6,7,16],group:2}]]
}
