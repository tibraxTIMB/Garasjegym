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
