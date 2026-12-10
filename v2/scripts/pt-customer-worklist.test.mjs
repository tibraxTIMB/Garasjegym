import test from 'node:test'
import assert from 'node:assert/strict'
import {buildPtCustomerWorklist as build} from '../src/lib/ptCustomerWorklist.js'
const members=Array.from({length:15},(_,i)=>({id:`c${i+1}`,display_name:`Kunde ${i+1}`}))
const programs=[
 {id:'active',client_id:'c14',status:'active',created_at:'2026-12-10',flow_unlock_mode:'sequence'},
 {id:'older',client_id:'c14',status:'active',created_at:'2026-12-09',flow_unlock_mode:'sequence'},
 {id:'archived',client_id:'c12',status:'active',archived_at:'2026-12-10',flow_unlock_mode:'sequence'},
 {id:'other',client_id:'outsider',status:'active',flow_unlock_mode:'sequence'},
]
const review=(program_id,props={})=>({id:program_id,program_id,status:'completed',flow_requires_approval:true,...props})
const sessions=[review('active'),review('older'),review('archived'),review('other'),review('active',{id:'approved',flow_approved:true}),review('active',{id:'information',session_kind:'information'}),review('active',{id:'deleted',archived_at:'2026-12-10'})]
const checkins=['submitted','submitted','reviewed','pending'].map(status=>({member_id:'c15',status})).concat({member_id:'outsider',status:'submitted'})
const fixture={programs,sessions,checkins,checkinsReady:true,plansReady:true}
test('only real outstanding actions lead a roster of 15',()=>{
 const rows=build(members,fixture)
 assert.equal(rows.length,15)
 assert.deepEqual(rows.slice(0,3).map(r=>[r.member.id,r.checkins,r.plans]),[['c14',0,1],['c15',2,0],['c1',0,0]])
 assert.equal(rows.find(r=>r.member.id==='c12').plans,0)
})
test('not assigned is never added, even with real tasks in source collections',()=>{
 assert.deepEqual(build([members[0]],fixture).map(r=>r.member.id),['c1'])
})
test('failed reads cannot use stale data or erase independent evidence',()=>{
 const rows=build(members,{...fixture,checkinsReady:false})
 assert.equal(rows[0].member.id,'c14')
 assert.ok(rows.every(r=>!r.checkins))
 assert.ok(build(members,{...fixture,plansReady:false}).every(r=>!r.plans))
})
