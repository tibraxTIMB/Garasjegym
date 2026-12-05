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
 ['TRX row','TRX','trx','suspension'],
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

import {readFileSync} from 'node:fs'
test('documented 194-exercise catalogue has motion profiles',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const original=JSON.parse(read('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json')).exercises
 const additions=['20261121223000_expand_trx_olympic_core_library.sql','20261122010000_expand_burpees_and_accessory_strength.sql'].flatMap(p=>[...read('../supabase/migrations/'+p).matchAll(/^\s*\('([^']+)','([^']+)','([^']+)'/gm)].map(m=>({name:m[1],category:m[2],equipment:m[3]})))
 const removed=new Set(['Kettlebell Deadlift / Markløft','Bent-over row','Dumbbell row','Incline Dumbbell Press'])
 const catalogue=[...original,...additions].filter(ex=>!removed.has(ex.name))
 assert.equal(catalogue.length,194)
 assert.deepEqual(catalogue.filter(ex=>!motionIdentity(ex)).map(ex=>ex.name),[])
 const component=read('../src/components/ExerciseMark.jsx')
 for(const ex of catalogue)assert.match(component,new RegExp('\\b'+motionIdentity(ex).pose+':\\['),ex.name)
})

test('additional movement families remain covered without relying on a historical catalogue size',()=>{
 const cases=[
 ['90/90 hip switches','hipSwitch'],['Adductor rock back','rockBack'],['Banded lateral walk','bandWalk'],
 ['Bear crawl','bearCrawl'],["Child's pose",'childPose'],['Downward dog','downDog'],
 ['Hip CARs','hipCars'],['ITYW','prone'],['Landmine press','overhead'],['Open book','openBook'],
 ['Pallof press','pallof'],['Shoulder CARs','shoulderCars'],['Single-leg balance','balance'],
 ['Wall slides','wallSlide'],['Wrist circles','wristCircle'],['Hanging knee raise','hangingKnee'],['Thread the needle','threadNeedle']
 ]
 const component=readFileSync(new URL('../src/components/ExerciseMark.jsx',import.meta.url),'utf8')
 for(const [name,pose] of cases){
  assert.equal(motionIdentity({name})?.pose,pose,name)
  assert.ok(component.includes(pose+':['),name)
 }
})


test('skill and jump variants resolve to distinct movement silhouettes',()=>{
 const pairs=[['Toes-to-bar','toesBar'],['Lying leg raise','legRaise'],['Pistol squat','pistol'],['Air squat','squat'],['Wall-supported handstand','handstand'],['Handstand push-up','handstandPushup'],['Broad jump','broadJump'],['Box jump','jump']]
 const component=readFileSync(new URL('../src/components/ExerciseMark.jsx',import.meta.url),'utf8')
 for(const [name,pose] of pairs){assert.equal(motionIdentity({name})?.pose,pose,name);assert.ok(component.includes(pose+':['),name)}
 assert.equal(new Set(pairs.map(([name])=>motionIdentity({name}).pose)).size,pairs.length)
 assert.match(component,/gear\)&&pose==='burpee'/)
 assert.match(component,/gear\)&&pose!=='burpee'/)
})


test('squat snatch uses an overhead receiving pose, not generic squat',()=>{
 assert.deepEqual(motionIdentity({name:'Hang Squat Snatch',equipment:'barbell'}),{pose:'overheadSquat',gear:'bar'})
 assert.notEqual(motionIdentity({name:'Hang Squat Snatch'}).pose,motionIdentity({name:'Air squat'}).pose)
})

test('Jefferson curl uses a dedicated flexed trunk pose instead of an arm curl',()=>{
 const identity=motionIdentity({name:'Jefferson curl',equipment:'barbell'})
 assert.deepEqual(identity,{pose:'jeffersonCurl',gear:'bar'})
 assert.notEqual(identity.pose,motionIdentity({name:'Barbell Biceps Curl',equipment:'barbell'}).pose)
 const component=readFileSync(new URL('../src/components/ExerciseMark.jsx',import.meta.url),'utf8')
 assert.match(component,/jeffersonCurl:\[/)
 assert.match(component,/pose==='jeffersonCurl'\?/)
})

 test('Around the World has a waist-level orbit rather than a generic kettlebell mark',()=>{
 assert.deepEqual(motionIdentity({name:'Kettlebell Around the World',equipment:'Kettlebell'}),{pose:'aroundWorld',gear:'kb'})
 assert.deepEqual(motionIdentity({name:'KB Around the World'}),{pose:'aroundWorld',gear:'kb'})
 assert.equal(exerciseMark({name:'Kettlebell Around the World'}),'kettlebell')
 const component=readFileSync(new URL('../src/components/ExerciseMark.jsx',import.meta.url),'utf8')
 assert.match(component,/aroundWorld:\[/)
 assert.ok(component.includes("pose==='aroundWorld'"))
 })

import {strengthExpansion} from '../src/lib/strengthExpansion.js'
import {exerciseMuscleProfile,DETAILED_MUSCLE_LABELS} from '../src/lib/exerciseMuscleProfiles.js'
import {matchesPickerEquipment,PICKER_EQUIPMENT} from '../src/lib/exercisePicker.js'
import {getExerciseMeasurementFlags} from '../src/lib/exerciseMeasurements.js'
test('expanded strength catalogue has explicit movement, equipment, dose and muscle coverage',()=>{
 const component=readFileSync(new URL('../src/components/ExerciseMark.jsx',import.meta.url),'utf8')
 assert.equal(strengthExpansion.length,71)
 assert.equal(new Set(strengthExpansion.map(e=>e.name.toLowerCase())).size,71)
 for(const ex of strengthExpansion){
  assert.deepEqual(motionIdentity(ex),{pose:ex.pose,gear:ex.gear},ex.name)
  assert.ok(component.includes(ex.pose+':['),ex.name)
  assert.ok(PICKER_EQUIPMENT.some(([k])=>k!=='all'&&k!=='other'&&matchesPickerEquipment(ex,k)),ex.name)
  const p=exerciseMuscleProfile(ex.name);assert.ok(p.primary.length,ex.name)
  assert.ok([...p.primary,...p.secondary,...p.stabilizers].every(k=>DETAILED_MUSCLE_LABELS[k]),ex.name)
  assert.equal(getExerciseMeasurementFlags(ex).usesLoad,['plate','kb','ball','bar','db'].includes(ex.gear),ex.name)
  assert.ok(ex.description.length>20&&ex.body_area,ex.name)
 }
})
