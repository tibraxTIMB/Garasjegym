import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recoveryPath} from '../src/lib/recoveryPath.js'
import {personalSignal} from '../src/lib/recoveryIntelligence.js'
import {recoveryTrafficLight} from '../src/lib/recoveryTrafficLight.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
const today='2026-12-25'
const sample=()=>Array.from({length:56},(_,i)=>({date:daysBefore(today,55-i),training:false,hrvMs:50,restingBpm:55,sleepSeconds:28800}))
const mark=(rows,ids)=>({logs:ids.map(i=>{rows[i].training=true;return {id:'x'+i,workout_date:rows[i].date,format:'EMOM',result_data:{completed:true}}})})
test('response uses only pre-session baseline and calendar dates',()=>{
 const rows=sample(),history=mark(rows,[20,21,55])
 rows[20].hrvMs=90;rows[21].hrvMs=38;rows[22].hrvMs=null
 const {sessions:[now,,first]}=recoveryPath({rows},history)
 assert.equal(first.follow[0].delta.hrvMs,-12)
 assert.equal(first.follow[1].delta.hrvMs,null)
 assert.equal(first.follow[0].mixed,false)
 assert.equal(first.follow[1].mixed,true)
 assert.equal(now.follow[0].target,undefined)
})
test('method estimates require four separate observations without intervening activity or coverage gaps',()=>{
 const rows=sample(),history=mark(rows,[15,21,28,37,43])
 history.logs[4].result_data.completed=false
 rows[16].training=null;rows[22].training=true
 for(const i of [16,22,29,38])rows[i].hrvMs=44
 const {methods:[m]}=recoveryPath({rows},history)
 assert.equal(m.count,4)
 assert.deepEqual(m.lags[0].hrvMs,{n:4,delta:-6})
 assert.deepEqual(m.lags[1].hrvMs,{n:2,delta:null})
})
test('partial and mixed Garmin days do not define a method',()=>{
 const rows=sample()
 Object.assign(rows[22],{training:true,garminComplete:true,kinds:['running','strength']})
 Object.assign(rows[23],{training:true,garminComplete:false,kinds:['running']})
 assert.equal(recoveryPath({rows},{logs:[]}).methods.length,0)
})
test('a single modest deviation is different from two consecutive mornings',()=>{
 const rows=sample()
 rows.at(-1).hrvMs=46
 assert.equal(personalSignal(rows,'hrvMs',today).acute,false)
 rows.at(-2).hrvMs=46
 assert.equal(personalSignal(rows,'hrvMs',today).acute,true)
 rows.at(-2).hrvMs=null
 assert.equal(personalSignal(rows,'hrvMs',today).acute,false)
})
test('failed refresh prevents green even with previous stable data',()=>{
 const advice={signals:['hrvMs','restingBpm','sleepSeconds'].map(key=>({key,lastDate:today,status:'no-persistent-change'})),activity:{historyComplete:true,status:'available'},quality:{history:'available'}}
 const health={status:'read-only',days:sample(),fetchedDay:today,refreshError:'error'}
 assert.equal(recoveryTrafficLight({history:{logs:[]},health,advice,today}).tone,'unknown')
})
test('do not infer a single method when the GG query was truncated',()=>{
 const rows=sample(),history=mark(rows,[15,28])
 assert.equal(recoveryPath({rows,coverage:{ggComplete:false}},history).methods.length,0)
})
