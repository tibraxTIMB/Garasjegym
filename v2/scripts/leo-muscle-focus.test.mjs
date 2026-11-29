import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {EXERCISE_MUSCLE_PROFILES,DETAILED_MUSCLE_LABELS,exerciseMuscleProfile} from '../src/lib/exerciseMuscleProfiles.js'
import {muscleFocusIndex} from '../src/lib/muscleFocus.js'
test('all profile roles are valid and mutually exclusive',()=>{
 for(const [name,p] of Object.entries(EXERCISE_MUSCLE_PROFILES)){
  const roles=[...p.primary,...p.secondary,...p.stabilizers]
  assert.ok(roles.every(k=>Object.hasOwn(DETAILED_MUSCLE_LABELS,k)),name)
  assert.equal(roles.length,new Set(roles).size,name)
 }
})
test('all active baseline manifest exercises have a profile; this is not live catalogue coverage',()=>{
 const m=JSON.parse(fs.readFileSync(new URL('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json',import.meta.url),'utf8'))
 assert.deepEqual(m.exercises.filter(e=>e.is_active&&!exerciseMuscleProfile(e.name)).map(e=>e.name),[])
})
test('focus index uses active real exercise identities, not historical counts or inactive aliases',()=>{
 const index=muscleFocusIndex([{id:'a',name:'Air Squat'},{id:'a',name:'Air Squat'},{id:'b',name:'Calf Raise'},{id:'c',name:'Calf Raise',is_active:false},{id:'u',name:'Unknown exercise'}])
 assert.deepEqual(index.groups.quadriceps.primary.map(x=>x.id),['a'])
 assert.deepEqual(index.groups.calves.primary.map(x=>x.id),['b'])
 assert.deepEqual(index.groups.abdominals.stabilizing.map(x=>x.id),['a'])
 assert.deepEqual(index.unclassified,['Unknown exercise'])
})
