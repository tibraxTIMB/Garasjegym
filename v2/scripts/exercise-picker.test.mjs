import test from 'node:test'
import assert from 'node:assert/strict'
import {matchesPickerEquipment,pickerSearchMatch,readPickerRecent,rememberPickerRecent,pickerViewMatch} from '../src/lib/exercisePicker.js'
test('equipment filters match the garage catalogue and separate different bars',()=>{
 const cases=[
 ['Kettlebell Around the World','Kettlebell','kettlebell'],
 ['Medicine Ball Clean','Medisinball','medisinball'],
 ['Plate Ground to Overhead','Vektskive','plate'],
 ['Dips','Stativ/ringar','dip'],
 ['Dead Hang','Pull-up-stong','pullup'],
 ['Box Step-up','Plyoboks','box'],
 ['Box jump','Kasse','box'],
 ['Bench press','Vektstong','stong'],
 ['TRX row','TRX','trx'],
 ['Row 500 m','Concept2 RowErg','romaskin']]
 for(const [name,equipment,key] of cases)assert.equal(matchesPickerEquipment({name,equipment},key),true,name)
 assert.equal(matchesPickerEquipment({name:'Dead Hang',equipment:'Pull-up-stong'},'stong'),false)
 assert.equal(matchesPickerEquipment({name:'Barbell Rollout',equipment:'Vektstong / skiver'},'plate'),false)
 assert.equal(matchesPickerEquipment({name:'Unknown',equipment:''},'all'),true)
})
test('search matches separate words across name, body area and equipment',()=>{
 const ex={name:'Kettlebell Around the World',equipment:'Kettlebell',body_area:'Kjerne / grep'}
 assert.equal(pickerSearchMatch(ex,'  world  grep '),true)
 assert.equal(pickerSearchMatch(ex,'kettlebell boks'),false)
 assert.equal(pickerSearchMatch(ex,''),true)
})
test('recent choices are isolated by member, ordered and deduplicated',()=>{
 const data=new Map(),storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}
 rememberPickerRecent('a','Swing',storage);rememberPickerRecent('a','Halo',storage);rememberPickerRecent('a','Swing',storage)
 assert.deepEqual(readPickerRecent('a',storage),['Swing','Halo'])
 assert.deepEqual(readPickerRecent('b',storage),[])
 assert.equal(pickerViewMatch({name:'Halo'},'recent',[],readPickerRecent('a',storage)),true)
 assert.equal(pickerViewMatch({name:'Halo'},'favorites',['Swing'],[]),false)
})

import {motionIdentity} from '../src/lib/exerciseMark.js'
import {exerciseBrowseCategory} from '../src/lib/exerciseCategories.js'
import {exerciseMuscleProfile} from '../src/lib/exerciseMuscleProfiles.js'
test('catalogue equipment gaps have named filters, not just an Other bucket',()=>{
 const cases=[
 ['90/90 hip switches','Matte','kroppsvekt'],['Calf stretch','Vegg','kroppsvekt'],
 ['Pec doorway stretch','Dørkarm','kroppsvekt'],['Beinhev på benk (Bench Leg Raise)','Benk','bench'],
 ['Incline press','Manualar / skråbenk','bench'],['Sit-to-stand','Stol','bench'],
 ['Double Under','Hoppetau','rope'],['Ring row','Ringar','rings'],['Ab Wheel Rollout','Ab wheel','abwheel'],
 ['Jogging','Løping','running'],['Leg Press','Beinpress','apparat']]
 for(const [name,equipment,key] of cases){
  assert.equal(matchesPickerEquipment({name,equipment},key),true,name)
  assert.equal(matchesPickerEquipment({name,equipment},'other'),false,name)
 }
 assert.equal(matchesPickerEquipment({name:'New exercise',equipment:'Custom equipment'},'other'),true)
})
test('hanging movements are not classified as barbell strength',()=>{
 for(const name of ['Active Hang','Dead Hang','Flexed-arm Hang']){
  const ex={name,equipment:'Pull-up-stong',category:'Styrke'}
  assert.equal(exerciseBrowseCategory(ex),'Gymnastikk')
  assert.equal(matchesPickerEquipment(ex,'stong'),false)
  assert.equal(motionIdentity(ex).gear,'none')
 }
 assert.deepEqual(motionIdentity({name:'Dips',equipment:'Stativ/ringar'}),{pose:'dip',gear:'none'})
})
test('six formerly missing catalogue names now have explicit qualitative muscle profiles',()=>{
 for(const name of ['Banded Snatch Deadlift','Beinhev på benk (Bench Leg Raise)','Burpees Over Bar Dbl. Hop','Kettlebell Around the World','Pendlay Row','Shuttle Run Box Jump']){
  const profile=exerciseMuscleProfile(name)
  assert.ok(profile?.primary?.length,name)
 }
})


import {directPickerResults} from '../src/lib/exercisePicker.js'
test('direct picker searches beyond the initial page and uses existing inventory semantics',()=>{
 const row={id:'r',name:'Row',equipment:'Romaskin'},golf={id:'g',name:'Golf – Open Book',equipment:'Matte'},inactive={id:'x',name:'Inactive',is_active:false},complex={id:'c',name:'Complex',is_complex:true},catalogue=[...Array.from({length:25},(_,i)=>({id:'n'+i,name:'Exercise '+i})),row,golf,inactive,complex,row,{...row,id:'legacy-row'}];
 assert.equal(directPickerResults(catalogue).length,28);
 assert.deepEqual(directPickerResults(catalogue,{query:'romaskin',equipment:'romaskin'}),[row]);
 assert.deepEqual(directPickerResults(catalogue,{query:'open book'}),[golf]);
 assert.deepEqual(directPickerResults(catalogue,{view:'favorites',favorites:[golf.name]}),[golf]);
 assert.deepEqual(directPickerResults(catalogue,{view:'recent',recent:[golf.name,row.name]}),[golf,row]);
 assert.equal(directPickerResults(catalogue,{replacement:true}).some(ex=>ex.is_complex),false);
 assert.deepEqual(directPickerResults(catalogue,{query:'zzzz_no_match'}),[]);
});
