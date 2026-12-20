import test from 'node:test'
import assert from 'node:assert/strict'
import {compactDoseRows,doseKeyAllowed,normalizeCompactDoseInput,compactDoseInputAllowed,compactRepKeyValue} from '../src/lib/compactDoseRows.js'
import {flowKeyValue} from '../src/lib/flowKeypad.js'
const row=(ex,dose,metric=null,fields={})=>({ex:{key:'a',name:'Test',...ex},dose,metric,fields})
test('shared reps and independent male/female weight, decimal input',()=>{
 const [r]=compactDoseRows([row({}, {reps:'12',loadMode:'kg',loadKgMen:'20',loadKgWomen:'15'},null,{load:true})],'rx')
 assert.deepEqual(r.cells.map(x=>x.id),['reps','men','women'])
 assert.deepEqual(r.cells[1].patch('22.5'),{loadMode:'kg',loadKgMen:'22.5',loadKg:''})
 assert.deepEqual(r.cells[2].patch('12.5'),{loadMode:'kg',loadKgWomen:'12.5',loadKg:''})
 assert.equal(flowKeyValue('20','1',{decimal:true,fresh:true}),'1')
 assert.equal(flowKeyValue('12',',',{decimal:true}),'12.')
 assert.equal(doseKeyAllowed('2001',r.cells[1]),false)
})
test('metric and load semantics are unchanged',()=>{
 assert.deepEqual(compactDoseRows([row({}, {durationSeconds:'30'},'time')],'rx')[0].cells.map(x=>x.id),['time'])
 assert.deepEqual(compactDoseRows([row({}, {reps:'8',loadMode:'rir',rirRange:'2–4'},null,{load:true})],'rx')[0].cells.map(x=>x.id),['reps','rir'])
 const [r]=compactDoseRows([row({rowUnit:'min',rowValue:'2'}, {},'rowing')],'rx')
 assert.equal(r.cells[0].kind,'row');assert.equal(r.cells[0].patch('2.5').durationSeconds,'150')
 const [s]=compactDoseRows([row({rowUnit:'min'}, {durationSeconds:'90'},'rowing')],'scaled')
 assert.equal(s.cells[0].value,'1.5');assert.deepEqual(s.cells[0].patch('2'),{durationSeconds:'120'})
})
test('AMRAP intervals, pauses and repeated occurrences preserve structure',()=>{
 const i=row({repsMode:'amrap'}, {reps:''});i.timed=true
 assert.equal(compactDoseRows([i],'rx')[0].cells.length,0)
 assert.equal(compactDoseRows([row({is_rest:true,pauseSeconds:'40'},{})],'rx')[0].cells[0].kind,'item')
 assert.deepEqual(compactDoseRows([row({key:'first'},{reps:'10'}),row({key:'second'},{reps:'15'})],'rx').map(x=>x.key),['first','second'])
})

import {prepAlternativeOptions,choosePrepAlternative} from '../src/lib/prepAlternatives.js'
test('KLARWERK warmup cardio alternative changes identity but not schedule or source',()=>{
 const row={prep_choice_id:'one',exercise_id:'r',exercise_name:'Row',equipment:'Romaskin',block_id:'prep',sort_order:1,work_seconds:240,levels:{rx:{durationSeconds:'240'}},prep_alternatives:[{exercise_id:'j',exercise_name:'Jump rope',equipment:'Hoppetau'}]}
 const main={exercise_id:'s',exercise_name:'Front squat',block_id:'main',sort_order:2,levels:{rx:{sets:'3',reps:'5'}}}
 const blocks=[{id:'prep',title:'Oppvarming',warmup_group:'a',format:'Nedteljing',duration_seconds:240,flowPurpose:'prep',flowReporting:'done',items:[row]},{id:'main',title:'Styrke',format:'Strength',items:[main]}]
 const schema={items:[row,main],composite_blocks:blocks,wod_engine:{blocks},duration_seconds:240}
 const wod={id:'w',name:'Introkurs',format:'Samansett',timer_settings:{duration_seconds:240,workout_schema:schema}}
 const before=JSON.stringify(wod)
 assert.deepEqual(prepAlternativeOptions(row).map(x=>x.exercise_id),['r','j'])
 const next=choosePrepAlternative(wod,'one','j');const out=next.wod.timer_settings.workout_schema
 assert.equal(next.row.exercise_name,'Jump rope');assert.equal(next.row.levels.rx.durationSeconds,'240');assert.equal(next.wod.id,'w');assert.equal(out.wod_engine.blocks[0].duration_seconds,240);assert.equal(out.wod_engine.blocks[0].items[0].exercise_id,'j');assert.deepEqual(out.items[1],main);assert.equal(JSON.stringify(wod),before)
 assert.equal(choosePrepAlternative(next.wod,'one','r').row.exercise_id,'r')
 assert.throws(()=>choosePrepAlternative(wod,'one','missing'))
 assert.throws(()=>choosePrepAlternative({...wod,timer_settings:{workout_schema:{...schema,samspel:{enabled:true}}}},'one','j'))
})

