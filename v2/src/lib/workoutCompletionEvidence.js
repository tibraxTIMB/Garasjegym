// A persisted plan slot, score or workout record alone does not prove completion.
export function workoutCompletionEvidence(evidence){
 const {completed,completion_status,time_cap_reached}=evidence||{}
 if(time_cap_reached===true||completion_status==='time_cap')return 'time_cap'
 if(completed===false||['aborted','incomplete','partial'].includes(completion_status))return 'partial'
 if(completed===true||completion_status==='completed')return 'complete'
 return 'unknown'
}
