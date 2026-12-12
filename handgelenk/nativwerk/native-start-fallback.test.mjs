import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
import {createNativeDownloadHandler} from './native-download.mjs'
import pilot from './pilot.json' with {type:'json'}
const s=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8')
const from=s.indexOf('        } else if(screen==13||screen==16){')
const to=s.indexOf('        } else if(screen==14){',from)
assert.ok(from>=0&&to>from)
const draw=new Function('v','screen','simple',`
 const dc={},G={COLOR_WHITE:1},dim=0,accent=2,now=0,e={};
 const calls=[];
 const log=kind=>(...args)=>calls.push({kind,args});
 const heading=log('heading'),boundedText=log('text'),button=log('button'),label=log('label');
 const meta=log('meta'),arrow=log('arrow'),titlePair=log('title'),pager=log('pager'),livePager=log('live');
 const hgMeasuredStrengthProfile=()=>false,hgSimpleProfile=()=>simple;
 const render=()=>{
 if(false){
 ${s.slice(from,to)}
 }
 };
 render();
 return calls;
`)
function frame({screen=13,busy=false,simple=false,hint=null}={}){
 const parts=[];parts.size=()=>parts.length
 const part={format:'Strength',mode:6,warm:false,items:[{name:'Bench'}]}
 parts.push(part)
 part.items.size=()=>part.items.length
 const v={bridge:{busy,nativeWorkoutHint:()=>hint,levelLabel:()=>'RX'},
  itemIndex:0,dosePage:0,program:{part:()=>part,partIndex:0,ex:0,plan:{title:'Bench',level:'rx',parts},detailLine:()=>'',detailPages:()=>1}}
 return draw(v,screen,simple)
}
const buttons=frame=>frame.filter(c=>c.kind==='button').map(c=>c.args.slice(5))
const visible=(frame,label)=>frame.some(c=>c.args.includes(label))
test('both preview layouts render native download wait and do not advertise an active Start',()=>{
 for(const simple of [false,true]){
  const during=frame({simple,busy:true,hint:'Hentar Garmin-økt'})
  assert.ok(visible(during,'Hentar Garmin-økt'))
  assert.deepEqual(buttons(during)[0],['Vent litt',false])
 }
})
test('when Garmin is unavailable, both layouts explain the fallback and keep ordinary Start',()=>{
 for(const simple of [false,true]){
  const failed=frame({simple,hint:'Bruk Start økt'})
  assert.ok(visible(failed,'Bruk Start økt'))
  assert.deepEqual(buttons(failed)[0],['Start økt',true])
  const normal=frame({simple})
  assert.ok(visible(normal,simple?'Strength':'RX'))
 }
})
test('live exercise overview still returns to Timer even if the bridge is busy',()=>{
 const live=frame({screen:16,busy:true,hint:'Bruk Start økt'})
 assert.deepEqual(buttons(live)[0],['Timer',true])
 assert.equal(visible(live,'Bruk Start økt'),false)
})
test('Bridge fallback is scoped to the current workout and download state',()=>{
 const bridge=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 const start=bridge.indexOf('    function nativeWorkoutHint(')
 const end=bridge.indexOf('    function nativeWorkoutEligible(',start)
 const hint=new Function('planId','status','busy','current','ready',`
  const nativeRequestedId={equals:x=>x==='bench'};
  const statusText=status;status={equals:x=>statusText===x,find:x=>statusText.indexOf(x)};

  const nativeResponseCurrent=()=>current,nativeWorkoutReady=()=>ready,nativeWorkoutEligible=()=>true;
  ${bridge.slice(start,end)}
  return nativeWorkoutHint({planId});
 `)
 assert.equal(hint('bench','Garmin: hentar styrke',true,true,false),'Hentar Garmin-økt')
 for(const reason of ['ikkje tilgjengeleg','økta passar ikkje','nettfeil']){
  assert.equal(hint('bench','Garmin: '+reason,false,true,false),'Bruk Start økt')
  assert.equal(hint('other','Garmin: '+reason,false,true,false),'Garmin styrke · meny')
  assert.equal(hint('bench','Garmin: '+reason,false,false,false),'Garmin styrke · meny')
 }
 assert.equal(hint('bench','Garmin: styrke klar',false,true,true),'Garmin klar · meny')
})


test('a stale strength download asks to update the library, not switch training mode',async()=>{
 const planId='a'.repeat(32),shadow='b'.repeat(32)
 const date='2026-12-04'
 const plan={planId,version:1,title:'Bench',format:'Strength',parts:[{format:'Strength',mode:6,warm:false,transition:0,items:[{id:pilot.steps[0].exerciseId,reps:5,sets:3,kg:20}]}]}
 let page=[plan],error=null
 const bridge={plans:async()=>{if(error)throw Object.assign(Error('fixture'),{status:error});return {plans:page}}}
 const get=createNativeDownloadHandler({bridge,enabled:true,clock:()=>Date.parse(date+'T12:00:00Z')})
 const request=()=>get(new Request('https://example.invalid/native-fit?planId='+planId+'&day='+date+'&level=rx&variant=common&offset=0&restSeconds=60',{headers:{Authorization:'Bearer '+'A'.repeat(43)}}))
 assert.equal((await request()).status,200)
 page=[{...plan,planId:shadow}]
 const old=await request()
 assert.equal(old.status,404);assert.equal((await old.arrayBuffer()).byteLength,0)
 const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 const hint=source.slice(source.indexOf('    function nativeWorkoutHint('),source.indexOf('    function nativeWorkoutEligible('))
 const done=source.slice(source.indexOf('    function nativeWorkoutDone('),source.indexOf('    function launchNativeWorkout('))
  .replace('code as L.Number,data as Null or L.Dictionary or L.String or Pc.Iterator) as Void','code,data)')
 const context=vm.createContext({
  nativeRequestedId:{equals:x=>x===planId},nativeResponseCurrent:()=>true,
  nativeWorkoutReady:()=>false,nativeWorkoutEligible:()=>true,
  Ui:{requestUpdate(){}},Pc:{Iterator:class {}},nativeWorkout:null,nativePlanId:null,busy:true,status:'',planId,shadow,
 })
 vm.runInContext('String.prototype.equals=function(x){return this==x};String.prototype.find=String.prototype.indexOf;'+hint+done,context)
 vm.runInContext('nativeWorkoutDone(404,null)',context)
 assert.equal(context.busy,false)
 assert.equal(context.nativePlanId,null)
 assert.equal(vm.runInContext('nativeWorkoutHint({planId})',context),'Hent økter på nytt')
 assert.equal(vm.runInContext('nativeWorkoutHint({planId:shadow})',context),'Garmin styrke · meny')
 assert.ok(visible(frame({hint:'Hent økter på nytt'}),'Hent økter på nytt'))
 for(const code of [409,422,503]){
  error=code===422?null:code
  page=[{...plan,format:'AMRAP'}]
  assert.equal((await request()).status,code)
  vm.runInContext('nativeWorkoutDone('+code+',null)',context)
  assert.equal(vm.runInContext('nativeWorkoutHint({planId})',context),'Bruk Start økt')
 }
 page=[plan];error=null
 assert.equal((await request()).status,200)
})
