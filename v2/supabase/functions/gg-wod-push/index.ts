import {createClient} from 'npm:@supabase/supabase-js@2.89.0'
import webpush from 'npm:web-push@3.6.7'
const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}})
const headers={'Access-Control-Allow-Origin':'https://tibraxtimb.github.io','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS, GET'}
const reply=(body:unknown,status=200)=>Response.json(body,{status,headers})
async function keys(){
 const read=async()=> (await db.from('gg_push_keys').select('pair').eq('id',1).maybeSingle().throwOnError()).data?.pair
 const existing=await read()
 if(existing)return existing
 await db.from('gg_push_keys').upsert({id:1,pair:webpush.generateVAPIDKeys()},{ignoreDuplicates:true}).throwOnError()
 return await read()
}
function valid(url:string){
 try{
  const u=new URL(url)
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&url.length<1800&&
   (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname)||u.hostname.endsWith('.notify.windows.com')||u.hostname.endsWith('.push.apple.com'))
 }catch{return false}
}
const uuid=/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers})
 try{
  if(req.method==='GET')return reply({publicKey:(await keys()).publicKey})
  if(req.method!=='POST')return reply({},405)
  const body=await req.json()
  if(body.ticket){
   if(!uuid.test(body.ticket))return reply({},403)
   const {data:ticket}=await db.from('gg_push_tickets').delete().eq('token',body.ticket).gt('created_at',new Date(Date.now()-600000).toISOString()).select('assignment_id').maybeSingle().throwOnError()
   if(!ticket)return reply({},403)
   const {data:a}=await db.from('pt_wod_assignments').select('id,member_id').eq('id',ticket.assignment_id).in('status',['assigned','in_progress']).maybeSingle().throwOnError()
   if(!a)return reply({sent:0})
   const {data:devices}=await db.from('gg_push_devices').select('endpoint,keys').eq('member_id',a.member_id).throwOnError()
   const pair=await keys()
   const outcomes=await Promise.allSettled((devices||[]).map(async sub=>{
    if(!valid(sub.endpoint))return false
    const info=webpush.generateRequestDetails(sub,JSON.stringify({assignment:a.id}),{TTL:86400,vapidDetails:{subject:'https://tibraxtimb.github.io/Garasjegym/',...pair}})
    const res=await fetch(info.endpoint,{method:'POST',body:info.body,headers:info.headers,redirect:'error',signal:AbortSignal.timeout(8500)})
    await res.body?.cancel()
    if([404,410].includes(res.status))await db.from('gg_push_devices').delete().eq('endpoint',sub.endpoint).eq('member_id',a.member_id)
    return res.ok
   }))
   const sent=outcomes.filter(x=>x.status==='fulfilled'&&x.value).length
   return reply({sent},sent<outcomes.length?502:200)
  }
  const token=req.headers.get('authorization')?.replace(/^Bearer /i,'')
  if(!token)return reply({},401)
  const {data:{user}}=await db.auth.getUser(token)
  if(!user)return reply({},401)
  const {data:profile}=await db.from('profiles').select('id').eq('id',user.id).eq('active',true).eq('membership_status','approved').maybeSingle()
  if(!profile)return reply({},403)
  const {endpoint,keys:clientKeys}=body.subscription||{}
  if(!valid(endpoint))return reply({},400)
  if(body.action==='off'){
   await db.from('gg_push_devices').delete().eq('member_id',user.id).eq('endpoint',endpoint).throwOnError()
   return reply({enabled:false})
  }
  if(body.action==='status'){
   const {data}=await db.from('gg_push_devices').select('member_id').eq('member_id',user.id).eq('endpoint',endpoint).maybeSingle().throwOnError()
   return reply({enabled:!!data})
  }
  if(body.action!=='on'||!/^B[A-Za-z0-9_-]{86}$/.test(clientKeys?.p256dh)||!/^[A-Za-z0-9_-]{22}$/.test(clientKeys?.auth))return reply({},400)
  const pair=await keys()
  webpush.generateRequestDetails({endpoint,keys:clientKeys},'{}',{vapidDetails:{subject:'https://tibraxtimb.github.io/Garasjegym/',...pair}})
  await db.from('gg_push_devices').upsert({member_id:user.id,endpoint,keys:clientKeys,updated_at:new Date().toISOString()}).throwOnError()
  return reply({enabled:true})
 }catch{return reply({error:'Kan ikkje behandla push no.'},500)}
})
