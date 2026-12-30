import {balancedBattleResult} from './battleBalance.js'
import {calValue,battleTotals} from './groupCalorieBattle.js'

// The second pair starts on the rower. Preserve storage order when editing,
// but keep the same label order on both scorecards.
export function battleMachines(battle,draft=null){
 const pairs=battle.participant_count===4||battle.team_totals?.length===2?2:1
 const meters=battle.unit==='m',unit=meters?'m':'CAL'
 const key=meters?'team_machine_meters':'team_machine_calories'
 const stored=battle[key]
 const values=Array.from({length:pairs*2},(_,i)=>String(calValue(Array.isArray(stored)?stored[i]:null)??''))
 const scores=(draft??values).map(calValue)
 const totals=scores.length===pairs*2?battleTotals(scores):null
 const teams=Array.from({length:pairs},(_,i)=>{
  const bike=i===0?0:3,row=i===0?1:2
  const sum=scores[bike]===null||scores[row]===null?null:scores[bike]+scores[row]
  const saved=battle.team_totals?.[i]
  const total=draft===null&&Number.isSafeInteger(saved)&&saved>=0?saved:sum
  const label=pairs===1?'Lagresultat':'Lag '+(i+1)
  const machines=[['Sykkel',bike],['Romaskin',row]].map(([name,index])=>({
   index,name,label:(pairs===1?'':label+' · ')+name+' · '+unit,
   text:scores[index]===null?'–':scores[index]+' '+unit
  }))
  return {label,machines,total:total==null?'–':total+' '+unit}
 })
 const selected=battle.team_index??(['C','D'].includes(battle.own_slot)?1:0)
 const own=teams[selected]??teams[0]
 const line=own.machines.every(m=>m.text==='–')?'':own.machines.map(m=>m.name+' '+m.text).join(' · ')
 const balanced=meters?null:balancedBattleResult(battle.calorie_balance,totals?.totals)
 return {teams,values,scores,unit,key,line,totals,balanced}
}

export async function saveBattleMachines(client,workout,edit){
 if(!edit?.version||edit.id!==workout.id||edit.version!==workout.updated_at)throw Error('Økta er endra. Opna henne på nytt.')
 const {scores,totals,key}=battleMachines(workout.result_data.group_calorie_battle,edit.values)
 if(!totals)throw Error('Fyll inn eit heilt tal frå 0 til 100 000 for kvar maskin.')
 const {data,error}=await client.rpc('correct_battle_machines',{p_log:edit.id,p_expected:edit.version,p_scores:scores})
 if(error)throw error
 const saved=data?.result_data?.group_calorie_battle
 if(data?.id!==edit.id||!data.updated_at||JSON.stringify(saved?.[key])!==JSON.stringify(scores)
    ||JSON.stringify(saved?.team_totals)!==JSON.stringify(totals.totals)||saved?.winner!==totals.winner)
  throw Error('Fekk ikkje stadfesta lagresultatet. Opna økta på nytt for å kontrollere tala.')
 return data
}
