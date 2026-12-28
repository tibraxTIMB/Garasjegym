import {isErgExercise} from './exerciseMeasurements.js'
export const supportsMax=x=>!x.is_rest&&(isErgExercise(x)||/^(?:bike|sykkel|air bike|ergometersykkel|roing|row erg)(?:\s|$)/i.test(x.name||x.exercise_name||''))
export const maxLabel=unit=>unit==='m'?'Maks meter':'Maks CAL'

// A target is a prescription, never a prefilled result. Clear quantities on all levels.
export function setMaxDose(item,unit){
 const levels=Object.fromEntries(Object.entries(item.levels||{}).map(([k,d])=>[k,{...d,reps:'',distanceMeters:'',calories:'',durationSeconds:''}]))
 return {...item,levels,erg_max:unit||null,rowUnit:unit||item.rowUnit||'m',rowValue:'',reps:'',meters:'',calories:'',workSeconds:'',repsMode:'fixed'}
}
export function maxPrescription(item){
 if(!item.erg_max)return item
 return {...item,levels:setMaxDose(item,item.erg_max).levels,row_unit:item.erg_max,row_value:null,calories:null,meters:null,work_seconds:null,reps:null,sets:null}
}
