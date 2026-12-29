import {battleTime,battlePoints,signedBattlePoints} from '../lib/battleBalance.js'
import './battle-round-times.css'

const machineName={bike:'Sykkel',row:'Roing'}
export default function BattleRoundTimes({result,ownSlot,displayName,showScores=true,final=true}){
 if(!result)return null
 const {settings,teams,totals,complete,winner}=result
 const person=slot=>displayName?displayName(slot):slot===ownSlot?'Deg':slot==='A'||slot==='B'?'Partnar':'Utøvar '+slot
 return <section className="gg-balance-breakdown" aria-label="Rundetider og poeng">
  <header><strong>Rundetider og poeng</strong><small>{battleTime(settings.reference_seconds)} = 0 p · {settings.bike_cal_per_min} / {settings.row_cal_per_min} CAL/min (sykkel / roing) · ×{settings.correction_percent/100}</small></header>
  {teams.map((team,i)=><div className="gg-balance-result" key={i}>
   <div className="gg-balance-heading"><b>{teams.length===1?'Laget':'Lag '+(i+1)}</b>{showScores&&totals&&<strong>{battlePoints(totals[i])} p</strong>}</div>
   <div className="gg-balance-sub"><span>Golvrundar <b data-sign={Math.sign(team.roundPoints)}>{signedBattlePoints(team.roundPoints)} p</b></span><span>Tid utan godkjend runde <b data-sign={Math.sign(team.extraPoints)}>{signedBattlePoints(team.extraPoints)} p</b></span></div>
   {team.rounds.length===0?<small>Ingen godkjende rundar</small>:<details open={teams.length===1||i===0}><summary>{team.rounds.length} rundar · snitt {battleTime(Math.round(team.rounds.reduce((n,r)=>n+r.seconds,0)/team.rounds.length))}</summary>
    <table><thead><tr><th>Runde</th><th>Golv</th><th>Tid</th><th>Poeng</th></tr></thead><tbody>{team.rounds.map(r=><tr key={r.number}><td>{r.number}</td><td>{person(r.slot)}<small>{machineName[r.machine]}</small></td><td>{battleTime(r.seconds)}</td><td data-sign={Math.sign(r.points)}>{signedBattlePoints(r.points)}</td></tr>)}</tbody></table>
   </details>}
   {team.extras.map((r,j)=><small key={j}>{r.kind==='waiting'?'Ventetid':'Ufullført runde'} · {machineName[r.machine]} · {battleTime(r.seconds)} · {signedBattlePoints(r.points)} p</small>)}
  </div>)}
  {showScores&&totals&&<strong className="gg-balance-verdict">{!final?'Førebels poeng · registrer endelege maskintal etter økta':!complete?'Ufullført · ingen konkurransevinnar':teams.length===1?'Korrigert lagresultat':winner?'Lag '+winner+' vinn på poeng':'Uavgjort på poeng'}</strong>}
 </section>
}
