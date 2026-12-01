import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {portalRoute,portalSearch,PORTAL_ROUTES,portalAdminAllowed,memberCounts,groupReport} from '../src/lib/werkstattPortal.js'
const p={id:'a',role:'admin',active:true,membership_status:'approved'}
test('portal denies missing server proof, foreign actor, other roles and active sessions',()=>{
 assert.equal(portalAdminAllowed(p,'a',true),true)
 for(const role of ['manager','member','pt'])assert.equal(portalAdminAllowed({...p,role},'a',true),false)
 for(const proof of [false,null,undefined,'true'])assert.equal(portalAdminAllowed(p,'a',proof),false)
 assert.equal(portalAdminAllowed(p,'b',true),false)
 assert.equal(portalAdminAllowed({...p,active:false},'a',true),false)
 assert.equal(portalAdminAllowed({...p,membership_status:'pending'},'a',true),false)
 assert.equal(portalAdminAllowed(p,'a',true,{localSessionOpen:true}),false)
 assert.equal(portalAdminAllowed(p,'a',true,{remoteLocked:true}),false)
})
test('only fixed routes are accepted; no arbitrary hash or redirect',()=>{assert.equal(portalRoute('#wod'),'wod');assert.equal(portalRoute('#access_token=abc'),'home');assert.equal(portalRoute('https://example.test'),'home');assert.equal(PORTAL_ROUTES.length,12);assert.ok(portalSearch('kalender').some(r=>r[0]==='calendar'))})
test('counts distinguish approved and pending; report aggregates by user without inventing sessions',()=>{assert.deepEqual(memberCounts([p,{...p,id:'b',active:false,membership_status:'pending'}]),{approved:1,pending:1});assert.deepEqual(groupReport([{member_id:'a',workout_date:'2026-11-25'},{member_id:'a',workout_date:'2026-11-30'},{member_id:'b',workout_date:'2026-11-29'}],[{id:'a',display_name:'A'}]),[{id:'a',name:'A',logs:2,last:'2026-11-30'},{id:'b',name:'Ukjend medlem',logs:1,last:'2026-11-29'}])})
test('separate build entry and no portal navigation served from mobile shell cache',()=>{const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');assert.match(read('../admin/index.html'),/adminMain\.jsx/);assert.match(read('../vite.config.js'),/admin\/index\.html/);assert.match(read('../public/sw.js'),/url\.pathname\.startsWith\(APP_SCOPE\+'admin\/'\)/);assert.match(read('../public/sw.js'),/response\.ok && url\.pathname===APP_SCOPE/);assert.doesNotMatch(read('../src/adminMain.jsx'),/import App from|MobileNativeControls/);const portal=read('../src/components/AdminPortal.jsx');assert.match(portal,/client\.auth\.getUser\(\)/);assert.match(portal,/client\.rpc\('is_admin'\)/);assert.match(portal,/restoreWorkoutDraft\(actor\)/);assert.match(portal,/synchronRecoveryDecision\(await runtime\.discover\(\)/);assert.match(portal,/portalAdminAllowed\(p\.data,actor,r\.data\)/);assert.doesNotMatch(portal,/signUp\(|service_role|localStorage\.setItem\(/)})

import {boardAdd,boardMove,boardCopyWeek,validSlot,BOARD_MIN_WIDTH} from '../src/lib/werkstattBoard.js'
test('PC board moves, copies and preserves drafts without touching sources',()=>{
 const wod={name:'Test',duration_minutes:20,is_published:true,is_archived:false}
 const original=boardAdd([],1,1,wod)
 assert.equal(original[0].wod,'Test')
 const moved=boardMove(original,0,2,3)
 assert.equal(original[0].week,1);assert.equal(moved[0].week,2);assert.equal(moved[0].day,3)
 const copied=boardMove(moved,0,2,5,{copy:true})
 assert.equal(copied.length,2)
 const week=boardCopyWeek(copied,2,3)
 assert.equal(week.length,4);assert.equal(week.filter(r=>r.week===3).length,2)
 assert.throws(()=>boardCopyWeek(week,2,3),/tom/)
 assert.throws(()=>boardAdd([],1,1,{...wod,is_published:false}),/publisert/)
 assert.throws(()=>boardAdd(Array(7).fill(original[0]),1,2,wod),/Maks 7/)
 assert.equal(validSlot(53,1),false);assert.equal(BOARD_MIN_WIDTH,1100)
})
test('PC-only entry and real isolated PiP use the selected renderer',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const portal=read('../src/components/AdminPortal.jsx'),dock=read('../src/components/TabletLabDock.jsx'),lab=read('../src/tabletLabMain.jsx'),config=read('../vite.tablet-lab.config.js')
 assert.match(portal,/BOARD_MIN_WIDTH/);assert.match(portal,/Bruk PC/);assert.match(portal,/<TabletLabDock wod=\{lab\} desktopPortal/)
 assert.match(dock,/tablet-lab\.html/);assert.match(dock,/labWod\(value\)/);assert.match(dock,/labPlan\(value,scenarioRef\.current\)/)
 assert.match(lab,/<App tabletLab\/>/);assert.match(lab,/initializeUiShell\(\)/)
 assert.match(config,/GG_UI_ENGINE/);assert.match(config,/isolatedBackend\(\)/)
})

import {boardBatch,comparePlanRows} from '../src/lib/werkstattBoard.js'
test('bulk operations are atomic, bounded and do not edit source WODs',()=>{
 const wod={name:'A',duration_minutes:20,is_published:true}
 const rows=boardAdd(boardAdd([],1,1,wod),1,3,wod)
 const copy=boardBatch(rows,[0,1],'copy',1)
 assert.equal(copy.length,4);assert.equal(rows.length,2);assert.equal(copy.filter(r=>r.week===2).length,2)
 const moved=boardBatch(copy,[0,1],'move',2)
 assert.equal(moved.filter(r=>r.week===3).length,2)
 const minutes=boardBatch(rows,[0,1],'minutes',45)
 assert.equal(minutes[0].minutes,45);assert.equal(rows[0].minutes,20);assert.equal(wod.duration_minutes,20)
 assert.equal(boardBatch(rows,[0,1],'remove').length,0)
 assert.throws(()=>boardBatch(rows,[0,1],'copy',52),/utanfor|vekeskift/)
 assert.throws(()=>boardBatch(Array(7).fill(rows[0]),[0],'copy',0),/vekeskift/)
 assert.throws(()=>boardBatch([...Array(7).fill(rows[0]),{...rows[0],week:2}],[7],'move',-1),/7 økter/)
 assert.throws(()=>boardBatch(rows,[8],'remove'),/gyldige/)
 const diff=comparePlanRows(rows,minutes);assert.equal(diff.added.length,2);assert.equal(diff.removed.length,2);assert.equal(diff.minuteDelta,50)
 assert.equal(comparePlanRows(rows,[...rows].reverse()).unchanged,2)
 assert.equal(comparePlanRows([rows[0],rows[0]],[rows[0]]).removed.length,1)
})

import {ptDeskProjection,deskDates} from '../src/lib/werkstattPtDesk.js'
test('PT desk includes only approved members, active plans and recorded actionable states',()=>{
 const member={id:'m',display_name:'Testkunde',role:'member',active:true,membership_status:'approved'}
 const source={members:[member,{...member,id:'blocked',active:false},{...member,id:'admin',role:'admin'}],assignments:[{id:'a',member_id:'m',status:'active'},{id:'x',member_id:'blocked',status:'active'}],programs:[{id:'p',client_id:'m',title:'Plan A',status:'active'},{id:'archived',client_id:'m',status:'active',archived_at:'2026-11-20'}],sessions:[{id:'s',program_id:'p',title:'Testøkt',status:'planned',scheduled_date:'2026-11-29'},{id:'s2',program_id:'archived',status:'planned',scheduled_date:'2026-11-29'},{id:'s3',program_id:'p',status:'completed',scheduled_date:'2026-11-29'},{id:'s4',program_id:'p',status:'planned',scheduled_date:null}],wods:[{id:'w',member_id:'m',status:'assigned',due_date:'2026-11-30'},{id:'w2',member_id:'m',status:'completed',due_date:'2026-11-29'}],requests:[{id:'r',member_id:'m',status:'reviewing',service_title:'PT'},{id:'r2',member_id:'blocked',status:'pending'},{id:'r3',member_id:'m',status:'completed'}],intakes:[{id:'i',member_id:'m',status:'new'}],checkins:[{id:'c',member_id:'m',status:'submitted'},{id:'c2',member_id:'m',status:'pending'}],appointments:[{id:'a1',client_id:'m',status:'planned',starts_at:'2026-12-03T15:00:00Z'},{id:'a2',client_id:'m',status:'cancelled',starts_at:'2026-12-03T15:00:00Z'},{id:'a3',client_id:'m',status:'published',starts_at:'2026-12-07T23:30:00Z'}]}
 const out=ptDeskProjection(source,'2026-12-01','2026-12-07')
 assert.deepEqual(out.queue.map(q=>q.type),['request','intake','checkin','due','plan'])
 assert.equal(out.queue[0].requestId,'r');assert.equal(out.clients.length,1);assert.equal(out.clients[0].tasks,5);assert.deepEqual(out.clients[0].programs,['Plan A']);assert.deepEqual(out.agenda.map(a=>a.id),['a1'])
 assert.deepEqual(deskDates(new Date('2026-12-01T23:30:00Z')),{today:'2026-12-02',through:'2026-12-08'})
 assert.equal(ptDeskProjection({members:[member]},'2026-12-01','2026-12-07').clients.length,0)
})
test('PC PT desk is read-only and uses the existing exact handoff',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const desk=read('../src/components/PtDesk.jsx'),portal=read('../src/components/AdminPortal.jsx')
 assert.doesNotMatch(desk,/\.(insert|update|delete|upsert)\(/)
 assert.match(desk,/count:'exact'/);assert.match(desk,/incomplete/)
 assert.match(portal,/route==='pt'&&!ptDetail/);assert.match(portal,/focusServiceRequest=\{ptRequest\}/)
})

import {readWodProject,saveWodProject,addProjectWod,plannedCoverage,progressionDraft,compareLinkedPlan} from '../src/lib/werkstattProduction.js'
import {SKILL_CONCEPTS} from '../src/lib/skillProgressions.js'
test('WOD project keeps exact planning schema, independent copy, local scope and bounded storage',()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}
 const wod={id:'source',name:'Test',format:'AMRAP',duration_minutes:4,member_id:'not-transferred',timer_settings:{workout_schema:{version:6,format:'AMRAP',items:[{exercise_name:'Air squat',reps:10}]}}}
 const p=addProjectWod(readWodProject('a',storage),wod,'entry','source')
 saveWodProject('a',p,storage)
 const entry=readWodProject('a',storage).entries[0]
 assert.deepEqual(entry.wod.timer_settings,wod.timer_settings);assert.equal(entry.wod.is_published,false);assert.equal(entry.wod.member_id,undefined);assert.equal(entry.sourceId,'source');assert.equal(readWodProject('b',storage).entries.length,0)
 assert.throws(()=>addProjectWod(p,wod,'entry'),/ID/)
 assert.throws(()=>addProjectWod(p,{...wod,timer_settings:{workout_schema:{items:[],member_id:'x'}}},'other'),/planleggingsdata/)
})
test('coverage is planned occurrence count, unknown names and missing schema explicit',()=>{
 const w={timer_settings:{workout_schema:{items:[{exercise_name:'Air squat'},{exercise_name:'Air squat'},{exercise_name:'Unknown fixture'},{is_rest:true,exercise_name:'Pause'}]}}}
 const a=plannedCoverage([w,{}]);assert.equal(a.total,3);assert.equal(a.classified,2);assert.equal(a.missing,1);assert.equal(a.muscles.find(m=>m.id==='quadriceps').primary,2);assert.deepEqual(a.unknown,['Unknown fixture'])
})
test('all curated progression concepts have valid draft steps and no automatic assessment',()=>{
 for(const c of SKILL_CONCEPTS){const d=progressionDraft(c.id,1,c.steps.length);assert.equal(d.steps.length,c.steps.length);assert.ok(d.steps.every(r=>r.title&&r.criteria&&typeof r.exercises==='string'&&r.wod_id===''));assert.throws(()=>progressionDraft(c.id,0,1),/gyldige/)}
 assert.throws(()=>progressionDraft('unknown',1,1),/gyldige/)
})
test('plan report joins only exact own unique log links and preserves unknown duration',()=>{
 const p=[{id:'p',client_id:'m'},{id:'foreign',client_id:'n'}]
 const s=[{id:'s1',program_id:'p',status:'completed',estimated_minutes:20,workout_log_id:'l1'},{id:'s2',program_id:'p',status:'planned',estimated_minutes:20},{id:'s3',program_id:'p',status:'completed',workout_log_id:'l2'},{id:'s4',program_id:'p',status:'completed',workout_log_id:'l2'},{id:'s5',program_id:'p',status:'completed',workout_log_id:'foreign'},{id:'s6',program_id:'foreign',status:'completed'},{id:'s7',program_id:'p',status:'cancelled'},{id:'s8',program_id:'p',session_kind:'information'},{id:'s9',program_id:'p',workout_log_id:'l3'}]
 const logs=[{id:'l1',member_id:'m',result_data:{elapsed_seconds:900}},{id:'l2',member_id:'m',result_data:{elapsed_seconds:10}},{id:'foreign',member_id:'n',result_data:{elapsed_seconds:1}},{id:'l3',member_id:'m',result_data:{elapsed_seconds:null}}]
 const r=compareLinkedPlan(p,s,logs,'m')
 assert.equal(r.length,6);assert.equal(r[0].deltaMinutes,-5);assert.equal(r[1].actualSeconds,null);assert.ok(r[2].ambiguous&&!r[2].linked);assert.equal(r[4].linked,false);assert.equal(r[5].actualSeconds,null);assert.equal(r[5].linked,true)
})

