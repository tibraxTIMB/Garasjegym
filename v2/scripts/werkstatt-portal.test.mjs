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
