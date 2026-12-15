import {useMemo,useRef,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import {authorizeLibrary} from '../lib/stacheldraht.js'
import FloatingLabelInput from './FloatingLabelInput.jsx'
import {GROUP_STATION_MODES,newGroupStation,newGroupStationPlan,groupStationIssue,groupStationTotals,compileGroupStationWod} from '../lib/groupStations.js'
import './group-stations.css'
const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const exerciseRow=x=>({exercise_id:x.id,name:x.name,equipment:x.equipment||'',category:x.category||'',body_area:x.body_area||'',reps:'',sets:'',load_kg:'',height_cm:''})
const NumberField=({label,value,onChange,min=0,max=600,step=1})=><FloatingLabelInput label={label} type="number" inputMode="decimal" min={min} max={max} step={step} value={value??''} onChange={e=>onChange(e.target.value)}/>
function ExerciseChooser({catalogue,onChoose,label='Legg til øving',disabled=false}){
 const [query,setQuery]=useState(''),[choice,setChoice]=useState('');
 const options=useMemo(()=>catalogue.filter(x=>x.name.toLowerCase().includes(query.toLowerCase())).slice(0,100),[catalogue,query]);
 return <div className="gg-group-picker"><FloatingLabelInput label="Søk øving" value={query} onChange={e=>{setQuery(e.target.value);setChoice('')}}/><select aria-label={label} disabled={disabled} value={choice} onChange={e=>setChoice(e.target.value)}><option value="">Vel øving</option>{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select><button type="button" className="secondary-button" disabled={disabled||!choice} onClick={()=>{const x=catalogue.find(e=>e.id===choice);if(x){onChoose(exerciseRow(x));setChoice('');setQuery('')}}}>+ {label}</button></div>
}
export default function GroupStationBuilder({catalogue,owner,source,onBack,onSaved,canPublish}){
 const [plan,setPlan]=useState(()=>source?.timer_settings?.workout_schema?.parallel_station_plan||newGroupStationPlan());
 const [name,setName]=useState(source?.name||''),[published,setPublished]=useState(!!source?.is_published),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState(''),[review,setReview]=useState(false);
 const lock=useRef(false),saved=useRef(source||null);
 const issue=groupStationIssue(plan),totals=groupStationTotals(plan),validName=!!name.trim()&&name.trim().length<=120;
 const patch=(key,value)=>{setReview(false);setPlan(p=>({...p,[key]:value}))};
 const stationPatch=(i,key,value)=>{setReview(false);setPlan(p=>({...p,stations:p.stations.map((s,j)=>i===j?{...s,[key]:value}:s)}))};
 const itemPatch=(i,j,key,value)=>{setReview(false);setPlan(p=>({...p,stations:p.stations.map((s,k)=>i===k?{...s,items:s.items.map((x,m)=>j===m?{...x,[key]:value}:x)}:s)}))};
 function moveItem(i,j,delta){const rows=[...plan.stations[i].items],next=j+delta;if(next<0||next>=rows.length)return;[rows[j],rows[next]]=[rows[next],rows[j]];stationPatch(i,'items',rows)}
 async function save(){
  if(lock.current||!review||issue||!validName||!canPublish||!owner)return;
  lock.current=true;setBusy(true);setError('');setMessage('');
  try{
   const auth=await supabase.auth.getUser();if(auth.error||auth.data?.user?.id!==owner)throw Error('Innlogginga er endra.');
   const profile=await supabase.from('profiles').select('id,role,active,membership_status').eq('id',owner).single();if(profile.error)throw profile.error;await authorizeLibrary(supabase,profile.data);
   const payload=compileGroupStationWod(plan,name,{published});
   const before=saved.current;
   if(before&&!before.updated_at)throw Error('Kjelderevisjonen manglar. Opna økta på nytt.');
   let request=before?supabase.from('wods').update({...payload,updated_at:new Date().toISOString()}).eq('id',before.id).eq('updated_at',before.updated_at).eq('is_archived',false):supabase.from('wods').insert({...payload,created_by:owner});
   const response=await request.select('id,updated_at,name,is_published,timer_settings').single();
   if(response.error||!response.data?.id)throw Error(response.error?.message||'Lagringa vart ikkje stadfesta.');
   saved.current=response.data;setMessage('Gruppetimen er '+(published?'publisert i biblioteket.':'lagra som kladd.'));setReview(false);onSaved?.();
  }catch(e){setError(e.message||'Kunne ikkje lagra.')}finally{lock.current=false;setBusy(false)}
 }
 const stage=(key,label)=><section className="gg-group-extra"><header><strong>{label}</strong>{plan[key]?<button type="button" onClick={()=>patch(key,null)}>Fjern</button>:null}</header>{plan[key]?<><strong>{plan[key].name}</strong><NumberField label="Tid (sek)" min={15} value={plan[key].seconds} onChange={v=>patch(key,{...plan[key],seconds:v})}/></>:<ExerciseChooser catalogue={catalogue} label={'Vel '+label.toLowerCase()} onChoose={x=>patch(key,{...x,seconds:key==='warmup'?180:240})}/>}</section>;
 return <section className="gg-group-builder" aria-label="Gruppetimebyggar">
 <header><button type="button" className="secondary-button" disabled={busy} onClick={()=>{if(message||!name.trim()&&plan.stations.every(s=>!s.items.length)||window.confirm('Gå tilbake utan å lagra endringane?'))onBack()}}>← WOD-byggar</button><h2>Stasjonssirkel · gruppetime</h2></header>
 <FloatingLabelInput label="Namn på gruppetimen" value={name} maxLength={120} onChange={e=>{setName(e.target.value);setReview(false)}}/>
 <div className="gg-group-meta"><NumberField label="Sekund per stasjon" min={15} value={plan.station_seconds} onChange={v=>patch('station_seconds',v)}/><NumberField label="Byte (sek)" max={120} value={plan.transition_seconds} onChange={v=>patch('transition_seconds',v)}/><NumberField label="Rundar" min={1} max={6} value={plan.rounds} onChange={v=>patch('rounds',v)}/><NumberField label="Rundepause (sek)" value={plan.round_pause_seconds} onChange={v=>patch('round_pause_seconds',v)}/><NumberField label="Intervall · arbeid (sek)" min={5} value={plan.work_seconds} onChange={v=>patch('work_seconds',v)}/><NumberField label="Intervall · kvile (sek)" value={plan.rest_seconds} onChange={v=>patch('rest_seconds',v)}/></div>
 <div className="gg-group-total"><b>{Number.isFinite(totals.total_seconds)?clock(totals.total_seconds):'–'}</b><span>{plan.stations.length} stasjonar · {plan.stations.length} samtidige utøvarar · {plan.rounds} rundar</span></div>
 <div className="gg-group-builder-cards">{plan.stations.map((s,i)=><article className="gg-group-builder-card" key={i}><header><strong>{String(i+1).padStart(2,'0')} · STASJON</strong><button type="button" disabled={busy||plan.stations.length<=2} onClick={()=>patch('stations',plan.stations.filter((_,j)=>j!==i))}>Fjern</button></header><FloatingLabelInput label="Stasjonsnamn" value={s.title} maxLength={48} onChange={e=>stationPatch(i,'title',e.target.value)}/><label>Format<select value={s.mode} onChange={e=>stationPatch(i,'mode',e.target.value)}>{GROUP_STATION_MODES.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
 <div className="gg-group-exercises">{s.items.map((x,j)=><div className="gg-group-exercise" key={j}><div className="gg-group-exercise-head"><b>{j+1}. {x.name}</b><button type="button" aria-label={'Flytt '+x.name+' opp'} disabled={!j} onClick={()=>moveItem(i,j,-1)}>↑</button><button type="button" aria-label={'Flytt '+x.name+' ned'} disabled={j===s.items.length-1} onClick={()=>moveItem(i,j,1)}>↓</button><button type="button" aria-label={'Fjern '+x.name} onClick={()=>stationPatch(i,'items',s.items.filter((_,k)=>j!==k))}>×</button></div><div className="gg-group-dose">{!['continuous','technique'].includes(s.mode)&&<NumberField label="Reps" min={1} max={999} value={x.reps} onChange={v=>itemPatch(i,j,'reps',v)}/>} {s.mode==='strength'&&<NumberField label="Sett" min={1} max={30} value={x.sets} onChange={v=>itemPatch(i,j,'sets',v)}/>}<NumberField label="Kg" max={999} step={.5} value={x.load_kg} onChange={v=>itemPatch(i,j,'load_kg',v)}/>{/box|boks/i.test(x.name)&&<NumberField label="Høgd (cm)" min={1} max={200} value={x.height_cm} onChange={v=>itemPatch(i,j,'height_cm',v)}/>}</div></div>)}</div>
 <ExerciseChooser catalogue={catalogue} disabled={s.items.length>=(s.mode==='continuous'?1:12)} onChoose={x=>stationPatch(i,'items',[...s.items,x])}/></article>)}</div>
 <button type="button" className="secondary-button" disabled={plan.stations.length>=4} onClick={()=>patch('stations',[...plan.stations,newGroupStation(plan.stations.length)])}>+ Ny stasjon</button>
 <div className="gg-group-builder-cards">{stage('warmup','Oppvarming')}{stage('finisher','Avslutning')}</div>
 {issue&&<p role="status" className="gg-group-issue">{issue}</p>}{error&&<p role="alert">{error}</p>}{message&&<p role="status">{message}</p>}
 {review?<section className="gg-group-review" aria-label="Gjennomgang av gruppetimen"><h3>{name} · {clock(totals.total_seconds)}</h3>{plan.stations.map((s,i)=><p key={i}><b>{s.title}</b> · {s.items.map(x=>x.name).join(' → ')}</p>)}<label><input type="checkbox" checked={published} disabled={busy} onChange={e=>setPublished(e.target.checked)}/> Publiser for medlemmane</label><button type="button" className="primary-button" disabled={busy||!!issue||!validName||!canPublish} onClick={save}>{busy?'Lagrar …':'Lagre gruppetime'}</button></section>:<button type="button" className="primary-button" disabled={busy||!!issue||!validName||!canPublish} onClick={()=>setReview(true)}>Sjå over gruppetimen</button>}
 </section>
}
