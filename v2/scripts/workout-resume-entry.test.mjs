import {test} from 'node:test'
import assert from 'node:assert/strict'
import {resultReviewEntry} from '../src/lib/workoutResumeEntry.js'
const member='member-a'
const draft={memberId:member,mode:'active',title:'Introkurs 4',finishOpen:true}
test('a cold start names an owned, unfinished result draft without reading any logs',()=>{
 assert.deepEqual(resultReviewEntry(member,{},draft),{title:'Introkurs 4'})
 assert.equal(resultReviewEntry('member-b',{},draft),null)
 assert.equal(resultReviewEntry(member,{},null),null)
 assert.equal(resultReviewEntry(member,{}, {...draft,finishOpen:false,timerSnapshot:{phase:'FERDIG'}}),null)
 assert.equal(resultReviewEntry(member,{}, {...draft,mode:'home'}),null)
})
test('live ownership and result review outrank an old local snapshot',()=>{
 const value={resultReviewOpen:true,resultReviewMemberId:member,sessionOpen:true,title:'Manuell etterregistrering'}
 assert.deepEqual(resultReviewEntry(member,value,null),{title:'Manuell etterregistrering'})
 assert.equal(resultReviewEntry(member,{...value,resultReviewOpen:false},draft),null)
 assert.equal(resultReviewEntry(member,{...value,sessionOpen:false},draft),null)
 assert.equal(resultReviewEntry('member-b',value,null),null)
 assert.deepEqual(resultReviewEntry(member,{...value,resultReviewMemberId:'member-b',title:'Anna brukar'},draft),{title:'Introkurs 4'})
})
