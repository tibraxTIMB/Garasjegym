import {STANDARD_PR_LIFTS,exerciseKey} from './prDirectory.js'
import {isIndividualPerformance,isPersonalExercisePerformance,isUsablePerformedSet,recordedSetsWithStatus,performanceSnapshot} from './performanceEvidence.js'
const names=new Map(STANDARD_PR_LIFTS.map(lift=>[exerciseKey(lift.name),lift]))
const positive=value=>{const n=Number(String(value??'').replace(',','.'));return Number.isFinite(n)&&n>0?n:0}
const strictKey=name=>String(name||'').trim().toLocaleLowerCase('nn-NO')
function topLoads(rows,requireReps){
 const map=new Map()
 for(const item of rows||[]){
  const key=strictKey(item.exercise_name)
  if(!key||item.is_rest||(item.side_mode&&item.side_mode!=='none')||item.is_complex)continue
  const value=Math.max(0,...(item.workout_sets||item.sets||[]).filter(s=>isUsablePerformedSet(s)&&(!requireReps||Number.isInteger(Number(s.reps))&&Number(s.reps)>0)).map(s=>positive(s.load_kg)))
  if(value>0)map.set(key,Math.max(map.get(key)||0,value))
 }
 return map
}
export function hasVictoryCandidate(rows){return topLoads(rows,true).size>0}
export function findPRVictories(rows,logs=[],manualRecords=[]){
 const current=topLoads(rows,true),previous=priorLoads(logs,manualRecords)
 return victoriesAbove(rows,current,previous)
}
function priorLoads(logs,manualRecords){
 const previous=new Map()
 for(const log of logs.filter(isPersonalExercisePerformance))for(const [key,value] of topLoads((log.workout_exercises||[]).map((ex,i)=>({...ex,workout_sets:recordedSetsWithStatus(ex,performanceSnapshot(log,ex,i))})),!isIndividualPerformance(log)))previous.set(key,Math.max(previous.get(key)||0,value))
 for(const record of manualRecords){
  const key=strictKey(record.exercise_name)
  if(key&&record.unit==='kg')previous.set(key,Math.max(previous.get(key)||0,positive(record.result)))
 }
 return previous
}
function victoriesAbove(rows,current,previous){
 return [...current].flatMap(([key,value])=>{
  const prior=previous.get(key)||0
  return value>prior?[{name:names.get(key)?.name||(rows.find(r=>strictKey(r.exercise_name)===key)?.exercise_name||key),label:names.get(key)?.label||(rows.find(r=>strictKey(r.exercise_name)===key)?.exercise_name||key),previous_kg:prior,load_kg:value}]:[]
 })
}
// Fail closed for celebration if history cannot be read. A PR lookup must
// never prevent the actual workout from being saved.
async function pages(query){
 const rows=[]
 for(let offset=0;;offset+=200){
  const {data,error}=await query().order('id',{ascending:true}).range(offset,offset+199)
  if(error)throw error
  const page=data||[];rows.push(...page)
  if(page.length<200)return rows
 }
}
export async function checkPRVictories(client,memberId,rows){
 if(!hasVictoryCandidate(rows))return []
 const [logs,records]=await readStrengthHistory(client,memberId)
 return findPRVictories(rows,logs,records)
}
export async function memberLoadRecords(client,memberId){
 const [logs,records]=await readStrengthHistory(client,memberId)
 const values=priorLoads(logs,records)
 return name=>values.get(strictKey(name))||null
}
function readStrengthHistory(client,memberId){
 return Promise.all([
  pages(()=>client.from('workout_logs').select('id,result_data,workout_exercises(exercise_name,sort_order,workout_sets(set_number,reps,load_kg))').eq('member_id',memberId)),
  pages(()=>client.from('personal_records').select('id,exercise_name,result,unit').eq('member_id',memberId).eq('unit','kg'))
 ])
}
// Stored on the workout, not as a new record. If corrected weight/reps no
// longer match, hide the historical marker rather than showing a false PR.
export function workoutPRVictories(log){
 const saved=log?.result_data?.pr_victories
 if(!Array.isArray(saved)||!isPersonalExercisePerformance(log))return []
 const sets=log.workout_exercises
 if(!Array.isArray(sets))return []
 const actual=topLoads(sets.map((ex,i)=>({...ex,workout_sets:recordedSetsWithStatus(ex,performanceSnapshot(log,ex,i))})),true)
 return saved.filter(p=>strictKey(p.name)&&Number(p.previous_kg)>=0&&positive(p.load_kg)>positive(p.previous_kg)&&actual.get(strictKey(p.name))===Number(p.load_kg))
}
export const PR_VICTORY_AUDIO_KEY='garasjegym.timer.pr_victory'
export function isPRVictorySoundEnabled(storage=globalThis.localStorage){
 try{return storage?.getItem(PR_VICTORY_AUDIO_KEY)!=='off'}catch{return true}
}
export function setPRVictorySoundEnabled(enabled,storage=globalThis.localStorage){
 try{storage?.setItem(PR_VICTORY_AUDIO_KEY,enabled?'on':'off')}catch{}
 if(typeof window!=='undefined')window.dispatchEvent(new Event('gg-pr-victory-audio-change'))
}
export function readPRVictoryAudio(){
 try{
  const profile=localStorage.getItem('garasjegym.timer.audio_profile')||'personal'
  const raw=localStorage.getItem('garasjegym.timer.sound_volume'),number=Number(raw)
  return {enabled:isPRVictorySoundEnabled()&&localStorage.getItem('garasjegym.timer.sound_enabled')!=='off'&&profile!=='silent',profile,volume:raw!==null&&Number.isFinite(number)?Math.max(0,Math.min(100,number)):100}
 }catch{return {enabled:true,profile:'personal',volume:100}}
}

/** Read-only historical repair: chronological own logs, no duplicate manual PRs. */
export function historicalPRVictories(logs=[],manualRecords=[],complete=true){
 const result=new Map()
 if(!complete)return result
 const sorted=[...logs].filter(log=>log?.id&&log.workout_date).sort((a,b)=>String(a.workout_date).localeCompare(String(b.workout_date))||String(a.created_at||'').localeCompare(String(b.created_at||''))||String(a.id).localeCompare(String(b.id)))
 const prior=[]
 for(const log of sorted){
  if(!isPersonalExercisePerformance(log))continue
  const rows=(log.workout_exercises||[]).map((ex,i)=>{
   const snapshot=performanceSnapshot(log,ex,i)
   const block=log.result_data?.wod_engine?.blocks?.find(b=>b.id===snapshot?.block_id)
   const prep=block&&(block.warmup_group||['prep','build','recovery'].includes(block.flowPurpose))
   return {...ex,side_mode:snapshot?.side_mode||ex.side_mode,is_rest:prep||ex.is_rest,workout_sets:recordedSetsWithStatus(ex,snapshot)}
  })
  const manual=manualRecords.filter(record=>record.record_date&&record.record_date<=log.workout_date&&record.workout_log_id!==log.id)
  const victories=findPRVictories(rows,prior,manual)
  if(victories.length)result.set(log.id,victories)
  prior.push(log)
 }
 return result
}
