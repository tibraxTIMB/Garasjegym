// Shared private query, capped to prevent unbounded JSON loads. The only
// accepted subject is the current authenticated user, regardless of view.
import {daysBefore} from './lifePerformance.js'
const columns='id,title,workout_date,format,score_rounds,score_reps,score_time_seconds,score_load_kg,score_calories,score_distance,score_unit,result_data,workout_exercises(id,exercise_id,exercise_name,sort_order,workout_sets(id,set_number,reps,load_kg,height_cm,time_seconds))'
export async function readRecoveryHistory(client,{memberId,today,signal,days=14}){
 if(!client||!memberId||![7,14,28,56].includes(days))return null
 const auth=await client.auth.getUser()
 if(signal?.aborted||auth.error||auth.data?.user?.id!==memberId)return null
 const cap=days===56?200:100
 let query=client.from('workout_logs').select(columns).eq('member_id',memberId).gte('workout_date',daysBefore(today,days-1)).lte('workout_date',today).order('workout_date',{ascending:false}).order('id',{ascending:true}).limit(cap+1)
 if(signal)query=query.abortSignal(signal)
 const {data,error}=await query
 return !error&&Array.isArray(data)&&!signal?.aborted?{logs:data.slice(0,cap),partial:data.length>cap}:null
}
