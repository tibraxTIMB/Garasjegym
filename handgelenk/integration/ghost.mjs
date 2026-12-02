import {createHash} from 'node:crypto';
// Only compare the same execution structure, level, variant and exercise dose.
// Ignore previous-result text and mapping changes, never compare team scores.
export function watchGhostSignature(plan){
 const data=[plan.wodId,plan.level,plan.variant,plan.parts.map(p=>[p.id,p.format,p.mode,p.seconds,p.every,p.work,p.rest,p.slots,p.includeFinalRest,p.warm,p.transition,p.items.map(x=>[x.id,x.reps,x.sets,x.kg,x.dose,x.slot])])];
 return createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0,32);
}
export function validateSplits(splits,elapsed){
 if(!Array.isArray(splits)||splits.length>120||splits.some((x,i)=>!Number.isInteger(x)||x<0||x>elapsed||(i&&x<=splits[i-1])))throw Error('Invalid observed lap splits');
 return splits.slice();
}
