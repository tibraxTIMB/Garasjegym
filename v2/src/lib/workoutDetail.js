import {recordedSetsWithStatus} from './performanceEvidence.js'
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
 if(!items.length||items.some(i=>i.is_rest||i.is_complex||(i.side_mode&&i.side_mode!=='none')||i.reps_mode==='amrap'||i.reps_mode==='max'))return null
 const counts=items.map(i=>{const d=i.levels?.[level];if(i.levels&&!d)return NaN;if(d?.durationSeconds||d?.distanceMeters||d?.calories||i.work_seconds||i.meters||i.calories)return NaN;return Number(d?.reps??i.reps)})
 if(counts.some(n=>!Number.isInteger(n)||n<=0)||score.extra_reps>=counts.reduce((a,b)=>a+b,0))return null
 let extra=score.extra_reps
 return items.map((i,index)=>{const n=counts[index],add=Math.min(extra,n);extra-=add;return {name:i.exercise_name||i.name,reps:score.roundsCompleted*n+add}})
}
export function buildWorkoutReport(workout,partsFromSnapshot=[]){
 const data=workout.result_data||{},summary=Array.isArray(data.block_summary)?data.block_summary:[],primary=Array.isArray(data.block_primary_results)?data.block_primary_results:[],flow=Array.isArray(data.flow_completion)?data.flow_completion:[],complex=Array.isArray(data.complex_results)?data.complex_results:[],snap=Array.isArray(data.exercise_results)?data.exercise_results:[],exercises=workout.exercises||[]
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
  const score=summary.find(x=>x.id===part.id)||null
  const main=primary.find(x=>x.block_id===part.id||x.id===part.id)||null
  const status=flow.find(x=>x.id===part.id)||null
  const rows=exercises.flatMap((ex,i)=>{
   const exact=aligned&&snap[i]?.block_id===part.id
   const single=parts.length===1
   if(!exact&&!single)return []
   used.add(i);return [aligned?{...ex,workout_sets:recordedSetsWithStatus(ex,snap[i])}:ex]
  })
  const names=new Set([...part.items.map(i=>norm(i.exercise_name||i.name)),...rows.map(x=>norm(x.exercise_name))])
  const complexes=complex.filter((x,i)=>{const matches=x.block_id?x.block_id===part.id: names.has(norm(x.name))&&parts.filter(p=>p.items.some(y=>norm(y.exercise_name||y.name)===norm(x.name))).length===1;if(matches)usedComplex.add(i);return matches})
  return {...part,index,score,main,status,rows,complexes}
 })
 const amrap=sections.filter(reportUsesRoundScore)
 // Top-level score is only assigned when the original part is unambiguous.
 if(amrap.length===1&&!amrap[0].score&&workout.score_rounds!=null&&workout.score_reps!=null){
  amrap[0].score={roundsCompleted:Number(workout.score_rounds),extra_reps:Number(workout.score_reps),legacy:true}
 }
 return {sections,unassigned:exercises.filter((_,i)=>!used.has(i)),unassignedComplex:complex.filter((_,i)=>!usedComplex.has(i)),showOverall:!amrap.some(p=>p.score&&p.score.roundsCompleted!=null&&p.score.extra_reps!=null),level:data.prescription_level||null}
}

