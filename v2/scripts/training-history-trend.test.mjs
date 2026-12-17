import assert from 'node:assert/strict'
import test from 'node:test'
import {trainingHistoryTrend} from '../src/components/trainingHistoryTrendModel.js'
import {loadMemberDashboardHistory} from '../src/lib/memberDashboardHistory.js'

const member='test-member'
const at=Date.parse('2026-12-06T23:20:00Z') // Monday 7 Dec in Oslo, still Sunday in UTC
const make=(id,workout_date,result_data={completed:true},member_id=member)=>({id,member_id,workout_date,result_data})
const snap=(overrides={})=>({memberId:member,historyAsOf:at,historyCompleteSince:'2026-11-09',workouts:[],...overrides})

test('four completed Oslo weeks plus current week, with dates and same-day occurrences, exclude non-completions and future dates',()=>{
 const model=trainingHistoryTrend(member,snap({unclassifiedWorkoutCount:1,workouts:[
  make('before','2026-11-08'),make('one','2026-11-09'),make('two','2026-11-09'),
  make('old','2026-11-18',{}),make('completed-status','2026-11-28',{completion_status:'completed'}),
  make('partial','2026-12-02',{completed:false,completion_status:'incomplete'}),make('cap','2026-12-02',{completed:true,completion_status:'time_cap'}),
  make('monday-included','2026-12-07'),make('future-excluded','2026-12-08'),make('other','2026-12-01',{completed:true},'other'),
 ]}))
 assert.deepEqual(model.weeks.map(({weekNumber,start,end,count})=>[weekNumber,start,end,count]),[
  [46,'2026-11-09','2026-11-15',2],[47,'2026-11-16','2026-11-22',0],
  [48,'2026-11-23','2026-11-29',1],[49,'2026-11-30','2026-12-06',0],[50,'2026-12-07','2026-12-13',1],
 ])
 assert.equal(model.total,4)
 assert.deepEqual(model.weeks.map(row=>row.current),[false,false,false,false,true])
 assert.equal(model.maxCount,2)
 assert.equal(model.hasUnclassified,true)
 assert.deepEqual(model.weeks.map(row=>row.dateLabel),['9.–15. nov.','16.–22. nov.','23.–29. nov.','30. nov.–6. des.','7.–13. des.'])
})

test('ISO week labels stay exact across year and month rollover',()=>{
 const model=trainingHistoryTrend(member,snap({historyAsOf:Date.parse('2027-01-04T10:00:00Z'),historyCompleteSince:'2026-12-07'}))
 assert.deepEqual(model.weeks.map(row=>row.weekNumber),[50,51,52,53,1])
 assert.equal(model.weeks[4].year,2027)
 assert.equal(model.weeks[4].current,true)
 assert.equal(model.weeks[3].fullDateLabel,'28. des. 2026 til 3. jan. 2027')
 assert.equal(model.total,0)
 assert.equal(model.maxCount,1)
})

test('missing coverage and mismatched member are unavailable, not false zeroes',()=>{
 assert.equal(trainingHistoryTrend(member,null),null)
 assert.equal(trainingHistoryTrend('other',snap()),null)
 assert.equal(trainingHistoryTrend(member,snap({historyCompleteSince:'2026-11-10'})),null)
 assert.equal(trainingHistoryTrend(member,snap({historyAsOf:'2026-12-07'})),null)
 assert.deepEqual(trainingHistoryTrend(member,snap()).weeks.map(row=>row.count),[0,0,0,0,0])
})

test('chart consumes verified owner-scoped read, refuses truncated history, and annotates mixed status',async()=>{
 const calls=[]
 const row={id:'a',member_id:member,workout_date:'2026-11-10',completed:true}
 const legacy={id:'b',member_id:member,workout_date:'2026-12-06'}
 const client={from(table){assert.equal(table,'workout_logs');const chain={select(){return chain},eq(...x){calls.push(x);return chain},gte(){return chain},lte(){return chain},order(){return chain},limit(){return chain},then(resolve){resolve({data:[row,legacy],count:2,error:null})}};return chain}}
 const now=new Date(at)
 const snapshot=await loadMemberDashboardHistory({client,memberId:member,now})
 assert.deepEqual(calls,[['member_id',member]])
 const trend=trainingHistoryTrend(member,snapshot)
 assert.equal(trend.total,1)
 assert.equal(trend.hasUnclassified,true)
 const truncated={from(){const chain={select(){return chain},eq(){return chain},gte(){return chain},lte(){return chain},order(){return chain},limit(){return chain},then(resolve){resolve({data:[row],count:2,error:null})}};return chain}}
 assert.equal(trainingHistoryTrend(member,await loadMemberDashboardHistory({client:truncated,memberId:member,now})),null)
})

