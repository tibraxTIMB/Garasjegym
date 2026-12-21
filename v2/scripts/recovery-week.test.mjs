import test from 'node:test'
import assert from 'node:assert/strict'
import {mondayOf,newWeek,setWeekDay,confirmWeekDay,weekRows,weekSummary} from '../src/lib/recoveryWeek.js'
const today='2026-12-21'
test('Monday through Sunday and year boundary',()=>{
 assert.equal(mondayOf('2026-12-27'),today)
 assert.equal(mondayOf('2027-01-01'),'2026-12-28')
 assert.equal(weekRows(newWeek(today),{today}).at(-1).date,'2026-12-27')
})
test('no automatic rest or training target',()=>{
 const rows=weekRows(newWeek(today),{today,history:{logs:[]}})
 assert.deepEqual(weekSummary(rows),{planned:0,rest:0,light:0,training:0,followed:0,adapted:0})
 assert.equal(rows[0].count,0);assert.equal(rows[0].review,'')
})
test('rest and adaptation count equally as manual plan reviews',()=>{
 const day='2026-12-22'
 let w=setWeekDay(newWeek(today),today,'rest')
 w=setWeekDay(w,day,'strength')
 w=confirmWeekDay(w,today,'followed',day)
 w=confirmWeekDay(w,day,'adapted',day)
 const s=weekSummary(weekRows(w,{today:day,history:{logs:[]}}))
 assert.equal(s.rest,1);assert.equal(s.followed,1);assert.equal(s.adapted,1)
})
test('future and unplanned reviews forbidden; changed plan clears review',()=>{
 let w=newWeek(today)
 assert.equal(confirmWeekDay(w,today,'followed',today),w)
 w=setWeekDay(w,'2026-12-22','strength')
 assert.equal(confirmWeekDay(w,'2026-12-22','followed',today),w)
 w=setWeekDay(w,today,'rest');w=confirmWeekDay(w,today,'followed',today)
 assert.equal(setWeekDay(w,today,'light').review[today],undefined)
 assert.equal(setWeekDay(w,'2026-12-28','rest'),w)
})
test('unknown, partial and logged activity distinguished',()=>{
 const w=setWeekDay(newWeek(today),today,'rest')
 assert.equal(weekRows(w,{today})[0].count,null)
 const rows=weekRows(w,{today,history:{partial:true,logs:[{workout_date:today},{workout_date:today},{workout_date:'2026-12-22'}]}})
 assert.equal(rows[0].count,2);assert.equal(rows[0].partial,true);assert.equal(rows[0].review,'');assert.equal(rows[1].count,null)
})
