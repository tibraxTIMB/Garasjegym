import test from 'node:test'
import assert from 'node:assert/strict'
import {PT_FLOW_PRESETS,getPtFlowPreset} from '../src/lib/ptFlowPresets.js'
test('eight progression concepts include seven reusable presets and existing pull-up flow',()=>{
 const presets=PT_FLOW_PRESETS.filter(x=>x.type==='progression')
 assert.equal(presets.length,7)
 assert.equal(new Set(presets.map(x=>x.id)).size,7)
 for(const p of presets){
  const mapped=getPtFlowPreset(p.id)
  assert.equal(mapped.draft.template_type,'progression')
  assert.ok(mapped.steps.length>=4&&mapped.steps.length<=6)
  for(const s of mapped.steps){assert.ok(s.title&&s.description&&s.exercises&&s.criteria);assert.equal(s.wod_id,'')}
 }
 for(const id of ['toes-to-bar','pistol','push-jerk','snatch','double-under']){
  assert.match(PT_FLOW_PRESETS.find(x=>x.id===id).source,/^https:\/\/www\.crossfit\.com\//)
 }
})
