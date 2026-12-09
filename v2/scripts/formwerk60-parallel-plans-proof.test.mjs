// Source-level QA reproduction only. These simultaneous rows intentionally model
// the UI state that the current database does not permit. No backend calls.
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ptFlowRows, ptNextAction} from '../src/lib/ptFlow.js'

const studio=readFileSync(new URL('../src/components/PTStudio.jsx',import.meta.url),'utf8')
const line=name=>{
 const found=studio.split('\n').find(row=>row.trimStart().startsWith('const '+name+' =')||row.trimStart().startsWith('const '+name+'='))
 assert.ok(found,'Missing PTStudio selector: '+name)
 return found
}
const trainer=new Function('programs','sessions','clientId','ptFlowRows','ptNextAction',
 ['activeProgram','clientSessions','flowClientRows','nextAction'].map(line).join('\n')+
 '\nreturn {activeProgram,clientSessions,flowClientRows,nextAction}')
const member=new Function('programs','profile',
 ['myPrograms','myActivePrograms'].map(line).join('\n')+'\nreturn myActivePrograms')
const a='fixture-client-a',b='fixture-client-b'
const plan=(id,client_id,program_type,created_at,extra={})=>({id,client_id,program_type,created_at,status:'active',flow_unlock_mode:'sequence',...extra})
const intro=plan('intro-a',a,'intro','2026-12-01')
const course=plan('progression-a',a,'progression','2026-12-05')
const foreign=plan('intro-b',b,'intro','2026-12-09')
const archived=plan('old-a',a,'intro','2026-12-08',{archived_at:'2026-12-09'})
const paused=plan('paused-a',a,'course','2026-12-07',{status:'paused'})
const programs=[intro,foreign,archived,paused,course]
const row=(id,program_id,sequence_no,extra={})=>({id,program_id,sequence_no,week_no:1,day_no:1,status:'planned',title:id,session_kind:'training',wod_id:'same-wod',...extra})
const introFirst=row('intro-1',intro.id,1,{status:'completed',flow_requires_approval:true})
const introNext=row('intro-2',intro.id,2)
const courseFirst=row('progression-1',course.id,1)
const courseNext=row('progression-2',course.id,2)
const foreignFirst=row('foreign-1',foreign.id,1)
const sessions=[courseNext,introNext,foreignFirst,introFirst,courseFirst]

test('current trainer overview and calendar expose newest same-client active plan only',()=>{
 const outcome=trainer(programs,sessions,a,ptFlowRows,ptNextAction)
 assert.equal(outcome.activeProgram.id,course.id)
 assert.deepEqual(outcome.clientSessions.map(r=>r.id),[courseFirst.id,courseNext.id])
 assert.equal(outcome.nextAction.next.id,courseFirst.id)
 assert.match(studio,/program=\{activeProgram\} plan=\{flowClientRows\}/)
 assert.equal(trainer(programs,sessions,b,ptFlowRows,ptNextAction).activeProgram.id,foreign.id)
 assert.equal(trainer(programs,sessions,'unknown',ptFlowRows,ptNextAction).activeProgram,undefined)
})
test('member plan page would map both own active plans, not another client or inactive plan',()=>{
 assert.deepEqual(member(programs,{id:a}).map(p=>p.id),[intro.id,course.id])
 assert.deepEqual(member(programs,{id:b}).map(p=>p.id),[foreign.id])
 assert.match(studio,/myActivePrograms\.map\(p=>/)
 assert.match(studio,/s\.program_id===p\.id&&!s\.archived_at/)
})
test('approval and same-WOD rows remain independently scoped by exact program',()=>{
 assert.deepEqual(ptFlowRows(intro,sessions,'2026-12-09').map(s=>[s.id,s.flowState]),[['intro-1','review'],['intro-2','locked']])
 assert.deepEqual(ptFlowRows(course,sessions,'2026-12-09').map(s=>[s.id,s.flowState]),[['progression-1','ready'],['progression-2','locked']])
 const approved=sessions.map(s=>s.id==='intro-1'?{...s,flow_approved:true}:s)
 assert.equal(ptNextAction(ptFlowRows(intro,approved,'2026-12-09')).next.id,introNext.id)
 assert.deepEqual(ptFlowRows(course,approved,'2026-12-09'),ptFlowRows(course,sessions,'2026-12-09'))
 assert.deepEqual(ptFlowRows(foreign,sessions,'2026-12-09').map(s=>s.id),[foreignFirst.id])
})
