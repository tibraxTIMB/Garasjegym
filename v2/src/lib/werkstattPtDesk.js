import {ptAppointmentState} from './ptAppointmentFollowup.js'
// Read-only projection of authorized PT records. Never infer illness, motivation or attendance.
// A planned session before today's date is "past planned date", not proof of a missed workout.
export function ptDeskProjection({members=[],assignments=[],programs=[],sessions=[],wods=[],intakes=[],checkins=[],requests=[],appointments=[]},today,through,now=Date.now()){
 const people=new Map(members.filter(m=>m.role==='member'&&m.active===true&&m.membership_status==='approved').map(m=>[m.id,m]))
 const activePrograms=programs.filter(p=>people.has(p.client_id)&&p.status==='active'&&!p.archived_at)
 const planById=new Map(activePrograms.map(p=>[p.id,p]))
 const enrolled=new Set(assignments.filter(a=>a.status==='active'&&people.has(a.member_id)).map(a=>a.member_id))
 for(const p of activePrograms)enrolled.add(p.client_id)
 const queue=[]
 function add(type,row,id,date,label,tab,extra={}){
  if(!people.has(id))return
  queue.push({key:type+':'+row.id,type,memberId:id,name:people.get(id).display_name||'Utan namn',date:date||'',label,tab,...extra})
 }
 for(const r of requests)if(['pending','reviewing'].includes(r.status))add('request',r,r.member_id,r.created_at,'PT-førespurnad: '+(r.service_title||'Teneste'),'administrasjon',{requestId:r.id})
 for(const r of intakes)if(r.status==='new')add('intake',r,r.member_id,r.created_at,'Ny kartlegging','kartlegging')
 for(const r of checkins)if(r.status==='submitted')add('checkin',r,r.member_id,r.submitted_at||r.created_at,r.title||'Innsendt statussjekk','status')
 for(const r of wods)if(['assigned','in_progress'].includes(r.status)&&r.due_date&&r.due_date<today)add('due',r,r.member_id,r.due_date,'WOD etter frist','wodar')
 for(const r of sessions){const p=planById.get(r.program_id);if(p&&!r.archived_at&&['planned','in_progress'].includes(r.status)&&r.scheduled_date&&r.scheduled_date<today)add('plan',r,p.client_id,r.scheduled_date,r.title||'Planlagd økt etter dato','plan')}
 const dateInOslo=v=>{try{return new Date(v).toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'})}catch{return ''}}
 for(const r of appointments)if(ptAppointmentState(r,now)==='needs-closure')add('appointment',r,r.client_id,r.starts_at,'Avklar PT-avtale: '+(r.title||'PT-time'),'pt-timar')
 const agenda=[]
 for(const r of appointments){if(!people.has(r.client_id)||!['planned','published'].includes(r.status)||!r.starts_at)continue;const day=dateInOslo(r.starts_at);if(day>=today&&day<=through&&ptAppointmentState(r,now)!=='needs-closure')agenda.push({id:r.id,memberId:r.client_id,name:people.get(r.client_id).display_name||'Utan namn',title:r.title||'PT-time',starts_at:r.starts_at,minutes:r.duration_minutes})}
 agenda.sort((a,b)=>a.starts_at.localeCompare(b.starts_at))
 const priority={appointment:-1,request:0,intake:1,checkin:2,due:3,plan:4}
 queue.sort((a,b)=>priority[a.type]-priority[b.type]||a.date.localeCompare(b.date)||a.key.localeCompare(b.key))
 const clients=[...enrolled].map(id=>({id,name:people.get(id).display_name||'Utan namn',programs:activePrograms.filter(p=>p.client_id===id).map(p=>p.title),tasks:queue.filter(q=>q.memberId===id).length,next:agenda.find(a=>a.memberId===id)||null})).sort((a,b)=>b.tasks-a.tasks||a.name.localeCompare(b.name,'nn'))
 return {queue,clients,agenda}
}
export function deskDates(now=new Date()){
 const day=now.toLocaleDateString('sv-SE',{timeZone:'Europe/Oslo'})
 // Add calendar days to a date-only UTC representation, not local-clock hours across DST.
 const until=new Date(day+'T12:00:00Z');until.setUTCDate(until.getUTCDate()+6)
 return {today:day,through:until.toISOString().slice(0,10)}
}
