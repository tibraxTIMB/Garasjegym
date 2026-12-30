import {amrapRepScore} from './amrapLadder.js'
import {isIndividualPerformance,recordedSetsWithStatus} from './performanceEvidence.js'
import {battleHistory} from './battleHistory.js'
import {roundMeasure,ergMeasure} from './roundSummary.js'
import {measurementLabel,reportedAmrapRows} from './roundMeasurements.js'
import {historicalPlan} from './memberWodHistory.js'
import {decodeAmrapMatrix,normalizeAmrapMatrix,amrapMatrixScore} from './amrapMatrix.js'
export function normalizeWorkoutNote(value){
 return String(value||'').replace(/\\n/g,'\n').replace(/\r\n?/g,'\n')
}

export function splitWorkoutNote(value){
 const lines=normalizeWorkoutNote(value).split('\n')
 const system=[],personal=[]
 for(const line of lines){
  if(/^\s*(Timer:|Mellomtider:)/i.test(line))system.push(line.trim())
  else personal.push(line)
 }
 return {personal:personal.join('\n').trim(),system}
}

export function formatWorkoutSeconds(value){
 const seconds=Math.max(0,Math.floor(Number(value)||0))
 return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')
}

// A manually scored block can have elapsed: 0 even with completed rounds.
// Keep the AMRAP prescription in the format label, never in measured time.
export function reportPartTiming(part,historical){
 const score=part.score
 const seconds=Number(score?.elapsed)
 const elapsed=Number.isFinite(seconds)&&seconds>=1?formatWorkoutSeconds(seconds):''
 const amrap=/amrap/i.test(part.format||'')||score?.combination_mode==='AMRAP'
 const plan=Number(historical&&part.seconds)||Number(score?.duration_seconds)
 const showPlan=amrap&&!elapsed&&!part.warm&&part.purpose!=='prep'&&Number.isSafeInteger(plan)&&plan>0
 const amrapDuration=showPlan?(plan%60===0?plan/60+' min':formatWorkoutSeconds(plan)):''
 return {elapsed,amrapDuration}
}

export function formatWorkoutSet(set){
 const parts=[]
 if(set.reps!=null)parts.push(set.reps+' reps')
 if(set.load_kg!=null)parts.push(set.load_kg+' kg')
 if(set.height_cm!=null)parts.push(set.height_cm+' cm')
 if(set.time_text)parts.push(set.time_text)
 else if(set.time_seconds!=null)parts.push(formatWorkoutSeconds(set.time_seconds))
 return parts.length?parts.join(' · '):'Ingen måleverdiar'
}

export function optionalNumber(value){
 const raw=String(value??'').trim().replace(',','.')
 if(!raw)return null
 const result=Number(raw)
 if(!Number.isFinite(result)||result<0)throw new Error('Bruk eit gyldig tal som er 0 eller høgare.')
 return result
}

