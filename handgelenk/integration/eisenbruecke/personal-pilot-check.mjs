// node personal-pilot-check.mjs /private/key-file /private/job.json
// Keep both files outside repository. This command does not write to Garmin.
import {readFile} from 'node:fs/promises'
import {createPersonalReader} from './personal-reader.mjs'
import {inspectPilot} from './pilot-readiness.mjs'
try{
 const [keyPath,jobPath,...rest]=process.argv.slice(2)
 if(!keyPath||!jobPath||rest.length)throw Error('usage')
 const apiKey=(await readFile(keyPath,'utf8')).trim()
 const job=JSON.parse(await readFile(jobPath,'utf8'))
 const result=await inspectPilot({reader:createPersonalReader({apiKey}),job})
 console.log(JSON.stringify({status:result.status,sets:result.sets??null}))
 if(result.status!=='ready-for-manual-pilot-review')process.exitCode=2
}catch{
 console.error('Pilotkontroll feila. Ingen Garmin-data er endra.')
 process.exitCode=1
}
