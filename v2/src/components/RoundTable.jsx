import {roundSummary} from '../lib/roundSummary.js'
import './round-table.css'

export default function RoundTable({rows}){
 const summary=roundSummary(rows)
 if(!summary)return null
 const {n,columns,volume}=summary
 return <details className="gg-round-table">
  <summary>Vis {n} rundar{volume>0?' · '+volume.toLocaleString('nn-NO')+' kg registrert volum':''}</summary>
  <div><table aria-label="Registrert per runde">
   <thead><tr><th>Øving</th>{Array.from({length:n},(_,i)=><th key={i}>R{i+1}</th>)}<th>Totalt</th></tr></thead>
   <tbody>{columns.map((c,j)=><tr key={j}><th scope="row">{c.name}</th>{c.values.map((value,i)=><td key={i}>{value}</td>)}<td>{c.total}</td></tr>)}</tbody>
  </table></div>
 </details>
}
