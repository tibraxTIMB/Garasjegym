import test from 'node:test'
import assert from 'node:assert/strict'
import {battleClock,changeBattleClock,battleProgress,personalFloorRounds,battleTotals,battleExercises,battlePlan,calValue,battleParticipantName} from '../src/lib/groupCalorieBattle.js'
const plan={version:1,mode:'partner_rep_triggered',participant_count:4,floor_turns_per_person:2,turns_per_team:4,cap_seconds:2700,floor_rounds_per_turn:2,teams:[{slots:['A','B'],machines:['bike','row']},{slots:['C','D'],machines:['row','bike']}],floor:[{exercise_id:'f',exercise_name:'Burpee',reps:4}],erg:[{exercise_id:'b',exercise_name:'Bike erg'},{exercise_id:'r',exercise_name:'Row'}]}
const events=a=>a.map((team,i)=>({team,seconds:i+1}))
test('asynchronous teams cannot enter the occupied machine',()=>{
 const p=battleProgress(plan,events([0,0,0,0,0,1,1]))
 assert.deepEqual(p.counts,[4,2]);assert.equal(p.phase,0);assert.equal(p.teams[0].waiting,true);assert.equal(p.teams[0].erg,'A');assert.equal(p.teams[0].machine,'bike')
})
test('both ready changes machine, retains independent rounds',()=>{
 const p=battleProgress(plan,events([0,0,0,0,1,1,1,1,1,1]))
 assert.equal(p.phase,1);assert.equal(p.teams[0].machine,'row');assert.equal(p.teams[0].floor,'A');assert.equal(p.teams[1].machine,'bike');assert.equal(p.teams[1].floor,'D')
})
test('four rounds per person, including either team finishing first',()=>{
 for(const first of [0,1]){
  const seq=events([...Array(4).fill(first),...Array(4).fill(1-first),...Array(4).fill(1-first),...Array(4).fill(first)])
  assert.equal(battleProgress(plan,seq).done,true)
  for(const slot of ['A','B','C','D'])assert.equal(personalFloorRounds(plan,seq,slot),4)
 }
})
test('partial session only records own actual complete rounds',()=>{
 const seq=events([0,0,1,0])
 assert.equal(personalFloorRounds(plan,seq,'A'),2);assert.equal(personalFloorRounds(plan,seq,'B'),1)
 assert.equal(battleExercises(plan,1,{bike:'9',row:''})[0].sets.length,1)
 assert.equal(battleExercises(plan,0,{bike:'0',row:''}).length,1)
})
test('guest and team calories are separate from personal records',()=>{
 assert.deepEqual(battleExercises(plan,4,{bike:'12',row:'8'}).filter(x=>x.row_unit==='cal').map(x=>x.calories),[12,8])
 assert.equal(battleTotals(['10','20','15','16']).winner,2)
 assert.equal(battleTotals(['10','20','15','15']).winner,null)
 assert.equal(battleTotals(['10','','15','15']),null)
 for(const v of ['','-1','1.5','NaN'])assert.equal(calValue(v),null)
})
test('valid plan only, no reinterpretation of ordinary timer',()=>{
 assert.equal(battlePlan({}),null)
 assert.equal(battlePlan({group_calorie_battle:plan,items:[...plan.floor,...plan.erg]}).floor.length,1)
 assert.equal(battlePlan({group_calorie_battle:{...plan,version:2},items:[...plan.floor,...plan.erg]}),null)
})

