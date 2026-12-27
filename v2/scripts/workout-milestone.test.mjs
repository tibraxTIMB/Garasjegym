import test from 'node:test'
import assert from 'node:assert/strict'
import {isMilestone,milestoneStats,readMilestone} from '../src/lib/workoutMilestone.js'
const lift=(name='Deadlift')=>({exercise_name:name,workout_sets:[{reps:5,load_kg:60},{reps:2,load_kg:22.5}]})
test('every 25, no upper limit',()=>{
 for(const n of [25,50,75,100,125,1000])assert.ok(isMilestone(n))
 for(const n of [0,24,26,-25,null])assert.ok(!isMilestone(n))
})
test('count each exercise and primary muscle once per session, sum each actual set',()=>{
 const stats=milestoneStats([{result_data:{elapsed_seconds:50,session_duration_seconds:1800},workout_exercises:[lift(),lift()]},{result_data:{elapsed_seconds:600},workout_exercises:[lift()]}])
 assert.equal(stats.seconds,2400)
 assert.equal(stats.kg,1035)
 assert.deepEqual(stats.exercises,[{name:'Deadlift',n:2}])
 assert.ok(stats.muscles.length&&stats.muscles.every(m=>m.n===2))
})
test('no skipped sets, combined team loads, erg loads or manual timers',()=>{
 const stats=milestoneStats([{result_data:{manual_entry:true,elapsed_seconds:99,exercise_results:[{exercise_name:'Deadlift',sets:[{flow_status:'skipped'},{flow_status:'skipped'}]}]},workout_exercises:[lift(),lift('Bike erg')]},{result_data:{team_score:true},workout_exercises:[lift()]}])
 assert.equal(stats.seconds,0)
 assert.equal(stats.kg,0)
 assert.ok(!stats.exercises.some(e=>e.name==='Deadlift'))
})
test('read only the correct member, verify saved ID and skip seen milestones',async()=>{
 const data=Array.from({length:125},(_,i)=>({member_id:'m',id:String(i)}))
 let pages=0
 const client={from:()=>({select:(_,o)=>({eq:(k,v)=>{
  assert.deepEqual([k,v],['member_id','m'])
  return o?.head?{count:data.length}:{order:()=>({range:(a,b)=>{pages++;return {data:data.slice(a,b+1)}}})}
 }})})}
 const read=(id,seen=false)=>readMilestone(client,'m',id,()=>true,()=>seen)
 assert.equal(await read('1',true),null)
 assert.equal(pages,0)
 assert.equal((await read('124')).count,125)
 assert.equal(pages,3)
 assert.equal(await read('999'),null)
 data[0].member_id='other'
 assert.equal(await read('1'),null)
})
test('ignore planned weight and use corrected logged values',()=>{
 const exercise=lift()
 const snapshot={exercise_name:'Deadlift',sets:[{reps:5,load_kg:60,planned_fields:['load_kg']},{reps:2,load_kg:55,planned_fields:['load_kg']}]}
 assert.equal(milestoneStats([{result_data:{exercise_results:[snapshot]},workout_exercises:[exercise]}]).kg,45)
})
