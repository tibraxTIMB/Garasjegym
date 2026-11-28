import {PT_FLOW_PRESETS} from './ptFlowPresets.js'

// Skill practice is a session part, not a saved WOD, PR or mastery event.
export const PULLUP_SKILL={id:'pullup',label:'Strict pull-up',source:'https://www.crossfit.com/pro-coach/ask-a-coach-strict-pull-up-before-kipping',steps:[
 ['Heng og skulderkontroll','Bruk fotstøtte ved behov. Stopp før grepet sviktar.','Dead Hang\nActive Hang','20 sekund kontrollert heng og 5 rolege skuldertrekk, med eigna støtte.'],
 ['Trekkstyrke','Vel ei handterleg helling og hald kroppen stabil.','TRX Row','2 × 8 kontrollerte trekk med reserve.'],
 ['Assistert pull-up','Bruk fotstøtte eller eigna strikk. Øv full kontrollert rørsle.','Strict pull-up – med fotstøtte','3–5 jamne repetisjonar med avtalt støtte.'],
 ['Kontrollert senking','Start støtta i toppen; bruk assistanse om nødvendig. Ingen dropp frå stanga.','Strict pull-up – eksentrisk drill','3 jamne senkingar på om lag 3–5 sekund med trygg retur.'],
 ['Første strict pull-up','Forsøk berre når PT vurderer at kunden er klar.','Strict pull-up','Éin full kontrollert repetisjon frå strake armar til haka over stanga, utan kip.']
]}
const SOURCES={clean:'https://www.catalystathletics.com/exercise/69/Hang-Power-Clean/', 'wall-handstand':'https://www.crossfit.com/essentials/hspu-and-you-master-the-movement'}
export const SKILL_CONCEPTS=[PULLUP_SKILL,...PT_FLOW_PRESETS.filter(p=>p.type==='progression').map(p=>({...p,label:p.label.split(' · ')[0],source:p.source||SOURCES[p.id]}))]
const PRECAUTIONS={'wall-handstand':'Bruk stabil vegg, rydda område og PT-tilsyn ved nye inverterte steg. Øv trygg veg ned.',clean:'Bruk pinne eller lett teknikkstong. Ingen maksløft.',snatch:'Bruk pinne eller lett teknikkstong. Trygg og tolerert mottaksposisjon først.', 'push-jerk':'Bruk svært lett belastning; trygg og stabil mottaksposisjon først.',pistol:'Tilpass djupn og støtte på begge sider.'}
export const SKILL_FORMAT='Progresjon'
export const isSkillPart=p=>p?.kind==='skill'&&p?.skill?.version===1
export const skillConcept=id=>SKILL_CONCEPTS.find(c=>c.id===id)
export function makeSkillPart(conceptId,stage,minutes=10){
 const concept=skillConcept(conceptId)
 if(!concept||!Number.isInteger(stage)||stage<1||stage>concept.steps.length)throw Error('Vel eit gyldig progresjonssteg.')
 if(![5,10,15].includes(minutes))throw Error('Vel 5, 10 eller 15 minutt.')
 const [title,description,drills,criterion]=concept.steps[stage-1]
 return {id:'skill:'+conceptId,kind:'skill',name:concept.label,skill:{version:1,concept_id:conceptId,stage,total:concept.steps.length,title,description,drills:drills.split('\n').filter(Boolean),criterion,minutes,precaution:PRECAUTIONS[conceptId]||'Stopp ved smerte, svimmelheit eller tap av kontroll.'}}
}
export function skillBlock(part,index){
 if(!isSkillPart(part))throw Error('Ugyldig progresjonsdel.')
 // Rebuild from curated concept rather than trusting a malformed caller.
 const {skill,name}=makeSkillPart(part.skill.concept_id,part.skill.stage,part.skill.minutes)
 return {id:'session-skill-'+index,kind:'skill',skill,title:name+' · '+skill.title,format:SKILL_FORMAT,minutes:skill.minutes,items:[],flowPurpose:'build',flowReporting:'done',scoreMode:'none',transitionMode:'manual',transitionSeconds:0}
}
export function skillPracticeResult(block,status){
 if(!isSkillPart(block)||!['practiced','skipped'].includes(status))throw Error('Ugyldig gjennomføring.')
 return {skill_practice_status:status,phase:status==='practiced'?'FULLFØRT':'HOPPA OVER',hasStarted:status==='practiced',running:false,elapsed:0,laps:[],roundsCompleted:0}
}
export function skillPracticeRows(blocks=[],results={}){
 return blocks.flatMap((b,i)=>isSkillPart(b)&&['practiced','skipped'].includes(results[i]?.skill_practice_status)?[{block_id:b.id,concept_id:b.skill.concept_id,concept_version:b.skill.version,title:b.title,stage:b.skill.stage,status:results[i].skill_practice_status,planned_minutes:b.skill.minutes}]:[])
}

/** Reject malformed, foreign, duplicate or unsupported assessment records. Never show fake mastery. */
export function skillAssessmentRows(rows,memberId){
 if(!Array.isArray(rows)||!memberId)return []
 const counts=new Map()
 for(const r of rows){
  if(r?.member_id!==memberId||r?.concept_version!==1||!skillConcept(r.concept_id))continue
  counts.set(r.concept_id,(counts.get(r.concept_id)||0)+1)
 }
 return rows.filter(r=>{
  const c=skillConcept(r?.concept_id)
  return c&&r.member_id===memberId&&r.concept_version===1&&counts.get(r.concept_id)===1&&Number.isInteger(r.assessed_level)&&r.assessed_level>=0&&r.assessed_level<=c.steps.length
 })
}

/** A recommendation is not mastery. Never interpret a missing/foreign record as assessed. */
export function suggestedSkillStage(conceptId,rows=[],memberId){
 const concept=skillConcept(conceptId)
 if(!concept)return null
 const row=skillAssessmentRows(rows,memberId).find(r=>r.concept_id===conceptId)
 const level=row?.assessed_level
 const valid=Number.isInteger(level)&&level>=0&&level<=concept.steps.length
 return {stage:valid?Math.min(level+1,concept.steps.length):1,assessed:valid?level:null,complete:valid&&level===concept.steps.length}
}
