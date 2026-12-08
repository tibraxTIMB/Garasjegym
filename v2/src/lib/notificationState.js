export function notificationPending(item,now=Date.now()){
 if(!item||item.archived_at||item.expires_at&&Date.parse(item.expires_at)<now||item.status!=='open')return false
 // Reading/acknowledging a notice is not equivalent to performing its action.
 return Boolean(item.requires_action||!item.requires_ack||!item.acknowledged_at)
}
export function notificationAttention(item,now=Date.now()){
 return notificationPending(item,now)&&Boolean(!item.is_read||item.requires_action||item.requires_ack&&!item.acknowledged_at)
}