import {replaceProjectWod,projectReleaseReview,transferProjectWod} from '../src/lib/werkstattProduction.js'
import {stableJson} from '../src/lib/stacheldraht.js'
import {getWodSchemaItems} from '../src/lib/wodOrdering.js'
import {normalizeWodEngine} from '../src/lib/wodEngine.js'
const transferActor={id:'admin',role:'admin',active:true,membership_status:'approved'}
const transferId='00000000-0000-4000-8000-000000000099'
const transferWod={name:'Bruprøve',format:'EMOM',category:'main',duration_minutes:8,movements:'Markløft 5 reps',notes:'Test',timer_settings:{duration_seconds:480,work_seconds:120,rounds:4,workout_schema:{version:6,format:'EMOM',duration_seconds:480,interval:{work_every_seconds:120},items:[{sort_order:1,exercise_name:'Deadlift',reps:5,load_kg:50,levels:{rx:{reps:5},scaled:{reps:3},foundation:{reps:2}}}],wod_engine:{version:1,participation:'individual',collaboration:'solo',blocks:[{format:'EMOM',duration_seconds:480}]}}}}
function fakeTransferClient({admin=true,loseResponse=false,initial=null}={}){
 let row=initial,inserts=0
 return {auth:{getUser:async()=>({data:{user:{id:'admin'}}})},rpc:async()=>({data:admin}),get row(){return row},get inserts(){return inserts},from(table){
  if(table==='profiles')return {select:()=>({eq:()=>({single:async()=>({data:transferActor})})})}
  assert.equal(table,'wods')
  return {select:()=>({eq:()=>({maybeSingle:async()=>({data:row})})}),insert:payload=>{inserts++;if(row)throw Error('Duplicate');row=JSON.parse(JSON.stringify(payload));return {select:()=>({single:async()=>loseResponse?{error:Error('Interrupted response')}:{data:row}})}}}
 }}
}
test('exact approved transfer preserves canonical mobile schema; retry does not duplicate',async()=>{
 const p=addProjectWod({title:'Test',entries:[]},transferWod,transferId,null,true)
 const entry={...p.entries[0],reviewed:true}
 const review=projectReleaseReview(entry,'Bruprøve · ny')
 const client=fakeTransferClient({loseResponse:true})
 const result=await transferProjectWod(client,transferActor,entry,review,stableJson(review))
 assert.equal(result.id,transferId);assert.equal(result.is_published,true);assert.deepEqual(result.timer_settings,transferWod.timer_settings)
 const schema=result.timer_settings.workout_schema
 assert.deepEqual(getWodSchemaItems(schema),getWodSchemaItems(transferWod.timer_settings.workout_schema))
 assert.deepEqual(normalizeWodEngine(schema,{format:result.format}),normalizeWodEngine(transferWod.timer_settings.workout_schema,{format:transferWod.format}))
 await transferProjectWod(client,transferActor,entry,review,stableJson(review));assert.equal(client.inserts,1)
 await assert.rejects(()=>transferProjectWod(fakeTransferClient({admin:false}),transferActor,entry,review,stableJson(review)),/Administratortilgangen/)
 await assert.rejects(()=>transferProjectWod(fakeTransferClient({initial:{...result,name:'Anna innhald'}}),transferActor,entry,review,stableJson(review)),/Ingen overskriving/)
 await assert.rejects(()=>transferProjectWod(client,transferActor,{...entry,reviewed:false},review,stableJson(review)),/gjennomgå/)
 await assert.rejects(()=>transferProjectWod(client,transferActor,entry,review,'wrong'),/endra/)
 assert.throws(()=>projectReleaseReview({...entry,validated:false},'Test'),/valider/)
 const changed=replaceProjectWod(p,transferId,{...transferWod,name:'Variant'},p.entries[0])
 assert.equal(changed.entries[0].reviewed,false);assert.equal(changed.entries[0].validated,true)
 assert.throws(()=>replaceProjectWod(changed,transferId,transferWod,p.entries[0]),/anna vindauge/)
})

