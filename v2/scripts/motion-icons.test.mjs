import test from 'node:test'
import assert from 'node:assert/strict'
import {motionIdentity,exerciseMark} from '../src/lib/exerciseMark.js'
test('movement and equipment are independent',()=>{
 for(const [name,equipment,pose,gear] of [
 ['Back squat','barbell','squat','bar'],
 ['Front squat','barbell','frontSquat','bar'],
 ['Romanian deadlift','barbell','rdl','bar'],
 ['Kettlebell deadlift','kettlebell','deadlift','kb'],
 ['DB push press','dumbbell','pushPress','db'],
 ['Box step-up','plyo box','step','none'],
 ['Box jump over','plyo box','jump','none'],
 ['Burpees over barbell','barbell','burpee','bar'],
 ['Farmers carry','dumbbell','carry','db'],
 ['TRX row','TRX','trx','none'],
 ['RowErg','Concept2','row','none'],
 ['Dead hang','pullup bar','hang','none'],
 ['Jump squat','bodyweight','jump','none'],
 ['Split squat','bodyweight','lunge','none']
 ]) assert.deepEqual(motionIdentity({name,equipment}),{pose,gear},name)
})
test('unknown movements and non-movement entries retain existing fallback',()=>{
 assert.equal(motionIdentity({name:'Unknown custom movement'}),null)
 assert.equal(motionIdentity({name:'Pause',is_rest:true}),null)
 assert.equal(exerciseMark({name:'Pause',is_rest:true}),'pause')
 assert.equal(motionIdentity({name:'Clean complex',is_complex:true}),null)
})
