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
