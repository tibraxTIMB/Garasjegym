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
