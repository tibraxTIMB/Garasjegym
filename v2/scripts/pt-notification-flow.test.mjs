import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {missingPtLeadAlerts} from '../src/lib/ptNotificationSafety.js'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')

test('no PT lead is silently hidden when its database notice is missing',()=>{
 const leads=[{id:'new-lead',status:'pending',service_title:'Spørsmål om PT',created_at:'2026-11-22T15:00:00Z'}]
 const alerts=missingPtLeadAlerts(leads,[])
 assert.equal(alerts.length,1)
 assert.equal(alerts[0].href,'pt-service-request:new-lead')
 assert.equal(alerts[0].priority,'high')
 assert.equal(alerts[0].requires_action,true)
 assert.equal(alerts[0].virtualPTLead,true)
})

test('valid open database notification suppresses duplicate fallback, but a resolved one does not',()=>{
 const lead={id:'lead-1',status:'reviewing',created_at:'2026-11-22T15:00:00Z'}
 assert.equal(missingPtLeadAlerts([lead],[{href:'pt-service-request:lead-1',status:'open'}]).length,0)
 assert.equal(missingPtLeadAlerts([lead],[{href:'pt-service-request:lead-1',status:'resolved'}]).length,1)
 assert.equal(missingPtLeadAlerts([{...lead,status:'assigned'}],[]).length,0)
})

test('PT alert opens the actionable admin queue and cannot be dismissed as handled',()=>{
 const app=read('../src/App.jsx')
 const notifications=read('../src/components/Notifications.jsx')
 const management=read('../src/components/PTManagement.jsx')
 assert.match(app,/href\.startsWith\('pt-service-request:'\)&&isStaff\(profile\)/)
 assert.match(app,/setPTStudioInitialTab\('administrasjon'\)/)
 assert.match(management,/staff\?'bestillingar':'tenester'/)
 assert.match(notifications,/!item\.href\?\.startsWith\('pt-service-request:'\)/)
 assert.match(notifications,/missingPtLeadAlerts/)
})

test('starting review records the handler required by the live PT RLS policy',()=>{
 const management=read('../src/components/PTManagement.jsx')
 assert.match(management,/\.update\(\{status:'reviewing',handled_by:profile\.id,handled_at:new Date\(\)\.toISOString\(\)\}\)/)
 assert.match(management,/\.eq\('id',row\.id\)\.eq\('status','pending'\)/)
})

