// Treat a recent authenticated request as evidence, not a permanent Bluetooth connection.
export const CONTACT_MS=120000
export const STATUS_MS=45000
export const activeWatch=d=>!!d&&typeof d.deviceId==='string'&&!d.revoked&&!d.expired
export const age=(ms,now)=>Number.isFinite(ms)&&ms>0&&ms<=now?now-ms:Infinity
export function watchContact(devices,{now=Date.now(),checkedAt=0,failed=false}={}){
 const registered=(Array.isArray(devices)?devices:[]).filter(activeWatch)
 const selected=registered.filter(d=>d.primary===true)
 const primary=selected.length===1?selected[0]:selected.length===0&&registered.length===1?registered[0]:null
 const verified=!failed&&age(checkedAt,now)<=STATUS_MS
 const fresh=!!primary&&verified&&age(primary.lastSeenAt,now)<=CONTACT_MS
 const state=!verified?'unknown':!registered.length?'unpaired':!primary?'choose':fresh?'confirmed':'waiting'
 return {registered,primary,verified,fresh,state,others:(Array.isArray(devices)?devices:[]).filter(d=>d&&d.deviceId!==primary?.deviceId)}
}
// An inactive record is hidden by default; only a non-primary, old active record may be revoked.
export function removableWatch(device,contact,now=Date.now()){
 return contact.fresh&&activeWatch(device)&&device.deviceId!==contact.primary?.deviceId&&!device.primary&&age(device.lastSeenAt||device.issuedAt,now)>CONTACT_MS
}
