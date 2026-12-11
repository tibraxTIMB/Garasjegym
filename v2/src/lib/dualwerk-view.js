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
 const age=r.ageMs+Math.max(0,now-received)+transitMs(r)
 const fresh=!failed&&r.fresh&&age<=12000&&!dualwerkTerminal(r.snapshot.state)
 return {age,fresh,pulse:fresh?r.snapshot.pulse:null}
}

// A paired member must choose one owner before creating a separate local session.
export function dualwerkLaunchState({active,sawActive,paired}){
 return active?'active':!sawActive&&paired===true?'choice':'none'
}

// Display-only estimate from the last authenticated watch snapshot.
// Countdown stops at zero rather than guessing the next interval.
export function dualwerkDisplaySeconds(r,{now,received,failed}){
 const s=r.snapshot
 const {age,fresh}=dualwerkPresentation(r,{now,received,failed})
 if(!fresh||s.state!=='running'||!['up','down'].includes(s.direction))return s.displaySeconds
 // RTT bounds the unknown return-path delay. Half is an estimate, not a measurement.
 const seconds=Math.floor(Math.max(0,age-transitMs(r)/2)/1000)
 return s.direction==='down'?Math.max(0,s.displaySeconds-seconds):Math.min(86400,s.displaySeconds+seconds)
}

// Relative monotonic time only: never compare with server Unix timestamps.
// The relay supplies ageMs; this clock measures time since local receipt.
export function dualwerkMonotonicNow(){return globalThis.performance.now()}

const transitMs=r=>Number.isFinite(r?.localTransitMs)&&r.localTransitMs>=0?r.localTransitMs:0
// Use the full request duration as a conservative freshness bound; use half
// for display interpolation. This does not measure one-way latency.
export function dualwerkWithTransit(session,sent,received){
 if(session===null)return null
 if(!Number.isFinite(sent)||!Number.isFinite(received)||received<sent)throw Error('Invalid local relay timing')
 return {...session,localTransitMs:received-sent}
}

// The watch is the sole execution authority. Only fresh, explicitly advertised
// Common pause/resume/finish/next and explicit AMRAP round actions.
export function dualwerkCanRecover(r,timing){
 return !!r&&r.command?.status==='uncertain'&&r.command.recoverable===true&&typeof r.command.id==='string'&&dualwerkPresentation(r,timing).fresh
}
export function dualwerkRecoveryId(r,timing,recovery){
 return dualwerkCanRecover(r,timing)&&recovery?.sessionId===r.id&&recovery?.commandId===r.command.id&&recovery?.revision===r.snapshot.revision?r.command.id:null
}
export function dualwerkControlActions(r,timing,recovery=null){
 if(!r||!dualwerkPresentation(r,timing).fresh||['pending','delivered'].includes(r.command?.status)||r.command?.status==='uncertain'&&!dualwerkRecoveryId(r,timing,recovery)||!Array.isArray(r.snapshot.allowed))return []
 const actions=r.snapshot.state==='running'?(r.roundsRelevant===true?['register','set','pause','finish']:['set','pause','finish']):r.snapshot.state==='paused'?['resume','finish']:r.snapshot.state==='transition'?['next']:[]
 return actions.filter(action=>r.snapshot.allowed.includes(action)&&(action!=='set'||typeof r.snapshot.setTarget==='string'&&typeof r.setExercise==='string'&&r.setExercise.length>0))
}
// Compatibility for the existing pause/resume contract.
export function dualwerkControlAction(r,timing){return dualwerkControlActions(r,timing).find(a=>a==='pause'||a==='resume')||null}
export function dualwerkCommandNotice(r,request){
 if(request&&(!r||r.id!==request.sessionId||r.command?.id!==request.commandId))return 'Ikkje stadfesta. Kontroller klokka før ny handling.'
 return ({pending:'Ventar på klokka',delivered:'Ventar på stadfesting',applied:'Stadfesta på klokka',rejected:'Avvist av klokka',expired:'Førespurnaden gjekk ut',obsolete:'Økta har endra seg',uncertain:'Ikkje stadfesta. Kontroller klokka'})[r?.command?.status]||''
}

// Empty fields are never interpreted as zero; no planned values are pre-confirmed.
export function dualwerkPerformedSet(r,draft){
 if(!r||!draft||draft.sessionId!==r.id||draft.revision!==r.snapshot.revision||draft.key!==r.snapshot.setTarget||!r.snapshot.allowed?.includes('set')||typeof r.setExercise!=='string')return null
 const reps=typeof draft.reps==='string'&&/^\d+$/.test(draft.reps)?Number(draft.reps):NaN
 const kg=typeof draft.kg==='string'&&draft.kg.trim()!==''?Number(draft.kg):NaN
 const quarter=draft.unknown===true?-1:kg*4
 if(!integer(reps,1,2000)||!integer(quarter,-1,4000)||draft.unknown!==true&&quarter<0)return null
 return {key:draft.key,reps,kgQuarter:quarter}
}

// Pairing is not an active workout. Mobile is the default once discovery confirms no active session.
export function dualwerkBlocksLocal({eligible,actor,presence}){
 if(!eligible)return false
 if(!actor||presence?.memberId!==actor)return true
 return !['none','choice'].includes(presence.state)
}

// Optional, device-local and scoped to the signed-in account. No watch pairing is revoked.
const watchAddonKey=actor=>'garasjegym:watch-addon:'+actor
export function watchAddonEnabled(actor,storage){if(!actor)return false;try{return (storage??globalThis.localStorage).getItem(watchAddonKey(actor))==='1'}catch{return false}}
export function saveWatchAddon(actor,enabled,storage){if(!actor||typeof enabled!=='boolean')return false;try{(storage??globalThis.localStorage).setItem(watchAddonKey(actor),enabled?'1':'0');return true}catch{return false}}
// The mobile results flow must stay available without discovering a watch.
export function watchAddonEligible({enabled,manual,retrospective,groupResult,resultEntryOpen}){
 return enabled===true&&!(manual||retrospective||groupResult||resultEntryOpen)
}
