import {battleMachines,saveBattleMachines} from '../src/lib/battleMachines.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {battleHistory,battleFloorRows} from '../src/lib/battleHistory.js'
import {wodHistoryResults,optionalNumber} from '../src/lib/workoutDetail.js'
import {mergeSavedExerciseCorrections} from '../src/lib/workoutCorrections.js'
import {result} from '../src/lib/ptLogHistory.js'
import {ptResultSummary} from '../src/lib/ptWodReview.js'
import {readableMemberTables} from '../src/lib/memberWorkoutSummary.js'

const legacy={version:1,participant_count:2,own_slot:'A',own_floor_rounds:4,unit:'cal',team_totals:[309],
 team_machine_calories:[167,142],own_calories:{row:0,bike:0}}
const log={id:'log',format:'For Time',score_calories:0,score_time_seconds:1736,result_data:{group_calorie_battle:legacy,calories:0}}
const component=name=>readFileSync(new URL('../src/components/'+name+'.jsx',import.meta.url),'utf8')
const page=component('MyPage')
const scoreLine=Function('battleHistory',page.slice(page.indexOf('function logScoreLine('),page.indexOf('function LogMetrics('))+'\nreturn logScoreLine')(battleHistory)

test('v1 team score replaces zero or stale personal calories in history',()=>{
 const battle=battleHistory(legacy)
 assert.equal(battle.line,'Lag · 309 CAL')
 assert.deepEqual(battle.stats,[{label:'Lagresultat',value:'309 CAL'},{label:'Eigne golvrundar',value:4}])
 for(const score_calories of [0,151,null]){
  const saved={...log,score_calories}
  assert.equal(scoreLine(saved),'Lag · 309 CAL · 28:56')
  assert.deepEqual(wodHistoryResults(saved),[{id:'battle',label:'Lagresultat',result:'309 CAL · 28:56'}])
  assert.equal(result({score_calories,battle:legacy}),'Lag · 309 CAL')
  assert.deepEqual(ptResultSummary(saved).slice(0,2),battle.stats)
  assert.equal(readableMemberTables([], [saved],[],[])[0][1][1][7],'Lag · 309 CAL · 28:56')
 }
})

test('two teams show own team first and retain the opposing score in details',()=>{
 const meters={version:2,unit:'m',participant_count:4,team_totals:[4820,4740],own_slot:'D',own_floor_rounds:3}
 const saved={...log,score_distance:1060,result_data:{group_calorie_battle:meters}}
 assert.equal(scoreLine(saved),'Lag 2 · 4740 m · 28:56')
 assert.deepEqual(battleHistory(meters).stats,[{label:'Lag 2',value:'4740 m'},{label:'Lag 1',value:'4820 m'},{label:'Eigne golvrundar',value:3}])
 assert.equal(battleHistory({...meters,team_index:0}).line,'Lag 1 · 4820 m')
 assert.equal(battleHistory({...meters,own_slot:'A',team_index:1}).line,'Lag 2 · 4740 m')
 assert.ok(!ptResultSummary(saved).some(s=>s.label==='Distanse'))
 assert.equal(wodHistoryResults(saved)[0].result,'4740 m · 28:56')
})

test('missing totals remain missing while measured zero and ordinary workouts are preserved',()=>{
 assert.equal(battleHistory({...legacy,team_totals:null,own_calories:{row:20,bike:45}}).line,'Lag · Ikkje registrert')
 assert.equal(battleHistory({...legacy,team_totals:[0]}).line,'Lag · 0 CAL')
 assert.equal(scoreLine({...log,result_data:{}}),'For Time · 28:56 · 0 cal')
 assert.equal(battleHistory(null),null)
})

test('old empty erg placeholders are hidden, real sets remain',()=>{
 const floor={exercise_name:'Push-up',workout_sets:[{reps:8}]}
 const row={exercise_name:'Row',workout_sets:[{reps:6,load_kg:30}]}
 assert.deepEqual(battleFloorRows([floor,{exercise_name:'Bike erg',workout_sets:[{reps:null}]},{exercise_name:'Row'},row]),[floor,row])
})

