// M02-M04: local candidate only. No Garmin credentials, network, replacement or inferred data.
import catalogue from './eisenbruecke/e01-catalogue.json' with {type:'json'};
import {createHash} from 'node:crypto';
import {enrichActivityFit} from './garmin-native-fit.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
const norm=v=>String(v??'').trim().toLowerCase();
const fail=m=>{throw Error(m)};
const code=(sdk,m)=> Number.isInteger(m?.categoryCode)&&Number.isInteger(m?.subtypeCode)&&
 sdk?.Profile?.types?.exerciseCategory?.[m.categoryCode]===m.category&&
 sdk.Profile.types[m.category+'ExerciseName']?.[m.subtypeCode]===m.subtype;
export function resolveMuskelMappings(log,{sdk,reviews={}}={}){
 const approvedByExerciseId=Object.create(null),issues=[],names=Object.create(null);
 if(!sdk?.Profile?.types)fail('Official FIT profile required');
 for(const ex of log?.exercises??log?.workout_exercises??[]){
  const id=ex.exercise_id,row=catalogue.rows.find(r=>r.exerciseId===id);
  if(!row||norm(row.name)!==norm(ex.exercise_name)){issues.push({id,reason:'catalogue_identity_or_name_mismatch'});continue;}
  let mapping=row.status==='exact'?row.mapping:null;
  if(row.status==='review'){
   const r=Object.hasOwn(reviews,id)?reviews[id]:null;
   // Explicit variant review applies to this exercise ID/name only. No automatic guesses.
   if(r?.approved===true&&r.name===row.name&&typeof r.equipment==='string'&&r.equipment.trim()&&typeof r.reviewedBy==='string'&&r.reviewedBy.trim()){
    mapping=row.candidates.find(c=>c.categoryCode===r.categoryCode&&c.subtypeCode===r.subtypeCode)??null;
   }
  }
  if(!mapping||!code(sdk,mapping)){issues.push({id,reason:'mapping_unresolved_or_profile_mismatch',name:row.name});continue;}
  approvedByExerciseId[id]={approved:true,categoryCode:mapping.categoryCode,exerciseCode:mapping.subtypeCode};
  names[id]={name:row.name,category:mapping.category,subtype:mapping.subtype};
 }
 // A conflicting repeated exercise ID must not leak an approval from another row.
 for(const issue of issues){delete approvedByExerciseId[issue.id];delete names[issue.id];}
 return {approvedByExerciseId,issues,names,profileVersion:catalogue.profileVersion};
}
function read(sdk,bytes){
 const d=new sdk.Decoder(sdk.Stream.fromByteArray(Array.from(bytes)));
 if(!d.checkIntegrity())fail('Invalid FIT CRC');
 const {messages,errors}=d.read({convertTypesToStrings:false,convertDateTimesToDates:false});
 if(errors.length)fail('FIT decode errors');
 return messages;
}
function measuredRows(m){
 if(m.sessionMesgs?.length!==1||m.sessionMesgs[0].sport!==10||m.sessionMesgs[0].subSport!==20)fail('Not a single native strength session');
 return (m.setMesgs??[]).filter(s=>s.setType===1||s.setType==='active').map(s=>({
  category:s.category?.[0],subtype:s.categorySubtype?.[0],reps:s.repetitions,kg:s.weight??null,start:s.startTime,end:s.timestamp,duration:s.duration
 }));
}
// M03 uses the existing byte-preserving encoder. Only measured timings and individual performed sets.
export function prepareMuskelCandidate(original,log,options={}){
 const {sdk,reviews,allowPartial=false}=options;
 const mapping=resolveMuskelMappings(log,{sdk,reviews});
 if(mapping.issues.length&&!allowPartial)fail('Unresolved exercise mappings: review required');
 const candidate=enrichActivityFit(original,log,{...options,approvedByExerciseId:mapping.approvedByExerciseId,allowPartial});
 const decoded=read(sdk,candidate.bytes),rows=measuredRows(decoded);
 if(rows.length!==candidate.exportedSets||!rows.length)fail('Native set readback mismatch');
 return {bytes:candidate.bytes,manifest:{version:1,sourceLogId:log.id,originalSHA256:digest(original),candidateSHA256:digest(candidate.bytes),
  start:decoded.sessionMesgs[0].startTime,end:decoded.sessionMesgs[0].timestamp,rows,mappings:mapping.names,
  issues:[...mapping.issues,...candidate.issues],profileVersion:mapping.profileVersion,uploadAllowed:false,status:'local-fit-validated-connect-unverified'}};
}
// M04 compares a manually exported original from the ACTUAL imported activity.
// Matching bytes/set data prove readback, not muscle-map rendering.
export function auditMuskelReadback({sdk,manifest,exportedFit,activityId,observation}){
 if(manifest?.version!==1||!manifest.rows?.length||!/^\d{1,20}$/.test(String(activityId??'')))fail('Candidate manifest and activity identity required');
 const m=read(sdk,exportedFit),rows=measuredRows(m),s=m.sessionMesgs[0];
 const match=s.startTime===manifest.start&&s.timestamp===manifest.end&&JSON.stringify(rows)===JSON.stringify(manifest.rows);
 const observed=observation?.activityId===String(activityId)&&observation?.exerciseNamesVisible===true&&observation?.muscleMapVisible===true;
 return {activityId:String(activityId),nativeSetsMatch:match,exportSHA256:digest(exportedFit),candidateSHA256:manifest.candidateSHA256,
  observedByUser:match&&observed, status:!match?'readback-mismatch':observed?'native-readback-matches-user-reports-muscle-map':'native-readback-matches-ui-unverified',writes:0};
}