import {attachVisibleRefresh} from '../src/lib/visibleRefresh.js'
test('shared read views refresh only when visible, allowed and outside throttle window',async()=>{
 let time=0,count=0,allowed=true,interval,cleared=false
 const doc=new EventTarget(),win=new EventTarget();doc.visibilityState='visible'
 win.setInterval=fn=>{interval=fn;return 7};win.clearInterval=id=>{assert.equal(id,7);cleared=true}
 const dispose=attachVisibleRefresh({doc,win,refresh:async()=>{count++},allowed:()=>allowed,now:()=>time})
 time=9000;doc.visibilityState='hidden';interval();assert.equal(count,0)
 doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();assert.equal(count,1)
 win.dispatchEvent(new Event('focus'));assert.equal(count,1)
 time=70000;allowed=false;interval();assert.equal(count,1)
 allowed=true;interval();await Promise.resolve();assert.equal(count,2)
 dispose();time=140000;interval();assert.equal(count,2);assert.equal(cleared,true)
})
test('plan handoff uses exact saved template identity and no automatic assignment',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 assert.match(read('../src/components/Werkstatt.jsx'),/stableJson\(saved.sessions\)!==stableJson\(payload.sessions\)/)
 assert.match(read('../src/components/Werkstatt.jsx'),/onOpenSavedPlan\(savedPlan.id\)/)
 assert.match(read('../src/components/PTStudio.jsx'),/templates.find\(t=>t.id===initialTemplateId\)/)
 assert.match(read('../src/components/PTStudio.jsx'),/if\(activeProgram\)\{setNotice/)
 assert.match(read('../src/components/WodBuilder.jsx'),/if\(projectDraft&&officeMode&&!previewOnly\)stageOnly=true/)
})