test('editing an individual set preserves the team payload and omits all personal erg fields',async()=>{
 const src=component('WorkoutDetail'),start=src.indexOf(' async function save(event){'),ending='  }finally{setSaving(false)}'
 const handler=src.slice(start,src.indexOf(ending,start)+ending.length)+'\n }\nreturn save'
 const ex={id:'ex',sort_order:1,exercise_name:'Push-up',workout_sets:[{id:'set',set_number:1,reps:8}]}
 const data={...log.result_data,exercise_results:[{exercise_name:'Push-up',sets:[{reps:8}]}]}
 const workout={...log,result_data:data},writes={},errors=[]
 const supabase={from(table){return {update(patch){writes[table]=patch;return {
  eq(){return this},select(){return this},async maybeSingle(){return {data:{id:'set'}}},async single(){return {data:{id:log.id,...patch}}}
 }}}}}
 const ctx={removal:null,saving:false,setError:x=>{if(x)errors.push(x)},setNotice:()=>{},setSaving:()=>{},isSynchron:false,isSamspel:false,
  editMode:'correction',afterEntry:false,form:{title:'Battle',workout_date:'2026-12-28',note:'',system:[],score_unit:'m',score_calories:'30',score_distance:'60'},
  optionalNumber,exercises:[ex],setDrafts:{set:{reps:'7'}},initialSetValues:x=>x,mergeSavedExerciseCorrections,addedSets:{},variantDraft:{},confirmedParts:{},
  workout,data,memberId:'member',supabase,setEditing:()=>{},setEditMode:()=>{},onSaved:()=>{}}
 const save=Function(...Object.keys(ctx),handler)(...Object.values(ctx))
 await save({preventDefault(){}})
 assert.deepEqual(errors,[])
 assert.equal(writes.workout_sets.reps,7)
 assert.equal(writes.workout_logs.result_data.exercise_results[0].sets[0].reps,7)
 assert.deepEqual(writes.workout_logs.result_data.group_calorie_battle,legacy)
 for(const k of ['score_calories','score_distance','score_unit'])assert.ok(!Object.hasOwn(writes.workout_logs,k))
})

test('member history lists only the athlete’s strength sets under the team score',()=>{
 const rows=[{id:'floor',workout_log_id:'log',exercise_name:'Push-up'},{id:'erg',workout_log_id:'log',exercise_name:'Bike erg'}]
 const sets=[{workout_exercise_id:'floor',reps:8},{workout_exercise_id:'erg',reps:null}]
 const saved={...log,result_data:{...log.result_data,exercise_results:[{exercise_name:'Push-up',sets:[{reps:8}]},{exercise_name:'Bike erg',calories:0}]}}
 const [overview,details]=readableMemberTables([], [saved],rows,sets)
 assert.equal(overview[1][1][7],'Lag · 309 CAL · 28:56')
 assert.equal(details[1].length,2)
 assert.equal(details[1][1][5],'Push-up')
 assert.equal(details[1][1][9],8)
 assert.equal(details[1][1][14],null)
})

test('v2 shows the shared elapsed time without scoring an individual For Time result',()=>{
 const saved={...log,score_time_seconds:null,score_calories:null,result_data:{elapsed_seconds:1736,group_calorie_battle:{version:2,team_totals:[309],own_floor_rounds:4,unit:'cal'}}}
 assert.equal(scoreLine(saved),'Lag · 309 CAL · 28:56')
 assert.equal(wodHistoryResults(saved)[0].result,'309 CAL · 28:56')
 assert.equal(readableMemberTables([], [saved],[],[])[0][1][1][7],'Lag · 309 CAL · 28:56')
})

test('machine breakdown never synthesizes a personal result or a missing value',()=>{
 const view=battleMachines(legacy)
 assert.equal(view.line,'Sykkel 167 CAL · Romaskin 142 CAL')
 assert.equal(view.teams[0].total,'309 CAL')
 const partial=battleMachines({...legacy,team_machine_calories:[0,null]})
 assert.equal(partial.line,'Sykkel 0 CAL · Romaskin –')
 assert.deepEqual(partial.values,['0',''])
 assert.equal(partial.teams[0].total,'309 CAL')
 assert.equal(battleMachines({...legacy,team_machine_calories:undefined}).line,'')
 assert.equal(battleMachines(legacy,['0','0']).teams[0].total,'0 CAL')
 assert.equal(battleMachines(legacy,['167','']).teams[0].total,'–')
})

test('four athletes keep bike and rower in stable visual order and the original storage order',()=>{
 const m={version:2,unit:'m',participant_count:4,team_index:1,team_machine_meters:[400,250,200,460],team_totals:[650,660]}
 const view=battleMachines(m)
 assert.equal(view.line,'Sykkel 460 m · Romaskin 200 m')
 assert.deepEqual(view.teams[1].machines.map(x=>x.index),[3,2])
 assert.equal(view.totals.winner,2)
 const tie=battleMachines(m,['400','250','200','450'])
 assert.equal(tie.totals.winner,null)
 assert.equal(tie.teams[1].total,'650 m')
 assert.deepEqual(tie.scores,[400,250,200,450])
 assert.equal(battleMachines(m,['400','250','200','440']).totals.winner,1)
})

