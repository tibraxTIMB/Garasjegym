import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWatchPlan} from './minimalwerk.mjs';

const csv=n=>Array.from({length:n},(_,i)=>i+1).join(',');
function triplet(slots,slot){
 return {
  id:'12345678-0000-4000-8000-000000000001',name:'Synthetic EMOM triplet',format:'EMOM',
  timer_settings:{workout_schema:{
   duration_seconds:slots*60,interval:{work_every_seconds:60},
   items:['Movement A','Movement B','Movement C'].map((exercise_name,i)=>({
    exercise_id:'12345678-0000-4000-8000-00000000000'+(i+2),
    exercise_name,reps:1,minute_slot:slot
   }))
  }}
 };
}

test('five group slots are unchanged and blank metadata stays legacy rotation',()=>{
 const slot='1, 2;3 /4\t5';
 assert.deepEqual(compileWatchPlan(triplet(5,slot)).parts[0].items.map(x=>x.slot),[slot,slot,slot]);
 assert.deepEqual(compileWatchPlan(triplet(5,null)).parts[0].items.map(x=>x.slot),['','','']);
});
test('60 explicit group slots retain the full wire list within the existing plan byte budget',()=>{
 const slots=csv(60);
 const {engine,...wire}=compileWatchPlan(triplet(60,slots));
 const payload=JSON.stringify(wire);
 assert.ok(new TextEncoder().encode(payload).length<12000);
 const {parts:[part]}=JSON.parse(payload);
 assert.equal(part.slots,60);
 for(const row of part.items){
  assert.equal(row.slot,slots);
  assert.equal(row.slot.split(',').at(-1),'60');
 }
});
test('oversized and invalid slot maps are rejected with exact reasons, never shortened',()=>{
 assert.throws(()=>compileWatchPlan(triplet(89,csv(89))),{message:'Watch EMOM minute-slot mapping exceeds 256 characters'});
 for(const invalid of ['1,6','0,2','1-5',';;;']){
  assert.throws(()=>compileWatchPlan(triplet(5,invalid)),{message:'Watch EMOM minute-slot mapping contains an invalid interval number'});
 }
});
