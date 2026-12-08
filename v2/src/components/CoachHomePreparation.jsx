import {useEffect,useState} from 'react'
import {CalendarDays,ChevronRight} from 'lucide-react'
import {supabase} from '../lib/supabase.js'

// Same assigned-client scope as PT Studio; RLS remains authoritative.
export default function CoachHomePreparation({actorId,staff,onOpen}){
 const [state,setState]=useState(null)
 useEffect(()=>{let live=true;setState(null)
 async function load(){
  try{
   let clients=supabase.from('profiles').select('id,display_name').eq('role','member').neq('id',actorId).eq('active',true).eq('membership_status','approved')
   if(!staff){const r=await supabase.from('pt_client_assignments').select('member_id').eq('coach_user_id',actorId).eq('status','active');if(r.error)throw r.error;const ids=(r.data||[]).map(x=>x.member_id);if(!ids.length){if(live)setState(null);return;}clients=clients.in('id',ids)}
   const c=await clients;if(c.error)throw c.error;const names=new Map((c.data||[]).map(x=>[x.id,x.display_name]));if(!names.size){if(live)setState(null);return}
   const r=await supabase.from('pt_sessions').select('id,client_id,title,starts_at,status,prep,coach_notes').in('client_id',[...names.keys()]).in('status',['planned','published']).gte('starts_at',new Date().toISOString()).order('starts_at',{ascending:true}).limit(1)
   if(r.error)throw r.error
   const next=r.data?.[0];if(live)setState(next&&names.has(next.client_id)?{actorId,next,name:names.get(next.client_id)}:null)
  }catch{if(live)setState({actorId,error:true})}
 }
 load();const timer=setInterval(load,60000);return()=>{live=false;clearInterval(timer)}
 },[actorId,staff])
 if(!state||state.actorId!==actorId)return null
 if(state.error)return <small role="status">Neste PT-time kunne ikkje hentast. Sjå PT Studio.</small>
 const {next,name}=state
 return <section className="content-card gg-coach-prep" aria-label="Neste PT-time"><div className="section-kicker"><CalendarDays size={17}/> NESTE PT-TIME</div><strong>{name} · {next.title}</strong><small>{new Date(next.starts_at).toLocaleString('nn-NO',{dateStyle:'medium',timeStyle:'short'})}</small>{typeof next.prep==='string'&&next.prep.trim()&&<p>{next.prep}</p>}{typeof next.coach_notes==='string'&&next.coach_notes.trim()&&<p><b>Trenarnotat:</b> {next.coach_notes}</p>}<button type="button" className="secondary-button" onClick={()=>onOpen(next)}>Førebu timen <ChevronRight size={18}/></button></section>
}
