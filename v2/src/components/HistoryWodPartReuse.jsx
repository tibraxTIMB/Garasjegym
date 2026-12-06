import {useEffect,useState} from 'react'
import {supabase} from '../lib/supabase.js'
import SaveWodPart from './SaveWodPart.jsx'
import {snapshotReusableParts} from '../lib/wodPartReuse.js'
export default function HistoryWodPartReuse({workout,memberId}){
 const [rows,setRows]=useState([]),[historical,setHistorical]=useState(false)
 useEffect(()=>{let alive=true;
  async function load(){
   const {data}=await supabase.auth.getUser();const id=data?.user?.id;if(!id||id!==memberId)return;
   const p=await supabase.from('profiles').select('role,active,membership_status').eq('id',id).single()
   if(!alive||p.error||p.data?.active!==true||p.data?.membership_status!=='approved'||!['admin','manager'].includes(p.data.role))return
   const saved=workout.result_data?.reusable_wod_parts
   if(Array.isArray(saved)&&saved.length){setHistorical(true);setRows(saved.filter(x=>x?.wod?.timer_settings?.workout_schema?.standalone_part===true));return}
   if(!workout.source_wod_id||workout.result_data?.wod_ids?.length>1)return
   const r=await supabase.from('wods').select('id,name,format,timer_settings').eq('id',workout.source_wod_id).maybeSingle()
   if(alive&&!r.error&&r.data){setHistorical(false);setRows(snapshotReusableParts(r.data))}
  }load().catch(()=>{});return()=>{alive=false}
 },[workout.id,memberId])
 if(!rows.length)return null
 return <details className="workout-detail-timing"><summary>Lagre øktdel som WOD</summary><small>{historical?'Frå oppsettet som vart lagra med økta.':'Frå dagens WOD-mal. Han kan vera endra sidan du trente.'}</small>{rows.map(r=><div key={r.id}><strong>{r.title}</strong><SaveWodPart wod={r.wod} partId={r.id} title={r.title} memberId={memberId}/></div>)}</details>
}
