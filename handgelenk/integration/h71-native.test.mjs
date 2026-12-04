import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const app=read('HandgelenkApp'),face=read('Zifferblatt');
const ctx=vm.createContext({Ui:{requestUpdate(){}},maxValue:Math.max,minValue:Math.min});
vm.runInContext('Array.prototype.size=function(){return this.length};String.prototype.equals=function(x){return this==x}',ctx);
function method(name){const from=app.indexOf('    function '+name+'('),begin=app.indexOf('{',from);assert.ok(from>=0,name);let depth=1,end=begin+1;while(depth){if(app[end]==='{')depth++;else if(app[end]==='}')depth--;end++;}const args=app.slice(app.indexOf('(',from)+1,app.indexOf(')',from));return vm.runInContext('(function('+args+'){with(this){'+app.slice(begin+1,end-1)+'}})',ctx);}
test('native view is never pushed over active, paused, preparing, transitioning or unsaved training',()=>{
 const eligible=method('nativeCommandEligible');
 const base={engine:{state:0,prep:false},sessionId:null,discarding:false,program:{active:false},fit:{needsSave:()=>false}};
 for(let screen=0;screen<=28;screen++)assert.equal(eligible.call({...base,screen}),[0,1,6,12,13,22,24,25,28].includes(screen));
 for(const override of [{engine:{state:1,prep:false}},{engine:{state:2,prep:false}},{engine:{state:3,prep:false}},{engine:{state:0,prep:true}},{sessionId:'pending'},{program:{active:true}},{discarding:true},{fit:{needsSave:()=>true}}])assert.equal(eligible.call({...base,screen:22,...override}),false);
 assert.match(app,/Ui\.pushView\(menu,new HgNativeCommandDelegate/);
 assert.match(app,/class HgNativeLibraryDelegate extends Ui\.Menu2InputDelegate/);
});
test('selection uses stable plan identity and rejects stale native menu selections',()=>{
 const select=method('nativeLibrarySelected');let chosen=[],updates=0;
 const v={screen:12,engine:{state:0,prep:false},program:{active:false},programIndex:0,bridge:{busy:false,count:()=>2,planAt:i=>vm.runInContext('('+JSON.stringify({planId:['idB','idA'][i]})+')',ctx),morePlans:false,refreshPlans(){updates++}},selectPlan(){chosen.push(this.programIndex)}};
 const call=x=>select.call(v,vm.runInContext(JSON.stringify(x),ctx));
 call('idA');assert.deepEqual(chosen,[1]);
 call('stale');assert.deepEqual(chosen,[1]);
 v.bridge.busy=true;call('idB');assert.deepEqual(chosen,[1]);
 v.bridge.busy=false;call('#refresh');assert.equal(updates,1);
 v.engine.state=1;call('idA');assert.deepEqual(chosen,[1]);
});
test('duration completed and For Time cap are different outcomes',()=>{
 const start=app.indexOf('function naturalFinishStatus('),end=app.indexOf('\n',start);
 const classify=vm.runInContext(app.slice(start,end)+';naturalFinishStatus',ctx);
 assert.deepEqual([0,1,2,3,4,5,6].map(classify),['completed','completed','completed','completed','time_cap','completed','completed']);
 assert.match(app,/if \(cue==4\) \{ var status=naturalFinishStatus\(engine\.mode\)/);
 assert.match(app,/program\.rounds=engine\.emomSets/);
 assert.match(face,/Setta ikkje logga/);
});

test('zero-set review requires a deliberate second save and never invents sets',()=>{
 const action=method('reviewSaveAction');let saved=0,opened=0,sets=0;
 const v={reviewReady:true,saveIntent:false,zeroSetPrompted:false,needsZeroSetReview:()=>sets===0,openReviewSets(){opened++},finishRecording(){saved++}};
 action.call(v);assert.equal(opened,1);assert.equal(saved,0);assert.equal(v.saveIntent,false);assert.equal(v.zeroSetPrompted,true);
 action.call(v);assert.equal(saved,1);assert.equal(v.reviewReady,false);
 action.call(v);assert.equal(saved,1);
 sets=3;Object.assign(v,{reviewReady:true,saveIntent:false,zeroSetPrompted:false});action.call(v);assert.equal(saved,2);assert.equal(opened,1);
 assert.match(app,/if\(screen==20\).*reviewSaveAction\(\)/);
 assert.match(face,/Lagre utan sett/);
});