test('editing sends only machine numbers, id and revision, then verifies the server result',async()=>{
 const original={...log,updated_at:'revision'}
 const edit={id:'log',version:'revision',values:['150','180']}
 const updated={id:'log',updated_at:'next',result_data:{group_calorie_battle:{...legacy,team_machine_calories:[150,180],team_totals:[330],winner:null}}}
 const calls=[],client={rpc:async(...args)=>{calls.push(args);return {data:updated}}}
 for(const v of ['','-1','2.5','1e1','100001',' ']){
  await assert.rejects(saveBattleMachines(client,original,{...edit,values:[v,'180']}))
 }
 await assert.rejects(saveBattleMachines(client,original,{...edit,version:'stale'}))
 assert.equal(calls.length,0)
 assert.equal(await saveBattleMachines(client,original,edit),updated)
 assert.deepEqual(calls,[['correct_battle_machines',{p_log:'log',p_expected:'revision',p_scores:[150,180]}]])
 assert.deepEqual(legacy.team_machine_calories,[167,142])
 await assert.rejects(saveBattleMachines({rpc:async()=>({data:original})},original,edit),/stadfesta/)
 await assert.rejects(saveBattleMachines({rpc:async()=>({error:Error('Konflikt')})},original,edit),/Konflikt/)
})

test('balanced histories show corrected points while raw machine values remain CAL; editing recalculates only the raw contribution',()=>{
 const snapshot={version:2,reference_seconds:180,bike_cal_per_min:13,row_cal_per_min:10,correction_percent:125,
  rounds_per_phase:4,elapsed_seconds:1470,swap_seconds:750,round_end_seconds:[[160,320,480,640,910,1070,1230,1390],[180,360,540,720,930,1110,1290,1470]]}
 const battle={version:2,participant_count:4,own_slot:'A',own_floor_rounds:2,unit:'cal',
  team_totals:[145,150],team_machine_calories:[70,75,75,75],calorie_balance:snapshot}
 const model=battleMachines(battle)
 assert.equal(model.teams[0].total,'145 CAL')
 assert.equal(model.balanced.winner,1)
 assert.equal(model.balanced.totals[0],1526)
 assert.equal(battleHistory(battle).line,'Lag 1 · 152,6 p')
 const modified=battleMachines(battle,['60','75','75','75'])
 assert.equal(modified.balanced.winner,2)
 assert.equal(modified.balanced.totals[0],1426)
 assert.deepEqual(modified.balanced.teams,model.balanced.teams)
 assert.deepEqual(battle.calorie_balance,snapshot)
})

test('historic completed duo has measured floor turns but never fabricated individual round times',()=>{
 const snapshot={version:3,reference_seconds:180,bike_cal_per_min:13,row_cal_per_min:10,correction_percent:125,
  rounds_per_phase:4,elapsed_seconds:1500,turn_end_seconds:[[330,720,1080,1500]]}
 const historical={...legacy,version:2,calorie_balance:snapshot,floor_counts:[8],completed:true}
 const model=battleMachines(historical)
 assert.deepEqual(model.balanced.teams[0].turns.map(t=>[t.seconds,t.machine,t.points]),[
  [330,'bike',81],[390,'bike',-81],[360,'row',0],[420,'row',-125]])
 assert.equal(model.balanced.historicalTurnTimes,true)
 assert.deepEqual(model.balanced.teams[0].rounds,[])
 assert.equal(model.balanced.totals[0],2965)
 assert.equal(model.balanced.winner,null)
 assert.equal(battleHistory(historical).line,'Lag · 296,5 p')
 assert.equal(battleMachines(historical,['160','140']).balanced.totals[0],2875)
 for(const bad of [
  {...snapshot,turn_end_seconds:[[330,720,1080]]},
  {...snapshot,turn_end_seconds:[[330,720,720,1500]]},
  {...snapshot,turn_end_seconds:[[330,720,1080,1499]]},
  {...snapshot,turn_end_seconds:[[330,720,1080,1500],[350,710,1100,1500]]},
  {...snapshot,round_end_seconds:[[100,330,500,720,900,1080,1300,1500]]},
  {...snapshot,swap_seconds:720}
 ])assert.equal(battleHistory({...historical,calorie_balance:bad}).line,'Lag · 309 CAL')
 const details=component('BattleRoundTimes')
 assert.match(details,/Maskinbyte kan inngå i tur 3/)
 assert.match(details,/enkeltrundar vart ikkje registrerte/i)
})
