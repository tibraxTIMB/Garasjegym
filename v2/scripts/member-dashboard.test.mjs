import test from 'node:test'
import assert from 'node:assert/strict'
import {deriveMemberDashboard} from '../src/lib/memberDashboard.js'
import {SKILL_CONCEPTS} from '../src/lib/skillProgressions.js'

const memberId='member-a',other='member-b',now=new Date('2026-12-09T13:00:00Z')
const derive=snapshot=>deriveMemberDashboard({memberId,now,snapshot:{memberId,...snapshot}})
const plan=(id,program_type,extra={})=>({id,client_id:memberId,title:id,program_type,status:'active',flow_unlock_mode:'sequence',...extra})
const session=(id,program_id,sequence_no,extra={})=>({id,program_id,sequence_no,title:id,status:'planned',session_kind:'training',...extra})
const workout=(id,workout_date,result_data={completed:true},extra={})=>({id,workout_date,result_data,...extra})
test('unavailable and a verified empty collection are distinct; stale member snapshot rejected',()=>{
 const wrong=deriveMemberDashboard({memberId,now,snapshot:{memberId:other,activeAssignmentCount:12,programs:[]}})
 assert.deepEqual(wrong,{activePlans:null,intro:null,assignments:null,latestSkill:null,activeSkills:[],courses:[],week:null,latestRecord:null})
 assert.equal(derive({}).assignments,null)
 assert.deepEqual(derive({programs:[],assignments:[],activeAssignmentCount:0}).activePlans,[])
 assert.deepEqual(derive({assignments:[],activeAssignmentCount:0}).assignments,{items:[],total:0})
})
test('real intro totals exclude rest, information, archived, foreign, and separate skill/course',()=>{
 const intro=plan('Introkurs','intro'),course=plan('Progression course','progression')
 const input={programs:[intro,course,plan('other intake','intro',{client_id:other}),plan('old','intro',{archived_at:'2026-11-01'}),plan('pause','training_plan',{status:'paused'})],
 sessions:[session('1',intro.id,1,{status:'completed'}),session('2',intro.id,2),session('info',intro.id,3,{session_kind:'information'}),session('rest',intro.id,4,{session_kind:'rest'}),session('old',intro.id,5,{archived_at:'2026-12-01'}),session('foreign',intro.id,6,{member_id:other}),session('separate',course.id,1)]}
 const res=derive(input)
 assert.deepEqual(res.activePlans.map(p=>p.id),['Introkurs','Progression course'])
 assert.deepEqual(res.intro,{id:'Introkurs',title:'Introkurs',completed:1,total:2,percent:50,next:{id:'2',title:'2',ordinal:2}})
 assert.equal(derive({programs:[intro],sessions:[]}).intro,null)
 assert.equal(derive({programs:[course],sessions:input.sessions}).intro,null)
 input.sessions[0]={...input.sessions[0],flow_requires_approval:true}
 assert.equal(derive(input).intro.next,null)
})
test('assignment preview is not a count unless exact member count was supplied',()=>{
 const assignments=[{id:'a',status:'assigned',due_date:'2026-12-10',wods:{name:'Real name'}},{id:'b',status:'in_progress',member_id:other},{id:'c',status:'completed'}]
 assert.deepEqual(derive({assignments}).assignments,{total:null,items:[{id:'a',status:'assigned',dueDate:'2026-12-10',title:'Real name'}]})
 assert.equal(derive({assignments,activeAssignmentCount:7}).assignments.total,7)
 assert.equal(derive({assignments,activeAssignmentCount:0}).assignments.total,null)
})
test('latest skill uses the actual versioned member assessment, including real level zero',()=>{
 const concept=SKILL_CONCEPTS[0]
 const own={member_id:memberId,concept_id:concept.id,concept_version:1,assessed_level:0,assessed_at:'2026-12-07T20:00:00Z'}
 const foreign={...own,member_id:other,assessed_level:1,assessed_at:'2026-12-08T20:00:00Z'}
 assert.deepEqual(derive({skills:[own,foreign]}).latestSkill,{id:concept.id,title:concept.label,level:0,total:concept.steps.length,nextTitle:concept.steps[0][0],assessedAt:own.assessed_at})
 assert.equal(derive({skills:[{...own,assessed_at:'broken'}]}).latestSkill,null)
 assert.equal(derive({skills:[own,own]}).latestSkill,null)
})
test('covered Oslo week counts only confirmed finishes and compares equal elapsed weekdays',()=>{
 const workouts=[workout('a','2026-12-07'),workout('b','2026-12-08',{completion_status:'completed'}),workout('a','2026-12-07'),
 workout('c','2026-12-09',{completed:false}),workout('d','2026-12-09',{completed:true,completion_status:'time_cap'}),workout('e','2026-12-09',{}),workout('explicit-cap','2026-12-09',{completed:true,time_cap_reached:true}),workout('explicit-partial','2026-12-09',{completed:true,completion_status:'partial'}),workout('future','2026-12-10'),
 workout('past1','2026-12-02'),workout('past2','2026-12-05'),workout('foreign','2026-12-09',undefined,{member_id:other}),workout('invalid','2026-11-31')]
 const week=derive({workouts,historyCompleteSince:'2026-11-30'}).week
 assert.deepEqual(week,{start:'2026-12-07',today:'2026-12-09',completed:2,previousComparableCount:1,delta:1,days:[1,1,0,null,null,null,null],previousWeeks:null})
 assert.equal(derive({workouts,historyCompleteSince:'2026-12-07'}).week.delta,null)
 assert.equal(derive({workouts}).week,null)
 assert.equal(derive({workouts,historyCompleteSince:'2026-12-08'}).week,null)
 assert.equal(derive({workouts,historyCompleteSince:'2026-11-31'}).week,null)
 assert.equal(derive({workouts:[],historyCompleteSince:'2026-11-30'}).week.completed,0)
})
test('week switches Monday in Oslo even while UTC is still Sunday',()=>{
 const week=deriveMemberDashboard({memberId,now:new Date('2026-12-06T23:30:00Z'),snapshot:{memberId,workouts:[],historyCompleteSince:'2026-11-30'}}).week
 assert.equal(week.start,'2026-12-07')
 assert.deepEqual(week.days,[0,null,null,null,null,null,null])
})

