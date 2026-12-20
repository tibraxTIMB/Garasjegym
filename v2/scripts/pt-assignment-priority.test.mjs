import assert from 'node:assert/strict'
import {test} from 'node:test'
import {orderOpenPtAssignments} from '../src/lib/ptAssignmentPriority.js'

const row=(id,scheduled_date,scheduled_time,status='assigned')=>({id,scheduled_date,scheduled_time,status})
const day='2026-12-10'
test('sorts active work by actual schedule instead of creation order',()=>{
 const source=[
   row('next week','2026-12-17','08:00'),row('weeks overdue','2026-12-01','08:00'),
   row('recently overdue','2026-12-09','08:00'),row('undated'),row('later today',day,'18:00'),
   row('early today',day,'09:00:00'),row('any time today',day),row('underway',null,null,'in_progress')
 ]
 assert.deepEqual(orderOpenPtAssignments(source,day).map(r=>r.id),[
  'underway','early today','later today','any time today','next week','undated','recently overdue','weeks overdue'
 ])
 assert.equal(source[0].id,'next week')
})
test('retains original order for equivalent priorities and does not treat a deadline as a scheduled slot',()=>{
 const a={...row('a'),due_date:day},b=row('b','not-a-date')
 assert.deepEqual(orderOpenPtAssignments([a,b],day),[a,b])
})

import {homeTaskSummary,selectHomeTasks,homeTaskKey} from '../src/lib/homeTaskSelection.js'
test('two assigned home workouts remain distinct and the alternate shows real date, duration and status',()=>{
 const underway={plan:false,ready:true,row:{id:'a',wod_id:'same',status:'in_progress',scheduled_date:day,wods:{duration_minutes:15}}}
 const upcoming={plan:false,ready:true,row:{id:'b',wod_id:'same',status:'assigned',due_date:'2026-12-12',wods:{duration_minutes:20}}}
 const date=({row})=>row.scheduled_date||row.due_date
 const format=d=>d.slice(8)+'. desember'
 const result=selectHomeTasks([upcoming,underway],null,false,date)
 assert.equal(result.total,2);assert.equal(homeTaskKey(result.current),'wod:a');assert.equal(homeTaskKey(result.visible[0]),'wod:b')
 assert.equal(homeTaskSummary(result.current,date(result.current),format),'10. desember · 15 min · Påbegynt')
 assert.equal(homeTaskSummary(result.visible[0],date(result.visible[0]),format),'12. desember · 20 min · Tildelt')
 const switched=selectHomeTasks([upcoming,underway],'wod:b',false,date)
 assert.equal(homeTaskSummary(switched.visible[0],date(switched.visible[0]),format),'10. desember · 15 min · Påbegynt')
 assert.equal(homeTaskSummary({plan:true,ready:false,row:{flowReason:'Ventar på PT-godkjenning'}},null,format),'Ventar på PT-godkjenning')
 assert.equal(homeTaskSummary({plan:false,ready:true,row:{status:'assigned'}},null,format),'Tildelt')
})


import {readFileSync} from 'node:fs'
test('member workout entry points honour active-session and launch locks',()=>{
 const source=readFileSync(new URL('../src/components/MyTraining.jsx',import.meta.url),'utf8')
 const handler=source.match(/function openMemberWod\([^)]*\)\{[^\n]*\}/)?.[0]
 assert.ok(handler)
 const calls=[];const open=(disabled,locked)=>Function('launchDisabled','launchLock','onOpenWod',handler+';return openMemberWod')(disabled,{current:locked},(...args)=>calls.push(args))
 open(true,false)('wod','assignment');open(false,true)('wod','assignment');open(false,false)(null,'assignment')
 assert.deepEqual(calls,[])
 open(false,false)('wod','assignment');open(false,false)('daily')
 assert.deepEqual(calls,[['wod','assignment'],['daily',null]])
 assert.equal((source.match(/onOpenWod\?\.\(/g)||[]).length,1)
 assert.ok(source.includes('disabled={launchDisabled||launching||!day.wod_id} onClick={() => openMemberWod(day.wod_id, null)}'))
 assert.ok(source.includes('disabled={launchDisabled||launching||!assignment.wod_id} onClick={() => openMemberWod(assignment.wod_id, assignment.id)}'))
 assert.ok(source.includes("canOpen={entry=>!launchDisabled&&!launching&&"))
 assert.equal((source.match(/disabled=\{launching\}/g)||[]).length,0)
})