test('the mobile inbox is a viewport dialog rather than a clipped header popover',()=>{
 const notifications=read('../src/components/Notifications.jsx')
 const app=read('../src/App.jsx')
 const styles=read('../src/styles/mobile/notification-center.css')
 assert.match(notifications,/createPortal\(/)
 assert.match(notifications,/document\.body\)/)
 assert.match(notifications,/role="dialog" aria-modal="true"/)
 assert.match(styles,/\.notification-panel-v2\s*\{\s*position:\s*fixed;/)
 assert.match(styles,/bottom:\s*calc\(var\(--gg-shell-nav-height/)
 assert.match(app,/has-route-back/)
 assert.match(styles,/\.topbar\.has-route-back \.mobile-brand/)
})

test('PT notifications have insert and status triggers, idempotent backfill and locked-down privileges',()=>{
 const migration=read('../supabase/migrations/20261122204937_notify_pt_service_requests_reliably.sql')
 assert.match(migration,/AFTER INSERT ON public\.pt_service_requests/)
 assert.match(migration,/AFTER UPDATE OF status ON public\.pt_service_requests/)
 assert.match(migration,/ON CONFLICT \(recipient_id, dedupe_key\)/)
 assert.match(migration,/WHERE req\.status IN \('pending', 'reviewing'\)/)
 assert.match(migration,/REVOKE ALL ON FUNCTION public\.notify_staff_pt_service_request\(\) FROM PUBLIC, anon, authenticated/)
})

test('eigen adminkonto kan veljast som PT med GarasjeGym-knapp',()=>{
 const management=read('../src/components/PTManagement.jsx')
 assert.match(management,/\.in\('role',\['member','manager','admin'\]\)/)
 assert.match(management,/m\.role==='admin'\?'administrator'/)
 assert.match(management,/m\.id===profile\.id\?' \(deg\)'/)
 assert.match(management,/<GarageSelect label="Vel brukar som PT"/)
 assert.match(management,/const clientMembers=members\.filter\(m=>m\.role==='member'&&m\.membership_status==='approved'\)/)
})

test('PT-tildeling tillèt admin som trenar og førespurnader under behandling',()=>{
 const migration=read('../supabase/migrations/20261122225344_allow_staff_as_pt_coaches_and_reviewed_requests.sql')
 assert.match(migration,/cp\.role IN \('admin','manager'\)/)
 assert.match(migration,/p\.role IN \('admin','manager'\)/)
 assert.match(migration,/p\.role='member' AND p\.membership_status='approved'/)
 assert.match(migration,/r\.status IN \('pending','reviewing'\)/)
 assert.match(migration,/status IN \('pending','reviewing'\);/)
})

test('Heim viser varslingar berre i toppbjella, men bevarer direkte PT-navigasjon frå panelet',()=>{
 const app=read('../src/App.jsx')
 const overview=read('../src/components/Overview.jsx')
 const studio=read('../src/components/PTStudio.jsx')
 const management=read('../src/components/PTManagement.jsx')
 const notifications=read('../src/components/Notifications.jsx')
 assert.match(notifications,/const Root=compact\?'button':'article'/)
 assert.match(notifications,/onClick=\{compact\?\(\)=>openItem\(item\):undefined\}/)
 assert.doesNotMatch(overview,/<Notifications\b/)
 assert.match(app,/<Notifications isAdmin=\{profile\.role==='admin'\} staff=\{isStaff\(profile\)\} onNavigate=\{handleNotificationNavigate\}/)
 assert.doesNotMatch(app,/<Overview[^>]+onOpenNotification=/)
 assert.match(studio,/onNavigate=\{onOpenNotification\}/)
 assert.match(app,/setFocusPTServiceRequest\(\{id:href\.slice\('pt-service-request:'\.length\),openedAt:Date\.now\(\)\}\)/)
 assert.match(app,/onOpenNotification=\{handleNotificationNavigate\}/)
 assert.match(management,/document\.getElementById\('pt-service-request-'\+focusServiceRequest\.id\)/)
 assert.match(management,/id=\{"pt-service-request-"\+r\.id\}/)
})

test('read receipts never hide an unresolved action, and resolved actions stop counting',async()=>{
 const {notificationPending,notificationAttention}=await import('../src/lib/notificationState.js')
 const base={status:'open',is_read:true,requires_action:true,requires_ack:true,acknowledged_at:'2026-12-08T07:00:00Z'}
 assert.equal(notificationPending(base),true)
 assert.equal(notificationAttention(base),true)
 assert.equal(notificationPending({...base,status:'resolved'}),false)
 assert.equal(notificationAttention({...base,status:'resolved'}),false)
 assert.equal(notificationPending({...base,requires_action:false}),false)
 assert.equal(notificationAttention({...base,archived_at:'2026-12-08'}),false)
})

test('horizontal swipe dismisses only ordinary notifications, never tasks or receipts',async()=>{
 const {canDismissNotification,notificationSwipe}=await import('../src/lib/notificationState.js')
 const base={status:'open',requires_action:false,requires_ack:false}
 assert.equal(canDismissNotification(base),true)
 for(const change of [{requires_action:true},{requires_ack:true},{virtualMaintenance:true},{virtualPTLead:true},{archived_at:'now'},{status:'resolved'}])assert.equal(canDismissNotification({...base,...change}),false)
 for(const dx of [-90,90])assert.equal(notificationSwipe(dx,10),true)
 assert.equal(notificationSwipe(20,3),false)
 assert.equal(notificationSwipe(90,80),false)
 assert.equal(notificationSwipe(0,120),false)
 const ui=read('../src/components/Notifications.jsx')
 assert.match(ui,/if\(!canDismissNotification\(item\)\)return false/)
 assert.match(ui,/notification-main-hit/)
 assert.match(ui,/notification-dismiss-x/)
 assert.match(ui,/suppressTap\.current/)
})
test('history log preserves direct opening but moves delete into an explicit action menu',()=>{
 const ui=read('../src/components/MyPage.jsx')
 assert.match(ui,/gg-log-compact-row/)
 assert.match(ui,/historyMenu===log\.id&&<div className="gg-log-menu">/)
 assert.match(ui,/onClick=\{\(\)=>openLog\(log\)\}/)
 assert.match(ui,/window\.confirm\('Sletta/)
 assert.match(ui,/logScoreLine\(log\)/)
})
