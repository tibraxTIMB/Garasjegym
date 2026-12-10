import test from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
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

test('watch renders the last scheduled movement and does not invent work in a gap',()=>{
 const workout=triplet(60,csv(59));
 workout.timer_settings.workout_schema.items[0].minute_slot=csv(59).split(',').filter(s=>s!=='58').join(',');
 workout.timer_settings.workout_schema.items[1].minute_slot='1, 60';
 workout.timer_settings.workout_schema.items[2].minute_slot=null;
 const {engine,...compiled}=compileWatchPlan(workout);
 
 const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
 const context=vm.createContext({minValue:Math.min,idiv:(a,b)=>Math.trunc(a/b)});
 vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(v){this.push(v)};String.prototype.equals=function(v){return this==v};String.prototype.find=function(v){const i=this.indexOf(v);return i<0?null:i};',context);
 const [part]=vm.runInContext('('+JSON.stringify(compiled)+')',context).parts;
 const painter={};
 for(const name of ['slotMatches','plannedRows']){
  const raw=new RegExp('    function '+name+'\\(([^)]*)\\)\\{([\\s\\S]*?)\\n    \\}').exec(face);
  assert.ok(raw,name);
  painter[name]=vm.runInContext('(function('+raw[1]+'){with(this){'+raw[2].replaceAll('.length()','.length')+'}})',context);
 }
 const timer={mode:1,every:60,emomSets:60,elapsed:()=>58*60000};
 const rows=()=>Array.from(painter.plannedRows(part,timer,0));
 assert.deepEqual(rows(),[0]);
 timer.elapsed=()=>57*60000;
 assert.deepEqual(rows(),[]);
 timer.elapsed=()=>59*60000;
 assert.deepEqual(rows(),[1]);
 timer.elapsed=()=>0;
 assert.deepEqual(rows(),[0,1]);
});
