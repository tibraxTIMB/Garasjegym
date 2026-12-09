import test from 'node:test'
import assert from 'node:assert/strict'
import {ptLinkedResultLabel,ptResultOutcome} from '../src/lib/ptResultOutcome.js'

test('only the exact authorised result can supply a coach badge',()=>{
 assert.equal(ptResultOutcome({id:'other',result_data:{completion_status:'completed'}},'own'),null)
 assert.equal(ptResultOutcome({id:'own',result_data:{completion_status:'completed'}},null),null)
 assert.equal(ptLinkedResultLabel('own',null),'Resultat registrert')
 assert.equal(ptLinkedResultLabel(null,'Fullført'),'Resultat ikkje stadfesta')
})

test('completion evidence distinguishes partial, time cap, complete and unknown',()=>{
 const outcome=result_data=>ptResultOutcome({id:'own',result_data},'own')
 assert.equal(outcome({completed:true,time_cap_reached:true}),'Tidsgrense nådd')
 assert.equal(outcome({completion_status:'time_cap'}),'Tidsgrense nådd')
 assert.equal(outcome({completed:false,completion_status:'completed'}),'Delvis gjennomført')
 assert.equal(outcome({completion_status:'incomplete'}),'Delvis gjennomført')
 assert.equal(outcome({completion_status:'aborted'}),'Delvis gjennomført')
 assert.equal(outcome({completion_status:'partial',completed:true}),'Delvis gjennomført')
 assert.equal(outcome({completion_status:'completed'}),'Fullført')
 assert.equal(outcome({completed:true}),'Fullført')
 assert.equal(outcome({elapsed_seconds:180,completed:'true'}),'Resultatstatus ikkje stadfesta')
 assert.equal(outcome(null),'Resultatstatus ikkje stadfesta')
})
