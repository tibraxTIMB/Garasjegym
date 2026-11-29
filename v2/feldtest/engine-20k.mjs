import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {COMPOSITE_BLOCK_FORMATS,COMPOSITE_INTERVAL_FORMATS,COMPOSITE_STRENGTH_FORMATS,validateCompositeBlocks,compositeBlockForTimer,compositeTimerConfig} from '../src/lib/compositeWod.js'
import {scoreForWodFormat,isEmomFormat,emomIntervalSeconds,normalizeWodEngine} from '../src/lib/wodEngine.js'
import {architectDoseIssue} from '../src/lib/wodArchitect.js'
import {cardParts,cardDose} from '../src/lib/wodCard.js'
import {getFixedSlotTimerState} from '../src/lib/timerClock.js'
import {deathByTimerState} from '../src/lib/deathBy.js'
import {ladderStatus} from '../src/lib/ladder.js'
import {appendChipperSplit} from '../src/lib/chipperProgress.js'
import {fillResultPlan,editPlannedSet} from '../src/lib/compactWorkout.js'
import {exerciseResultReview} from '../src/lib/resultReview.js'
import {collectResultIssues} from '../src/lib/resultValidation.js'
import {COMPLEX_EXERCISES} from '../src/lib/wodComplexes.js'
const read=p=>JSON.parse(fs.readFileSync(new URL(p,import.meta.url),'utf8'))
const roster=read('./roster.json'),archive=read('./open-metric.json'),catalog=read('../supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json').exercises
const names=new Set(catalog.filter(e=>e.is_active).map(e=>e.name))
const OUT='feldtest-20k-results';fs.mkdirSync(OUT,{recursive:true})
const formats=[...COMPOSITE_BLOCK_FORMATS,'Samansett økt']
const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex')
let seed=20261129
const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const pick=a=>a[Math.floor(rnd()*a.length)]
const integer=(a,b)=>a+Math.floor(rnd()*(b-a+1))
const levels=['rx','scaled','foundation']
const pools=[
 ['Air Squat','Push-up','Sit-up','Ring row','Box Step-up','Burpee','Walking Lunge','Single Under'],
 ['Goblet squat','Kettlebell Swing','Dumbbell Push Press','Dumbbell Romanian Deadlift','Dumbbell Front Squat','Dumbbell row','Medicine Ball Slam'],
 ['Back Squat','Bench Press','Deadlift','Front Squat','Strict press','Barbell Row','Romanian Deadlift','Dumbbell Floor Press','Hip Thrust'],
 ['Plank','Hollow hold','Side plank','Bird dog','Dead bug','Glute bridge','Pilates Clam','Pilates Shoulder Bridge']
]
const weighted=new Set([...pools[1],...pools[2]])
function makeItem(name,idx,blockId,format,pt){
 const strength=COMPOSITE_STRENGTH_FORMATS.includes(format),erg=name==='Row'
 const hold=['Plank','Hollow hold','Side plank'].includes(name),load=weighted.has(name)
 const reps=strength?integer(3,12):integer(5,18),kg=integer(2,12)*2.5
 const dose=Object.fromEntries(levels.map((l,i)=>[l,{...(erg?{distanceMeters:Math.max(100,integer(2,6)*100-i*50)}:hold?{durationSeconds:Math.max(10,30-i*5)}:{reps:Math.max(2,reps-i*2)}),...(strength?{sets:3}:{}),loadMode:load?'kg':'bodyweight',...(load?{loadKg:Math.max(2.5,kg-i*2.5)}:{})}]))
 return {exercise_id:name,exercise_name:name,block_id:blockId,uses_load:load,levels:dose,...(erg?{rowValue:dose.rx.distanceMeters,rowUnit:'m'}:{})}
}
function block(format,id,pt){
 const strength=COMPOSITE_STRENGTH_FORMATS.includes(format),fixed=COMPOSITE_INTERVAL_FORMATS.includes(format)||format==='Stasjonssirkel'
 const count=format==='Couplet'?2:format==='Triplet'?3:format==='Stasjonssirkel'?integer(2,5):format==='Row Intervals'||format==='Death By'||format==='Ladder'||format==='Complex'?1:format==='Superset'?2:integer(1,4)
 const pool=format==='Row Intervals'?['Row']:strength?pools[2]:format==='Death By'||format==='Ladder'?['Air Squat','Push-up','Sit-up']:format==='Eigen økt'?pools[3]:pt%2===0?pools[0]:[...pools[0],...pools[1]]
 let items=Array.from({length:count},(_,i)=>makeItem(pick(pool),i,id,format,pt))
 if(format==='Complex'){
  const c=pick(COMPLEX_EXERCISES.slice(0,4));items=[{...makeItem('Back Squat',0,id,format,pt),...c,exercise_id:c.id,exercise_name:c.name,uses_load:true}]
 }
 const period=isEmomFormat(format)?emomIntervalSeconds(format):0,minutes=period?period*integer(4,10)/60:integer(6,22)
 return {id,title:id,format,minutes,rounds:format==='Tabata'?8:integer(3,5),workSeconds:format==='Tabata'?20:format==='Row Intervals'?60:40,restSeconds:format==='Tabata'?10:20,transitionMode:'timed',transitionSeconds:30,combinationMode:'For Time',deathByIntervalSeconds:60,ladderStart:2,ladderStep:2,items}
}
function exerciseResult(item,level,partial){
 const d=item.levels[level],erg=item.exercise_name==='Row',hold=!!d.durationSeconds
 if(erg)return {...item,rowValue:Math.round(d.distanceMeters*(partial?.6:1)),rowUnit:'m',sets:[]}
 if(hold)return {...item,sets:[{time_seconds:partial?10:d.durationSeconds}]}
 let pref=fillResultPlan({...item,sets:Array.from({length:d.sets||1},()=>({reps:'',load_kg:''}))},level,'common')
 // Actual fictional performance is not assumed from prefill.
 const sets=pref.sets.map((s,i)=>editPlannedSet(s,{reps:partial&&i===0?Math.max(0,(d.reps||1)-2):d.reps||1,...(item.uses_load?{load_kg:d.loadKg||10}:{}),...(item.is_complex?{complex_status:'complete'}:{})}))
 return {...pref,sets}
}
const results=[],all=new Set(),features={},classifications={}
for(let p=0;p<roster.length;p++){
 const seen=new Set(),counts={},failures=[],file=fs.openSync(OUT+'/'+roster[p].id+'.jsonl','w')
 for(let i=0;i<2000;i++){
  const format=formats[i%formats.length],level=levels[Math.floor(i/formats.length)%3]
  const blocks=format==='Samansett økt'?[block('Eigen økt','a',p),block(pick(COMPOSITE_BLOCK_FORMATS),'b',p)]:[block(format,'a',p)]
  const items=blocks.flatMap(x=>x.items),id=roster[p].id+'-'+String(i+1).padStart(4,'0'),partial=i%11===0
  const rec={id,format,level,blocks,partial,kind:'synthetic engine projection'}
  try{
   if(blocks.length>1)assert.equal(validateCompositeBlocks(blocks,items),'')
   const compiled=blocks.map(compositeBlockForTimer)
   const schema=blocks.length>1?{format,items,wod_engine:{version:2,participation:'individual',blocks:compiled}}:compositeTimerConfig(blocks[0]).timerSettings.workout_schema
   const wod={format,timer_settings:{workout_schema:schema}}
   assert.equal(cardParts(wod).length,blocks.length)
   for(const part of blocks){
    const conf=compositeTimerConfig(part).timerSettings.workout_schema
    assert.ok(Number.isFinite(conf.duration_seconds)&&conf.duration_seconds>=0)
    const scoring=scoreForWodFormat(part.format,part.combinationMode)
    assert.ok(scoring.fields.length)
    const observations=[]
    if(COMPOSITE_INTERVAL_FORMATS.includes(part.format)||part.format==='Stasjonssirkel'){
     const args={workSeconds:part.workSeconds,restSeconds:part.restSeconds,rounds:part.rounds,slotsPerRound:part.items.length}
     assert.equal(getFixedSlotTimerState({...args,elapsed:0}).isComplete,false)
     assert.equal(getFixedSlotTimerState({...args,elapsed:conf.duration_seconds}).isComplete,true)
    }else if(part.format==='Death By'){
     const s=deathByTimerState(180,2,{interval_seconds:60,start:2,step:1});assert.equal(s.failed,true)
    }else if(part.format==='Ladder'){assert.equal(ladderStatus(part.rounds,{start:2,step:2},part.rounds).finished,true)}
    else if(part.format==='Chipper'){
     let splits=[],t=0;const targets=part.items
     for(let j=0;j<targets.length-(partial?1:0);j++){t+=integer(15,90);splits=appendChipperSplit(splits,targets,j,t)}
     assert.equal(splits.length,targets.length-(partial?1:0));observations.push({splits})
    }
    for(const item of part.items){
     assert.ok(names.has(item.exercise_name)||item.is_complex,'unknown catalogue exercise')
     const d=item.levels[level];assert.equal(architectDoseIssue(item,{format:part.format,level,metric:item.exercise_name==='Row'?'rowing':'reps',strength:COMPOSITE_STRENGTH_FORMATS.includes(part.format)}),null)
     assert.notEqual(cardDose(item,level),'Dosering ikkje oppgitt')
     const actual=exerciseResult(item,level,partial)
     assert.deepEqual(collectResultIssues({items:[actual],format:part.format}),[])
     const review=exerciseResultReview(actual,true,true)
     assert.ok(['recorded','planned','completion','partial'].includes(review.status),review.status)
     observations.push({actual,review})
    }
    rec.observations??=[];rec.observations.push({format:part.format,scoring,observations})
   }
   rec.status='pass'
  }catch(e){rec.status='fail';rec.error=String(e.message).slice(0,400);failures.push({id,format,error:rec.error})}
  const sig=digest({format,blocks});seen.add(sig);all.add(sig)
  counts[format]??={pass:0,fail:0};counts[format][rec.status]++
  fs.writeSync(file,JSON.stringify(rec)+'\n')
 }
 fs.closeSync(file);results.push({pt:roster[p].id,generated:2000,unique:seen.size,formats:counts,failures})
}
const open=archive.entries.map(w=>({id:w.id,source:w.source,requires_review:true,unverified_features:w.flags,unmapped_names:[...new Set(w.blocks.flatMap(b=>b.items.map(x=>x.name)).filter(n=>!names.has(n)))],status:'reference_only'}))
assert.equal(open.length,41)
assert.equal(new Set(open.map(x=>x.id)).size,41)
const cohort=[]
for(const pt of roster)for(const c of pt.clients){
 const base={weekly_sessions:2,walk_minutes:integer(10,20),row_6min_m:integer(850,1150),sit_to_stand_30s:integer(7,12)}
 let sessions=0,walk=base.walk_minutes,row=base.row_6min_m,stands=base.sit_to_stand_30s
 const weeks=[]
 for(let week=1;week<=35;week++){
  const planned=week<=4?2:week<=16?3:4,interruption=week%11===0||rnd()<.08
  const attended=interruption?integer(0,1):Math.max(0,planned-(rnd()<.22?1:0))
  sessions+=attended
  // Assumed fictional adaptation with plateaus and setbacks; not a prediction or measured health improvement.
  walk=Math.max(base.walk_minutes,Math.min(45,walk+(attended>=2?.7:interruption?-.6:0)))
  row=Math.max(700,Math.min(1750,row+(attended>=2?integer(3,14):interruption?-integer(5,25):0)))
  stands=Math.max(5,Math.min(25,stands+(week%4===0&&attended>=2?1:0)))
  weeks.push({week,month:Math.min(8,Math.ceil(week*8/35)),planned,attended,interruption,walk_minutes:Math.round(walk),row_6min_m:row,sit_to_stand_30s:stands,pt_note:interruption?'Reduce load; review recovery and attendance':'Review observed results before adjusting next plan'})
 }
 cohort.push({pt:pt.id,client:c.id,goal:c.goal,baseline:base,weeks,sessions,final:weeks.at(-1),synthetic:true})
}
const summary={scope:'pure application engine functions; synthetic results; not real UI sessions',generated:20000,unique:all.size,passed:results.reduce((n,p)=>n+2000-p.failures.length,0),failed:results.reduce((n,p)=>n+p.failures.length,0),profiles:results,open,cohort:cohort.map(({weeks,...c})=>c),limitations:['UI builder feature action counts not verified','No real result database write','Open scorecards not certified','Longitudinal outcomes are assumed, not measured']}
fs.writeFileSync(OUT+'/summary.json',JSON.stringify(summary,null,2))
fs.writeFileSync(OUT+'/cohort.json',JSON.stringify(cohort,null,2))
console.log(JSON.stringify({...summary,profiles:results.map(p=>({pt:p.pt,generated:p.generated,unique:p.unique,failed:p.failures.length})),open:open.length,cohort:cohort.length}))
if(summary.failed)process.exitCode=1
