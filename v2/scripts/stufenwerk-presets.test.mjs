import test from 'node:test'
import assert from 'node:assert/strict'
import {PT_FLOW_PRESETS,getPtFlowPreset} from '../src/lib/ptFlowPresets.js'
test('eight progression concepts include seven reusable presets and existing pull-up flow',()=>{
 const presets=PT_FLOW_PRESETS.filter(x=>x.type==='progression')
 assert.equal(presets.length,7)
 assert.equal(new Set(presets.map(x=>x.id)).size,7)
 for(const p of presets){
  const mapped=getPtFlowPreset(p.id)
  assert.equal(mapped.draft.template_type,'progression')
  assert.ok(mapped.steps.length>=4&&mapped.steps.length<=6)
  for(const s of mapped.steps){assert.ok(s.title&&s.description&&s.exercises&&s.criteria);assert.equal(s.wod_id,'')}
 }
 for(const id of ['toes-to-bar','pistol','push-jerk','snatch','double-under']){
  assert.match(PT_FLOW_PRESETS.find(x=>x.id===id).source,/^https:\/\/www\.crossfit\.com\//)
 }
})

import {SKILL_CONCEPTS,makeSkillPart,isSkillPart,skillPracticeResult,skillPracticeRows,suggestedSkillStage,skillAssessmentRows} from '../src/lib/skillProgressions.js'
import {buildTrainingSession,moveSessionWod} from '../src/lib/sessionComposer.js'
import {readFileSync} from 'node:fs'
test('all eight concepts create bounded, non-WOD practice snapshots',()=>{
 assert.equal(SKILL_CONCEPTS.length,8)
 assert.equal(new Set(SKILL_CONCEPTS.map(c=>c.id)).size,8)
 for(const c of SKILL_CONCEPTS){
  assert.match(c.source,/^https:\/\//)
  for(let n=1;n<=c.steps.length;n++){
   const p=makeSkillPart(c.id,n)
   assert.ok(isSkillPart(p));assert.equal(p.skill.stage,n);assert.equal(p.skill.minutes,10)
   assert.ok(p.skill.drills.length&&p.skill.criterion);assert.equal(p.timer_settings,undefined)
  }
  assert.throws(()=>makeSkillPart(c.id,0));assert.throws(()=>makeSkillPart(c.id,c.steps.length+1))
 }
 assert.throws(()=>makeSkillPart('unknown',1));assert.throws(()=>makeSkillPart('pullup',1,100))
})
test('mixed session keeps WOD references and exercise rows distinct from skill practice',()=>{
 const fixture=(id,category='main')=>({id,name:id,category,format:'AMRAP',duration_minutes:5,timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:300,items:[{exercise_name:'Air squat',reps:5,sort_order:1}]}}})
 const warm=fixture('warm','warmup'),wod=fixture('main'),skill=makeSkillPart('pullup',2)
 const snapshot=JSON.stringify([warm,wod])
 const session=buildTrainingSession([warm,skill,wod]),schema=session.timer_settings.workout_schema
 assert.deepEqual(session.session_wod_ids,['warm','main'])
 assert.deepEqual(session.session_wod_names,['warm','main'])
 assert.equal(schema.items.length,2)
 const blocks=schema.wod_engine.blocks
 assert.equal(blocks.length,3)
 assert.ok(isSkillPart(blocks[1]));assert.equal(blocks[1].format,'Progresjon')
 assert.equal(blocks[1].items.length,0);assert.equal(blocks[1].scoreMode,'none')
 assert.equal(blocks[1].source_wod_id,undefined)
 assert.equal(blocks[1].transitionMode,'manual')
 assert.equal(blocks[1].duration_seconds,600)
 assert.equal(schema.duration_seconds,1200)
 assert.equal(JSON.stringify([warm,wod]),snapshot)
 assert.deepEqual(moveSessionWod(['warm',skill.id,'main'],1,1),['warm','main',skill.id])
 assert.throws(()=>buildTrainingSession([skill]))
 assert.equal(buildTrainingSession([wod]),wod)
 const outcome=skillPracticeResult(blocks[1],'practiced')
 assert.equal(outcome.elapsed,0);assert.equal(outcome.roundsCompleted,0)
 assert.equal(outcome.assessed_level,undefined)
 assert.throws(()=>skillPracticeResult(blocks[1],'approved'))
 assert.deepEqual(skillPracticeRows(blocks,{}),[])
 const saved=skillPracticeRows(blocks,{1:outcome})
 assert.equal(saved.length,1);assert.equal(saved[0].stage,2);assert.equal(saved[0].status,'practiced')
 assert.equal(saved[0].assessed_level,undefined)
 assert.equal(skillPracticeRows(blocks,{1:skillPracticeResult(blocks[1],'skipped')})[0].status,'skipped')
})
test('mastery storage candidate restricts direct writes to authorized coaches, never the customer',()=>{
 const sql=readFileSync(new URL('../supabase/preflight/stufenwerk_skill_progress_candidate.sql',import.meta.url),'utf8')
 assert.match(sql,/ENABLE ROW LEVEL SECURITY/)
 assert.match(sql,/GRANT UPDATE \(assessed_level,assessed_by\)/)
 assert.match(sql,/app_private\.is_pt_coach_for_member\(member_id\)/)
 assert.match(sql,/member_id<>\(SELECT auth\.uid\(\)\)/)
 assert.match(sql,/assessed_by=\(SELECT auth\.uid\(\)\)/)
 assert.doesNotMatch(sql,/SECURITY DEFINER/)
})

