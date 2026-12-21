import assert from 'node:assert/strict'
import {test} from 'node:test'
import {osloDay,daysBefore,recentMetric,recoveryAdvice} from '../src/lib/lifePerformance.js'
const today='2026-12-21'
test('Norwegian local date near midnight',()=>assert.equal(osloDay(new Date('2026-12-20T23:30:00Z')),today))
test('calendar arithmetic handles month boundaries',()=>assert.equal(daysBefore('2026-12-01',1),'2026-11-30'))
test('missing data stays null rather than zero',()=>assert.deepEqual(recentMetric([],'hrvMs',today),{latest:null,date:null,coverage:0,difference:null,points:[]}))
test('difference uses both seven-day periods, missing observations excluded',()=>{
 const rows=Array.from({length:14},(_,i)=>({date:daysBefore(today,i),hrvMs:i<7?35:30}))
 assert.equal(recentMetric(rows,'hrvMs',today).difference,5)
 assert.equal(recentMetric(rows.slice(0,7),'hrvMs',today).difference,null)
})
test('no misleading latest metric if only older data',()=>assert.equal(recentMetric([{date:daysBefore(today,7),stress:10}],'stress',today).latest,null))
test('valid zero stress is not missing',()=>assert.equal(recentMetric([{date:today,stress:0}],'stress',today).latest,0))
const good={date:today,sick:false,pain:false,energy:'high',sleep:'good'}
test('no automatic readiness with partial checkin',()=>assert.equal(recoveryAdvice({today,checkin:{date:today,energy:'high'}}).level,'unknown'))
test('illness overrides every other metric',()=>assert.equal(recoveryAdvice({today,checkin:{...good,sick:true},logs:[]}).level,'rest'))
test('pain overrides otherwise good results',()=>assert.equal(recoveryAdvice({today,checkin:{...good,pain:true},logs:[]}).level,'adapt'))
test('logs not accessible is not treated as no training',()=>assert.match(recoveryAdvice({today,checkin:good}).reason,/ikkje tilgjengeleg/))
test('five unique days flagged, not five logs',()=>{const logs=[0,1,2,3,4].map(i=>({workout_date:daysBefore(today,i)}));assert.match(recoveryAdvice({today,checkin:good,logs}).label,/lettare/);assert.equal(recoveryAdvice({today,checkin:good,logs:Array(5).fill(logs[0])}).label,'Vurder planlagd økt')})
test('reported sickness triggers rest before remaining questions answered',()=>assert.equal(recoveryAdvice({today,checkin:{date:today,sick:true}}).level,'rest'))
