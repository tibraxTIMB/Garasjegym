export async function readAllHistory(query,{pageSize=200,isCurrent=()=>true}={}){
 const rows=[],ids=new Set()
 try{
  for(let offset=0;;offset+=pageSize){
   if(!isCurrent())return {data:null,error:new Error('Historikklesing avbroten.')}
   const {data,error}=await query().order('id',{ascending:true}).range(offset,offset+pageSize-1)
   if(error)return {data:null,error}
   if(!isCurrent())return {data:null,error:new Error('Historikklesing avbroten.')}
   if(!Array.isArray(data)||data.length>pageSize)return {data:null,error:new Error('Ufullstendig historikksvar.')}
   for(const row of data){if(!row?.id||ids.has(row.id))return {data:null,error:new Error('Historikken endra seg under lesing. Prøv igjen.')};ids.add(row.id);rows.push(row)}
   if(data.length<pageSize)return {data:rows,error:null}
  }
 }catch(error){return {data:null,error}}
}
