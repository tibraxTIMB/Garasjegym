// DUALWERK relay reference. Only the watch executes actions and records FIT.
// This module is not a production store or a second workout engine.
import {randomUUID} from 'node:crypto';
const fail=(status,message)=>Object.assign(Error(message),{status});
const require=(ok,status,message)=>{if(!ok)throw fail(status,message)};
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;
const uuid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const attempt=x=>typeof x==='string'&&/^\d{1,12}-\d{1,9}$/.test(x);
const terminal=s=>['saved','discarded','interrupted','detached'].includes(s);
const states=['running','paused','transition','review','saved','discarded','interrupted'];
const actions=['pause','resume','register'];
const allowedFor=s=>s==='running'?['pause','register']:s==='paused'?['resume']:[];
const freshMs=12000,commandMs=4000;
function validateSnapshot(s,plan){
 require(s&&Object.getPrototypeOf(s)===Object.prototype,400,'Invalid snapshot');
 require(Object.keys(s).every(k=>['seq','revision','capturedAtEpoch','state','partIndex','phaseKey','elapsedMs','displaySeconds','direction','rounds','sets','pulse','allowed'].includes(k)),400,'Unknown snapshot field');
 require(integer(s.seq,1,2147483647)&&integer(s.revision,1,s.seq)&&states.includes(s.state),400,'Invalid snapshot identity');
 require(s.capturedAtEpoch===undefined||integer(s.capturedAtEpoch,946684800,2147483647),400,'Invalid capture time');
 require(integer(s.partIndex,0,plan.parts.length-1)&&typeof s.phaseKey==='string'&&/^[a-zA-Z0-9:_-]{1,64}$/.test(s.phaseKey),400,'Invalid phase');
 require(integer(s.elapsedMs,0,86400000)&&integer(s.displaySeconds,0,86400)&&['up','down','hold'].includes(s.direction),400,'Invalid timer');
 require(integer(s.rounds,0,10000)&&integer(s.sets,0,60)&&(s.pulse===null||integer(s.pulse,1,254)),400,'Invalid metrics');
 require(Array.isArray(s.allowed)&&new Set(s.allowed).size===s.allowed.length&&s.allowed.every(a=>allowedFor(s.state).includes(a)),400,'Invalid controls');
 require(s.state==='running'||s.direction==='hold',400,'Inactive timer must hold');
 return {...s,allowed:[...s.allowed]};
}
const guard=s=>JSON.stringify([s.state,s.partIndex,s.phaseKey,s.rounds,s.sets,s.allowed]);
const canonical=s=>JSON.stringify([s.seq,s.revision,s.capturedAtEpoch??null,s.state,s.partIndex,s.phaseKey,s.elapsedMs,s.displaySeconds,s.direction,s.rounds,s.sets,s.pulse,s.allowed]);
const exact=(a,b)=>canonical(a)===canonical(b);
const descriptor=p=>({title:String(p.title).slice(0,120),format:String(p.format).slice(0,40),roundsRelevant:p.warm!==true&&(p.mode===0||p.mode===4&&integer(p.roundGoal,1,10000))});
export function createDualwerk({store,clock=Date.now,enabled=false}){
 require(store&&typeof store.mutate==='function',500,'Atomic relay store required');
 const on=()=>require(enabled===true,503,'Samkøyrd trening ikkje aktivert');
 function prune(row,now){
  if(row?.command?.status==='pending'&&now>=row.command.expiresAt)row.command.status='expired';
  return row;
 }
 function view(row,now){
  if(!row)return {session:null};
  const captured=row.snapshot.capturedAtEpoch==null?row.receivedAt:row.snapshot.capturedAtEpoch*1000;
  const age=Math.max(0,now-row.receivedAt,now-captured),fresh=age<=freshMs&&captured<=now+5000&&!terminal(row.snapshot.state);
  const {snapshot,command}=row;
  return {session:{id:row.id,deviceId:row.deviceId,attemptId:row.attemptId,planId:row.planId,title:row.title,partTitle:row.parts[snapshot.partIndex].title,format:row.parts[snapshot.partIndex].format,roundsRelevant:row.parts[snapshot.partIndex].roundsRelevant===true,snapshot:{...snapshot,pulse:fresh?snapshot.pulse:null,allowed:fresh?snapshot.allowed:[]},fresh,ageMs:age,canDetach:!terminal(snapshot.state)&&now-row.receivedAt>=120000,command:command?{id:command.id,action:command.action,status:command.status,revision:command.revision}:null}};
 }
 function owned(row,d,b){require(row&&row.deviceId===d.id&&row.attemptId===b.attemptId&&row.planId===b.planId,409,'Active session mismatch')}
 return {
  // d and member are trusted authenticated identities supplied by bridge, never body fields.
  publish(d,body,plan){
   on();require(uuid(d.id)&&attempt(body?.attemptId)&&typeof body.planId==='string'&&/^[a-f0-9]{32}$/.test(body.planId)&&plan?.planId===body.planId&&Array.isArray(plan.parts)&&plan.parts.length>0,400,'Invalid issued plan or attempt');
   const s=validateSnapshot(body.snapshot,plan),now=clock();
   return store.mutate(d.memberId,row=>{
    row=prune(row,now);
    if(!row||terminal(row.snapshot.state)&&(row.attemptId!==body.attemptId||row.deviceId!==d.id)){
     require(!terminal(s.state),409,'Cannot open terminal session');
     require(s.seq===1&&s.revision===1,409,'Initial snapshot required');
     require(s.capturedAtEpoch==null||Math.abs(s.capturedAtEpoch*1000-now)<=freshMs,409,'Initial snapshot stale');
     require(!row||(row.priorAttempts||[]).length<4096&&!(row.priorAttempts||[]).includes(d.id+':'+body.attemptId),409,'Old attempt or audit capacity reached');
     row={id:randomUUID(),deviceId:d.id,attemptId:body.attemptId,planId:body.planId,title:String(plan.title).slice(0,120),parts:plan.parts.map(descriptor),snapshot:s,receivedAt:now,command:null,usedCommands:[],priorAttempts:row?[...(row.priorAttempts||[]),row.deviceId+':'+row.attemptId]:[]};
    }else{
     owned(row,d,body);require(s.seq>=row.snapshot.seq&&s.revision>=row.snapshot.revision,409,'Old snapshot');
     if(s.seq===row.snapshot.seq){require(exact(s,row.snapshot),409,'Snapshot conflict');return {row,value:view(row,now)}}
     require(!terminal(row.snapshot.state),409,'Session ended');
     require(s.revision>row.snapshot.revision||guard(s)===guard(row.snapshot),409,'Revision required for action state');
     require(s.elapsedMs>=row.snapshot.elapsedMs||s.partIndex>row.snapshot.partIndex,409,'Elapsed time reversed');
     require(s.partIndex>=row.snapshot.partIndex,409,'Part reversed');
     row.snapshot=s;row.receivedAt=now;
     if(row.command?.status==='pending'&&s.revision!==row.command.revision)row.command.status='obsolete';
     if(row.command?.status==='delivered'&&s.revision!==row.command.revision)row.command.status='uncertain';
    }
    return {row,value:view(row,now)};
   },d);
  },
  status(member){on();const now=clock();return store.mutate(member,row=>{row=prune(row,now);return {row,value:view(row,now)}})},
  close(d,b,plan){
   on();require(uuid(d.id)&&attempt(b?.attemptId)&&plan?.planId===b.planId,400,'Invalid close identity');
   const final=validateSnapshot(b.snapshot,plan);
   require(['saved','discarded','interrupted'].includes(final.state),400,'Invalid close outcome');
   const now=clock(),key=d.id+':'+b.attemptId;
   return store.mutate(d.memberId,row=>{
    const ack={closed:true,attemptId:b.attemptId,deviceId:d.id,planId:b.planId};
    if(row&&row.deviceId===d.id&&row.attemptId===b.attemptId&&row.planId===b.planId){
     if(terminal(row.snapshot.state))return {row,value:ack};
     // On reboot the watch may no longer know the last accepted sequence.
     // Keep the final recorded values and advance the relay sequence atomically.
     const seq=row.snapshot.seq+1;
     require(seq<=2147483647,409,'Invalid final sequence');
     // A reboot marker can predate the last received heartbeat. It proves only
     // interruption of this mirror, not final duration, sets or FIT status.
     if(final.state==='interrupted'){
      row.snapshot={...row.snapshot,seq,revision:seq,state:'interrupted',pulse:null,allowed:[],direction:'hold'};
     }else{
      require(final.partIndex>=row.snapshot.partIndex&&final.elapsedMs>=row.snapshot.elapsedMs,409,'Invalid final snapshot');
      row.snapshot={...final,seq,revision:seq,pulse:null,allowed:[],direction:'hold'};
     }
     row.receivedAt=now;
     if(row.command&&['pending','delivered'].includes(row.command.status))row.command.status='uncertain';
     return {row,value:ack};
    }
    if(!row){
     row={id:randomUUID(),deviceId:d.id,attemptId:b.attemptId,planId:b.planId,title:String(plan.title).slice(0,120),parts:plan.parts.map(descriptor),snapshot:{...final,seq:1,revision:1,pulse:null,allowed:[]},receivedAt:now,command:null,usedCommands:[],priorAttempts:[]};
     return {row,value:ack};
    }
    // A late closure from the same owner must never terminate a newer workout.
    // Keep a bounded tombstone on the current row, preventing delayed seq=1 replay.
    if((row.priorAttempts||[]).includes(key))return {row,value:ack};
    require((row.priorAttempts||[]).length<4096,409,'Closure audit capacity reached');
    require(row.deviceId===d.id,409,'Different active watch; closure deferred');
    row.priorAttempts=[...(row.priorAttempts||[]),key];return {row,value:ack};
   },d);
  },
  detach(member,b){
   on();require(uuid(b?.sessionId)&&integer(b.revision,1,2147483647)&&b.confirmed===true,400,'Confirm removal of stale display');
   const now=clock();
   return store.mutate(member,row=>{
    require(row&&row.id===b.sessionId,404,'Session unavailable');
    if(row.snapshot.state==='detached')return {row,value:view(row,now)};
    require(!terminal(row.snapshot.state)&&row.snapshot.revision===b.revision&&now-row.receivedAt>=120000,409,'Watch display changed or still in contact');
    // Not a workout result. Preserve all existing metrics and don't touch FIT/GG.
    row.snapshot={...row.snapshot,state:'detached',direction:'hold',pulse:null,allowed:[]};
    if(row.command&&['pending','delivered'].includes(row.command.status))row.command.status='uncertain';
    return {row,value:view(row,now)};
   });
  },
  queue(member,b){
   on();require(uuid(b?.sessionId)&&uuid(b?.commandId)&&integer(b.revision,1,2147483647)&&actions.includes(b.action),400,'Invalid command');
   const now=clock();
   return store.mutate(member,row=>{
    row=prune(row,now);require(row&&row.id===b.sessionId,404,'Session unavailable');
    if(row.command?.id===b.commandId){require(row.command.action===b.action&&row.command.revision===b.revision,409,'Command identity conflict');return {row,value:view(row,now)}}
    require(view(row,now).session.fresh,409,'Watch contact is stale');
    require(row.snapshot.revision===b.revision&&row.snapshot.allowed.includes(b.action),409,'Action no longer available');
    require(!row.command||!['pending','delivered'].includes(row.command.status),409,'Wait for watch acknowledgement');
    require(!(row.usedCommands||[]).includes(b.commandId),409,'Command already used');
    require((row.usedCommands||[]).length<1024,409,'Command audit capacity reached');
    row.usedCommands=[...(row.usedCommands||[]),b.commandId];
    // Persist delivered ID history separately; never apply a mobile command on this server.
    row.command={id:b.commandId,action:b.action,revision:b.revision,phaseKey:row.snapshot.phaseKey,status:'pending',expiresAt:now+commandMs};
    return {row,value:view(row,now)};
   });
  },
  // Delivery is at most once. An ambiguous/lost acknowledgement must not be retried automatically.
  take(d,b){
   on();const now=clock();
   return store.mutate(d.memberId,row=>{
    row=prune(row,now);owned(row,d,b);const c=row.command;
    if(!c||c.status!=='pending')return {row,value:{command:null}};
    if(c.revision!==row.snapshot.revision||c.phaseKey!==row.snapshot.phaseKey||!view(row,now).session.fresh){c.status='obsolete';return {row,value:{command:null}}}
    c.status='delivered';return {row,value:{command:{id:c.id,action:c.action,revision:c.revision,phaseKey:c.phaseKey,validForMs:c.expiresAt-now}}};
   },d);
  },
  acknowledge(d,b,plan){
   on();require(uuid(b?.commandId)&&['applied','rejected'].includes(b.outcome),400,'Invalid acknowledgement');
   const s=validateSnapshot(b.snapshot,plan),now=clock();
   return store.mutate(d.memberId,row=>{
    owned(row,d,b);const c=row.command;
    require(c&&c.id===b.commandId,409,'Unknown command');
    if(c.status===b.outcome){require(exact(row.snapshot,s),409,'Conflicting acknowledgement');return {row,value:view(row,now)}}
    require(c.status==='delivered'&&s.seq>row.snapshot.seq&&s.revision>=row.snapshot.revision,409,'Stale acknowledgement');
    require(!terminal(row.snapshot.state)&&s.partIndex>=row.snapshot.partIndex&&(s.elapsedMs>=row.snapshot.elapsedMs||s.partIndex>row.snapshot.partIndex),409,'Invalid acknowledgement state');
    if(b.outcome==='applied'){
     require(s.revision>c.revision,409,'Applied action needs new revision');
     require(c.action==='pause'?s.state==='paused':c.action==='resume'?s.state==='running':s.rounds>row.snapshot.rounds||s.sets>row.snapshot.sets,409,'Applied action lacks result');
    }
    require(s.revision>row.snapshot.revision||guard(s)===guard(row.snapshot),409,'Revision required');
    row.snapshot=s;row.receivedAt=now;c.status=b.outcome;
    return {row,value:view(row,now)};
   },d);
  }
 };
}