import {resolveBoardWod} from '../src/lib/werkstattBoard.js'
import {parsePlanDocument,assertPlanSources} from '../src/lib/werkstattExchange.js'
import {projectSnapshot} from '../src/lib/meisterwerkProjects.js'
import {savePlanProject,readPlanProject} from '../src/lib/werkstattProjects.js'
import {inspectProjectReceipt} from '../src/lib/werkstattProduction.js'
test('plan board retains exact WOD identity across rename, duplicate names, copy, archive and local revisions',()=>{
 const w={...transferWod,id:transferId,is_published:true,is_archived:false}
 const rows=boardAdd([],1,1,w),renamed={...w,name:'Ny tittel'},duplicate={...w,id:'other'}
 assert.equal(rows[0].wod_id,w.id)
 assert.equal(resolveBoardWod(rows[0],[renamed,duplicate]),renamed)
 assert.equal(resolveBoardWod(rows[0],[duplicate]),null)
 assert.equal(resolveBoardWod(rows[0],[{...w,is_archived:true},duplicate]),null)
 assert.equal(resolveBoardWod({wod:w.name},[w,duplicate]),null)
 assert.equal(boardCopyWeek(rows,1,2)[1].wod_id,w.id)
 const draft={title:'Plan',rows},m=new Map(),storage={setItem:(k,v)=>m.set(k,v),getItem:k=>m.get(k)||null}
 assert.equal(savePlanProject('a',draft,storage),true)
 assert.equal(readPlanProject('a',storage).rows[0].wod_id,w.id)
 assert.equal(projectSnapshot(draft).rows[0].wod_id,w.id)
 const source=JSON.stringify({type:'garasjegym.plan',version:1,title:'Plan',sessions:rows})
 const parsed=parsePlanDocument(source,'json',[renamed,duplicate])
 assert.equal(parsed.sessions[0].wod_id,w.id)
 assert.equal(parsed.sessions[0].workout_snapshot.wod_title,renamed.name)
 assert.equal(assertPlanSources(parsed.sessions,[renamed,duplicate]),true)
 assert.throws(()=>assertPlanSources(parsed.sessions,[{...renamed,timer_settings:{...renamed.timer_settings,work_seconds:90}}]),/endra sidan kontrollen/)
 assert.throws(()=>assertPlanSources(parsed.sessions,[duplicate]),/ikkje lenger tilgjengeleg/)
 assert.throws(()=>parsePlanDocument(source,'json',[duplicate]),/WOD-ID/)
 assert.throws(()=>parsePlanDocument(JSON.stringify({type:'garasjegym.plan',version:1,title:'Plan',sessions:[{...rows[0],kind:'information',wod:''}]}),'json',[w]),/informasjonstime/)
})
test('historical release receipt never implies current publication; compare full payload and preview stored version',()=>{
 const p=addProjectWod({title:'Test',entries:[]},transferWod,transferId,null,true)
 const e={...p.entries[0],reviewed:true}
 const r=projectReleaseReview(e,'Ny tittel')
 const entry={...e,receipt:{id:e.id,name:r.payload.name,published:true}}
 const row={...r.payload,id:e.id}
 assert.equal(inspectProjectReceipt(entry,row).status,'matched')
 const changed=inspectProjectReceipt(entry,{...row,name:'Ny revisjon',timer_settings:{...row.timer_settings,rounds:3}})
 assert.equal(changed.status,'changed')
 assert.deepEqual(changed.changed.sort(),['name','timer_settings'])
 assert.equal(changed.row.timer_settings.rounds,3)
 assert.equal(inspectProjectReceipt(entry,{...row,is_published:false}).status,'unavailable')
 assert.equal(inspectProjectReceipt(entry,{...row,is_archived:true}).status,'unavailable')
 assert.equal(inspectProjectReceipt(entry,null).status,'missing')
 assert.throws(()=>inspectProjectReceipt(entry,{...row,id:'other'}),/Feil WOD-ID/)
})