import {sessionDuration,sessionRpe,sessionMetricsPatch,sessionFocus,trainingMetrics,focusLabel} from '../src/lib/trainingActivity.js'
test('EDELWERK actual time and RPE: no guessed duration, scores or effort',()=>{
 const solo={id:'a',result_data:{elapsed_seconds:1200,session_rpe:7,team_score:false},workout_exercises:[{exercise_name:'Air Squat',workout_sets:[{reps:10}]}]}
 const manual={id:'b',result_data:{manual_entry:true,elapsed_seconds:1500,planned_duration_seconds:1800},score_time_seconds:1000}
 assert.equal(sessionDuration(solo),1200);assert.equal(sessionRpe(solo),7)
 assert.equal(sessionDuration(manual),null);assert.equal(sessionRpe(manual),null)
 const data=solo.result_data,patch=sessionMetricsPatch(data,{minutes:'25',rpe:'8'})
 assert.deepEqual(patch.result_data,{...data,session_duration_seconds:1500,session_rpe:8})
 assert.equal(data.session_rpe,7)
 for(const input of [{minutes:'-1',rpe:'8'},{minutes:'20',rpe:'11'},{minutes:'20',rpe:'6.5'}])assert.throws(()=>sessionMetricsPatch(data,input))
 const cleared=sessionMetricsPatch(data,{minutes:'',rpe:''})
 assert.equal(cleared.result_data.session_rpe,null)
 assert.equal(sessionDuration({result_data:cleared.result_data}),1200)
 assert.equal(focusLabel(sessionFocus(solo)),'Bein')
 const team={...solo,id:'c',result_data:{team_score:true,score_scope:'team'}}
 assert.deepEqual(sessionFocus(team),{lower:0,upper:0,core:0})
 const m=trainingMetrics([solo,solo,manual,team]);assert.equal(m.count,3);assert.equal(m.seconds,1200);assert.equal(m.durationCount,1);assert.equal(m.rpe,7);assert.equal(m.rpeCount,1);assert.equal(m.focus.lower,1)
})
test('EDELWERK week sums actual elapsed, no cross-account or future rows',()=>{
 const rows=[make('known','2026-12-07',{completed:true,elapsed_seconds:1200,session_rpe:8}),make('manual','2026-12-07',{completed:true,manual_entry:true,elapsed_seconds:1500}),make('foreign','2026-12-07',{completed:true,elapsed_seconds:9999},'other'),make('future','2026-12-08',{completed:true,elapsed_seconds:9999})]
 const week=trainingHistoryTrend(member,snap({workouts:rows})).weeks.at(-1)
 assert.equal(week.count,2);assert.equal(week.metrics.seconds,1200);assert.equal(week.metrics.durationCount,1);assert.equal(week.metrics.rpe,8)
})

test('EDELWERK draft keeps optional inputs in idempotent save fingerprint and prompts on discard',async()=>{
 const {workoutSaveFingerprint}=await import('../src/lib/workoutDraft.js')
 const {hasManualEntryChanges}=await import('../src/lib/retrospectiveWod.js')
 const base={mode:'active',manualEntry:true,title:'Manuell trening'}
 assert.notEqual(workoutSaveFingerprint(base),workoutSaveFingerprint({...base,sessionRpeDraft:'7'}))
 assert.equal(hasManualEntryChanges({...base,sessionMinutesDraft:'30'}),true)
 assert.equal(sessionRpe({result_data:{session_rpe:true}}),null)
 assert.equal(sessionDuration({result_data:{elapsed_seconds:true}}),null)
})

test('KÖRPERWERK whole-session perceived effort requires both real time and RPE',async()=>{
 const {perceivedSessionLoad,trainingMetrics}=await import('../src/lib/trainingActivity.js')
 const a={id:'a',result_data:{elapsed_seconds:1200,session_rpe:7}},b={id:'b',result_data:{manual_entry:true,elapsed_seconds:1500,session_rpe:9}}
 assert.equal(perceivedSessionLoad(a),140);assert.equal(perceivedSessionLoad(b),null)
 const m=trainingMetrics([a,a,b]);assert.equal(m.effort,140);assert.equal(m.effortCount,1)
})

test('EDELWERK primary focus is separate from secondary involvement and time has provenance',async()=>{
 const {sessionFocusProfile,sessionDurationSource}=await import('../src/lib/trainingActivity.js')
 const log={result_data:{elapsed_seconds:600},exercises:[{exercise_name:'Reverse Lunge',sets:[{reps:8}]},{exercise_name:'Push-up',sets:[{reps:10}]}]}
 const p=sessionFocusProfile(log)
 assert.equal(p.primary.lower,1);assert.equal(p.primary.upper,1);assert.equal(p.primary.core,0)
 assert.equal(sessionDurationSource(log),'timer')
 assert.equal(sessionDurationSource({result_data:{manual_entry:true,elapsed_seconds:600}}),null)
 assert.equal(sessionDurationSource({result_data:{manual_entry:true,session_duration_seconds:1800}}),'self-reported')
})
