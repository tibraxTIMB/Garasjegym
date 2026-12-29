function cleanName(value){
 return typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,120):''
}

// Linked workouts use the other member's display name. Unlinked workouts
// may have an explicit name supplied by the owner. Never parse free text.
export function teammateName(log){
 return cleanName(log?.teammateName)||cleanName(log?.result_data?.personal_partner?.name)
}

export function ownBattlePartner(name,recipient){
 const value=cleanName(name)
 return value&&!recipient?{personal_partner:{name:value}}:{}
}

export async function readWorkoutTeammates(client,ids,isCurrent=()=>true){
 const names=new Map()
 const unique=[...new Set(ids.filter(Boolean))]
 for(let i=0;i<unique.length&&isCurrent();i+=200){
  const batch=unique.slice(i,i+200)
  try{
   const {data,error}=await client.rpc('workout_teammates',{p_log_ids:batch})
   if(error||!Array.isArray(data)||!isCurrent())break
   const wanted=new Set(batch)
   for(const row of data){
    const name=cleanName(row?.partner_name)
    if(name&&wanted.has(row.log_id))names.set(row.log_id,name)
   }
  }catch{break} // The log itself remains usable if name lookup is unavailable.
 }
 return names
}
