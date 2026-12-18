import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {buildPtSkillSession, ptSkillParts, ptSkillSourceId, updatePtSkillParts} from '../src/lib/ptSkillPlan.js'
import {suggestedSkillStage} from '../src/lib/skillProgressions.js'
import {buildTrainingSession} from '../src/lib/sessionComposer.js'

// Exercise the actual coach/member handlers with isolated, JSON round-tripping
// Supabase doubles. No React rendering, real RLS, live accounts or network.
const source=name=>readFileSync(new URL('../src/components/'+name,import.meta.url),'utf8')
function between(text,start,end){
 const a=text.indexOf(start),b=text.indexOf(end,a+start.length)
 assert.ok(a>=0&&b>a,'production handler boundary not found: '+start)
 return text.slice(a,b)
}
const save=between(source('PTStudio.jsx'),' async function saveSkillPlan(event)',' async function deleteSkillPlan(')
const launch=between(source('Training.jsx'),'    let live=true\n    async function launch(){','    launch()\n    return()=>{live=false}')
function loadHandler(code,name,env){
 return Function(...Object.keys(env),code+'\nreturn '+name)(...Object.values(env))
}

test('STUFENWERK: coach plans a skill, fresh member reads it, outsider cannot launch',async()=>{
 const coach='coach-fixture',member='member-fixture',outsider='outsider-fixture'
 const program='program-fixture',session='session-fixture',concept='wall-handstand'
 const part=(id,category='main')=>({id,name:id,category,format:'AMRAP',duration_minutes:5,timer_settings:{workout_schema:{format:'AMRAP',duration_seconds:300,items:[{exercise_name:'Air squat',reps:5,sort_order:1}]}}})
 const wod={...buildTrainingSession([part('warmup-fixture','warmup'),part('main-fixture')]),id:'original-wod',name:'Synthetic Intro 4'}
 const active={member_id:member,concept_id:concept,concept_version:1,assessed_level:0}
 let persisted=JSON.stringify({id:session,program_id:program,wod_id:wod.id,status:'planned',updated_at:'2026-12-08T00:00:00Z',archived_at:null,workout_log_id:null,estimated_minutes:20,workout_snapshot:{note:'preserve me'},pt_programs:{client_id:member,status:'active',archived_at:null}})
 const calls=[]
 const newBackend=actor=>({from(table){
   const filters=[]
   let patch
   const field=(r,k)=>k.split('.').reduce((v,p)=>v?.[p],r)
   const rows=()=>table==='pt_skill_progress'?[active]:table==='pt_program_sessions'?[JSON.parse(persisted)]:[]
   const matching=()=>rows().filter(r=>filters.every(([op,k,v])=>op==='in'?v.includes(field(r,k)):field(r,k)===v))
   const api={
     select(){return api},update(value){patch=value;return api},
     eq(k,v){filters.push(['eq',k,v]);return api},
     is(k,v){filters.push(['is',k,v]);return api},
     in(k,v){filters.push(['in',k,v]);return api},
     async maybeSingle(){
       calls.push({actor,table,filters,patch})
       const row=matching()[0]??null
       if(!patch)return {data:row,error:null}
       assert.equal(actor,coach)
       assert.equal(table,'pt_program_sessions')
       if(!row)return {data:null,error:null}
       persisted=JSON.stringify({...row,...patch,updated_at:'2026-12-08T00:01:00Z'})
       return {data:{id:row.id},error:null}
     },
     async single(){return api.maybeSingle()},
     then(resolve,reject){return Promise.resolve({data:matching(),error:null}).then(resolve,reject)}
   }
   return api
 }})
 const notices=[]
 const saveSkillPlan=loadHandler(save,'saveSkillPlan',{
   supabase:newBackend(coach),skillPlan:{clientId:member,programId:program,sessionId:session,conceptId:concept,stage:1,minutes:5,placement:'after-warmup'},
   authorizedClient:true,clientId:member,activeProgram:{id:program,client_id:member},wods:[wod],
   run:async fn=>{await fn();return true},setNotice:s=>notices.push(s),setSkillPlan:()=>{},setTab:()=>{},
   buildPtSkillSession,ptSkillParts,updatePtSkillParts,suggestedSkillStage
 })
 await saveSkillPlan({preventDefault(){}})
 const saved=JSON.parse(persisted)
 assert.equal(saved.estimated_minutes,25)
 assert.equal(saved.workout_snapshot.note,'preserve me')
 assert.deepEqual(saved.workout_snapshot.pt_skill_parts,[{conceptId:concept,stage:1,minutes:5,placement:'after-warmup'}])
 assert.equal(calls.filter(x=>x.patch).length,1)

 const launched=[]
 let link
 function newMemberLaunch(actor,linkedResult=false){
   return loadHandler(launch,'launch',{
     supabase:newBackend(actor),wod,launchProgramSessionId:session,memberId:actor,buildPtSkillSession,
     linkedResult,classStartedAt:null,launchPTAppointmentId:null,launchRetrospective:false,launchClassResult:false,launchClassSessionId:null,launchAssignmentId:null,
     startWorkout:(w,options)=>launched.push({w,options}),setClassSessionId:()=>{},
     setLaunchLinkContext:value=>{link=value},captureTrainingLaunchContext:v=>v,onLaunchConsumed:()=>{},setNotice:s=>notices.push(s)
   })()
 }
 await newMemberLaunch(member)
 assert.equal(launched.length,1,notices.at(-1)||'The member session did not launch')
 const w=launched[0].w
 assert.equal(ptSkillSourceId(w,session),wod.id)
 const blocks=w.timer_settings.workout_schema.wod_engine.blocks
 assert.ok(blocks[0].warmup_group)
 assert.equal(blocks[1].skill.concept_id,concept)
 assert.equal(blocks[1].skill.stage,1)
 assert.equal(blocks[2].format,'AMRAP')
 link=null
 await newMemberLaunch(member,true)
 assert.equal(launched.length,2,notices.at(-1))
 assert.equal(launched[1].options.autoStart,false)
 assert.equal(launched[1].options.forResult,true)
 assert.equal(link.launchProgramSessionId,session)
 assert.equal(ptSkillSourceId(launched[1].w,session),wod.id)
 const before=launched.length
 await newMemberLaunch(outsider,true)
 assert.equal(launched.length,before)
 await newMemberLaunch(outsider)
 assert.equal(launched.length,before)
 assert.match(notices.at(-1),/PT-øktplanen kunne ikkje stadfestast/)
 assert.equal(calls.filter(x=>x.patch).length,1)
 assert.equal(active.assessed_level,0)
 assert.equal(JSON.parse(persisted).wod_id,wod.id)
})
