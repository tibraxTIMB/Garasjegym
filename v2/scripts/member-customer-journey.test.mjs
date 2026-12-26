import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolveSimpleMode, displayModePreference } from '../src/lib/memberViewMode.js'

const src = file => readFileSync(new URL(file, import.meta.url), 'utf8')

test('ordinary customers start in simple mode even with old default-false rows', () => {
  assert.equal(resolveSimpleMode('member', null), true)
  assert.equal(resolveSimpleMode('member', { super_simple_mode: false }), true)
  assert.equal(resolveSimpleMode('member', { preferred_display_mode: 'advanced' }), false)
  assert.equal(resolveSimpleMode('member', { preferred_display_mode: 'simple' }), true)
  assert.equal(resolveSimpleMode('admin', { preferred_display_mode: 'simple' }), false)
  assert.equal(resolveSimpleMode('manager', null), false)
})

test('an explicit choice is written to the personal preference record', () => {
  assert.equal(displayModePreference('test-user', false).preferred_display_mode, 'advanced')
  assert.equal(displayModePreference('test-user', true).super_simple_mode, true)
})

test('the simple/advanced view control exists only on Mi side', () => {
  const home = src('../src/components/SimpleCustomerHome.jsx')
  const myPage = src('../src/components/MyPage.jsx')
  const app = src('../src/App.jsx')
  assert.doesNotMatch(home, /onAdvanced|simple-mode-toggle|Slå på avansert visning/)
  assert.match(myPage, /simple-mode-setting/)
  assert.match(myPage, /onSimpleModeChange\(!simpleMode\)/)
  assert.match(app, /onSimpleModeChange=\{changeSimpleMode\}/)
})

test('customers have one canonical plan and both PT-program and WOD launch paths', () => {
  const app = src('../src/App.jsx')
  const plan = src('../src/components/MyTraining.jsx')
  const nav = src('../src/components/AppMobileNavigation.jsx')
  assert.match(src('../src/components/SimpleCustomerHome.jsx'), /courses.map[\s\S]+onClick=\{onPlan\}/)
  assert.match(app, /onPlan=\{openMyTraining\}/)
  assert.match(app, /onLaunchProgramSession=/)
  assert.match(plan, /pt_programs/)
  assert.match(plan, /pt_program_sessions/)
  assert.match(plan, /onLaunchProgramSession/)
  assert.match(nav, /const CUSTOMER_IDS = \['oversikt', 'trening', 'timeplan', 'mi-historikk'\]/)
  assert.match(app, /onPlan=\{openMyTraining\}/)
})

