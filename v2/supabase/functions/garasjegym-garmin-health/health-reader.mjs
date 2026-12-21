// Personal API pilot; only server-side, no raw payloads, identifiers or secrets returned.
const BASE = 'https://personal.connectapi.garmin.com';
const TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token';
const day = d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10) === d;
const num = (v,min,max) => typeof v === 'number' && Number.isFinite(v) && v>=min && v<=max ? v:null;
const list = v => Array.isArray(v) ? v : Array.isArray(v?.data) ? v.data : [];
export function normalizeHealth(hrv, summaries, sleeps, start, end) {
  const days = new Map();
  function row(date) {
    if (!day(date)||date<start||date>end) return null;
    if (!days.has(date)) days.set(date,{date,hrvMs:null,restingBpm:null,stress:null,steps:null,sleepSeconds:null});
    return days.get(date);
  }
  for (const item of list(hrv)) {
    const value=item?.hrvSummary??item;
    const r=row(value?.calendarDate??item?.calendarDate);
    if(r) r.hrvMs=num(value.lastNightAvg,1,300);
  }
  for (const value of list(summaries)) {
    const r=row(value?.calendarDate);
    if(r){r.restingBpm=num(value.restingHeartRate,20,250);r.stress=num(value.averageStressLevel,0,100);r.steps=num(value.totalSteps,0,200000);}
  }
  for (const item of list(sleeps)) {
    const value=item?.dailySleepDTO??item;
    const r=row(value?.calendarDate??item?.calendarDate);
    if(r) r.sleepSeconds=num(value.sleepTimeSeconds,0,86400);
  }
  return [...days.values()].filter(r=>Object.entries(r).some(([k,v])=>k!=='date'&&v!==null)).sort((a,b)=>a.date.localeCompare(b.date));
}
export function createReader({apiKey,fetcher=fetch,now=Date.now}) {
  let token='',expires=0;
  async function getToken() {
    if(token&&now()<expires)return token;
    const res=await fetcher(BASE+TOKEN,{method:'POST',headers:{Authorization:'ApiKey '+apiKey},redirect:'error',signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw new Error('authentication');
    const raw=(await res.text()).trim();
    let val=raw;
    if(raw.startsWith('{')) {try{val=JSON.parse(raw).access_token}catch{throw new Error('authentication')}}
    if(typeof val!=='string'||! /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(val))throw new Error('authentication');
    token=val;expires=now()+23*3600000;return token;
  }
  async function query(path) {
    const fetchOnce=async()=>fetcher(BASE+path,{headers:{Authorization:'Bearer '+await getToken(),Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(15000)});
    let res=await fetchOnce();
    if(res.status===401){token='';expires=0;res=await fetchOnce()}
    if(!res.ok)throw new Error('upstream');
    return res.status===204?[]:res.json();
  }
  return async(start,end)=>{
    const params=new URLSearchParams({startDate:start,endDate:end});
    // Sequential requests avoid concurrent token exchanges.
    const results=[];
    for(const path of ['/hrv-service/hrv/daily/'+start+'/'+end,'/usersummary-service/v2/dailysummaries?'+params,'/sleep-service/sleep/dailySleepSummariesByDate?'+params]){
      try{results.push({ok:true,data:await query(path)})}catch{results.push({ok:false,data:null})}
    }
    const [h,s,l]=results;
    return {days:normalizeHealth(h.data,s.data,l.data,start,end),sources:{hrv:h.ok?'available':'unavailable',summary:s.ok?'available':'unavailable',sleep:l.ok?'available':'unavailable'}};
  };
}
export function createHandler({enabled,owner,origin,authenticate,read,now=Date.now}) {
  let busy=false,last=-Infinity;
  return async req=>{
    const allowed=!!origin&&req.headers.get('origin')===origin;
    const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin',...(allowed?{'Access-Control-Allow-Origin':origin}:{})};
    const send=(status,body)=>new Response(JSON.stringify(body),{status,headers});
    if(!allowed)return send(403,{status:'forbidden'});
    if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'}});
    if(req.method!=='POST')return send(405,{status:'invalid-method'});
    const jwt=req.headers.get('authorization')?.match(/^Bearer ([A-Za-z0-9._-]{20,4096})$/)?.[1];
    if(!jwt)return send(401,{status:'unauthorized'});
    let user;try{user=await authenticate(jwt)}catch{return send(401,{status:'unauthorized'})}
    if(!owner||!user||user.id!==owner||user.is_anonymous)return send(403,{status:'forbidden'});
    const url=new URL(req.url);
    if(url.searchParams.get('status')==='1')return send(200,{status:enabled&&read?'configured':'disabled',mode:'read-only'});
    if(!enabled||!read)return send(503,{status:'disabled'});
    const start=url.searchParams.get('start'),end=url.searchParams.get('end');
    if(!day(start)||!day(end)||Date.parse(end)<Date.parse(start)||Date.parse(end)-Date.parse(start)>30*86400000)return send(400,{status:'invalid-date-range'});
    if(busy||now()-last<15000)return send(429,{status:'try-later'});
    busy=true;last=now();
    try {const result=await read(start,end);return send(Object.values(result.sources).every(v=>v==='unavailable')?503:200,{...result,status:'read-only',syncedAt:new Date(now()).toISOString()})}
    catch{return send(502,{status:'upstream-unavailable'})}
    finally{busy=false}
  };
}
