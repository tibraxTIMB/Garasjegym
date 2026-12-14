// The server checks consent and the current PT relationship on every page.
export async function readSharedPTHistory(client,memberId,isCurrent=()=>true){
 const out={shared:true,logs:[],records:[]}
 for(const [kind,key] of [['logs','logs'],['records','records']]){
  let after=null;const seen=new Set()
  for(;;){
   if(!isCurrent())throw Error('Avbroten historikklesing.')
   const {data,error}=await client.rpc('gg_read_shared_pt_history',{p_member_id:memberId,p_kind:kind,p_after:after,p_limit:200})
   if(error)throw error
   if(!isCurrent())throw Error('Avbroten historikklesing.')
   if(data?.shared===false)return {shared:false,logs:[],records:[]}
   if(data?.shared!==true||!Array.isArray(data.rows)||data.rows.length>200)throw Error('Ufullstendig delt historikk.')
   for(const row of data.rows){
    if(!row?.id||seen.has(row.id))throw Error('Ugyldig historikkside.')
    seen.add(row.id);out[key].push(row)
   }
   if(data.rows.length<200)break
   const last=data.rows[data.rows.length-1].id;if(last===after)throw Error('Historikken kunne ikkje lesast.');after=last
  }
 }
 return out
}
