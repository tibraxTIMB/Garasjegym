// Compile only measured individual results from the existing authorized export preview.
// The companion receives no account credentials or unrelated workout history.
export function makeGarminEnrichmentJob(preview,{owner,confirmed=false,startIso=null,timerSeconds=null}={}){
 const log=preview?.log,ev=log?.fit_evidence
 if(!confirmed||!owner||!log?.id||ev?.source!=='handgelenk'||ev.watchIndividual!==true||ev.individualBlocked||ev.team||ev.completionOnly)throw Error('Stadfest eiga målt HANDGELENK-økt.')
 if(!preview.rows.length||preview.rows.some(r=>r.problem||!r.exerciseId||!r.mapping))throw Error('Kontroller alle utførte sett og Garmin-koplingar. Ingen sett kan utelatast.')
 const native=ev.nativeRecording
 const storedStart=native?.saved===true&&Number.isInteger(native.start_epoch)?native.start_epoch:null
 const storedTime=ev.activityMetrics?.timer_milliseconds
 const startedAtEpoch=storedStart??(typeof startIso==='string'&&/(?:Z|[+-]\d\d:\d\d)$/.test(startIso)?Math.floor(Date.parse(startIso)/1000):NaN)
 const time=Number.isFinite(storedTime)&&storedTime>0?storedTime/1000:Number(timerSeconds)
 if(!Number.isInteger(startedAtEpoch)||!Number.isFinite(time)||time<=0||time>86400)throw Error('Eksakt starttid og Garmin-timertid må stadfestast.')
 return {schemaVersion:1,owner,logId:log.id,title:log.title,source:'handgelenk',individual:true,startedAtEpoch,timerSeconds:time,identitySource:storedStart!=null?'watch':'athlete-confirmed',sets:preview.rows.map(r=>({setId:r.id,exerciseId:r.exerciseId,exercise:r.exercise,number:r.number,reps:r.reps,kg:r.kg,fitCategory:r.mapping.category,fitSubtype:r.mapping.subtype,...(storedStart!=null&&r.timing?{timing:r.timing}:{})}))}
}
export async function callLocalGarminBridge(code,request){
 if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code))throw Error('Oppgje lokal tilkoplingskode frå EISENBRÜCKE.')
 const response=await fetch('http://127.0.0.1:47839/v1/enrich',{method:'POST',headers:{'Content-Type':'application/json','X-GG-Bridge':code},credentials:'omit',cache:'no-store',redirect:'error',body:JSON.stringify(request)})
 if(!response.ok)throw Error('Lokal Garmin-brukopling avviste førespurnaden. Kontroller status i den lokale brua.')
 return response.json()
}

export async function checkGarminPreflight(code,jobs,{signal}={}){
 if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code)||!Array.isArray(jobs)||jobs.length<1||jobs.length>8)throw Error('Kontroller tilkoplingskode og økter.')
 const response=await fetch('http://127.0.0.1:47839/v1/preflight',{method:'POST',headers:{'Content-Type':'application/json','X-GG-Bridge':code},credentials:'omit',cache:'no-store',redirect:'error',signal,body:JSON.stringify({jobs})})
 if(!response.ok)throw Error('Lokal bru er utilgjengeleg eller avviste kontrollen.')
 const data=await response.json()
 if(data?.mode!=='read-only'||!Array.isArray(data.results)||data.results.length!==jobs.length||data.results.some((row,i)=>row.logId!==jobs[i].logId||typeof row.status!=='string'||typeof row.message!=='string'))throw Error('Uventa svar frå lokal bru.')
 return data.results
}

export async function prepareLocalFit(code,job){
 if(typeof code!=='string'||!/^[a-f0-9]{64}$/.test(code)||!job?.logId)throw Error('Kontroller lokal tilkopling og økt.')
 const r=await fetch('http://127.0.0.1:47839/v1/fit-candidate',{method:'POST',headers:{'Content-Type':'application/json','X-GG-Bridge':code},credentials:'omit',cache:'no-store',redirect:'error',body:JSON.stringify({job})})
 if(!r.ok)throw Error('FIT-førebuing avvist. Kontroller målte setttider, eksakte øvingskoplingar og lokal lesebru.')
 const data=await r.json()
 if(data?.mode!=='read-only'||data.logId!==job.logId)throw Error('Uventa svar frå lokal bru.')
 if(data.status==='local-review-required'){
  if(data.report?.uploadAllowed!==false||typeof data.fitBase64!=='string'||data.fitBase64.length>48*1024*1024||! /^[A-Za-z0-9+/]+={0,2}$/.test(data.fitBase64))throw Error('Ugyldig FIT-kandidat.')
  const bytes=Uint8Array.from(atob(data.fitBase64),c=>c.charCodeAt(0))
  if(bytes.length<16||String.fromCharCode(...bytes.slice(8,12))!=='.FIT')throw Error('Ugyldig FIT-fil.')
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('')
  if(digest!==data.report.candidateSHA256)throw Error('Kontrollsum samsvarar ikkje.')
  return {...data,fitBase64:undefined,bytes}
 }
 if(!['not-found','ambiguous','needs-strength-type','activity-changed','authorized-original-download-required'].includes(data.status))throw Error('Ukjend kontrollstatus.')
 return data
}
