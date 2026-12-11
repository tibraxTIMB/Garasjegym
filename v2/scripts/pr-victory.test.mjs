import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {findPRVictories,historicalPRVictories,workoutPRVictories,isPRVictorySoundEnabled,setPRVictorySoundEnabled} from '../src/lib/prVictory.js'
const lift=(name,kg,reps=1)=>({exercise_name:name,sets:[{load_kg:kg,reps}]})
const previous={workout_exercises:[lift('Deadlift',80),lift('Kettlebell swing',16),lift('Bench press',60)]}
test('first measured or strictly higher real weight across exercises',()=>{
 const result=findPRVictories([lift('Deadlift',90),lift('Kettlebell swing',20),lift('Bench press',60),lift('Snatch',40),lift('Front squat',70,0)], [previous])
 assert.deepEqual(result.map(p=>[p.name,p.previous_kg,p.load_kg]),[['Deadlift',80,90],['Kettlebell swing',16,20],['Snatch',0,40]])
})
test('existing independent PR and any earlier higher registered weight suppress celebration',()=>{
 assert.deepEqual(findPRVictories([lift('Deadlift',90)],[previous],[{exercise_name:'Deadlift',unit:'kg',result:100}]),[])
 assert.deepEqual(findPRVictories([lift('Deadlift',90)],[{workout_exercises:[lift('Deadlift',100,'')]}]),[])
})
test('historical marker requires the actual matching weight and positive repetitions',()=>{
 const victories=findPRVictories([lift('Deadlift',90)],[previous])
 assert.equal(workoutPRVictories({result_data:{pr_victories:victories},workout_exercises:[lift('Deadlift',90)]}).length,1)
 assert.equal(workoutPRVictories({result_data:{pr_victories:victories},workout_exercises:[lift('Deadlift',85)]}).length,0)
 assert.equal(workoutPRVictories({result_data:{pr_victories:victories},workout_exercises:[lift('Deadlift',90,0)]}).length,0)
})

test('PR sound is an independent preference and never disables ordinary timer sounds',()=>{const data=new Map([['garasjegym.timer.sound_enabled','on']]);const storage={getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)};assert.equal(isPRVictorySoundEnabled(storage),true);setPRVictorySoundEnabled(false,storage);assert.equal(isPRVictorySoundEnabled(storage),false);assert.equal(data.get('garasjegym.timer.sound_enabled'),'on');setPRVictorySoundEnabled(true,storage);assert.equal(isPRVictorySoundEnabled(storage),true)})

import {createHash} from 'node:crypto'
test('single static PanserGorilla celebration has correct verified local image and both orientations',()=>{
 const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
 const o=read('../src/components/PRVictoryOverlay.jsx'),c=read('../src/components/pr-victory-overlay.css')
 const poster=readFileSync(new URL('../src/assets/pansergorilla-rekord.webp',import.meta.url))
 assert.equal(createHash('sha256').update(poster).digest('hex'),'311221d91a78f3b3dfc973ce85ff25aa9d3ec7795ed249143a217ee9bbc010f3')
 assert.equal(poster.toString('ascii',0,4),'RIFF')
 assert.equal(poster.toString('ascii',8,12),'WEBP')
 assert.match(o,/DU HAST <em>REKORD!/);assert.match(o,/pansergorilla-rekord\.webp/);assert.match(o,/if\(!victories.length\)return null/);assert.match(o,/12000/)
 assert.doesNotMatch(o,/GameRekordScene|RekordLift|RekordGorilla|<video|load_kg|previous_kg/)
 assert.match(c,/orientation:landscape/);assert.match(c,/object-fit:contain/);assert.doesNotMatch(c,/animation\s*:|@keyframes/)
})

test('team, unknown provenance and explicitly skipped sets cannot supply a PR baseline or badge',()=>{
 const team={result_data:{samspel:{team_score:true}},workout_exercises:[lift('Deadlift',200)]}
 const unknown={...team,result_data:{participation_verified:'unknown'}}
 const skipped={result_data:{exercise_results:[{exercise_name:'Deadlift',sets:[{flow_status:'skipped'}]}]},workout_exercises:[lift('Deadlift',200)]}
 assert.equal(findPRVictories([lift('Deadlift',90)],[team,unknown,skipped,previous]).length,1)
 assert.equal(findPRVictories([{exercise_name:'Deadlift',sets:[{reps:1,load_kg:90,flow_status:'skipped'}]}],[previous]).length,0)
 const victories=findPRVictories([lift('Deadlift',90)],[previous])
 assert.equal(workoutPRVictories({result_data:{...team.result_data,pr_victories:victories},workout_exercises:[lift('Deadlift',90)]}).length,0)
})

test('first measured lift is a historical record and equal weight is not a second PR',()=>{const rows=[lift('Deadlift',50,5),lift('Deadlift',50,5)];const v=findPRVictories(rows);assert.equal(v.length,1);assert.equal(v[0].previous_kg,0);assert.equal(workoutPRVictories({result_data:{pr_victories:v},workout_exercises:rows}).length,1);assert.equal(findPRVictories(rows,[{workout_exercises:rows}]).length,0)})

test('bilateral standard lift explicitly coded as none is eligible for first PR',()=>{
 const result=findPRVictories([{...lift('Deadlift',50,5),side_mode:'none'}])
 assert.equal(result.length,1)
 assert.equal(result[0].load_kg,50)
 assert.equal(findPRVictories([{...lift('Deadlift',50,5),side_mode:'left'}]).length,0)
})

test('historical records are reconstructed in date order without writes or equal weight duplicates',()=>{
 const older={id:'a',workout_date:'2026-11-30',workout_exercises:[lift('Deadlift',50,5)]}
 const equal={id:'b',workout_date:'2026-12-01',workout_exercises:[lift('Deadlift',50,5)]}
 const higher={id:'c',workout_date:'2026-12-02',workout_exercises:[lift('Deadlift',55,5)]}
 const markers=historicalPRVictories([higher,equal,older])
 assert.equal(markers.get('a')[0].load_kg,50)
 assert.equal(markers.has('b'),false)
 assert.equal(markers.get('c')[0].previous_kg,50)
 assert.equal(historicalPRVictories([older],[],false).size,0)
 assert.equal(older.result_data,undefined)
})

test('clean variants compete only with their own exact exercise and no unperformed lifts celebrate',()=>{const v=findPRVictories([lift('Power Clean',50),lift('Squat Clean',60),lift('Tall Clean',30,0)],[{workout_exercises:[lift('Power Clean',45),lift('Squat Clean',70)]}]);assert.deepEqual(v.map(p=>[p.name,p.previous_kg,p.load_kg]),[['Power Clean',45,50]]);assert.equal(workoutPRVictories({result_data:{pr_victories:v},workout_exercises:[lift('Power Clean',50)]}).length,1)});

test('score-only working weight is not promoted to a verified PR by final save',()=>{const training=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8');assert.match(training,/reviewedResults\[item.key\]\|\|reporting!=='score'&&acceptedPlannedEmom&&item.prescribed_sets_prefilled/)});
