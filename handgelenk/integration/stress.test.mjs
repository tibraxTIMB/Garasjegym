import test from 'node:test';
import assert from 'node:assert/strict';
import {compileWatchPlan,makeWatchPayload} from './minimalwerk.mjs';
import {watchGhostSignature} from './ghost.mjs';
const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
test('10000 deterministic individual plan/result cases, plus corrupt input checks',()=>{
 const formats=['AMRAP','E1.25MOM','EMOM','Tabata','Intervall','For Time','Chipper','Strength'];
 for(let i=0;i<10000;i++){
   const f=formats[i%formats.length],n=1+i%5,reps=1+i%19,kg=i%3===0?null:(i%61)*2.5;
   const items=Array.from({length:n},(_,j)=>({exercise_id:id(j+2),exercise_name:'Exercise '+j,reps:reps+j,sets:1+i%6,load_kg:50}));
   const every=f==='E1.25MOM'?75:60, rounds=1+i%8,work=20+i%8,rest=i%10,interval=f==='Tabata'||f==='Intervall';
   const duration=interval?work*rounds*n+rest*(rounds*n-1):f==='EMOM'||f==='E1.25MOM'?every*rounds:120+i%500;
   const schema={items,duration_seconds:duration,rounds,interval:interval?{work_seconds:work,rest_seconds:rest}:{work_every_seconds:every},time_cap_seconds:duration,include_final_rest:false};
   const w={id:id(1),name:'Test '+i,format:f,timer_settings:{workout_schema:schema}};
   const before=JSON.stringify(w),p=compileWatchPlan(w,{level:['rx','scaled','foundation'][i%3]});
   assert.equal(JSON.stringify(w),before);
   p.planId='test-'+i;const part=p.parts[0];const elapsed=part.seconds||60;
   const r={id:part.id,elapsed,status:part.mode===4?'completed':part.seconds?'time_cap':'completed',sets:[{key:part.items[0].key,reps,kg,confirmed:true}],rounds:2,extra:0,splits:[1,2]};
   const opt={saveToken:id(i+10),workoutDate:'2026-12-01'};
   const out=makeWatchPayload(p,{planId:p.planId,parts:[r]},opt);
   assert.equal(out.exercises[0].sets[0].load_kg,kg);
   assert.equal(out.exercises[0].sets[0].reps,reps);
   assert.equal(out.result_data.participation_verified,'individual');
   assert.equal(out.exercises.slice(1).flatMap(x=>x.sets).length,0);
   assert.equal(watchGhostSignature(p),watchGhostSignature(structuredClone(p)));
   assert.throws(()=>makeWatchPayload(p,{planId:p.planId,parts:[{...r,sets:[{...r.sets[0],confirmed:false}]}]},opt));
   assert.throws(()=>makeWatchPayload(p,{planId:p.planId,parts:[{...r,splits:[2,1]}]},opt));
 }
});
