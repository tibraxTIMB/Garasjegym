import {createHash} from 'node:crypto'
import {scanFit} from './b19-fit.mjs'
export async function probeActivity({reader,activityId}){
 const id=String(activityId)
 if(!/^[1-9][0-9]{0,19}$/.test(id))throw Error('Invalid ID')
 const detail=await reader.get(id)
 if(String(detail?.activityId)!==id)throw Error('Activity identity mismatch')
 const bytes=await reader.downloadOriginal(id)
 const rows=scanFit(bytes).filter(r=>!r.definition)
 if(rows.filter(r=>r.global===18).length!==1)throw Error('Expected one session')
 return {status:'official-read-verified',activityId:id,originalSHA256:createHash('sha256').update(bytes).digest('hex'),sensorRecords:rows.filter(r=>r.global===20).length,nativeSets:rows.filter(r=>r.global===225).length}
}
