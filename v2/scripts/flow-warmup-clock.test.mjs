import test from 'node:test'
import assert from 'node:assert/strict'
import {architectDoseIssue} from '../src/lib/wodArchitect.js'
import {warmupRuntimePlan} from '../src/lib/warmupRuntime.js'
import {compositeTimerConfig,validateCompositeBlocks} from '../src/lib/compositeWod.js'

const dose={exercise_name:'Row',row_unit:'s',row_value:240,work_seconds:240}
const warmup={format:'Eigen økt',flowPurpose:'prep',title:'Oppvarming',minutes:10,items:[dose,{exercise_name:'Bird dog',reps:6},{exercise_name:'Air squat',reps:8}]}

test('explicit open warmup keeps a four-minute dose but does not start a separate countdown',()=>{
 const block={...warmup,prep_countdown:false}
 assert.equal(warmupRuntimePlan(block),null)
 const schema=compositeTimerConfig(block).timerSettings.workout_schema
 assert.equal(schema.prep_countdown,false)
 assert.equal(schema.prep_only,true)
 assert.equal(schema.time_cap_seconds,null)
 assert.equal(schema.items[0].row_value,240)
 assert.equal(schema.items.length,3)
 assert.equal(warmupRuntimePlan(warmup,{prep_countdown:false}),null)
 const result=warmupRuntimePlan({...block,items:[{...dose,row_unit:'min',row_value:4,work_seconds:undefined},...block.items.slice(1)]})
 assert.equal(result,null)
})

test('timed warmup and older mixed and resumed warmup semantics are preserved',()=>{
 assert.equal(warmupRuntimePlan(warmup)?.seconds,240)
 const open={...warmup,prep_countdown:false}
 for(const stage of ['row','manual']) assert.equal(warmupRuntimePlan(open,{},'rx',stage)?.seconds,240)
 assert.equal(warmupRuntimePlan(open,{},'rx','unknown'),null)
 const explicitlyStaged={...open,items:[{...dose,warmup_stage:'timed'},...open.items.slice(1)]}
 assert.equal(warmupRuntimePlan(explicitlyStaged)?.seconds,240)
 const countdown={...warmup,prep_countdown:true}
 assert.equal(warmupRuntimePlan(countdown),null)
 assert.equal(compositeTimerConfig(countdown).timerSettings.workout_schema.prep_countdown,true)
})

test('free technique needs an exercise but no reps, sets, load or timed dose',()=>{
 const item={block_id:'tech',exercise_name:'Press med tom stong',coach_note:'Prøv rørsla før arbeidsvekta'}
 const block={id:'tech',format:'Eigen økt',flowPurpose:'build',minutes:'',items:[item]}
 const metcon={id:'metcon',format:'AMRAP',minutes:8,items:[{block_id:'metcon',exercise_name:'Air squat',reps:5}]}
 assert.equal(validateCompositeBlocks([block,metcon],[item,...metcon.items]),'')
 const schema=compositeTimerConfig(block).timerSettings.workout_schema
 assert.equal(schema.prep_only,true)
 assert.equal(schema.prep_countdown,false)
 assert.equal(schema.time_cap_seconds,null)
 assert.deepEqual(schema.items,[item])
})

test('open technique leaves dose optional without accepting invalid entries or weakening scored formats',()=>{
 const blank={reps:'',rowValue:'',levels:{rx:{reps:'',sets:''}}}
 assert.equal(architectDoseIssue(blank,{optionalQuantity:true}),null)
 assert.equal(architectDoseIssue(blank,{metric:'rowing',optionalQuantity:true}),null)
 assert(architectDoseIssue({...blank,rowValue:'-1'},{metric:'rowing',optionalQuantity:true}))
 assert(architectDoseIssue({...blank,levels:{rx:{sets:'31'}}},{optionalQuantity:true}))
 assert(architectDoseIssue(blank,{format:'AMRAP'}))
})
