import test from 'node:test'
import assert from 'node:assert/strict'
import {buildDailyImport,stableId,runDaily,osloClock,isImportWindow} from '../supabase/functions/garasjegym-crossfit-import/core.mjs'
import {normalizeWodEngine,emomPrescribedSetCount} from '../src/lib/wodEngine.js'
import {guidedRepPlan} from '../src/lib/roundReps.js'
const date='2027-01-01'
const catalog=['Air Squat','Row','Dumbbell Press','Pull-up'].map((name,i)=>({id:'catalog-'+i,name,is_active:true,equipment:i===2?'Dumbbell':'Bodyweight'}))
const payload=(variants=[{level:'rx',title:'Synthetic fixture',format:'AMRAP',durationSeconds:720,items:[{exercise:'Air Squat',reps:8},{exercise:'Row',distance:{value:250,unit:'m'}}]}])=>({version:1,source:'CrossFit.com',date,url:'https://www.crossfit.com/workout',kind:'workout',variants})
test('local 05:00 follows both standard and daylight saving time',()=>{
 assert.deepEqual(osloClock(new Date('2027-01-01T04:00:00Z')),{date,hour:5})
 assert.deepEqual(osloClock(new Date('2027-07-01T03:00:00Z')),{date:'2027-07-01',hour:5})
 assert.equal(isImportWindow(4),false);assert.equal(isImportWindow(8),true);assert.equal(isImportWindow(9),false)
})
test('native GG AMRAP schema: time, catalogue links, erg measure, scoring and library category',async()=>{
 const result=await buildDailyImport(payload(),date,catalog,true)
 const row=result.rows[0],schema=row.timer_settings.workout_schema
 assert.equal(row.category,'main');assert.equal(schema.library_category,'CrossFit.com')
 assert.equal(row.is_published,true);assert.equal(row.duration_minutes,12);assert.equal(schema.time_cap_seconds,720)
 assert.equal(schema.items[0].exercise_id,'catalog-0');assert.equal(schema.items[1].row_unit,'m');assert.equal(schema.items[1].row_value,250)
 assert.equal(normalizeWodEngine(schema).scoring.type,'rounds_reps')
 assert.equal(row.timer_settings.duration_seconds,720)
 assert.equal(schema.items[0].levels.rx.reps,'8')
 assert.equal(schema.external_source.variant,'combined')
})
test('conflicting clocks rejected, RX dose and stable identity preserved',async()=>{
 const data=payload([{level:'rx',title:'Synthetic fixture',format:'For Time',rounds:3,items:[{exercise:'Dumbbell Press',reps:[12,9,6],loadMen:{value:50,unit:'lb'},loadWomen:{value:35,unit:'lb'},implementCount:2},{exercise:'Pull-up',reps:[12,9,6]}]},{level:'beginner',title:'Synthetic easy',format:'AMRAP',durationSeconds:300,items:[{exercise:'Air Squat',reps:5}]}])
 await assert.rejects(buildDailyImport(data,date,catalog),/Ulik klokke/)
 data.variants.pop()
 const rows=(await buildDailyImport(data,date,catalog)).rows
 assert.equal(rows.length,1);assert.equal(rows[0].is_published,false)
 const schema=rows[0].timer_settings.workout_schema
 assert.equal(schema.items[0].levels.rx.loadKgMen,'22.68');assert.equal(schema.items[0].levels.rx.loadKgWomen,'15.88')
 assert.equal(schema.items[0].levels.rx.implementCount,2)
 assert.equal(schema.time_cap_seconds,null);assert.equal(normalizeWodEngine(schema).scoring.type,'time')
 assert.deepEqual(guidedRepPlan(schema.items).map(x=>x.reps),[12,12,9,9,6,6])
 assert.equal(rows[0].id,await stableId(date,'rx'))
 assert.equal(schema.items[0].levels.foundation,undefined)
})
test('EMOM uses explicit slots, duration and native GG set counting',async()=>{
 const data=payload([{level:'rx',title:'Synthetic slots',format:'EMOM',periodSeconds:90,durationSeconds:360,items:[{exercise:'Air Squat',reps:5,slots:[1,3]},{exercise:'Pull-up',reps:3,slots:[2,4]}]}])
 const row=(await buildDailyImport(data,date,catalog)).rows[0]
 const s=row.timer_settings.workout_schema
 assert.equal(row.timer_settings.rounds,4)
 assert.equal(emomPrescribedSetCount({format:s.format,interval:s.interval,durationSeconds:s.duration_seconds,minuteSlot:s.items[1].minute_slot}),2)
 assert.equal(normalizeWodEngine(s).scoring.type,'reps')
})
test('strength set prescription reaches native load scoring',async()=>{
 const v={level:'rx',title:'Synthetic strength',format:'Strength',items:[{exercise:'Dumbbell Press',sets:4,reps:5,load:{value:15,unit:'kg'}}]}
 const s=(await buildDailyImport(payload([v]),date,catalog)).rows[0].timer_settings.workout_schema
 assert.equal(s.items[0].sets.length,4)
 assert.equal(s.items[0].sets[0].load_kg,15)
 assert.equal(normalizeWodEngine(s).scoring.type,'load')
})
test('unknown movement, unsupported format, mismatch date, invalid dose, duplicate level and ambiguous catalogue all reject',async()=>{
 const good=payload()
 for(const data of [
  {...good,date:'2026-12-31'},
  {...good,url:'https://crossfit.com.evil.example/workout'},
  {...good,variants:[{...good.variants[0],format:'Tabata'}]},
  {...good,variants:[{...good.variants[0],items:[{exercise:'Unknown',reps:5}]}]},
  {...good,variants:[{...good.variants[0],items:[{exercise:'Air Squat',reps:0}]}]},
  {...good,variants:[{...good.variants[0],items:[{exercise:'Air Squat',reps:5,calories:5}]}]},
  {...good,variants:[good.variants[0],good.variants[0]]},
  {...good,variants:[{...good.variants[0],items:[{exercise:'Dumbbell Press',reps:5,loadMen:{value:15,unit:'kg'}}]}]}
 ])await assert.rejects(buildDailyImport(data,date,catalog))
 await assert.rejects(buildDailyImport(good,date,[...catalog,{...catalog[0],id:'second'}]))
})
test('disabled and outside window never contact storage or upstream',async()=>{
 const forbidden=()=>{throw Error('I/O must not be called')}
 const args={readReceipt:forbidden,fetchDaily:forbidden,readCatalog:forbidden,insertRows:forbidden,recordReceipt:forbidden,now:new Date('2027-01-01T04:00:00Z')}
 assert.equal((await runDaily(args)).status,'disabled')
 assert.equal((await runDaily({...args,enabled:true,now:new Date('2027-01-01T03:00:00Z')})).status,'outside_window')
})
test('retry missing data, write all variants once, never modify existing receipt or WODs',async()=>{
 const calls=[];let receipt=null;let available=false;const saved=new Map()
 const args={enabled:true,published:true,now:new Date('2027-01-01T04:00:00Z'),readReceipt:async()=>receipt,fetchDaily:async()=>{calls.push('fetch');return available?payload():null},readCatalog:async()=>catalog,insertRows:async rows=>{calls.push('insert');for(const row of rows)if(!saved.has(row.id))saved.set(row.id,row)},recordReceipt:async row=>{calls.push('receipt');receipt=row}}
 assert.equal((await runDaily(args)).status,'not_ready');assert.equal(saved.size,0)
 available=true
 assert.equal((await runDaily(args)).status,'imported');assert.equal(saved.size,1);assert.equal(receipt.wod_count,1)
 const count=calls.length;assert.equal((await runDaily(args)).status,'already_recorded');assert.equal(calls.length,count)
})
test('rest day is a separate non-training receipt and never creates a fake workout',async()=>{
 let receipt
 const data={...payload([]),kind:'rest'}
 const s=await runDaily({enabled:true,now:new Date('2027-01-01T04:00:00Z'),readReceipt:async()=>null,fetchDaily:async()=>data,readCatalog:async()=>{throw Error('no catalogue')},insertRows:async()=>{throw Error('no workouts')},recordReceipt:async row=>{receipt=row}})
 assert.equal(s.status,'rest_day');assert.equal(receipt.wod_count,0)
})
test('storage failures cannot mark success',async()=>{
 let called=false
 await assert.rejects(runDaily({enabled:true,now:new Date('2027-01-01T04:00:00Z'),readReceipt:async()=>null,fetchDaily:async()=>payload(),readCatalog:async()=>catalog,insertRows:async()=>{throw Error('storage')},recordReceipt:async()=>{called=true}}))
 assert.equal(called,false)
})

test('metric barbell conversion is consistent on one card and engine, kg input is retained',async()=>{
 const library=[{id:'bar',name:'Deadlift',equipment:'Stong',is_active:true}]
 const variants=['rx','intermediate','beginner'].map((level,i)=>({level,title:'Metric',format:'For Time',rounds:4,items:[{exercise:'Deadlift',reps:10,loadMen:{value:[185,135,45][i],unit:'lb'},loadWomen:{value:[125,95,35][i],unit:'lb'}}]}))
 const {rows}=await buildDailyImport(payload(variants),date,library)
 assert.equal(rows.length,1)
 const s=rows[0].timer_settings.workout_schema
 assert.deepEqual(s.items,s.wod_engine.blocks[0].items)
 assert.deepEqual(['rx','scaled','foundation'].map(k=>[s.items[0].levels[k].loadKgMen,s.items[0].levels[k].loadKgWomen]),[['85','57.5'],['60','42.5'],['20','15']])
 assert.equal(s.items[0].load_kg,85)
 variants[0].items[0].loadMen={value:41,unit:'kg'}
 assert.equal((await buildDailyImport(payload(variants),date,library)).rows[0].timer_settings.workout_schema.items[0].load_kg,41)
})
