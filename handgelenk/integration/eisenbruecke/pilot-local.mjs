// B19J: local official read-only pilot; no upload or replacement.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {createInterface} from 'node:readline/promises'
import {pathToFileURL} from 'node:url'
import {createPersonalReader} from './personal-reader.mjs'
import {inspectPilot} from './pilot-readiness.mjs'
import {prepareFit} from './b19-fit.mjs'
export async function runReadOnlyPilot({reader,job,outputDir}){
 const check=await inspectPilot({reader,job})
 if(check.status!=='ready-for-manual-pilot-review')return {status:check.status,mode:'read-only',writes:0}
 const candidate=await prepareFit({reader,job,downloadOriginal:id=>reader.downloadOriginal(id)})
 if(candidate.status!=='local-review-required'||candidate.activityId!==check.activityId)return {status:'candidate-not-verified',mode:'read-only',writes:0}
 if(candidate.report.jobDigest!==check.jobDigest||candidate.report.uploadAllowed!==false)throw Error('Candidate evidence mismatch')
 const report={status:'ready-for-local-review',mode:'read-only',writes:0,activityId:check.activityId,baselineDigest:check.baselineDigest,...candidate.report}
 await mkdir(outputDir,{recursive:true,mode:0o700})
 const stem='garmin-'+check.activityId+'-'+candidate.report.candidateSHA256.slice(0,16)
 await writeFile(join(outputDir,stem+'.fit'),candidate.fit,{flag:'wx',mode:0o600})
 await writeFile(join(outputDir,stem+'.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600})
 return report
}
async function main(){
 const rl=createInterface({input:process.stdin,output:process.stdout})
 let keyPath,jobPath,outputDir
 try{
  console.log('EISENBRÜCKE B19J – berre lesing. Ingen aktivitet blir endra.')
  const path=s=>s.trim().replace(/^"|"$/g,'')
  keyPath=path(await rl.question('Sti til privat Garmin-nøkkelfil: '))
  jobPath=path(await rl.question('Sti til GG-pilotjobb (.json): '))
  outputDir=path(await rl.question('Privat mappe for kontrollfiler: '))
  if(!keyPath||!jobPath||!outputDir||(await rl.question('Stadfest eigen Garmin-konto og eiga økt. Skriv JA: ')).trim()!=='JA')throw Error('cancelled')
 }finally{rl.close()}
 const reader=createPersonalReader({apiKey:(await readFile(keyPath,'utf8')).trim()})
 const job=JSON.parse(await readFile(jobPath,'utf8'))
 const report=await runReadOnlyPilot({reader,job,outputDir})
 console.log('Status: '+report.status+' | Garmin-skriving: 0')
 if(report.status!=='ready-for-local-review')process.exitCode=2
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)main().catch(()=>{console.error('Kontrollen vart stoppa. Kontroller lokal nøkkel, jobb, setttider og filmappe. Ingen Garmin-data er endra.');process.exitCode=1})
