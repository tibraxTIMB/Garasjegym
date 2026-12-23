import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readHistory,readDetails,summary,result,state,previousWod} from '../src/lib/ptLogHistory.js'
const row={id:'daily',member_id:'a',workout_date:'2026-12-24',completed:true,source_wod_id:'one',level:'rx',format:'time',score_time_seconds:130}
function db(rows){
 const q={from(t){assert.equal(t,'workout_logs');return this},select(){return this},eq(k,v){if(k==='member_id')assert.equal(v,'a');return this},order(){return this},range(i,j){this.data=rows.slice(i,j+1);this.count=rows.length;return this},abortSignal(){return this},single(){return {data:rows[0]}}}
 return q
}
const signal=new AbortController().signal
test('daily and unassigned, long history beyond API limit',async()=>{
 const rows=Array.from({length:1203},(_,id)=>({...row,id:String(id)}))
 assert.deepEqual(await readHistory(db(rows),'a',signal),rows)
 assert.deepEqual(await readHistory(db([]),'a',signal),[])
})
test('fail closed on wrong member, duplicate, cancellation or missing page',async()=>{
 for(const rows of [[row,row],[{...row,member_id:'b'}]])await assert.rejects(readHistory(db(rows),'a',signal))
 await assert.rejects(readDetails(db([{...row,member_id:'b'}]),'a','daily',signal))
 await assert.rejects(readHistory(db([row]),'a',{aborted:true}))
 const d=db([]);d.range=function(){this.count=1;this.data=[];return this}
 await assert.rejects(readHistory(d,'a',signal))
})
test('distinct training days and inclusive windows',()=>{
 let rows=[row,row,{...row,workout_date:'2026-12-23',status:'time_cap'},{...row,workout_date:'2026-12-17'}, {...row,workout_date:'2026-12-10'}, {...row,completed:false},{...row,status:'aborted'}, {...row,workout_date:'2026-12-25'},{}]
 assert.deepEqual(summary(rows,'2026-12-24'),{recent:3,previous:1,days:2,peak:2,since:0})
 assert.equal(state({}),'Ukjend status')
 assert.equal(state({completed:false,status:'time_cap'}),'Ufullført')
})
test('same WOD, same level, completed only',()=>{
 const prev={...row,workout_date:'2026-12-20'}
 assert.equal(previousWod([row,{...prev,level:'scaled'},{...prev,completed:false},prev],row),prev)
 assert.equal(result(row),'2:10')
 assert.equal(result({}),'')
})
