import {isIndividualPerformance,isUsablePerformedSet} from './performanceEvidence.js'
// Only explicitly linked, completed PT tasks for the currently selected customer.
// No direct workout_logs read. Never infer personal metrics from combined results.
export function priorPtReferences({clientId,wodId,assignments=[],programs=[],sessions=[],excludeId}={}){
 if(!clientId||!wodId)return []
 const allowed=new Set(programs.filter(p=>p.client_id===clientId).map(p=>p.id))
 const rows=[
  ...assignments.filter(a=>a.member_id===clientId&&a.wod_id===wodId&&a.status==='completed'&&a.workout_log_id).map(a=>({kind:'assignment',id:a.id,log:a.workout_log_id,date:a.completed_at||''})),
  ...sessions.filter(s=>allowed.has(s.program_id)&&s.wod_id===wodId&&s.id!==excludeId&&s.status==='completed'&&s.workout_log_id).map(s=>({kind:'program',id:s.id,log:s.workout_log_id,date:s.completed_at||''}))
 ].sort((a,b)=>b.date.localeCompare(a.date))
 const seen=new Set()
 return rows.filter(r=>!seen.has(r.log)&&(seen.add(r.log),true)).slice(0,3)
}
export function priorPtSummary(result){
 if(!result||!result.id)return null
 const d=result.result_data||{}
 if(d.participation_verified!=='individual'||!isIndividualPerformance(result))return {date:result.workout_date,team:d.participation_verified==='team'||!!d.samspel||['partner','team'].includes(d.wod_engine?.participation),unverified:true,rows:[]}
 // No effort inference; show exactly saved values. Partial complexes do not supply a load reference.
 const present=v=>v!=null&&String(v).trim()!==''&&Number.isFinite(Number(v))&&Number(v)>=0
 const rows=(Array.isArray(d.exercise_results)?d.exercise_results:[]).flatMap(e=>{
  const sets=(e.sets||[]).filter(s=>s.flow_status!=='done'&&s.flow_status!=='skipped'&&(!e.is_complex||e.complex_family!=='custom'||s.complex_status==='complete'))
  const entries=sets.filter(s=>[s.reps,s.load_kg,s.time_seconds].some(present)).map(s=>[present(s.reps)?s.reps+' reps':'',present(s.load_kg)?s.load_kg+' kg':'',present(s.time_seconds)?s.time_seconds+' sek':''].filter(Boolean).join(' · '))
  return entries.length?[{name:e.exercise_name,entries:entries.slice(0,4),more:Math.max(0,entries.length-4)}]:[]
 })
 return {date:result.workout_date,team:false,rows}
}

export function clientWodUsage({clientId,programs=[],sessions=[],assignments=[]}={}){
 const ids=new Set(programs.filter(p=>p.client_id===clientId&&!p.archived_at).map(p=>p.id))
 const usage={}
 const add=(id,key)=>{if(!id)return;const row=usage[id]||(usage[id]={planned:0,assigned:0,completed:0});row[key]++}
 for(const s of sessions)if(ids.has(s.program_id)&&!s.archived_at)add(s.wod_id,s.status==='completed'?'completed':'planned')
 for(const a of assignments)if(a.member_id===clientId&&a.status!=='cancelled')add(a.wod_id,a.status==='completed'?'completed':'assigned')
 return usage
}

 // The plan's own snapshot is the only historical prescription source here.
export function savedPlanPrescription(session){
 const snapshot=session?.workout_snapshot
 if(!snapshot||snapshot.id&&session.wod_id&&snapshot.id!==session.wod_id)return null
 const schema=snapshot.timer_settings?.workout_schema
 return schema&&typeof schema==='object'&&Array.isArray(schema.items)?schema:null
}
export function planWodDisplayName(session,liveWod){
 const snapshot=session?.workout_snapshot
 return String(snapshot?.wod_title||snapshot?.title||session?.title||liveWod?.name||'Program-WOD')
}

// Advisory equivalence only. Keep timing, dose, sequence and participation in the comparison.
// Never match empty/legacy definitions based on title or movements alone.
function canonicalPrescription(value){
 if(Array.isArray(value))return value.map(canonicalPrescription)
 if(!value||typeof value!=='object')return value
 return Object.fromEntries(Object.keys(value).sort().filter(k=>!['analysis','coach_notes','library_category','rx_notes','scaled_notes','custom_instructions'].includes(k)).map(k=>[k,canonicalPrescription(value[k])]))
}
export function sameWodPrescription(a,b){
 if(!a||!b)return false
 if(a.id&&b.id&&a.id===b.id)return true
 const x=a.timer_settings?.workout_schema,y=b.timer_settings?.workout_schema
 if(!x||!y||!Array.isArray(x.items)||!x.items.length||!Array.isArray(y.items)||!y.items.length)return false
 return JSON.stringify(canonicalPrescription(x))===JSON.stringify(canonicalPrescription(y))
}
export function matchingPlanSessions(wod,sessions=[]){
 return sessions.filter(s=>!s.archived_at&&s.status!=='cancelled'&&(s.wod_id===wod?.id&&!!wod?.id||sameWodPrescription(wod,s.workout_snapshot)))
}

// This is observed external load, never a suggested dose. The existing PT RPC
// owns authorization; its receipt must match the authorized reference again.
export function priorPtLoadEvidence(result,reference){
 const unavailable={state:'unverified',date:null,rows:[]}
 if(!reference?.log||result?.id!==reference.log)return unavailable
 const d=result.result_data||{}
 if(d.participation_verified!=='individual'||!isIndividualPerformance(result)||
    d.completion_status!=='completed'||d.completed===false||d.time_cap_reached===true||
    typeof result.workout_date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(result.workout_date))return unavailable
 const recorded=(Array.isArray(d.exercise_results)?d.exercise_results:[]).flatMap(ex=>{
  // A combined complex or side-specific prescription cannot be compared as
  // an ordinary lift. Its original result remains available to the coach.
  const name=typeof ex?.exercise_name==='string'?ex.exercise_name.trim():''
  if(!name||ex.is_complex||ex.complex_family||ex.side_mode)return []
  const sets=(Array.isArray(ex.sets)?ex.sets:[]).filter(set=>isUsablePerformedSet(set)&&
    Number.isFinite(set.load_kg)&&set.load_kg>0&&Number.isInteger(set.reps)&&set.reps>0)
    .map(({load_kg,reps})=>({kg:load_kg,reps}))
  return sets.length?[{name,sets:sets.slice(0,4),more:Math.max(0,sets.length-4)}]:[]
 })
 const nameCounts=new Map()
 for(const ex of Array.isArray(d.exercise_results)?d.exercise_results:[]){
  const key=typeof ex?.exercise_name==='string'?ex.exercise_name.trim().toLowerCase():''
  if(key)nameCounts.set(key,(nameCounts.get(key)||0)+1)
 }
 const rows=recorded.filter(ex=>nameCounts.get(ex.name.toLowerCase())===1)
 return {state:rows.length?'recorded':'empty',date:result.workout_date,rows}
}
