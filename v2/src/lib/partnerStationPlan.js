// A strictly validated, backwards-compatible station view of the published Doppelkraft plan.
const definitions=[
 {title:'S1 · Complex',cycles:2,moves:[['power clean',2],['front squat',2],['push press',2]],variant:['Medicine Ball Clean','Medicine Ball Squat','Medicine Ball Push Press']},
 {title:'S2 · Styrke',cycles:2,moves:[['box step-up',8],['barbell row',6],['devil press',4]]},
 {title:'S3 · Kjerne og bein',cycles:2,moves:[['dumbbell reverse lunge',6],['kettlebell around the world',8],['sit-up',6]]}
]
export function partnerStationPlan(schema,format,name){
 if(format!=='For Time'||String(name||'').trim().toLowerCase()!=='doppelkraft 45'||schema?.wod_engine?.participation!=='partner'||schema.wod_engine.collaboration!=='parallel'||Number(schema.planned_for_time_rounds)!==3||Number(schema.time_cap_seconds)!==2700)return null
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
export function partnerStationFrame(plan,confirmed,starter='B'){
 if(!plan)return null
 const perRound=2,total=plan.stations.length*perRound
 const count=Math.max(0,Math.min(total,Math.floor(Number(confirmed)||0)))
 const complete=count===total
 const round=Math.min(plan.rounds,Math.floor(count/perRound)+1)
 const station=plan.stations[Math.min(plan.stations.length-1,Math.floor(count/perRound))]
 const first=starter==='A'?'A':'B',other=first==='A'?'B':'A',worker=count%2===0?first:other
 return {count,total,complete,round,completedRounds:Math.floor(count/perRound),station,worker,erg:worker==='A'?'B':'A',roundEnds:(count+1)%perRound===0}
}

// Workout-clock seconds (paused time excluded). A partially completed station earns time, not planned reps.
export function partnerStationTotals(plan,swaps,elapsed,starter='B'){
 if(!plan||!Array.isArray(swaps)||!Number.isFinite(elapsed)||elapsed<0)return null
 const total=plan.stations.length*2
 if(swaps.length>total||swaps.some((t,i)=>!Number.isFinite(t)||t<0||t>elapsed||(i>0&&t-swaps[i-1]<2)))return null
 const result={version:1,starter:starter==='A'?'A':'B',completed_turns:swaps.length,total_turns:total,elapsed_seconds:Math.floor(elapsed),completed_rounds:Math.floor(swaps.length/2),participants:{A:{strength_seconds:0,conditioning_seconds:0,stations:Array(plan.stations.length).fill(0),confirmed_reps:0},B:{strength_seconds:0,conditioning_seconds:0,stations:Array(plan.stations.length).fill(0),confirmed_reps:0}}}
 let prev=0
 for(let i=0;i<=swaps.length&&i<total;i++){
  const frame=partnerStationFrame(plan,i,starter),done=i<swaps.length,end=done?swaps[i]:elapsed,seconds=Math.floor(end)-Math.floor(prev)
  result.participants[frame.worker].strength_seconds+=seconds
  result.participants[frame.erg].conditioning_seconds+=seconds
  if(done){const index=plan.stations.indexOf(frame.station);result.participants[frame.worker].stations[index]++;result.participants[frame.worker].confirmed_reps+=frame.station.cycles*frame.station.moves.reduce((sum,m)=>sum+m[1],0)}
  prev=end
 }
 return result
}
