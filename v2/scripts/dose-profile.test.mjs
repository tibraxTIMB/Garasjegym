import test from 'node:test'
import assert from 'node:assert/strict'
import {doseProfile,userDoseProfile,prescribedKg,prescribedKgLabel,saveDoseProfile} from '../src/lib/doseProfile.js'
import {fillResultPlan} from '../src/lib/compactWorkout.js'
import {cardDose} from '../src/lib/wodCard.js'
const dose={loadMode:'kg',loadKgMen:40,loadKgWomen:25,reps:6}
test('voluntary account choice selects only exact programmed weight',()=>{
 assert.equal(doseProfile('other'),'common')
 assert.equal(userDoseProfile({user_metadata:{gg_dose_variant:'women'}}),'women')
 assert.equal(prescribedKg(dose,'men'),'40')
 assert.equal(prescribedKg(dose,'women'),'25')
 assert.equal(prescribedKg(dose,'common'),null)
 assert.equal(prescribedKg({...dose,loadKgWomen:''},'women'),null)
 assert.equal(prescribedKg({loadMode:'percent',percent1rm:60},'women'),null)
 assert.equal(prescribedKgLabel(dose,'common'),'M 40 kg / K 25 kg')
 assert.match(cardDose({levels:{rx:dose}},'rx',true,'women'),/25 kg/)
 assert.doesNotMatch(cardDose({levels:{rx:dose}},'rx',true,'women'),/40 kg/)
 const item={uses_load:true,prescription_levels:{rx:dose},sets:[{reps:'5',load_kg:''},{reps:'',load_kg:'30'}]}
 assert.deepEqual(fillResultPlan(item,'rx','women').sets.map(({reps,load_kg})=>({reps,load_kg})),[{reps:'5',load_kg:'25'},{reps:'6',load_kg:'30'}])
})
test('save preference only to currently authenticated own account and validate acknowledgement',async()=>{
 const calls=[]
 const auth={getUser:async()=>({data:{user:{id:'own'}}}),updateUser:async args=>{calls.push(args);return {data:{user:{id:'own',user_metadata:args.data}}}}}
 assert.equal(userDoseProfile(await saveDoseProfile(auth,'own','women')),'women')
 assert.deepEqual(calls,[{data:{gg_dose_variant:'women'}}])
 assert.equal(userDoseProfile(await saveDoseProfile(auth,'own','common')),'common')
 await assert.rejects(saveDoseProfile(auth,'other','men'))
 await assert.rejects(saveDoseProfile(auth,'own','invalid'))
 assert.equal(calls.length,2)
})

import {BOX_HEIGHT_PRESETS,boxHeightDefaults,prescribedHeight,prescribedHeightLabel} from '../src/lib/doseProfile.js'
import {refreshResultPlan,suggestResultWeight} from '../src/lib/compactWorkout.js'
import {compactDoseRows} from '../src/lib/compactDoseRows.js'
test('box heights: configurable defaults, explicit profile, no inferred sex or retroactive changes',()=>{
 const ex={name:'Box jump over'},rx=boxHeightDefaults(ex,'rx')
 assert.deepEqual(rx,{heightCm:'',heightCmMen:'60',heightCmWomen:'50'})
 assert.deepEqual(BOX_HEIGHT_PRESETS,[50,60,75]);assert.equal(boxHeightDefaults(ex,'scaled').heightCmWomen,'50')
 assert.equal(boxHeightDefaults(ex,'foundation').heightCmMen,'50')
 assert.equal(boxHeightDefaults({name:'Front squat'},'rx').heightCmMen,'')
 assert.equal(boxHeightDefaults({...ex,prescription_profiles:{levels:{rx:{men_cm:55,women_cm:45}}}},'rx').heightCmMen,'55')
 assert.equal(prescribedHeight(rx,'common'),null)
 assert.equal(prescribedHeight(rx,'women'),'50')
 assert.equal(prescribedHeightLabel(rx),'M 60 cm / K 50 cm')
 assert.equal(prescribedHeight({heightCm:'45'},'women'),'45')
 assert.match(cardDose({levels:{rx}},'rx',true,'women'),/50 cm/)
 assert.deepEqual(compactDoseRows([{ex:{key:'b',name:ex.name},dose:rx,fields:{height:true},metric:'height'}],'rx')[0].cells.map(x=>x.id),['reps','heightMen','heightWomen'])
 const item={uses_height:true,prescription_levels:{rx:{...rx,reps:10},scaled:{...boxHeightDefaults(ex,'scaled'),reps:8}},sets:[{reps:'10',height_cm:''},{reps:'10',height_cm:'42'},{reps:'10',height_cm:'60',flow_status:'done'}]}
 const filled=fillResultPlan(item,'rx','women')
 assert.deepEqual(filled.sets.map(s=>s.height_cm),['50','42','60'])
 assert.deepEqual(refreshResultPlan(filled,'scaled','women').sets.map(s=>s.height_cm),['50','42','60'])
 assert.equal(refreshResultPlan(filled,'rx','common').sets[0].height_cm,'')
 assert.equal(suggestResultWeight(item,'rx','men').sets[0].height_cm,'60')
})

import {prescribedImplementCount} from '../src/lib/doseProfile.js'
import {architectDose,hydrateArchitectLevels} from '../src/lib/wodArchitect.js'
import {inheritRxDoseFields} from '../src/lib/wodReps.js'
import {exerciseResultReview} from '../src/lib/resultReview.js'
import {deriveExerciseRecords} from '../src/lib/prMetrics.js'
import {benchmarkVariant} from '../src/lib/benchmarkVariants.js'
import {canUseCommonRoundWeight} from '../src/lib/fixedRoundResults.js'

