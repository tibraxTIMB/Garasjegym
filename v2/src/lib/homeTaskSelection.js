// Select one actionable assignment without conflating plan-session and WOD identities.
export const homeTaskKey=({row,plan})=>(plan?'plan:':'wod:')+row.id

export function selectHomeTasks(tasks,chosenKey,showAll,getDate=()=>null){
 const date=task=>String(getDate(task)||'9999')
 const ranked=[...tasks].sort((a,b)=>Number(b.ready)-Number(a.ready)
  ||Number(b.row.status==='in_progress')-Number(a.row.status==='in_progress')
  ||date(a).localeCompare(date(b)))
 const current=ranked.find(task=>homeTaskKey(task)===chosenKey)||ranked[0]||null
 const others=ranked.filter(task=>task!==current)
 return {current,visible:showAll?others:others.slice(0,1),total:ranked.length}
}

// The compact alternate card must convey the same date and real state as the expanded card.
export function homeTaskSummary({row,plan},date,formatDate=String){
 const minutes=plan?row.estimated_minutes:row.wods?.duration_minutes
 const status=plan?row.flowReason:row.status==='in_progress'?'Påbegynt':'Tildelt'
 return [date?formatDate(date):null,minutes?minutes+' min':null,status].filter(Boolean).join(' · ')
}
