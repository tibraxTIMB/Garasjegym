import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {canChooseTwoWeights} from '../src/lib/weightChoice.js'
import {strengthExpansion} from '../src/lib/strengthExpansion.js'

test('reviewed exercises with an optional pair across the catalogue and extensions',()=>{
 const manifest=new URL('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json',import.meta.url)
 const {exercises}=JSON.parse(readFileSync(manifest,'utf8'))
 const eligible=[
  'Bench press – manualar, flat','Biceps Curl','Bulgarian Split Squat','Calf raise',
  'Chest-supported Dumbbell Row','Devil Press','Dumbbell Box Step-over','Dumbbell Floor Press',
  'Dumbbell Front Squat','Dumbbell Hang Clean','Dumbbell Lateral Raise','Dumbbell Push Press',
  'Dumbbell Rear Delt Fly','Dumbbell Reverse Lunge','Dumbbell Romanian Deadlift',
  'Dumbbell Shoulder Press','Dumbbell Step-up','Dumbbell Thruster','Farmer Carry','Hammer Curl',
  'Incline bench press – manualar','Incline Dumbbell Press','Kettlebell Clean',
  'Kettlebell Clean and Press','Kettlebell Deadlift / Markløft','Kettlebell Front Rack Squat',
  'Kettlebell markløft','Kettlebell Push Press','Kettlebell Reverse Lunge','Kettlebell Thruster',
  'Man Maker','Markløft med manualar','Step-up','Walking Lunge',
  'Weighted Box Step-up','Kettlebell Gorilla Row','Kettlebell Floor Press','Kettlebell Clean Squat and Press'
 ]
 const all=[...exercises,...strengthExpansion]
 assert.deepEqual(all.filter(canChooseTwoWeights).map(e=>e.name).sort(),eligible.sort())
})

test('saved names, explicit equipment, spelling variants and neutral arm positions',()=>{
 for(const [exercise_name,equipment] of [
  ['DEVIL’S PRESS'],['Farmers Hold'],['Farmer’s walk','Manualar / kettlebells'],
  ['DB Bench Press','Manualar / benk'],['KB front-rack squat'],['Markløft med manualer'],
  ['Kettlebell Clean & Press'],['Double Dumbbell Hang Squat Clean'],['Double KB snatch'],
  ['2× DB swing'],['Renegade rows','Dumbbells'],['Kettlebell Deadlift'],
  ['DB push press','Vektstong / manualar'],['Alternating Dumbbell Biceps Curl'],
  ['Push press','KB'],['Romanian deadlift','Manualar'],['Dumbbell Arnold Press'],
  ['Dumbbell Skull Crusher'],['Incline Dumbbell Biceps Curl'],['DB upright row']
 ])assert.equal(canChooseTwoWeights({exercise_name,equipment}),true,exercise_name)
 assert.equal(canChooseTwoWeights({name:'DB reverse lunge',sideMode:'right'}),true)
 assert.equal(canChooseTwoWeights({name:'Farmer Carry',implementCount:1}),true)
})

test('single, unsupported and ambiguous movements never gain a pair just from equipment or historical count',()=>{
 for(const [name,equipment] of [
  ['Dumbbell snatch'],['KB swing'],['Dumbbell Row'],['Dumbbell Pullover'],
  ['Single-arm DB press'],['KB hand-to-hand Swing'],['Kettlebell Around the World'],
  ['Kettlebell Goblet Cossack Squat'],['Goblet squat','Manualar'],['Single Leg Deadlift','KB'],
  ['KB suitcase deadlift'],['Windmill','Kettlebell'],['Halo','Kettlebell'],['Barbell Bench Press','DB'],
  ['DB Floor Press','Stong'],['Bench press','Vektstong / manualar'],['Push press','Barbell / DB'],
  ['Thruster','Medisinball'],['Farmer Carry','Trap bar'],['Barbell farmer carry'],
  ['Devil Press','Vektstong'],['Plate Thruster'],['Back Squat','Vektstong'],
  ['Deadlift'],['Air Squat','Manualar'],['Unknown movement','DB'],['','Manualar'],
  ['Burpee over Dumbbell'],['Hammer Curl','EZ-bar'],['Biceps Curl','Kabelapparat']
 ])assert.equal(canChooseTwoWeights({name,equipment,implementCount:2,load_per_implement:true}),false,name)
 for(const ex of [null,undefined,{name:'Devil Press',is_rest:true},{name:'Devil Press',is_complex:true},
  {name:'Kettlebell push press',side_mode:'left'}])assert.equal(canChooseTwoWeights(ex),false)
})
