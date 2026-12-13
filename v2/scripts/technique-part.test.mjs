import test from 'node:test'
import assert from 'node:assert/strict'
import {TECHNIQUE_FORMAT,isTechniquePart,partFormatValue,techniquePatch,freeTechniqueItem} from '../src/lib/techniquePart.js'
import {compositeTimerConfig,validateCompositeBlocks} from '../src/lib/compositeWod.js'
import {flowReporting} from '../src/lib/workoutFlow.js'
import {cardDose,cardParts} from '../src/lib/wodCard.js'
test('Technique is compatible with the existing timer, requires an exercise but no exercise dose',()=>{
 const block={id:'tech',title:'Del B',...techniquePatch}
 const item=freeTechniqueItem({block_id:'tech',exercise_name:'Power Clean',reps:10,load_kg:40,levels:{rx:{reps:'10',sets:'3',loadMode:'kg',loadKgMen:'40'}}})
 assert.equal(partFormatValue(block),TECHNIQUE_FORMAT);assert.ok(isTechniquePart(block));assert.equal(flowReporting(block),'done')
 assert.equal(validateCompositeBlocks([block],[item],{minimumParts:1}),'')
 assert.match(validateCompositeBlocks([block],[],{minimumParts:1}),/minst éi øving/)
 assert.equal(item.reps,null);assert.equal(item.load_kg,null);assert.equal(item.levels.rx.reps,'')
 assert.equal(cardDose(item),'Fri teknikkøving')
 const timer=compositeTimerConfig({...block,items:[item]})
 assert.equal(timer.format,'Eigen økt');assert.equal(timer.timerSettings.workout_schema.prep_only,true);assert.equal(timer.timerSettings.workout_schema.flowReporting,'done')
 assert.equal(cardParts({format:'Samansett økt',timer_settings:{workout_schema:{composite_blocks:[block],items:[item]}}})[0].formatLabel,TECHNIQUE_FORMAT)
})
test('Technique clears default erg and height targets, keeps identity and instruction',()=>{
 const x=freeTechniqueItem({exercise_name:'Row',row_value:500,row_unit:'m',meters:500,levels:{rx:{distanceMeters:'500',heightCm:'60',instruction:'Øv roleg'}}})
 assert.equal(x.exercise_name,'Row');assert.equal(x.row_value,null);assert.equal(x.meters,null);assert.equal(x.levels.rx.distanceMeters,'');assert.equal(x.levels.rx.heightCm,'');assert.equal(x.levels.rx.instruction,'Øv roleg')
})

import {FREE_FLOW_FORMATS,freeFlowPatch,orderMainParts,insertMainPart} from '../src/lib/techniquePart.js'
test('All five free stage presets stay completion-only and keep their labels',()=>{
 for(const kind of FREE_FLOW_FORMATS){const block=freeFlowPatch(kind);assert.equal(partFormatValue(block),kind);assert.equal(block.prep_countdown,false);assert.equal(flowReporting(block),'done');assert.equal(freeTechniqueItem({exercise_name:'Row'},block).free_flow_kind,kind)}
})
test('Insert between parts and reorder without losing exercise identity or moving legacy prep',()=>{
 const blocks=[{id:'prep',warmup_group:'w'},{id:'a',title:'Del A'},{id:'b',title:'Del B'}];const items=[{key:'p',blockId:'prep'},{key:'x',blockId:'a'},{key:'y',blockId:'b'}]
 const inserted=insertMainPart(blocks,{id:'c',title:'Del C'},'b');assert.deepEqual(inserted.map(b=>b.id),['prep','a','c','b']);assert.equal(inserted[2].title,'Del B')
 const moved=orderMainParts(inserted,items,'b',-1);assert.deepEqual(moved.blocks.map(b=>b.id),['prep','a','b','c']);assert.deepEqual(moved.items.map(x=>x.key),['p','x','y']);assert.equal(moved.blocks[2].title,'Del B')
 const first=orderMainParts(moved.blocks,moved.items,'b',-1);assert.deepEqual(first.items.map(x=>x.key),['p','y','x']);assert.deepEqual(first.blocks.map(b=>b.id),['prep','b','a','c'])
})
