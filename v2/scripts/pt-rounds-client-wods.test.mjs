import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'

// Load JSX in memory with a synthetic database. No browser or external requests.
async function fixture(name,expose){
 const file=new URL('../src/components/'+name+'.jsx',import.meta.url)
 const source=await readFile(file,'utf8')
 const bundle=await build({
  write:false,bundle:true,platform:'node',format:'cjs',jsx:'automatic',loader:{'.css':'empty'},
  stdin:{contents:source+'\n'+expose,loader:'jsx',resolveDir:new URL('.',file).pathname},
  plugins:[{name:'offline',setup(b){
   b.onResolve({filter:/supabase\.js$/},()=>({path:'test',namespace:'offline'}))
   b.onLoad({filter:/.*/,namespace:'offline'},()=>({contents:'export const supabase=mock'}))
  }}],
 })
 return mock=>{
  const mod={exports:{}}
  Function('mock','module','exports',bundle.outputFiles[0].text)(mock,mod,mod.exports)
  return mod.exports
 }
}

test('PT row details show three separate distances and no inherited height',async()=>{
 const render=await fixture('PTLogHistory','export {SavedResults}')
 const {SavedResults}=render({})
 const row={exercise_name:'Row',per_round_value:400,measurement_rounds:3,meters:1200}
 const data={exercises:[row],workout_exercises:[{exercise_name:'Row',sort_order:0,workout_sets:[{height_cm:4000,reps:3}]}]}
 const html=renderToStaticMarkup(createElement(SavedResults,{data}))
 for(const n of [1,2,3])assert.ok(html.includes('Runde '+n+' · 400 m'))
 assert.doesNotMatch(html,/ cm|3 rep/)
 const total=renderToStaticMarkup(createElement(SavedResults,{data:{...data,exercises:[{...row,per_round_value:401}]}}))
 assert.doesNotMatch(total,/Runde [123]| cm|3 rep/)
 assert.match(total,/1\s?200 m/)
})

test('PT tile count and open list agree across pages and refreshes',async()=>{
 const render=await fixture('PersonalWods','export {readClientWods}')
 const rows=Array.from({length:107},(_,id)=>({id:'id'+id,name:'Same title'}))
 const db={from(name){
  assert.equal(name,'wods')
  const filter={}
  let start=0,head=false
  return {
   select(fields,options){head=!!options.head;assert.equal(options.count,'exact');return this},
   eq(k,v){filter[k]=v;return this},
   order(){return this},range(n){start=n;return this},
   abortSignal(){
    assert.deepEqual(filter,{created_by:'client',audience:'Personleg WOD',is_archived:false,is_published:false})
    return {data:head?null:rows.slice(start,start+80),count:rows.length}
   }
  }
 }}
 const {readClientWods}=render(db),signal=new AbortController().signal
 assert.equal((await readClientWods('client',false,signal)).count,107)
 for(let i=0;i<3;i++)assert.deepEqual(await readClientWods('client',true,signal),{count:107,rows})
 rows[100]=rows[0]
 await assert.rejects(readClientWods('client',true,signal))
 await assert.rejects(readClientWods('client',true,{aborted:true}))
 const studio=await readFile(new URL('../src/components/PTStudio.jsx',import.meta.url),'utf8')
 assert.equal((studio.match(/<ClientWods\b/g)||[]).length,1)
 assert.equal((studio.match(/className="gg-own-count"/g)||[]).length,1)
 assert.match(studio,/ownClientId&&tab==='eigne-wodar'&&<ClientWods/)
})
