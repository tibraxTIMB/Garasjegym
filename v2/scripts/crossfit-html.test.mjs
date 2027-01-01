import test from 'node:test'
import assert from 'node:assert/strict'
import {parseDailyHtml,extractDay,parseVariant} from '../supabase/functions/garasjegym-crossfit-import/html.mjs'
import {buildDailyImport} from '../supabase/functions/garasjegym-crossfit-import/core.mjs'
const date='2027-01-01'
const catalog=['Air Squat','Row','Dumbbell Press','Pull-up','Burpee'].map((name,i)=>({id:'catalog-'+i,name,is_active:true,equipment:i===2?'Dumbbell':'Bodyweight'}))
// Invented workouts, not copied from CrossFit. The heading layout mirrors
// the public workout archive's weekday + YYMMDD format.
const fixture=(content)=>`<html><head><script>const html="<h3>Friday 270101</h3>"</script></head><body><nav>Ignore this</nav><article><h3><a href="/example">Friday 270101</a></h3>${content}</article><article><h3>Thursday 261231</h3><p>Rest Day</p></article><footer>Ignore this</footer></body></html>`
test('exact local date only, ignores script/date on following day',()=>{
 const html=fixture('<p>AMRAP 10 min:</p><p>9 Air squats<br>300-meter row</p>')
 assert.deepEqual(extractDay(html,date),['AMRAP 10 min:','9 Air squats','300-meter row'])
 assert.equal(parseDailyHtml(html,'2027-01-02'),null)
 assert.equal(parseDailyHtml(html,'2026-12-31').kind,'rest')
})
test('original and different scaling options materialize in existing GG engine',async()=>{
 const html=fixture('<p>Complete as many rounds and reps as possible in 11 minutes of:</p><p>7 air squats<br>350-meter row</p><p>Post score to comments.</p><h4>Stimulus and Strategy:</h4><p>not a movement</p><p><strong>Intermediate option:</strong><br>Same as Rx’d.</p><p>Beginner option:<br>AMRAP 11 min:<br>6 air squats<br>200-meter row</p><h4>Resources:</h4><p>links</p>')
 const parsed=parseDailyHtml(html,date)
 assert.deepEqual(parsed.variants.map(v=>v.level),['rx','intermediate','beginner'])
 const data=await buildDailyImport(parsed,date,catalog,true)
 assert.equal(data.rows.length,1)
 assert.equal(data.rows[0].timer_settings.duration_seconds,660)
 assert.equal(data.rows[0].timer_settings.workout_schema.items[0].levels.foundation.reps,'6')
 assert.equal(data.rows[0].timer_settings.workout_schema.items[1].levels.foundation.distanceMeters,'200')
 assert.equal(data.rows[0].timer_settings.workout_schema.items[1].meters,350)
})
test('one-movement sex-specific weights convert safely from HTML',async()=>{
 const parsed=parseDailyHtml(fixture('<p>3 rounds for time of:</p><p>8 Dumbbell Press</p><p>♀ 20 lb<br>♂ 30 lb</p><p>Time cap: 12 minutes</p>'),date)
 const data=await buildDailyImport(parsed,date,catalog)
 const d=data.rows[0].timer_settings.workout_schema.items[0].levels.rx
 assert.equal(d.loadKgWomen,'9.07');assert.equal(d.loadKgMen,'13.61')
 assert.equal(data.rows[0].timer_settings.workout_schema.time_cap_seconds,720)
})
test('explicit shared rep sequence remains round-guided',async()=>{
 const parsed=parseDailyHtml(fixture('<p>12-8-4 reps for time of:</p><p>Burpees<br>Pull-ups</p>'),date)
 const data=await buildDailyImport(parsed,date,catalog)
 assert.deepEqual(data.rows[0].timer_settings.workout_schema.round_rep_sequence,[12,8,4])
})
test('every-minute interval is explicit, not inferred',async()=>{
 const parsed=parseDailyHtml(fixture('<p>Every minute on the minute for 8 minutes:</p><p>6 air squats</p>'),date)
 const data=await buildDailyImport(parsed,date,catalog)
 assert.equal(data.rows[0].timer_settings.work_seconds,60)
 assert.equal(data.rows[0].timer_settings.rounds,8)
})
test('rest day remains a non-executable receipt',()=>{
 const p=parseDailyHtml(fixture('<p>Rest Day</p><p>Reflect on your week.</p>'),date)
 assert.equal(p.kind,'rest');assert.deepEqual(p.variants,[])
})
test('ambiguous or incomplete material fails rather than guessing',()=>{
 for(const text of [
  '<p>15-10-5 reps for load and time of:</p><p>Burpees<br>Pull-ups</p>',
  '<p>3 rounds for time:</p><p>7 Burpees<br>4 Pull-ups</p><p>♀ 15 lb<br>♂ 20 lb</p>',
  '<p>3 rounds for time:</p><p>7 Burpees<br>Do these unbroken.</p>',
  '<p>3 rounds for time:</p><p>7 Burpees</p><p>Beginner option:</p><p>Choose any movement.</p>'
 ])assert.throws(()=>parseDailyHtml(fixture(text),date))
 assert.throws(()=>parseDailyHtml(fixture('<p>Rest Day</p><h3>Friday 270101</h3>'),date))
 assert.throws(()=>parseDailyHtml(fixture('<p>Rest Day</p>').replace('Friday 270101</a>','Saturday 270101</a>'),date))
 assert.throws(()=>parseVariant(['AMRAP 10 min:','1 mystery move (two loads)'],'rx'))
})
