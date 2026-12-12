import test from 'node:test'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {readFileSync} from 'node:fs'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const source=read('./source/StrengthPilot.mc')
const manifest=read('./manifest.xml')
const product=read('../../manifest.xml')
function fn(name){
 const from=source.indexOf('    function '+name+'('),begin=source.indexOf('){',from)
 let start=begin+2
 if(begin<0||name==='loaded')start=source.indexOf('{',from)+1
 let end=start,depth=1
 while(depth&&end<source.length){if(source[end]==='{')depth++;if(source[end]==='}')depth--;end++}
 return source.slice(start,end-1).replaceAll('=>',':').replace('method(:loaded)','"loaded"')
}
function setup({failExit=false}={}){
 class Workout{getName(){return {equals:s=>s==='NW BENCH PILOT'}}toIntent(){return 'open-workout'}}
 class Iterator{constructor(items){this.items=items}next(){return this.items.shift()??null}}
 const results={requests:[],launches:0,paints:0}
 const ctx=vm.createContext({
  Pc:{Iterator,Workout},Ui:{requestUpdate:()=>results.paints++},
  Comm:{HTTP_REQUEST_METHOD_GET:'GET',HTTP_RESPONSE_CONTENT_TYPE_FIT:'FIT',makeWebRequest:(...v)=>results.requests.push(v)},
  Sys:{exitTo(v){assert.equal(v,'open-workout');if(failExit)throw Error();results.launches++}},
 })
 // Translate only the option symbols; run the actual decision bodies with fixtures.
 const wrap=(name,args='')=>{const js=fn(name).replace(/([\{,]):(\w+):/g,'$1"$2":');return vm.runInContext('(function('+args+'){with(this){'+js+'}})',ctx)}
 const v={step:0,painted:0,workout:null,info:'',left:20,right:160,top:100,bottom:144}
 v.act=()=>wrap('act').call(v)
 return {v,results,Workout,Iterator,load:(code,data)=>wrap('loaded','code,data').call(v,code,data),tap:(x,y)=>wrap('tap','x,y').call(v,x,y)}
}
test('pilot cannot replace the main app; no credential, recording, or state write',()=>{
 const id=s=>s.match(/<iq:application id="([^"]+)"/)[1]
 assert.notEqual(id(manifest),id(product))
 assert.deepEqual([...manifest.matchAll(/uses-permission id="([^"]+)"/g)].map(x=>x[1]),['Communications','PersistedContent'])
 assert.equal((source.match(/makeWebRequest\(/g)??[]).length,1)
 assert.doesNotMatch(source,/Storage|Authorization|ActivityRecording|HTTP_REQUEST_METHOD_POST/)
})
test('touch and the select action launch only after separate confirmation on the newly painted Ready state',()=>{
 const t=setup()
 assert.equal(t.tap(10,100),false);assert.equal(t.tap(70,120),true)
 t.v.act()
 assert.equal(t.results.requests.length,1)
 assert.match(t.results.requests[0][0],/1c964b3e19d60ac08f1bebc9f2e8998dd09c63c3\/handgelenk\/nativwerk\/pilot\.fit$/)
 assert.equal(t.results.requests[0][1],null)
 t.load(200,new t.Iterator([new t.Workout()]))
 assert.equal(t.v.step,2)
 t.tap(70,120);assert.equal(t.results.launches,0)
 t.v.painted=2;t.v.act();assert.equal(t.results.launches,1)
 t.v.act();assert.equal(t.results.launches,1)
})
test('wrong response or multiple workouts fail closed; synchronous launch failure keeps the test ready',()=>{
 for(const result of ['wrong-type','wrong-name','more-than-one','network']){
  const t=setup();t.v.act()
  const items=result==='more-than-one'?[new t.Workout(),new t.Workout()]:[{getName:()=>({equals:()=>false})}]
  if(result==='wrong-name'){const bad=new t.Workout();bad.getName=()=>({equals:()=>false});items[0]=bad}
  t.load(result==='network'?503:200,result==='network'?null:new t.Iterator(items))
  assert.equal(t.v.step,0);assert.equal(t.v.workout,null);assert.equal(t.results.launches,0)
 }
 const t=setup({failExit:true});t.v.act();t.load(200,new t.Iterator([new t.Workout()]));t.v.painted=2;t.v.act()
 assert.equal(t.v.step,2);assert.equal(t.v.painted,-1);assert.match(t.v.info,/Startfeil/)
})
