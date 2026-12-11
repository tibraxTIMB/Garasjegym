import {Activity,CheckCircle2,Clock,MessageSquareText,Plus} from 'lucide-react'
import './pt-checkin-workspace.css'

function Answers({row}){
 return <dl className="gg-pt-checkin-answers">
  {(Array.isArray(row.questions)?row.questions:[]).map((q,i)=><div key={i}><dt>{q}</dt><dd>{row.answers?.[i]||'Inkje svar registrert'}</dd></div>)}
 </dl>
}

export default function PTCheckinWorkspace({clientId,checkins,onCompose,onReview,busy,dateLabel}){
 const rows=checkins.filter(row=>row.member_id===clientId)
 const submitted=rows.filter(row=>row.status==='submitted')
 const pending=rows.filter(row=>row.status==='pending')
 const reviewed=rows.filter(row=>row.status==='reviewed')
 return <section className="gg-pt-checkin" aria-label="Statussjekkar">
  <header className="gg-pt-checkin-hero">
   <Activity aria-hidden="true" size={25}/>
   <div><h3>Statussjekkar</h3><small>{submitted.length?submitted.length+' svar til vurdering':pending.length?'Ventar på svar frå kunden':'Ingen svar ventar på vurdering'}</small></div>
   {!pending.length&&<button type="button" className="primary-button" disabled={busy} onClick={onCompose}><Plus size={16} aria-hidden="true"/> Ny statussjekk</button>}
  </header>
  {!!submitted.length&&<section className="gg-pt-checkin-review" aria-label="Til vurdering">
   <h4><MessageSquareText size={17} aria-hidden="true"/> Til vurdering</h4>
   {submitted.map(row=><details key={row.id} id={'pt-coach-focus-'+row.id} tabIndex={-1} className="gg-pt-checkin-row"><summary><strong>{row.title}</strong><small>{dateLabel(row.submitted_at||row.created_at)}</small></summary>
    <Answers row={row}/><button type="button" className="secondary-button" disabled={busy} onClick={()=>onReview(row)}>Marker som gjennomgått</button>
   </details>)}
  </section>}
  {!!pending.length&&<div className="gg-pt-checkin-pending"><Clock size={17} aria-hidden="true"/><span><strong>Ventar på svar</strong><small>{pending.map(row=>row.title).join(' · ')}</small></span></div>}
  {!!reviewed.length&&<details className="gg-pt-checkin-review"><summary><CheckCircle2 size={17} aria-hidden="true"/> Gjennomgåtte svar ({reviewed.length})</summary>
   {reviewed.map(row=><details key={row.id} id={'pt-coach-focus-'+row.id} tabIndex={-1} className="gg-pt-checkin-row"><summary><strong>{row.title}</strong><small>{dateLabel(row.submitted_at||row.created_at)}</small></summary><Answers row={row}/></details>)}
  </details>}
 </section>
}
