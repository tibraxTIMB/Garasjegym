import test from 'node:test'
import assert from 'node:assert/strict'
import {compactGear,compactWodDescription,compactWodInfo,libraryEquipmentLabels} from '../src/lib/compactWodInfo.js'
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

test('legacy WOD equipment uses exact catalogue matches without overriding a saved gear choice',()=>{
 const list=compactGear([{exercise_name:' Row '},{name:'Wall Ball Shot'},{exercise_name:'Row',equipment:'Sykkel'},{exercise_name:'Front plank with thing not in catalogue'}])
 assert.deepEqual(list.map(key=>key.key),['row','ball','wall','bike'])
 assert.deepEqual(compactGear([{exercise_name:'Row',equipment:'Ingen'}]),[])
})
test('compact card description reports known doses and fit-for-purpose synopsis only',()=>{
 const summary=compactWodDescription({formats:'AMRAP',minutes:12,primary:['Bein'],gear:[{label:'Romaskin'}]},{daily:true})
 assert.equal(summary,'Dagens WOD. AMRAP. 12 minutt. Muskelområde: Bein. Utstyr: Romaskin.')
 assert.equal(compactWodDescription({formats:'For Time',minutes:null,primary:[],gear:[]}),'For Time.')
})


test('library filters share card gear, expand alternatives, and keep explicit equipment authoritative',()=>{
 assert.deepEqual(libraryEquipmentLabels([{exercise_name:'Wall Ball Shot'},{exercise_name:'Row'}]),['Medisinball','Vegg / veggmål','Romaskin'])
 assert.deepEqual(libraryEquipmentLabels([{exercise_name:'Row',equipment:'Sykkel / Hoppetau'},{equipment:'Kroppsvekt'},{equipment:'Romaskin',is_rest:true}]),['Sykkel','Hoppetau','Kroppsvekt'])
 assert.deepEqual(libraryEquipmentLabels([{name:'Row',equipment:'Ingen'}]),[])
 assert.deepEqual(libraryEquipmentLabels([{equipment:'Manual'},{equipment:'dumbbell'},{equipment:'Vektstang'},{equipment:'vektstong'}]),['Manualar','Vektstong'])
})
