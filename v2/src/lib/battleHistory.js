import {balancedBattleResult,battlePoints} from './battleBalance.js'
// Both versions store team totals in team order. Never use an athlete's
// top-level metrics or v1 own_calories/own_meters as a team score.
const recorded=n=>Number.isSafeInteger(n)&&n>=0
export function battleHistory(battle){
 if(!battle||typeof battle!=='object'||Array.isArray(battle))return null
 const twoTeams=battle.participant_count===4||battle.team_totals?.length===2
 const slotTeam=['C','D'].includes(battle.own_slot)?1:0
 const own=twoTeams&&[0,1].includes(battle.team_index)?battle.team_index:twoTeams?slotTeam:0
 const unit=battle.unit==='m'?'m':'CAL'
 const balanced=unit==='CAL'?balancedBattleResult(battle.calorie_balance,battle.team_totals):null
 const team=i=>{
  const n=battle.team_totals?.[i]
  return {label:twoTeams?'Lag '+(i+1):'Lagresultat',value:balanced?.totals?battlePoints(balanced.totals[i])+' p'+(balanced.complete?'':' · ufullført'):recorded(n)?n+' '+unit:'Ikkje registrert'}
 }
 const selected=team(own)
 const stats=twoTeams?[selected,team(1-own)]:[selected]
 const rounds=battle.own_floor_rounds
 if(recorded(rounds))stats.push({label:'Eigne golvrundar',value:rounds})
 return {stats,selected,line:(twoTeams?selected.label:'Lag')+' · '+selected.value}
}

// v1 added machine placeholders alongside the athlete's strength sets.
export function battleFloorRows(rows,sets=ex=>ex.workout_sets||ex.sets){
 return rows.filter(ex=>!/^(?:row|bike erg|bikeerg|sykkel|romaskin)$/i.test(ex.exercise_name?.trim())||sets(ex)?.some(s=>s.reps!=null||s.load_kg!=null))
}
