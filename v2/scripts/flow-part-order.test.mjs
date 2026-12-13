import test from 'node:test'
import assert from 'node:assert/strict'
import {insertFlowPart,moveFlowPart,orderFlowRows} from '../src/lib/flowPartOrder.js'
const a={id:'a'},b={id:'b'},w1={id:'w1',warmup_group:'w'},w2={id:'w2',warmup_group:'w'},x={id:'x'}
const parts=[w1,w2,a,b]
test('insert at start, middle or end without splitting a warmup group',()=>{
 assert.deepEqual(insertFlowPart(parts,x,'w2','before'),[x,w1,w2,a,b])
 assert.deepEqual(insertFlowPart(parts,x,'w1'),[w1,w2,x,a,b])
 assert.deepEqual(insertFlowPart(parts,x,'a'),[w1,w2,a,x,b])
 assert.deepEqual(insertFlowPart(parts,x),[w1,w2,a,b,x])
})
test('move complete logical parts and keep IDs and row order',()=>{
 assert.deepEqual(moveFlowPart(parts,'a',-1),[a,w1,w2,b])
 assert.deepEqual(moveFlowPart(parts,'w2',1),[a,w1,w2,b])
 assert.equal(moveFlowPart(parts,'b',1),parts)
 const rows=[{blockId:'w1',key:1},{blockId:'a',key:2},{blockId:'w1',key:3}]
 assert.deepEqual(orderFlowRows([a,w1],rows).map(x=>x.key),[2,1,3])
})
