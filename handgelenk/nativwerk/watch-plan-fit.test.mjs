import test from 'node:test'
import assert from 'node:assert/strict'
import {prepareNativeWatchPlan} from './watch-plan-fit.mjs'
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
