import test from 'node:test'
import assert from 'node:assert/strict'
import {compactGear,compactWodInfo} from '../src/lib/compactWodInfo.js'
test('Kompakt derives truthful equipment, distinguishing barbell, dumbbell, bike and plate',()=>{
 const gear=compactGear([{equipment:'Stong/benk'},{equipment:'Manual'},{equipment:'Manualar'},{equipment:'Ergometersykkel'},{equipment:'Vektskive'},{equipment:'Vektstong'},{equipment:'Stativ/ringar'},{equipment:'Kroppsvekt'},{equipment:'Romaskin',is_rest:true}])
 assert.deepEqual(gear.map(g=>g.key),['bar','bench','db','bike','plate','alt:dip|rings'])
 assert.equal(gear.at(-1).label,'Dipsstativ / Ringar')
})
test('Kompakt uses main exercises, excludes prep muscle roles, keeps prep equipment',()=>{
 const w={name:'Test',format:'Samansett økt',duration_minutes:12,timer_settings:{workout_schema:{items:[],composite_blocks:[{id:'warm',format:'Eigen økt',title:'Oppvarming',items:[{exercise_name:'Air squat',equipment:'Kroppsvekt'},{exercise_name:'Row',equipment:'Romaskin'}]},{id:'main',format:'EMOM',emomIntervalSeconds:90,items:[{exercise_name:'Bench press',equipment:'Stong/benk'},{exercise_name:'Dips',equipment:'Stativ/ringar'}]}]}}}
 const x=compactWodInfo(w)
 assert.equal(x.formats,'E1.5MOM');assert.equal(x.minutes,12)
 assert.deepEqual(x.names,['Bench press','Dips']);assert.ok(x.primary.includes('Bryst'));assert.ok(!x.primary.includes('Bein'));assert.ok(x.gear.some(g=>g.key==='row'))
})
test('Kompakt handles unknown exercise and missing duration without fabricated labels',()=>{
 const x=compactWodInfo({format:'For Time',timer_settings:{workout_schema:{items:[{exercise_name:'Unmapped exercise',equipment:'New gear'}]}}})
 assert.equal(x.minutes,null);assert.deepEqual(x.primary,[]);assert.deepEqual(x.unknown,['Unmapped exercise']);assert.equal(x.gear[0].label,'New gear')
})
