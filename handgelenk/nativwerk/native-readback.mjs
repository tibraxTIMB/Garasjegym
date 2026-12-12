// N05: inspect a real native strength recording, without writing to Garmin.
import {scanOriginalFit} from '../integration/eisenbruecke/b19-fit.mjs'
import {nativeActivityId} from './native-activity-id.mjs'
import catalogue from '../integration/eisenbruecke/e01-catalogue.json' with {type:'json'}

const read=(row,field,size)=>{
 const bytes=row.fields.get(field)
 if(!bytes||bytes.length!==size)return null
 const value=row.le?bytes.readUIntLE(0,size):bytes.readUIntBE(0,size)
 return value===2**(size*8)-1?null:value
}
// FIT SET category/subtype are parallel uint16 arrays. Accept only one
// unambiguous matching slot; 0xffff is FIT padding, not an exercise code.
const singleExercisePair=row=>{
 const categories=row.fields.get(7),subtypes=row.fields.get(8)
 const size=categories?.length
 if(!size||size%2||size!==subtypes?.length)return [null,null]
 let pair=null
 for(let i=0;i<size;i+=2){
  const category=row.le?categories.readUInt16LE(i):categories.readUInt16BE(i)
  const subtype=row.le?subtypes.readUInt16LE(i):subtypes.readUInt16BE(i)
  if(category===0xffff&&subtype===0xffff)continue
  if(category===0xffff||subtype===0xffff||pair)return [null,null]
  pair=[category,subtype]
 }
 return pair??[null,null]
}
export function inspectNativeRows(rows,plan,exerciseCatalogue=catalogue){
 if(!Array.isArray(rows)||plan?.format!=='strength'||plan.individual!==true||!Array.isArray(plan.steps))throw Error('Invalid native audit input')
 const expected=plan.steps.filter(s=>s.kind==='set').map(s=>{
  const m=exerciseCatalogue.rows.find(r=>r.exerciseId===s.exerciseId&&r.status==='exact')?.mapping
  if(!m||!Number.isInteger(s.reps)||s.reps<1||!Number.isFinite(s.kg)||s.kg<0)throw Error('Unreviewed planned strength set')
  return {category:m.categoryCode,subtype:m.subtypeCode,reps:s.reps,kg:s.kg}
 })
 if(!expected.length)throw Error('No planned strength sets')
 const data=rows.filter(r=>!r.definition),sessions=data.filter(r=>r.global===18)
 if(sessions.length!==1||read(sessions[0],5,1)!==10||read(sessions[0],6,1)!==20)return {status:'not-single-strength-session',writes:0}
 const native=data.filter(r=>r.global===225)
 const active=[],rests=[],unknown=[]
 for(const r of native){
  const type=read(r,5,1),duration=read(r,0,4),start=read(r,6,4)
  if(type===0){rests.push({durationSeconds:duration===null?null:duration/1000});continue}
  if(type!==1){unknown.push(type);continue}
  const weight=read(r,4,2),displayUnit=read(r,9,2)
  const [category,subtype]=singleExercisePair(r)
  active.push({category,subtype,reps:read(r,3,2),kg:weight===null?null:weight/16,displayUnit,start,durationSeconds:duration===null?null:duration/1000})
 }
 const differences=[]
 if(active.length!==expected.length)differences.push('set-count')
 if(unknown.length)differences.push('unknown-set-type')
 for(let i=0;i<Math.min(expected.length,active.length);i++){
  const a=active[i],e=expected[i]
  for(const f of ['category','subtype','reps','kg'])if(a[f]!==e[f])differences.push('set-'+(i+1)+'-'+f)
  if(a.start===null||a.durationSeconds===null||a.durationSeconds<=0)differences.push('set-'+(i+1)+'-timing')
  if(i&&a.start!==null&&active[i-1].start!==null&&active[i-1].durationSeconds!==null&&a.start<active[i-1].start+active[i-1].durationSeconds)differences.push('set-'+(i+1)+'-overlap')
 }
 const sensors=data.filter(r=>r.global===20),heartRateRecords=sensors.filter(r=>{const hr=read(r,3,1);return hr!==null&&hr>0}).length
 // Differences may reflect actual performance, not a device failure. Never change the recording.
 return {status:!active.length?'no-native-active-sets':differences.length?'native-sets-present-review':'native-sets-match-plan',writes:0,plannedSets:expected.length,activeSets:active.length,restSets:rests.length,heartRateRecords,differences,active,rests}
}
export async function readNativeActivity({reader,activityId,plan}){
 const id=nativeActivityId(activityId)
 if(id===null)throw Error('Invalid activity ID')
 const detail=await reader.get(id)
 if(nativeActivityId(detail?.activityId)!==id)throw Error('Activity identity mismatch')
 const original=await reader.downloadOriginal(id)
 return inspectNativeRows(scanOriginalFit(original),plan)
}
