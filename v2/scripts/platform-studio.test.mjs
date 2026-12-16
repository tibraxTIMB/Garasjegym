import test from 'node:test'
import assert from 'node:assert/strict'
import {platformIssue,platformSeconds,platformFrame,buildPlatformWod,counterKey,updatePlatformCounter} from '../src/lib/platformStudio.js'
const catalogue=[{id:'a',name:'Air squat',is_active:true},{id:'b',name:'Dead hang',is_active:true},{id:'c',name:'Row',is_active:true},{id:'d',name:'Push-up',is_active:true}]
const make=()=>({version:1,name:'Platform',people:4,mode:'individual',phases:[{name:'Del 1',seconds:240,transition:30,rotations:4,after:60,stations:catalogue.map((x,i)=>({name:x.name,equipment:i===2?'Romaskin':'Golv',format:i===0?'EMOM':i===2?'Nedteljing':'Chipper',work:40,rest:20,items:[{exercise_id:x.id,exercise_name:x.name,target:10,unit:i===1?'s':'reps',kg:''}]}))}]})
test('parallel frame rotates all participants, preserves time and has no final transition',()=>{
 const p=make()
 assert.equal(platformIssue(p),'');assert.equal(platformSeconds(p),1050)
 for(let t=0;t<=1050;t++){const f=platformFrame(p,t);assert.equal(new Set(f.cards.map(c=>c.athlete)).size,4);assert.ok(f.remaining>=0)}
 assert.equal(platformFrame(p,39).cards[0].rest,false);assert.equal(platformFrame(p,40).cards[0].rest,true)
 assert.equal(platformFrame(p,240).swap,true);assert.equal(platformFrame(p,269).remaining,1)
 assert.deepEqual(platformFrame(p,270).cards.map(c=>c.athlete),[3,0,1,2]);assert.equal(platformFrame(p,1050).finished,true)
 p.mode='teams';assert.deepEqual(platformFrame(p,270).cards.map(c=>c.athlete),[2,3,0,1])
 p.phases.push({...structuredClone(p.phases[0]),name:'Del 2'});assert.equal(platformFrame(p,1050).between,true);assert.equal(platformFrame(p,1110).phaseIndex,1);assert.equal(platformSeconds(p),2160)
})
test('WOD compiler retains real catalogue IDs, dosage, exact duration and team engine',()=>{
 const p=make(),w=buildPlatformWod(p,catalogue)
 assert.equal(w.format,'Eigen økt');assert.equal(w.is_published,false)
 const s=w.timer_settings.workout_schema
 assert.equal(s.duration_seconds,1050);assert.equal(s.time_cap_seconds,1050);assert.equal(s.items.length,4);assert.equal(s.items[1].work_seconds,10);assert.equal(s.items[1].reps,null)
 assert.equal(s.wod_engine.participation,'team');assert.equal(s.wod_engine.collaboration,'parallel');assert.deepEqual(s.platform_studio,p)
 assert.throws(()=>buildPlatformWod(p,catalogue.slice(1)));p.phases[0].stations[0].rest=21;assert.notEqual(platformIssue(p),'')
})
test('counter scope is isolated by rotation and exercise, supports undo and cannot overshoot',()=>{
 const p=make(),a=counterKey(platformFrame(p,1),1,0),b=counterKey(platformFrame(p,270),1,0)
 let m=updatePlatformCounter({},a,6,10);m=updatePlatformCounter(m,a,6,10);assert.equal(m[a],10);m=updatePlatformCounter(m,a,-20,10);assert.equal(m[a],0);assert.notEqual(a,b);assert.equal(m[b],undefined)
})

import {readFileSync} from 'node:fs'
test('shared station counters stay separate from personal results and reset on changed timer',()=>{
 const source=readFileSync(new URL('../src/components/Training.jsx',import.meta.url),'utf8');
 assert.match(source,/clearPlannedResults=forResult\|\|wod\?\.format===COMPOSITE_FORMAT\|\|!!schema\?\.platform_studio/);
 assert.match(source,/lastTimerConfigKey\.current = timerConfigKey\s+setPlatformCounts\(\{\}\)/);
 assert.match(source,/platform_counts_scope:'shared_station_not_personal'/);
})
