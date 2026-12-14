import test from 'node:test'
import assert from 'node:assert/strict'
import {ACTIVE_WOD_LEVELS,resultPlan,fillResultPlan,editPlannedSet,refreshResultPlan,clearUnfinishedPlan,trimUnfinishedEmom,completedEmomSlots,suggestResultWeight} from '../src/lib/compactWorkout.js'
const blank=()=>({reps:'',load_kg:'',height_cm:'',flow_status:''})
const item=()=>({uses_load:true,prescription_levels:{rx:{reps:10,loadMode:'kg',loadKgMen:50,loadKgWomen:35},scaled:{reps:8,loadMode:'kg',loadKgMen:30,loadKgWomen:30},foundation:{reps:6,loadMode:'rir',rir:3}},sets:[blank(),blank(),blank()]})
test('three levels, explicit sex-specific weight choice, no guessed percentages/RIR',()=>{
 assert.deepEqual(ACTIVE_WOD_LEVELS.map(x=>x.id),['rx','scaled','foundation'])
 assert.deepEqual(resultPlan(item(),'rx').loads.map(x=>x.value),['50','35'])
 assert.equal(fillResultPlan(item(),'rx').sets[0].load_kg,'')
 assert.equal(fillResultPlan(item(),'rx','women').sets[0].load_kg,'35')
 assert.equal(fillResultPlan(item(),'scaled').sets[0].load_kg,'30')
 assert.equal(fillResultPlan(item(),'foundation').sets[0].load_kg,'')
 assert.equal(resultPlan(item(),'missing'),null)
})
test('plan fill respects edited values, completed set limit, completion-only rows and level changes',()=>{
 const filled=fillResultPlan(item(),'scaled',null,{count:2})
 assert.equal(filled.sets[2].reps,'')
 filled.sets[0]=editPlannedSet(filled.sets[0],{reps:'4',load_kg:'27.5'})
 const updated=refreshResultPlan(filled,'foundation')
 assert.equal(updated.sets[0].reps,'4')
 assert.equal(updated.sets[0].load_kg,'27.5')
 assert.equal(updated.sets[1].reps,'6')
 assert.equal(updated.sets[1].load_kg,'')
 assert.equal(clearUnfinishedPlan(updated,1).sets[1].reps,'')
 assert.equal(clearUnfinishedPlan(updated,0).sets[0].reps,'4')
 updated.sets[2].flow_status='done'
 assert.equal(fillResultPlan(updated,'rx','men').sets[2].reps,'')
})


test('changing explicit dose choice clears unavailable suggested kg but never an entered or completed weight',()=>{
 const x=item();x.prescription_levels.rx.loadKgMen='';
 const filled=fillResultPlan(x,'rx','women');
 assert.equal(filled.sets[0].load_kg,'35');
 filled.sets[1]=editPlannedSet(filled.sets[1],{load_kg:'35'});
 filled.sets[2].flow_status='done';
 const missing=fillResultPlan(filled,'rx','men');
 assert.deepEqual(missing.sets.map(s=>s.load_kg),['','35','35']);
 const unspecified=fillResultPlan(filled,'rx','common');
 assert.deepEqual(unspecified.sets.map(s=>s.load_kg),['','35','35']);
 assert.equal(fillResultPlan(missing,'rx','women').sets[0].load_kg,'35');
 assert.equal(fillResultPlan(filled,'rx','common',{count:0}),filled);
})


test('early EMOM finish clears only unconfirmed suggestions beyond actual intervals',()=>{
 const filled=fillResultPlan(item(),'rx','women');
 filled.sets[1].flow_status='done';
 filled.sets[2]=editPlannedSet(filled.sets[2],{load_kg:'32.5'});
 const result=clearUnfinishedPlan(filled,0);
 assert.equal(result.sets[0].reps,'');
 assert.equal(result.sets[0].load_kg,'');
 assert.equal(result.sets[1],filled.sets[1]);
 assert.equal(result.sets[2].reps,'');
 assert.equal(result.sets[2].load_kg,'32.5');
})

test('weight suggestions are profile-specific, editable and never fill unperformed blank sets',()=>{
 const x=item();x.sets[0].reps='10';x.sets[2].reps='10';x.sets[2].load_kg='45';
 const suggested=suggestResultWeight(x,'rx','men');assert.equal(suggested.sets[0].load_kg,'50');assert.equal(suggested.sets[1].load_kg,'');assert.equal(suggested.sets[2].load_kg,'45');assert.equal(suggested.prescribed_sets_prefilled,true);assert.deepEqual(suggested.sets[0].planned_fields,['load_kg']);
 assert.equal(refreshResultPlan(suggested,'rx','women').sets[0].load_kg,'35');assert.equal(refreshResultPlan(suggested,'foundation','men').sets[0].load_kg,'');assert.equal(suggestResultWeight(x,'rx','common').sets[0].load_kg,'');
 const scored=suggestResultWeight(item(),'scaled','common',{workingWeight:true});assert.equal(scored.sets[0].load_kg,'30');assert.equal(scored.sets[0].reps,'');assert.equal(scored.sets[1].load_kg,'');
})

import {isWarmupResultBlock,isWarmupResultItem} from '../src/lib/workoutFlow.js'
test('warmup result routing skips library prep and legacy warmup without removing main or technique blocks',()=>{
 const schema={composite_blocks:[{id:'zero',warmup_group:'warmup',title:'Aktivering',format:'EMOM'},{id:'legacy',title:'Felles oppvarming · aktivering',format:'EMOM'},{id:'tech',title:'Fri teknisk innøving',format:'Strength'},{id:'a',title:'Deadlift',format:'EMOM'}]};
 assert.equal(isWarmupResultItem({block_id:'zero'},schema),true);assert.equal(isWarmupResultItem({block_id:'legacy'},schema),true);assert.equal(isWarmupResultItem({block_id:'tech'},schema),false);assert.equal(isWarmupResultItem({block_id:'a'},schema),false);assert.equal(isWarmupResultBlock({}, {library_category:'warmup'}),true)
})