test('suggested practice stages are member- and version-specific and do not approve mastery',()=>{
 const row={member_id:'member-a',concept_id:'pullup',concept_version:1,assessed_level:2}
 assert.deepEqual(suggestedSkillStage('pullup',[row],'member-a'),{stage:3,assessed:2,complete:false})
 assert.deepEqual(suggestedSkillStage('pullup',[row],'member-b'),{stage:1,assessed:null,complete:false})
 assert.deepEqual(suggestedSkillStage('pullup',[{...row,concept_version:2}],'member-a'),{stage:1,assessed:null,complete:false})
 assert.deepEqual(suggestedSkillStage('pullup',[{...row,assessed_level:5}],'member-a'),{stage:5,assessed:5,complete:true})
 assert.deepEqual(suggestedSkillStage('pullup',[{...row,assessed_level:99}],'member-a'),{stage:1,assessed:null,complete:false})
 assert.equal(suggestedSkillStage('unknown',[row],'member-a'),null)
})

test('PT practice handoff never replaces the workout owner or a live session',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const app=read('../src/App.jsx'),training=read('../src/components/Training.jsx'),composer=read('../src/components/SessionComposer.jsx')
 assert.match(app,/onPracticeSkill=\{!trainingLaunchLocked&&!localSessionOpen&&!officeMode/)
 assert.match(app,/setSkillLaunch\(\{part,actorId:session.user.id\}\)/)
 assert.match(training,/skillLaunch.actorId===memberId&&\['home','choose'\].includes\(mode\)/)
 assert.match(training,/member_id:memberId,save_token:saveToken/)
 assert.match(composer,/resultat blir ikkje lagra på kunden/)
 assert.match(composer,/if\(category!=='skill'\|\|!memberId\|\|isSkillPart\(initialSkill\)\)return/)
})