test('one numeric kg per implement, explicit count on the selected level, legacy flags still readable',()=>{
 const common={loadMode:'kg',loadKg:'10',reps:'3'}
 const pair={...common,implementCount:2}
 const split={...pair,loadKg:'',loadKgMen:'12.5',loadKgWomen:'10'}
 const item={name:'Devil Press',levels:{rx:pair,scaled:common,foundation:split}}
 assert.equal(prescribedKg(pair),'10')
 assert.equal(prescribedKgLabel(pair),'2×10 kg')
 assert.equal(prescribedKgLabel(split,'women'),'2×10 kg')
 assert.equal(prescribedKgLabel(split,'men'),'2×12,5 kg')
 assert.equal(prescribedKgLabel(split),'M 2×12,5 kg / K 2×10 kg')
 assert.equal(prescribedKgLabel({...split,loadKgWomen:''},'women'),'Vekt ikkje programmert')
 assert.equal(prescribedKgLabel({...pair,loadMode:'percent'}),'')
 assert.equal(architectDose(item,'rx'),'3 reps · 2×10 kg')
 assert.equal(architectDose(item,'scaled'),'3 reps · 10 kg')
 assert.equal(prescribedImplementCount(common),undefined)
 assert.equal(prescribedImplementCount({...common,implementCount:3}),undefined)
 const old={load_per_implement:true,levels:{rx:common,scaled:{...common,implementCount:1}}}
 assert.equal(cardDose(old,'rx'),'3 reps · 2×10 kg')
 assert.equal(cardDose(old,'scaled'),'3 reps · 10 kg')
 const levels=hydrateArchitectLevels(old,{rx:{}})
 assert.equal(levels.rx.implementCount,2)
 assert.equal(levels.scaled.implementCount,1)
 assert.equal(old.levels.rx.implementCount,undefined)
 assert.equal(cardDose({levels},'rx'),'3 reps · 2×10 kg')
 const [row]=compactDoseRows([{ex:item,dose:pair,fields:{load:true}}],'rx')
 assert.equal(row.implementCount,2)
 assert.deepEqual(row.cells.map(c=>c.value),['3','10','10'])
})
test('weight count changes respect divergent levels and barbell group controls',()=>{
 const common={loadMode:'kg',loadKgMen:'10',loadKgWomen:'10',reps:'3'}
 const levels=inheritRxDoseFields({rx:common,scaled:{...common,implementCount:1},foundation:common},{implementCount:2})
 assert.equal(levels.rx.implementCount,2)
 assert.equal(levels.scaled.implementCount,1)
 assert.equal(levels.foundation.implementCount,2)
 const row={uses_load:true,prescription_levels:levels,equipment:'Barbell',sets:[]}
 assert.equal(canUseCommonRoundWeight([row,row],'rx'),false)
 assert.equal(canUseCommonRoundWeight([row,row],'scaled'),true)
})
test('recorded implement count affects volume and comparison, never doubles kg per implement',()=>{
 const sets=[{reps:3,load_kg:10}]
 const row={exercise_name:'Devil Press',sets,implement_count:2}
 const item={...row,uses_load:true,prescription_levels:{rx:{loadMode:'kg',implementCount:2},scaled:{loadMode:'kg',implementCount:1}}}
 assert.equal(exerciseResultReview(item).summary,'3 reps · 2×10 kg')
 assert.equal(exerciseResultReview(item,true,false,'','scaled').summary,'3 reps · 10 kg')
 const log=result=>({id:'a',format:'For Time',workout_exercises:[{exercise_name:row.exercise_name,sort_order:1,workout_sets:sets}],result_data:{exercise_results:[result]}})
 const metric=(saved,key)=>deriveExerciseRecords([log(saved)])[0].records.find(r=>r.key===key).value
 assert.equal(metric(row,'volume'),60)
 assert.equal(metric(row,'load'),10)
 assert.equal(metric({...row,exercise_name:'Different'},'volume'),30)
 assert.equal(metric({...row,implement_count:undefined},'volume'),30)
 const paired=benchmarkVariant(log(row))
 assert.match(paired.label,/2×10 kg/)
 assert.notEqual(paired.key,benchmarkVariant(log({...row,implement_count:1})).key)
 assert.equal(benchmarkVariant(log({...row,implement_count:1})).key,benchmarkVariant(log({...row,implement_count:undefined})).key)
})

import {roundSummary} from '../src/lib/roundSummary.js'
import {previousExerciseResult} from '../src/lib/previousResult.js'
test('previous set reference and round summaries use the stored count for each occurrence',()=>{
 const sets=[{reps:3,load_kg:10},{reps:3,load_kg:10}]
 const row={exercise_name:'Devil Press',measurement_rounds:2,sets,implement_count:2}
 const log={workout_exercises:[{exercise_name:'Devil Press',workout_sets:sets}],result_data:{exercise_results:[row]}}
 assert.match(previousExerciseResult([log],row).summary,/2×10 kg/)
 assert.deepEqual(previousExerciseResult([log],row,true).map(s=>s.load_kg),[10,10])
 const bike={exercise_name:'Bike Erg',measurement_rounds:2,per_round_value:10,calories:20,row_unit:'cal'}
 assert.equal(roundSummary([bike,row]).volume,120)
 assert.equal(roundSummary([bike,{...row,implement_count:1}]).volume,60)
})
