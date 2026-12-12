import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareNativeWatchPlan} from './watch-plan-fit.mjs'
import {compileWatchPlan} from '../integration/minimalwerk.mjs'
import pilot from './pilot.json' with {type:'json'}
const row={id:pilot.steps[0].exerciseId,sets:3,reps:5,kg:22.5,slot:''}
const plan={version:1,wodId:'fixture',title:'Benkpress økt',format:'Strength',level:'rx',variant:'common',parts:[{format:'Strength',mode:6,warm:false,transition:0,items:[row]}]}
const opts={createdFit:pilot.createdFit,restSeconds:60}
test('actual watch plan contract preserves selected dose and ordered rest',()=>{
 const r=prepareNativeWatchPlan(plan,opts)
 assert.equal(r.status,'native-preview-ready');assert.equal(r.originalTitle,plan.title);assert.equal(r.plan.steps.length,5)
 assert.deepEqual(r.plan.steps.filter(s=>s.kind==='set').map(s=>[s.reps,s.kg]),[[5,22.5],[5,22.5],[5,22.5]])
 assert.deepEqual(r.plan.steps.filter(s=>s.kind==='rest').map(s=>s.seconds),[60,60]);assert.equal(r.fit[8],46)
})
test('no guessed rest, unknown loads or crossfit timer substitutions',()=>{
 assert.equal(prepareNativeWatchPlan(plan,{createdFit:pilot.createdFit}).status,'use-handgelenk')
 for(const p of [{...plan,format:'EMOM'},{...plan,parts:[...plan.parts,...plan.parts]},{...plan,engine:{participation:'partner'}},{...plan,parts:[{...plan.parts[0],items:[{...row,kg:null}]}]},{...plan,parts:[{...plan.parts[0],items:[{...row,id:'unknown'}]}]}])assert.equal(prepareNativeWatchPlan(p,opts).status,'use-handgelenk')
})
test('explicit zero rest and device step limit',()=>{
 assert.equal(prepareNativeWatchPlan(plan,{...opts,restSeconds:0}).plan.steps.length,3)
 assert.equal(prepareNativeWatchPlan({...plan,parts:[{...plan.parts[0],items:[{...row,sets:22}]}]},opts).reason,'native-step-limit')
})


test('three individually loaded bench rows reach the native Garmin workout with distinct prescribed weights',()=>{
 const wod={id:'00000000-0000-4000-8000-000000000001',name:'Strength regression',format:'Strength',timer_settings:{workout_schema:{items:[40,45,50].map((kg,i)=>({sort_order:i+1,exercise_id:row.id,exercise_name:'Bench press',category:'Styrke',equipment:'Vektstong',sets:[{reps:5}],levels:{rx:{reps:'5',sets:'1',loadMode:'kg',loadKgMen:String(kg),loadKgWomen:'',loadKg:''}}}))}}};
 const issued=compileWatchPlan(wod,{level:'rx',variant:'men'});
 const native=prepareNativeWatchPlan(issued,opts);
 assert.equal(native.status,'native-preview-ready');
 assert.deepEqual(native.plan.steps.filter(s=>s.kind==='set').map(s=>[s.exerciseId,s.reps,s.kg]),[40,45,50].map(kg=>[row.id,5,kg]));
 assert.equal(prepareNativeWatchPlan(compileWatchPlan(wod,{level:'rx',variant:'common'}),opts).reason,'explicit-repetition-and-load-required');
});

test('native strength keeps the documented Garmin weight limit',()=>{
 const p=kg=>({...plan,parts:[{...plan.parts[0],items:[{...row,kg}]}]})
 assert.equal(prepareNativeWatchPlan(p(453.5),opts).status,'native-preview-ready')
 assert.equal(prepareNativeWatchPlan(p(454),opts).status,'use-handgelenk')
})

test('native strength conversion accepts exact hundredths and fails closed on finer doses',()=>{
 const withWeight=kg=>({...plan,parts:[{...plan.parts[0],items:[{...row,kg}]}]})
 for(const kg of [1.1,20.06,35.16]){
   const r=prepareNativeWatchPlan(withWeight(kg),opts)
   assert.equal(r.status,'native-preview-ready')
   assert.deepEqual(r.plan.steps.filter(s=>s.kind==='set').map(s=>s.kg),[kg,kg,kg])
 }
 assert.equal(prepareNativeWatchPlan(withWeight(20.001),opts).reason,'native-encoding-or-mapping-unsupported')
})
