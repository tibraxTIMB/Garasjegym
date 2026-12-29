import test from 'node:test'
import assert from 'node:assert/strict'
import {battleClock,changeBattleClock,battleProgress,personalFloorRounds,battleTotals,battleExercises,battleLog,battlePlan,calValue,battleParticipantName} from '../src/lib/groupCalorieBattle.js'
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
 assert.equal(battleExercises(plan,1)[0].sets.length,1)
 assert.equal(battleExercises(plan,0).length,0)
})
test('guest and team calories are separate from personal records',()=>{
 assert.deepEqual(battleExercises(plan,4).map(x=>x.exercise_id),['f'])
 assert.equal(battleTotals(['10','20','15','16']).winner,2)
 assert.equal(battleTotals(['10','20','15','15']).winner,null)
 assert.equal(battleTotals(['10','','15','15']),null)
 for(const v of ['','  ','-1','1.5','NaN',null,[],true,'1e2',100001])assert.equal(calValue(v),null)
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
 const log=battleLog(checked,{slot:'B',events:events([0,0,1]),scores:['442','315','119','234']},60)
 const result=log.result_data.group_calorie_battle
 assert.equal(log.score_distance,undefined)
 assert.equal(log.result_data.distance,undefined)
 assert.equal(result.own_meters,undefined)
 assert.deepEqual(result.team_machine_meters,[442,315,119,234])
 assert.deepEqual(result.team_totals,[757,353])
 assert.equal(result.winner,1)
 assert.equal(result.own_floor_rounds,0)
 assert.deepEqual(log.exercises,[])
})

const roster={start:null,end:null,slot:'B',names:{partner:'Ada'},events:[],scores:['','','','']}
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
 const oldDraft={...roster,start:2000,events:[{team:0,seconds:3}],swapped:true}
 assert.equal(battleClock(oldDraft,60,11000).elapsed,9)
 assert.deepEqual(change(oldDraft,'reset',11000),{...roster,prepared:true,pausedAt:null,swapped:false})
 const finished=change(oldDraft,'finish',11000)
 assert.equal(change(finished,'reset',11500),finished)
})

test('one team total with only the signed-in athlete’s completed sets',()=>{
 const p={...plan,unit:'cal',participant_count:2,floor:[4,6,8,10,12,14].map((reps,i)=>({exercise_name:'Test '+i,exercise_id:'f'+i,reps}))}
 const state={...roster,slot:'A',scores:['167','142','999',''],events:events(Array(8).fill(0)),personal:{bike:0,row:0}}
 const log=battleLog(p,state,1736)
 const result=log.result_data.group_calorie_battle
 assert.equal(log.result_data.elapsed_seconds,1736)
 assert.equal(log.result_data.completed,true)
 assert.deepEqual(result.floor_counts,[8])
 assert.deepEqual(result.team_machine_calories,[167,142])
 assert.deepEqual(result.team_totals,[309])
 assert.equal(result.own_floor_rounds,4)
 assert.equal(log.exercises.length,6)
 assert.equal(log.exercises.flatMap(x=>x.sets).reduce((sum,x)=>sum+x.reps,0),216)
 assert.ok(log.exercises.every(x=>x.sets.length===4))
 for(const key of ['score_calories','score_distance','score_unit','score_time_seconds','"calories"','own_calories','own_meters','Ada'])assert.ok(!JSON.stringify(log).includes(key))
 assert.equal(battleLog(p,{...state,scores:['167','']},10),null)
 const partial=battleLog(p,{...state,events:events([0,0,0]),slot:'B',scores:['51','0']},95)
 assert.equal(partial.result_data.completed,false)
 assert.deepEqual(partial.result_data.group_calorie_battle.team_totals,[51])
 assert.equal(partial.exercises[0].sets.length,1)
})
test('retrospective entry requires team scores and a real personal round count',()=>{
 const state={...roster,retrospective:true,scores:['0','0','4','8'],ownRounds:'2'}
 for(const ownRounds of ['','-1','5','2.1'])assert.equal(battleLog(plan,{...state,ownRounds},0),null)
 const log=battleLog(plan,state,0)
 assert.equal(log.result_data.elapsed_seconds,null)
 assert.deepEqual(log.result_data.group_calorie_battle.team_totals,[0,12])
 assert.equal(log.exercises[0].sets.length,2)
 assert.equal(log.result_data.group_calorie_battle.floor_counts,undefined)
})

