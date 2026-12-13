import {recordedSetsWithStatus,isUsablePerformedSet} from '../src/lib/performanceEvidence.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {makeWorkoutExport,validateExportRange,exportAllowed,ownWorkoutExport} from '../src/lib/exportwerk.js'
test('own admin scope and dates',()=>{assert.equal(exportAllowed({role:'admin',active:true,membership_status:'approved'}),true);assert.equal(exportAllowed({role:'manager',active:true,membership_status:'approved'}),false);assert.throws(()=>validateExportRange('2026-02-30','2026-03-01'));assert.throws(()=>validateExportRange('2026-03-02','2026-03-01'))})
test('real measurements, zero, missing, no notes and safe formula handling',()=>{const data=makeWorkoutExport([{id:'w',title:'=SUM(1)',workout_date:'2026-11-26',score_rounds:0,note:'PRIVATE'}],[{id:'e',workout_log_id:'w',exercise_name:'Squat',sort_order:1},{id:'f',workout_log_id:'w',exercise_name:'Row',sort_order:2}],[{id:'s',workout_exercise_id:'e',set_number:1,reps:5,load_kg:0}]);assert.equal(data.logs,1);assert.equal(data.sets,1);assert.match(data.workouts,/"'=SUM\(1\)"/);assert.ok(!data.workouts.includes('PRIVATE'));assert.match(data.setRows,/"5";"0"/);assert.match(data.setRows,/ingen registrerte sett/);assert.throws(()=>makeWorkoutExport([],[],[{workout_exercise_id:'other'}]))})
test('pagination and parent queries restrict export to caller',async()=>{const calls=[];const profile={id:'me',role:'admin',active:true,membership_status:'approved'};const logs=Array.from({length:201},(_,i)=>({id:'w'+String(i).padStart(3,'0'),title:'Workout',workout_date:'2026-11-26'}));const client={auth:{getUser:async()=>({data:{user:{id:'me'}}})},from(table){const q={select(){return q},eq(k,v){calls.push([table,k,v]);return q},gte(){return q},lte(){return q},in(k,v){calls.push([table,k,v]);return q},order(){return q},single:async()=>({data:profile}),range:async(a,b)=>({data:table==='workout_logs'?logs.slice(a,b+1):[]})};return q}};const d=await ownWorkoutExport(client,profile,'2026-11-01','2026-11-26');assert.equal(d.logs,201);assert.ok(calls.filter(c=>c[0]==='workout_logs').every(c=>c[1]==='member_id'&&c[2]==='me'));assert.ok(calls.filter(c=>c[0]==='workout_exercises').every(c=>c[2].every(x=>logs.some(l=>l.id===x))));await assert.rejects(ownWorkoutExport(client,{...profile,id:'other'},'2026-11-01','2026-11-26'))})

test('shared evidence gate marks Synchron and team records blocked and excludes completion-only sets from FIT',()=>{
 const evidence=[{synchron_result:{}},{samspel:{version:1}},{samspel_blocks:[{}]},{wod_engine:{participation:'individual',blocks:[{samspel:{}}]}},{participation_verified:'unknown'},{flow_completion_only:true}]
 for(const result_data of evidence){const r=makeWorkoutExport([{id:'w',workout_date:'2026-11-26',result_data}],[{id:'e',workout_log_id:'w',exercise_name:'Squat',sort_order:1}],[{id:'s',workout_exercise_id:'e',set_number:1,reps:5}]);assert.equal(r.records.logs[0].fit_evidence.individualBlocked,true);assert.equal(r.records.sets[0].fit_usable,false)}
 const result_data={exercise_results:[{exercise_name:'Squat',sets:[{flow_status:'done'},{complex_status:'partial'},{}]}]};const r=makeWorkoutExport([{id:'w',workout_date:'2026-11-26',result_data}],[{id:'e',workout_log_id:'w',exercise_name:'Squat',sort_order:1}],[1,2,3].map(i=>({id:'s'+i,workout_exercise_id:'e',set_number:i,reps:5})));assert.equal(r.records.logs[0].fit_evidence.individualBlocked,false);assert.equal(r.records.sets[0].fit_usable,false);assert.equal(r.records.sets[1].fit_usable,false);assert.equal(r.records.sets[2].fit_usable,true)
})

