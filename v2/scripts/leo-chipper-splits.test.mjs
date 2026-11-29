import test from 'node:test'
import assert from 'node:assert/strict'
import {appendChipperSplit,normalizeChipperSplits,nextChipperCount} from '../src/lib/chipperProgress.js'
const targets=['Wall Ball','Beinhev','Row'].map(exercise_name=>({exercise_name}))
test('records actual sequential checkpoints, including repeated exercise identities by index',()=>{
 let rows=appendChipperSplit([],targets,0,42)
 rows=appendChipperSplit(rows,targets,1,92)
 rows=appendChipperSplit(rows,targets,2,180)
 assert.deepEqual(rows.map(x=>[x.elapsed_seconds,x.duration_seconds]),[[42,42],[92,50],[180,88]])
})
test('undo and resume do not double count; legacy missing checkpoints are not fabricated',()=>{
 let rows=appendChipperSplit([],targets,1,92)
 assert.equal(rows[0].duration_seconds,null)
 rows=appendChipperSplit(rows,targets,2,180)
 assert.equal(rows[1].duration_seconds,88)
 rows=normalizeChipperSplits(rows,2)
 assert.equal(rows.length,1)
 assert.equal(appendChipperSplit(rows,targets,2,200)[1].duration_seconds,108)
})
test('reject malformed/out of range checkpoints; cap remains authoritative',()=>{
 const rows=appendChipperSplit([],targets,0,42)
 assert.equal(normalizeChipperSplits([...rows,{index:1,exercise_name:'Bad',elapsed_seconds:10}],2,100).length,1)
 assert.deepEqual(normalizeChipperSplits(rows,0),[])
 assert.deepEqual(normalizeChipperSplits(rows,1,40),[])
 assert.equal(nextChipperCount(targets,1,{running:true,elapsed:60,cap:60}),1)
})