test('FREIWERK exposes separate coach/member skill panels and historical practice',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const pt=read('../src/components/PTStudio.jsx'),history=read('../src/components/WorkoutDetail.jsx')
 assert.match(pt,/<SkillProgress key=\{'skill-'\+clientId\}/)
 assert.match(pt,/<SkillProgress key=\{'my-skill-'\+profile.id\}/)
 const clientPanel=pt.split("<SkillProgress key={'skill-'+clientId}")[1].split('/>')[0]
 assert.match(clientPanel,/memberId=\{clientId\}/)
 assert.match(clientPanel,/actorId=\{profile.id\}/)
 assert.doesNotMatch(clientPanel,/onPractice|onPracticeSkill/)
 const panel=read('../src/components/SkillProgress.jsx')
 assert.match(panel,/Start ny progresjon/)
 assert.match(panel,/<progress value=\{row\.assessed_level\} max=\{count\}/)
 assert.match(panel,/Fullførte progresjonar/)
 assert.match(panel,/insert\(\{\.\.\.patch,member_id:memberId,concept_id:selected,concept_version:1\}\)/)
 assert.match(history,/Øvingshistorikk, ikkje PT-godkjend meistring/)
})


test('invalid and conflicting assessment records never become displayed mastery',()=>{
 const row={member_id:'a',concept_id:'pullup',concept_version:1,assessed_level:2}
 assert.deepEqual(skillAssessmentRows([row],'a'),[row])
 for(const invalid of [null,{...row,member_id:'b'},{...row,concept_version:2},{...row,assessed_level:99},{...row,assessed_level:1.5},{...row,assessed_level:'2'},{...row,concept_id:'unknown'}])assert.deepEqual(skillAssessmentRows([invalid],'a'),[])
 assert.deepEqual(skillAssessmentRows([row,{...row,assessed_level:3}],'a'),[])
 assert.equal(suggestedSkillStage('pullup',[row,{...row,assessed_level:3}],'a').assessed,null)
 assert.deepEqual(skillAssessmentRows(null,'a'),[])
})
test('assessment corrections use shared confirmation and stale requests cannot save',()=>{
 const panel=readFileSync(new URL('../src/components/SkillProgress.jsx',import.meta.url),'utf8')
 assert.match(panel,/skillAssessmentRows\(data,memberId\)/)
 assert.match(panel,/await confirmation\.ask/)
 assert.match(panel,/!ok\|\|ticket!==generation\.current/)
 assert.doesNotMatch(panel,/window\.confirm/)
 const composer=readFileSync(new URL('../src/components/SessionComposer.jsx',import.meta.url),'utf8')
 assert.match(composer,/delete next\[w\.id\]/)
 assert.match(composer,/gg-skill-drill-list/)
})