import {planReleasePayload,readReleaseQueue,stageReleasePlan,publishReleasePlan,releaseRows} from '../src/lib/freigabe.js'
test('FREIGABE stages an exact bounded plan, separate from WODs and customer assignments',async()=>{
 const memory=new Map(),storage={getItem:k=>memory.get(k)||null,setItem:(k,v)=>memory.set(k,v)}
 const w={...transferWod,id:transferId,is_published:true,is_archived:false}
 const draft=parsePlanDocument(JSON.stringify({type:'garasjegym.plan',version:1,title:'Plan A',sessions:[{week:1,day:2,title:'Prøveøkt',wod_id:w.id,wod:w.name,minutes:8,kind:'training'}]}),'json',[w])
 const id='00000000-0000-4000-8000-000000000098'
 const rows=stageReleasePlan('admin',draft,'Plan A',id,storage)
 const entry=readReleaseQueue('admin',storage)[0]
 assert.deepEqual(entry,rows[0]);assert.equal(readReleaseQueue('other',storage).length,0)
 assert.deepEqual(entry.payload.sessions,draft.sessions)
 assert.equal(releaseRows([],rows)[0].state,'ready')
 assert.throws(()=>stageReleasePlan('admin',draft,'Plan A','00000000-0000-4000-8000-000000000097',storage),/allereie/)
 assert.throws(()=>planReleasePayload({...draft,sessions_per_week:2},'Plan A'),/frekvens/)
 let stored=null,inserts=0,currentWod=w
 const client={auth:{getUser:async()=>({data:{user:{id:'admin'}}})},rpc:async()=>({data:true}),from(table){
  if(table==='profiles')return {select:()=>({eq:()=>({single:async()=>({data:transferActor})})})}
  if(table==='wods')return {select:()=>({in:async()=>({data:[currentWod]})})}
  assert.equal(table,'pt_program_templates')
  return {select:()=>({eq:()=>({maybeSingle:async()=>({data:stored})})}),insert:p=>{inserts++;stored=JSON.parse(JSON.stringify(p));return {select:()=>({single:async()=>({error:Error('Interrupted response')})})}}}
 }}
 currentWod={...w,name:'Endra namn'}
 await assert.rejects(()=>publishReleasePlan(client,transferActor,entry,stableJson(entry)),/endra sidan kontrollen/)
 assert.equal(inserts,0)
 currentWod=w
 await assert.rejects(()=>publishReleasePlan(client,transferActor,entry,'wrong'),/godkjenning/)
 const row=await publishReleasePlan(client,transferActor,entry,stableJson(entry))
 assert.equal(row.id,id);assert.equal(row.created_by,'admin');assert.deepEqual(row.sessions,draft.sessions);assert.equal(row.client_id,undefined)
 await publishReleasePlan(client,transferActor,entry,stableJson(entry));assert.equal(inserts,1)
 assert.equal(releaseRows([],[{...entry,receipt:true}])[0].state,'sent')
})