test('the Trenaren tab and group timetable lead to a genuine PT enquiry without duplicate home routes', () => {
  const home = src('../src/components/SimpleCustomerHome.jsx')
  const schedule = src('../src/components/ScheduleHub.jsx')
  const studio = src('../src/components/PTStudio.jsx')
  const app = src('../src/App.jsx')
  const nav=src('../src/components/AppMobileNavigation.jsx')
  assert.match(nav,/return 'PT'/)
  assert.match(nav,/pt-studio/)
  assert.doesNotMatch(home,/onContactPT/)
  assert.ok(home.includes("tile('Gruppetimar',Users,onSchedule)")&&!home.includes('onSchedule&&staffSection'))
  assert.match(app,/staffSection=\{showCoachHome\?/)
  assert.match(schedule, /Spør om PT/)
  assert.match(studio, /<PTInquiry profile=\{profile\}/)
  assert.match(app, /preparePTEntry\(isPTCoach\?'oversikt':'tenester'\)/)
})

test('PT enquiries work without published services and have an honest status and cancellation', () => {
  const inquiry = src('../src/components/PTInquiry.jsx')
  assert.match(inquiry, /service_id: service\?\.id \|\| null/)
  assert.match(inquiry, /Uforpliktande PT-prat/)
  assert.match(inquiry, /Dette er ikkje ei timebestilling/)
  assert.match(inquiry, /Spør om denne PT-en/)
  assert.match(inquiry, /Trekk tilbake førespurnad/)
  assert.match(inquiry, /pt_service_requests/)
})

test('Mi side updates only the user display name with a database guard', () => {
  const profile = src('../src/components/MyPage.jsx')
  const migration = src('../../supabase/migrations/20261122101026_member_profile_name_and_public_pt_coaches.sql')
  assert.match(profile, /update\(\{display_name:next\}\)\.eq\('id',profile\.id\)/)
  assert.match(profile, /onProfileUpdated\(data\.display_name\)/)
  assert.match(migration, /to_jsonb\(new\) - 'display_name' - 'updated_at'/)
  assert.match(migration, /on public\.profiles for update to authenticated/)
  assert.match(migration, /pt_coaches add column public_name/)
})

test('optional after-action entry appears only after a confirmed save and is member scoped',()=>{
 const app=src('../src/App.jsx'),training=src('../src/components/Training.jsx')
 assert.match(app,/afterActionMember===session\.user\.id/)
 assert.match(app,/setAfterActionMember\(session\.user\.id\)/)
 assert.match(app,/aria-label="Etter økta"/)
 assert.match(app,/setAfterActionMember\(session\.user\.id\);if\(!victories\.length\)navigateRoot\('mi-historikk'\)/)
 assert.match(app,/setAfterActionMember\(null\);navigateTo\('kaffi'\)/)
 assert.match(app,/setAfterActionMember\(null\);navigateRoot\('oversikt'\)/)
 assert.match(app,/setAfterActionMember\(null\);navigateRoot\('mi-historikk'\);if\(savedSummary\?\.owner===session.user.id&&savedSummary.id\)openWorkout/)
 const acknowledged=training.indexOf('savedId=workoutId')
 assert.ok(acknowledged>=0&&acknowledged<training.indexOf('onSaved?.({victories,summary:'))
 assert.match(app,/savedSummary\?\.owner===session.user.id/)
 assert.match(training,/onSaved\?\.\(\{victories,summary:\{id:workoutId,workout_date:workoutDate,title:title\.trim\(\),date:[^\n]+sets:verifiedRows\.reduce[^\n]+\}\}\)\s+await loadAll\(\)/)
})

test('Mission Control preserves personal training routes for staff without duplicate coach entry',()=>{
 const app=src('../src/App.jsx'),home=src('../src/components/SimpleCustomerHome.jsx'),overview=src('../src/components/Overview.jsx')
 assert.match(app,/coach=\{isPTCoach\|\|isStaff\(profile\)\}/)
 assert.match(app,/<Overview key=\{session\.user\.id\}[^\n]+onPlan=\{openMyTraining\}/)
 assert.match(overview,/Min treningsplan/)
 assert.match(overview,/onFree\|\|/)
 assert.match(overview,/Kaffibar/)
 assert.doesNotMatch(home,/\{coach&&<button/)
})

test('Kameradschaft reuses existing social and booking systems with explicit publish',()=>{
 const app=src('../src/App.jsx'),community=src('../src/components/Community.jsx'),booking=src('../src/components/Booking.jsx')
 assert.match(app,/onCommunity=\{\(\)=>navigateTo\('fellesskap'\)\}/)
 assert.match(community,/Finn treningspartnar/)
 assert.match(community,/publishing\.current=true/)
 assert.match(community,/user\.id!==profile\.id/)
 assert.match(booking,/startOpenGym/)
 assert.match(booking,/setPublishOnCreate\(false\);setQuickOpenGym\(true\)/)
 assert.match(booking,/createLock\.current=true/)
 assert.match(booking,/supabase\.from\('classes'\)\.insert/)
})

test('ordinary PT entries from home, plan and timetable clear old client focus',()=>{const app=src('../src/App.jsx');assert.match(app,/function preparePTEntry\(tab\)\{[^\n]+previous\?\.owner===profile.id[^\n]+lastClientId[^\n]+clearPTDeepLink\(\);setPTStudioWorkspace\('studio'\);setPTStudioInitialTab\(tab\)\}/);assert.equal((app.match(/onContactPT=\{\(\)=>\{preparePTEntry\(/g)||[]).length,3);assert.doesNotMatch(app,/onContactPT=\{\(\)=>\{setPTStudioInitialTab/);assert.match(app,/onOpenPTAdmin=\{\(\)=>\{preparePTEntry\('administrasjon'\)/)})

 test('simple home uses canonical plan launch and does not replace a running local session',()=>{const app=src('../src/App.jsx'),plan=src('../src/components/MyTraining.jsx'),home=src('../src/components/SimpleCustomerHome.jsx');assert.match(app,/nextTraining=\{localSessionOpen\?/);assert.match(app,/<MyTraining key=\{session.user.id\+': '\+workoutRevision\}|<MyTraining key=\{session.user.id\+':'\+workoutRevision\}/);assert.match(home,/cloneElement\(nextTraining,\{renderDashboard:deck,renderDailyWorkout:dailyCard,renderHomeLayout:layout\}\)/);assert.match(plan,/if\(compactHome\)/);assert.match(plan,/onClick=\{\(\)=>launchSession\(nextSession\)\}/);assert.match(plan,/pt_flow_can_start/);});

test('Feldmeister keeps Garasjeprat available in simple mode',()=>{
 const app=src('../src/App.jsx')
 assert.match(app,/simpleMode&&!\[[^\]]*'fellesskap'[^\]]*\]\.includes\(active\)/)
})
test('daily WOD uses the same explicit assignment and preparation dialog',()=>{
 const app=src('../src/App.jsx'),studio=src('../src/components/PTStudio.jsx'),schedule=src('../src/components/PTSchedule.jsx')
 assert.match(app,/<PTStudio dailyWod=\{dailyWod\}/)
 assert.match(studio,/openClientAssignment\('','free',dailyWod\.id\)/)
 assert.match(studio,/initialWodId=\{assignRequest\.wodId\}/)
 assert.match(schedule,/<PTPreparation session=\{\{workout_snapshot:wod/)
 assert.match(schedule,/Stadfest tildeling/)
})
test('withdrawal preserves results and appointments',()=>{
 const follow=src('../src/components/PTClientWods.jsx'),studio=src('../src/components/PTStudio.jsx')
 assert.match(studio,/canCancelAssignment=\{staff\}/)
 assert.match(follow,/update\(\{status:'cancelled'\}\)\.eq\('id',row\.id\)\.eq\('member_id',clientId\)\.eq\('status','assigned'\)\.is\('workout_log_id',null\)\.is\('linked_session_id',null\)/)
 assert.match(follow,/data\?\.status!=='cancelled'/)
 assert.doesNotMatch(follow,/\.delete\(/)
})
test('customer home promotes next training and provides preparation',()=>{
 const home=src('../src/components/SimpleCustomerHome.jsx'),plan=src('../src/components/MyTraining.jsx')
 assert.ok(home.indexOf('className="gg-home-identity"')<home.indexOf('{workouts||')&&home.indexOf('{workouts||')<home.indexOf('{staffSection}'))
 assert.match(plan,/aria-label="Neste tildelte WOD"/)
 assert.match(plan,/<PTPreparation session=\{nextSession\}/)
})

test('BEDIENWERK: direct personal favorites keep separate controls and server confirmation',()=>{
 const library=src('../src/components/WodLibrary.jsx'),card=src('../src/components/WodCard.jsx');
 assert.match(library,/favoriteLock\.current=true/);
 assert.match(library,/if\(result.error\)throw result.error\s+setFavorites/);
 assert.match(library,/gg-wod-tile-actions/);
 assert.match(library,/aria-pressed=\{favorites.includes\(w.id\)\}/);
 assert.match(card,/aria-pressed=\{favorite\}/);
 assert.match(card,/onClick=\{onFavorite\}/);
});
test('BEDIENWERK: Resultat and profile are independently reachable',()=>{
 const nav=src('../src/components/AppMobileNavigation.jsx'),app=src('../src/App.jsx'),page=src('../src/components/MyPage.jsx'),home=src('../src/components/SimpleCustomerHome.jsx');
 assert.match(nav,/return 'Logg'/);
 assert.match(nav,/return 'WOD'/);
 assert.match(nav,/return 'Tren'/);
 assert.match(app,/navigateTo\('profil'\)/);
 assert.match(home,/onClick=\{onPR\}/);
 assert.match(page,/<SkillProgress memberId=\{profile.id\} actorId=\{profile.id\} showEmpty/);
 assert.match(page,/tabHistory\.current\.pop\(\)/);
 assert.match(app,/gg:page-back/);
});

test('FREQUENZWERK counts distinct plan and logged exercise sessions, excludes unverified sources',async()=>{
 const {exerciseFrequency}=await import('../src/lib/exerciseFrequency.js')
 const snapshot={name:'A',timer_settings:{workout_schema:{items:[{exercise_name:'Row'},{exercise_name:'Row'},{exercise_name:'Deadlift'}]}}}
 const plan={id:'s1',status:'planned',scheduled_date:'2026-12-07',workout_snapshot:snapshot}
 const assignment={id:'a1',status:'assigned',linked_session_id:'s1',scheduled_date:'2026-12-07',workout_snapshot:snapshot}
 const log={id:'l1',workout_date:'2026-12-07',workout_exercises:[{exercise_name:'Row',workout_sets:[{time_seconds:100},{time_seconds:99}]},{exercise_name:'Deadlift',workout_sets:[{reps:3,load_kg:60}]}]}
 const result=exerciseFrequency({plans:[plan],assignments:[assignment,{id:'a2',status:'completed',scheduled_date:'2026-12-07',wods:snapshot}],logs:[log,log,{...log,id:'team',result_data:{participation_verified:'team'}}]})
 assert.equal(result.rows.find(x=>x.name==='Row').planned.length,1)
 assert.equal(result.rows.find(x=>x.name==='Row').performed.length,1)
 assert.equal(result.unknown,1)
 assert.equal(exerciseFrequency({plans:[plan],logs:[log],from:'2026-12-08'}).rows.length,0)
})
test('FRONTWERK appointment preparation is coach scoped and links exact appointment',()=>{
 const home=src('../src/components/CoachHomePreparation.jsx'),app=src('../src/App.jsx'),studio=src('../src/components/PTStudio.jsx')
 assert.match(home,/eq\('coach_user_id',actorId\)/)
 assert.match(home,/in\('client_id',\[\.\.\.names.keys\(\)\]\)/)
 assert.match(app,/setFocusPTSessionId\(row.id\)/)
 assert.match(studio,/focusSessionId=\{tab==='pt-timar'\?\(localAppointmentId\|\|focusSessionId\):null\}/)
})

test('MEISTERKLASSE home has one local resume entry and keeps other actions accessible',()=>{
 const app=src('../src/App.jsx'),home=src('../src/components/SimpleCustomerHome.jsx'),plan=src('../src/components/MyTraining.jsx'),daily=src('../src/components/DailyWodStrip.jsx')
 assert.match(app,/active!=='trening'&&localSessionOpen&&<button[^>]*className="ongoing-workout-return"/)
 assert.match(app,/nextTraining=\{localSessionOpen\?null:<MyTraining/)
 assert.ok(app.indexOf("active!=='trening'&&localSessionOpen")<app.indexOf('<CoachHomePreparation actorId'))
 assert.match(app,/secondary=\{!compact&&\(localSessionOpen\|\|!!ownedSynchron\)\}/)
 assert.match(daily,/secondary\?" gg-daily-secondary":""/)
 assert.ok(home.indexOf('className="gg-home-identity"')<home.indexOf('{workouts||')&&home.indexOf('{workouts||')<home.indexOf('{staffSection}'))
 assert.match(home,/compact\?cloneElement/)
 assert.match(plan,/<PTPreparation session=\{nextSession\}\/>/)
 assert.match(home,/onClick=\{onPlan\}/)
 assert.match(home,/onClick=\{onPR\}/)
 assert.ok(home.includes("tile('Etterregistrer',ClipboardList,onManual)"))
 assert.doesNotMatch(home,/onContactPT/);for(const action of ['onWod','onFree'])assert.ok(home.slice(home.indexOf('{workouts||'),home.indexOf('{staffSection}')).includes(','+action+')'))
})

test('ORDNUNGSWERK: settings and results have distinct roots and settings bypass history loading',()=>{
 const app=src('../src/App.jsx'),page=src('../src/components/MyPage.jsx')
 const results=page.slice(page.indexOf("{tab==='home'&&<div className="),page.indexOf("{tab==='settings'&&<div className="))
 const settings=page.slice(page.indexOf("{tab==='settings'&&<div className="),page.indexOf("{!settingsRoute&&error"))
 assert.match(results,/Treningslogg/);assert.match(results,/PR-senter/);assert.match(results,/Progresjon/)
 assert.doesNotMatch(results,/Klokke og puls|Profil og konto|Spotify|Kaffebar/)
 assert.match(settings,/Klokke og puls/);assert.match(settings,/Profil og konto/);assert.match(settings,/Spotify/)
 assert.match(app,/aria-label="Innstillingar" title="Innstillingar"><Settings/)
 assert.match(app,/active==='profil'\?'settings':'history'/)
 assert.match(page,/if\(settingsRoute\)return/)
 assert.match(page,/!settingsRoute&&loading/)
 assert.match(app,/simpleMode&&!\[[^\]]*'musikk'[^\]]*\]\.includes\(active\)/)
})

test('LEAN member home reads one owned upcoming PT time, not calendar histories, and guards delayed refreshes',()=>{
 const plan=src('../src/components/MyTraining.jsx')
 for(const table of ['class_bookings','wod_daily_schedules'])assert.ok(plan.includes("compactHome?empty():supabase.from('"+table+"')"))
 assert.match(plan,/compactHome\?\(onOpenAppointments\?supabase.from\('pt_sessions'\).select\('id,client_id,title,starts_at,status'\).eq\('client_id',user.id\).in\('status',\['published','planned'\]\).gte\('starts_at',new Date\(\).toISOString\(\)\).order\('starts_at',\{ascending:true\}\).limit\(1\):empty\(\)\)/)
 assert.match(plan,/filter\(row=>row.client_id===user.id\)/)
 assert.match(plan,/useVisibleRefresh\(\(\)=>load\(\),!loading&&!launching/)
 assert.match(plan,/if\(requestId!==loadSequence.current\)return/)
 assert.match(plan,/if\(launchDisabled\|\|launchLock.current/)
 assert.match(plan,/const today = osloDate\(\)/)
})

test('KLEINWERK restores only a same-account customer and checks current roster',()=>{const app=src('../src/App.jsx'),studio=src('../src/components/PTStudio.jsx');assert.match(app,/tab==='oversikt'&&previous\?\.owner===profile.id/);assert.match(studio,/rememberedClient=useRef\(canManageClients&&initialTab==='oversikt'&&!initialClientId/);assert.match(studio,/setClientId\(id=>id&&results\[0\]\.data.some\(m=>m.id===id\)\?id:''\)/)})

test('KLEINWERK final: customer requests wait for current roster and watch requests cancel on account change',()=>{
 const studio=src('../src/components/PTStudio.jsx'),watch=src('../src/components/GarminWatchSettings.jsx')
 assert.match(studio,/authorizedClient=canManageClients&&verifiedRosterScope===rosterScope&&members.some/)
 assert.match(studio,/if\(!authorizedClient\)return\(\)=>\{live=false\};Promise.all/)
 assert.match(studio,/if\(!authorizedClient\)\{setIntakeRequestState/)
 assert.match(studio,/setVerifiedRosterScope\(null\);setMembers\(\[\]\);setClientId\(''\)/)
 assert.match(watch,/activeRequest.current\?\.abort\(\)/)
 assert.match(watch,/if\(seq!==generation.current\|\|controller.signal.aborted\)\{if\(seq===generation.current\)throw new DOMException/)
 assert.match(watch,/if\(activeRequest.current===controller\)/)
})

test('unverified PT results are excluded before exercise frequency aggregation',()=>{const frequency=src('../src/components/ExerciseFrequency.jsx');assert.match(frequency,/logs:canShowPerformed\?logs:\[\]/);assert.match(frequency,/activeKind=!canShowPerformed&&kind==='performed'\?'all':kind/)})


test('BEDIENWERK: the Settings gear always opens Settings after Help',()=>{
 const app=src('../src/App.jsx')
 const fn=name=>app.split('\n').find(line=>line.trim().startsWith('function '+name+'('))
 const handler=app.match(/onClick=\{\(\)=>(\{[^{}]*\}|[^}]+)\} aria-label="Innstillingar"/)?.[1]
 const tab=app.match(/initialTab=\{(active==='profil'&&helpTopic\?'help'[^}]+)\}/)?.[1]
 assert.ok(handler&&tab)
 const entry=Function(
  "let active='oversikt',helpTopic=null,navigationStack=[];const scrollTrail={current:[]},returnPoint={current:null},session={user:{id:'member'}},window={scrollY:117},document={querySelector:()=>({scrollTop:43})};\n"+
  "const setActive=v=>active=v,setHelpTopic=v=>helpTopic=v,setNavigationStack=fn=>navigationStack=fn(navigationStack),synchronNavigation=n=>n,synchronContext={current:null};\n"+
  ['openHelp','navigateTo','navigateBack'].map(fn).join('\n')+
  "\nreturn {openHelp,navigateBack,position:()=>returnPoint.current,gear:()=>"+handler+",current:()=>[active,"+tab+",navigationStack.length]};"
 )
 for(const closeHelp of [false,true]){
  const ui=entry()
  ui.openHelp();assert.deepEqual(ui.current(),['profil','help',1])
  if(closeHelp){ui.navigateBack();assert.deepEqual(ui.position(),{owner:'member',route:'oversikt',outer:117,inner:43});assert.deepEqual(ui.current(),['oversikt','history',0])}
  ui.gear();assert.deepEqual(ui.current(),['profil','settings',1])
  ui.navigateBack();assert.deepEqual(ui.current(),['oversikt','history',0])
  ui.openHelp();assert.deepEqual(ui.current(),['profil','help',1])
 }
})

test('KACHELWERK: home and navigation use identified responsive targets and native active buttons',()=>{
 const home=src('../src/components/SimpleCustomerHome.jsx'), daily=src('../src/components/DailyWodStrip.jsx'),nav=src('../src/components/AppMobileNavigation.jsx')
 const styles=src('../src/styles/mobile/overview.css'),shell=src('../src/styles/mobile/app-shell.css')
 assert.match(home,/gg-start-links/)
 assert.match(daily,/data-gg-kachel-daily/)
 assert.match(daily,/onOpen\(wod.id\)/)
 assert.match(nav,/data-gg-kachel-nav/)
 assert.match(nav,/key=\{item.id\}\s+type="button"/)
 assert.match(nav,/aria-current=\{selected \? 'page' : undefined\}/)
 assert.match(nav,/return 'PT'/)
 assert.match(styles,/\.gg-daily-strip\[data-gg-kachel-daily\] \.gg-daily-open\{grid-column:2/)
 assert.match(shell,/white-space:normal;overflow-wrap:normal;overflow:visible;text-overflow:clip/)
})


test('FORMWERK daily presentation uses only real scheduled workout fields',async()=>{
 const {dailyWodPresentation}=await import('../src/lib/formwerkDailyPresentation.js')
 const single=dailyWodPresentation({id:'test',name:'AMRAP prøve',format:'AMRAP',duration_minutes:12},'2026-12-09')
 assert.match(single.stamp,/9/)
 assert.equal(single.details,'AMRAP · 12 min')
 assert.equal(dailyWodPresentation({id:'test',name:'Prøve',format:'Samansett',timer_settings:{workout_schema:{duration_seconds:930,wod_engine:{blocks:[{},{},{}]}}}},'2026-12-09').details,'Samansett · 15 min 30 sek · 3 delar')
 assert.equal(dailyWodPresentation({id:'test',name:'Prøve',format:'Samansett',timer_settings:{workout_schema:{composite_blocks:[{},{}]}}},'2026-12-09').details,'Samansett · 2 delar')
 assert.equal(dailyWodPresentation({id:'test',name:'Prøve'},'2026-12-09').details,'')
 assert.equal(dailyWodPresentation({id:'test',name:'Prøve'},'2026-02-30'),null)
 assert.equal(dailyWodPresentation({id:'test',name:''},'2026-12-09'),null)
})

test('reference deck uses the App lazy compact element and verified history without inventing a target',()=>{
 const home=src('../src/components/SimpleCustomerHome.jsx'), training=src('../src/components/MyTraining.jsx')
 assert.match(home,/isValidElement\(nextTraining\)&&nextTraining\.props\.compactHome===true/)
 assert.match(training,/loadMemberDashboardHistory\(\{client:supabase,memberId:user\.id,includeMetrics:true,isCurrent:\(\)=>requestId===loadSequence\.current\}\)/)
 assert.match(training,/history\?new Date\(history\.historyAsOf\)/)
 assert.match(home,/Stadfesta fullførte/)
 assert.doesNotMatch(home,/688 kcal|6 veker|2 \/ 4/)
})


test('home shows training and status without a tab or disclosure',()=>{
 const home=src('../src/components/SimpleCustomerHome.jsx')
 assert.doesNotMatch(home,/setView|gg-start-switch/)
 const visible=home.slice(home.indexOf('{workouts||'),home.indexOf('<details'))
 for(const key of ['onManual','onSchedule','onPlan','onDrafts','onStudio','onAdmin'])assert.equal(visible.split(','+key+')').length,2,key)
 assert.ok(home.includes('rank?.title')&&home.includes('rank.level')&&visible.includes('week?.completed'))
 assert.ok(home.slice(home.indexOf('<details')).includes('onClick={onHelp}'))
 assert.equal(home.split(',onManual)').length,3)
 assert.ok(visible.includes('onWod')&&visible.includes('buildButton'))
 assert.ok(home.includes('const create=onNewWod||')&&home.includes('Bygg WOD'))
 assert.ok(home.slice(home.indexOf('<details')).includes(',onFree)'))
 assert.equal(visible.split(',onOpenLog)').length,2)
 assert.match(home,/onOpenLog,'history'/)
})

 test('SIGNATURE role-specific bottom navigation reaches actual log and preserves training actions',()=>{
 const nav=src('../src/components/AppMobileNavigation.jsx'),app=src('../src/App.jsx'),training=src('../src/components/Training.jsx'),page=src('../src/components/MyPage.jsx')
 const extract=name=>JSON.parse(nav.match(new RegExp('const '+name+' = (\\[[^\\n]+\\])'))[1].replaceAll("'",'"'))
 assert.deepEqual(extract('CUSTOMER_IDS'),['oversikt','trening','timeplan','mi-historikk'])
 assert.deepEqual(extract('STAFF_IDS'),['oversikt','trening','wod','timeplan','mi-historikk'])
 assert.match(nav,/const destination = staff \? 'admin' : 'pt-studio'/)
 assert.match(nav,/onNavigate\?\.\(item.id\)/)
 assert.match(app,/active==='mi-historikk'\?'history'/)
 assert.match(page,/onClick=\{onRegisterWorkout\}/)
 assert.match(page,/onClick=\{\(\)=>setTab\('records'\)\}/)
 assert.match(page,/onClick=\{\(\)=>setTab\('anatomy'\)\}/)
 assert.match(training,/onClick=\{onOpenWodLibrary\}/)
 assert.match(training,/setMode\('compose'\)/)
 assert.match(app,/onRegisterWorkout=\{\(\)=>openRetrospective\(\)\}/)
 })

test('home with six pending PT sessions offers one full card and one alternate; expand reveals the rest',async()=>{
 const {selectHomeTasks,homeTaskKey}=await import('../src/lib/homeTaskSelection.js')
 const tasks=Array.from({length:6},(_,i)=>({plan:true,ready:i!==0,row:{id:String(i),status:i===3?'in_progress':'planned',date:'2026-12-'+(10+i)}}))
 const date=task=>task.row.date
 const initial=selectHomeTasks(tasks,null,false,date)
 assert.equal(initial.total,6)
 assert.equal(initial.current.row.id,'3')
 assert.equal(initial.visible.length,1)
 const expanded=selectHomeTasks(tasks,homeTaskKey(initial.current),true,date)
 assert.equal(expanded.visible.length,5)
 assert.equal(new Set([homeTaskKey(expanded.current),...expanded.visible.map(homeTaskKey)]).size,6)
 const switched=selectHomeTasks(tasks,'plan:5',false,date)
 assert.equal(switched.current.row.id,'5')
 assert.equal(switched.visible.length,1)
 const separate=selectHomeTasks([{plan:false,ready:true,row:{id:'5',status:'assigned'}},tasks[5]],'wod:5',true,date)
 assert.equal(separate.current.plan,false)
 assert.equal(separate.visible.length,1)
 assert.equal(selectHomeTasks([],null,false,date).current,null)
})
test('successful workout save opens its actual saved log, scoped to the active member',()=>{
 const app=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8')
 const training=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8')
 assert.match(training,/onSaved\?\.\(\{victories,summary:\{id:workoutId,workout_date:workoutDate/)
 assert.match(app,/savedSummary\?\.owner===session.user.id&&savedSummary.id\)openWorkout\(\{id:savedSummary.id/)
 assert.match(app,/eq\('id',log.id\)\.eq\('member_id',session.user.id\)/)
 assert.match(app,/Sjå øktresultat/)
 assert.match(training,/summary:\{id:workoutId,workout_date:workoutDate,title:source.name/)
})
test('member WOD start is only offered when training launch is allowed',()=>{const home=src('../src/components/SimpleCustomerHome.jsx');assert.ok(home.includes('mine?.allowed&&compact'));assert.ok(home.includes('onLaunchWod={nextTraining.props.launchDisabled?undefined:'));assert.ok(home.includes('nextTraining.props.onOpenWod(id,null)'))})


test('EDEL home compacts layout without replacing routes or reducing touch targets',()=>{
 const home=src('../src/components/SimpleCustomerHome.jsx'),css=src('../src/components/home-zones.css')
 for(const [name,handler] of [['Fri trening','onFree'],['Treningsplan','onPlan'],['Gruppetimar','onSchedule'],['Etterregistrer','onManual'],['Treningslogg','onOpenLog'],['Administrasjon','onAdmin']])assert.ok(new RegExp("tile\\('"+name+"',[^,]+,"+handler+"\\)").test(home),name)
 assert.match(css,/\.gg-reference-greeting h1\{[^}]*letter-spacing:normal!important/)
 assert.match(css,/\.gg-team button\{[^}]*min-height:44px!important[^}]*overflow-wrap:normal!important/)
 assert.match(css,/\.gg-direct:not\(\.gg-team\) button\{[^}]*min-height:52px!important/)
})

test('home places the real rank with the greeting and keeps progression in more choices',()=>{
 const app=src('../src/App.jsx'),home=src('../src/components/SimpleCustomerHome.jsx')
 assert.match(app,/<SimpleCustomerHome displayName=\{profile.display_name\} showIdentity=\{!localSessionOpen&&!ownedSynchron\}/)
 assert.match(home,/rankData\?\.memberId===memberId/)
 const identity=home.slice(home.indexOf('className="gg-home-identity"'),home.indexOf('aria-label="Trening"'))
 assert.match(identity,/rank\?\.title/)
 assert.match(identity,/rank\.level/)
 assert.match(identity,/rank\.stars/)
 assert.ok(home.indexOf("tile('Progresjonsstigar'")>home.indexOf('<details className="gg-extra">'))
 assert.equal(home.split("tile('Progresjonsstigar'").length,2)
})