test('DOSIERWERK: old shared weight stays visible and editing one profile preserves the other',()=>{
 const dose={reps:'8',loadMode:'kg',loadKg:'40',loadKgMen:'',loadKgWomen:''}
 const cells=compactDoseRows([row({},dose,null,{load:true})],'rx')[0].cells
 assert.deepEqual(cells.map(c=>c.value),['8','40','40'])
 assert.deepEqual(cells[1].patch('45'),{loadMode:'kg',loadKgMen:'45',loadKg:'',loadKgWomen:'40'})
 assert.deepEqual(cells[2].patch(''),{loadMode:'kg',loadKgWomen:'',loadKg:'',loadKgMen:'40'})
 const partial=compactDoseRows([row({},{...dose,loadKgMen:'0'},null,{load:true})],'rx')[0].cells
 assert.equal(partial[1].value,'0');assert.equal(partial[2].value,'')
})
test('DOSIERWERK: compact numeric cells reject fractions in integer fields, exponential and whitespace input',()=>{
 const integer={decimal:false,max:30},decimal={decimal:true,max:2000}
 for(const v of ['1.5','1e1',' ','+5','0x10','-1','31'])assert.equal(doseKeyAllowed(v,integer),false)
 for(const v of ['1e1',' ','+5','0x10','-1','2001'])assert.equal(doseKeyAllowed(v,decimal),false)
 for(const v of ['','0','30'])assert.equal(doseKeyAllowed(v,integer),true)
 for(const v of ['','0','22.','22.5'])assert.equal(doseKeyAllowed(v,decimal),true)
})

test('RIR is edited in the same keypad cell; incomplete or reversed ranges never save',()=>{
 const [r]=compactDoseRows([row({}, {reps:'8',loadMode:'rir',rirRange:'2–4'},null,{load:true})],'rx')
 const cell=r.cells.find(c=>c.id==='rir')
 assert.equal(cell.pattern,true);assert.equal(cell.value,'2–4');assert.equal(r.special,'')
 const first=flowKeyValue(cell.value,'2',{pattern:true,fresh:true}),separator=flowKeyValue(first,'-',{pattern:true}),end=flowKeyValue(separator,'4',{pattern:true})
 assert.equal(end,'2-4');assert.equal(doseKeyAllowed(separator,cell,{partial:true}),true);assert.equal(doseKeyAllowed(separator,cell),false)
 for(const value of ['4-2','3-','-2','2-4-6','1.5','11','2-11','01','31'])assert.equal(doseKeyAllowed(value,cell),false)
 for(const value of ['','0','2','2–4','3-10','-1'])assert.equal(doseKeyAllowed(value,cell),true)
 assert.equal(doseKeyAllowed('8-1',cell,{partial:true}),true);assert.equal(doseKeyAllowed('8-1',cell),false)
 assert.equal(doseKeyAllowed('-',cell,{partial:true}),true);assert.equal(doseKeyAllowed('-',cell),false)
 assert.deepEqual(cell.patch('2–4'),{rirRange:'2-4',rir:''})
})

test('warmup legacy dual dose displays prescribed reps without altering stored time; timed-only work still uses seconds',()=>{
 const saved={reps:'6',durationSeconds:'45'},item={...row({name:'Shoulder pass-through'},saved,'time'),prep:true};
 assert.deepEqual(compactDoseRows([item],'rx')[0].cells.map(c=>[c.id,c.value]),[['reps','6']]);
 assert.deepEqual(saved,{reps:'6',durationSeconds:'45'});
 assert.deepEqual(compactDoseRows([{...item,dose:{reps:'',durationSeconds:'45'}}],'rx')[0].cells.map(c=>[c.id,c.value]),[['time','45']]);
 assert.deepEqual(compactDoseRows([{...item,prep:false}],'rx')[0].cells.map(c=>c.id),['time']);
});

