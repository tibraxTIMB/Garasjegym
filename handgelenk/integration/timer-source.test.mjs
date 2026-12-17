import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const raw=source.slice(source.indexOf('class Uhrwerk {'),source.indexOf('\nclass HandgelenkView'));
const js=raw.replace(/^    var /gm,'    ').replace(/^    function /gm,'    ').replace(/\b([a-zA-Z_]\w*)\s*\(/g,(m)=>m);
// Translate only the actual class's lexical implicit member references, preserving methods and local vars.
// Class fields and method references in Monkey C are implicit self; JS needs this.
const members=[...raw.matchAll(/^    var (\w+)/gm),...raw.matchAll(/^    function (\w+)/gm)].map(m=>m[1]);
const translated=js.split('\n').map(line=>{
 if(/^    (\w+)\s*(=|\()/.test(line)){const m=line.match(/^    (\w+)\s*(=|\()/);const head=line.slice(0,m.index+m[0].length);const tail=line.slice(head.length);return head+qualify(tail);}
 return qualify(line);
}).join('\n');
function qualify(line){
 return line.replace(/(?<![.\w])([A-Za-z_]\w*)\b/g,(word)=>members.includes(word)?'this.'+word:word);
}
const context=vm.createContext({minValue:Math.min,maxValue:Math.max,idiv: (a,b)=>Math.trunc(a/b),tickDelta:(a,b)=>a-b});
vm.runInContext('Array.prototype.add=function(v){this.push(v)};Array.prototype.size=function(){return this.length};'+translated+';globalThis.Uhrwerk=Uhrwerk;',context);
const U=context.Uhrwerk;
test('10000 actual timer-source sequences: preparation, pause, resume, laps, undo, cap and final rest',()=>{
 for(let i=0;i<10000;i++){
  const t=new U();t.initialize();t.mode=i%7;t.minutes=1+i%7;t.every=15+i%12*15;t.emomSets=1+i%8;t.work=5+i%30;t.rest=i%15;t.slots=2+i%8;t.finalRest=i%2===0;
  const cap=t.limit();let now=10000+i*17;
  t.start(now);assert.equal(t.state,0);assert.equal(t.tick(now+2999),0);assert.equal(t.tick(now+3000),1);
  now+=3000;assert.equal(t.elapsed(now),0);
  const advance=Math.min(3000,cap?cap-1:3000);now+=advance;assert.equal(t.elapsed(now),advance);
  if(advance>=2000){assert.equal(t.registerLap(now),true);assert.equal(t.registerLap(now+1),false);}
  t.toggle(now);assert.equal(t.state,2);assert.equal(t.elapsed(now+15000),advance);
  if(t.lapCount()){assert.equal(t.undoLap(),true);assert.equal(t.lapCount(),0);}
  now+=15000;t.toggle(now);assert.equal(t.state,1);assert.equal(t.elapsed(now),advance);
  if(cap){now+=cap-advance+500;assert.equal(t.tick(now),4);assert.equal(t.elapsed(now),cap);assert.equal(t.displaySeconds(now),0);}
  else{now+=20000;t.finish(now);assert.equal(t.elapsed(now),advance+20000);}
  assert.equal(t.state,3);assert.equal(t.registerLap(now+3000),false);assert.equal(t.tick(now+5000),0);
  t.reset();assert.equal(t.state,0);assert.equal(t.lapCount(),0);
 }
});
test('explicit interval final rest, exact EMOM and preparation cancel',()=>{
 const t=new U();t.mode=2;t.work=20;t.rest=10;t.slots=8;t.finalRest=false;assert.equal(t.limit(),230000);t.finalRest=true;assert.equal(t.limit(),240000);
 t.mode=1;t.every=75;t.emomSets=3;assert.equal(t.limit(),225000);t.start(10000);t.toggle(11000);assert.equal(t.tick(15000),0);
});

test('SPARWERK actual view cadence is idle 1 Hz, fast only during preparation or non-Eco workout',()=>{
 const at=source.indexOf('function refreshCadence(){'),end=source.indexOf('function updateRefreshCadence()',at)
 const method=source.slice(at,end).replace('function refreshCadence(){','function cadence(engine,prefs){')
 const cadence=vm.runInContext('('+method.trim()+')',context)
 for(const state of [0,2,3])for(const eco of [true,false])assert.equal(cadence({state,prep:false},{eco}),1000)
 for(const eco of [true,false])assert.equal(cadence({state:0,prep:true},{eco}),200)
 assert.equal(cadence({state:1,prep:false},{eco:false}),200)
 assert.equal(cadence({state:1,prep:false},{eco:true}),1000)
 assert.match(source,/onHide\(\).*refreshVisible=false;refreshPeriod=0;refreshTimer.stop\(\)/)
 assert.match(source,/if\(discarding\|\|!refreshVisible\)\{return;\}/)
 assert.match(source,/onExit\(\)\s*\{\s*refreshVisible=false;refreshPeriod=0;refreshTimer.stop\(\)/)
})
test('SPARWERK ordinary idle polling slows; active pairing and durable result sync stay available',()=>{
 const bridge=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8')
 assert.match(bridge,/designFailures==0\?120:minValue\(900,120\*\(designFailures\+1\)\)/)
 assert.match(bridge,/function shouldRefresh\(\)\{\s*if\(token==null\)\{return false;\}/)
 assert.match(bridge,/return elapsed>=300\|\|\(staleDay&&firstForDay&&elapsed>=30\)/)
 assert.match(bridge,/Time.now\(\).value\(\)-lastPairPoll>=5/)
 assert.match(bridge,/gap=snap\["state"\].equals\("running"\)\|\|dualControl==true\?2000:5000/)
 assert.match(source,/screen==22\|\|screen==28\)&&engine.state==0/)
 assert.match(source,/bridge.sendPending\(journal\)/)
})
