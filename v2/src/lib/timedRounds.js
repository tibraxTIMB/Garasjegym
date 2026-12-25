// Only ordinary, individual For Time circuits share a dose across rounds.
export function timedRoundTarget(schema,format,excluded=false){
 if(excluded||format!=='For Time'||!schema||schema.prep_only||schema.platform_studio||
   schema.session_contains_partner||schema.library_category==='warmup'||schema.wod_engine?.blocks?.length>1)return 0
 const n=Number(schema.planned_for_time_rounds??schema.rounds)
 return Number.isInteger(n)&&n>1&&n<=1000?n:0
}

export function confirmedRounds(target,entry,laps=[]){
 if(!target)return null
 if(entry==null||String(entry).trim()==='')return laps.length===target?target:null
 const n=Number(entry)
 return Number.isInteger(n)&&n>=0&&n<=target?n:null
}

export function timedSnapshot(snapshot,target,count){
 if(!target||count==null)return snapshot
 const capped=snapshot.phase==='TIDSGRENSE'
 return {...snapshot,roundsCompleted:count,standalone_for_time_partial:count<target,
  phase:capped?'TIDSGRENSE':count===target?'FULLFØRT':'AVBROTEN'}
}