test('shortened E2MOM: user confirms third set during remaining rest; no phantom fourth set',()=>{
 const rows={...item(),sets:[blank(),blank(),blank(),blank()]}
 const filled=fillResultPlan(rows,'rx','men')
 assert.equal(completedEmomSlots(260,120,480,false),2)
 assert.equal(completedEmomSlots(260,120,480,true),3)
 assert.equal(completedEmomSlots(480,120,480,true),4)
 assert.equal(completedEmomSlots(0,120,480,true),0)
 assert.equal(trimUnfinishedEmom(filled,3).sets.length,3)
 assert.deepEqual(trimUnfinishedEmom(filled,3).sets.map(s=>s.reps),['10','10','10'])
})

import {canUseCommonRoundWeight,applyCommonRoundWeight,verifyFixedRoundDraft} from '../src/lib/fixedRoundResults.js'
test('DT: one explicit barbell weight generates five sets per movement without touching existing results',()=>{
 const rows=[12,9,6].map((reps,i)=>({key:String(i),equipment:i===0?'Stong':'Vektstong',uses_load:true,prescription_levels:{rx:{reps:String(reps),loadMode:'kg',loadKg:'70'}},sets:[{reps:'',load_kg:'70',planned_fields:['load_kg']}]}))
 assert.equal(canUseCommonRoundWeight(rows,'rx'),true)
 const changed=applyCommonRoundWeight(rows,'rx','30')
 const {confirmed}=verifyFixedRoundDraft(changed,'rx',5,0)
 assert.deepEqual(confirmed.map(x=>x.sets.map(s=>[Number(s.reps),Number(s.load_kg)])),[12,9,6].map(r=>Array.from({length:5},()=>[r,30])))
 assert.equal(rows[0].sets[0].load_kg,'70')
 assert.throws(()=>applyCommonRoundWeight([{...rows[0],sets:[{reps:'12',load_kg:'35'}]},...rows.slice(1)],'rx','30'),/detaljresultat/)
 assert.equal(canUseCommonRoundWeight([{...rows[0],equipment:'Manualar'},...rows.slice(1)],'rx'),false)
})


test('manual set weight deviations survive re-confirmation of identical round score',()=>{
 const items=[12,9,6].map((reps,i)=>({key:String(i),equipment:'Vektstong',uses_load:true,prescription_levels:{rx:{reps:String(reps)}},sets:[blank()]}))
 const initial=verifyFixedRoundDraft(applyCommonRoundWeight(items,'rx','30'),'rx',5,0)
 const edited=initial.confirmed.map((item,i)=>i===1?{...item,sets:item.sets.map((s,j)=>j===3?editPlannedSet(s,{load_kg:'25'}):s)}:item)
 const checked=verifyFixedRoundDraft(edited,'rx',5,0,initial.receipt)
 assert.deepEqual(checked.confirmed[1].sets.map(s=>s.load_kg),['30','30','30','25','30'])
 assert.ok(checked.confirmed[0].sets.every(s=>s.load_kg==='30'))
 assert.equal(initial.confirmed[1].sets[3].load_kg,'30')
})


import {readFileSync as readOrdnungSource} from 'node:fs'
test('ORDNUNGWERK keeps direct controls and visible active/complete status across the three core workflows',()=>{
 const read=p=>readOrdnungSource(new URL('../src/components/'+p,import.meta.url),'utf8')
 const wod=read('WodBuilder.jsx'),training=read('Training.jsx'),pt=read('PTStudio.jsx'),css=read('ordnungwerk.css')
 assert.ok(wod.includes('gg-review-step-nav gg-ordnung-steps')&&wod.includes('aria-label="Neste handling"')&&wod.includes("done&&!current?'✓'"))
 assert.ok(training.includes('gg-result-progress gg-ordnung-steps')&&training.includes('gg-acta-round-table gg-ordnung-disclosure')&&training.includes('onChange={e=>updateSet(item.key,i,{[field]:e.target.value})}'))
 assert.ok(pt.includes('1 · Kva skal kunden gjera?')&&pt.includes('2 · Når skal økta gjerast?')&&pt.includes('3 · Tilleggsval')&&pt.includes('gg-ordnung-pt-context'))
 assert.ok(css.includes('focus-visible')&&css.includes('min-height:44px')&&css.includes('gg-ordnung-disclosure[open]'))
})


test('ORDNUNGWERK library and calendar reuse common navigation and disclosure rules',()=>{
 const read=p=>readOrdnungSource(new URL('../src/components/'+p,import.meta.url),'utf8')
 assert.ok(read('SimpleCustomerHome.jsx').includes('gg-dash-shortcuts gg-ordnung-disclosure'))
 assert.ok(read('ScheduleHub.jsx').includes('aria-label="Aktiv kalenderflate"'))
 assert.ok(read('PersonalCalendar.jsx').includes('gg-cal-modes gg-ordnung-tabs'))
 assert.ok(read('WodLibrary.jsx').includes('gg-lib-quickbar gg-ordnung-tabs'))
 assert.ok(read('Admin.jsx').includes('Muskelprofil manglar')&&read('Admin.jsx').includes('onInvalidCapture='))
 assert.ok(read('WorkoutDetail.jsx').includes('data-gg-muscle-panel="true"'))
})
