import {test} from 'node:test';import assert from 'node:assert/strict';
import {normalizeHealth,createHandler,createReader} from './health-reader.mjs';
import {recoveryAdvice} from './recovery.mjs';
const date='2026-12-21',range=[date,date];
test('normalizer only returns dated whitelisted values',()=>{
 const r=normalizeHealth([{calendarDate:date,lastNightAvg:35,userId:'secret'}],{data:[{calendarDate:date,restingHeartRate:55,averageStressLevel:-1,totalSteps:0}]},[{dailySleepDTO:{calendarDate:date,sleepTimeSeconds:27000}}],...range);
 assert.deepEqual(r,[{date,hrvMs:35,restingBpm:55,stress:null,steps:0,sleepSeconds:27000}]);
});
test('missing / out of range data is not converted to zero',()=>assert.deepEqual(normalizeHealth([{calendarDate:'2026-12-20',lastNightAvg:40}],null,{},...range),[]));
const origin='https://example.org';const owner='owner';
const req=(header,src=origin,url='?start='+date+'&end='+date)=>new Request('https://example.com/'+url,{method:'POST',headers:{origin:src,...header}});
let reads=0;
const handle=createHandler({enabled:true,owner,origin,authenticate:async token=>({id:token.startsWith('x')?owner:'other'}),read:async()=>{reads++;return {days:[],sources:{hrv:'available'}}}});
test('non-owner, missing auth and foreign origin fail closed',async()=>{
 assert.equal((await handle(req({}))).status,401);
 assert.equal((await handle(req({authorization:'Bearer '+'y'.repeat(24)}))).status,403);
 assert.equal((await handle(req({authorization:'Bearer '+'x'.repeat(24)},'https://evil.example'))).status,403);
 assert.equal(reads,0);
});
test('owner date validation and rate limit',async()=>{
 const a={authorization:'Bearer '+'x'.repeat(24)};
 assert.equal((await handle(req(a,origin,'?start=2026-02-30&end='+date))).status,400);
 const r=await handle(req(a));assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');
 assert.equal((await handle(req(a))).status,429);assert.equal(reads,1);
});
test('disabled pilot never contacts Garmin',async()=>{const h=createHandler({enabled:false,owner,origin,authenticate:async()=>({id:owner}),read:()=>{throw Error('unexpected')}});assert.equal((await h(req({authorization:'Bearer '+'x'.repeat(24)}))).status,503)});
test('sickness overrides good energy and rest trend',()=>assert.equal(recoveryAdvice({today:date,checkin:{date,sick:true,energy:'high',sleep:'good'}}).level,'rest'));
test('stale check-in yields unknown',()=>assert.equal(recoveryAdvice({today:date,checkin:{date:'2026-12-20'}}).level,'unknown'));
test('five training days flagged even when feeling well',()=>assert.equal(recoveryAdvice({today:date,checkin:{date,energy:'high'},logs:[17,18,19,20,21].map(d=>({workout_date:'2026-12-'+d}))}).label,'Vurder ei lettare økt'));
test('partial upstream failure and token reuse',async()=>{
 let tokens=0;
 const reader=createReader({apiKey:'fake',fetcher:async(u,options)=>{
   assert.ok(u.startsWith('https://personal.connectapi.garmin.com/'));
   if(u.includes('personal-api-key/token')){tokens++;assert.equal(options.headers.Authorization,'ApiKey fake');return new Response('a.b.c')}
   assert.equal(options.headers.Authorization,'Bearer a.b.c');
   if(u.includes('hrv-service'))return Response.json([{calendarDate:date,lastNightAvg:37}]);
   if(u.includes('dailysummaries'))return new Response('',{status:503});
   return Response.json([]);
 }});
 const out=await reader(...range);assert.equal(tokens,1);assert.equal(out.days[0].hrvMs,37);assert.equal(out.sources.summary,'unavailable');
});
test('owner status works while disabled without reading Garmin',async()=>{
 const h=createHandler({enabled:false,owner,origin,authenticate:async()=>({id:owner}),read:()=>{throw Error('unexpected')}});
 const r=await h(req({authorization:'Bearer '+'x'.repeat(24)},origin,'?status=1'));
 assert.equal(r.status,200);assert.equal((await r.json()).status,'disabled');
});
test('status denies non-owner',async()=>assert.equal((await handle(req({authorization:'Bearer '+'y'.repeat(24)},origin,'?status=1'))).status,403));