test('editing one warmup quantity clears conflicting quantities identically for all dose views',()=>{const item={...row({name:'Shoulder pass-through'},{reps:'6',durationSeconds:'45'},'time'),prep:true};const reps=compactDoseRows([item],'rx')[0].cells[0];assert.deepEqual(reps.patch('8'),{reps:'8',durationSeconds:'',distanceMeters:'',calories:''});const timed=compactDoseRows([{...item,dose:{reps:'',durationSeconds:'45'}}],'scaled')[0].cells[0];assert.deepEqual(timed.patch('60'),{reps:'',durationSeconds:'60',distanceMeters:'',calories:''});assert.equal(item.dose.durationSeconds,'45');});

import {dosePresentation} from '../src/lib/compactDoseRows.js'
test('Format intelligence: fixed/max reps only for repetition-based interval movements',()=>{
 for(const metric of ['rowing','distance','time','calories']){const item={...row({repsMode:'amrap'},{durationSeconds:'30',distanceMeters:'50',calories:'10'},metric),format:'Tabata',timed:true};const p=dosePresentation(item);assert.equal(p.timedReps,false,metric);assert.equal(p.amrap,false,metric);const result=compactDoseRows([item],'rx')[0];assert.equal(result.timedReps,false);assert.equal(result.amrap,false);assert.equal(result.cells.some(c=>c.id==='reps'),false)}
 for(const format of ['Tabata','Intervall','Stasjonssirkel']){const item={...row({repsMode:'amrap'},{reps:'10'},'height',{height:true}),format,timed:true};const result=compactDoseRows([item],'rx')[0];assert.equal(result.timedReps,true);assert.equal(result.amrap,true);assert.equal(result.cells.some(c=>c.id==='reps'),false);assert.ok(compactDoseRows([{...item,ex:{...item.ex,repsMode:'fixed'}}],'rx')[0].cells.some(c=>c.id==='reps'))}
 for(const format of ['AMRAP','For Time','EMOM','Strength','Superset','Chipper','Eigen økt','Death By']){const item={...row({repsMode:'fixed'},{reps:'10'}),format,timed:false};const result=compactDoseRows([item],'rx')[0];assert.equal(result.timedReps,false);assert.equal(result.cells.some(c=>c.id==='reps'),format!=='Death By')}
 const warmup={...row({}, {reps:'6',durationSeconds:'30'},'time'),prep:true,timed:true};assert.equal(dosePresentation(warmup).timedReps,true)
})

test('mobile and desktop dose input preserve round sequence separators, while weight uses decimal comma',()=>{
 const cells=compactDoseRows([row({}, {reps:'21-15-9',loadMode:'kg',loadKgMen:'12.5'},null,{load:true})],'rx')[0].cells
 const reps=cells.find(c=>c.id==='reps'),weight=cells.find(c=>c.id==='men')
 for(const input of ['21,15,9','21 / 15 / 9','21–15—9','21-15-9']){
  const value=normalizeCompactDoseInput(input,reps)
  assert.equal(value,'21-15-9');assert.equal(compactDoseInputAllowed(value,reps),true);assert.deepEqual(reps.patch(value),{reps:'21-15-9'})
 }
 for(const input of ['21,0,9','21,,9','21,','21.5','21/10001'])assert.equal(compactDoseInputAllowed(normalizeCompactDoseInput(input,reps),reps),false)
 assert.equal(compactDoseInputAllowed('21-',reps,{partial:true}),true)
 assert.equal(compactDoseInputAllowed('21--',reps,{partial:true}),false)
 assert.equal(normalizeCompactDoseInput('12,5',weight),'12.5')
 assert.equal(compactDoseInputAllowed('12.5',weight),true)
 assert.equal(compactDoseInputAllowed('12-5',weight),false)
})

test('touch keypad supports round repetition sequences without committing incomplete values',()=>{
 const reps=compactDoseRows([row({}, {reps:'12'})],'rx')[0].cells[0]
 let value='12',fresh=true,saved='12'
 for(const key of ['2','1','-','1','5',',','9']){
  value=compactRepKeyValue(value,key,{fresh});fresh=false
  assert.equal(compactDoseInputAllowed(value,reps,{partial:true}),true)
  if(compactDoseInputAllowed(value,reps))saved=value
  if(key==='-'||key===',')assert.equal(saved,value.slice(0,-1))
 }
 assert.equal(saved,'21-15-9');assert.deepEqual(reps.patch(saved),{reps:'21-15-9'})
 assert.equal(compactRepKeyValue('21-','-'),'21-')
 assert.equal(compactRepKeyValue('21-15-9','4',{fresh:true}),'4')
 assert.equal(compactRepKeyValue('10000','0'),'100000')
 assert.equal(compactDoseInputAllowed('100000',reps),true)
 assert.equal(compactRepKeyValue('21-15-9','backspace'),'21-15-')
 assert.equal(compactDoseInputAllowed('21-15-',reps),false)
})
