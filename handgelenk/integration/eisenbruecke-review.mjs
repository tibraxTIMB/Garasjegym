// Explicit, version-aware mapping approval; never infer semantic equivalence from a name.
import {buildGarminIndex,resolveGarminExercise} from './eisenbruecke.mjs';
export function reviewCatalogue(exercises,profile,approvals=[]){
 const index=buildGarminIndex(profile), map=new Map();
 for(const a of approvals){
   if(!a?.exerciseId||map.has(a.exerciseId)||a.reviewed!==true||!a.reviewer||!a.originalName)throw Error('Invalid or duplicate approval');
   map.set(a.exerciseId,a);
 }
 return exercises.map(ex=>{
   const candidate=resolveGarminExercise(ex,index),a=map.get(ex.id);
   if(!a)return candidate;
   const match=index.byPair.get(a.category+'/'+a.exerciseName);
   if(!match||a.originalName!==ex.name||JSON.stringify(a.equipment??null)!==JSON.stringify(ex.equipment??null)||a.categoryCode!==match.categoryCode||a.exerciseCode!==match.exerciseCode)return {...candidate,status:'review_stale'};
   return {...candidate,status:'approved',approved:true,candidates:[match]};
 });
}
export function approvedFitMap(rows){
 return Object.fromEntries(rows.filter(r=>r.approved===true&&r.status==='approved'&&r.candidates.length===1).map(r=>[r.ggExerciseId,{approved:true,categoryCode:r.candidates[0].categoryCode,exerciseCode:r.candidates[0].exerciseCode}]));
}
export function mappingReport(rows){
 const counts={approved:0,alias_candidate:0,name_candidate:0,ambiguous:0,unmapped:0,review_stale:0};
 for(const row of rows)counts[row.status]=(counts[row.status]??0)+1;
 return {total:rows.length,counts,needsReview:rows.filter(r=>!r.approved).map(r=>({id:r.ggExerciseId,name:r.ggName,status:r.status,candidates:r.candidates}))};
}
