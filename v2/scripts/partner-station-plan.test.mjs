import test from 'node:test'
import assert from 'node:assert/strict'
import {partnerStationPlan,partnerStationFrame} from '../src/lib/partnerStationPlan.js'
const moves=(pairs,n)=>Array.from({length:n},()=>pairs.map(([exercise_name,reps])=>({exercise_name,reps}))).flat()
const schema={wod_engine:{participation:'partner',collaboration:'parallel'},planned_for_time_rounds:3,time_cap_seconds:2100,items:[...moves([['Power Clean',2],['Front squat',2],['Push Press',2]],3),...moves([['Box Step-up',8],['Barbell Row',6],['Devil Press',4]],1),...moves([['Dumbbell Reverse Lunge',6],['Kettlebell Around the World',8],['Sit-up',6]],2)]}
test('Doppelkraft validates exact prescription and compacts 18 items to 3 stations',()=>{
 const p=partnerStationPlan(schema,'For Time','Doppelkraft 35')
 assert.deepEqual(p.stations.map(s=>s.indices),[[0,1,2],[9,10,11],[12,13,14]])
 assert.deepEqual(p.stations.map(s=>s.cycles),[3,1,2])
 assert.equal(partnerStationPlan({...schema,items:schema.items.slice(1)},'For Time','Doppelkraft 35'),null)
 assert.equal(partnerStationPlan(schema,'AMRAP','Doppelkraft 35'),null)
})
test('alternate strength worker, advance station only after two turns and finish after 18 confirmations',()=>{
 const p=partnerStationPlan(schema,'For Time','Doppelkraft 35')
 for(let i=0;i<18;i++){const f=partnerStationFrame(p,i);assert.equal(f.worker,i%2?'A':'B');assert.equal(f.round,Math.floor(i/6)+1);assert.equal(f.station,p.stations[Math.floor(i%6/2)]);assert.equal(f.roundEnds,(i+1)%6===0);assert.equal(f.complete,false)}
 assert.equal(partnerStationFrame(p,18).complete,true);assert.equal(partnerStationFrame(p,18).completedRounds,3)
})
