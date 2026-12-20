import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {profileCatalogue,gearLabels,goals,garage} from '../src/lib/impulsProfiles.js'
import {generate,toBuilder,recentKeys} from '../src/lib/impulswerk.js'
import {architectDoseIssue} from '../src/lib/wodArchitect.js'
import {compositeAuthoringEmomIssue} from '../src/lib/builderEmomTiming.js'
import {compositeBlockForTimer,compositeTotalSeconds} from '../src/lib/compositeWod.js'
import {syncRowPrescription} from '../src/lib/rowingPrescription.js'
const names=JSON.parse(readFileSync(new URL('./anatomical-intelligence.test.mjs',import.meta.url),'utf8').match(/const activeCatalogueNames=(\[.*\])/)[1])
const catalog=names.map((name,i)=>({id:'ex'+i,name}))
const pool=profileCatalogue(catalog)
assert.ok(pool.length>240)
assert.equal(profileCatalogue([{name:'Unknown',id:1},{name:'Row',id:2,is_rehab:true},{name:'Push-up',id:3,is_active:false}]).length,0)
let seed=71123
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const run=(req,prev,swap)=>generate(pool,req,rng,prev,swap)
const all=Object.keys(gearLabels)
const config={goals:['strength','endurance'],minutes:30,warmup:true}
const x=run(config),y=run(config,x,{part:1,item:0})
assert.notEqual(x.parts[1].items[0].key,y.parts[1].items[0].key)
assert.deepEqual(toBuilder(x).items.slice(0,2),toBuilder(y).items.slice(0,2))
assert.throws(()=>run({goals:['lift'],gear:['body']}))
assert.throws(()=>run({goals:['lift','endurance'],minutes:5}))
assert.throws(()=>run({goals:[]}))
assert.throws(()=>run({minutes:NaN}))
assert.throws(()=>run({goals:['endurance'],gear:['row'],exclude:['Row']}))
assert.deepEqual(recentKeys([{id:'a',workout_date:'2026-12-17',workout_exercises:[{exercise_name:'Deadlift',workout_sets:[{reps:4}]}]}],new Date(2026,11,18)),['deadlift'])
const recent=run({goals:['endurance'],gear:['bike','row'],recent:['row']})
assert.equal(recent.parts[0].items[0].key,'bike erg')
const keys=Object.keys(goals),minutesList=[5,10,15,20,30,45,60]
let failures={},valid=0,attempts=0
const selected=new Set(),tools=new Set(),formats=new Set()
const count=Number(process.argv[2]||10000)
for(let i=0;i<count;i++){
 const main=keys[i%5]
 const goalsList=i%7===0?[main,keys[(i+2)%5]]:[main]
 const minutes=minutesList[Math.floor(i/5)%minutesList.length]
 const req={goals:goalsList,level:goalsList.includes('lift')?1+i%2:i%3,minutes:goalsList.length===2?Math.max(15,minutes):minutes,gear:i%2?all:garage,warmup:i%4===0&&minutes>=20}
 let result
 try{result=run(req)}catch(e){const key=JSON.stringify([req.goals,req.minutes,req.level,req.warmup,e.message]);failures[key]=(failures[key]||0)+1;continue}
 valid++;attempts+=result.attempts
 const payload=toBuilder(result)
 assert.equal(payload.minutes,req.minutes)
 const unique=new Set()
 let seconds=0
 for(const part of result.parts){
  const t=part.timing
  formats.add(t.format)
  const n=part.items.length
  if(t.format==='EMOM')seconds+=t.sets*n*t.emomIntervalSeconds
  else if(t.format==='Intervall')seconds+=(t.workSeconds+t.restSeconds)*t.rounds*n-t.restSeconds
  else seconds+=part.minutes*60
  seconds+=part.transition
  for(const a of part.items){
   selected.add(a.key);assert(!unique.has(a.key));unique.add(a.key)
   assert(a.level<=req.level)
   for(const tool of a.tools){tools.add(tool);assert(req.gear.includes(tool))}
   if(part.goal==='mobility')assert.equal(a.role,'mob')
   if(part.goal==='lift')assert.equal(a.role,'tech')
   if(part.goal==='circuit')assert(!['tech','mob'].includes(a.role))
   assert(Boolean(a.reps)!==Boolean(a.seconds))
   if(a.reps&&a.alternating)assert.equal(a.reps%2,0)
  }
 }
 assert.equal(seconds,req.minutes*60)
 if(payload.blocks.length){
  assert.equal(compositeTotalSeconds(payload.blocks),seconds)
  payload.blocks.forEach((b,index)=>{
   assert(!compositeAuthoringEmomIssue(b))
   const block=compositeBlockForTimer({...b,items:payload.items.filter(x=>x.block_id===b.id)},index)
   assert.equal(block.duration_seconds,b.minutes*60)
  })
 }
 for(const row of payload.items){
  const rowing=row.exercise.name==='Row'
  let item={...row.exercise,levels:row.importLevels,rowValue:rowing?row.quantity.value:'',rowUnit:'s'}
  if(rowing)item=syncRowPrescription(item)
  for(const level of ['rx','scaled','foundation']){
   assert(!architectDoseIssue(item,{level,format:payload.format,metric:rowing?'rowing':null}))
   assert.equal(item.levels[level].loadMode,'none')
  }
 }
}
console.log({valid,count,attempts,profiled:pool.length,selected:selected.size,tools:tools.size,formats:[...formats],unselected:pool.filter(x=>!selected.has(x.key)).map(x=>x.key).join('|'),failures:Object.entries(failures).slice(0,15)})
assert.equal(valid,count)