/** Read-only ACTA view: prefer saved workout structure; never guess a block assignment. */
export function reportRepTotals(part,score,level){
 if(!level||!score||!Number.isInteger(score.roundsCompleted)||score.roundsCompleted<0||!Number.isInteger(score.extra_reps)||score.extra_reps<0)return null
 const items=part.items||[]
 if(part.format==='AMRAP'){
  try{
   const result=amrapRepScore(items,score.roundsCompleted,score.extra_reps,level)
   if(result)return items.map((item,i)=>({name:item.exercise_name||item.name,reps:result.perExercise[i],variable:true}))
  }catch{return null}
 }
 if(items.some(i=>i.amrap_ladder!=null))return null
 if(items.some(i=>i.amrap_rounds!=null)){try{const {plan,items:keyed}=decodeAmrapMatrix(items);const total=amrapMatrixScore(normalizeAmrapMatrix(plan,keyed,level),score.roundsCompleted,score.extra_reps);return keyed.map(i=>({name:i.exercise_name||i.name,reps:total.perExercise[i.key]??0}))}catch{return null}}
 if(!items.length||items.some(i=>i.is_rest||i.is_complex||(i.side_mode&&i.side_mode!=='none')||i.reps_mode==='amrap'||i.reps_mode==='max'))return null
 const counts=items.map(i=>{const d=i.levels?.[level];if(i.levels&&!d)return NaN;if(d?.durationSeconds||d?.distanceMeters||d?.calories||i.work_seconds||i.meters||i.calories)return NaN;return Number(d?.reps??i.reps)})
 if(counts.some(n=>!Number.isInteger(n)||n<=0)||score.extra_reps>=counts.reduce((a,b)=>a+b,0))return null
 let extra=score.extra_reps
 return items.map((i,index)=>{const n=counts[index],add=Math.min(extra,n);extra-=add;return {name:i.exercise_name||i.name,reps:score.roundsCompleted*n+add}})
}
// Only derive confirmed Death By repetitions from the historical ladder and saved
// round score. No elapsed-time inference, default ladder, or failed-round reps.
function deathByScoreLabel(part){const s=part.score||{},rounds=s.roundsCompleted??s.death_by_completed_rounds,extra=Number(s.death_by_extra_reps??s.manual_score_correction?.extra_reps??0);return rounds+' rundar'+(extra>0?' + '+extra+' reps · '+part.deathByTotals[0].reps+' totalt':' · '+part.deathByTotals[0].reps+' reps')}
export function deathByConfirmedTotals(part,score,ladder){
 if(part?.format!=='Death By'||!score||!ladder)return null
 const n=score.roundsCompleted??score.death_by_completed_rounds
 const rawStart=ladder.start,rawStep=ladder.step
 if([n,rawStart,rawStep].some(v=>v==null||String(v).trim()===''))return null
 const rounds=Number(n),start=Number(rawStart),step=Number(rawStep)
 if(!Number.isSafeInteger(rounds)||rounds<0||!Number.isSafeInteger(start)||start<1||!Number.isSafeInteger(step)||step<1)return null
 const items=part.items||[]
 if(items.length!==1)return null
 const item=items[0],name=item.exercise_name||item.name
 if(!name||item.is_rest||item.is_complex||item.side_mode&&!['none','both'].includes(item.side_mode)||item.reps_mode&&item.reps_mode!=='fixed')return null
 const rawExtra=score.death_by_extra_reps??score.manual_score_correction?.extra_reps??0
 const extra=Number(rawExtra)
 if(!Number.isSafeInteger(extra)||extra<0||extra>=start+rounds*step)return null
 const reps=rounds*start+step*rounds*(rounds-1)/2+extra
 if(!Number.isSafeInteger(reps))return null
 return [{name,reps}]
}
export function buildWorkoutReport(workout,partsFromSnapshot=[]){
 const data=workout.result_data||{},summary=Array.isArray(data.block_summary)?data.block_summary:[],primary=Array.isArray(data.block_primary_results)?data.block_primary_results:[],flow=Array.isArray(data.flow_completion)?data.flow_completion:[],complex=Array.isArray(data.complex_results)?data.complex_results:[],snap=reportedAmrapRows(workout,data),exercises=workout.exercises||[]
 const saved=historicalPlan(workout)
 const parts=partsFromSnapshot.map(p=>({...p,items:p.items||[]}))
 for(const row of [...summary,...primary,...flow]){
  const id=row.id||row.block_id
  if(id&&!parts.some(p=>p.id===id))parts.push({id,title:row.title||'Del',format:row.format||'',items:[],seconds:row.duration_seconds||0,warm:/oppvarming|warm.?up/i.test(row.title||'')})
 }
 if(!parts.length)return null
 // Old reports without a saved structure retain explicit part letters when available.
 if(!partsFromSnapshot.length){const order=p=>{const m=String(p.title||'').match(/^Del\s+([A-Z])\b/i);return m?m[1].toUpperCase().charCodeAt(0):Infinity};parts.sort((a,b)=>order(a)-order(b))}
 // Only use positional snapshot mapping if the full list of names matches.
 const norm=x=>String(x||'').trim().toLowerCase()
 const aligned=snap.length===exercises.length&&snap.every((x,i)=>norm(x.exercise_name)===norm(exercises[i].exercise_name))
 const used=new Set(),usedComplex=new Set()
 const sections=parts.map((part,index)=>{
  const score=summary.find(x=>x.id===part.id)||(part.format==='Death By'&&parts.length===1&&workout.format==='Death By'&&(data.death_by?.completed_rounds!=null||workout.score_rounds!=null)?{roundsCompleted:data.death_by?.completed_rounds??workout.score_rounds,death_by_extra_reps:data.extra_reps??workout.score_reps??0,death_by_failed_round:data.death_by?.failed_round??null,elapsed:data.elapsed_seconds,completed:data.completed}:null)
  const main=primary.find(x=>x.block_id===part.id||x.id===part.id)||null
  const status=flow.find(x=>x.id===part.id)||null
  const rows=exercises.flatMap((ex,i)=>{
   const exact=aligned&&snap[i]?.block_id===part.id
   const single=parts.length===1
   if(!exact&&!single)return []
   used.add(i);return [aligned?{...ex,row_value:snap[i].row_value??ex.row_value,row_unit:snap[i].row_unit??ex.row_unit,
     calories:snap[i].calories??ex.calories,meters:snap[i].meters??ex.meters,work_seconds:snap[i].work_seconds??ex.work_seconds,
     implement_count:snap[i].implement_count,per_round_value:snap[i].per_round_value,
     measurement_rounds:snap[i].measurement_rounds,partial_round_value:snap[i].partial_round_value,workout_sets:recordedSetsWithStatus(ex,snap[i])}:ex]
  })
  const names=new Set([...part.items.map(i=>norm(i.exercise_name||i.name)),...rows.map(x=>norm(x.exercise_name))])
  const complexes=complex.filter((x,i)=>{const matches=x.block_id?x.block_id===part.id: names.has(norm(x.name))&&parts.filter(p=>p.items.some(y=>norm(y.exercise_name||y.name)===norm(x.name))).length===1;if(matches)usedComplex.add(i);return matches})
  const savedPart=saved.parts.find(p=>p.id===part.id)
  const ladder=savedPart?.ladder??(savedPart?.ladderStart!=null&&savedPart?.ladderStep!=null?{start:savedPart.ladderStart,step:savedPart.ladderStep}:null)??(part.id==='main'?saved.frame?.ladder:null)
  const deathByTotals=savedPart?deathByConfirmedTotals({...part,items:savedPart.items},score,ladder):null
  return {...part,index,score,main,status,rows,complexes,deathByTotals}
 })
 const amrap=sections.filter(p=>/amrap/i.test(p.format||'')||p.score?.combination_mode==='AMRAP')
 // Top-level score is only assigned when the original part is unambiguous.
 if(amrap.length===1&&!amrap[0].score&&workout.score_rounds!=null&&workout.score_reps!=null){
  amrap[0].score={roundsCompleted:Number(workout.score_rounds),extra_reps:Number(workout.score_reps),legacy:true}
 }
 // A round score can imply reps, but never a weight or a personal record.
 if(data.team_score!==true&&data.score_scope!=='team'&&isIndividualPerformance(workout)){
  for(const part of amrap){
   if(!reportUsesRoundScore(part)||part.status?.status&&part.status.status!=='done')continue
   const savedPart=saved.parts.find(p=>p.id===part.id)
   if(!savedPart?.items?.length)continue
   const totals=reportRepTotals(savedPart,part.score,data.prescription_level)
   if(totals?.[0]?.variable)part.variableReps={rows:totals,total:totals.reduce((sum,t)=>sum+t.reps,0)}
  }
 }
 return {sections,unassigned:exercises.filter((_,i)=>!used.has(i)),unassignedComplex:complex.filter((_,i)=>!usedComplex.has(i)),showOverall:!sections.some(p=>p.deathByTotals||p.format==='Death By'&&p.score?.roundsCompleted!=null)&&!amrap.some(p=>p.score&&p.score.roundsCompleted!=null&&p.score.extra_reps!=null),level:data.prescription_level||null}
}