import {makeMemberExport,loadMemberWorkoutExport} from '../src/lib/memberWorkoutExport.js'
import {tabularXlsx} from '../src/lib/exportwerkXlsx.js'
test('member export includes all members, logs, set identities, zero, blanks and recorded block scores',()=>{const m=[{id:'a',display_name:'=1+1',active:true},{id:'b',display_name:'B'}],l=[{id:'w',member_id:'a',workout_date:'2026-12-07',title:'Test',result_data:{completed:false,block_summary:[{id:'p',title:'A',completed:true,elapsed:30}]}}],e=[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges'},{id:'f',workout_log_id:'w',exercise_name:'Row'}],s=[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55},{id:'t',workout_exercise_id:'e',set_number:2,reps:0,load_kg:null}];const d=makeMemberExport(m,l,e,s);assert.equal(d.members,2);assert.equal(d.sheets[0][1][2][3],0);assert.equal(d.sheets[2][1][1][10],330);assert.equal(d.sheets[3][1][2][9],0);assert.equal(d.sheets[3][1][2][10],null);assert.equal(d.sheets[4][1][1][9],30);assert.ok(tabularXlsx(d.sheets).length>1000);assert.throws(()=>makeMemberExport(m,[{...l[0],member_id:'unknown'}],e,s))})
test('PC export checks actor and exact page count, restricts selected member and parent ids',async()=>{const actor={id:'a',role:'admin',active:true,membership_status:'approved'},members=[{id:'a',display_name:'A',active:true},{id:'b',display_name:'B',active:true}],logs=Array.from({length:201},(_,i)=>({id:'w'+String(i).padStart(3,'0'),member_id:'b',workout_date:'2026-12-07',title:'Test'}));let admin=true;const calls=[];const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},rpc:async()=>({data:admin}),from(table){let data=table==='profiles'?members:table==='workout_logs'?logs:[];const q={select(){return q},eq(k,v){calls.push([table,k,v]);data=data.filter(x=>x[k]===v);return q},in(k,v){calls.push([table,k,v]);data=data.filter(x=>v.includes(x[k]));return q},order(){return q},range:async(a,b)=>({count:data.length,data:data.slice(a,b+1)}),single:async()=>({data:actor})};return q}};const d=await loadMemberWorkoutExport(client,actor,{member:'b'});assert.equal(d.logs,201);assert.equal(d.members,1);assert.ok(calls.filter(c=>c[0]==='workout_logs').every(c=>c[1]==='member_id'&&c[2]==='b'));admin=false;await assert.rejects(loadMemberWorkoutExport(client,actor,{member:'b'}));await assert.rejects(loadMemberWorkoutExport(client,{...actor,role:'manager'},{member:'b'}))})

import {captureWodPlan,historicalPlan} from '../src/lib/memberWodHistory.js'
test('historic programming, all levels and actual comparisons, no invented historical profile',()=>{const members=[{id:'a',display_name:'A',active:true}];const item={exercise_name:'Barbell Lunges',block_id:'p',sort_order:1,levels:{rx:{sets:'3',reps:'6',loadMode:'kg',loadKgMen:'60',loadKgWomen:'40'},scaled:{sets:'3',reps:'6',loadMode:'kg',loadKg:'45'},foundation:{reps:'4',loadMode:'bodyweight'}},sets:[{reps:6,load_kg:60,load_mode:'kg'}]};const log={id:'w',member_id:'a',title:'Destructio',workout_date:'2026-12-07',format:'Samansett økt',source_wod_id:'original',result_data:{prescription_level:'rx',prescription_variant:'men',report_parts:[{id:'p',title:'Styrke',format:'Strength',seconds:1020,items:[item]}],exercise_results:[{block_id:'p',exercise_name:'Barbell Lunges',sets:[{reps:6,load_kg:55,rir:2}]}]}};const exercises=[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges',sort_order:1}],sets=[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55}];const sheet=(data,key)=>data.sheets.find(s=>s[0]===key)[1];const d=makeMemberExport(members,[log],exercises,sets);assert.equal(d.sheets.length,12);assert.equal(sheet(d,'WOD-historikk')[1][7],'Lagra rapportdelar');assert.equal(sheet(d,'WOD-dosering').length,4);assert.equal(sheet(d,'WOD-planlagde sett')[1][11],60);const row=sheet(d,'Plan mot faktisk')[1];assert.equal(row[14],60);assert.equal(row[17],55);assert.equal(row[18],2);assert.equal(row[19],-5);const legacy={...log,result_data:{...log.result_data,prescription_variant:undefined}};assert.equal(sheet(makeMemberExport(members,[legacy],exercises,sets),'Plan mot faktisk')[1][14],null);const missing={...log,result_data:{}};assert.equal(sheet(makeMemberExport(members,[missing],exercises,sets),'WOD-historikk')[1][7],'Manglar historisk WOD');const repeated={...log,result_data:{...log.result_data,report_parts:[{id:'p',items:[item,item]}]}};assert.equal(sheet(makeMemberExport(members,[repeated],exercises,sets),'Plan mot faktisk')[1][9],null);assert.ok(tabularXlsx(d.sheets).length>1000);const source={id:'x',name:'Test',timer_settings:{workout_schema:{format:'Strength',rounds:3,items:[item],custom_instructions:'Plan instruction',personal_note:'PRIVATE'}}};const captured=captureWodPlan(source);assert.equal(captured.frame.rounds,3);assert.ok(!JSON.stringify(captured).includes('PRIVATE'));assert.equal(historicalPlan({...log,result_data:{wod_program_snapshot:captured}}).source,'Lagra WOD-program');assert.equal(captureWodPlan(null),null)})

test('readable export defaults to two sheets with exact actual sets, known metrics and clear historical plan',()=>{const m=[{id:'a',display_name:'Medlem A'},{id:'b',display_name:'Medlem B'}],item={exercise_name:'Barbell Lunges',levels:{rx:{sets:3,reps:6,loadMode:'kg',loadKg:55}}},l={id:'w',member_id:'a',workout_date:'2026-12-07',title:'=WOD',format:'Strength',result_data:{prescription_level:'rx',report_parts:[{id:'p',title:'Styrke',format:'Strength',items:[item]}],exercise_results:[{exercise_name:'Barbell Lunges',block_id:'p',sets:[{},{}]},{exercise_name:'Row',block_id:'p',sets:[]}]}},e=[{id:'e',workout_log_id:'w',exercise_name:'Barbell Lunges',sort_order:1},{id:'r',workout_log_id:'w',exercise_name:'Row',sort_order:2,row_value:500,row_unit:'m',meters:500}],s=[{id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55},{id:'t',workout_exercise_id:'e',set_number:2,reps:5,load_kg:60}];const d=makeMemberExport(m,[l],e,s),[overview,detail]=d.readableSheets;assert.equal(d.readableSheets.length,2);assert.equal(overview[1][1][3],'=WOD');assert.match(overview[1][1][6],/Barbell Lunges/);assert.match(detail[1][1][7],/6 reps · 55 kg/);assert.equal(detail[1][1][9],11);assert.equal(detail[1][1][10],null);assert.equal(detail[1][1][11],'55 / 60');assert.equal(detail[1][1][12],630);assert.equal(detail[1][2][13],500);assert.equal(detail[1][2][9],null);assert.equal(detail[1][2][10],null);assert.equal(detail[1][1][2],overview[1][1][2]);assert.ok(tabularXlsx(d.readableSheets).length>1000);const team={...l,result_data:{...l.result_data,participation_verified:'team'}};const teamRow=makeMemberExport(m,[team],e,s).readableSheets[1][1][1];assert.equal(teamRow[9],null);assert.equal(teamRow[12],null);assert.match(teamRow[16],/Lag/);})

test('GESAMTWERK: completion-only rows and skipped work never inflate readable export totals',()=>{
 const m=[{id:'a',display_name:'Medlem A'}];
 const l={id:'w',member_id:'a',workout_date:'2026-12-08',title:'Syntetisk EMOM',format:'EMOM',result_data:{exercise_results:[{exercise_name:'Squat',sets:[{flow_status:'done'},{flow_status:'skipped'},{}]}]}};
 const e=[{id:'e',workout_log_id:'w',exercise_name:'Squat',sort_order:1}];
 const s=[1,2,3].map(i=>({id:'s'+i,workout_exercise_id:'e',set_number:i,reps:5,load_kg:40}));
 const r=makeMemberExport(m,[l],e,s);
 const readable=r.readableSheets[1][1][1],detail=r.sheets[2][1][1];
 assert.equal(readable[8],1);assert.equal(readable[9],5);assert.equal(readable[12],200);
 assert.equal(detail[9],5);assert.equal(detail[10],200);
 assert.match(readable[7],/done/);assert.match(readable[7],/skipped/);
});

test('GESAMTWERK: sparse or reordered historical set identities do not transfer status to another set',()=>{
 const ex={exercise_name:'Squat',workout_sets:[{set_number:1,reps:5},{set_number:3,reps:6}]};
 const snap={exercise_name:'Squat',sets:[{set_number:3,flow_status:'skipped'},{set_number:1}]};
 const rows=recordedSetsWithStatus(ex,snap);
 assert.equal(isUsablePerformedSet(rows[0]),true);assert.equal(isUsablePerformedSet(rows[1]),false);
 assert.equal(rows[1].reps,6);
 const ambiguous=recordedSetsWithStatus(ex,{...snap,sets:[{set_number:1},{set_number:1,flow_status:'skipped'}]});
 assert.equal(isUsablePerformedSet(ambiguous[0]),false);
});

test('readable export retains skipped status in sparse exercise history',()=>{
 const w={id:'w',member_id:'a',workout_date:'2026-12-08',result_data:{exercise_results:[{exercise_name:'Goblet squat',sets:[]},{exercise_name:'Deadlift',sets:[{set_number:1,flow_status:'skipped'}]}]}}
 const e={id:'e',workout_log_id:'w',exercise_name:'Deadlift',sort_order:2}
 const s={id:'s',workout_exercise_id:'e',set_number:1,reps:6,load_kg:55}
 const m=[{id:'a',display_name:'Synthetic'}]
 const d=makeMemberExport(m,[w],[e],[s]), r=d.readableSheets[1][1][1]
 assert.equal(r[4],'Utan sikker delkopling')
 assert.match(r[7],/skipped/)
 assert.equal(r[9],null)
 assert.equal(r[12],null)
 assert.equal(d.sheets[2][1][1][10],null)
 const other=makeMemberExport(m,[w],[{...e,exercise_name:'Row'}],[s]).readableSheets[1][1][1]
 assert.equal(other[12],330)
 assert.doesNotMatch(other[7],/skipped/)
})

test('ACTA: capped legacy flags are not reported as completed in either Excel view',()=>{
 const cap={completed:true,completion_status:'time_cap',time_cap_reached:true}
 const logs=[
  {id:'a',member_id:'m',workout_date:'2026-12-07',title:'Tidsgrense',format:'For Time',score_time_seconds:180,result_data:{...cap,block_summary:[{id:'b',title:'Del A',format:'For Time',...cap,elapsed:180}]}},
  {id:'b',member_id:'m',workout_date:'2026-12-06',title:'Vanleg',format:'For Time',score_time_seconds:144,result_data:{completed:true,completion_status:'completed'}},
  {id:'c',member_id:'m',workout_date:'2026-12-05',title:'Delvis',format:'Samansett økt',result_data:{completed:true,completion_status:'incomplete',time_cap_reached:true}}
 ]
 const report=makeMemberExport([{id:'m',display_name:'Prøvemedlem'}],logs,[],[])
 const index=Object.fromEntries(report.sheets[1][1].slice(1).map(r=>[r[4],r[6]]))
 assert.deepEqual(index,{'Tidsgrense':'Tidsgrense','Vanleg':'Fullført','Delvis':'Delvis gjennomført'})
 assert.equal(report.readableSheets[0][1][1][9].split(' · ')[0],'Tidsgrense')
 assert.match(report.readableSheets[0][1][1][7], /Del A .*Tidsgrense/)
 assert.doesNotMatch(report.readableSheets[0][1][1][7], /Fullført/)
 const parts=report.sheets[4][1]
 assert.equal(parts[0][8],'Status')
 assert.equal(parts[1][8],'Tidsgrense')
 assert.equal(parts[1][9],180)
 assert.ok(tabularXlsx(report.sheets).length>1000)
})


test('Werkstatt preview is scoped to the current administrator and shows historical plan without mapping the full export',async()=>{
 const {readFileSync}=await import('node:fs')
 const ui=readFileSync(new URL('../src/components/MemberWorkoutExport.jsx',import.meta.url),'utf8')
 assert.match(ui,/key=\{JSON\.stringify\(\[profile\.id,profile\.role,profile\.active,profile\.membership_status,initialMember\]\)\}/)
 assert.match(ui,/rawPreviewRows\.slice\(0,11\)\.map/)
 assert.match(ui,/rawPreviewRows\.length>11/)
 assert.match(ui,/'Økt','WOD-program','Resultat','Status'/)
 assert.match(ui,/\[r\[0\],r\[1\],r\[3\],r\[6\],r\[7\],r\[9\]\]/)
 assert.match(ui,/await assertMemberExportAdmin\(client,profile\);if\(!alive\.current\)return/)
})
