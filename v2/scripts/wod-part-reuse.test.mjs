import test from 'node:test';import assert from 'node:assert/strict';
import {extractWodPart,snapshotReusableParts} from '../src/lib/wodPartReuse.js';
import {prepareLibraryWodPart} from '../src/lib/compositeLibrary.js';
import {compositeTimerConfig,validateCompositeBlocks,COMPOSITE_FORMAT} from '../src/lib/compositeWod.js';
const items=[{block_id:'a',exercise_name:'Row',reps:8},{block_id:'b',exercise_name:'Thruster',reps:10,levels:{rx:{reps:10,loadKgMen:20}}},{block_id:'b',exercise_name:'Ring row',reps:8},{block_id:'b',exercise_name:'Pause',is_rest:true,rest_duration_seconds:30}];
const blocks=[{id:'a',title:'Del A',format:'EMOM',minutes:6,emomIntervalSeconds:120},{id:'b',title:'Del B',format:'AMRAP',minutes:12,transitionMode:'timed',transitionSeconds:90,source_wod_id:'old',scoreMode:'auto'}];
const wod={id:'original',format:COMPOSITE_FORMAT,timer_settings:{workout_schema:{items,composite_blocks:blocks,prescription:'scaled'}}};
test('extraction keeps precise plan and pause, not original identity, result or transition',()=>{
 const before=JSON.stringify(wod),x=extractWodPart(wod,'b','Ny WOD'),s=x.timer_settings.workout_schema,b=s.wod_engine.blocks[0];
 assert.equal(JSON.stringify(wod),before);assert.equal(x.is_published,false);assert.equal(x.id,undefined);assert.equal(x.duration_minutes,12);
 assert.equal(s.items.length,3);assert.equal(s.items[0].levels.rx.loadKgMen,20);assert.equal(s.items[2].rest_duration_seconds,30);
 assert.equal(b.format,'AMRAP');assert.equal(b.transitionSeconds,0);assert.equal(b.source_wod_id,undefined);
 assert.equal(compositeTimerConfig(b).timerSettings.duration_seconds,720);assert.equal(validateCompositeBlocks(s.composite_blocks,s.items,{allowSingle:true}),'');
 assert.equal(snapshotReusableParts(wod).length,2);assert.throws(()=>extractWodPart(wod,'missing','Namn'));
 const reuse=prepareLibraryWodPart({...x,id:'new'},{id:'c',title:'Del C'});assert.equal(reuse.block.format,'AMRAP');assert.equal(reuse.items.length,3);assert.ok(reuse.items.every(i=>i.block_id==='c'));
});
test('EMOM keeps exact interval and no unrelated exercise',()=>{
 const s=extractWodPart(wod,'a','EMOM').timer_settings.workout_schema,b=s.wod_engine.blocks[0];
 assert.equal(compositeTimerConfig(b).timerSettings.workout_schema.interval.work_every_seconds,120);assert.equal(b.items.length,1);
});

test('single-part validation is opt-in and still rejects malformed prescriptions',()=>{
 const schema=extractWodPart(wod,'a','Test').timer_settings.workout_schema;
 const parts=schema.composite_blocks,rows=schema.items;
 assert.match(validateCompositeBlocks(parts,rows),/2–8/);
 assert.equal(validateCompositeBlocks(parts,rows,{allowSingle:true}),'');
 assert.ok(validateCompositeBlocks(parts,[],{allowSingle:true}));
 assert.ok(validateCompositeBlocks(parts,[...rows,{block_id:'other',exercise_name:'Extra'}],{allowSingle:true}));
 assert.ok(validateCompositeBlocks([{...parts[0],minutes:5}],rows,{allowSingle:true}));
 assert.ok(validateCompositeBlocks([{...parts[0],format:'Unknown'}],rows,{allowSingle:true}));
});
