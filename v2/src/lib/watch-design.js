// Validate a design response before displaying it or allowing a new write.
const revision=n=>Number.isSafeInteger(n)&&n>=0&&n<=2147483646
export function readWatchDesign(r,defaults){
 if(!r||!revision(r.revision)||!Array.isArray(r.devices))throw Error('Ugyldig svar frå klokketenesta.')
 const d=r.design??{}
 if(typeof d!=='object'||Array.isArray(d)||Object.keys(d).some(k=>!Object.hasOwn(defaults,k)))throw Error('Ugyldig klokkedesign.')
 for(const [k,v] of Object.entries(d)){
  const ok=k==='accent'?['orange','blue','white','red'].includes(v):k==='pageProfile'?['local','focus','performance','complete'].includes(v):typeof v==='boolean'
  if(!ok)throw Error('Ugyldig klokkedesign.')
 }
 const ids=new Set()
 for(const x of r.devices){
  if(!x||typeof x.deviceId!=='string'||!x.deviceId||ids.has(x.deviceId)||!revision(x.targetRevision)||!revision(x.appliedRevision))throw Error('Ugyldig klokkestatus.')
  ids.add(x.deviceId)
 }
 return {revision:r.revision,design:{...defaults,...d,...(d.accent==='red'?{accent:'orange'}:{})},devices:r.devices}
}
export function watchDesignScope(devices,device){return device?devices.filter(d=>d.deviceId===device):devices}
