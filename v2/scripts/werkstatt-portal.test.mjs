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
test('only fixed routes are accepted; no arbitrary hash or redirect',()=>{assert.equal(portalRoute('#wod'),'wod');assert.equal(portalRoute('#access_token=abc'),'home');assert.equal(portalRoute('https://example.test'),'home');assert.equal(PORTAL_ROUTES.length,11);assert.ok(portalSearch('kalender').some(r=>r[0]==='calendar'))})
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
