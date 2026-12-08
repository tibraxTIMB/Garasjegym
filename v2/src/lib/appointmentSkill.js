import {makeSkillPart} from './skillProgressions.js'
// Technique/cooldown rows in the existing appointment exercise plan.
// The marker is versioned; ordinary notes are never treated as a skill part.
// Scheduling a skill is not a performance or a mastery assessment.
export function appointmentSkillRow(sessionId,conceptId,stage,minutes,phase,sortOrder){
 if(!sessionId||!['technique','cooldown'].includes(phase)||!Number.isInteger(sortOrder)||sortOrder<0)throw Error('Ugyldig øktdel.')
 const {skill,name}=makeSkillPart(conceptId,stage,minutes)
 return {session_id:sessionId,sort_order:sortOrder,phase,exercise_name:name+' · '+skill.title,sets:null,reps:minutes+' min',target_load:'',rest_seconds:null,notes:'[GG-SKILL:1:'+conceptId+':'+stage+':'+minutes+']\n'+skill.description+'\nØv: '+skill.drills.join(' · ')+'\nGodkjenn når: '+skill.criterion}
}
export function readAppointmentSkill(row){
 if(!row||!['technique','cooldown'].includes(row.phase))return null
 const m=String(row.notes||'').match(/^\[GG-SKILL:1:([a-z0-9-]+):(\d+):(\d+)\](?:\n|$)/)
 if(!m)return null
 try{const part=makeSkillPart(m[1],Number(m[2]),Number(m[3]));if(row.exercise_name!==part.name+' · '+part.skill.title||row.reps!==part.skill.minutes+' min')return null;return part}catch{return null}
}
