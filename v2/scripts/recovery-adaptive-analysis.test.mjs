import {test} from 'node:test'
import assert from 'node:assert/strict'
import {recoveryAdaptiveAnalysis} from '../src/lib/recoveryAdaptiveAnalysis.js'
import {recoveryPatternAnalysis} from '../src/lib/recoveryPatternAnalysis.js'
import {daysBefore} from '../src/lib/lifePerformance.js'
const date=i=>daysBefore('2026-09-30',55-i)
const rows=()=>Array.from({length:56},(_,i)=>({date:date(i),training:i%6<3,gg:i%6<3?1:0,exposure:i%6<3?{overhead:['A']}: {},hrvMs:50,restingBpm:48,sleepSeconds:27000,stress:25}))
const run=(r=rows(),extra={})=>recoveryAdaptiveAnalysis({rows:r,coverage:{ggComplete:true,localPartial:false},exposures:[{key:'overhead',label:'Overhead'}],...extra})
test('invalid/duplicate/unsorted days rejected; empty report safe',()=>{
 assert.equal(recoveryAdaptiveAnalysis(null),null)
 assert.equal(run([]),null)
 const r=rows();r[4].date=r[3].date;assert.equal(run(r),null)
})
test('rolling reference is past-only, median robust, sample min 14',()=>{
 const r=rows();r[15].hrvMs=20;r[16].hrvMs=100
 const a=run(r);assert.equal(a.days[13].metrics.hrvMs.tone,'unknown')
 assert.equal(a.days[14].metrics.hrvMs.center,50)
 assert.equal(a.days[15].metrics.hrvMs.tone,'red')
 assert.equal(a.days[16].metrics.hrvMs.center,50)
 assert.equal(a.days[55].metrics.hrvMs.n,28)
})
test('missing invalid or conflicting inputs never become zeros or green',()=>{
 const r=rows();r[55].hrvMs=null;r[55].stress=null;r[55].restingBpm='90';r[55].sleepSeconds=undefined
 const b=run(r).days.at(-1).metrics
 for(const v of Object.values(b)){assert.equal(v.value,null);assert.equal(v.tone,'unknown');assert.equal(v.delta,null)}
})
test('opposite metric directions and meaningful noise floors',()=>{
 const r=rows();Object.assign(r[55],{hrvMs:45,restingBpm:53,sleepSeconds:24000,stress:36})
 const m=run(r).days.at(-1).metrics
 assert.equal(m.hrvMs.tone,'orange');assert.equal(m.restingBpm.tone,'red')
 assert.equal(m.sleepSeconds.tone,'orange');assert.equal(m.stress.tone,'red')
})
test('today training is not used in morning prediction group; unknown prior day excludes group',()=>{
 const r=rows();let a=run(r);r[55].training=!r[55].training
 assert.equal(run(r).days.at(-1).group,a.days.at(-1).group)
 r[54].training=null;assert.equal(run(r).days.at(-1).group,null)
})
test('validation predictions exclude observed target and all future samples',()=>{
 const r=rows();r.forEach((d,i)=>{d.hrvMs=40+((i%7)*2)})
 const a=run(r),t=a.validation.hrvMs.tests.at(-1)
 assert.ok(t)
 const ix=r.findIndex(d=>d.date===t.date);r[ix].hrvMs=190;for(let j=ix+1;j<r.length;j++)r[j].hrvMs=200
 const b=run(r).validation.hrvMs.tests.find(x=>x.date===t.date)
 assert.equal(b.estimate,t.estimate);assert.equal(b.baseline,t.baseline);assert.notEqual(b.observed,t.observed)
})
test('paired MAE exact and no accuracy claim below eight days',()=>{
 const r=rows();const v=run(r).validation.hrvMs
 assert.ok(v.n>=8);assert.equal(v.baselineMae,0);assert.equal(v.adaptiveMae,0);assert.equal(v.better,false)
 const short=run(r.slice(-28)).validation.hrvMs
 assert.ok(short.n<8);assert.equal(short.better,null);assert.equal(short.adaptiveMae,null)
})
test('local frequency uses completed days only, marks partial as unknown',()=>{
 const a=rows();for(let i=48;i<55;i++){a[i].gg=1;a[i].exposure={overhead:['A']}}
 a[55].exposure={};const p=run(a).profiles[0];assert.equal(p.recentDays,7);assert.equal(p.tone,'red');assert.equal(p.today,false)
 a[55].exposure={overhead:['A']};assert.equal(run(a).profiles[0].recentDays,7);assert.equal(run(a).profiles[0].today,true)
 assert.equal(run(a,{coverage:{ggComplete:true,localPartial:true}}).profiles[0].tone,'unknown')
})
test('lag comparisons do not treat unrecorded or undocumented days as a comparator',()=>{
 const a=run();for(const l of a.responses[0].lags)assert.equal(l.metrics.hrvMs.otherN,0)
 const r=rows();r.forEach((d,i)=>{if(i%6===3){d.gg=1;d.exposure={press:['B']}}})
 const b=run(r).responses[0].lags[0].metrics.hrvMs
 assert.ok(b.otherN>=4);assert.ok(b.exposedN>=4);assert.equal(b.exposed,0);assert.equal(b.other,0)
})
test('integration: actual pattern report preserves missing metrics and de-duplicates GG days',()=>{
 const today=date(55),log={id:'a',workout_date:today,workout_exercises:[{exercise_name:'Push Jerk',workout_sets:[{reps:5,load_kg:20}]}]}
 const report=recoveryPatternAnalysis({today,history:{logs:[log,log]},windows:[]})
 const a=recoveryAdaptiveAnalysis(report)
 assert.equal(a.days.at(-1).training,true);assert.equal(a.days.at(-1).gg,1)
 assert.equal(a.days.at(-2).training,null)
 assert.equal(a.days.at(-1).metrics.hrvMs.tone,'unknown')
})
