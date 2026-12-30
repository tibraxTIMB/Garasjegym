import {battleTime,battlePoints,signedBattlePoints} from '../lib/battleBalance.js'
import './battle-round-times.css'

const machineName={bike:'Sykkel',row:'Roing'}
export default function BattleRoundTimes({result,ownSlot,displayName,showScores=true,final=true}){
 if(!result)return null
 const {settings,teams,totals,complete,winner,referenceTurnSeconds,roundsPerTurn,historicalTurnTimes}=result
 const person=slot=>displayName?displayName(slot):slot===ownSlot?'Deg':slot==='A'||slot==='B'?'Partnar':'Utøvar '+slot
 return <section className="gg-balance-breakdown" aria-label="Rundetider og poeng">
  <header><strong>Rundetider og poeng</strong><small>{battleTime(referenceTurnSeconds)} per golvtur = 0 p · {battleTime(settings.reference_seconds)} per runde · {settings.bike_cal_per_min} / {settings.row_cal_per_min} CAL/min (sykkel / roing) · ×{settings.correction_percent/100}</small></header>
  {teams.map((team,i)=><div className="gg-balance-result" key={i}>
   <div className="gg-balance-heading"><b>{teams.length===1?'Laget':'Lag '+(i+1)}</b>{showScores&&totals&&<strong>{battlePoints(totals[i])} p</strong>}</div>
   <div className="gg-balance-sub"><span>Golvturar <b data-sign={Math.sign(team.turnPoints)}>{signedBattlePoints(team.turnPoints)} p</b></span><span>Ventetid / ufullført tur <b data-sign={Math.sign(team.extraPoints)}>{signedBattlePoints(team.extraPoints)} p</b></span></div>
   {historicalTurnTimes?<details open>
    <summary>{team.turns.length} registrerte golvturar</summary>
    <small>Historiske tider: enkeltrundar vart ikkje registrerte. Maskinbyte kan inngå i tur 3.</small>
    <table><thead><tr><th>Tur / golv</th><th>Tur</th><th>Poeng</th></tr></thead><tbody>
    {team.turns.map(tur=><tr key={tur.number}><td>{tur.number} · {person(tur.slot)}<small>{machineName[tur.machine]}</small></td><td>{battleTime(tur.seconds)}</td><td data-sign={Math.sign(tur.points)}>{signedBattlePoints(tur.points)}</td></tr>)}
    </tbody></table>
   </details>:team.rounds.length===0?<small>Ingen godkjende rundar</small>:<details open={teams.length===1||i===0}><summary>{team.rounds.length} rundar · snitt {battleTime(Math.round(team.rounds.reduce((n,r)=>n+r.seconds,0)/team.rounds.length))}</summary>
    <table><thead><tr><th>Tur / golv</th><th>Rundetider</th><th>Tur</th><th>Poeng</th></tr></thead><tbody>
    {Array.from({length:Math.ceil(team.rounds.length/roundsPerTurn)},(_,j)=>{
     const rows=team.rounds.slice(j*roundsPerTurn,(j+1)*roundsPerTurn),tur=team.turns[j]
     return <tr key={j}><td>{j+1} · {person(rows[0].slot)}<small>{machineName[rows[0].machine]}</small></td><td>{rows.map(r=><span className="gg-balance-lap" key={r.number}>{r.number}: {battleTime(r.seconds)}</span>)}</td><td>{tur?battleTime(tur.seconds):'–'}</td><td data-sign={Math.sign(tur?.points??0)}>{tur?signedBattlePoints(tur.points):'–'}</td></tr>
    })}</tbody></table>
   </details>}
   {team.extras.map((r,j)=><small key={j}>{r.kind==='waiting'?'Ventetid':'Ufullført tur'} · {machineName[r.machine]} · {battleTime(r.seconds)} · {signedBattlePoints(r.points)} p</small>)}
  </div>)}
  {showScores&&totals&&<strong className="gg-balance-verdict">{!final?'Førebels poeng · registrer endelege maskintal etter økta':!complete?'Ufullført · ingen konkurransevinnar':teams.length===1?'Korrigert lagresultat':winner?'Lag '+winner+' vinn på poeng':'Uavgjort på poeng'}</strong>}
 </section>
}
