// A strictly validated, backwards-compatible station view of the published Doppelkraft plan.
const definitions=[
 {title:'S1 · Complex',cycles:3,moves:[['power clean',2],['front squat',2],['push press',2]],variant:['Medicine Ball Clean','Medicine Ball Squat','Medicine Ball Push Press']},
 {title:'S2 · Styrke',cycles:1,moves:[['box step-up',8],['barbell row',6],['devil press',4]]},
 {title:'S3 · Kjerne og bein',cycles:2,moves:[['dumbbell reverse lunge',6],['kettlebell around the world',8],['sit-up',6]]}
]
export function partnerStationPlan(schema,format,name){
 if(format!=='For Time'||String(name||'').trim().toLowerCase()!=='doppelkraft 35'||schema?.wod_engine?.participation!=='partner'||schema.wod_engine.collaboration!=='parallel'||Number(schema.planned_for_time_rounds)!==3||Number(schema.time_cap_seconds)!==2100)return null
 const items=schema.items
 if(!Array.isArray(items)||items.length!==18)return null
 let cursor=0
 const stations=[]
 for(const def of definitions){
  const start=cursor
  for(let cycle=0;cycle<def.cycles;cycle++)for(const [name,reps] of def.moves){
   const item=items[cursor++]
   if(String(item?.exercise_name||item?.name||'').trim().toLowerCase()!==name||Number(item.reps)!==reps||item.is_rest||item.is_complex)return null
  }
  stations.push({...def,indices:def.moves.map((_,i)=>start+i)})
 }
 return {rounds:3,stations}
}
export function partnerStationFrame(plan,confirmed){
 if(!plan)return null
 const perRound=plan.stations.length*2,total=perRound*plan.rounds
 const count=Math.max(0,Math.min(total,Math.floor(Number(confirmed)||0)))
 const complete=count===total
 const round=Math.min(plan.rounds,Math.floor(count/perRound)+1)
 const station=plan.stations[Math.floor((count%perRound)/2)]
 return {count,total,complete,round,completedRounds:Math.floor(count/perRound),station,worker:count%2===0?'B':'A',erg:count%2===0?'A':'B',roundEnds:(count+1)%perRound===0}
}
