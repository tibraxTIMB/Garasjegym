import test from 'node:test'
import assert from 'node:assert/strict'
import {newGroupStationPlan,groupStationIssue,groupStationTotals,groupStationFrame,compileGroupStationWod} from '../src/lib/groupStations.js'
import {compositeTimerConfig,compositeTotalSeconds,plannedFixedEmomSets} from '../src/lib/compositeWod.js'
const ex=(name,reps='')=>({exercise_id:'test-'+name,name,reps})
function vier(){const p=newGroupStationPlan();p.stations=[{title:'ROW',mode:'continuous',items:[ex('Row')]},{title:'BEIN OG RUMPE',mode:'interval',items:['Deadlift','Step-up','Goblet squat','Deadlift'].map(x=>ex(x))},{title:'OVERKROPP',mode:'interval',items:['Push-up','DDB Push Press','DDB Bent-over Row','Push-up'].map(x=>ex(x))},{title:'CORE',mode:'interval',items:['Sit-up','Twist','Dead bug','Sit-up'].map(x=>ex(x))}];p.warmup={...ex('Air squat'),seconds:180};p.finisher={...ex('Plank'),seconds:240};return p}
test('Vierkraft compiles into existing timer contract; no fixed-name dependency',()=>{
 const p=vier();assert.equal(groupStationIssue(p),'');assert.equal(groupStationTotals(p).total_seconds,2700);
 const w=compileGroupStationWod(p,'VIERKRAFT');const s=w.timer_settings.workout_schema,b=s.wod_engine.blocks;
 assert.equal(w.duration_minutes,45);assert.equal(b.length,4);assert.equal(compositeTotalSeconds(b),2700);assert.equal(s.items.length,28);
 assert.equal(b[1].transitionSeconds,120);assert.equal(b[2].transitionMode,'manual');assert.equal(b[3].format,'For Time');
 assert.equal(compositeTimerConfig(b[1]).timerSettings.workout_schema.parallel_station_round.index,1);
 assert.equal(s.parallel_station_plan.stations[2].items[2].name,'DDB Bent-over Row');
});
test('all actors rotate, continuous station never rests, repeated movement highlight and exact boundaries',()=>{
 const p=vier(),round={version:1,index:1,plan:p};
 for(const [t,phase,remaining] of [[0,'ARBEID',40],[40,'KVILE',20],[60,'ARBEID',40],[240,'BYTE STASJON',30],[270,'ARBEID',40],[1080,'FERDIG',0]]){
  const f=groupStationFrame(round,t);assert.equal(f.phase,phase);assert.equal(f.remaining,remaining)
 }
 assert.equal(groupStationFrame(round,40).cards[0].phase,'work');
 assert.equal(groupStationFrame(round,180).cards[1].activeIndex,3);
 for(const actor of ['A','B','C','D'])assert.equal(new Set([0,270,540,810].map(t=>groupStationFrame(round,t).cards.find(c=>c.athlete===actor).station)).size,4);
});
test('variable station counts, repetitions, work cadence, zero pause and invalid plans',()=>{
 const p=vier();p.stations=[{title:'A',mode:'emom',items:[ex('Squat',5),ex('Push-up',6)]},{title:'B',mode:'amrap',items:[ex('Sit-up',10)]},{title:'C',mode:'strength',items:[{...ex('Press',8),sets:3}]}];p.rounds=1;p.warmup=null;p.finisher=null;p.transition_seconds=0;
 assert.equal(groupStationIssue(p),'');const w=compileGroupStationWod(p,'Tre');assert.equal(w.timer_settings.workout_schema.wod_engine.blocks.length,1);assert.equal(w.duration_minutes,12);assert.equal(groupStationFrame({version:1,index:1,plan:p},60).cards[0].activeIndex,1);
 p.station_seconds=241;assert.ok(groupStationIssue(p));assert.throws(()=>compileGroupStationWod(p,'Feil'));p.station_seconds=240;p.stations[1].items[0].reps='';assert.ok(groupStationIssue(p));
});
test('timed sequences must divide evenly, no silent fallback',()=>{
 const p=vier();p.stations[1].items.pop();assert.ok(groupStationIssue(p));assert.equal(groupStationFrame({version:1,index:1,plan:p},0),null);p.stations[1].items.push(ex('Deadlift'));p.stations[2].mode='emom';p.stations[2].items.forEach(x=>x.reps=8);p.work_seconds=30;p.rest_seconds=20;assert.ok(groupStationIssue(p));
});

test('no actual result auto-filled from programmed parallel-station targets',()=>{const p=vier();p.stations[1].items.forEach(x=>x.reps=10);const s=compileGroupStationWod(p,'Test').timer_settings.workout_schema;const row=s.items.find(x=>x.exercise_name==='Deadlift');assert.equal(plannedFixedEmomSets(row,s.composite_blocks,'rx',false).autoFill,false);assert.equal(groupStationFrame({version:1,index:1,plan:{...p,stations:[null,null]}},0),null)})
