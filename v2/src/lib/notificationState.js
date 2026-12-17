export function notificationPending(item,now=Date.now()){
 if(!item||item.archived_at||item.expires_at&&Date.parse(item.expires_at)<now||item.status!=='open')return false
 // Reading/acknowledging a notice is not equivalent to performing its action.
 return Boolean(item.requires_action||!item.requires_ack||!item.acknowledged_at)
}
export function notificationAttention(item,now=Date.now()){
 return notificationPending(item,now)&&Boolean(!item.is_read||item.requires_action||item.requires_ack&&!item.acknowledged_at)
}

 // Only ordinary notices may be dismissed. Reading is not completing a task.
export function canDismissNotification(item){
 return !!item&&!item.archived_at&&!item.virtualMaintenance&&!item.virtualPTLead&&!item.requires_action&&!item.requires_ack&&item.status==='open'
}
export function notificationSwipe(dx,dy){
 return Number.isFinite(dx)&&Number.isFinite(dy)&&Math.abs(dx)>=72&&Math.abs(dx)>1.5*Math.abs(dy)
}
