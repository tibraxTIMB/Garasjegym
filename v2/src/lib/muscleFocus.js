import {anatomyForExercise,MUSCLE_LABELS} from './anatomicalIntelligence.js'
export const focusRoles=['primary','secondary','stabilizing']
export function muscleFocusIndex(exercises=[]){
 const groups=Object.fromEntries(Object.keys(MUSCLE_LABELS).map(k=>[k,{primary:[],secondary:[],stabilizing:[]}]))
 const seen=new Set(),unclassified=[]
 for(const ex of exercises){
  if(!ex?.id||!ex.name||ex.is_active===false||seen.has(ex.id))continue
  seen.add(ex.id)
  const p=anatomyForExercise(ex.name)
  if(!p){unclassified.push(ex.name);continue}
  // Mobility is a separate training purpose; role counts are not stretching targets.
  if(p.mode==='mobility')continue
  for(const role of focusRoles)for(const muscle of p[role])groups[muscle][role].push({...ex,mode:p.mode})
 }
 for(const group of Object.values(groups))for(const role of focusRoles)group[role].sort((a,b)=>a.name.localeCompare(b.name,'nn'))
 return {groups,unclassified}
}
