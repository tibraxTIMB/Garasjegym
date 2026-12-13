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
