import './coach-home-preparation.css'
import {useEffect,useState} from 'react'
import {CalendarDays,ChevronRight} from 'lucide-react'
import {supabase} from '../lib/supabase.js'

const dateFormat=new Intl.DateTimeFormat('nn-NO',{timeZone:'Europe/Oslo',dateStyle:'medium',timeStyle:'short'})

// Same assigned-client scope as PT Studio; RLS remains authoritative.
export default function CoachHomePreparation({actorId,staff,onOpen}){
 const [state,setState]=useState(null)
 useEffect(()=>{let live=true,request=0;setState(null)
 if(!actorId)return
 async function load(){
  const id=++request
  const commit=(value)=>{if(live&&id===request)setState(value)}
  try{
   let clients=supabase.from('profiles').select('id,display_name').eq('role','member').neq('id',actorId).eq('active',true).eq('membership_status','approved')
   if(!staff){const r=await supabase.from('pt_client_assignments').select('member_id').eq('coach_user_id',actorId).eq('status','active');if(r.error)throw r.error;const ids=(r.data||[]).map(x=>x.member_id);if(!ids.length){commit(null);return;}clients=clients.in('id',ids)}
   const c=await clients;if(c.error)throw c.error;const names=new Map((c.data||[]).map(x=>[x.id,x.display_name]));if(!names.size){commit(null);return}
   const r=await supabase.from('pt_sessions').select('id,client_id,title,starts_at,status').in('client_id',[...names.keys()]).in('status',['planned','published']).gte('starts_at',new Date().toISOString()).order('starts_at',{ascending:true}).limit(1)
   if(r.error)throw r.error
   const next=r.data?.[0];commit(next?.id&&names.has(next.client_id)?{actorId,staff,next,name:names.get(next.client_id)}:null)
  }catch{commit({actorId,staff,error:true})}
 }
 load();const timer=setInterval(load,60000);return()=>{live=false;clearInterval(timer)}
 },[actorId,staff])
 if(!state||state.actorId!==actorId||state.staff!==staff||typeof onOpen!=='function')return null
 if(state.error)return <small className="gg-coach-home-prep__status" role="status">Fekk ikkje henta neste PT-time. Opne PT Studio.</small>
 const {next,name}=state
 const starts=new Date(next.starts_at)
 if(!Number.isFinite(starts.getTime())||starts<=new Date())return null
 const status=next.status==='published'?'Avtalt':'Planlagd'
 return <button type="button" className="gg-coach-home-prep" onClick={()=>{if(starts<=new Date()){setState(null);return}onOpen(next)}}>
  <CalendarDays size={20} aria-hidden="true"/>
  <span className="gg-coach-home-prep__info"><small>PT-arbeid · Neste time · {status}</small><strong>{name||'Kunde'} · {next.title||'PT-time'}</strong><time dateTime={next.starts_at}>{dateFormat.format(starts)}</time></span>
  <span className="gg-coach-home-prep__action">Førebu <ChevronRight size={16} aria-hidden="true"/></span>
 </button>
}
