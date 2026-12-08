import test from 'node:test'
import assert from 'node:assert/strict'
import {createSynchronSession,applySynchronCommand} from '../src/lib/synchron.js'
import {synchronChipperSplits} from '../src/lib/synchronChipperSplits.js'
const movements=['Wall Ball','Row','Wall Ball'].map((name,i)=>({id:'m'+i,exerciseId:'ex'+i,name,unit:'reps',target:10,method:'direct',collaboration:'relay',doses:{a:{variant:'normal',loadKg:null},b:{variant:'normal',loadKg:null}}}))
function run(cap,actions){
 let s=createSynchronSession({id:'test',leaderId:'pt',members:['a','b'],movements,...(cap?{timeCapSeconds:cap}:{})})
 let n=0
 for(const [type,actorId,at,fields] of [['join','a',0],['join','b',0],['start','pt',0,{memberId:'a'}],...actions]){
  const r=applySynchronCommand(s,{id:'e'+(++n),revision:s.revision,type,...fields},{actorId,at});assert.equal(r.issue,null);s=r.state
 }
 return synchronChipperSplits(s)
}
test('server checkpoints ignore countdown and pause; repeated movements stay separate',()=>{
 const rows=run(null,[['advance','pt',30000,{actual:10}],['pause','pt',40000],['resume','pt',60000],['advance','pt',80000,{actual:10}],['finish','pt',100000,{actual:10}]])
 assert.deepEqual(rows.map(r=>[r.index,r.duration_seconds,r.elapsed_seconds,r.completed]),[[0,20,20,true],[1,30,50,true],[2,20,70,true]])
})
test('cap clamps partial final stage and never claims completion from time',()=>{
 const rows=run(30,[['advance','pt',20000,{actual:10}],['finish','pt',50000,{actual:4}]])
 assert.deepEqual(rows.map(r=>[r.duration_seconds,r.elapsed_seconds,r.completed]),[[10,10,true],[20,30,false]])
})
test('paused abort excludes paused time and does not fabricate later stages',()=>{
 const rows=run(null,[['pause','pt',30000],['finish','pt',60000,{actual:3,abort:true}]])
 assert.deepEqual(rows.map(r=>[r.duration_seconds,r.completed]),[[20,false]])
})
