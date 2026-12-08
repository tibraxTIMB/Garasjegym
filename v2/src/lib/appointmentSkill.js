import {buildPtSkillSession} from './ptSkillPlan.js'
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

/** Load only the clicked customer's single-WOD appointment, using authenticated SELECTs. */
export async function loadAppointmentSkillWorkout(client,{appointmentId,memberId,wod}={}){
 const blocked=()=>Error('PT-timen eller øktplanen kunne ikkje stadfestast. Opna avtalen på nytt.')
 if(!appointmentId||!memberId||!wod?.id)throw blocked()
 const {data:appointment,error:appointmentError}=await client.from('pt_sessions')
  .select('id,client_id,status,wod_ids').eq('id',appointmentId).eq('client_id',memberId)
  .in('status',['planned','published']).maybeSingle()
 if(appointmentError||appointment?.id!==appointmentId||appointment.client_id!==memberId||
  !['planned','published'].includes(appointment.status)||!Array.isArray(appointment.wod_ids)||
  appointment.wod_ids.length!==1||appointment.wod_ids[0]!==wod.id)throw blocked()
 const {data:rows,error:rowsError}=await client.from('pt_session_exercises')
  .select('session_id,phase,exercise_name,reps,notes').eq('session_id',appointment.id).order('sort_order')
 if(rowsError||!Array.isArray(rows)||rows.some(r=>r?.session_id!==appointment.id))throw blocked()
 const pt_skill_parts=rows.flatMap(row=>{
  const part=readAppointmentSkill(row)
  return part?[{conceptId:part.skill.concept_id,stage:part.skill.stage,minutes:part.skill.minutes,
   placement:row.phase==='technique'?'after-warmup':'finish'}]:[]
 })
 if(!pt_skill_parts.length)return wod
 const {pt_program_wod_id,...local}=buildPtSkillSession(wod,{pt_skill_parts})
 return {...local,pt_appointment_wod_id:pt_program_wod_id}
}

export function ptAppointmentSourceId(source){
 const id=source?.pt_appointment_wod_id
 return id&&source.session_wod_ids?.length===1&&source.session_wod_ids[0]===id?id:null
}