const measured=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0
// Presentation only: preserve original block IDs and evidence for all writes.
export function reportIsRest(item={}){
 return item.is_rest===true||/^(pause|rest|kvile)$/i.test(String(item.exercise_name||item.name||'').trim())
}
export function reportUsesRoundScore(part={}){
 if(part.warm||part.purpose==='prep')return false
 const mode=String(part.score?.scoreMode||part.scoreMode||'').toLowerCase()
 const primary=String(part.main?.type||'').toLowerCase()
 if(primary&&!['none','rounds','rounds_reps','rounds+reps'].includes(primary))return false
 if(mode&&!['auto','rounds','rounds_reps','rounds+reps'].includes(mode))return false
 return /amrap/i.test(part.format||'')||part.score?.combination_mode==='AMRAP'
}
export function groupReportSections(parts=[]){
 const grouped=[]
 for(const part of parts){
  if(!(part.warm||part.purpose==='prep')){grouped.push(part);continue}
  const last=grouped.at(-1)
  if(last?.warmupParts){last.warmupParts.push(part)}
  else grouped.push({id:'warmup:'+part.id,title:'Oppvarming',format:'Oppvarming',formatLabel:'Oppvarming',warm:true,purpose:'prep',warmupParts:[part]})
 }
 return grouped.map(p=>{
  if(!p.warmupParts)return p
  const children=p.warmupParts
  const elapsed=children.map(x=>x.score?.elapsed)
  const known=elapsed.every(measured)
  const complete=children.every(x=>x.score?.completed===true||x.status?.status==='done')
  return {...p,items:children.flatMap(x=>x.items||[]).filter(x=>!reportIsRest(x)),rows:children.flatMap(x=>x.rows||[]).filter(x=>!reportIsRest(x)),complexes:children.flatMap(x=>x.complexes||[]),seconds:children.reduce((n,x)=>n+(Number(x.seconds)||Number(x.score?.duration_seconds)||0),0),score:{elapsed:known?elapsed.reduce((n,x)=>n+Number(x),0):null,completed:complete,shortened:children.some(x=>x.score?.shortened)},status:children.every(x=>x.status?.status==='done')?{status:'done'}:null}
 })
}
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
 if(actual.length){
  const groups=new Map()
  for(const s of actual){
   const label=Number(s.reps)+(measured(s.load_kg)?' @ '+Number(s.load_kg)+' kg':' reps')+(measured(s.height_cm)?' · '+Number(s.height_cm)+' cm':'')
   groups.set(label,(groups.get(label)||0)+1)
  }
  const text=[...groups].map(([label,n])=>n+' × '+label).join(' / ')
  return {name,text,sets:actual.length,reps:actual.reduce((a,s)=>a+Number(s.reps),0),volume:actual.every(s=>measured(s.load_kg))?actual.reduce((a,s)=>a+Number(s.reps)*Number(s.load_kg),0):null}
 }
 if(weights.length)return {name,text:weights.map(w=>w+' kg').join(' / '),sets:null,reps:null,volume:null}
 const values=sets.map(formatWorkoutSet).filter(t=>t!=='Ingen måleverdiar')
 return {name,text:values.length?values.join(' / '):measured(row.row_value)?row.row_value+' '+(row.row_unit||''):'Ikkje registrert',sets:null,reps:null,volume:null}
}
export function compactPartResult(part){
 if(part.warm||part.purpose==='prep'){const n=(part.items||[]).filter(i=>!i.is_rest).length||(part.rows||[]).length;return n?n+' øvingar':'Oppvarming'}
 const s=part.score,m=part.main
 if(m&&m.type!=='none'&&m.value!=null&&m.type!=='completion')return m.value+' '+(m.unit||'')
 if(reportUsesRoundScore(part)&&measured(s?.roundsCompleted)&&measured(s?.extra_reps))return s.roundsCompleted+' rundar + '+s.extra_reps+' reps'
 const rows=(part.rows||[]).map(compactExerciseResult).filter(r=>r.text!=='Ikkje registrert')
 if(rows.length)return rows.map(r=>r.name+' · '+r.text).join(' / ')
 if(part.complexes?.some(r=>r.best_load_kg!=null))return part.complexes.filter(r=>r.best_load_kg!=null).map(r=>r.name+' · '+r.best_load_kg+' kg').join(' / ')
 if(part.status)return ({done:'Utført',partial:'Delvis utført',skipped:'Ikkje utført',failed:'Ikkje utført'}[part.status.status]||'')
 if(/death by|ladder/i.test(part.format||'')&&measured(s?.roundsCompleted))return s.roundsCompleted+' rundar'
 return part.title||'Sjå detaljar'
}
