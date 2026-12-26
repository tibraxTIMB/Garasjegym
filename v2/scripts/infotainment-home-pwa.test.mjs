import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const file=path=>readFileSync(new URL(path,import.meta.url),'utf8')

test('Infotainment Timer view remains reachable and no private PT sessions appear',()=>{
 const src=file('../src/components/Infotainment.jsx')
 assert.match(src,/activeTab==='oversikt'\|\|activeTab==='musikk'\|\|activeTab==='timer'/)
 assert.match(src,/activeTab==='oversikt'\|\|activeTab==='timer'/)
 assert.match(src,/item\.category!=='pt'/)
 assert.match(src,/const arenaContext=arenaBlockContext\(timerSnapshot\)/)
 assert.match(src,/Boolean\(arenaContext&&timerSnapshot\?\.title\)/)
 const activity=file('../src/lib/trainingActivity.js')
 assert.match(activity,/!snapshot\?\.sessionOpen\|\|snapshot\.sessionPrepared!==true/)
 assert.match(src,/Date\.now\(\)-\(runStartedAt\.current/)
})

test('Homepage shows daily WOD once and provides immediately accessible main tasks',()=>{
 const app=file('../src/App.jsx')
 const overview=file('../src/components/Overview.jsx')
 const daily=app.match(/<DailyWodStrip\b/g)
 const legacyPlacement="active==='oversikt'&&!referenceHome&&renderHomeDaily(false)"
 assert.ok(app.includes(legacyPlacement))
 assert.match(app,/dailyCard=\{dailyWod\?renderHomeDaily:null\}/)
 assert.equal(daily?.length,1,'one daily card in the shared Home shell')
 assert.doesNotMatch(app,/<Overview[^>]*dailyWod=/)
 assert.match(app,/staffSection=\{showCoachHome\?<section className="gg-home-pt-work"[^>]*><CoachHomePreparation/)
 const home=file('../src/components/SimpleCustomerHome.jsx')
 const training=home.indexOf('className="gg-home-zone gg-home-zone-now"'),planning=home.indexOf('className="gg-direct gg-primary-training"'),status=home.indexOf('className="gg-visible-history"'),staff=home.indexOf('className="gg-direct gg-team"'),extra=home.indexOf('<details')
 assert.ok(training>=0&&training<planning&&planning<status&&status<staff&&staff<extra)
 assert.ok(home.slice(training,planning).includes('{workouts||'))
 assert.doesNotMatch(home,/gg-start-switch|setView\(/)
 const grid=home.slice(planning,status)
 assert.doesNotMatch(grid,/<ImpulsButton|Fri trening/)
 assert.match(home.slice(extra),/<ImpulsButton/)
 assert.match(home.slice(extra),/Fri trening.*onFree/)
 assert.match(grid,/Treningslogg.*onOpenLog/)
 assert.doesNotMatch(home.slice(extra),/Treningslogg.*onOpenLog/)
 assert.ok(grid.includes('buildButton')&&grid.includes('Mine WOD-ar'))
 for(const action of ['onWod','onPlan','onSchedule','onManual'])assert.ok(grid.includes(','+action+')'),action)
 assert.match(home,/label=\{latestRecord\?'Siste rekord':'Rekordar'\}[\s\S]*?onClick=\{onPR\}/)
 assert.match(home,/gg-week-goal-progress/)
 assert.equal((home.match(/label="Denne veka"/g)||[]).length,1)
 assert.doesNotMatch(home,/className="gg-pulse"/)
 for(const action of ['onStudio','onDrafts','onAdmin'])assert.ok(home.slice(staff,extra).includes(','+action+')'),action)
 assert.ok(home.slice(extra).includes('{staffSection}'))
 assert.match(app,/onAdmin=\{staffHome\?/)
 assert.match(app,/onStudio=\{showCoachHome\?/)
 assert.match(home,/renderDailyWorkout:dailyCard,renderHomeLayout:layout/)
 assert.match(file('../src/components/MyTraining.jsx'),/renderHomeLayout\(content,dashboard\)/)
 assert.ok(home.slice(status,staff).includes('week?.completed'))
 const identity=home.indexOf('className="gg-home-identity"')
 assert.ok(identity>=0&&identity<training)
 assert.ok(home.slice(identity,training).includes('rank.level')&&home.slice(identity,training).includes('rank?.title')&&home.slice(identity,training).includes('rank.stars'))
 assert.doesNotMatch(app,/gg-reference-more/)
 assert.match(overview,/overview-primary-actions/)
 assert.match(overview,/onNavigate\('trening'\)/)
 assert.match(overview,/onNavigate\('pr-senter'\)/)
 assert.match(overview,/PR-senter/)
 assert.match(file('../src/components/AppMobileNavigation.jsx'),/return 'Logg'/)
 assert.match(app,/navigateTo\('profil'\)/)
})

test('Android PWA manifest resolves a real maskable gorilla icon',()=>{
 const manifest=JSON.parse(file('../public/manifest.webmanifest'))
 assert.equal(manifest.id,'/Garasjegym/')
 assert.equal(manifest.display,'standalone')
 assert.ok(manifest.icons.some(icon=>icon.purpose==='maskable'&&icon.sizes==='512x512'))
 assert.ok(manifest.icons.every(icon=>icon.src.includes('v=gazelle-1-2')))
 for(const icon of manifest.icons){
  const png=icon.src.split('/').pop().split('?')[0]
  const bytes=readFileSync(new URL('../public/'+png,import.meta.url))
  assert.ok(bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])))
 }
})

test('daily WOD uses a shared compact dated card with real schedule date',()=>{const app=file('../src/App.jsx'),overview=file('../src/components/Overview.jsx'),library=file('../src/components/WodLibrary.jsx'),strip=file('../src/components/DailyWodStrip.jsx');assert.match(app,/wod_id,scheduled_date,wods\(/);assert.match(app,/date=\{dailyWod.scheduled_date\}/);assert.match(overview,/date=\{dailyWod.scheduled_date\}/);assert.match(library,/date=\{dailyDate\}/);assert.match(strip,/<time dateTime=\{date\}/);assert.match(strip,/onClick=\{\(\)=>onOpen\(wod.id\)\}/)})
