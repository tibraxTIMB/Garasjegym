import {workoutCompletionEvidence} from './workoutCompletionEvidence.js'

// Use only outcome evidence from the exact, authorised PT result row.
export function ptResultOutcome(result, expectedLogId){
 if(!expectedLogId||result?.id!==expectedLogId)return null
 return {time_cap:'Tidsgrense nådd',partial:'Delvis gjennomført',complete:'Fullført',unknown:'Resultatstatus ikkje stadfesta'}[workoutCompletionEvidence(result.result_data)]
}

export function ptLinkedResultLabel(logId, outcome){
 return logId?outcome||'Resultat registrert':'Resultat ikkje stadfesta'
}
