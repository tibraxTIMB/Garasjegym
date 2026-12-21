// Minimal Personal API activity projection: no names, IDs, exact start times,
// locations, routes or raw payloads leave the server. No data persistence.
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const num=(v,min,max)=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max?v:null
const groups={
 running:['running','trail_running','treadmill_running','track_running','indoor_running','virtual_running'],
 cycling:['cycling','road_biking','mountain_biking','indoor_cycling','virtual_ride','gravel_cycling','cyclocross','recumbent_cycling','bmx','track_cycling'],
 rowing:['rowing','indoor_rowing'],
 swimming:['swimming','lap_swimming','open_water_swimming'],
 strength:['strength_training','strength'],
 fitness:['fitness_equipment','cardio','indoor_cardio','hiit','cross_training','elliptical','stair_climbing','indoor_skiing'],
 walking:['walking','casual_walking','hiking','speed_walking','treadmill_walking'],
 mobility:['yoga','pilates','flexibility','mobility']
}
const categories=new Map(Object.entries(groups).flatMap(([key,types])=>types.map(t=>[t,key])))
export const activityKind=key=>typeof key==='string'?categories.get(key.toLowerCase())??'other':'other'
export function normalizeActivities(payload,start,end,{limit=50}={}){
 if(!Array.isArray(payload)||!validDate(start)||!validDate(end)||start>end)return {activities:[],status:'unavailable'}
 let partial=payload.length>=limit
 const ids=new Map()
 for(const raw of payload.slice(0,limit)){
  const id=raw?.activityId
  // Only identify repeated records server-side. Never expose this ID.
  if(!(typeof id==='number'&&Number.isSafeInteger(id)&&id>0)&&!(typeof id==='string'&&/^\d{1,30}$/.test(id))){partial=true;continue}
  const date=typeof raw.startTimeLocal==='string'&&/^\d{4}-\d{2}-\d{2}(?:[T ]\d{2}:\d{2}:\d{2})/.test(raw.startTimeLocal)?raw.startTimeLocal.slice(0,10):null
  if(!validDate(date)){partial=true;continue}
  if(date<start||date>end){partial=true;continue}
  const durationSeconds=num(raw.duration,1,86400)
  if(durationSeconds===null){partial=true;continue}
  const kind=activityKind(raw.activityType?.typeKey)
  if(kind==='other')partial=true // unknown category is not assumed to be training or rest
  const row={date,kind,durationSeconds,distanceMeters:num(raw.distance,0,1000000),averageBpm:num(raw.averageHR,20,250)}
  const k=String(id)
  if(!ids.has(k)){ids.set(k,row);continue}
  if(JSON.stringify(ids.get(k))!==JSON.stringify(row)){ids.set(k,null);partial=true}
 }
 return {activities:[...ids.values()].filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date)),status:partial?'partial':'available'}
}
