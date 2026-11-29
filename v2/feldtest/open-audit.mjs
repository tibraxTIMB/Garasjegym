import fs from 'node:fs'
import assert from 'node:assert/strict'
const archive=JSON.parse(fs.readFileSync('feldtest/open-metric.json'))
const units=new Set(['kg','m','cm','s','min','cal','reps'])
assert.equal(archive.entries.length,41)
assert.equal(new Set(archive.entries.map(w=>w.id)).size,41)
const rows=archive.entries.map(w=>{
 assert.ok(w.official_source.startsWith('https://games.crossfit.com/workouts/open/'))
 assert.ok(w.review_status==='reference_only')
 const measures=w.blocks.flatMap(b=>b.items)
 for(const x of measures){assert.ok(units.has(x.unit));assert.ok(Number.isFinite(x.amount)&&x.amount>0);for(const v of Object.values(x.load_kg||{}))assert.ok(Number.isFinite(v)&&v>0)}
 return {id:w.id,official_source:w.official_source,flags:w.flags,partial_source_review:w.source_review||null,approved:false}
})
fs.mkdirSync('leo-p4-evidence',{recursive:true})
fs.writeFileSync('leo-p4-evidence/open-audit.json',JSON.stringify({metric_structure_checked:rows.length,approved:0,rows},null,2))
console.log('P4 metric reference integrity:',rows.length,'; fully certified: 0')
