import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
import {makeWatchPayload} from './minimalwerk.mjs'

const src=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
const planSrc=readFileSync(new URL('../source/Planwerk.mc',import.meta.url),'utf8')
const planId='a'.repeat(32),exerciseId='00000000-0000-4000-8000-000000000001'
const part={id:'main',title:'Benk',items:[{key:'0-0',id:exerciseId,name:'Benk',sets:2}],mode:6,warm:false,format:'Strength'}
const plan={planId,wodId:exerciseId,title:'Benk',format:'Strength',parts:[part],level:'rx'}
function fixture(){
 const anchor=10000,startEpoch=1797033600
 let tick=anchor,wallOffset=null,fitLaps=0,ended=0,paused=0
 const ctx=vm.createContext({
  Sys:{getTimer:()=>tick},Time:{now:()=>({value:()=>startEpoch+(wallOffset??Math.floor((tick-anchor)/1000))})},
  Ui:{requestUpdate(){}},tickDelta:(a,b)=>a-b,idiv:(a,b)=>Math.trunc(a/b),maxValue:Math.max,
  hgMeasuredStrengthProfile:()=>true,
  L:{Number:{[Symbol.hasInstance]:Number.isInteger},Dictionary:{[Symbol.hasInstance]:x=>Object.prototype.toString.call(x)==='[object Object]'}},
 })
 vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(x){this.push(x)}',ctx)
 const extract=(source,name)=>{
  const m=source.match(new RegExp('    function '+name+'\\(([^)]*)\\)\\s*\\{'))
  assert.ok(m,name);const begin=m.index+m[0].length-1
  let d=1,end=begin+1;while(d){if(source[end]==='{')d++;else if(source[end]==='}')d--;end++}
  return vm.runInContext('(function('+m[1]+'){with(this){'+source.slice(begin+1,end-1).replaceAll('=>',':')+'}})',ctx)
 }
 const arr=()=>vm.runInContext('[]',ctx)
 const items=arr();items.push(...part.items)
 const program={active:true,part:()=>({...part,items}),repsKnown:true,reps:5,kgQuarter:100,
  rows:arr(),remainingSets(){return 2-this.rows.length},totalSets(){return this.rows.length},
  currentItem:()=>items[0],quickEligible:()=>true,advanceSet(){},lapText:()=>''}
 program.confirmSet=extract(planSrc,'confirmSet').bind(program)
 program.allSets=()=>program.rows
 if(planSrc.includes('function consistentSetTiming('))program.consistentSetTiming=extract(planSrc,'consistentSetTiming').bind(program)
 const engine={state:1,mode:6,prep:false,anchor,accumulated:0,exactCap:0,laps:arr(),lastLap:-5000,
  lapCount(){return this.laps.length}}
 for(const n of ['elapsed','limit','registerLap','toggle','start',...(src.includes('function registerLapWithTiming(')?['registerLapWithTiming']:[])])
  engine[n]=extract(src,n).bind(engine)
 const v={screen:2,engine,program,vibrate(){},fit:{lapWithDetail(){fitLaps++},pause(){paused++},resume(){}},
  sessionId:startEpoch+'-1',startedAt:startEpoch,setTiming:null,setStartEpoch:null,setStartTick:null,
  captureActivityTotals(){},openPlanSet(){this.screen=17},checkpoint(){return true},storageOk:true,endPart(){ended++}}
 for(const n of ['timedStrength','timedSetAction','confirmPlanSet','clearSetTiming','back','select'])
  v[n]=extract(src,n).bind(v)
 return {v,at:(n,wall=null)=>{tick=n;wallOffset=wall},results:()=>({fitLaps,ended,paused})}
}

test('two distinct measured strength sets can be recorded 1.3 seconds apart without losing or relabelling a row',()=>{
 const {v,at,results}=fixture()
 at(11000);v.back();at(12500);v.back()
 assert.equal(v.program.rows.length,1)
 at(12600);v.back();v.program.reps=4;v.program.kgQuarter=90
 at(13800);v.back()
 const performed=JSON.parse(JSON.stringify(v.program.rows))
 assert.deepEqual(performed.map(x=>[x.reps,x.kg,x.timing]),[
  [5,25,{offsetSeconds:1,durationSeconds:1}],
  [4,22.5,{offsetSeconds:2,durationSeconds:1}],
 ])
 assert.equal(v.setTiming,null)
 at(14000);v.back();assert.equal(results().ended,1)
 const result={attemptId:v.sessionId,planId,parts:[{id:part.id,elapsed:4,status:'completed',sets:performed,splits:[]}],
  nativeRecording:{startEpoch:v.startedAt,saved:true}}
 const p=makeWatchPayload(plan,result,{saveToken:exerciseId,workoutDate:'2026-12-12'})
 assert.deepEqual(p.exercises[0].sets,[{reps:5,load_kg:25},{reps:4,load_kg:22.5}])
 assert.deepEqual(p.result_data.exercise_results[0].sets.map(s=>s.garmin_timing),
  [{offset_seconds:1,duration_seconds:1},{offset_seconds:2,duration_seconds:1}])
 assert.equal(results().fitLaps,2)
})

test('a subsecond retry still cannot finish a measured set; ordinary laps retain two-second debounce',()=>{
 const {v,at}=fixture()
 at(11000);v.back();at(11600);v.back()
 assert.equal(v.program.rows.length,0);assert.equal(v.setStartTick,11000)
 at(12500);v.back();assert.equal(v.program.rows.length,1)
 assert.equal(v.engine.registerLap(13800),false)
})

test('pausing abandons unconfirmed work timing and does not fabricate a set',()=>{
 const {v,at,results}=fixture()
 at(11000);v.back();at(12600);v.select()
 assert.equal(v.program.rows.length,0);assert.equal(v.setStartTick,null)
 assert.equal(v.setTiming,null);assert.equal(results().paused,1)
})


test('a backward wall-clock correction preserves reps and load without poisoning the whole sync payload',()=>{
 const {v,at,results}=fixture()
 at(11000,1);v.back();at(12500,2);v.back()
 at(12600,1);v.back();v.program.reps=4;v.program.kgQuarter=90
 at(15000,4);v.back()
 at(16000,5);v.back()
 const performed=JSON.parse(JSON.stringify(v.program.rows))
 const result={attemptId:v.sessionId,planId,parts:[{id:part.id,elapsed:6,status:'completed',sets:performed,splits:[]}],
  nativeRecording:{startEpoch:v.startedAt,saved:true}}
 const p=makeWatchPayload(plan,result,{saveToken:exerciseId,workoutDate:'2026-12-12'})
 assert.deepEqual(p.exercises[0].sets,[{reps:5,load_kg:25},{reps:4,load_kg:22.5}])
 assert.deepEqual(p.result_data.exercise_results[0].sets.map(s=>s.garmin_timing),[{offset_seconds:1,duration_seconds:1},undefined])
 assert.deepEqual(results(),{fitLaps:2,ended:1,paused:0})
 // Invalid timing still fails closed if a stale client sends it.
 const stale=structuredClone(result)
 stale.parts[0].sets[1].timing={offsetSeconds:1,durationSeconds:3}
 assert.throws(()=>makeWatchPayload(plan,stale,{saveToken:exerciseId,workoutDate:'2026-12-12'}),/Invalid measured strength set timing/)
})
