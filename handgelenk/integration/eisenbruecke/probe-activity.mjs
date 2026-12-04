// B19J2: independent official read-only account probe for an explicitly selected activity.
// Does not require a new workout or a GG job; no Garmin writes.
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline/promises'
import {pathToFileURL} from 'node:url'
import {createPersonalReader} from './personal-reader.mjs'
import {extractOriginalFit} from './original-fit-zip.mjs'
import {scanFit} from './b19-fit.mjs'
const hash=b=>createHash('sha256').update(b).digest('hex')
export async function probeActivity({reader,activityId,referenceFit=null}){
 const id=String(activityId)
 if(!/^[1-9][0-9]{0,19}$/.test(id))throw Error('Invalid activity ID')
 const detail=await reader.get(id)
 if(String(detail?.activityId)!==id)throw Error('Activity identity mismatch')
 const bytes=await reader.downloadOriginal(id)
 const rows=scanFit(bytes).filter(r=>!r.definition),sessions=rows.filter(r=>r.global===18)
 if(sessions.length!==1)throw Error('Expected one activity session')
 const digest=hash(bytes)
 return {status:'official-read-verified',mode:'read-only',writes:0,activityId:id,originalSHA256:digest,
  originalMatchesReference:referenceFit==null?null:digest===hash(referenceFit),
  sensorRecords:rows.filter(r=>r.global===20).length,nativeSets:rows.filter(r=>r.global===225).length}
}
async function main(){
 const rl=createInterface({input:process.stdin,output:process.stdout})
 const path=s=>s.trim().replace(/^"|"$/g,'')
 let keyPath,id,referencePath
 try{
  console.log('EISENBRUECKE – Garmin-kontotest. Berre lesing.')
  keyPath=path(await rl.question('Sti til privat Personal API-nokkelfil: '))
  id=(await rl.question('Garmin aktivitets-ID (tal fra aktivitetslenka): ')).trim()
  referencePath=path(await rl.question('Sti til tidlegare eksportert original ZIP (valfritt, Enter for aa hoppe over): '))
  if(!keyPath||!/^[1-9][0-9]{0,19}$/.test(id)||(await rl.question('Stadfest eiga Garmin-okt. Skriv JA: ')).trim()!=='JA')throw Error('cancelled')
 }finally{rl.close()}
 const reader=createPersonalReader({apiKey:(await readFile(keyPath,'utf8')).trim()})
 const referenceFit=referencePath?extractOriginalFit(await readFile(referencePath)):null
 const result=await probeActivity({reader,activityId:id,referenceFit})
 console.log(JSON.stringify(result,null,2))
 console.log('Kontotest ferdig. Ingen Garmin-aktivitet er endra.')
 if(result.originalMatchesReference===false)process.exitCode=2
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error('Kontotest feila. Kontroller nokkelfil, aktivitet og nettverk. Ingen Garmin-data er endra.');process.exitCode=1})
