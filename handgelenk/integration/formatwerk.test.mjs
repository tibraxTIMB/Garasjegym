import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const plan=read('Planwerk'),app=read('HandgelenkApp'),face=read('Zifferblatt');
function method(source,name,context={}){
 const from=source.indexOf('    function '+name+'(');assert.ok(from>=0,name);
 const begin=source.indexOf('{',from);let depth=1,end=begin+1;
 while(depth){assert.ok(end<source.length);if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}
 const args=source.slice(source.indexOf('(',from)+1,source.indexOf(')',from));
 const body=source.slice(begin+1,end-1).replaceAll('.size()','.length');
 return vm.runInNewContext('(function('+args+'){with(this){'+body+'}})',context);
}
test('AMRAP fixed repetitions use score; mixed units retain optional detail',()=>{
 const score=method(plan,'usesRoundScore');
 const base={warm:false,mode:0,items:[{reps:10},{reps:8}]};
 assert.equal(score.call({},base),true);
 for(const item of [{reps:null},{reps:10,calories:10},{reps:10,durationSeconds:20},{reps:10,distanceMeters:100},{reps:10,roundReps:[21,15,9]}]){
   assert.equal(score.call({},{...base,items:[item]}),false);
 }
 assert.equal(score.call({},{...base,warm:true}),false);
 assert.equal(score.call({},{...base,mode:6}),false);
 assert.match(plan,/!usesRoundScore\(p\)/);
 assert.match(plan,/p\["warm"\]\|\|usesRoundScore\(p\)/);
});
test('EMOM quick confirmation follows the current unambiguous movement, not stale selection',()=>{
 const quick=method(app,'scheduledEmomQuickIndex');
 const p={warm:false,items:[{reps:10},{reps:5},{reps:null}]};
 const v={program:{active:true,part:()=>p,totalSets:()=>0,ex:0,repsKnown:true},engine:{mode:1,state:1,prep:false},face:{plannedIndex:()=>1}};
 assert.equal(quick.call(v,1000),1);
 v.face.plannedIndex=()=>-1;assert.equal(quick.call(v,1000),-1);
 v.face.plannedIndex=()=>2;assert.equal(quick.call(v,1000),-1);
 v.engine.state=2;assert.equal(quick.call(v,1000),-1);
 assert.match(app,/if\(scheduled!=program.ex\)\{program.ex=scheduled;program.prefill\(\);\}/);
 assert.match(app,/if\(engine.mode==1\)\{openPlanSet\(\);return;\}/);
 assert.match(face,/scheduledEmomQuickIndex/);
});
test('score corrections are reflected on mirror and save still requires explicit consent',()=>{
 assert.match(app,/program.partRecorded\|\|screen==15\?program.rounds:engine.lapCount\(\)/);
 assert.match(app,/saveIntent=true;reviewReady=false;finishRecording\(\)/);
 assert.match(face,/AMRAP-resultat/);
 assert.match(face,/if\(e.mode==0\)\{return "Runde ferdig";\}/);
});

test('native strength hint is discoverable, but does not promise Garmin readiness',()=>{
 const hint=method(read('Bruecke'),'nativeWorkoutHint');
 const p={planId:'p'};
 let ready=false,eligible=true,current=true;
 const v={nativeRequestedId:null,busy:false,status:'',nativeResponseCurrent:()=>current,nativeWorkoutReady:()=>ready,nativeWorkoutEligible:()=>eligible};
 assert.equal(hint.call(v,p),'Garmin styrke · meny');
 eligible=false;assert.equal(hint.call(v,p),null);
 v.nativeRequestedId={equals:id=>id==='p'};v.status={equals:s=>s==='Garmin: hentar styrke',find:()=>0};v.busy=true;
 assert.equal(hint.call(v,p),'Hentar Garmin-økt');
 v.busy=false;ready=true;assert.equal(hint.call(v,p),'Garmin klar · meny');
 ready=false;assert.equal(hint.call(v,p),'Bruk vanleg start');
 current=false;assert.equal(hint.call(v,p),null);
 assert.equal(hint.call(v,null),null);
 assert.match(app,/if\(nativeCommandEligible\(\)&&bridge.nativeWorkoutEligible\(program.plan\)\)/);
});

test('EMOM quick confirmation cannot double-log a single-movement slot or log a rest slot',()=>{
 const state=method(app,'emomQuickState',{idiv:(a,b)=>Math.trunc(a/b)});
 const part={warm:false};
 const engine={mode:1,state:1,prep:false,every:60,elapsed:()=>65000,laps:[20,63],lapCount(){return this.laps.length}};
 const v={engine,program:{active:true,part:()=>part},face:{plannedRows:()=>[0]}};
 assert.equal(state.call(v,65000),2);
 engine.elapsed=()=>120000;assert.equal(state.call(v,120000),0);
 v.face.plannedRows=()=>[];assert.equal(state.call(v,120000),1);
 v.face.plannedRows=()=>[0,1];assert.equal(state.call(v,120000),0);
 engine.state=2;assert.equal(state.call(v,120000),0);
});
