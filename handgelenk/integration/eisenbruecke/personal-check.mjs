// Local command: node personal-check.mjs /private/key-file /private/job.json
// Never pass keys as CLI arguments or place private files in the repository.
import {readFile} from 'node:fs/promises'
import {createPersonalReader} from './personal-reader.mjs'
import {matchActivity,validateJob} from './e03-e06-sync.mjs'
try{
 const [keyPath,jobPath,...rest]=process.argv.slice(2)
 if(!keyPath||!jobPath||rest.length)throw Error('usage')
 const apiKey=(await readFile(keyPath,'utf8')).trim()
 const job=validateJob(JSON.parse(await readFile(jobPath,'utf8')))
 const reader=createPersonalReader({apiKey})
 const found=matchActivity(job,await reader.list(job))
 console.log(JSON.stringify({mode:'official-read-only',status:found.status,activityId:found.activityId??null}))
}catch{
 console.error('Personal API-kontroll feila. Kontroller lokal nøkkelfil, gyldig økt og Garmin-tilgang. Ingen data er endra.')
 process.exitCode=1
}
