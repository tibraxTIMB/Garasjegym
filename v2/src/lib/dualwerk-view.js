const states=['running','paused','transition','review','saved','discarded','interrupted','detached']
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
export const dualwerkTerminal=s=>['saved','discarded','interrupted','detached'].includes(s)
export function readDualwerkSession(value){
 if(!value||!Object.hasOwn(value,'session'))throw Error('Invalid relay response')
 if(value.session===null)return null
 const r=value.session,s=r?.snapshot
 if(!r||!s||typeof r.id!=='string'||typeof r.title!=='string'||typeof r.partTitle!=='string'||typeof r.format!=='string'||typeof r.fresh!=='boolean'||(r.roundsRelevant!==undefined&&typeof r.roundsRelevant!=='boolean')||!Number.isFinite(r.ageMs)||r.ageMs<0||typeof r.canDetach!=='boolean'||!states.includes(s.state)||!integer(s.seq,1,2147483647)||!integer(s.revision,1,s.seq)||!integer(s.displaySeconds,0,86400)||!integer(s.rounds,0,10000)||!integer(s.sets,0,60)||!(s.pulse===null||integer(s.pulse,1,254)))throw Error('Invalid relay response')
 return r
}
export function dualwerkPresentation(r,{now,received,failed}){
 const age=r.ageMs+Math.max(0,now-received)
 const fresh=!failed&&r.fresh&&age<=12000&&!dualwerkTerminal(r.snapshot.state)
 return {age,fresh,pulse:fresh?r.snapshot.pulse:null}
}

export function watchTimerLabel(state){
 return state==='linked'?'Klokkeøkt · samkøyrd vising':state==='stale'?'Klokkekontakt ikkje stadfesta':'Mobiløkt · klokka styrer ikkje';
}

const remoteActions=['pause','resume','register'];
export function dualwerkPending(r,request){
 if(!r||dualwerkTerminal(r.snapshot.state))return false;
 if(['pending','delivered'].includes(r.command?.status))return true;
 if(!request||request.sessionId!==r.id)return false;
 if(r.command?.id===request.id)return !['applied','rejected','expired','obsolete','uncertain'].includes(r.command.status);
 // An ambiguous network response must not cause a repeat in the same revision.
 return r.snapshot.revision===request.revision;
}
export function dualwerkActions(r,context){
 if(!r||!dualwerkPresentation(r,context).fresh||dualwerkPending(r,context.request)||!Array.isArray(r.snapshot.allowed))return [];
 const state=r.snapshot.state;
 return remoteActions.filter(a=>r.snapshot.allowed.includes(a)&&(a==='resume'?state==='paused':state==='running'));
}
export function dualwerkCommandBody(r,context,action,id){
 if(!dualwerkActions(r,context).includes(action)||typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return null;
 return {sessionId:r.id,revision:r.snapshot.revision,commandId:id,action};
}