import {DEFAULT_BATTLE_BALANCE,battleBalanceSnapshot,balancedBattleResult,readBattleBalance} from '../src/lib/battleBalance.js'
const balancedPlan={...plan,unit:'cal',floor_rounds_per_turn:1,cap_seconds:7200}
const balanceState=(rows,swapSeconds=null)=>({
 slot:'A',balance:{...DEFAULT_BATTLE_BALANCE},swapSeconds,swapped:swapSeconds!==null,
 scores:['80','70','70','80'],
 events:rows.flatMap((r,team)=>r.map(seconds=>({team,seconds}))).sort((a,b)=>a.seconds-b.seconds)
})
function balancedResult(p,state,elapsed,raw=[150,150]){
 const snapshot=battleBalanceSnapshot(p,state,elapsed,battleProgress(p,state.events))
 return balancedBattleResult(snapshot,raw)
}
test('5:30 neutral, faster positive, slower negative at machine-specific rates',()=>{
 const state=balanceState([[270,600],[330,720]],750)
 const b=balancedResult(balancedPlan,state,750)
 assert.deepEqual(b.teams.map(t=>t.rounds.map(r=>[r.seconds,r.points,r.machine])),[
  [[270,188,'bike'],[330,0,'bike']],[[330,0,'row'],[390,-150,'row']]
 ])
 assert.deepEqual(b.teams[0].extras,[{kind:'waiting',machine:'bike',seconds:120,points:-300}])
 assert.equal(b.winner,null) // no winner before both teams finish
})
test('first round after machine swap excludes both barrier waiting and administrative time',()=>{
 const state=balanceState([[330,660,1030,1360],[330,660,1030,1360]],700)
 const b=balancedResult(balancedPlan,state,1360)
 assert.equal(b.complete,true)
 assert.deepEqual(b.teams.map(t=>t.rounds.map(r=>r.seconds)),[[330,330,330,330],[330,330,330,330]])
 assert.deepEqual(b.teams.map(t=>t.points),[0,0])
 assert.equal(b.winner,null)
 assert.deepEqual(b.totals,[1500,1500])
})
test('raw calorie winner can lose adjusted points; unregistered or incomplete rounds never win',()=>{
 const state=balanceState([[270,540,1050,1380],[360,720,1050,1380]],720)
 const b=balancedResult(balancedPlan,state,1380,[145,150])
 assert.equal(b.complete,true)
 assert.equal(b.winner,1)
 const partial=balancedResult(balancedPlan,balanceState([[330],[390]]),600,[100,120])
 assert.equal(partial.complete,false)
 assert.equal(partial.winner,null)
 assert.deepEqual(partial.teams.map(t=>t.extras[0].kind),['unfinished','unfinished'])
 assert.ok(partial.teams.every(t=>t.extras[0].points<0))
})
test('live original elapsed stamps and locked calibration survive save and reload; meter format unchanged',()=>{
 const state=balanceState([[330,660,1030,1360],[330,660,1030,1360]],700)
 const payload=battleLog(balancedPlan,state,1360)
 const raw=payload.result_data.group_calorie_battle
 assert.deepEqual(raw.team_totals,[150,150])
 assert.deepEqual(raw.calorie_balance.round_end_seconds,[[330,660,1030,1360],[330,660,1030,1360]])
 assert.deepEqual(balancedBattleResult(JSON.parse(JSON.stringify(raw.calorie_balance)),raw.team_totals).totals,[1500,1500])
 assert.equal(battleLog({...balancedPlan,unit:'m'},state,1360).result_data.group_calorie_battle.calorie_balance,undefined)
 const invalid={...raw.calorie_balance,swap_seconds:400}
 assert.equal(readBattleBalance(invalid),null)
 assert.equal(battleLog(balancedPlan,{...state,swapSeconds:null},1360),null)
})
test('single team receives corrected points without fictitious opponent or winner',()=>{
 const p={...balancedPlan,participant_count:2}
 const state=balanceState([[330,660,990,1320]],660)
 const x=balancedResult(p,state,1320,[120])
 assert.equal(x.complete,true)
 assert.equal(x.winner,null)
 assert.deepEqual(x.totals,[1200])
})
