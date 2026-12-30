import BattleRoundTimes from './BattleRoundTimes.jsx'
import {Edit3} from 'lucide-react'
import {battleMachines} from '../lib/battleMachines.js'
import {ResultNumberInput} from './ResultInputPad.jsx'
import './battle-machines.css'

export default function BattleMachines({battle,edit,onChange,onEdit,access,busy,retry}){
 const {teams,totals,balanced}=battleMachines(battle,edit?.values)
 return <section className="gg-machine-result" aria-label="Maskinresultat for laget">
  {teams.map(team=><div key={team.label} className="gg-machine-card">
   <div className="gg-machine-head"><strong>{team.label}{balanced?' · maskin-CAL':''}</strong><b aria-live="polite">{team.total}</b></div>
   <div className="gg-machine-pair">
    {team.machines.map(({name,index,label,text})=>edit?
     <ResultNumberInput key={index} floatingLabel={name+' · '+(battle.unit==='m'?'m':'CAL')} aria-label={label} field={'machine-'+index}
       disabled={busy} value={edit.values[index]} onValueChange={value=>onChange(index,value)}/>:
     <div key={index}><span>{name}</span><strong>{text}</strong></div>)}
   </div>
  </div>)}
  {!balanced&&teams.length===2&&totals&&<small>{totals.winner?'Lag '+totals.winner+' vinn':'Uavgjort'}</small>}
  {balanced&&<BattleRoundTimes result={balanced} ownSlot={battle.own_slot}/>}
  {edit?<small>{access==='shared'?'Lagtala blir oppdaterte for begge. ':''}Tid, golvrundar og styrkesett blir ståande.</small>:
   onEdit?<button type="button" className="secondary-button" onClick={onEdit}><Edit3 size={16}/> Rediger lagresultat</button>:
   access==='recipient'?<small>Den som registrerte økta kan rette maskintala.</small>:
   access==='error'?<button type="button" className="secondary-button" onClick={retry}>Prøv å hente redigeringstilgang på nytt</button>:null}
 </section>
}
