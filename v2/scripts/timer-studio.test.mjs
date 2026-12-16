import test from 'node:test'
import assert from 'node:assert/strict'
import {canOpenTimerStudio,makeTimerStudioSession} from '../src/lib/timerStudio.js'
const source={id:'original',name:'Test',format:'AMRAP',is_published:true,timer_settings:{workout_schema:{format:'AMRAP',items:[{exercise_name:'Air squat',reps:10}],wod_engine:{participation:'individual',blocks:[{format:'AMRAP'}]}}}}
const ready={mode:'active',source,snapshot:{elapsed:0,hasStarted:false,running:false}}
test('studio is opt-in and cannot replace running, linked, retrospective or special workouts',()=>{
 assert.equal(canOpenTimerStudio({mode:'home'}),true)
 assert.equal(canOpenTimerStudio(ready),true)
 for(const patch of [{offline:true},{manualEntry:true},{finishOpen:true},{classSessionId:'class'},{assignmentId:'pt'},{programSessionId:'plan'},{appointmentId:'appointment'},{snapshot:{elapsed:1}},{snapshot:{hasStarted:true}},{snapshot:{countdownDeadline:123}},{snapshot:{active_block_index:1}},{snapshot:{block_results:{a:{elapsed:2}}}},{source:{...source,personal_ygig:true}},{source:{...source,session_wod_ids:['one']}},{source:{...source,timer_settings:{workout_schema:{group_calorie_battle:{}}}}},{source:{...source,timer_settings:{workout_schema:{samspel:{}}}}}])assert.equal(canOpenTimerStudio({...ready,...patch}),false,JSON.stringify(patch))
 assert.equal(canOpenTimerStudio({...ready,source:null,items:[{exercise_name:'Air squat'}]}),false)
 assert.equal(canOpenTimerStudio({...ready,source:null,items:[]}),true)
})
test('validated payload keeps actual WOD schema and drops saved WOD attribution',()=>{
 const copy=makeTimerStudioSession(source)
 assert.equal(copy.id,null);assert.equal(copy.is_published,false);assert.deepEqual(copy.session_wod_ids,[])
 assert.equal(copy.timer_settings,source.timer_settings);assert.equal(source.id,'original');assert.equal(source.is_published,true)
 assert.throws(()=>makeTimerStudioSession({name:'empty'}))
})
