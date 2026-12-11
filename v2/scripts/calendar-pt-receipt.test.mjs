import test from 'node:test'
import assert from 'node:assert/strict'
import * as calendar from '../src/lib/calendarView.js'

const request={id:'attempt',created_by:'pt',client_id:'customer',title:'Teknikk',starts_at:'2026-12-14T10:30:00Z',duration_minutes:45,status:'planned'}
test('uncertain PT save checks the same ID before making another write',async()=>{
 let saved=null, writes=0, failRead=true
 const read=async id=>{assert.equal(id,request.id);return failRead?{error:{message:'timeout'}}:{data:saved}}
 const insert=async row=>{writes++;saved={...row};return {error:{message:'lost receipt'}}}
 await assert.rejects(calendar.saveCalendarPtAppointment(request,{read,insert}),/ikkje stadfesta/)
 failRead=false
 assert.deepEqual(await calendar.saveCalendarPtAppointment(request,{read,insert,retry:true}),request)
 assert.equal(writes,1)
})
test('wrong receipt is never success or overwritten',async()=>{
 let writes=0
 const read=async()=>({data:{...request,client_id:'different'}})
 const insert=async()=>{writes++;return {}}
 await assert.rejects(calendar.saveCalendarPtAppointment(request,{read,insert,retry:true}),/samsvarar ikkje/)
 assert.equal(writes,0)
})
test('a clean missing receipt retry keeps the ID and zero-result receipt is not success',async()=>{
 const seen=[]
 const read=async()=>({data:null})
 const insert=async row=>{seen.push(row.id);return {}}
 await assert.rejects(calendar.saveCalendarPtAppointment(request,{read,insert,retry:true}),/ikkje stadfesta/)
 assert.deepEqual(seen,['attempt'])
})
