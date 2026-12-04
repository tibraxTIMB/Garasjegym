import {createHash} from 'node:crypto'
import {scanFit} from './b19-fit.mjs'
export async function probeActivity({reader,activityId}){
 const id=String(activityId)
 if(!/^[1-9][0-9]{0,19}$/.test(id))throw Error('Invalid ID')
 let detail
 try{detail=await reader.get(id)}catch(e){if(e?.garminStage)throw e;throw Object.assign(Error('Activity read failed'),{garminStage:'activity',garminCode:'read-error'})}
 if(String(detail?.activityId)!==id)throw Object.assign(Error('Activity identity mismatch'),{garminStage:'activity',garminCode:'identity-mismatch'})
 let bytes,rows
 try{bytes=await reader.downloadOriginal(id)}catch(e){if(e?.garminStage)throw e;throw Object.assign(Error('Download failed'),{garminStage:'download',garminCode:'read-error'})}
 try{rows=scanFit(bytes).filter(r=>!r.definition)}catch{throw Object.assign(Error('FIT validation failed'),{garminStage:'fit',garminCode:'invalid-fit'})}
 if(rows.filter(r=>r.global===18).length!==1)throw Object.assign(Error('Expected one session'),{garminStage:'fit',garminCode:'unexpected-session-count'})
 return {status:'official-read-verified',activityId:id,originalSHA256:createHash('sha256').update(bytes).digest('hex'),sensorRecords:rows.filter(r=>r.global===20).length,nativeSets:rows.filter(r=>r.global===225).length}
}
