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
 const training=home.indexOf('className="gg-home-zone gg-home-zone-now"'),planning=home.indexOf('className="gg-home-zone gg-home-zone-plan"'),status=home.indexOf('className="gg-home-zone gg-home-zone-status"')
 assert.ok(training>=0&&training<planning&&planning<status,'training comes first, planning second, personal statistics last')
 assert.ok(home.indexOf('{workouts||',training)<planning&&home.indexOf('{staffSection}',planning)<status,'workouts and PT tools stay in their own zones')
 assert.match(home,/renderDailyWorkout:dailyCard,renderHomeLayout:layout/)
 assert.match(file('../src/components/MyTraining.jsx'),/renderHomeLayout\(content,dashboard\)/)
 assert.match(home,/gg-home-rank/)
 assert.doesNotMatch(app,/gg-reference-more/)
 assert.match(overview,/overview-primary-actions/)
 assert.match(overview,/onNavigate\('trening'\)/)
 assert.match(overview,/onNavigate\('pr-senter'\)/)
 assert.match(overview,/PR-senter/)
 assert.match(file('../src/components/AppMobileNavigation.jsx'),/return 'Resultat'/)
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
