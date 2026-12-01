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