test('four named athletes retain identity across starting positions and all rotations',()=>{
 const names={partner:'Brako',C:'Ola',D:'Kari'};
 for(const own of ['A','B']){
  const expected=own==='A'?['Deg','Brako','Ola','Kari']:['Brako','Deg','Ola','Kari'];
  assert.deepEqual(['A','B','C','D'].map(s=>battleParticipantName(s,own,names)),expected);
  const seq=[0,0,1,1,0,0,1,1,0,0,1,1,0,0,1,1];
  for(let i=0;i<=seq.length;i++){
   const p=battleProgress(plan,events(seq.slice(0,i)));
   assert.deepEqual(p.teams.flatMap(t=>[t.floor,t.erg]).map(s=>battleParticipantName(s,own,names)).sort(),expected.slice().sort());
  }
 }
 assert.equal(battleParticipantName('B','A',{}),'Partnar');
 assert.equal(battleParticipantName('C','A',{}),'Gjest 1');
})

test('one pair rotates independently, ignores absent opponents and finishes',()=>{
 const duo=battlePlan({group_calorie_battle:{...plan,participant_count:2},items:[...plan.floor,...plan.erg]})
 const log=events([1,0,0,0,0,0,0,0,0])
 assert.equal(battleProgress(duo,log.slice(0,3)).teams[0].floor,'B')
 const next=battleProgress(duo,log.slice(0,5))
 assert.equal(next.phase,1)
 assert.equal(next.teams[0].machine,'row')
 assert.equal(next.teams.length,1)
 assert.equal(battleProgress(duo,log).done,true)
 assert.equal(personalFloorRounds(duo,log,'A'),4)
 assert.deepEqual(battleTotals(['17','12']),{totals:[29],winner:null})
})
test('distance battle records actual metres separately from CAL',()=>{
 const p={...plan,unit:'m'}
 const erg=plan.erg.map(x=>({...x,erg_max:'m'}))
 assert.equal(battlePlan({group_calorie_battle:plan,items:[...plan.floor,...erg]}),null)
 const checked=battlePlan({group_calorie_battle:p,items:[...plan.floor,...erg]})
 const [row]=battleExercises(checked,0,{row:442,bike:''})
 assert.equal(row.meters,442)
 assert.equal(row.calories,undefined)
})

const roster={start:null,end:null,slot:'B',names:{partner:'Ada'},events:[],personal:{bike:'',row:''},scores:['','','','']}
const change=(state,action,now)=>changeBattleClock(state,action,now,60)
test('roster is separate from timer and cancelling countdown restores the ready screen',()=>{
 assert.equal(change(roster,'start',100),roster)
 assert.equal(change(roster,'countdown',100),roster)
 const ready=change(roster,'prepare',200)
 assert.equal(ready.start,null)
 const countdown=change(ready,'countdown',500)
 assert.deepEqual(battleClock(countdown,60,500),{left:10,elapsed:0,remaining:60})
 const cancel=change(countdown,'cancel',10499)
 assert.equal(cancel.start,null)
 assert.equal(cancel.prepared,true)
 assert.equal(change(cancel,'back',10500).names.partner,'Ada')
 assert.equal(change(countdown,'cancel',10500),countdown)
 assert.deepEqual(battleClock(countdown,60,12200),{left:0,elapsed:1,remaining:59})
})
test('reload during pause excludes paused wall time from results and time cap',()=>{
 const live=change(change(roster,'prepare',1000),'start',1500)
 const paused=JSON.parse(JSON.stringify(change(live,'pause',5450)))
 assert.equal(battleClock(paused,60,80000).elapsed,3)
 assert.equal(change(paused,'finish',80000).end,3)
 const resumed=change(paused,'resume',80000)
 assert.equal(battleClock(resumed,60,80050).elapsed,4)
 assert.equal(change(resumed,'pause',136050).end,60)
})
test('reset retains roster, clears results and never reopens a finished session',()=>{
 const oldDraft={...roster,start:2000,events:[{team:0,seconds:3}],personal:{bike:'12',row:'6'},swapped:true}
 assert.equal(battleClock(oldDraft,60,11000).elapsed,9)
 assert.deepEqual(change(oldDraft,'reset',11000),{...roster,prepared:true,pausedAt:null,swapped:false})
 const finished=change(oldDraft,'finish',11000)
 assert.equal(change(finished,'reset',11500),finished)
})
