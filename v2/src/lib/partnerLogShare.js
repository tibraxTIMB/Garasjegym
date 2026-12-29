import {balancedBattleResult,battlePoints} from './battleBalance.js'
const number=(s,max)=>s==null||String(s).trim()===''?null:/^\d+$/.test(String(s))&&Number.isSafeInteger(Number(s))&&Number(s)<=max?Number(s):NaN

export function partnerBattlePreview(offer,rounds){
 const d=offer?.personal_draft,battle=d?.group_calorie_battle
 if(!battle)return null
 const total=battle.team_totals?.[0],max=d.max_rounds
 const balanced=balancedBattleResult(battle.calorie_balance,battle.team_totals)
 const result={max,total:balanced?.totals?battlePoints(balanced.totals[0])+' p':Number.isInteger(total)&&total>=0?`${total} ${battle.unit==='m'?'m':'CAL'}`:null}
 if(!Number.isInteger(max)||max<0||!Array.isArray(d.floor)||!d.floor.length||d.floor.some(x=>!x?.exercise_name||!Number.isInteger(x.reps)||x.reps<1)){
  return {...result,issue:'Golvrundane manglar i økta. Be partnaren sjekke resultatet.'}
 }
 const count=number(rounds,max)
 if(!Number.isInteger(count))return {...result,issue:`Skriv talet på fullførte golvrundar frå 0 til ${max}.`}
 return {...result,rounds:count,exercises:count?d.floor.map(x=>({name:x.exercise_name,sets:count,reps:x.reps})):[]}
}

export function partnerReceiptInput(draft={},offer){
 if(!['completed','incomplete'].includes(draft.status))return {issue:'Vel ditt faktiske resultat.'}
 const battle=partnerBattlePreview(offer,draft.rounds)
 if(battle?.issue)return {issue:battle.issue}
 const rounds=battle?.rounds??number(draft.rounds,999)
 if(Number.isNaN(rounds))return {issue:'Bruk gyldige, ikkje-negative heiltal.'}
 const note=String(draft.note||'').trim()
 if(note.length>2000)return {issue:'Notatet er for langt.'}
 return {value:{status:draft.status,rounds,note,...(battle?{confirm_floor:true}:{})}}
}
export function partnerTimeLabel(seconds){const s=Math.max(0,Math.floor(Number(seconds)||0));return Math.floor(s/60)+':'+String(s%60).padStart(2,'0')}

export function partnerReceiptDraft(offer){
 const d=offer?.personal_draft
 const rounds=d?.rounds??d?.group_calorie_battle?.own_floor_rounds
 return {status:['completed','incomplete'].includes(d?.status)?d.status:'',rounds:Number.isInteger(rounds)?String(rounds):'',note:''}
}