// Exact prescriptions must survive builder import, including metres and timed changes.
const desc=toBuilder(run({goals:['circuit'],minutes:15}))
assert.equal(desc.format,'For Time')
assert.equal(desc.rounds,1)
assert.deepEqual(desc.items.map(x=>x.quantity?.unit==='m'?x.quantity.value:x.reps),[21,21,250,15,15,250,9,9,250])
for(const row of desc.items.filter(x=>x.quantity))assert.equal(row.importLevels.scaled.distanceMeters,'250')
const triple=toBuilder(run({goals:['circuit'],minutes:18}))
assert.equal(triple.format,'EMOM')
assert.equal(triple.emomIntervalSeconds,60)
assert.deepEqual(triple.items.map(x=>x.reps||x.quantity.value),[10,8,40])
const pyr=toBuilder(run({goals:['endurance'],minutes:22}))
assert.equal(compositeTotalSeconds(pyr.blocks),1320)
assert.deepEqual(pyr.blocks.map(x=>x.transitionSeconds),[60,60,60,60,60,60,0])
assert.deepEqual(pyr.items.map(x=>x.quantity.value),[60,120,180,240,180,120,60])
assert.deepEqual(pyr.blocks.map((b,i)=>compositeBlockForTimer({...b,items:pyr.items.filter(x=>x.block_id===b.id)},i).duration_seconds),[60,120,180,240,180,120,60])
assert(!run({goals:['circuit'],minutes:15,exclude:['Row']}).parts[0].special)
assert(!run({goals:['circuit'],minutes:18,level:0}).parts[0].special)

// Duration changes the actual structure, not merely the time cap.
for(const level of [0,1,2]){
  for(let sample=0;sample<12;sample++){
    const short=run({goals:['circuit'],minutes:5,level,gear:garage})
    const long=run({goals:['circuit'],minutes:35,level,gear:garage})
    assert.equal(short.parts.length,1)
    assert.equal(short.parts[0].items.length,2)
    assert.equal(short.parts[0].timing.format,'AMRAP')
    assert.ok(long.parts.length>=2)
    assert.ok(long.parts.some(p=>p.timing.format==='Intervall'))
    const movements=long.parts.flatMap(p=>p.items.map(x=>x.key))
    assert.ok(movements.length>=6)
    assert.equal(new Set(movements).size,movements.length)
    assert.equal(compositeTotalSeconds(toBuilder(long).blocks),35*60)
  }
}
const shortStrength=generate(pool,{goals:['strength'],minutes:5,gear:garage},()=>.5)
const longStrength=generate(pool,{goals:['strength'],minutes:35,gear:garage},()=>.5)
const sets=result=>result.parts.reduce((sum,p)=>sum+p.items.length*p.timing.sets,0)
assert.ok(longStrength.parts.flatMap(p=>p.items).length>shortStrength.parts.flatMap(p=>p.items).length)
assert.ok(sets(longStrength)>sets(shortStrength))
assert.equal(compositeTotalSeconds(toBuilder(longStrength).blocks),35*60)
console.log('Duration-specific 5/35-minute cases passed')

// Every selectable minute must work with the normal equipment presets.
// Bodyweight lifting and Foundation technical lifting remain intentionally unavailable.
let minuteCases=0
for(const [gearName,equipment] of [['garage',garage],['all',all],['body',['body']]]){
 for(const goal of keys)for(const level of [0,1,2])for(let minutes=5;minutes<=60;minutes++){
  if(goal==='lift'&&(level===0||gearName==='body'))continue
  const result=generate(pool,{goals:[goal],minutes,level,gear:equipment},()=>.5)
  const payload=toBuilder(result)
  assert.equal(payload.minutes,minutes)
  const items=result.parts.flatMap(part=>part.items)
  assert.equal(new Set(items.map(item=>item.key)).size,items.length)
  assert.ok(items.every(item=>item.level<=level&&item.tools.every(tool=>equipment.includes(tool))))
  if(payload.blocks.length)assert.equal(compositeTotalSeconds(payload.blocks),minutes*60)
  minuteCases++
 }
}
assert.equal(minuteCases,2240)
console.log('All 2240 selectable minute/equipment/level cases passed')
