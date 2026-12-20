import test from 'node:test'
import assert from 'node:assert/strict'
import {openWodSessionDraft,wodSessionDraftKey,listWodSessionDrafts,removeWodSessionDraft,resolveWodHubTab} from '../src/lib/wodSessionDraft.js'

const baseline={name:'Fresh',format:'AMRAP',notes:'',selected:[],samspel:null,compositeBlocks:[{id:'a',format:'AMRAP'}],wizardStep:0}
const edited={...baseline,name:'Draft',notes:'Unfinished notes',selected:[{key:'squat',name:'Front Squat',levels:{rx:{reps:''}}}],wizardStep:2}
const memory=()=>{const store=new Map();return {get length(){return store.size},key:i=>[...store.keys()][i]??null,getItem:key=>store.get(key)??null,setItem:(key,val)=>store.set(key,val),removeItem:key=>store.delete(key)}}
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

test('draft workspace lists independent slots and retains legacy draft without exposing another account',()=>{
 const storage=memory(),owner='audit-pt A'
 const first=wodSessionDraftKey(owner,'fresh-wod','one'),second=wodSessionDraftKey(owner,'fresh-wod','two')
 assert.equal(wodSessionDraftKey(owner,'fresh-wod','../bad'),null)
 assert.equal(openWodSessionDraft(storage,a,baseline).write(edited),true)
 assert.equal(openWodSessionDraft(storage,first,baseline).write({...edited,name:'One'}),true)
 assert.equal(openWodSessionDraft(storage,second,baseline).write({...edited,name:'Two'}),true)
 assert.equal(openWodSessionDraft(storage,b,baseline).write({...edited,name:'Private other account'}),true)
 const rows=listWodSessionDrafts(storage,owner)
 assert.equal(rows.length,3)
 assert.deepEqual(new Set(rows.map(r=>r.name)),new Set(['Draft','One','Two']))
 assert.equal(rows.find(r=>r.id==='one').exerciseCount,1)
 const snapshot=rows.find(r=>r.id==='one')
 const editor=openWodSessionDraft(storage,first,baseline)
 assert.equal(editor.write({...edited,name:'Later'}),true)
 assert.equal(removeWodSessionDraft(storage,owner,snapshot),false)
 assert.equal(removeWodSessionDraft(storage,owner,listWodSessionDrafts(storage,owner).find(r=>r.id==='one')),true)
 assert.ok(storage.getItem(second))
 assert.ok(storage.getItem(a))
 assert.ok(storage.getItem(b))
})

test('WOD navigation falls back safely if the requested workspace is unavailable',()=>{
 const coach={staff:true,draftWorkspaceEnabled:true}
 assert.equal(resolveWodHubTab('drafts',coach),'drafts')
 assert.equal(resolveWodHubTab('builder',coach),'builder')
 assert.equal(resolveWodHubTab('library',coach),'library')
 // Office, linked assignment/class, or missing account scope: no personal draft workspace.
 const restricted={staff:true,draftWorkspaceEnabled:false}
 assert.equal(resolveWodHubTab('drafts',restricted),'library')
 assert.equal(resolveWodHubTab('builder',restricted),'builder')
 // Stale coach entry after permission changes must never fall through to WodBuilder.
 for(const requested of ['drafts','builder','unknown'])assert.equal(resolveWodHubTab(requested,{staff:false,draftWorkspaceEnabled:true}),'library')
})
