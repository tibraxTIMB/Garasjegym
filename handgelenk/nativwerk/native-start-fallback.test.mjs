import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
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