test('session launch freezes queue and rejects an invalid assessment set',()=>{
 const s=readFileSync(new URL('../src/components/SessionComposer.jsx',import.meta.url),'utf8')
 assert.match(s,/const valid=skillAssessmentRows\(data,memberId\)/)
 assert.match(s,/!Array\.isArray\(data\)\|\|valid\.length!==data\.length/)
 assert.match(s,/rows:unavailable\?\[\]:valid/)
 assert.match(s,/function toggle\(w\)\{if\(startLock\.current\)return/)
 assert.match(s,/function addSkill\(concept,stage,duration\)\{if\(startLock\.current\)return/)
 assert.match(s,/aria-label="Tilbake til ØKT" disabled=\{starting\}/)
 assert.match(s,/disabled=\{starting\|\|i===0\}/)
 assert.match(s,/disabled=\{starting\|\|i===queue\.length-1\}/)
})

 test('practice guidance covers every stage without changing assessment thresholds',()=>{
 for(const c of SKILL_CONCEPTS){
 const original=c.id==='pullup'?null:PT_FLOW_PRESETS.find(p=>p.id===c.id)
 for(let i=0;i<c.steps.length;i++){
 const part=makeSkillPart(c.id,i+1)
 assert.ok(!part.skill.description.includes('undefined'))
 assert.match(part.skill.description,/kroppsvekt|vekt|fotstøtte|strikk|TRX|pinne|stong|tau/i)
 if(original)assert.equal(part.skill.criterion,original.steps[i][3])
 assert.equal(part.skill.stage,i+1)
 }
 }
})

test('optional appointment skill persists a real plan row, not a WOD or approval',async()=>{
 const {appointmentSkillRow,readAppointmentSkill}=await import('../src/lib/appointmentSkill.js')
 const row=appointmentSkillRow('appointment-a','pullup',2,5,'technique',0)
 const part=readAppointmentSkill(row)
 assert.equal(row.session_id,'appointment-a')
 assert.equal(row.phase,'technique')
 assert.equal(row.sets,null)
 assert.equal(part.skill.stage,2)
 assert.equal(part.skill.minutes,5)
 assert.equal('assessed_level' in row,false)
 assert.equal('wod_id' in row,false)
 assert.equal(readAppointmentSkill({...row,notes:'Normal trainer note'}),null)
 assert.equal(readAppointmentSkill({...row,reps:'20 min'}),null)
 assert.throws(()=>appointmentSkillRow('appointment-a','pullup',2,5,'main',0))
})

import {ptSkillParts,updatePtSkillParts,removePtSkillPart,buildPtSkillSession,ptSkillSourceId} from '../src/lib/ptSkillPlan.js'
test('customer PT skill parts are validated, reorderable, non-WOD and preserve plan linkage',()=>{
 const fixture=(id,category='main')=>({id,name:id,category,format:'AMRAP',duration_minutes:5,timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:300,items:[{exercise_name:'Air squat',reps:5,sort_order:1}]}}})
 const original={...buildTrainingSession([fixture('warm','warmup'),fixture('main')]),id:'planned-wod',name:'PT session'}
 const frozen=JSON.stringify(original)
 const first={conceptId:'wall-handstand',stage:1,minutes:5,placement:'after-warmup'}
 const second={conceptId:'pullup',stage:2,minutes:10,placement:'finish'}
 const parts=updatePtSkillParts({pt_skill_parts:[first]},second)
 assert.equal(parts.length,2)
 const session=buildPtSkillSession(original,{pt_skill_parts:parts}),blocks=session.timer_settings.workout_schema.wod_engine.blocks
 assert.equal(blocks.length,4)
 assert.ok(blocks[0].warmup_group)
 assert.equal(blocks[1].skill.concept_id,'wall-handstand')
 assert.equal(blocks[2].format,'AMRAP')
 assert.equal(blocks[3].skill.concept_id,'pullup')
 assert.equal(session.timer_settings.workout_schema.items.length,2)
 assert.deepEqual(session.session_wod_ids,['planned-wod'])
 assert.equal(ptSkillSourceId(session,'program-session'),'planned-wod')
 assert.equal(ptSkillSourceId(session,null),null)
 assert.equal(JSON.stringify(original),frozen)
 assert.equal(buildPtSkillSession(original,{}),original)
 assert.equal(updatePtSkillParts({pt_skill_parts:parts},{...first,minutes:10}).length,2)
 assert.deepEqual(removePtSkillPart({pt_skill_parts:parts},'pullup'),[first])
 assert.throws(()=>ptSkillParts({pt_skill_parts:[first,first]}))
 assert.throws(()=>ptSkillParts({pt_skill_parts:[{...first,stage:0}]}))
 assert.throws(()=>ptSkillParts({pt_skill_parts:[{...first,placement:'unknown'}]}))
 assert.equal(skillPracticeRows(blocks,{1:skillPracticeResult(blocks[1],'practiced')})[0].stage,1)
})
test('PT planning checks active customer and current next step, and links training save to source',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const studio=read('../src/components/PTStudio.jsx'),training=read('../src/components/Training.jsx')
 assert.match(studio,/onPlanPractice=\{activeProgram&&clientSessions\.some\(s=>s\.status==='planned'&&s\.wod_id&&!s\.workout_log_id\)\?openSkillPlan:undefined\}/)
 assert.match(studio,/row\?\.id!==draft\.sessionId\|\|row\.program_id!==draft\.programId/)
 assert.match(studio,/draft\.clientId!==clientId/)
 assert.match(studio,/next\.stage!==draft\.stage/)
 assert.match(studio,/\.eq\('updated_at',row.updated_at\)/)
 assert.match(training,/\.eq\('pt_programs.client_id',memberId\)/)
 assert.match(training,/buildPtSkillSession\(wod,data.workout_snapshot\)/)
 assert.match(training,/source_wod_id:ptSkillSourceId\(source,launchLinkContext.programSessionId\)/)
})

