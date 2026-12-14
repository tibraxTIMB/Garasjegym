import {useEffect,useMemo,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {readSharedPTHistory} from '../lib/ptSharedHistory.js'
import {deriveExerciseRecords} from '../lib/prMetrics.js'
import {buildPRDirectory} from '../lib/prDirectory.js'
import {workoutCompletionLabel} from '../lib/workoutFlow.js'
import './shared-pt-history.css'
const labels={all:'Alle',pt:'PT',class:'Gruppetime',self:'Eigentrening'}
export function SharedHistoryConsent({memberId}){
 const [enabled,setEnabled]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState('')
 useEffect(()=>{let live=true;setEnabled(null);setError('');supabase.from('pt_history_sharing').select('member_id').eq('member_id',memberId).maybeSingle().then(({data,error})=>{if(!live)return;if(error)setError('Kunne ikkje kontrollera delingsvalet.');else setEnabled(data?.member_id===memberId)});return()=>{live=false}},[memberId])
 async function change(){
  if(busy||enabled===null)return
  if(!enabled&&!window.confirm('Dela eigentrening og personlege rekordar med aktive PT-ar og PT-administratorar? Private notat blir ikkje viste.'))return
  setBusy(true);setError('')
  try{
   const {data:{user},error:authError}=await supabase.auth.getUser()
   if(authError||user?.id!==memberId)throw Error('Logg inn på nytt.')
   const q=enabled?supabase.from('pt_history_sharing').delete().eq('member_id',memberId):supabase.from('pt_history_sharing').insert({member_id:memberId})
   const r=await q.select('member_id');if(r.error||!r.data?.some(row=>row.member_id===memberId))throw Error('Delingsvalet vart ikkje stadfesta.')
   setEnabled(!enabled)
  }catch(e){setError(e.message||'Kunne ikkje endra deling.')}
  finally{setBusy(false)}
 }
 return <section className="gg-shared-history-consent"><div><strong>Del treningshistorikk med PT</strong><small>Frivillig deling av økter og PR med aktive PT-ar og PT-administratorar. Private notat blir ikkje delte i denne visinga.</small></div><button type="button" role="switch" aria-label="Del treningshistorikk med PT" aria-checked={enabled===true} disabled={busy||enabled===null} onClick={change}>{enabled===null?'Kontrollerer…':enabled?'På':'Av'}</button>{error&&<small role="alert">{error}</small>}</section>
}
export default function SharedPTHistory({clientId}){
 const [state,setState]=useState(null),[error,setError]=useState(''),[revision,setRevision]=useState(0),[tab,setTab]=useState('logs'),[filter,setFilter]=useState('all'),[limit,setLimit]=useState(20),[selected,setSelected]=useState(null)
 useEffect(()=>{let live=true;setState(null);setError('');setSelected(null);readSharedPTHistory(supabase,clientId,()=>live).then(data=>{if(live)setState(data)}).catch(()=>{if(live)setError('Kunne ikkje henta delt historikk. Ingen ufullstendige resultat blir viste.')});const refresh=()=>{if(document.visibilityState==='visible')setRevision(x=>x+1)};window.addEventListener('focus',refresh);return()=>{live=false;window.removeEventListener('focus',refresh)}},[clientId,revision])
 const directory=useMemo(()=>state?.shared?buildPRDirectory([],deriveExerciseRecords(state.logs),state.records).filter(e=>e.saved.length||e.derived.some(d=>d.records.length)):[],[state])
 const rows=useMemo(()=>state?.shared?state.logs.filter(r=>filter==='all'||r.origin===filter).slice().sort((a,b)=>String(b.workout_date||'').localeCompare(String(a.workout_date||''))||String(b.created_at||'').localeCompare(String(a.created_at||''))):[],[state,filter])
 return <section className="gg-shared-pt-history" aria-label="Delt kundehistorikk"><header><h4>Treningshistorikk og PR</h4><button type="button" className="text-button" onClick={()=>setRevision(x=>x+1)}>Oppdater</button></header>
 {error?<p role="alert">{error}</p>:!state?<p role="status">Hentar delt historikk …</p>:!state.shared?<p>Kunden har ikkje aktivert deling av eigentrening og PR. Tildelte resultat er framleis tilgjengelege nedanfor.</p>:<>
 <div className="gg-shared-history-tabs" role="group" aria-label="Vising"><button type="button" aria-pressed={tab==='logs'} onClick={()=>{setTab('logs');setSelected(null)}}>Økter · {state.logs.length}</button><button type="button" aria-pressed={tab==='pr'} onClick={()=>{setTab('pr');setSelected(null)}}>PR</button></div>
 {tab==='logs'?<><div className="gg-shared-history-tabs" role="group" aria-label="Økttype">{Object.entries(labels).map(([id,label])=><button type="button" key={id} aria-pressed={filter===id} onClick={()=>{setFilter(id);setLimit(20);setSelected(null)}}>{label}</button>)}</div>{rows.slice(0,limit).map(row=><article key={row.id}><button type="button" className="gg-shared-history-row" aria-expanded={selected===row.id} onClick={()=>setSelected(selected===row.id?null:row.id)}><span><strong>{row.title||'Treningsøkt'}</strong><small>{row.workout_date} · {labels[row.origin]||'Ukjend'} · {row.format}</small></span><small>{workoutCompletionLabel(row.result_data)||'Registrert'}</small></button>{selected===row.id&&<div className="gg-shared-history-detail">{(row.workout_exercises||[]).map(ex=><div key={ex.id}><strong>{ex.exercise_name}</strong><small>{(ex.workout_sets||[]).map(s=>[s.reps!=null?s.reps+' reps':null,s.load_kg!=null?s.load_kg+' kg':null,s.height_cm!=null?s.height_cm+' cm':null,s.time_seconds!=null?s.time_seconds+' s':null].filter(Boolean).join(' · ')).filter(Boolean).join(' / ')||'Ingen målt settverdi'}</small></div>)}</div>}</article>)}{!rows.length&&<p>Ingen økter i denne kategorien.</p>}{rows.length>limit&&<button type="button" onClick={()=>setLimit(x=>x+20)}>Vis 20 fleire</button>}</>:<>{directory.map(entry=><details key={entry.key}><summary>{entry.name}</summary>{entry.derived.flatMap(g=>g.records.map(r=><div className="gg-shared-pr-row" key={g.key+':'+r.key}><span>{g.label} · {r.label}</span><strong>{r.value} {r.unit}</strong><small>{r.date}</small></div>))}{entry.saved.map(r=><div className="gg-shared-pr-row" key={r.id}><span>Manuelt registrert</span><strong>{r.result} {r.unit}</strong><small>{r.record_date}</small></div>)}</details>)}{!directory.length&&<p>Ingen dokumenterte øvingsrekordar.</p>}<small>Øvingsrekordar og manuelle PR. Benchmark og maskinspesifikke rekordar er ikkje med i denne kandidatvisinga.</small></>}
 </>}</section>
}
