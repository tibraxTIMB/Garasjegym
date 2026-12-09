import assert from 'node:assert/strict'
import {slotDate,dateSlot,weekStart,osloDay,appointmentTime,makePlanRows,makeDirectRows,calendarEntries,entriesForDay,canMovePlan,canMoveDirect,validDate,planWodReplacement} from '../src/lib/ptSchedule.js'
const program={id:'p',client_id:'c',status:'active',start_date:'2026-11-30',weeks:6,flow_unlock_mode:'date'}
const wod={id:'w',name:'Test',duration_minutes:18}
assert.equal(slotDate(program,2,3),'2026-12-09')
assert.deepEqual(dateSlot(program,'2026-12-09'),{week:2,day:3})
assert.equal(weekStart('2026-11-26'),'2026-11-23')
assert.equal(osloDay('2026-11-26T23:30:00Z'),'2026-11-27')
assert.equal(appointmentTime('2026-11-26T16:00:00Z'),'17:00')
assert.equal(validDate('2026-02-30'),false)
const rows=makePlanRows({program,existing:[{program_id:'p',sequence_no:8}],wods:[wod,{...wod,id:'w2'}],week:2,day:3,date:'2026-12-09',time:'17:00',memberId:'c'})
assert.deepEqual(rows.map(r=>r.sequence_no),[9,10])
assert.deepEqual(rows.map(r=>r.workout_snapshot.schedule_time),['17:00','17:00'])
assert.throws(()=>makePlanRows({program,wods:[wod],week:2,day:3,date:'2026-12-08',memberId:'c'}))
assert.throws(()=>makePlanRows({program,wods:[wod],week:2,day:3,date:'2026-12-09',memberId:'other'}))
assert.throws(()=>makePlanRows({program,wods:[wod],week:2,day:3,date:'',time:'17:00',memberId:'c'}))
const direct=makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],deadline:'2026-12-09'})
assert.equal(direct[0].due_date,'2026-12-09')
assert.equal(direct[0].linked_session_id,null)
assert.throws(()=>makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],appointment:{id:'s',client_id:'other',status:'planned',starts_at:'2026-12-09T16:00:00Z'}}))
assert.equal(canMovePlan({status:'completed'}),false)
assert.equal(canMovePlan({status:'planned',workout_log_id:'r'}),false)
assert.equal(canMovePlan({status:'planned'}),true)
assert.deepEqual(calendarEntries({program,plan:[{...rows[0],id:'s'}],assignments:[{...direct[0],id:'a',wods:wod}]}).map(x=>[x.key,x.date,x.deadline??false]),[['plan:s','2026-12-09',false],['assignment:a','2026-12-09',true]])
console.log('PT schedule: 18 checks passed')

const standalone=makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],scheduleDate:'2026-12-09',scheduleTime:'17:15'})
assert.equal(standalone[0].scheduled_date,'2026-12-09')
assert.equal(standalone[0].scheduled_time,'17:15')
assert.equal(standalone[0].due_date,null)
assert.equal(standalone[0].linked_session_id,null)
assert.throws(()=>makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],scheduleTime:'17:15'}))
assert.throws(()=>makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],scheduleDate:'2026-12-09',scheduleTime:'25:15'}))
assert.throws(()=>makeDirectRows({memberId:'c',actorId:'pt',wods:[wod],scheduleDate:'2026-12-09',appointment:{id:'s',client_id:'c',status:'planned',starts_at:'2026-12-09T16:00:00Z'}}))
assert.equal(calendarEntries({assignments:[{...standalone[0],id:'a',scheduled_time:'17:15:00',wods:wod}]} )[0].time,'17:15')
assert.equal(canMoveDirect({status:'assigned',scheduled_date:null}),true)
assert.equal(canMoveDirect({status:'completed',scheduled_date:'2026-12-09'}),false)
assert.equal(canMoveDirect({status:'assigned',linked_session_id:'s',scheduled_date:null}),false)
console.log('PT schedule: 11 standalone timing checks passed')

// One assignment keeps one calendar entry even when scheduled time and deadline differ.
const timedWithDeadline={...standalone[0],id:'a2',due_date:'2026-12-11',wods:wod}
const timedEntries=calendarEntries({assignments:[timedWithDeadline]})
assert.equal(timedEntries.length,1)
assert.deepEqual([timedEntries[0].date,timedEntries[0].time,timedEntries[0].dueDate,timedEntries[0].deadline],['2026-12-09','17:15','2026-12-11',false])
const linkedEntries=calendarEntries({assignments:[{...direct[0],id:'a3',linked_session_id:'pt1',wods:wod}],appointments:[{id:'pt1',starts_at:'2026-12-08T16:30:00Z',status:'planned'}]})
const linkedAssignment=linkedEntries.find(e=>e.kind==='assignment')
assert.deepEqual([linkedAssignment.date,linkedAssignment.time,linkedAssignment.dueDate],['2026-12-08','17:30','2026-12-09'])
assert.equal(calendarEntries({assignments:[{...direct[0],id:'a4'}]})[0].deadline,true)

