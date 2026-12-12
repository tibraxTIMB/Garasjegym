import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
const slice=(from,to)=>source.slice(source.indexOf('    function '+from),source.indexOf('    function '+to))
class Workout {
  constructor(name){this.name=name}
  getName(){return {equals:(other)=>this.name===other}}
}
class Iterator {
  constructor(...items){this.items=items}
  next(){return this.items.shift()??null}
}
const Pc={Workout,Iterator}
const run=new Function('Pc','Ui','code','data','current',`
  let busy=true,nativeWorkout='old',nativePlanId='old',nativeRequestedId='0123456789abcdef0123456789abcdef',status='old';
  const nativeResponseCurrent=()=>current;
  ${slice('nativeWorkoutDone(', 'launchNativeWorkout(')
    .replace(/function nativeWorkoutDone\(.*\) as Void\{/, 'function nativeWorkoutDone(code,data){')}
  nativeWorkoutDone(code,data);
  return {busy,nativeWorkout,nativePlanId,status};
`)
const expected=new Workout('GG 0123456789ab')
const state=(code,data,current=true)=>{
  let updates=0
  const result=run(Pc,{requestUpdate:()=>updates++},code,data,current)
  assert.equal(updates,1)
  assert.equal(result.busy,false)
  return result
}
test('one matching strength workout enables the Garmin handoff',()=>{
  const r=state(200,new Iterator(expected))
  assert.equal(r.nativeWorkout,expected)
  assert.equal(r.nativePlanId,'0123456789abcdef0123456789abcdef')
  assert.equal(r.status,'Garmin: styrke klar')
})
test('multiple items cannot arm Garmin even if the first has the right name',()=>{
  for(const tail of [expected,new Workout('Other'),{}]){
    const r=state(200,new Iterator(expected,tail))
    assert.equal(r.nativeWorkout,null)
    assert.equal(r.nativePlanId,null)
    assert.equal(r.status,'Garmin: feil innhald')
  }
})
test('bad, obsolete and unavailable responses do not arm Garmin',()=>{
  for(const [code,data,current] of [
    [200,new Iterator(),true],[200,new Iterator(new Workout('Wrong')),true],
    [200,new Iterator(expected),false],[200,null,true],[422,null,true],[503,null,true]
  ]){
    const r=state(code,data,current)
    assert.equal(r.nativeWorkout,null)
    assert.equal(r.nativePlanId,null)
  }
})
