import {prepareNativeWatchPlan} from '../nativwerk/watch-plan-fit.mjs';
// BRÜCKE: authenticated transport core, not a deployed endpoint.
// The supplied store must be transactional/durable and the repository must use
// verified user-scoped authorization (RLS) for every query and atomic save.
import {randomBytes,randomInt,randomUUID,createHash} from 'node:crypto';
import {compileWatchPlan,makeWatchPayload} from './minimalwerk.mjs';
import {watchGhostSignature} from './ghost.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const secret=()=>randomBytes(32).toString('base64url');
// An app-scoped identifier is metadata only. Never use it as a bearer credential.
const physicalHash=v=>typeof v==='string'&&/^[A-Za-z0-9]{8,128}$/.test(v)?hash('gg-watch-identity-v1:'+v):null;
const deviceUuid=v=>typeof v==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const fail=(status,message)=>Object.assign(new Error(message),{status});
const uuidFrom=s=>{const h=hash(s).slice(0,32).split('');h[12]='5';h[16]=((parseInt(h[16],16)&3)|8).toString(16);const x=h.join('');return x.slice(0,8)+'-'+x.slice(8,12)+'-'+x.slice(12,16)+'-'+x.slice(16,20)+'-'+x.slice(20);};
export function createBridge({repository,store,clock=Date.now,saveEnabled=true,dualwerk=null,nativeReceiptEnabled=false,controlEnabled=false,shortPairingEnabled=false}){
 if(!repository||!store)throw Error('Explicit scoped repository and durable store required');
 const designKeys=['accent','largeTimer','ring','showPulse','showNext'];
 const optionalDesign={showGraph:true,highContrast:false,pageProfile:'local'};
 function validateDesign(v){if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).some(k=>!designKeys.includes(k)&&!Object.hasOwn(optionalDesign,k))||!['orange','blue','white','red'].includes(v.accent)||designKeys.slice(1).some(k=>typeof v[k]!=='boolean')||Object.keys(optionalDesign).some(k=>Object.hasOwn(v,k)&&(k==='pageProfile'?!['local','focus','performance','complete'].includes(v[k]):typeof v[k]!=='boolean')))throw fail(400,'Invalid design');return {...optionalDesign,...Object.fromEntries(Object.entries(v))};}
 async function memberDesign(session,body,write){const m=await memberAuth(session);if(typeof repository.memberDesign!=='function')throw fail(503,'Design unavailable');const target=body?.deviceId??null;if(target!==null&&(typeof target!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(target)))throw fail(400,'Invalid device');if(!write)return repository.memberDesign(m.id,null,null,target);if(!Number.isSafeInteger(body?.expectedRevision)||body.expectedRevision<0||body.expectedRevision>2147483646)throw fail(400,'Invalid revision');return repository.memberDesign(m.id,validateDesign(body.design),body.expectedRevision,target);}
 async function watchDesign(token,body){const d=await auth(token);if(typeof repository.watchDesign!=='function')throw fail(503,'Design unavailable');const ack=body?.appliedRevision??0;if(!Number.isSafeInteger(ack)||ack<0||ack>2147483646)throw fail(400,'Invalid revision');return repository.watchDesign(d,ack);}
 async function memberAuth(verifiedSession){
   const member=await repository.verifyMember(verifiedSession);
   if(!member?.id||member.active!==true||!(await repository.isActiveMember(member.id)))throw fail(403,'Active membership required');
   return member;
 }
 async function enroll(verifiedSession){
   const member=await memberAuth(verifiedSession);
   const code=secret();
   await store.issuePair(hash(code),{memberId:member.id,expires:clock()+600000});
   return {code,expiresInSeconds:600};
 }
 async function pair(code){
   if(typeof code!=='string'||code.length!==43)throw fail(401,'Invalid pairing code');
   const token=secret(),deviceId=randomUUID();
   // consumePair must atomically check expiry, remove code and insert device.
   const device=await store.consumePair(hash(code),{id:deviceId,tokenHash:hash(token),now:clock(),expires:clock()+90*86400000});
   if(!device)throw fail(401,'Expired or used pairing code');
   return {deviceId,token,expiresInSeconds:90*86400,saveEnabled:saveEnabled===true};
 }
 // Watch-initiated pairing: the displayed code is never a device credential.
 async function pairStart(body){
   if(typeof store.startChallenge!=='function')throw fail(503,'Watch pairing unavailable');
   const pollToken=secret(),deviceId=randomUUID();
   if(shortPairingEnabled&&body?.codeFormat==='digits6'&&typeof store.startShortChallenge==='function'&&typeof store.claimShortChallenge==='function'){
     const code=String(randomInt(0,1000000)).padStart(6,'0');
     if(!await store.startShortChallenge(hash(pollToken),hash('gg-short-v1:'+code),deviceId,physicalHash(body?.physicalId)))throw fail(429,'Pairing busy; try later');
     return {code,pollToken,expiresInSeconds:300};
   }
   const code=randomBytes(6).toString('hex').toUpperCase();
   if(!await store.startChallenge(hash(pollToken),hash(code),deviceId,physicalHash(body?.physicalId)))throw fail(429,'Pairing busy; try later');
   return {code,pollToken,expiresInSeconds:600};
 }
 async function pairPoll(pollToken){
   if(typeof pollToken!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(pollToken))throw fail(401,'Invalid pairing credential');
   const d=await store.findDevice(hash(pollToken));
   if(d){
     if(d.revoked||d.expires<=clock()||!(await repository.isActiveMember(d.memberId)))throw fail(403,'Device unavailable');
     return {deviceId:d.id,token:pollToken,expiresInSeconds:Math.max(0,Math.floor((d.expires-clock())/1000)),saveEnabled:saveEnabled===true};
   }
   if(typeof store.challengePending!=='function'||!await store.challengePending(hash(pollToken)))throw fail(404,'Pairing expired');
   return {pending:true};
 }
 async function claimCode(session,code,replacement=null){
   const member=await memberAuth(session);
   if(typeof code!=='string')throw fail(400,'Invalid pairing code');
   code=code.replace(/[ -]/g,'').toUpperCase();
   const short=/^[0-9]{6}$/.test(code);
   if(!(short&&shortPairingEnabled)&&!/^[A-F0-9]{12}$/.test(code))throw fail(400,'Invalid pairing code');
   if(replacement!==null&&!deviceUuid(replacement))throw fail(400,'Invalid existing device');
   if(short){
     if(typeof store.claimShortChallenge!=='function'||!await store.claimShortChallenge(hash('gg-short-v1:'+code),member.id,replacement))throw fail(404,'Pairing unavailable, expired or already used');
   }else if(typeof store.claimChallenge!=='function'||!await store.claimChallenge(hash(code),member.id,replacement))throw fail(404,'Pairing expired or already used');
   return {claimed:true};
 }
 async function auth(token){
   if(typeof token!=='string'||token.length!==43)throw fail(401,'Pairing required');
   const device=await store.findDevice(hash(token));
   if(!device||device.revoked||device.expires<=clock()||!(await repository.isActiveMember(device.memberId)))throw fail(403,'Device unavailable');
   // Renew only a valid device identity after authenticated contact.
   const now=clock();
   if(typeof store.touchDevice==='function'&&(!Number.isSafeInteger(device.lastSeen)||now-device.lastSeen>=60000||device.expires-now<30*86400000)){
     let touched;
     try{touched=await store.touchDevice(hash(token),device.id,device.memberId);}catch{/* Do not block existing workout transport on telemetry outage. */}
     if(touched===false)throw fail(403,'Device unavailable');
   }
   return device;
 }
 async function identify(d,physicalId){
   const ph=physicalHash(physicalId);
   if(ph&&typeof store.identifyDevice==='function'){
     try{return await store.identifyDevice(d,ph)===true;}catch{return false;}
   }
   return false;
 }
 async function plans(token,{day,level='rx',variant='common',offset=0,revision=null,favorites=null,inbox=false,physicalId=null,sharedBuyInV1=false}={}){
   const d=await auth(token);
   await identify(d,physicalId);
   if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00:00Z'))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day)throw fail(400,'Invalid day');
   if(favorites!==null&&(!Array.isArray(favorites)||favorites.length>24||favorites.some(x=>typeof x!=='string'||!/^[0-9a-fA-F-]{36}$/.test(x))))throw fail(400,'Invalid favorites');
   const entries=await repository.listOwnAvailableWods(d.memberId,day,d);
   const delivery=inbox===true&&favorites===null&&typeof repository.inbox==='function'?await repository.inbox(d):null;
   const allowed=favorites===null?null:new Set(favorites);
   if(!Number.isInteger(offset)||offset<0||offset>10000)throw fail(400,'Invalid offset');
   const available=[],unsupported=[];let scanned=offset;
   const priority={daily:0,assigned:1,upcoming:2,library:3};
   // Collapse identical catalogue entries; distinct assignments and schedules stay distinct.
   const unique=new Map();for(const row of entries){if(allowed&&!allowed.has(row.wod?.id))continue;const key=JSON.stringify([row.kind,row.wod?.id,row.assignmentId??null,row.scheduledDate??null,row.scheduledTime??null]);if(!unique.has(key))unique.set(key,row);}
   const ordered=[...unique.values()].sort((a,b)=>(priority[a.kind]??9)-(priority[b.kind]??9)||String(a.scheduledDate??'').localeCompare(String(b.scheduledDate??''))||String(a.wod?.id??'').localeCompare(String(b.wod?.id??''))||String(a.assignmentId??'').localeCompare(String(b.assignmentId??''))||String(a.scheduledTime??'').localeCompare(String(b.scheduledTime??'')));
   // Preserve the existing assignment kind and authorization; promote one matching entry.
   if(delivery){const i=ordered.findIndex(row=>row.wod?.id===delivery.wodId);if(i>=0){ordered.unshift(ordered.splice(i,1)[0]);}}
   const catalogueRevision=hash(JSON.stringify([day,level,variant,sharedBuyInV1===true,delivery?.deliveryId??null,ordered.map(row=>[row.kind,row.wod?.id,row.assignmentId??null,row.scheduledDate??null,row.scheduledTime??null])])).slice(0,32);
   if(offset>0&&revision!==null&&revision!==catalogueRevision)throw fail(409,'Catalogue changed; refresh first page');
   for(const row of ordered.slice(offset,offset+30)){
     if(available.length>=4)break;
     scanned++;
     try{
       if(!['daily','assigned','upcoming','library'].includes(row.kind))continue;
       // Assignment completion is separate from result save and requires the real GG PT flow.
       const plan=compileWatchPlan(row.wod,{level,variant,previousLogs:row.ownPreviousLogs||[],sharedBuyInV1:sharedBuyInV1===true&&['daily','library'].includes(row.kind)});
       plan.ghostSignature=plan.sharedCapSeconds?null:watchGhostSignature(plan);plan.kind=row.kind;plan.assignmentId=row.assignmentId??null;plan.scheduledDate=typeof row.scheduledDate==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(row.scheduledDate)?row.scheduledDate:null;plan.scheduledTime=typeof row.scheduledTime==='string'&&/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(row.scheduledTime)?row.scheduledTime:null;plan.planId=hash(JSON.stringify([d.id,plan])).slice(0,32);
       const {engine,...wire}=plan;
       if(delivery&&row===ordered[0]&&row.wod?.id===delivery.wodId){wire.sent=true;wire.deliveryId=delivery.deliveryId;}
       const bytes=value=>new TextEncoder().encode(JSON.stringify(value)).length;
       if(bytes(wire)>12000)throw Error('Plan too large for watch cache');
       if(bytes([...available,wire])>24000){scanned--;break;}
       await store.putPlan(d.id,plan.planId,plan);available.push(wire);
     }catch(e){unsupported.push({kind:row.kind,title:String(row.wod?.name||'WOD').slice(0,120),reason:e.message});}
   }
   return {plans:available,unsupported,hasMore:scanned<ordered.length,nextOffset:scanned<ordered.length?scanned:null,offset,revision:catalogueRevision};
 }
 async function memberSend(session,wodId){
   const m=await memberAuth(session);
   if(typeof wodId!=='string'||!/^[0-9a-f-]{36}$/i.test(wodId))throw fail(400,'Invalid WOD');
   if(typeof repository.previewSend!=='function')throw fail(503,'Watch inbox unavailable');
   const wod=await repository.previewSend(m.id,wodId);
   if(!wod)throw fail(404,'WOD unavailable for your watch');
   try{compileWatchPlan(wod,{level:'rx',variant:'common'});}catch{throw fail(422,'WOD not supported by watch');}
   const result=await repository.sendWod(m.id,wodId,randomUUID());
   if(!result)throw fail(404,'WOD unavailable for your watch');
   if(!result.queued)throw fail(409,'Pair a watch first');
   return result;
 }
 async function history(token,offset=0){
   const d=await auth(token);
   if(!Number.isInteger(offset)||offset<0||offset>10000)throw fail(400,'Invalid history offset');
   if(typeof repository.history!=='function')throw fail(503,'History unavailable');
   return repository.history(d,offset);
 }
 async function received(token,deliveryId){
   const d=await auth(token);
   if(typeof deliveryId!=='string'||!/^[0-9a-f-]{36}$/i.test(deliveryId))throw fail(400,'Invalid delivery');
   if(typeof repository.received!=='function')throw fail(503,'Inbox unavailable');
   return {received:await repository.received(d,deliveryId)===true};
 }
 async function nativeReceipt(token,body){
   const d=await auth(token);
   if(nativeReceiptEnabled!==true||typeof store.recordNativeLaunch!=='function')throw fail(503,'Native receipt sync unavailable');
   const p=body?.planId,t=body?.launchEpoch,day=body?.workoutDate,attempt=body?.attemptId;
   if(typeof p!=='string'||!/^[a-f0-9]{32}$/.test(p)||!Number.isInteger(t)||t<946684800||t>4102444800||t*1000>clock()+60000||t*1000<clock()-30*86400000||typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!Number.isFinite(Date.parse(day+'T00:00:00Z'))||new Date(day+'T00:00:00Z').toISOString().slice(0,10)!==day||Math.abs(Date.parse(day+'T00:00:00Z')-t*1000)>2*86400000||attempt!==p+'-'+t||body.deviceId!==d.id||body.version!==1||body.state!=='launch-intent'||body.workoutName!=='GG '+p.slice(0,12)||!Number.isInteger(body.restSeconds)||body.restSeconds<0||body.restSeconds>1800)throw fail(400,'Invalid launch intention');
   const plan=await store.getPlan(d.id,p);
   if(!plan||plan.planId!==p||prepareNativeWatchPlan(plan,{createdFit:t-631065600,restSeconds:body.restSeconds}).status!=='native-preview-ready')throw fail(409,'Unknown or unsupported issued plan');
   // Owner is derived from authenticated device, not request. Immutable snapshot
   // allows reconciliation even if the daily WOD is later changed.
   const receipt={version:1,state:'launch-intent',ownerId:d.memberId,deviceId:d.id,planId:p,attemptId:attempt,launchEpoch:t,workoutDate:day,restSeconds:body.restSeconds,workoutName:body.workoutName,plan};
   const digest=hash(JSON.stringify(receipt));
   const saved=await store.recordNativeLaunch(d.id,attempt,digest,receipt,d);
   if(!saved)throw fail(409,'Launch intention conflict');
   return {received:true,attemptId:attempt,deviceId:d.id};
 }
 async function save(token,result){
   const d=await auth(token);
   if(saveEnabled!==true)throw fail(503,'Result sync disabled; keep local result');
   if(!result||typeof result.attemptId!=='string'||!/^\d{1,12}-\d{1,9}$/.test(result.attemptId))throw fail(400,'Invalid attempt identity');
   const plan=await store.getPlan(d.id,result.planId);
   if(!plan)throw fail(409,'Unknown issued plan');
   const saveToken=uuidFrom(d.id+':'+result.attemptId);
   const payload=makeWatchPayload(plan,result,{saveToken,workoutDate:result.workoutDate});
   const digest=hash(JSON.stringify(payload));
   // claimAttempt atomically rejects conflicting reuse and permits same-payload retry.
   const claim=await store.claimAttempt(d.id,result.attemptId,digest);
   if(!claim)throw fail(409,'Attempt payload changed');
   if(claim.logId)return {logId:claim.logId,attemptId:result.attemptId};
   const logId=await repository.saveOwnWorkoutAtomic(d.memberId,payload,{assignmentId:['assigned','upcoming'].includes(plan.kind)&&payload.result_data.completed?plan.assignmentId:null,device:d,planId:plan.planId,attemptId:result.attemptId,digest});
   if(!logId)throw fail(503,'GG save not acknowledged');
   await store.ackAttempt(d.id,result.attemptId,digest,logId);
   return {logId,attemptId:result.attemptId};
 }
 // Member-side controls do not require the lost watch's device token.
 async function memberDevices(verifiedSession){
   const m=await memberAuth(verifiedSession);
   if(typeof store.listMemberDevices!=='function')throw fail(503,'Device management unavailable');
   const rows=await store.listMemberDevices(m.id);
   return {devices:rows.map(d=>({deviceId:d.id,issuedAt:d.now,lastSeenAt:Number.isSafeInteger(d.lastSeen)?d.lastSeen:null,expiresAt:d.expires,revoked:d.revoked===true,expired:d.expires<=clock(),name:typeof d.name==='string'?d.name:null,primary:d.primary===true,recognized:typeof d.physicalHash==='string'}))};
 }
 async function memberIdentity(session,body,primary){
   const m=await memberAuth(session);
   if(!deviceUuid(body?.deviceId))throw fail(400,'Invalid device');
   const name=primary?null:typeof body?.name==='string'?body.name.trim():null;
   if(!primary&&(!name||[...name].length>40||/[\u0000-\u001f\u007f]/.test(name)))throw fail(400,'Invalid watch name');
   if(typeof store.setMemberIdentity!=='function')throw fail(503,'Identity unavailable');
   if(!await store.setMemberIdentity(m.id,body.deviceId,primary?'primary':'rename',name))throw fail(404,'Device unavailable');
   return {updated:true};
 }
 async function memberRevoke(verifiedSession,deviceId){
   const m=await memberAuth(verifiedSession);
   if(typeof deviceId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(deviceId))throw fail(400,'Invalid device identity');
   if(typeof store.revokeMemberDevice!=='function')throw fail(503,'Device management unavailable');
   if(!(await store.revokeMemberDevice(m.id,deviceId)))throw fail(404,'Device unavailable');
   return {revoked:true,deviceId};
 }
 // DUALWERK read-only by default. Explicit opt-in pause/resume only; watch is authoritative.
 async function memberDualwerk(session,body,action){
   const m=await memberAuth(session);if(!dualwerk)throw fail(503,'Samkøyrd trening ikkje aktivert');
   if(action==='dualStatus')return dualwerk.status(m.id);
   if(action==='dualDetach')return dualwerk.detach(m.id,body);
   if(controlEnabled===true&&action==='dualCommand'&&['pause','resume','register','finish','next','set'].includes(body?.action))return dualwerk.queue(m.id,body);
   throw fail(403,'Fjernstyring ikkje aktivert');
 }
 async function watchDualwerk(token,body,action){
   const d=await auth(token);if(!dualwerk)throw fail(503,'Samkøyrd trening ikkje aktivert');
   if(action!=='dualPublish'&&action!=='dualClose'&&!(controlEnabled===true&&action==='dualAck'))throw fail(403,'Fjernstyring ikkje aktivert');
   const plan=await store.getPlan(d.id,body?.planId);if(!plan)throw fail(409,'Unknown issued plan');
   if(!Array.isArray(body?.snapshot?.allowed)||body.snapshot.allowed.some(a=>controlEnabled!==true||!['pause','resume','register','finish','next','set'].includes(a)))throw fail(403,'Fjernstyring ikkje aktivert');
   if(body.snapshot.allowed.includes('register')&&(plan.parts[body.snapshot.partIndex]?.mode!==0||plan.parts[body.snapshot.partIndex]?.warm===true))throw fail(403,'Round confirmation requires AMRAP');
   if(action==='dualAck')return dualwerk.acknowledge(d,body,plan);
   if(action==='dualClose')return dualwerk.close(d,body,plan);
   const result=await dualwerk.publish(d,body,plan);
   if(controlEnabled===true&&result?.session?.fresh&&body.snapshot.allowed.length){
     const {command}=await dualwerk.take(d,body);
     if(command&&['pause','resume','register','finish','next','set'].includes(command.action))result.session.delivery=command;
   }
   return result;
 }
 async function handle({action,token,body}){
   switch(action){
     case 'pair':return pair(body?.code);
     case 'pairStart':return pairStart(body);
     case 'pairPoll':return pairPoll(body?.pollToken);
     case 'status':{const d=await auth(token);const identitySupplied=physicalHash(body?.physicalId)!==null;const recognized=identitySupplied?await identify(d,body.physicalId):false;return {authenticated:true,deviceId:d.id,saveEnabled:saveEnabled===true,...(identitySupplied?{recognized}:{})};}
     case 'dualPublish':case 'dualClose':case 'dualTake':case 'dualAck':return watchDualwerk(token,body,action);
     case 'design':return watchDesign(token,body);
     case 'plans':return plans(token,body);
     case 'history':return history(token,body?.offset??0);
     case 'received':return received(token,body?.deliveryId);
     case 'nativeReceipt':return nativeReceipt(token,body);
     case 'save':return save(token,body);
     case 'revoke':{const d=await auth(token);if(typeof store.revoke!=='function')throw fail(503,'Revocation unavailable');await store.revoke(d.tokenHash);return {revoked:true};}
     default:throw fail(404,'Unknown action');
   }
 }
 return {enroll,pair,plans,save,handle,memberDevices,memberRevoke,claimCode,memberSend,memberDesign,memberIdentity,memberDualwerk};
}

