const staff=new URLSearchParams(location.search).get('role')==='staff'
const actor=staff?'fixture-coach':'fixture-member'
const pt=(id,title,time,status='booked')=>({id,title,starts_at:time,duration_minutes:45,status,client_id:'fixture-member',created_by:'fixture-coach'})
const rows={
 pt_sessions:[pt('late','PT sein','2026-12-09T16:00:00+01:00','cancelled'),pt('early','PT tidleg','2026-12-09T09:00:00+01:00')],
 class_bookings:[{id:'bk',class_id:'group',member_id:actor,status:'waitlist',classes:{id:'group',title:'Gruppetime tysdag',starts_at:'2026-12-08T16:00:00+01:00',duration_minutes:60}}],
 wod_daily_schedules:[{id:'daily',wod_id:'wod-daily',scheduled_date:'2026-12-09',target_class_id:null,is_published:true,wods:{id:'wod-daily',name:'Dagens test-WOD',format:'AMRAP'}}],
}
function from(table){
 let list=[...(rows[table]||[])]
 const q={select:()=>q,eq:(k,v)=>{list=list.filter(r=>r[k]===v);return q},in:(k,v)=>{list=list.filter(r=>v.includes(r[k]));return q},is:(k,v)=>q.eq(k,v),gte:(k,v)=>{list=list.filter(r=>r[k]>=v);return q},lt:(k,v)=>{list=list.filter(r=>r[k]<v);return q},or:expr=>{list=list.filter(r=>expr.split(',').some(c=>{const [k,,v]=c.split('.');return r[k]===v}));return q},order:()=>q,limit:()=>q,then:(yes,no)=>Promise.resolve({data:list,error:null}).then(yes,no)}
 return q
}
export const supabase={from,auth:{getUser:async()=>({data:{user:{id:actor}},error:null})},rpc:async()=>({data:false,error:null})}

export const isSupabaseConfigured=true
