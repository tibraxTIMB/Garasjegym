import {writeFileSync} from 'node:fs'
import {workoutXlsx} from '../src/lib/exportwerkXlsx.js'
import {makeWorkoutExport} from '../src/lib/exportwerk.js'
const d=makeWorkoutExport([{id:'w',title:'=1+1',workout_date:'2026-11-26',format:'Strength'}],[{id:'e',workout_log_id:'w',exercise_name:'Air squat'},{id:'f',workout_log_id:'w',exercise_name:'Row'}],[{id:'s',workout_exercise_id:'e',set_number:1,reps:5,load_kg:20},{id:'t',workout_exercise_id:'e',set_number:2,reps:0,load_kg:null}])
writeFileSync('/tmp/exportwerk.xlsx',workoutXlsx(d,'2026-11-01','2026-11-26'))

import {makeMemberExport} from '../src/lib/memberWorkoutExport.js'
import {tabularXlsx} from '../src/lib/exportwerkXlsx.js'
const member=makeMemberExport([{id:'a',display_name:'=1+1',active:true},{id:'b',display_name:'B'}],[{id:'w',member_id:'a',workout_date:'2026-12-07',title:'Test'}],[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges'}],[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55},{id:'t',workout_exercise_id:'e',set_number:2,reps:0,load_kg:null}]);writeFileSync('/tmp/member-workouts.xlsx',tabularXlsx(member.sheets))

{const members=[{id:'a',display_name:'A',active:true}];const item={exercise_name:'Barbell Lunges',block_id:'p',sort_order:1,levels:{rx:{sets:'3',reps:'6',loadMode:'kg',loadKgMen:'60',loadKgWomen:'40'},scaled:{sets:'3',reps:'6',loadMode:'kg',loadKg:'45'},foundation:{reps:'4',loadMode:'bodyweight'}},sets:[{reps:6,load_kg:60,load_mode:'kg'}]};const log={id:'w',member_id:'a',title:'Destructio',workout_date:'2026-12-07',format:'Samansett økt',source_wod_id:'original',result_data:{prescription_level:'rx',prescription_variant:'men',report_parts:[{id:'p',title:'Styrke',format:'Strength',seconds:1020,items:[item]}],exercise_results:[{block_id:'p',exercise_name:'Barbell Lunges',sets:[{reps:6,load_kg:55,rir:2}]}]}};const exercises=[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges',sort_order:1}],sets=[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55}];writeFileSync('/tmp/member-wod-history.xlsx',tabularXlsx(makeMemberExport(members,[log],exercises,sets).sheets))}

{const m=[{id:'a',display_name:'Medlem A'},{id:'b',display_name:'Medlem B'}],item={exercise_name:'Barbell Lunges',levels:{rx:{sets:3,reps:6,loadMode:'kg',loadKg:55}}},l={id:'w',member_id:'a',workout_date:'2026-12-07',title:'=WOD',format:'Strength',result_data:{prescription_level:'rx',report_parts:[{id:'p',title:'Styrke',format:'Strength',items:[item]}],exercise_results:[{exercise_name:'Barbell Lunges',block_id:'p',sets:[{},{}]},{exercise_name:'Row',block_id:'p',sets:[]}]}},e=[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges',sort_order:1},{id:'r',workout_log_id:'w',exercise_name:'Row',sort_order:2,row_value:500,row_unit:'m',meters:500}],s=[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55},{id:'t',workout_exercise_id:'e',set_number:2,reps:5,load_kg:60}];writeFileSync('/tmp/member-readable-history.xlsx',tabularXlsx(makeMemberExport(m,[l],e,s).readableSheets))}

const timed={id:'cap',member_id:'m',title:'Nådde tidsgrensa',workout_date:'2026-12-07',format:'For Time',score_time_seconds:180,result_data:{completed:true,completion_status:'time_cap',time_cap_reached:true,elapsed_seconds:180,block_summary:[{id:'p',title:'Del A',format:'For Time',completed:true,time_cap_reached:true,elapsed:180}]}}
const statuses=makeMemberExport([{id:'m',display_name:'Prøvemedlem'}],[timed],[],[])
writeFileSync('/tmp/member-status-full.xlsx',tabularXlsx(statuses.sheets))
writeFileSync('/tmp/member-status-readable.xlsx',tabularXlsx(statuses.readableSheets))
