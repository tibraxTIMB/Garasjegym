// B07–B08: bounded read-only batch preflight. Explicit approval remains in /v1/enrich.
import {runEnrichment} from './e03-e06-sync.mjs'
const MAX_JOBS=8
const validOwner=id=>typeof id==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
const labels={
 'not-found':'Ventar på Garmin-aktivitet',
 'ambiguous':'Fleire moglege aktivitetar',
 'needs-strength-type':'Aktiviteten er ikkje registrert som styrke',
 'review-slots':'Settrekkjefølgja må stadfestast',
 'preview':'Klar til gjennomgang',
 'verified-existing':'Allereie kontrollert',
 'conflict':'Økta eller aktiviteten er kopla frå før',
 'changed-result-review':'Resultatet er endra – krev gjennomgang',
 'uncertain-or-edited':'Tidlegare oppdatering må kontrollerast',
 'activity-changed':'Garmin-aktiviteten er endra',
 'invalid-job':'Ugyldig eller ufullstendig økt',
 'duplicate-job':'Duplikat i førespurnaden',
 'preflight-error':'Kunne ikkje kontrollera økta'
}
export async function preflightJobs({jobs,owner,transport,journal,runner=runEnrichment}){
 if(!validOwner(owner)||!Array.isArray(jobs)||jobs.length<1||jobs.length>MAX_JOBS)throw Error('Invalid preflight batch')
 const readOnly={catalogue:transport.catalogue,list:job=>transport.list(job),get:id=>transport.get(id),details:id=>transport.details(id),sets:id=>transport.sets(id)}
 const readJournal={lookup:(logId,id)=>journal.lookup(logId,id),finish:async()=>{},reserve:async()=>false}
 const counts=new Map()
 for(const job of jobs){if(typeof job?.logId==='string')counts.set(job.logId,(counts.get(job.logId)??0)+1)}
 const results=[]
 for(const job of jobs){
  const logId=typeof job?.logId==='string'&&job.logId.length<=128?job.logId:null
  let status='invalid-job',activityId=null,automatic=false
  if(logId&&job.owner===owner){
   if(counts.get(logId)>1)status='duplicate-job'
   else try{
    const result=await runner({job,transport:readOnly,journal:readJournal})
    if(Object.hasOwn(labels,result.status)){status=result.status;activityId=/^[1-9][0-9]{0,19}$/.test(String(result.activityId))?String(result.activityId):null;automatic=status==='preview'&&result.automatic===true}
    else status='preflight-error'
   }catch{status='preflight-error'}
  }
  results.push({logId,status,message:labels[status],activityId,automatic,canReview:status==='preview'||status==='review-slots'})
 }
 return {mode:'read-only',results}
}