test('finished intro and skills leave the home independently; a new course and simultaneous skills appear',()=>{
 const c=SKILL_CONCEPTS[0],h=SKILL_CONCEPTS.find(x=>x.id==='wall-handstand')
 const progress=(concept,level)=>({member_id:memberId,concept_id:concept.id,concept_version:1,assessed_level:level,assessed_at:'2026-12-08T15:30:00Z'})
 const prior=plan('intro','intro'),newCourse=plan('course','course')
 const base={programs:[prior,newCourse],sessions:[session('past','intro',1,{status:'completed'}),session('next','course',1)],skills:[progress(c,c.steps.length),progress(h,2)]}
 const projection=derive(base)
 assert.equal(projection.intro,null)
 assert.deepEqual(projection.courses.map(row=>row.id),['course'])
 assert.deepEqual(projection.activeSkills.map(row=>row.id),[h.id])
 assert.equal(derive({...base,skills:[progress(c,0),progress(h,2)]}).activeSkills.length,2)
 assert.equal(derive({...base,skills:[progress(h,h.steps.length)]}).activeSkills.length,0)
 assert.equal(base.sessions[0].status,'completed')
})
test('four full covered weeks never include this week; the latest PR must be own and valid',()=>{
 const pr={member_id:memberId,exercise_name:'Markløft',unit:'kg',result:'50',record_date:'2026-12-04'}
 const workouts=[workout('a','2026-11-09'),workout('b','2026-11-29'),workout('c','2026-12-06'),workout('d','2026-12-08')]
 const projection=derive({workouts,historyCompleteSince:'2026-11-09',records:[pr]})
 assert.deepEqual(projection.week.previousWeeks,[1,0,1,1])
 assert.deepEqual(projection.latestRecord,{exercise:'Markløft',unit:'kg',result:'50',day:'2026-12-04'})
 assert.equal(derive({records:[{...pr,member_id:other}]}).latestRecord,null)
 assert.equal(derive({records:[{...pr,record_date:'2026-12-31'}]}).latestRecord,null)
})
