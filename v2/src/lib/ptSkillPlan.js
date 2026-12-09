import {makeSkillPart} from './skillProgressions.js'
import {buildTrainingSession} from './sessionComposer.js'
const placements=['after-warmup','finish']
export function ptSkillParts(snapshot={}){
 const raw=snapshot?.pt_skill_parts
 if(raw==null)return []
 if(!Array.isArray(raw)||raw.length>6)throw Error('Progresjonsplanen er ugyldig.')
 const seen=new Set()
 return raw.map(r=>{
  if(!r||!placements.includes(r.placement)||seen.has(r.conceptId))throw Error('Progresjonsplanen er ugyldig.')
  const p=makeSkillPart(r.conceptId,r.stage,r.minutes)
  seen.add(r.conceptId)
  return {conceptId:p.skill.concept_id,stage:p.skill.stage,minutes:p.skill.minutes,placement:r.placement}
 })
}
export function updatePtSkillParts(snapshot,part){
 const rows=ptSkillParts(snapshot).filter(r=>r.conceptId!==part.conceptId)
 return ptSkillParts({pt_skill_parts:[...rows,part]})
}
export function removePtSkillPart(snapshot,conceptId){
 return ptSkillParts(snapshot).filter(r=>r.conceptId!==conceptId)
}
export function buildPtSkillSession(wod,snapshot){
 const rows=ptSkillParts(snapshot)
 if(!rows.length)return wod
 if(!wod?.id)throw Error('Vel ein hovud-WOD for PT-økta først.')
 const composed=buildTrainingSession([wod,...rows.map(r=>makeSkillPart(r.conceptId,r.stage,r.minutes))])
 const schema=composed.timer_settings.workout_schema
 const blocks=schema.wod_engine.blocks
 const early=blocks.filter(b=>b.kind==='skill'&&rows.find(r=>r.conceptId===b.skill?.concept_id)?.placement==='after-warmup')
 const main=blocks.filter(b=>b.kind!=='skill')
 const late=blocks.filter(b=>b.kind==='skill'&&rows.find(r=>r.conceptId===b.skill?.concept_id)?.placement==='finish')
 const index=main.findIndex(b=>!b.warmup_group&&b.flowPurpose!=='prep')
 if(index<0)throw Error('PT-økta manglar hovuddel.')
 const ordered=[...main.slice(0,index),...early,...main.slice(index),...late]
 if(ordered.length!==blocks.length)throw Error('Progresjonsdelane kunne ikkje plasserast.')
 return {...composed,name:wod.name,pt_program_wod_id:wod.id,timer_settings:{...composed.timer_settings,workout_schema:{...schema,composite_blocks:ordered,wod_engine:{...schema.wod_engine,blocks:ordered}}}}
}
export function ptSkillSourceId(source,programSessionId){
 return programSessionId&&source?.pt_program_wod_id&&source.session_wod_ids?.length===1&&source.session_wod_ids[0]===source.pt_program_wod_id?source.pt_program_wod_id:null
}