import {appointmentSkillRow,loadAppointmentSkillWorkout,ptAppointmentSourceId} from '../src/lib/appointmentSkill.js'
const apptWodPart=(id,category='main')=>({id,name:id,category,format:'AMRAP',duration_minutes:5,timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:300,items:[{exercise_name:'Air squat',reps:5,sort_order:1}]}}})
const apptWod={...buildTrainingSession([apptWodPart('warm','warmup'),apptWodPart('main')]),id:'fixture-wod',name:'Synthetic PT'}
const apptReceipt={id:'appointment-a',client_id:'client-a',status:'planned',wod_ids:[apptWod.id]}
const apptRequest={appointmentId:'appointment-a',memberId:'client-a',wod:apptWod}
const ordinaryRow={session_id:'appointment-a',phase:'main',exercise_name:'Air squat',reps:'5',notes:'Ordinary note'}
const apptRows=[appointmentSkillRow('appointment-a','wall-handstand',1,5,'technique',0),ordinaryRow,appointmentSkillRow('appointment-a','pullup',2,10,'cooldown',2)]
function apptDb(row=apptReceipt,rows=apptRows,failedTable=null){
 const calls=[]
 return {calls,from(table){
  calls.push(['from',table]);const error=table===failedTable?'mock read failure':null
  return {select(x){calls.push(['select',x]);return this},eq(k,v){calls.push(['eq',k,v]);return this},in(k,v){calls.push(['in',k,v]);return this},
   maybeSingle:async()=>({data:row,error}),order:async k=>{calls.push(['order',k]);return {data:rows,error}}}
 }}
}
test('owned current PT appointment loads only its optional skill rows into its existing WOD',async()=>{
 const db=apptDb(),frozen=JSON.stringify(apptWod),loaded=await loadAppointmentSkillWorkout(db,apptRequest)
 const blocks=loaded.timer_settings.workout_schema.wod_engine.blocks
 assert.ok(blocks[0].warmup_group);assert.equal(blocks[1].skill.concept_id,'wall-handstand');assert.equal(blocks[2].format,'AMRAP');assert.equal(blocks[3].skill.concept_id,'pullup')
 assert.equal(ptAppointmentSourceId(loaded),apptWod.id);assert.equal(loaded.pt_program_wod_id,undefined);assert.equal(ptAppointmentSourceId({...loaded,session_wod_ids:['different']}),null)
 assert.equal(JSON.stringify(apptWod),frozen);assert.ok(db.calls.some(x=>x.join()==='eq,client_id,client-a'));assert.ok(db.calls.some(x=>x.join()==='eq,session_id,appointment-a'))
 assert.equal(await loadAppointmentSkillWorkout(apptDb(apptReceipt,[ordinaryRow]),apptRequest),apptWod)
 assert.equal(await loadAppointmentSkillWorkout(apptDb(apptReceipt,[]),apptRequest),apptWod)
})
test('PT appointment launch rejects unowned, stale, inconsistent and failed reads',async()=>{
 const cases=[apptDb(null),apptDb({...apptReceipt,client_id:'different'}),apptDb({...apptReceipt,id:'different'}),apptDb({...apptReceipt,status:'cancelled'}),apptDb({...apptReceipt,wod_ids:['different']}),apptDb({...apptReceipt,wod_ids:[apptWod.id,'other']}),apptDb(apptReceipt,apptRows,'pt_sessions'),apptDb(apptReceipt,apptRows,'pt_session_exercises'),apptDb(apptReceipt,[{...apptRows[0],session_id:'different'}]),apptDb(apptReceipt,null),apptDb(apptReceipt,[apptRows[0],apptRows[0]])]
 for(const db of cases)await assert.rejects(loadAppointmentSkillWorkout(db,apptRequest))
 assert.equal(cases[1].calls.filter(c=>c[0]==='from').length,1)
})
