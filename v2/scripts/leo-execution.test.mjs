import test from 'node:test'
import assert from 'node:assert/strict'
import {leoExecutionProfile,leoSoloChipperTargets} from '../src/lib/leoExecution.js'
const schema={format:'Chipper',items:[{exercise_id:'a',exercise_name:'Air squat',levels:{rx:{reps:20},scaled:{reps:12}}},{exercise_id:'r',exercise_name:'Row',levels:{rx:{distanceMeters:500},scaled:{distanceMeters:300}}}]}
const wod=(s=schema,format='Chipper')=>({format,timer_settings:{workout_schema:s}})
test('flexible structured solo Chipper retains quantity, unit, level and order',()=>{
 assert.equal(leoExecutionProfile(wod()).kind,'flexible')
 assert.deepEqual(leoSoloChipperTargets(schema,'scaled'),[{exercise_name:'Air squat',target_reps:12,unit:'reps'},{exercise_name:'Row',target_reps:300,unit:'m'}])
 assert.deepEqual(leoSoloChipperTargets(schema,'foundation'),[])
 assert.equal(schema.items[0].levels.rx.reps,20)
})
test('dedicated partner config is not silently converted to solo',()=>{
 const s={...schema,samspel:{version:2,main_track:'quality'}}
 assert.equal(leoExecutionProfile(wod(s)).kind,'partner-specific')
 assert.deepEqual(leoSoloChipperTargets(s),[])
})
test('unknown, composite and ambiguous prescriptions remain unchanged',()=>{
 assert.equal(leoExecutionProfile({format:'Chipper'}).kind,'legacy')
 assert.equal(leoExecutionProfile(wod({...schema,composite_blocks:[{},{}]})).canShare,false)
 assert.deepEqual(leoSoloChipperTargets({...schema,items:[{...schema.items[0],levels:{rx:{reps:20,durationSeconds:30}}}]}),[])
 assert.equal(leoExecutionProfile(wod(schema,'AMRAP')).kind,'solo')
})