const measured=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0
export function reportPartLabels(parts=[]){
 let main=0,prep=0
 const count=parts.filter(p=>p.warm||p.purpose==='prep').length
 return parts.map(p=>p.warm||p.purpose==='prep'?(count>1?'0.'+(++prep):'0'):String.fromCharCode(65+main++))
}
export function compactExerciseResult(row={}){
 const rawName=row.exercise_name||row.name||'Øving'
 const name=({'deadlift':'Markløft','bench press':'Benkpress','sumo deadlift high pull':'SDHP'}[String(rawName).toLowerCase()]||rawName)
 const sets=(row.workout_sets||[]).filter(s=>s.flow_status!=='skipped'&&(!s.complex_status||s.complex_status==='complete'))
 const actual=sets.filter(s=>measured(s.reps)&&Number(s.reps)>0)
 const weights=[...new Set(sets.filter(s=>measured(s.load_kg)).map(s=>Number(s.load_kg)))]
 const erg=ergMeasure(row)
 if(erg||roundMeasure(row))return {name,text:measurementLabel(row,erg?[]:weights),sets:null,reps:null,volume:null}
 if(actual.length){
  const groups=new Map()
  for(const s of actual){
   const label=Number(s.reps)+(measured(s.load_kg)?' @ '+(row.implement_count===2?'2×':'')+Number(s.load_kg)+' kg':' reps')+(measured(s.height_cm)?' · '+Number(s.height_cm)+' cm':'')
   groups.set(label,(groups.get(label)||0)+1)
  }
  const text=[...groups].map(([label,n])=>n+' × '+label).join(' / ')
  return {name,text,sets:actual.length,reps:actual.reduce((a,s)=>a+Number(s.reps),0),volume:actual.every(s=>measured(s.load_kg))?actual.reduce((a,s)=>a+Number(s.reps)*Number(s.load_kg),0)*(row.implement_count===2?2:1):null}
 }
 const label=measurementLabel(row,weights)
 if(label)return {name,text:label,sets:null,reps:null,volume:null}
 if(weights.length)return {name,text:weights.map(w=>w+' kg').join(' / '),sets:null,reps:null,volume:null}
 const values=sets.map(formatWorkoutSet).filter(t=>t!=='Ingen måleverdiar')
 return {name,text:values.length?values.join(' / '):measured(row.row_value)?row.row_value+' '+(row.row_unit||''):'Ikkje registrert',sets:null,reps:null,volume:null}
}