test('current Garmin response envelopes and nested metrics (synthetic values)',()=>{
 const r=normalizeHealth({hrvSummaries:[{calendarDate:date,lastNightAvg:44,weeklyAvg:46}]},{data:[{calendarDate:date,heartRate:{restingValue:56},stress:{avgLevel:26}}]},[{calendarDate:date,sleepTimeSeconds:25000}],...range,[{calendarDate:date,totalSteps:7000}]);
 assert.deepEqual(r,[{date,hrvMs:44,restingBpm:56,stress:26,steps:7000,sleepSeconds:25000}]);
});
test('outer envelope supported; invalid or missing duplicate values never erase valid data',()=>{
 const r=normalizeHealth({hrvSummaries:[{calendarDate:date,lastNightAvg:41},{calendarDate:date,lastNightAvg:null}]},{data:[{calendarDate:date,heartRate:{restingValue:51},stress:{avgLevel:0}},{calendarDate:date,heartRate:{restingValue:-1}}]},[{calendarDate:date,sleepTimeSeconds:23400}],...range,{data:[{calendarDate:date,totalSteps:0},{calendarDate:date,totalSteps:'unverified'}]});
 assert.deepEqual(r,[{date,hrvMs:41,restingBpm:51,stress:0,steps:0,sleepSeconds:23400}])
});
test('step endpoint separate and failure does not spoil health metrics',async()=>{
 const calls=[];
 const reader=createReader({apiKey:'fake',fetcher:async(u)=>{
   calls.push(u);
   if(u.includes('personal-api-key/token'))return new Response('a.b.c');
   if(u.includes('/hrv-service/'))return Response.json({hrvSummaries:[{calendarDate:date,lastNightAvg:42}]});
   if(u.includes('/stats/steps/'))return new Response('',{status:503});
   return Response.json([]);
 }});
 const out=await reader(...range);assert.equal(out.days[0].hrvMs,42);assert.equal(out.days[0].steps,null);assert.equal(out.sources.steps,'unavailable');assert.ok(calls.some(u=>u.includes('/stats/steps/daily/')));
});

import {normalizeActivities} from './activity-reader.mjs'
const activity=(id,kind='running',extra={})=>({activityId:id,startTimeLocal:date+' 07:00:00',activityType:{typeKey:kind},duration:1800,distance:3000,averageHR:125,activityName:'private',startLatitude:1,ownerId:'private',...extra})
test('activity projection strips identifiers, exact times, private names, location and unlisted fields',()=>{
 const result=normalizeActivities([activity(123)],...range)
 assert.deepEqual(result,{status:'available',activities:[{date,kind:'running',durationSeconds:1800,distanceMeters:3000,averageBpm:125}]})
})
test('activity IDs deduplicate server-side; conflicts discarded',()=>{
 const r=normalizeActivities([activity(1),activity('1'),activity(2),activity(2,'strength_training')],...range)
 assert.equal(r.activities.length,1);assert.equal(r.status,'partial')
})
test('invalid, unknown and out-of-range activity rows conservatively marked partial',()=>{
 const r=normalizeActivities([activity(1,'unknown'),activity(2,'running',{duration:0}),activity(3,'running',{startTimeLocal:'2026-12-20 07:00:00'}),activity(null)],...range)
 assert.equal(r.status,'partial');assert.equal(r.activities.length,1);assert.equal(r.activities[0].kind,'other')
})
test('activity page bounds and unrecognized envelopes are explicit',()=>{
 const r=normalizeActivities(Array.from({length:52},(_,i)=>activity(i+1)),...range)
 assert.equal(r.status,'partial');assert.equal(r.activities.length,50)
 assert.equal(normalizeActivities({unexpected:[]},...range).status,'unavailable')
 assert.deepEqual(normalizeActivities([],...range),{activities:[],status:'available'})
})
test('activity endpoint uses same token and bounded date/page parameters',async()=>{
 let tokens=0,activityCalls=0
 const reader=createReader({apiKey:'fake',fetcher:async(u,o)=>{
  if(u.includes('personal-api-key/token')){tokens++;return new Response('a.b.c')}
  if(u.includes('activitylist-service')){activityCalls++;const p=new URL(u).searchParams;assert.equal(p.get('start'),'0');assert.equal(p.get('limit'),'50');assert.equal(p.get('startDate'),date);assert.equal(p.get('endDate'),date);assert.equal(o.headers.Authorization,'Bearer a.b.c');return Response.json([activity(42,'indoor_cycling')])}
  return Response.json([])
 }})
 const r=await reader(...range);assert.equal(tokens,1);assert.equal(activityCalls,1);assert.equal(r.sources.activities,'available');assert.equal(r.activities[0].kind,'cycling')
})
test('activity upstream failure cannot erase successful health data',async()=>{
 const reader=createReader({apiKey:'fake',fetcher:async u=>{
  if(u.includes('personal-api-key/token'))return new Response('a.b.c')
  if(u.includes('activitylist-service'))return new Response('',{status:503})
  if(u.includes('hrv-service'))return Response.json({hrvSummaries:[{calendarDate:date,lastNightAvg:40}]})
  return Response.json([])
 }})
 const r=await reader(...range);assert.equal(r.sources.activities,'unavailable');assert.equal(r.days[0].hrvMs,40);assert.deepEqual(r.activities,[])
})
