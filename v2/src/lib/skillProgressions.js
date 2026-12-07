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
// Rettleiande dosering for øving, ikkje nye meistringskrav eller faste vektkrav.
const PRACTICE_GUIDANCE={
 "pullup": [
  "3 × 10–20 sek heng og 2 × 5 skuldertrekk. Kroppsvekt med fotstøtte; strake albogar i skuldertrekka.",
  "2–3 × 6–8 trekk. Vel TRX-vinkel med 2–3 reps i reserve; hald kroppen rett.",
  "3 × 3–5 reps. Bruk nok fotstøtte eller strikk til kontrollert trekk.",
  "2 × 2–3 senkingar på 3–5 sek. Bruk fotstøtte ved behov.",
  "3–5 enkeltforsøk med god pause. Kroppsvekt, inga ekstra vekt; stopp før teknikken sviktar."
 ],
 "clean": [
  "2 × 5 av kvar drill. Pinne først, så lett teknikkstong ved god kontroll; hald stonga tett.",
  "3 × 3 trekk frå heng med pinne eller lett teknikkstong; strekk hofte og kne før armane trekkjer.",
  "2 × 5 front squat og 3 × 2 mottaksdrill med pinne/lett stong; albogane fram, stabil heil fot.",
  "3 × 2–3 reps med lett teknikkstong; stonga tett, mjuke kne i mottaket.",
  "3 × 2 reps med same lette vekt som frå heng; ikkje auk før starten er jamn.",
  "3–5 enkeltreps med pause på ei allereie meistra lett vekt; vurder start, stangbane og mottak."
 ],
 "wall-handstand": [
  "Kroppsvekt; avlast handledda ved behov. Aktiv skulderstøtte.",
  "Kroppsvekt, korte hald. Press golvet frå deg og stopp før armane sviktar.",
  "Kroppsvekt på låg, stabil boks. Vel lågare høgd om trygg retur er vanskeleg.",
  "Kroppsvekt. Berre så høgt at kunden kan gå kontrollert tilbake; pause mellom forsøka.",
  "Kroppsvekt, korte forsøk. PT sikrar trygg retur; inga ekstra belastning.",
  "Kroppsvekt. God pause mellom forsøka; stopp før tap av skulderkontroll."
 ],
 "toes-to-bar": [
  "3 × 10–15 sek hollow hold og 2 × 5 dead bug per side. Kroppsvekt; stabil korsrygg.",
  "3 × 10–15 sek heng og 2 × 5 skuldertrekk. Bruk fotstøtte ved behov.",
  "3 × 3–5 kneløft. Kroppsvekt; roleg nedgang og stopp sving før neste rep.",
  "3 × 3–5 beinløft. Kroppsvekt; vel ei høgd kunden kontrollerer utan kip.",
  "3–5 enkeltreps med god pause. Kroppsvekt, inga ekstra vekt eller tvungen rørsle."
 ],
 "pistol": [
  "2 × 20 sek balanse per side, 2 × 5 ankelrørsler og 2 × 5 air squat. Kroppsvekt.",
  "2–3 × 3–5 per side. Kroppsvekt, høg boks og støtte ved behov; kontrollert nedgang.",
  "3 × 3–5 per side. Kroppsvekt; bruk nok TRX-støtte og hald kneet i fotretninga.",
  "3 × 3 per side. Kroppsvekt; vel bokshøgd med god kontroll, ikkje dropp ned.",
  "3 × 2–3 per side. Kroppsvekt; avgrens djupn eller bruk støtte ved behov."
 ],
 "push-jerk": [
  "3 × 3 hopp og landingar utan vekt. Kort, loddrett dip og stabil fotplassering.",
  "3 × 3 reps utan vekt. Hald overkroppen oppreist og driv med beina.",
  "3 × 3 reps utan vekt. Driv først, press under og stabiliser mottaket.",
  "3 × 2–3 reps med pinne først. Lett teknikkstong berre ved stabilt mottak; ingen maksløft."
 ],
 "snatch": [
  "2 × 5 av kvar drill med pinne. Tilpass grep og djupn; stabil overhead-posisjon først.",
  "3 × 3 med pinne eller lett teknikkstong. Stonga tett og kontrollert vending.",
  "3 × 2 med pinne eller svært lett teknikkstong. Vel trygg mottaksdjupn og stabil fot.",
  "3 × 2 frå heng med lett teknikkstong. God pause; same vekt ved ujamn teknikk.",
  "3–5 enkeltreps med ei allereie meistra lett vekt; ikkje auk vekt for å nå kriteriet."
 ],
 "double-under": [
  "3 × 15–20 sek utan tau. Små, mjuke hopp; stopp ved tap av rytme.",
  "3 × 15–20 sek med lett hoppetau. Små handleddsrørsler, rolege skuldrer.",
  "3 × 10 hopp med tau. Litt høgare loddrette hopp, ikkje trekk knea opp.",
  "5 korte forsøk med single-under mellom. Lett tau og god pause.",
  "3–5 korte sett med 2–5 forsøk med lett hoppetau. Avslutt før rytmen blir dårleg."
 ]
}
export const SKILL_CONCEPTS=[PULLUP_SKILL,...PT_FLOW_PRESETS.filter(p=>p.type==='progression').map(p=>({...p,label:p.label.split(' · ')[0],source:p.source||SOURCES[p.id]}))].map(c=>({...c,steps:c.steps.map(([title,description,drills,criterion],i)=>[title,description+' '+PRACTICE_GUIDANCE[c.id][i],drills,criterion])}))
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