// Readback only. Never turn an unknown measurement into zero or infer a varying load.
export function compactExerciseLoad(row={},derivedReps=null){
 if(ergMeasure(row))return []
 const sets=(row.workout_sets||[]).filter(s=>s.flow_status!=='skipped'&&(!s.complex_status||s.complex_status==='complete'))
 if(!sets.length)return []
 const outputs=[]
 const count=sets.every(s=>measured(s.reps))?sets.reduce((sum,s)=>sum+Number(s.reps),0):null
 const calculated=count===null&&sets.every(s=>!measured(s.reps))&&Number.isInteger(derivedReps)&&derivedReps>=0
 const amount=(field,scale,label,multiplier=1)=>{
  if(count!==null&&sets.every(s=>Number(s.reps)===0||measured(s[field]))){
   const n=sets.reduce((sum,s)=>sum+Number(s.reps)*(Number(s.reps)===0?0:Number(s[field])),0)*multiplier/scale
   if(count>0&&n>0)outputs.push({value:n,unit:label,calculated:false})
  }else if(calculated&&sets.every(s=>measured(s[field]))&&new Set(sets.map(s=>Number(s[field]))).size===1){
   const n=derivedReps*Number(sets[0][field])*multiplier/scale
   if(n>0)outputs.push({value:n,unit:label,calculated:true})
  }
 }
 amount('load_kg',1,'kg volum',row.implement_count===2?2:1)
 if(/\bbox[\s-]*step[\s-]*ups?\b/i.test(row.exercise_name||row.name||''))amount('height_cm',100,'m nominell oppstiging')
 return outputs
}

export function compactPartResult(part){
 if(part.warm||part.purpose==='prep'){const n=(part.items||[]).filter(i=>!i.is_rest).length||(part.rows||[]).length;return n?n+' øvingar':'Oppvarming'}
 const s=part.score,m=part.main
 if(m&&m.type!=='none'&&m.value!=null&&m.type!=='completion')return m.value+' '+(m.unit||'')
 if(part.deathByTotals?.length)return deathByScoreLabel(part)
 if(reportUsesRoundScore(part))return s.roundsCompleted+' rundar + '+s.extra_reps+' reps'
 if(m&&m.type!=='none'&&m.type!=='completion'&&m.value==null)return 'Ikkje registrert'
 const rows=(part.rows||[]).map(compactExerciseResult).filter(r=>r.text!=='Ikkje registrert')
 if(rows.length)return rows.map(r=>r.name+' · '+r.text).join(' / ')
 if(part.complexes?.some(r=>r.best_load_kg!=null))return part.complexes.filter(r=>r.best_load_kg!=null).map(r=>r.name+' · '+r.best_load_kg+' kg').join(' / ')
 if(part.status)return ({done:'Utført',partial:'Delvis utført',skipped:'Ikkje utført',failed:'Ikkje utført'}[part.status.status]||'')
 if(/death by|ladder/i.test(part.format||'')&&measured(s?.roundsCompleted))return s.roundsCompleted+' rundar'
 return part.title||'Sjå detaljar'
}