import {recordWodTransfer} from '../src/lib/werkstattProduction.js'
import {exportPlanningBackup,inspectPlanningBackup,restorePlanningSection} from '../src/lib/werkstattBackup.js'
test('both release surfaces reject a stale local receipt and preserve the later draft',()=>{
 const p=addProjectWod({title:'Test',entries:[]},transferWod,transferId,null,true)
 const entry={...p.entries[0],reviewed:true},project={...p,entries:[entry]}
 const review=projectReleaseReview(entry,'Ny WOD')
 const row={id:entry.id,...review.payload}
 assert.equal(recordWodTransfer(project,entry,row).entries[0].receipt.name,'Ny WOD')
 const changed=replaceProjectWod(project,entry.id,{...transferWod,name:'Ny kladd'},entry)
 assert.throws(()=>recordWodTransfer(changed,entry,row),/endra etter overføring/)
 assert.throws(()=>recordWodTransfer(project,entry,{...row,timer_settings:{...row.timer_settings,rounds:99}}),/samsvarar/)
 assert.equal(changed.entries[0].receipt,null)
})
test('planning backup is account bound, selective, non-overwriting and resets unsent WOD approval',()=>{
 const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}}
 const from=storage(),to=storage(),actor='admin'
 const p=addProjectWod({title:'Test',entries:[]},transferWod,transferId,null,true)
 saveWodProject(actor,{...p,entries:[{...p.entries[0],reviewed:true}]},from)
 assert.equal(savePlanProject(actor,{title:'Plan',rows:boardAdd([],1,1,{...transferWod,id:transferId,is_published:true})},from),true)
 const raw=exportPlanningBackup(actor,from)
 assert.equal(inspectPlanningBackup(actor,raw,to).items.length,2)
 assert.throws(()=>inspectPlanningBackup('other',raw,to),/konto/)
 assert.equal(restorePlanningSection(actor,raw,'wod',to),true)
 const restored=readWodProject(actor,to).entries[0]
 assert.equal(restored.validated,false);assert.equal(restored.reviewed,false);assert.equal(restored.id,transferId);assert.deepEqual(restored.wod.timer_settings,transferWod.timer_settings)
 assert.throws(()=>restorePlanningSection(actor,raw,'wod',to),/overskriving/)
 assert.equal(restorePlanningSection(actor,raw,'plan',to),true)
 assert.equal(readPlanProject(actor,to).rows[0].wod_id,transferId)
})
test('realtime invalidation is coalesced and never reads while hidden or a form is busy',async()=>{
 let time=0,count=0,allowed=false,notify,unsubscribed=false,interval
 const doc=new EventTarget(),win=new EventTarget();doc.visibilityState='visible'
 win.setInterval=fn=>{interval=fn;return 8};win.clearInterval=()=>{}
 const dispose=attachVisibleRefresh({doc,win,refresh:async()=>{count++},allowed:()=>allowed,now:()=>time,subscribe:fn=>{notify=fn;return()=>{unsubscribed=true}}})
 time=9000;notify();assert.equal(count,0)
 allowed=true;doc.visibilityState='hidden';notify();assert.equal(count,0)
 doc.visibilityState='visible';doc.dispatchEvent(new Event('visibilitychange'));await Promise.resolve();assert.equal(count,1)
 notify();notify();assert.equal(count,1)
 time=18000;interval();await Promise.resolve();assert.equal(count,2)
 dispose();assert.equal(unsubscribed,true)
})

