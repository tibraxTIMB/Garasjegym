// N08: adapt the existing authenticated HANDGELENK watch-plan contract.
// Pure conversion only: no authorization, download endpoint or activity write.
import {encodeWorkout} from './workout-fit.mjs'
export function prepareNativeWatchPlan(plan,{createdFit,restSeconds}={}){
 const fallback=reason=>({status:'use-handgelenk',reason})
 if(plan?.version!==1||!Array.isArray(plan.parts)||plan.parts.length!==1)return fallback('single-strength-part-required')
 const part=plan.parts[0]
 if(part.format!=='Strength'||part.mode!==6||part.warm!==false||part.transition!==0||plan.format!=='Strength')return fallback('original-timer-semantics-required')
 if(plan.engine?.participation&&plan.engine.participation!=='individual')return fallback('individual-only')
 if(!Number.isInteger(restSeconds)||restSeconds<0||restSeconds>1800)return fallback('explicit-rest-policy-required')
 if(!Array.isArray(part.items)||!part.items.length)return fallback('empty-plan')
 const steps=[]
 for(const item of part.items){
  if(!Number.isInteger(item.sets)||item.sets<1||item.sets>40||!Number.isInteger(item.reps)||item.reps<1||item.reps>999||typeof item.kg!=='number'||!Number.isFinite(item.kg)||item.kg<0||item.kg>453.5||item.durationSeconds!=null||item.distanceMeters!=null||item.calories!=null||item.roundReps?.length||item.slot)return fallback('explicit-repetition-and-load-required')
  for(let i=0;i<item.sets;i++){
   if(steps.length&&restSeconds>0)steps.push({kind:'rest',seconds:restSeconds})
   steps.push({kind:'set',exerciseId:item.id,reps:item.reps,kg:item.kg})
   if(steps.length>40)return fallback('native-step-limit')
  }
 }
 // FIT workout name must be bounded ASCII; retain original title outside the FIT.
 const name=String(plan.title??'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[øØ]/g,'o').replace(/[æÆ]/g,'ae').replace(/[^A-Za-z0-9 -]/g,' ').replace(/ +/g,' ').trim().slice(0,15).trim()||'GG Strength'
 const nativePlan={format:'strength',individual:true,name,createdFit,steps}
 try{return {status:'native-preview-ready',plan:nativePlan,fit:encodeWorkout(nativePlan),originalTitle:plan.title,wodId:plan.wodId,level:plan.level,variant:plan.variant}}
 catch{return fallback('native-encoding-or-mapping-unsupported')}
}
