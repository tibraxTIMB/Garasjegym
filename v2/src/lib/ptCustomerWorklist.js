import { ptFlowRows } from './ptFlow.js'

const byNewest = (a,b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))

// The roster is the allowlist. Do not derive the roster from check-in or plan records.
export function buildPtCustomerWorklist(members, { checkins=[], programs=[], sessions=[], checkinsReady, plansReady }={}) {
 const statusCounts=new Map(), activePlans=new Map(), sessionsByPlan=new Map()
 if(checkinsReady)for(const row of checkins){
  if(row.status==='submitted') statusCounts.set(row.member_id,(statusCounts.get(row.member_id)||0)+1)
 }
 if(plansReady){
  for(const program of programs.filter(p=>p.status==='active'&&!p.archived_at).sort(byNewest)){
   if(!activePlans.has(program.client_id))activePlans.set(program.client_id,program)
  }
  for(const session of sessions){
   if(!sessionsByPlan.has(session.program_id))sessionsByPlan.set(session.program_id,[])
   sessionsByPlan.get(session.program_id).push(session)
  }
 }
 return members.map(member=>{
  const program=activePlans.get(member.id)
  const plans=program?ptFlowRows(program,sessionsByPlan.get(program.id)||[]).filter(s=>s.flowState==='review').length:0
  return {member,checkins:statusCounts.get(member.id)||0,plans}
 }).sort((a,b)=>Number(Boolean(b.checkins||b.plans))-Number(Boolean(a.checkins||a.plans))||
  (a.member.display_name||'').localeCompare(b.member.display_name||'','nn',{numeric:true}))
}
