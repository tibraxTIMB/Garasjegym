import test from 'node:test'
import assert from 'node:assert/strict'
import {trainingActivity} from '../src/lib/trainingActivity.js'
import {progressHighlight,sessionLabel} from '../src/lib/logProgress.js'
import {teammateName,ownBattlePartner,readWorkoutTeammates} from '../src/lib/workoutTeammates.js'
import {historicalPRVictories} from '../src/lib/prVictory.js'

test('training weeks span years and count actual dates once without bookings or future rows',()=>{
 const logs=['2025-12-07','2025-12-28','2025-12-29','2026-01-01','2026-01-04','2026-01-05'].map((workout_date,id)=>({id:String(id),workout_date}))
 const a=trainingActivity([...logs,logs[2],{id:'extra'}],new Date(2026,0,4,18))
 assert.deepEqual(a.recentWeeks.map(w=>w.count),[0,1,0,0,1,3])
 assert.equal(a.totalWeeks,3)
 assert.equal(a.week,3)
 assert.equal(a.month,2)
 assert.equal(a.activeWeeks,1)
 assert.equal(sessionLabel(1),'1 økt')
 assert.equal(sessionLabel(14),'14 økter')
})
test('milestones point to the right session despite backfills, gaps and same-day workouts',()=>{
 const logs=Array.from({length:14},(_,i)=>({id:'w'+i,created_at:'2026-12-01T'+String(i+8).padStart(2,'0')+':00',workout_date:'2026-12-01'})).reverse()
 const find=list=>progressHighlight(list,new Map(),'2026-12-30')
 assert.equal(find([]),null)
 assert.equal(find(logs).milestone,10)
 assert.equal(find([...logs,{id:'future',workout_date:'2027-02-01'}]).log.id,'w9')
 assert.equal(find(logs.slice(-3)).log.id,'w0')
 assert.equal(find(logs.slice(-5)).log.id,'w4')
})
test('a supported increase opens its actual log and excludes stale PR flags, team scores and first lifts',()=>{
 const lift=(id,load)=>({id,workout_date:'2026-12-0'+id,workout_exercises:[{exercise_name:'Benkpress',workout_sets:[{reps:4,load_kg:load}]}]})
 const first=lift('1',25),next=lift('2',27.5)
 const gain={name:'Benkpress',load_kg:27.5,previous_kg:25}
 const bad={...lift('3',20),result_data:{pr_victories:[gain]}}
 const team={...lift('4',27.5),result_data:{participation_verified:'team',pr_victories:[gain]}}
 const pick=logs=>progressHighlight(logs,historicalPRVictories(logs),'2026-12-30')
 assert.equal(pick([first,bad,team]).gain,undefined)
 assert.equal(pick([team,next,bad,first]).gain.previous_kg,25)
 assert.equal(pick([team,next,bad,first]).log.id,'2')
 next.result_data={pr_victories:[gain]}
 assert.equal(pick([team,next,bad,first]).gain.load_kg,27.5)
})
test('only explicit teammate names are shown and the linked name wins',()=>{
 const result_data={personal_partner:{name:'  Elise  Åsen  ',mode:'YGIG'}}
 assert.equal(teammateName({result_data}),'Elise Åsen')
 assert.equal(teammateName({result_data,teammateName:'Ada'}),'Ada')
 assert.equal(teammateName({note:'Partnar: Ada',result_data:{team_score:true}}),'')
 assert.equal(teammateName({result_data:{personal_partner:{name:{id:'other'}}}}),'')
 assert.deepEqual(ownBattlePartner('Ada','recipient'),{})
 assert.deepEqual(ownBattlePartner('  ',null),{})
 assert.deepEqual(ownBattlePartner(' Ada ',null),{personal_partner:{name:'Ada'}})
})
test('name lookup is batched, scoped to requested logs and optional on errors or stale requests',async()=>{
 const ids=Array.from({length:401},(_,i)=>String(i))
 const calls=[]
 const client={rpc:async(name,{p_log_ids})=>{
  calls.push([name,p_log_ids.length])
  return {data:[{log_id:p_log_ids[0],partner_name:' Ada '},{log_id:'other',partner_name:'Other'}]}
 }}
 const names=await readWorkoutTeammates(client,[...ids,ids[0]])
 assert.deepEqual(calls,[200,200,1].map(n=>['workout_teammates',n]))
 assert.deepEqual([...names],[['0','Ada'],['200','Ada'],['400','Ada']])
 let current=true
 const slow={rpc:async(...args)=>{current=false;return client.rpc(...args)}}
 assert.equal((await readWorkoutTeammates(slow,ids,()=>current)).size,0)
 assert.equal((await readWorkoutTeammates({rpc:async()=>{throw Error('timeout')}},ids)).size,0)
 assert.equal((await readWorkoutTeammates({rpc:async()=>({error:{}})},ids)).size,0)
})
