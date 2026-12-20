import {goals,gearLabels,garage,roles} from './impulsProfiles.js'
import {canonicalMuscleName} from './exerciseMuscleProfiles.js'
import {documentedExerciseRows,historyAnatomyExercises} from './anatomicalIntelligence.js'
import {COMPOSITE_FORMAT,compositeTotalSeconds,validateCompositeBlocks} from './compositeWod.js'
import {fixedIntervalSummary} from './wodFormatAdvisor.js'

export const levels=['Foundation','Scaled','RX']
const order=['lift','strength','endurance','circuit','mobility']
const minimum={prep:3,lift:5,strength:5,endurance:4,circuit:4,mobility:3}
const patterns={
 strength:[['knee','pull','push','core'],['hinge','push','knee','accessory'],['pull','knee','push','carry'],['push','hinge','pull','core'],['knee','push','core','pull'],['push','pull','core','accessory'],['hinge','knee','core','accessory'],['pull','push','accessory','core'],['core','hinge','push','accessory']],
 circuit:[['knee','push','pull','cardio'],['hinge','push','core','cardio'],['combo','pull','core','cardio'],['pull','knee','core','push'],['knee','core','push','cardio'],['push','pull','core','cardio'],['hinge','push','carry','core'],['push','core','knee','cardio'],['knee','carry','push','core'],['knee','push','core','hinge'],['knee','accessory','core','cardio'],['hinge','accessory','core','cardio']],
 endurance:[['cardio','cardio','cardio'],['cardio','knee','cardio'],['cardio','core','cardio']],
 mobility:[['mob','mob','mob','mob','mob','mob']],prep:[['mob','knee','core'],['cardio','mob','hinge'],['mob','core','knee']],lift:[['tech','tech','tech']]
}
const overlap=(a,b)=>a.filter(k=>b.includes(k)).length
const gearOf=rows=>[...new Set(rows.flatMap(x=>x.tools).filter(x=>x!=='body'))]
const focusMatch=(p,focus)=>!focus||focus==='all'||p.regions.includes(focus)
export function recentKeys(logs,now=new Date()){
 return [...new Set(documentedExerciseRows(historyAnatomyExercises(logs,7,now)).map(r=>canonicalMuscleName(r.exerciseName)))]
}
function schedule(req){
 const list=order.filter(k=>req.goals.includes(k))
 if(!list.length)throw Error('Vel minst eitt treningsmål.')
 if(!Number.isInteger(req.minutes)||req.minutes<5||req.minutes>60)throw Error('Vel mellom 5 og 60 heile minutt.')
 if(req.warmup)list.unshift('prep')
 const needed=list.reduce((s,g)=>s+minimum[g],list.length-1)
 if(req.minutes<needed)throw Error('Vel minst '+needed+' minutt eller færre mål. Det er sett av eitt minutt til kvart byte.')
 // Long sessions use multiple shorter blocks with a timed change, not a single long AMRAP.
 const limit={lift:20,strength:30,circuit:22,mobility:20,endurance:60}
 while(list.reduce((s,g)=>s+(g==='prep'?7:limit[g]),list.length-1)<req.minutes){
  const pos=list.findIndex(g=>g!=='prep')
  list.splice(pos,0,list[pos])
 }
 const parts=list.map(g=>({goal:g,minutes:minimum[g]}))
 const caps={prep:7,...limit}
 for(let i=list.reduce((s,g)=>s+minimum[g],list.length-1);i<req.minutes;i++){
  const target=parts.filter(x=>x.minutes<caps[x.goal]).sort((a,b)=>a.minutes/minimum[a.goal]-b.minutes/minimum[b.goal])[0]
  if(!target)throw Error('Vel kortare tid eller kombiner med eit anna mål. Maks for dette valet er '+(i)+' minutt.')
  target.minutes++
 }
 // Longer circuits alternate repeatable rounds with timed stations.
 let circuitPart=0
 for(const part of parts)if(part.goal==='circuit'){
  part.stationStyle=req.minutes>=25&&circuitPart%2===1?'interval':'rounds'
  circuitPart++
 }
 return parts
}
function poolsFor(pool,req){
 const pools={},excluded=new Set((req.exclude||[]).map(canonicalMuscleName))
 for(const p of pool){
  if(excluded.has(p.key)||p.level>req.level)continue
  const tools=p.gear.split('/').map(g=>g.split('+')).find(group=>group.every(k=>req.gear.includes(k)))
  if(!tools)continue
  const base={...p,tools}
  for(const goal of ['prep',...req.goals]){
   if(!patterns[goal]?.some(t=>t.includes(p.role)))continue
   if(goal==='prep'&&(p.level||tools.some(k=>!['body','wall','band','bike','row','rope','box'].includes(k))||/burpee|crawl|climber|lunge/.test(p.key)))continue
   if(goal==='strength'&&/balance/.test(p.key))continue
   if(goal==='circuit'&&(p.level===2||tools.some(k=>['rack','bar','ez','landmine'].includes(k))||/swing|dips$|pull up|hang|jump|figure 8|overhead/.test(p.key)))continue
   if(goal==='endurance'&&(!['cardio'].includes(p.role)&&(!['body','box'].includes(tools[0])||!/air squat|step up|glute bridge|dead bug/.test(p.key))||/burpee|bear crawl|climber/.test(p.key)))continue
   if(goal==='lift'&&!/clean|snatch|jerk|overhead squat|high pull/.test(p.key))continue
   if(goal==='strength'&&p.role==='core'&&req.focus==='all'&&/pilates|ityw|hanging|knee tuck/.test(p.key))continue
   if(goal==='circuit'&&/pilates|rollout|ityw|l sit|figure 8|swing|halo|around the world|squat hold/.test(p.key))continue
   ;(pools[goal+':'+p.role]??=[]).push(base)
  }
 }
 return pools
}
// Integer work and rest slots, including the builder's omission of the very last rest.
const clockCache=new Map()
function clock(goal,minutes,count,level,preferred){
 const id=[goal,minutes,count,level,preferred].join('/')
 if(clockCache.has(id))return clockCache.get(id)
 const total=minutes*60
 let best=null,cost=Infinity
 if(goal==='circuit')best={format:'AMRAP'}
 else if(goal==='strength'||goal==='lift'){
  const ideal=preferred
  for(let sets=2;sets<=(goal==='lift'?8:5);sets++){
   const every=total/(count*sets)
   if(!Number.isInteger(every)||every<75||every>210)continue
   const diff=Math.abs(every-ideal)
   if(diff<cost){cost=diff;best={format:'EMOM',emomIntervalSeconds:every,emomLayout:'rotate',sets}}
  }
 }else{
  const endurance=goal==='endurance',target=preferred
  for(let rounds=1;rounds<=30;rounds++){
   const n=rounds*count
   if(n<2)continue
   for(let rest=endurance&&count>1?30:10;rest<=(endurance?90:25);rest++){
    const work=(total-rest*(n-1))/n
    if(!Number.isInteger(work)||work<(endurance?30:20)||work>(endurance?300:75))continue
    const diff=(work%5?8:0)+(rest%5?8:0)+Math.abs(work-target)+Math.abs(rest-(endurance?work*(level===0?.65:.35):15))*1.5
    if(diff<cost){cost=diff;best={format:'Intervall',rounds,workSeconds:work,restSeconds:rest}}
   }
  }
 }
 clockCache.set(id,best)
 return best
}
// Each line fixes the exercise order. The leading number is the preferred
// start interval (EMOM), work duration (intervals) or session length (AMRAP).
export const workoutBank={
strength:`120 air squat|push up
105 dumbbell romanian deadlift|box incline push up
120 goblet squat|trx row
150 deadlift|dumbbell floor press
150 bench press|dumbbell reverse lunge
120 box step up|dumbbell shoulder press
120 push up|glute bridge|bird dog
120 air squat|push up|dead bug
135 romanian deadlift|box incline push up|side plank
120 landmine press|step up|trx row
120 dumbbell front squat|one arm dumbbell row|plank
120 hip thrust|dumbbell shoulder press|pallof press
135 front squat|trx row|push up|dead bug
120 kettlebell markløft|dumbbell floor press|box step up|band pull apart
120 push up
120 glute bridge
120 walking lunge|i t y w|side plank
120 glute bridge|scapular push ups|calf raise
120 air squat|push up|dead bug
120 single leg glute bridge|scapular push ups|bird dog
120 walking lunge|i t y w|hollow hold
120 calf raise|single leg glute bridge|plank
120 walking lunge|push up|russian twist`,
lift:`105 clean deadlift|clean pull
90 medicine ball clean
105 dumbbell hang clean
105 kettlebell clean
120 power clean
105 hang power clean
90 tall clean|high hang clean
120 clean pull|power clean
105 high hang clean|hang power clean
120 clean deadlift|hang power clean
105 muscle snatch|hang power snatch
120 snatch pull|power snatch
105 push jerk|split jerk
120 hang power snatch|power snatch`,
endurance:`40 row
150 row
45 bike erg
180 bike erg
45 jogging
150 jogging
35 single under
22 row
90 skierg
60 bike erg|row
120 row|bike erg
45 jogging|step up
90 bike erg|jogging
60 row|jogging`,
mobility:`35 ankle rocks|adductor rock back
40 cat cow|child s pose
45 90 90 hip switches|adductor rock back
45 shoulder cars|pec doorway stretch
40 ankle rocks|low lunge|deep squat hold
45 cat cow|open book|lat stretch
50 hip flexor stretch|hamstring stretch|pigeon stretch
45 shoulder cars|thread the needle|child s pose
45 heel slide|hip cars|adductor rock back
50 calf stretch|low lunge|hamstring stretch|downward dog
45 wrist circles|shoulder cars|thoracic rotation|lat stretch
45 cat cow|90 90 hip switches|open book|child s pose
45 ankle rocks|hip cars|low lunge|thread the needle|downward dog
50 cat cow|adductor rock back|hip flexor stretch|open book|shoulder cars|child s pose`,
circuit:`6 air squat|push up
18 goblet squat|push up|row
8 air squat|push up|sit up
10 step up|box incline push up|dead bug
10 goblet squat|trx row|plank
15 dumbbell thruster|trx row|row
12 medicine ball squat|trx chest press|dead bug
12 dumbbell thruster|trx row|dead bug
16 kettlebell markløft|push up|sit up
15 air squat|push up|dead bug|trx high row
16 box step up|dumbbell floor press|bird dog
18 goblet squat|push up|trx row|sit up
20 glute bridge|box incline push up|side plank|trx row
20 step up|trx row|push up|dead bug
6 goblet squat|trx row
6 step up|box incline push up
6 air squat|dead bug
8 dumbbell floor press|step up
18 air squat|push up|trx row|dead bug|row
20 step up|dumbbell floor press|trx row|dead bug|bike erg
20 goblet squat|box incline push up|trx row|side plank|row
18 air squat|push up|dead bug|jogging
18 walking lunge|i t y w|plank
20 glute bridge|scapular push ups|side plank|jogging
18 single leg glute bridge|calf raise|sit up|bear crawl
20 walking lunge|scapular push ups|bird dog|mountain climber
20 air squat|i t y w|russian twist|bear crawl
18 glute bridge|push up|plank|mountain climber
18 walking lunge|calf raise|hollow hold|jogging
18 single leg glute bridge|scapular push ups|side plank
18 air squat|i t y w|bird dog
20 air squat|push up|dead bug|bear crawl
20 walking lunge|i t y w|plank|mountain climber
20 single leg glute bridge|calf raise|sit up|jogging
18 glute bridge|scapular push ups|russian twist|bear crawl`
}
const prepBank='35 cat cow|air squat|dead bug\n35 jogging|ankle rocks|glute bridge\n35 bike erg|cat cow|air squat'
// Fixed prescriptions are offered only for a matching single session.
const specials={
 'circuit-2':{name:'Triple Trouble',minutes:18,format:'EMOM',instruction:'Minutt 1 · 10 goblet squat. Minutt 2 · 8 armhevingar. Minutt 3 · 40 s roing. Kvil og byt i resten av minuttet. Reduser repetisjonane om du ikkje rekk bytet.'},
 'circuit-6':{name:'The Descender',minutes:15,format:'For Time',instruction:'21–15–9 thrusters og TRX-roing. Ro 250 m etter kvar runde, også den siste. Bruk lette manualar og del opp setta ved behov. Stopp ved 15 min.'},
 'endurance-8':{name:'The Pyramid',minutes:22,format:'Pyramide',instruction:'Ro 1–2–3–4–3–2–1 min med 1 min svært roleg roing mellom draga. Hald jamn fart på arbeidsdraga.'}
}
const pyramid=[1,2,3,4,3,2,1]
function fixedCandidate(recipe,rows,req){
 const spec=specials[recipe]
 if(req.warmup||req.goals.length!==1||req.minutes!==spec.minutes||req.focus!=='all'||(req.level===0&&spec.format!=='Pyramide'))return null
 const timing={format:spec.format}
 let doses
 if(spec.format==='EMOM'){
  Object.assign(timing,{sets:6,emomIntervalSeconds:60,emomLayout:'rotate'})
  doses=[{reps:10},{reps:8},{seconds:40}]
 }else if(spec.format==='For Time'){
  timing.rounds=1
  doses=[{reps:'21-15-9'},{reps:'21-15-9'},{meters:250}]
 }else doses=[{seconds:960}]
 return {recipe,special:spec.name,goal:req.goals[0],minutes:spec.minutes,timing,slots:rows.map(x=>x.role),
  items:rows.map((x,i)=>({...x,...doses[i],tip:spec.instruction})),tools:gearOf(rows),
  value:145-24*rows.filter(x=>req.recentSet.has(x.key)).length}
}
function builderParts(parts){
 return parts.flatMap(p=>{
  if(p.timing.format==='Pyramide')return pyramid.map((minutes,i)=>({...p,minutes,title:'Rodrag '+(i+1)+' av 7',
   timing:{format:'Eigen økt'},transition:i<6?60:0,items:[{...p.items[0],seconds:minutes*60}]}))
  if(p.special&&p.timing.format==='For Time')return [{...p,items:[21,15,9].flatMap(reps=>p.items.map(x=>x.meters?x:{...x,reps}))}]
  return [p]
 })
}
function candidates({goal,minutes,stationStyle},pools,req){
 const byName=new Map(Object.entries(pools).filter(([k])=>k.startsWith(goal+':')).flatMap(([,rows])=>rows.map(x=>[x.key,x])))
 const list=[]
 for(const [index,line] of (workoutBank[goal]||prepBank).split('\n').entries()){
  const target=Number(line.split(' ')[0])
  const rows=line.slice(line.indexOf(' ')+1).split('|').map(k=>byName.get(k))
  if(rows.some(x=>!x))continue
  const recipe=goal+'-'+(index+1)
  if(specials[recipe]){
   const fixed=fixedCandidate(recipe,rows,req)
   if(fixed)list.push(fixed)
   continue
  }
  if(goal==='mobility'&&minutes>rows.length*5)continue
  if(goal==='strength'&&minutes>12&&index===0)continue
  if(goal==='lift'&&index===1&&minutes>10)continue
  if(goal==='circuit'&&Math.abs(target-minutes)>9)continue
  const timings=[clock(goal,minutes,rows.length,req.level,target)]
  if(goal==='circuit'&&(stationStyle==='interval'||minutes>=16))timings.unshift(clock('circuit-stations',minutes,rows.length,req.level,req.level===0?30:40))
  for(const timing of timings.filter(Boolean)){
   const part=assess({goal,minutes,timing,stationStyle,slots:rows.map(x=>x.role),recipe:goal+'-'+(index+1)},rows,req)
   if(!part)continue
   if(goal==='circuit')part.value-=Math.abs(target-minutes)*2
   if(goal==='circuit'&&timing.format==='Intervall')part.value+=stationStyle==='interval'?50:-18
   if(goal==='endurance')part.value-=Math.abs(target-timing.workSeconds)/10
   list.push(part)
  }
 }
 return list
}
function compatible(rows,p,goal){
 if(rows.some(x=>x.key===p.key))return false
 if(goal==='lift')return rows.every(x=>x.family===p.family&&x.gear===p.gear&&x.level<=p.level)
 if(goal==='mobility')return !rows.some(x=>x.muscles.length&&x.muscles.every(m=>p.muscles.includes(m))&&x.muscles.length===p.muscles.length)
 if(rows.some(x=>x.grip&&p.grip))return false
 if(rows.some(x=>x.tools.includes('bar')&&p.tools.includes('bar')))return false
 if(goal==='circuit'&&rows.some(x=>overlap(x.muscles,p.muscles)>=2))return false
 return gearOf([...rows,p]).length<=(goal==='circuit'?3:5)
}
function dosage(p,part,level){
 const {goal,timing}=part
 const side=p.alternating&&goal!=='mobility'?' · byt side halvvegs':''
 if(timing.format==='Intervall')return {seconds:timing.workSeconds,tip:(goal==='mobility'?'Roleg innanfor komfortabelt utslag. Byt side halvvegs ved behov.':goal==='prep'?'Start roleg.':'Hald jamt tempo.')+side}
 if(p.staticWork)return {seconds:[15,20,30][level],tip:'Kontrollert arbeid'+side}
 let reps=goal==='lift'?[1,2,2][level]:goal==='strength'?(p.role==='accessory'?[6,8,10]:[4,5,6])[level]:[6,8,10][level]
 if(goal==='strength'&&/^(air squat|glute bridge|band pull apart)$/.test(p.key))reps=[8,10,12][level]
 if(goal==='circuit'&&p.key==='bird dog')return {seconds:30,tip:'Hald kvar diagonal roleg. Veksle side.'}
 if(goal==='circuit'&&p.key==='dumbbell thruster')reps=[4,6,8][level]
 if(p.alternating&&reps%2)reps++
 if(/chin up|pull up|^dips$|rollout/.test(p.key))reps=Math.min(4,reps)
 return {reps,tip:(p.alternating?'Til saman, likt på kvar side. ':'')+(goal==='lift'?'Lett teknikkvekt. Nullstill mellom løfta.':goal==='strength'?'Ha minst to gode repetisjonar att.':'Bruk ei belastning du kan kontrollere gjennom alle rundane.')}
}
function assess(part,rows,req){
 const {goal,minutes,timing}=part
 if(!rows.length||rows.some((x,i)=>!compatible(rows.slice(0,i),x,goal)))return null
 if(goal==='strength'&&rows.length===1&&/scapular|lateral walk|single leg balance/.test(rows[0].key))return null
 const focused=rows.filter(x=>focusMatch(x,req.focus)).length
 if(goal!=='prep'&&req.focus!=='all'&&focused<Math.ceil(rows.length/2))return null
 const items=rows.map(p=>({...p,...dosage(p,part,req.level)}))
 const seconds=items.map(p=>p.seconds||p.tempo*p.reps)
 const changes=items.map((x,i)=>x.gear===items[(i+1)%items.length].gear?4:8)
 if(timing.format==='EMOM'&&seconds.some((s,i)=>s+changes[i]+35>timing.emomIntervalSeconds))return null
 const lap=seconds.reduce((s,x,i)=>s+x+changes[i],0)
 if(goal==='circuit'&&timing.format==='AMRAP'&&(lap>minutes*30||minutes*60/lap>14))return null
 if(goal==='endurance'&&rows.some(x=>x.role!=='cardio')&&timing.workSeconds>60)return null
 if(goal==='endurance'&&rows.some(x=>x.gear==='rope')&&timing.workSeconds>90)return null
 const repeats=rows.filter(x=>req.recentSet.has(x.key)).length
 const redundant=rows.reduce((sum,x,i)=>sum+rows.slice(0,i).reduce((v,y)=>v+overlap(x.muscles,y.muscles),0),0)
 const ideal=goal==='strength'?(minutes<=6?2:minutes<=12?2:minutes<=20?3:4):goal==='lift'?(minutes>12?2:1):goal==='circuit'?(minutes<=8?2:minutes<=12?3:minutes<=17?4:5):goal==='mobility'?Math.min(6,minutes):goal==='prep'?2:1
 const diverse=new Set(rows.flatMap(p=>p.regions)).size
 const mainLift=rows.some(p=>/squat|deadlift|markløft|press|pull up|chin up|lunge|row|push up|dips$|hip thrust/.test(p.key))
 const value=100-(goal==='strength'&&!mainLift&&req.focus==='all'?5:0)-(goal==='lift'&&!rows[0].tools.includes('bar')?4:0)-
 (timing.format==='EMOM'?Math.abs(timing.emomIntervalSeconds-120)/10:0)-
 (goal==='strength'&&rows.length===1&&minutes>=9?8:0)-
 (goal==='endurance'&&rows.length===1&&['bike','row','ski'].includes(rows[0].gear)?-3:0)-(goal==='circuit'||goal==='strength'?12:7)*Math.abs(ideal-rows.length)-3*redundant-1.2*gearOf(rows).length-14*repeats+
 (req.focus==='all'?diverse*3:focused*6)-rows.filter(p=>p.level>req.level).length*100-
 (goal==='strength'&&rows[0].role==='core'?7:0)-(goal==='endurance'&&rows.some(x=>x.role!=='cardio')?7:0)
 return {...part,items,value,lap,tools:gearOf(rows)}
}
const guidance={
 prep:'Varm opp roleg. Øv på første rørsle før du legg på vekt.',
 lift:'Varm opp med lette variantar av løftet. Teknikk først. Ta eitt sett per signal og kvil ut intervallet. Stopp ved sviktande teknikk.',
 strength:'Eitt sett per signal. Veksle i vist rekkjefølgje, kvil resten av intervallet.',
 endurance:'Hald jamn fart du kan gjenta, om lag 6–7 av 10 i innsats. Bruk pausane til å hente deg inn og byte utstyr.',
 circuit:'Så mange gode rundar du rekk. Ta pause når teknikken krev det.',
 mobility:'Arbeid roleg i eit komfortabelt utslag. Bruk pausane til å skifte stilling.'
}
export function generate(pool,options={},rng=Math.random,previous=null,swap=null){
 const req={goals:['circuit'],minutes:15,level:1,gear:garage,focus:'all',...options}
 req.recentSet=new Set([...(req.recent||[]),...(swap?[]:previous?.parts.flatMap(b=>b.items.map(x=>x.key))||[])])
 if(req.goals.includes('lift')&&req.level===0)throw Error('Vektløfting krev innøvd teknikk. Vel styrke på Foundation, eller Scaled om du kjenner løfta.')
 if(!Number.isInteger(req.level)||!levels[req.level])throw Error('Vel eit nivå.')
 const plan=schedule(req),pools=poolsFor(pool,req)
 const choices=plan.map(part=>candidates(part,pools,req))
 const noMatch=g=>'Ingen god kombinasjon for '+(goals[g]||'oppvarming').toLowerCase()+'. Prøv anna utstyr, tid eller fokus.'
 choices.forEach((list,i)=>{if(!list.length)throw Error(noMatch(plan[i].goal))})
 let best=null,valid=0,lastFailure=''
 const attempts=choices.reduce((sum,list)=>sum+list.length,0)
 if(swap){
  const old=previous.parts[swap.part],used=new Set(previous.parts.flatMap(b=>b.items.map(x=>x.key)))
  if(old.special)throw Error('Vel nytt forslag for å byte denne faste økta.')
  for(const p of pools[old.goal+':'+old.slots[swap.item]]||[]){
   if(used.has(p.key))continue
   const rows=old.items.map((x,i)=>i===swap.item?p:x)
   const next=assess({...old,recipe:null},rows,req)
   if(!next||previous.parts.some(b=>b!==old&&old.goal==='lift'&&b.goal==='lift'&&b.items[0].family!==rows[0].family))continue
   const score=next.value+rng()*12
   valid++
   if(!best||score>best.score)best={score,parts:previous.parts.map(b=>b===old?next:b)}
  }
 }else{
  // Rank complete recipes before joining blocks. Backtrack on equipment,
  // repeated movements and incompatible lifting progressions.
  function join(parts,used){
   const j=parts.length,prior=parts[j-1]
   if(j===plan.length){
    if(previous&&parts.every((b,i)=>{const old=previous.parts[i];return old&&b.items.map(x=>x.key).join("|")===old.items.map(x=>x.key).join("|")&&JSON.stringify(b.timing)===JSON.stringify(old.timing)}))return false
    best={parts};return true
   }
   lastFailure=plan[j].goal
   const ranked=[]
   for(const b of choices[j]){
    if(b.items.some(x=>used.has(x.key)))continue
    if(prior?.goal==='lift'&&b.goal==='lift'&&prior.items[0].family!==b.items[0].family)continue
    const penalty=prior&&prior.goal!=='prep'&&b.goal!=='mobility'?b.items.reduce((sum,p)=>sum+prior.items.reduce((v,q)=>v+overlap(p.muscles,q.muscles)*3,0),0):0
    ranked.push({b,score:b.value-penalty+rng()*18})
   }
   if(!j)valid=ranked.length
   return ranked.sort((a,b)=>b.score-a.score).some(({b})=>join([...parts,b],new Set([...used,...b.items.map(x=>x.key)])))
  }
  join([],new Set())
 }
 if(!best)throw Error(swap?'Ingen andre øvingar passar i denne plassen med vala dine.':previous?'Ingen nye kombinasjonar med desse vala.':noMatch(lastFailure))
 const parts=best.parts.map((part,i)=>({...part,title:part.special||goals[part.goal]||'Oppvarming',instruction:specials[part.recipe]?.instruction||(part.goal==='circuit'&&part.timing.format==='Intervall'?'Arbeid kontrollert på kvar stasjon. Bruk pausane til å byta og halda teknikken god.':guidance[part.goal]),transition:i<best.parts.length-1?60:0}))
 const result={parts,minutes:req.minutes,level:req.level,valid,attempts,tools:gearOf(parts.flatMap(b=>b.items))}
 toBuilder(result)
 return result
}
export function describe(part){
 const t=part.timing
 if(t.format==='Pyramide')return '7 drag · 16 min arbeid og 6 min aktiv pause'
 if(t.format==='For Time')return '21–15–9 · tidsgrense 15 min'
 if(t.format==='EMOM')return t.sets+' sett per øving · '+Math.floor(t.emomIntervalSeconds/60)+':'+String(t.emomIntervalSeconds%60).padStart(2,'0')+' mellom startane'
 if(t.format==='Intervall')return t.rounds+' × '+part.items.length+' drag · '+t.workSeconds+' s arbeid / '+t.restSeconds+' s pause'
 return 'AMRAP · ca. '+Math.floor(part.lap/60)+':'+String(part.lap%60).padStart(2,'0')+' per runde'
}
export function rationale(part){
 if(part.special)return {'Pyramide':'Lengda på draga varierer medan farten er jamn.','For Time':'Fallande repetisjonstal med fast rodistanse.','EMOM':'Veksle mellom bein, press og roing med fast start kvart minutt.'}[part.timing.format]
 const names=[...new Set(part.items.map(p=>roles[p.role]))].join(' · ')
 const info=part.goal==='mobility'?'Ulike rørsler får eigne tidsrom utan krav til repetisjonar.':part.goal==='lift'?'Korte sett gir tid til å nullstille mellom løfta.':part.goal==='endurance'?'Tidsstyrte drag gir same arbeidsperiode uavhengig av fart.':part.goal==='prep'?'Lett aktivitet før hovuddelen.':part.goal==='strength'?'Kvila er medrekna i tida mellom startane.':'Ulike rørslemønster fordeler arbeidet gjennom runden.'
 return names+'. '+info
}
export function toBuilder(result){
 const {minutes,level}=result,parts=builderParts(result.parts),composite=parts.length>1
 const blocks=parts.map((p,i)=>({id:String.fromCharCode(97+i),title:p.title,minutes:p.minutes,itemsCount:p.items.length,...p.timing,transitionMode:p.transition?'timed':'manual',transitionSeconds:p.transition,instructions:p.instruction,flowPurpose:p.goal==='prep'?'prep':'perform'}))
 const items=parts.flatMap((p,i)=>p.items.map(x=>{
  const instruction=x.tip+(x.gear.includes('/')?' '+gearLabels[x.tools[0]]+'.':'')
  const importLevels=Object.fromEntries(['rx','scaled','foundation'].map((name,j)=>{
   const d=p.special?x:dosage(x,p,Math.min(level,2-j))
   return [name,{sets:'',loadMode:'none',loadKg:'',loadKgMen:'',loadKgWomen:'',percent1rm:'',rir:'',rirRange:'',reps:String(d.reps||''),durationSeconds:String(d.seconds||''),calories:'',distanceMeters:String(d.meters||''),instruction}]
  }))
  return {exercise:x.exercise,block_id:blocks[i].id,reps:x.reps||'',quantity:x.meters?{unit:'m',value:x.meters}:x.seconds?{unit:'s',value:x.seconds}:null,instruction,importLevels}
 }))
 const issue=validateCompositeBlocks(blocks,items,{minimumParts:1})
 if(issue)throw Error(issue)
 const t=parts[0].timing
 const duration=composite?compositeTotalSeconds(blocks):t.format==='Intervall'?fixedIntervalSummary({...t,exerciseCount:items.length})?.totalSeconds:blocks[0].minutes*60
 if(duration!==minutes*60)throw Error('Økta passar ikkje tidsramma.')
 const title=result.parts.filter(p=>p.goal!=='prep').map(p=>p.title).join(' + ')
 return {impuls:true,name:title+' · '+minutes+' min',minutes,format:composite?COMPOSITE_FORMAT:t.format,blocks:composite?blocks:[],items,rounds:composite?1:t.rounds||1,fixedTiming:!composite&&t.format==='Intervall'?t:null,emomIntervalSeconds:!composite?t.emomIntervalSeconds:null,stimulus:title+' · '+levels[level],notes:result.parts.map(p=>p.title+' · '+describe(p)+'. '+p.instruction).join('\n')}
}