import {resolvePlanSlot} from '../src/lib/ptSchedule.js'
assert.deepEqual(resolvePlanSlot(program,{week:2,day:3,time:'17:15'}),{week:2,day:3,date:'2026-12-09',time:'17:15'})
assert.throws(()=>resolvePlanSlot(program,{week:2,day:3,date:'2026-12-08'}))
assert.throws(()=>resolvePlanSlot(program,{week:7,day:1}))
assert.throws(()=>resolvePlanSlot(program,{week:1,day:1,time:'25:00'}))
assert.throws(()=>resolvePlanSlot({...program,start_date:null},{week:1,day:1,time:'17:00'}))
assert.deepEqual(resolvePlanSlot({...program,start_date:null,flow_unlock_mode:'open'},{week:1,day:1}),{week:1,day:1,date:'',time:''})

import {libraryAppointmentStart,libraryAppointmentRow,sameLibraryAppointment} from '../src/lib/libraryTrainingEntry.js'
import assertReplay from 'node:assert/strict'
assertReplay.equal(libraryAppointmentStart('2026-12-05','10:00',0),'2026-12-05T09:00:00.000Z')
assertReplay.equal(libraryAppointmentStart('2026-07-05','10:00',0),'2026-07-05T08:00:00.000Z')
assertReplay.throws(()=>libraryAppointmentStart('2026-03-29','02:30',0))
assertReplay.throws(()=>libraryAppointmentStart('2026-10-25','02:30',0))
assertReplay.throws(()=>libraryAppointmentStart('2026-12-05','10:00',Date.parse('2026-12-06')))
const replayRow=libraryAppointmentRow({id:'new',wod:{id:'old',name:'Svart Motor'},memberId:'client',actorId:'pt',date:'2026-12-05',time:'10:00',duration:30},0)
assertReplay.deepEqual(replayRow.wod_ids,['old'])
assertReplay.equal(sameLibraryAppointment(replayRow,replayRow),true)
assertReplay.equal(sameLibraryAppointment({...replayRow,client_id:'other'},replayRow),false)

// FREIWERK route wiring: static contract in addition to appointment domain tests.
import {readFileSync as readFreiwerkSource} from 'node:fs'
const freiwerkCard=readFreiwerkSource(new URL('../src/components/WodCard.jsx',import.meta.url),'utf8')
const freiwerkLibrary=readFreiwerkSource(new URL('../src/components/WodLibrary.jsx',import.meta.url),'utf8')
assertReplay.match(freiwerkCard,/onPlan&&<button[^>]*onClick=\{onPlan\}/)
assertReplay.match(freiwerkLibrary,/onPlan=\{staff&&!simpleMode&&directTraining&&!protectedMode/)

const context={schedule_time:'18:20',description:'Coach brief',exercises:['Balance'],advancement_criteria:'Stable',agenda:'Practice',materials:'Mat',preparation:'Prepare mat'}
const planWod={title:'PT practice',coach_note:'Use mat',workout_snapshot:{...context,title:'Old',wod_title:'Old',movements:'Old movement',timing:'Old clock'}}
assert.deepEqual(planWodReplacement(planWod,[wod],wod.id).snapshot,{id:wod.id,title:wod.name,wod_title:wod.name,format:undefined,duration_minutes:18,movements:undefined,notes:undefined,timer_settings:undefined,...context})
assert.deepEqual(planWodReplacement(planWod,[wod],'').snapshot,{title:'PT practice',format:'Eigen økt',movements:[],notes:'Use mat',...context})
assert.throws(()=>planWodReplacement(planWod,[],'w'),/ikkje lenger tilgjengeleg/)
assert.throws(()=>planWodReplacement(planWod,[{...wod,is_archived:true}],'w'),/ikkje lenger tilgjengeleg/)
const skill={...planWod,workout_snapshot:{...planWod.workout_snapshot,pt_skill_parts:[{conceptId:'wall-handstand'}]}}
assert.deepEqual(planWodReplacement(skill,[wod],wod.id).snapshot.pt_skill_parts,[{conceptId:'wall-handstand'}])
assert.throws(()=>planWodReplacement(skill,[wod],''),/progresjonsarbeid/)

import {exactAssignmentReceipt} from '../src/lib/ptSchedule.js'
const requestedAssignment=[{id:'one'},{id:'two'}]
assert.equal(exactAssignmentReceipt(requestedAssignment,[{id:'two'},{id:'one'}]),true)
assert.equal(exactAssignmentReceipt(requestedAssignment,[{id:'one'},{id:'elsewhere'}]),false)
assert.equal(exactAssignmentReceipt(requestedAssignment,[{id:'one'},{id:'one'}]),false)
assert.equal(exactAssignmentReceipt(requestedAssignment,[{id:'one'},null]),false)
assert.equal(exactAssignmentReceipt(requestedAssignment,[{id:'one'}]),false)
assert.equal(exactAssignmentReceipt([{id:'one'},{id:'one'}],[{id:'one'},{id:'one'}]),false)
assert.equal(exactAssignmentReceipt([{}],[{}]),false)
