import test from 'node:test'
import assert from 'node:assert/strict'
import {openWodSessionDraft,wodSessionDraftKey} from '../src/lib/wodSessionDraft.js'

const baseline={name:'Fresh',format:'AMRAP',notes:'',selected:[],samspel:null,compositeBlocks:[{id:'a',format:'AMRAP'}],wizardStep:0}
const edited={...baseline,name:'Draft',notes:'Unfinished notes',selected:[{key:'squat',name:'Front Squat',levels:{rx:{reps:''}}}],wizardStep:2}
const memory=()=>{const store=new Map();return {getItem:key=>store.get(key)??null,setItem:(key,val)=>store.set(key,val),removeItem:key=>store.delete(key)}}
const a=wodSessionDraftKey('audit-pt A','fresh-wod')
const b=wodSessionDraftKey('audit-pt B','fresh-wod')

test('same-tab same-account draft restores incomplete dose; excludes other scopes',()=>{
 const storage=memory()
 assert.equal(wodSessionDraftKey(null,'fresh-wod'),null)
 assert.equal(wodSessionDraftKey('audit-pt A','existing-wod'),null)
 assert.equal(openWodSessionDraft(storage,a,baseline).write(edited),true)
 assert.deepEqual(openWodSessionDraft(storage,a,baseline).restored,edited)
 assert.equal(openWodSessionDraft(storage,b,baseline).restored,null)
 assert.equal(openWodSessionDraft(memory(),a,baseline).restored,null)
})

test('clear is explicit and never touches a different account or later snapshot',()=>{
 const storage=memory(),first=openWodSessionDraft(storage,a,baseline)
 assert.equal(first.write(edited),true)
 const reentry=openWodSessionDraft(storage,a,baseline)
 assert.equal(reentry.write({...edited,notes:'Later draft'}),true)
 assert.equal(first.clear(),false)
 assert.equal(first.write(edited),false)
 assert.equal(openWodSessionDraft(storage,b,baseline).write(edited),true)
 assert.equal(reentry.clear(),true)
 assert.equal(storage.getItem(a),null)
 assert.ok(storage.getItem(b))
})

test('malformed or unknown versions remain untouched',()=>{
 const storage=memory()
 for(const raw of ['broken JSON',JSON.stringify({v:2,fields:edited}),JSON.stringify({v:1,fields:{...edited,selected:[{name:'No key'}]}})]){
  storage.setItem(a,raw)
  assert.equal(openWodSessionDraft(storage,a,baseline),null)
  assert.equal(storage.getItem(a),raw)
 }
})
