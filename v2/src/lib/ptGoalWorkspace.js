const DATE=/^\d{4}-\d{2}-\d{2}$/
const schedule=(row)=>DATE.test(row.target_date||'')?row.target_date:'9999-99-99'
export function groupPtGoals(rows,memberId,{personal=false}={}){
 const groups={active:[],achieved:[],paused:[]}
 for(const row of rows){
  if(row.member_id!==memberId||(personal&&!row.is_visible))continue
  if(row.status==='active'||row.status==='achieved'||row.status==='paused')groups[row.status].push(row)
 }
 groups.active.sort((a,b)=>schedule(a).localeCompare(schedule(b))||String(b.created_at||'').localeCompare(String(a.created_at||'')))
 for(const status of ['achieved','paused'])groups[status].sort((a,b)=>String(b.updated_at||b.created_at||'').localeCompare(String(a.updated_at||a.created_at||'')))
 return groups
}
export function goalStatusChanges(status){
 if(status==='active')return ['achieved','paused']
 if(status==='paused')return ['active','achieved']
 if(status==='achieved')return ['active','paused']
 return []
}