// Bound incoming bytes before parsing; Content-Length is only an early hint.
async function boundedJson(req,limit=65536){
 const declared=req.headers.get('Content-Length');
 if(declared!==null&&Number(declared)>limit)throw fail(413,'Payload too large');
 if(!req.body)throw fail(400,'Missing body');
 const reader=req.body.getReader(),chunks=[];let length=0;
 try{
   while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;
     if(length>limit){await reader.cancel();throw fail(413,'Payload too large');}chunks.push(value);}
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 const data=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(!data||typeof data!=='object'||Array.isArray(data)||typeof data.action!=='string')throw fail(400,'Invalid request');
 return data;
}
export function createHttpHandler(bridge){
 return async req=>{
   const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
   if(req.method!=='POST')return json(405,{error:'POST required'});
   try{
     const body=await boundedJson(req),auth=req.headers.get('Authorization')||'';
     const token=auth.startsWith('Bearer ')?auth.slice(7):null;
     return json(200,await bridge.handle({action:body.action,token,body:body.body}));
   }catch(e){return json(e.status||400,{error:e.status?e.message:'Request rejected'});}
 };
}

// Separate authenticated member endpoint for the GG web UI. No watch credential accepted
// unless the supplied repository incorrectly validates it as a real active member session.
export function createMemberHttpHandler(bridge){
 return async req=>{
   const json=(status,data)=>new Response(JSON.stringify(data),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
   if(req.method!=='POST')return json(405,{error:'POST required'});
   try{
     const auth=req.headers.get('Authorization')||'';
     if(!auth.startsWith('Bearer ')||auth.length<=7||auth.length>8192)return json(401,{error:'Member session required'});
     const body=await boundedJson(req,8192),session=auth.slice(7);
     if(body.action==='designGet'||body.action==='designSet')return json(200,await bridge.memberDesign(session,body.body,body.action==='designSet'));
     if(['dualStatus','dualDetach','dualCommand'].includes(body.action))return json(200,await bridge.memberDualwerk(session,body.body,body.action));
     if(body.action==='sendWod')return json(200,await bridge.memberSend(session,body.body?.wodId));
     if(body.action==='claimCode')return json(200,await bridge.claimCode(session,body.body?.code,body.body?.replaceDeviceId??null));
     if(body.action==='enroll')return json(200,await bridge.enroll(session));
     if(body.action==='devices')return json(200,await bridge.memberDevices(session));
     if(body.action==='renameDevice'||body.action==='primaryDevice')return json(200,await bridge.memberIdentity(session,body.body,body.action==='primaryDevice'));
     if(body.action==='revokeDevice')return json(200,await bridge.memberRevoke(session,body.body?.deviceId));
     return json(404,{error:'Unknown action'});
   }catch(e){return json(e.status||400,{error:e.status?e.message:'Request rejected'});}
 };
}
