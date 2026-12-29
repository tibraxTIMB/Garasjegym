import {workoutPRVictories} from './prVictory.js'

export const sessionLabel=count=>count===1?'1 økt':count+' økter'

// Use actual log dates, including backfilled workouts, independent of filters.
// Only show a gain when both the earlier weight and the new set are known.
export function progressHighlight(logs,victories,today){
 const sorted=logs.filter(l=>l.id&&l.workout_date&&l.workout_date<=today)
  .sort((a,b)=>a.workout_date.localeCompare(b.workout_date)||String(a.created_at).localeCompare(String(b.created_at))||String(a.id).localeCompare(String(b.id)))
 for(let i=sorted.length-1;i>=0;i--){
  const log=sorted[i]
  const saved=workoutPRVictories(log)
  const inferred=victories.get(log.id)
  const records=saved.length||!inferred?.length?saved:
   workoutPRVictories({...log,result_data:{...log.result_data,pr_victories:inferred}})
  const gain=records.find(p=>Number(p.previous_kg)>0&&Number.isFinite(Number(p.load_kg))&&typeof p.name==='string')
  if(gain)return {log,gain}
 }
 if(!sorted.length)return null
 const stride=sorted.length>=100?25:sorted.length>=10?10:5
 const milestone=Math.max(1,Math.floor(sorted.length/stride)*stride)
 return {log:sorted[milestone-1],milestone}
}
