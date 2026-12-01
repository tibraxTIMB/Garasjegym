import {useEffect,useState} from 'react'
import {compareLinkedPlan} from '../lib/werkstattProduction.js'
const time=n=>n==null?'–':Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
export default function PlanComparison({client,members}){
 const [member,M]=useState(''),[rows,S]=useState(null),[error,E]=useState(''),[loading,L]=useState(false),[filter,F]=useState('all'),[rev,R]=useState(0)
 useEffect(()=>{let live=true;S(null);E('');if(!member){L(false);return}L(true)
 async function run(){
  const checked=r=>{if(r.error)throw r.error;if(r.count==null||r.count>(r.data||[]).length)throw Error('Datagrunnlaget er ufullstendig. Avgrens i PT Studio.');return r.data||[]}
  const programs=checked(await client.from('pt_programs').select('id,client_id,title,status,archived_at',{count:'exact'}).eq('client_id',member).is('archived_at',null).limit(1000))
  const sessions=[];for(let i=0;i<programs.length;i+=50){const ids=programs.slice(i,i+50).map(p=>p.id);sessions.push(...checked(await client.from('pt_program_sessions').select('id,program_id,title,scheduled_date,estimated_minutes,status,session_kind,workout_log_id,archived_at',{count:'exact'}).in('program_id',ids).is('archived_at',null).limit(1000)))}
  const linked=[...new Set(sessions.map(s=>s.workout_log_id).filter(Boolean))],logs=[]
  for(let i=0;i<linked.length;i+=50)logs.push(...checked(await client.from('workout_logs').select('id,member_id,result_data',{count:'exact'}).eq('member_id',member).in('id',linked.slice(i,i+50)).limit(1000)))
  const names=new Map(programs.map(p=>[p.id,p.title])),sessionMap=new Map(sessions.map(s=>[s.id,s.program_id]))
  return compareLinkedPlan(programs,sessions,logs,member).map(r=>({...r,program:names.get(sessionMap.get(r.id))})).sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999')))
 }
 run().then(r=>{if(live)S(r)}).catch(e=>{if(live)E(e.message||'Kunne ikkje samanlikna planen.')}).finally(()=>{if(live)L(false)})
 return()=>{live=false}
 },[client,member,rev])
 const visible=(rows||[]).filter(r=>filter==='all'||(filter==='linked'?r.linked:!r.linked)),measured=(rows||[]).filter(r=>r.deltaMinutes!=null)
 return <section className="wk-panel"><h3>Planlagt mot registrert trening</h3><p>Alle ikkje-arkiverte kundeprogram for vald profil, uavhengig av aktivitetsperioden over. Berre eintydig kopla treningsloggar blir samanlikna. Ingen namne- eller datogjetting.</p><div className="wk-member-filters"><label>Medlem <select className="wk-select" aria-label="Medlem for plansamanlikning" value={member} onChange={e=>M(e.target.value)}><option value="">Vel medlem …</option>{members.map(m=><option key={m.id} value={m.id}>{m.display_name||'Utan namn'}</option>)}</select></label><select aria-label="Filtrer plansamanlikning" className="wk-select" value={filter} onChange={e=>F(e.target.value)}><option value="all">Alle økter</option><option value="linked">Med kopla logg</option><option value="unlinked">Utan eintydig logg</option></select><button className="wk-secondary" disabled={!member||loading} onClick={()=>R(x=>x+1)}>Oppdater</button></div>{loading&&<p role="status">Hentar plan og kopla loggar …</p>}{error&&<p role="alert">{error}</p>}{rows&&<><p>{rows.length} økter · {rows.filter(r=>r.linked).length} eintydige loggkoplingar · {measured.length} med samanliknbar registrert tid</p><div className="wk-tablewrap"><table><thead><tr><th>Plan / økt</th><th>Dato</th><th>Status</th><th>Plan min</th><th>Registrert tid</th><th>Avvik min</th></tr></thead><tbody>{visible.map(r=><tr key={r.id}><td><strong>{r.title}</strong><small>{r.program}</small></td><td>{r.date||'–'}</td><td>{r.status}{r.ambiguous?' · tvitydig logg':!r.linked?' · utan kopla logg':''}</td><td>{r.plannedMinutes??'–'}</td><td>{time(r.actualSeconds)}</td><td>{r.deltaMinutes==null?'–':r.deltaMinutes.toFixed(1)}</td></tr>)}</tbody></table></div>{!visible.length&&<p>Ingen økter i dette utvalet.</p>}<small>Registrert tid er lagra økttid, ikkje aktiv arbeidstid eller individuelt målt treningsbelastning. Manglande logg eller tid blir ikkje tolka som null eller utebliven trening.</small></>}</section>
}
