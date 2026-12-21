import {useId} from 'react'
const names={green:'Grøn',orange:'Oransje',red:'Raud',unknown:'Grå'}
export default function RecoveryTraffic({signal,level,compact=false}){
 const id=useId()
 if(!signal)return null
 return <div className="gg-life-advice gg-recovery-traffic" data-level={level} data-tone={signal.tone} aria-labelledby={id}>
  <div className="gg-traffic-head"><span className="gg-traffic-dot" aria-hidden="true"/><strong id={id}>{signal.label}</strong></div>
  <p>{signal.reason}</p><strong className="gg-traffic-action">{signal.action}</strong>
  {!compact&&<div className="gg-traffic-axes">{[['systemic','Målebilete'],['training','Trening'],...(['red','orange'].includes(signal.axes.checkin.tone)?[['checkin','Meldt avvik']]:[])].map(([key,label])=><div key={key} data-tone={signal.axes[key].tone}><span className="gg-traffic-dot" aria-hidden="true"/><div><b>{label} · {names[signal.axes[key].tone]}</b><small>{signal.axes[key].reason}</small></div></div>)}</div>}
  <small>Treningssignal, ikkje eit mål på ferdig restitusjon.</small>
 </div>
}
