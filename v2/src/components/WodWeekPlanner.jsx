import {useEffect,useId,useMemo,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {CalendarDays,ChevronLeft,ChevronRight,Plus,X} from 'lucide-react'
import {supabase} from '../lib/supabase.js'
import {osloDay,addDays,DAY_LABELS} from '../lib/ptSchedule.js'
import {weekDates,savePlannedDaily,savePlannedAssignment} from '../lib/wodWeekPlanner.js'
import './wod-week-planner.css'
export default function WodWeekPlanner({initialDate=osloDay(),initialWod=null,initialMode='daily',quickDaily=false,onClose,onSaved}){
 const [date,setDate]=useState(initialDate),[mode,setMode]=useState(initialMode),[wods,setWods]=useState([]),[clients,setClients]=useState([]),[classes,setClasses]=useState([]),[daily,setDaily]=useState([]),[assignments,setAssignments]=useState([])
 const [wodId,setWodId]=useState(initialWod?.id||''),[clientId,setClientId]=useState(''),[classId,setClassId]=useState(''),[time,setTime]=useState(''),[deadline,setDeadline]=useState(''),[note,setNote]=useState(''),[published,setPublished]=useState(true),[replace,setReplace]=useState(false),[search,setSearch]=useState(''),[loading,setLoading]=useState(true),[error,setError]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[reload,setReload]=useState(0)
 const formId=useId(),[showSearch,setShowSearch]=useState(!initialWod)
 const lock=useRef(false),requestId=useRef(null),loadedWeek=useRef(''),initialChoice=useRef(false)
 const [advanced,setAdvanced]=useState(false)
 const quick=quickDaily&&mode==='daily'
 const days=useMemo(()=>weekDates(date),[date]),start=days[0],end=days[6],today=osloDay()
 useEffect(()=>{let live=true;setLoading(true);setError('');loadedWeek.current='';(async()=>{
  try{
   const [w,m,d,a,c]=await Promise.all([
    supabase.from('wods').select('id,name,format,is_published,is_archived').eq('is_archived',false).order('name'),
    supabase.from('profiles').select('id,display_name').eq('active',true).eq('membership_status','approved').order('display_name'),
    supabase.from('wod_daily_schedules').select('id,wod_id,scheduled_date,target_class_id,is_published,updated_at,wods(name)').gte('scheduled_date',start).lte('scheduled_date',end),
    supabase.from('pt_wod_assignments').select('id,member_id,wod_id,scheduled_date,scheduled_time,status,wods(name)').gte('scheduled_date',start).lte('scheduled_date',end).in('status',['assigned','in_progress','completed']),
    supabase.from('classes').select('id,title,starts_at').eq('published',true).is('cancelled_at',null).gte('starts_at',new Date(addDays(start,-1)+'T00:00:00Z').toISOString()).lt('starts_at',new Date(addDays(end,2)+'T00:00:00Z').toISOString()).order('starts_at')
   ])
   const failed=[w,m,d,a,c].find(r=>r.error);if(failed)throw failed.error
   if(live){if(!initialChoice.current){initialChoice.current=true;if(!initialWod&&initialMode==='daily'){const row=(d.data||[]).find(x=>x.scheduled_date===initialDate&&!x.target_class_id);if(row){setWodId(row.wod_id);setPublished(quickDaily?true:row.is_published)}}}loadedWeek.current=start;setWods(w.data||[]);setClients(m.data||[]);setDaily(d.data||[]);setAssignments(a.data||[]);setClasses(c.data||[])}
  }catch(e){if(live)setError(e.message||'Kunne ikkje henta vekeplanen.')}
  finally{if(live)setLoading(false)}
 })();return()=>{live=false}},[start,end,reload])
 const current=daily.find(r=>r.scheduled_date===date&&(r.target_class_id||'')===classId)
 const selected=wods.find(w=>w.id===wodId)
 const replaceNeeded=!!current&&(current.wod_id!==wodId||current.is_published!==published)
 function chooseDay(d){setDate(d);setReplace(false);setClassId('');setNotice('');requestId.current=null;if(!initialWod&&mode==='daily'){const row=daily.find(x=>x.scheduled_date===d&&!x.target_class_id);setWodId(row?.wod_id||'');setPublished(row?.is_published??true)}}
 function changeMode(m){setMode(m);setReplace(false);setClassId('');requestId.current=null}
 function chooseWod(id){setWodId(id);setReplace(false);requestId.current=null}
 async function save(e){
  e.preventDefault();if(lock.current||loading||loadedWeek.current!==start||!selected||date<today)return
  lock.current=true;setBusy(true);setError('');setNotice('')
  try{
   if(mode==='daily')await savePlannedDaily(supabase,{wod:selected,date,targetClassId:classId||null,published,expected:current||null,confirmed:replace})
   else{
    if(!clients.some(c=>c.id===clientId))throw Error('Vel kunde.')
    if(!requestId.current)requestId.current=crypto.randomUUID()
    await savePlannedAssignment(supabase,{wod:selected,memberId:clientId,date,time,deadline,note,requestId:requestId.current})
   }
   setNotice(selected.name+' · '+date+(mode==='daily'?(published?' er publisert i dagsplanen.':' er lagra som utkast.'):' er tildelt.'));setReplace(false);requestId.current=null;setReload(n=>n+1);onSaved?.();if(quick)onClose()
  }catch(e){setError(e.message||'Kunne ikkje lagra.')}
  finally{lock.current=false;setBusy(false)}
 }
 const filtered=wods.filter(w=>!search.trim()||w.name.toLowerCase().includes(search.trim().toLowerCase())||w.id===wodId)
 return createPortal(<div className="calendar-modal-backdrop gg-week-backdrop" onClick={()=>!busy&&onClose()}><section className="calendar-modal gg-week-planner" role="dialog" aria-modal="true" aria-label="Planlegg WOD-veka" onClick={e=>e.stopPropagation()}>
 <header className="gg-week-head"><div><small>GARASJEGYM · VEKEPLAN</small><h3>{quick?'Dagens WOD':'Planlegg trening'}</h3></div><button type="button" className="icon-button" aria-label="Lukk" disabled={busy} onClick={onClose}><X size={20}/></button></header>
 <div className="gg-week-scroll">{!quick&&<><div className="gg-week-nav"><button type="button" className="secondary-button" disabled={busy} onClick={()=>chooseDay(addDays(date,-7))} aria-label="Førre veke"><ChevronLeft size={18}/></button><strong>{start} – {end.slice(5)}</strong><button type="button" className="secondary-button" disabled={busy} onClick={()=>chooseDay(addDays(date,7))} aria-label="Neste veke"><ChevronRight size={18}/></button></div>
 <div className="gg-week-days">{days.map((d,i)=>{const row=daily.find(x=>x.scheduled_date===d&&!x.target_class_id),n=assignments.filter(x=>x.scheduled_date===d).length;return <button type="button" key={d} className={d===date?'selected':''} aria-pressed={d===date} disabled={busy} onClick={()=>chooseDay(d)}><b>{DAY_LABELS[i]} {Number(d.slice(-2))}</b><span>{row?row.wods?.name||'WOD':'—'}</span>{row&&!row.is_published&&<small>Utkast</small>}{n>0&&<small>{n} PT</small>}</button>})}</div></>}
 <div className="gg-week-day-detail"><strong>{new Date(date+'T12:00:00').toLocaleDateString('nn-NO',{weekday:'long',day:'numeric',month:'long'})}</strong>{daily.filter(x=>x.scheduled_date===date).map(x=><small key={x.id}>{x.target_class_id?'Gruppetime':'Dagens WOD'} · {x.wods?.name||'WOD'} · {x.is_published?'Planlagd':'Utkast'}</small>)}{assignments.filter(x=>x.scheduled_date===date).map(a=><small key={a.id}>{a.scheduled_time?String(a.scheduled_time).slice(0,5)+' · ':''}{clients.find(c=>c.id===a.member_id)?.display_name||'Kunde'} · {a.wods?.name||'WOD'}{a.status==='completed'?' · Fullført':''}</small>)}</div>
 {!quickDaily&&<div className="gg-week-modes">{[['daily','Dagens WOD'],['assign','Tildel kunde']].map(([m,label])=><button type="button" key={m} disabled={busy} aria-pressed={mode===m} className={mode===m?'selected':''} onClick={()=>changeMode(m)}>{label}</button>)}</div>}
 <form id={formId} onSubmit={save}>
 {!quick&&<label>Dato<input type="date" required min={today} disabled={busy} value={date} onChange={e=>{if(e.target.value)chooseDay(e.target.value)}}/></label>}
 {showSearch||!selected?<label>Søk i WOD-biblioteket<input type="search" value={search} disabled={busy} onChange={e=>setSearch(e.target.value)} placeholder="Namn på økt"/></label>:<button type="button" className="secondary-button gg-week-change" disabled={busy} onClick={()=>setShowSearch(true)}>Søk etter ei anna økt</button>}
 {quick?<div role="group" aria-label="Vel WOD" style={{display:'grid',gap:6,maxHeight:'34vh',overflowY:'auto'}}>{filtered.map(w=><button type="button" key={w.id} aria-pressed={w.id===wodId} disabled={busy||loading} className="secondary-button gg-week-choice" onClick={()=>chooseWod(w.id)}><strong>{w.name}</strong><small>{w.format}{!w.is_published?' · Utkast i biblioteket':''}{w.id===wodId?' · Vald':''}</small></button>)}{!filtered.length&&!loading&&<small>Ingen WOD-ar funne.</small>}</div>:<label>Vel WOD<select required value={wodId} disabled={busy||loading} onChange={e=>chooseWod(e.target.value)}><option value="">Vel WOD …</option>{filtered.map(w=><option key={w.id} value={w.id}>{w.name} · {w.format}{!w.is_published?' · Utkast':''}</option>)}</select></label>}
 {mode==='daily'&&selected&&!selected.is_published&&<p role="status" className="auth-error">Denne økta er eit utkast i biblioteket. Publiser sjølve WOD-en i biblioteket før du gjer han til felles dags-WOD, eller bruk Tildel kunde for ei personleg økt.</p>}
 {mode==='daily'?<>{quick&&<button type="button" className="text-button" aria-expanded={advanced} disabled={busy} onClick={()=>setAdvanced(v=>!v)}>{advanced?'Skjul fleire val':'Fleire val'}</button>}{(!quick||advanced)&&<><label>Synleg for<select disabled={busy} value={classId} onChange={e=>{setClassId(e.target.value);setReplace(false)}}><option value="">Alle medlemmar</option>{classes.filter(c=>osloDay(c.starts_at)===date).map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></label><label className="inline-check"><input type="checkbox" checked={published} disabled={busy} onChange={e=>{setPublished(e.target.checked);setReplace(false)}}/> Synleg for medlemmar på vald dato (av = utkast)</label></>}{replaceNeeded&&<label className="inline-check"><input type="checkbox" checked={replace} disabled={busy} onChange={e=>setReplace(e.target.checked)}/> Erstatt {current.wods?.name||'eksisterande WOD'} på denne datoen</label>}</>:<><label>Kunde<select required value={clientId} disabled={busy} onChange={e=>{setClientId(e.target.value);requestId.current=null}}><option value="">Vel kunde …</option>{clients.map(c=><option key={c.id} value={c.id}>{c.display_name||'Medlem'}</option>)}</select></label><div className="engine-fields"><label>Klokkeslett (valfritt)<input type="time" value={time} disabled={busy} onChange={e=>{setTime(e.target.value);requestId.current=null}}/></label><label>Frist (valfri)<input type="date" min={date} value={deadline} disabled={busy} onChange={e=>{setDeadline(e.target.value);requestId.current=null}}/></label></div><label>PT-notat<textarea rows="2" value={note} disabled={busy} onChange={e=>{setNote(e.target.value);requestId.current=null}}/></label><small>Kunden får tildelinga no, med planlagd dato. Dette er ikkje ein PT-time.</small></>}
 {loading&&<small role="status">Hentar veka …</small>}{error&&<p role="alert" className="auth-error">{error} <button type="button" disabled={busy} onClick={()=>setReload(n=>n+1)}>Oppdater</button></p>}{notice&&<p role="status" className="auth-message">{notice}</p>}
 </form></div><footer className="gg-week-footer"><button type="submit" form={formId} className="primary-button" disabled={busy||loading||loadedWeek.current!==start||!selected||date<today||mode==='daily'&&(!selected.is_published||replaceNeeded&&!replace)||mode==='assign'&&!clientId}><CalendarDays size={17}/>{busy?'Lagrar …':mode==='daily'?(published?(classId?'Publiser gruppe-WOD':quick?'Gjer til dagens WOD':'Publiser dags-WOD'):'Lagre utkast'):'Tildel økt'}</button>
 </footer></section></div>,document.body)
}