import {receiptLabel,receiptRevisionState} from '../src/lib/ptReceipt.js'
test('PT receipt distinguishes registered notification from read and acknowledged',()=>{
 assert.equal(receiptLabel(null),'Ingen registrert mottaksstatus')
 assert.equal(receiptLabel({sent_at:'2026-12-01'}),'Varsel registrert – ikkje stadfesta')
 assert.equal(receiptLabel({sent_at:'2026-12-01',read_at:'2026-12-01'}),'Registrert som lese')
 assert.equal(receiptLabel({sent_at:'2026-12-01',read_at:'2026-12-01',acknowledged_at:'2026-12-01'}),'Stadfesta av kunden')
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 assert.match(read('../src/components/PT.jsx'),/sessionId=\{s.id\} memberId=\{activeClient\}/)
 assert.match(read('../src/components/PtReceipt.jsx'),/get_pt_appointment_receipt/)
 assert.doesNotMatch(read('../src/components/PtReceipt.jsx'),/from\(['"]notifications/)
})

test('appointment receipts never imply acknowledgment of a newer revision',()=>{
 const revision='2026-12-01T17:00:00Z'
 assert.equal(receiptRevisionState(null,revision),'none')
 assert.equal(receiptRevisionState({sent_at:'2026-12-01T16:59:59Z',acknowledged_at:'2026-12-01T17:10:00Z'},revision),'historical')
 assert.equal(receiptRevisionState({sent_at:revision},revision),'not-older')
 assert.equal(receiptRevisionState({sent_at:'2026-12-01T17:00:01Z'},revision),'not-older')
 assert.equal(receiptRevisionState({sent_at:revision},null),'unknown')
 assert.equal(receiptRevisionState({sent_at:'invalid'},revision),'unknown')
 const component=readFileSync(new URL('../src/components/PtReceipt.jsx',import.meta.url),'utf8')
 assert.match(component,/key=\{JSON\.stringify\(\[props\.sessionId,props\.memberId,props\.revision\]\)\}/)
 assert.match(component,/Gjeldande avtaleversjon er ikkje stadfesta/)
})