// History cards use stored results, never today's edited WOD prescription.
export function reportUsesRoundScore(part){
 const s=part?.score,m=part?.main
 return !m&&(!s?.scoreMode||s.scoreMode==='auto')&&!s?.samspel&&(/amrap/i.test(part?.format||'')||s?.combination_mode==='AMRAP')&&measured(s?.roundsCompleted)&&measured(s?.extra_reps)
}
export function wodHistoryResults(log){
 const d=log.result_data||{}
 const battle=battleHistory(d.group_calorie_battle)
 const battleTime=d.elapsed_seconds??log.score_time_seconds
 if(battle)return [{id:'battle',label:battle.selected.label,result:[battle.selected.value,measured(battleTime)?formatWorkoutSeconds(battleTime):''].filter(Boolean).join(' · ')}]
 const snapshots=Array.isArray(d.report_parts)?d.report_parts:[]
 const report=buildWorkoutReport(log,snapshots)
 const labels=reportPartLabels(report?.sections||[])
 const team=Array.isArray(d.samspel_blocks)?d.samspel_blocks:[]
 const rows=(report?.sections||[]).flatMap((p,i)=>{
  const s=p.score,m=p.main,t=team.find(x=>x.block_id===p.id)
  if(p.warm||p.purpose==='prep')return []
  let result=null
  if(m){
   if(m.type==='none')return []
   if(m.type==='completion')result=({complete:'Gjennomført',partial:'Delvis',failed:'Ikkje gjennomført'})[m.value]||'Ikkje registrert'
   else result=measured(m.value)?(m.type==='time'||m.type==='slowest'||m.type==='fastest'?formatWorkoutSeconds(m.value):Number(m.value)+(m.unit?' '+m.unit:'')):'Ikkje registrert'
  }else if(t||s?.samspel){
   const b=t||s,values=[]
   if(measured(b.calories))values.push(Number(b.calories)+' cal')
   if(measured(b.distance))values.push(Number(b.distance)+' m')
   if(measured(b.relay_rounds))values.push(Number(b.relay_rounds)+' lagrundar')
   result=values.join(' · ')||(b.completed===true?'Utført':'Sjå lagresultat')
  }else if(p.deathByTotals?.length)result=deathByScoreLabel(p)
  else if(reportUsesRoundScore(p))result=s.roundsCompleted+' rundar + '+s.extra_reps+' reps'+(p.variableReps?' · '+p.variableReps.total+' reps totalt':'')
  else if(s?.scoreMode==='none')return []
  else if(/death by|ladder/i.test(p.format||'')&&measured(s?.roundsCompleted))result=s.roundsCompleted+' rundar'
  else if(s&&/for time|chipper/i.test(p.format||'')&&measured(s.elapsed))result=formatWorkoutSeconds(s.elapsed)+(s.completed===false?' · delvis':'')
  else if(p.status)result=({done:'Utført',partial:'Delvis utført',skipped:'Ikkje utført',failed:'Ikkje utført'})[p.status.status]||null
  if(result===null)return []
  const explicitLetter=String(p.title||'').match(/^Del\s+([A-Z])\b/i)?.[1]?.toUpperCase()
  const {amrapDuration}=reportPartTiming(p,snapshots.length>0)
  const label=['Del '+(explicitLetter||labels[i]),p.formatLabel||p.format,amrapDuration].filter(Boolean).join(' · ')
  return [{id:p.id,label,result}]
 })
 // If per-part results exist, top-level scores would duplicate a part.
 if(rows.length)return rows
 if((report?.sections||[]).length>1)return []
 const overall=[measured(log.score_rounds)?log.score_rounds+' rundar':'',measured(log.score_reps)?log.score_reps+' reps':'',measured(log.score_time_seconds)?formatWorkoutSeconds(log.score_time_seconds):'',measured(log.score_load_kg)?log.score_load_kg+' kg':'',measured(log.score_distance)?log.score_distance+' '+(log.score_unit||'m'):'',measured(log.score_calories)?log.score_calories+' cal':''].filter(Boolean).join(' · ')
 return overall?[{id:'overall',label:'Resultat',result:overall}]:[]
}
