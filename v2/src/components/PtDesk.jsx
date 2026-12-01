import {useVisibleRefresh} from '../lib/visibleRefresh.js'
import {useEffect,useMemo,useState} from 'react'
import {ArrowUpRight,RefreshCw,Search,CalendarDays,ClipboardList,Users} from 'lucide-react'
import ProgressionDesk from './ProgressionDesk.jsx'
import {ptDeskProjection,deskDates} from '../lib/werkstattPtDesk.js'
const labels={appointment:'PT-avklaring',request:'Førespurnad',intake:'Kartlegging',checkin:'Statussjekk',due:'WOD-frist',plan:'Plandato'}
const shortDate=v=>v?String(v).slice(0,10):'–'
const appointmentDate=v=>new Date(v).toLocaleString('nn-NO',{timeZone:'Europe/Oslo',dateStyle:'short',timeStyle:'short'})
export default function PtDesk({client,profile,onOpen,onManagement,onProgression}){
 const [data,S]=useState(null),[error,E]=useState(''),[loading,L]=useState(true),[rev,R]=useState(0),[query,Q]=useState(''),[kind,K]=useState('all'),[selected,P]=useState(null)
 useVisibleRefresh(()=>R(x=>x+1),!loading,{client,scope:'admin-pt-desk',interval:30000})
 useEffect(()=>{let live=true;L(true);E('');const {today,through}=deskDates()
 // Exact counts expose incomplete reads; the dashboard never silently labels a truncated queue as complete.
 const request=(table,columns,filter)=>{let q=client.from(table).select(columns,{count:'exact'});if(filter)q=filter(q);return q.order('id').limit(1000)}
 const specs=[
 ['members',request('profiles','id,display_name,role,active,membership_status',q=>q.eq('role','member').eq('active',true).eq('membership_status','approved'))],
 ['assignments',request('pt_client_assignments','id,member_id,status',q=>q.eq('status','active'))],
 ['programs',request('pt_programs','id,client_id,title,status,archived_at',q=>q.eq('status','active').is('archived_at',null))],
 ['sessions',request('pt_program_sessions','id,program_id,title,scheduled_date,status,archived_at',q=>q.in('status',['planned','in_progress']).is('archived_at',null).lt('scheduled_date',today))],
 ['wods',request('pt_wod_assignments','id,member_id,due_date,status',q=>q.in('status',['assigned','in_progress']).lt('due_date',today))],
 ['intakes',request('pt_intakes','id,member_id,status,created_at',q=>q.eq('status','new'))],
 ['checkins',request('pt_checkins','id,member_id,title,status,submitted_at,created_at',q=>q.eq('status','submitted'))],
 ['requests',request('pt_service_requests','id,member_id,service_title,status,created_at',q=>q.in('status',['pending','reviewing']))],
 ['appointments',request('pt_sessions','id,client_id,title,starts_at,duration_minutes,status,attendance_status,completed_at,workout_log_id,updated_at',q=>q.in('status',['planned','published']).lt('starts_at',new Date(Date.now()+8*86400000).toISOString()))]]
 Promise.all(specs.map(async ([key,promise])=>[key,await promise])).then(results=>{
 if(!live)return
 const failed=results.filter(([,r])=>r.error||r.count==null).map(([k])=>k)
 if(failed.length)throw Error('Oppfølgingsdata kunne ikkje kontrollerast ('+failed.join(', ')+').')
 const incomplete=results.filter(([,r])=>r.count>(r.data||[]).length).map(([k])=>k)
 const records=Object.fromEntries(results.map(([k,r])=>[k,r.data||[]]))
 S({...ptDeskProjection(records,today,through),incomplete,today,through})
 }).catch(e=>{if(live)E(e.message||'PT-arbeidsbordet kunne ikkje hentast.')}).finally(()=>{if(live)L(false)})
 return()=>{live=false}
 },[client,profile.id,rev])
 const match=v=>String(v||'').toLocaleLowerCase('nn').includes(query.trim().toLocaleLowerCase('nn'))
 const queue=(data?.queue||[]).filter(q=>(kind==='all'||kind===q.type)&&(match(q.name)||match(q.label)))
 const clients=(data?.clients||[]).filter(c=>match(c.name))
 const task=data?.queue.find(q=>q.key===selected)
 const person=data?.clients.find(c=>'client:'+c.id===selected)
 const agenda=data?.agenda.find(a=>'appointment:'+a.id===selected)
 return <div className="wk-dashboard wk-ptdesk"><div className="wk-hero"><div><p className="wk-kicker">PT · DAGLEG OPPFØLGING</p><h2>PT-arbeidsbord</h2><p>Finn neste handling på tvers av kundane før du går inn i detaljane.</p></div><button className="wk-primary" onClick={onManagement}>PT-administrasjon <ArrowUpRight size={16}/></button></div><div className="wk-row"><div className="wk-member-filters"><Search size={16}/><input aria-label="Søk i PT-arbeidsbord" placeholder="Søk kunde eller oppgåve" value={query} onChange={e=>Q(e.target.value)}/><select aria-label="Oppfølgingstype" value={kind} onChange={e=>K(e.target.value)}><option value="all">Alle oppgåver</option>{Object.entries(labels).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></div><button className="wk-secondary" onClick={()=>{P(null);R(x=>x+1)}}><RefreshCw size={15}/> Oppdater</button></div>
 {loading&&<p role="status">Hentar oppfølgingsdata …</p>}{error&&<p role="alert">{error}</p>}{data&&<>{data.incomplete.length>0&&<p role="alert">Ufullstendig oversikt: minst éi kjelde har over 1000 rader. Tala under gjeld berre henta rader. Oppdater eller bruk detaljmodulen.</p>}<div className="wk-metrics">{[['Oppgåver til gjennomgang',data.queue.length,ClipboardList],['Aktive PT-kundar',data.clients.length,Users],['PT-avtalar neste 7 kalenderdagar',data.agenda.length,CalendarDays]].map(([label,count,Icon])=><div key={label} className="wk-metric"><span>{label}</span><strong>{count}</strong><Icon size={18}/></div>)}</div>
 <div className="wk-pt-grid"><div className="wk-dashboard"><section className="wk-panel"><h3>Oppfølgingskø · {queue.length}</h3><div className="wk-tablewrap"><table><thead><tr><th>Type</th><th>Kunde / oppgåve</th><th>Dato</th><th>Handling</th></tr></thead><tbody>{queue.map(q=><tr key={q.key} data-selected={selected===q.key}><td>{labels[q.type]}</td><td><strong>{q.name}</strong><small>{q.label}</small></td><td>{shortDate(q.date)}</td><td><button className="wk-secondary" aria-label={'Vel '+q.label+' for '+q.name} onClick={()=>P(q.key)}>Vel</button></td></tr>)}</tbody></table></div>{!queue.length&&<p>Ingen oppgåver i dette utvalet.</p>}<small>Utgått plan- eller fristdato betyr at status må kontrollerast, ikkje at økta sikkert er utebliven.</small></section><section className="wk-panel"><h3>Kundar med aktiv PT-kopling eller treningsplan · {clients.length}</h3><div className="wk-tablewrap"><table><thead><tr><th>Kunde</th><th>Aktiv plan</th><th>Oppgåver</th><th>Handling</th></tr></thead><tbody>{clients.map(c=><tr key={c.id} data-selected={selected==='client:'+c.id}><td>{c.name}</td><td>{c.programs.join(', ')||'Ingen aktiv plan'}</td><td>{c.tasks}</td><td><button className="wk-secondary" aria-label={'Vel kunde '+c.name} onClick={()=>P('client:'+c.id)}>Vel</button></td></tr>)}</tbody></table></div>{!clients.length&&<p>Ingen aktive PT-koplingar eller planar i utvalet.</p>}</section></div>
 <aside className="wk-dashboard"><section className="wk-panel"><h3>Arbeidsinspektør</h3>{task?<><strong>{task.name}</strong><p>{task.label} · {shortDate(task.date)}</p><button className="wk-primary" onClick={()=>onOpen(task.memberId,task.tab,task.requestId)}>Handsama i PT Studio <ArrowUpRight size={15}/></button></>:person?<><strong>{person.name}</strong><p>{person.programs.join(', ')||'Ingen aktiv plan'}</p><button className="wk-task" onClick={()=>onOpen(person.id,'oversikt')}>Kundearbeidsflate <ArrowUpRight size={15}/></button><button className="wk-task" onClick={()=>onOpen(person.id,'plan')}>Treningsplan <ArrowUpRight size={15}/></button><button className="wk-task" onClick={()=>onOpen(person.id,'wodar')}>WOD-ar og resultat <ArrowUpRight size={15}/></button><button className="wk-task" onClick={()=>onOpen(person.id,'pt-timar')}>PT-avtalar <ArrowUpRight size={15}/></button><button className="wk-task" onClick={()=>onOpen(person.id,'dialog')}>Melding til kunden <ArrowUpRight size={15}/></button></>:agenda?<><strong>{agenda.name}</strong><p>{agenda.title} · {appointmentDate(agenda.starts_at)}</p><button className="wk-task" onClick={()=>onOpen(agenda.memberId,'pt-timar')}>Opna avtalar <ArrowUpRight size={15}/></button></>:<p>Vel ei oppgåve, ein kunde eller ein avtale.</p>}</section><section className="wk-panel"><h3>Komande PT-avtalar</h3><small>{data.today} – {data.through}</small>{data.agenda.filter(a=>match(a.name)||match(a.title)).map(a=><button key={a.id} className="wk-task" aria-pressed={selected==='appointment:'+a.id} onClick={()=>P('appointment:'+a.id)}><span><strong>{a.title}</strong><small>{a.name} · {appointmentDate(a.starts_at)}</small></span><ArrowUpRight size={15}/></button>)}{!data.agenda.length&&<p>Ingen komande avtalar i perioden.</p>}</section></aside></div></>}
 {onProgression&&<ProgressionDesk onOpenDraft={onProgression}/>}
 </div>
}
