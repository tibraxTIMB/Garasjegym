import {createNativeDownloadHandler} from '../nativwerk/native-download.mjs'
import {createDualwerk} from './dualwerk.mjs';
import {createDualwerkPgStore} from './dualwerk-pg-store.mjs';
// Production-shaped adapter; never instantiated with browser credentials.
// Enabled only on a trusted server. Every RPC has a fixed operation and explicit scope.
import {createBridge,createHttpHandler,createMemberHttpHandler} from './bruecke.mjs';
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const hex=/^[0-9a-f]{64}$/;
const jwt=/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/;
export function createSupabaseWatchAdapter({client,issuer,clock=Date.now}={}){
 if(typeof client?.rpc!=='function'||typeof client?.auth?.getUser!=='function'||typeof issuer!=='string'||!issuer.startsWith('https://'))throw Error('Trusted server configuration required');
 const rpc=async(op,args={})=>{const {data,error}=await client.rpc('gg_watch_edge_query',{p_request:{op,...args}});if(error)throw Object.assign(Error('GG operation unavailable'),{status:503});return data;};
 const shortPairRpc=async(op,args={})=>{const {data,error}=await client.rpc('gg_watch_short_pairing_query',{p_request:{op,...args}});if(error)throw Object.assign(Error('GG short pairing unavailable'),{status:503});return data;};
 const pairRpc=async(op,args={})=>{const {data,error}=await client.rpc('gg_watch_pairing_query',{p_request:{op,...args}});if(error)throw Object.assign(Error('GG pairing unavailable'),{status:503});return data;};
 const syncRpc=async(op,args={})=>{const {data,error}=await client.rpc('gg_watch_sync_query',{p_request:{op,...args}});if(error)throw Object.assign(Error('GG sync unavailable'),{status:503});return data;};
 const bound=d=>({member:d.memberId,device:d.id,tokenHash:d.tokenHash});
 const active=async id=>uuid.test(id)&&await rpc('active',{member:id})===true;
 const verifyMember=async token=>{
  if(typeof token!=='string'||token.length>8192||!jwt.test(token))return null;
  try{
   const {data,error}=await client.auth.getUser(token),u=data?.user;
   if(error||!u||u.is_anonymous===true||!uuid.test(u.id))return null;
   const raw=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
   const c=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(raw),x=>x.charCodeAt(0))));
   if(c.sub!==u.id||c.iss!==issuer||c.role!=='authenticated'||c.aud!=='authenticated'||!uuid.test(c.session_id)||!Number.isSafeInteger(c.exp)||c.exp<=Math.floor(clock()/1000))return null;
   if(await rpc('session',{member:u.id,session:c.session_id})!==true)return null;
   return {id:u.id,active:true};
  }catch{return null;}
 };
 const repository={
  verifyMember,isActiveMember:active,
  memberDesign:async(member,design,expectedRevision,deviceId=null)=>{const {data,error}=await client.rpc('gg_watch_design_query',{p_request:{op:design?'set':'get',member,design,expectedRevision,device:deviceId}});if(error)throw Object.assign(Error('Design unavailable or revision changed'),{status:503});return data;},
  watchDesign:async(d,appliedRevision)=>{const {data,error}=await client.rpc('gg_watch_design_query',{p_request:{op:'watch',...bound(d),appliedRevision}});if(error)throw Object.assign(Error('Design unavailable'),{status:503});return data;},
  previewSend:(member,wodId)=>syncRpc('preview',{member,wodId}),
  sendWod:(member,wodId,deliveryId)=>syncRpc('send',{member,wodId,deliveryId}),
  inbox:d=>syncRpc('inbox',bound(d)),
  received:(d,deliveryId)=>syncRpc('received',{...bound(d),deliveryId}),
  history:(d,offset)=>syncRpc('history',{...bound(d),offset}),
  async listOwnAvailableWods(memberId,day,d){
   if(!uuid.test(memberId)||!uuid.test(d?.id)||!hex.test(d?.tokenHash))throw Error('Unbound device');
   const rows=await rpc('catalogue',{member:memberId,device:d.id,tokenHash:d.tokenHash,day});
   if(!Array.isArray(rows))throw Error('Invalid catalogue');
   return rows;
  },
  async saveOwnWorkoutAtomic(member,payload,ctx){
   if(!uuid.test(member)||!uuid.test(ctx?.device?.id)||!hex.test(ctx?.device?.tokenHash)||!hex.test(ctx?.digest))throw Error('Unbound device result');
   return rpc('save',{member,device:ctx.device.id,tokenHash:ctx.device.tokenHash,planId:ctx.planId,attemptId:ctx.attemptId,digest:ctx.digest,payload,assignmentId:ctx.assignmentId});
  }
 };
 const identityRpc=async(op,args)=>{const {data,error}=await client.rpc('gg_watch_identity_query',{p_request:{op,...args}});if(error)throw Object.assign(Error('GG identity unavailable'),{status:503});return data;};
 const nativeRpc=async(op,args)=>{const {data,error}=await client.rpc('gg_watch_native_receipt',{p_request:{op,...args}});if(error)throw Object.assign(Error('Native receipt unavailable'),{status:503});return data;};
 const store={
  recordNativeLaunch:(id,attemptId,digest,receipt,d)=>{if(id!==d?.id||receipt.ownerId!==d.memberId||!hex.test(d.tokenHash))throw Error('Unbound native receipt');return nativeRpc('record',{...bound(d),attemptId,digest,receipt});},
  identifyDevice:(d,physicalHash)=>identityRpc('identify',{...bound(d),physicalHash}),
  setMemberIdentity:(member,device,op,name)=>identityRpc(op,{member,device,name}),
  startShortChallenge:(key,claimKey,device,physicalHash)=>shortPairRpc('start',{key,claimKey,device,physicalHash}),
  claimShortChallenge:(claimKey,member,replaceDeviceId)=>shortPairRpc('claim',{claimKey,member,replaceDeviceId}),
  startChallenge:(key,claimKey,device,physicalHash)=>pairRpc('start',{key,claimKey,device,physicalHash}),
  challengePending:key=>pairRpc('pending',{key}),
  claimChallenge:(claimKey,member,replaceDeviceId)=>pairRpc('claim',{claimKey,member,replaceDeviceId}),
  issuePair:(key,value)=>rpc('issuePair',{key,value}),
  consumePair:(key,value)=>rpc('consumePair',{key,value}),
  findDevice:key=>rpc('findDevice',{key}),
  touchDevice:async(key,device,member)=>{const {data,error}=await client.rpc('gg_watch_touch_device',{p_key:key,p_device:device,p_member:member});if(error)throw Error('Contact unavailable');return data===true;},
  revoke:key=>rpc('revoke',{key}),
  putPlan:(device,key,value)=>rpc('putPlan',{device,key,value}),
  getPlan:(device,key)=>rpc('getPlan',{device,key}),
  claimAttempt:(device,key,digest)=>rpc('claim',{device,key,digest}),
  ackAttempt:(device,key,digest,logId)=>rpc('ack',{device,key,digest,logId}),
  listMemberDevices:member=>rpc('devices',{member}),
  revokeMemberDevice:(member,device)=>rpc('memberRevoke',{member,device})
 };
 return {repository,store};
}
/**
 * Configuration boundary. The server client is validated by createSupabaseWatchAdapter
 * when enabled. Disabled mode intentionally requires no client or credentials.
 * @param {{client?: any, issuer?: string, enabled?: boolean, saveEnabled?: boolean, allowedOrigins?: string[], nativeEnabled?: boolean, nativeReceiptEnabled?: boolean, controlEnabled?: boolean, clock?: () => number}} [options]
 */
