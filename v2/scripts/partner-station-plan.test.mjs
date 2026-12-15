import test from 'node:test'
import assert from 'node:assert/strict'
import {partnerStationPlan,partnerStationFrame,partnerStationTotals} from '../src/lib/partnerStationPlan.js'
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

test('choice of starter flips roles and assigns incomplete final conditioning without invented reps',()=>{
 const p=partnerStationPlan(schema,'For Time','Doppelkraft 35')
 assert.equal(partnerStationFrame(p,0,'A').worker,'A');assert.equal(partnerStationFrame(p,1,'A').worker,'B')
 const v=partnerStationTotals(p,[60,150,200],230,'A')
 assert.equal(v.participants.A.strength_seconds,110);assert.equal(v.participants.A.conditioning_seconds,120)
 assert.equal(v.participants.B.strength_seconds,120);assert.equal(v.participants.B.conditioning_seconds,110)
 assert.equal(v.participants.A.confirmed_reps,36);assert.equal(v.participants.B.confirmed_reps,18)
 assert.equal(v.completed_rounds,0)
 assert.equal(partnerStationTotals(p,[60,59],230,'A'),null)
})
test('all 18 turns yield 228 reps each, and no extra conditioning after the last swap',()=>{
 const p=partnerStationPlan(schema,'For Time','Doppelkraft 35'),swaps=Array.from({length:18},(_,i)=>(i+1)*60)
 for(const starter of ['A','B']){const v=partnerStationTotals(p,swaps,1080,starter);for(const slot of ['A','B']){assert.equal(v.participants[slot].confirmed_reps,228);assert.deepEqual(v.participants[slot].stations,[3,3,3]);assert.equal(v.participants[slot].conditioning_seconds,540)}assert.equal(v.completed_rounds,3)}
})
