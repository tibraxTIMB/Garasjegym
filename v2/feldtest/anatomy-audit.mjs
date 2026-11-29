import fs from 'node:fs'
import assert from 'node:assert/strict'
import {muscleFocusIndex,focusRoles} from '../src/lib/muscleFocus.js'
import {anatomyForExercise,MUSCLE_LABELS} from '../src/lib/anatomicalIntelligence.js'
const entries=JSON.parse(fs.readFileSync('supabase/catalog/exercise_catalogue_manifest_sturmKopf_feuer_1_1.json')).exercises.filter(x=>x.is_active)
const input=entries.map((x,i)=>({...x,id:x.id||'catalogue-'+i}))
const index=muscleFocusIndex(input)
const rows=input.map(e=>({name:e.name,profile:anatomyForExercise(e.name),review:'provisional'}))
for(const [muscle,roles] of Object.entries(index.groups)){assert.ok(MUSCLE_LABELS[muscle]);const ids=focusRoles.flatMap(r=>roles[r].map(x=>x.id));assert.equal(ids.length,new Set(ids).size)}
assert.equal(index.unclassified.length,0)
fs.mkdirSync('leo-p6-evidence',{recursive:true})
fs.writeFileSync('leo-p6-evidence/anatomy.json',JSON.stringify({catalogue:'historical manifest, not live',active:input.length,unclassified:index.unclassified,groups:Object.fromEntries(Object.entries(index.groups).map(([k,v])=>[k,Object.fromEntries(focusRoles.map(r=>[r,v[r].length]))])),rows,professional_approval:false},null,2))
console.log('P6',input.length,'active manifest exercises; structural coverage only')