export function createWatchCandidate({client,issuer,enabled=false,saveEnabled=false,allowedOrigins=[],nativeEnabled=false,nativeReceiptEnabled=false,controlEnabled=false,shortPairingEnabled=false,clock=Date.now}={}){
 if(enabled!==true)return async()=>new Response(JSON.stringify({error:'Watch bridge disabled'}),{status:503,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 const dualwerk=createDualwerk({store:createDualwerkPgStore(client),clock,enabled:true});
 const bridge=createBridge({...createSupabaseWatchAdapter({client,issuer,clock}),clock,saveEnabled,dualwerk,nativeReceiptEnabled,controlEnabled,shortPairingEnabled});
 const watch=createHttpHandler(bridge),member=createMemberHttpHandler(bridge);
 const native=createNativeDownloadHandler({bridge,enabled:nativeEnabled,clock});
 return async req=>{
  const origin=req.headers.get('Origin'),url=new URL(req.url),isMember=url.pathname.endsWith('/member');
  if(url.pathname.endsWith('/native-fit'))return native(req);
  if(isMember&&origin&&!allowedOrigins.includes(origin))return new Response(null,{status:403});
  const cors=isMember&&origin?{'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, content-type, apikey, x-client-info','Vary':'Origin'}:{};
  if(req.method==='OPTIONS'&&isMember)return new Response(null,{status:204,headers:cors});
  const response=await (isMember?member:watch)(req);
  const headers=new Headers(response.headers);for(const [k,v] of Object.entries(cors))headers.set(k,v);
  return new Response(response.body,{status:response.status,headers});
 };
}
