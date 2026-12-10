import test from 'node:test'
import assert from 'node:assert/strict'
import {groupPtGoals,goalStatusChanges} from '../src/lib/ptGoalWorkspace.js'
const row=(id,status,props={})=>({id,status,member_id:'c',is_visible:true,...props})
const data=[row('later','active',{target_date:'2026-12-22'}),row('soon','active',{target_date:'2026-12-11'}),row('missing','active'),row('done','achieved'),row('paused','paused'),row('private','achieved',{is_visible:false}),row('foreign','active',{member_id:'x'})]
test('dated active goals lead and history retains both completed and paused items',()=>{
 const g=groupPtGoals(data,'c')
 assert.deepEqual(g.active.map(x=>x.id),['soon','later','missing'])
 assert.deepEqual(g.achieved.map(x=>x.id),['done','private'])
 assert.deepEqual(g.paused.map(x=>x.id),['paused'])
})
test('member never sees goals scoped to others or not marked visible',()=>{
 assert.deepEqual(Object.values(groupPtGoals(data,'c',{personal:true})).flat().map(x=>x.id),['soon','later','missing','done','paused'])
})
test('all pre-existing status transitions stay available except selecting the same state',()=>{
 assert.deepEqual(goalStatusChanges('active'),['achieved','paused'])
 assert.deepEqual(goalStatusChanges('paused'),['active','achieved'])
 assert.deepEqual(goalStatusChanges('achieved'),['active','paused'])
 assert.deepEqual(goalStatusChanges('other'),[])
})
