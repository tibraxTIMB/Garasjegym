import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const app=read('HandgelenkApp'),face=read('Zifferblatt');
let simple=false,touchFirst=false;
const ctx=vm.createContext({Ui:{requestUpdate(){}},maxValue:Math.max,minValue:Math.min,hgSimpleProfile:()=>simple,hgTouchFirst:()=>touchFirst});
vm.runInContext('Array.prototype.size=function(){return this.length};Array.prototype.add=function(v){this.push(v)};String.prototype.equals=function(x){return this==x}',ctx);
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

test('save is one explicit action, never a forced set editor, even without measured sets',()=>{
 const action=method('reviewSaveAction');
 for(const missing of [true,false]){
  let saved=0;
  const v={reviewReady:true,saveIntent:false,needsZeroSetReview:()=>missing,openReviewSets(){throw Error('unexpected editor')},finishRecording(){saved++}};
  action.call(v);assert.equal(saved,1);assert.equal(v.saveIntent,true);assert.equal(v.reviewReady,false);
  action.call(v);assert.equal(saved,1);
 }
 assert.match(app,/if\(screen==20\).*reviewSaveAction\(\)/);
 assert.match(face,/Lagre utan sett/);
});


test('Single GG start for every loaded format; optional mirror follows preference',()=>{
 const fn=method('simplePlanStart');let starts=0,mirror=false;const v={screen:13,dualChoice:null,engine:{state:0,prep:false},program:{active:false,plan:{}},journal:{canStart:()=>true},bridge:{busy:false,token:'t',authDenied:false,validUrl:()=>true,dualEnabled:()=>mirror},startPreview(){starts++}};
 for(const format of ['Strength','AMRAP','EMOM','Composite']){v.program.plan={format};fn.call(v);assert.equal(v.dualChoice,false)}
 assert.equal(starts,4);mirror=true;fn.call(v);assert.equal(v.dualChoice,true);assert.equal(starts,5);v.bridge.busy=true;fn.call(v);assert.equal(starts,5);v.bridge.busy=false;v.program.active=true;fn.call(v);assert.equal(starts,5);v.program.active=false;v.program.plan=null;fn.call(v);assert.equal(starts,5);v.program.plan={format:'Strength'};v.bridge.token=null;fn.call(v);assert.equal(v.dualChoice,false);assert.equal(starts,6);v.bridge.token='t';v.bridge.authDenied=true;fn.call(v);assert.equal(v.dualChoice,false);assert.equal(starts,7);v.bridge.authDenied=false;v.journal.canStart=()=>false;fn.call(v);assert.equal(starts,7);
});
test('AMRAP and other measured outcomes never require a set editor before saving',()=>{
 const needs=method('needsZeroSetReview');
 for(const measured of [true,false])assert.equal(needs.call({canReviewSets:()=>true,program:{hasMeasured:()=>measured}}),!measured);
 assert.equal(needs.call({canReviewSets:()=>false}),false);
});


test('Fenix and Venu share one start action and the same small home menu',()=>{
 const start=method('choosePlanStart'),menu=method('commandOptions');
 let starts=0;
 const v={screen:13,engine:{state:0,prep:false},program:{active:false},simplePlanStart(){starts++}};
 try{
  for(const profile of [[false,false],[true,true]]){[simple,touchFirst]=profile;start.call(v);assert.deepEqual(Array.from(menu.call({screen:22,engine:{prep:false},discarding:false,journal:{pendingCount:()=>0}})),['Tilbake','Hent økter','Tildelte økter','WOD-bibliotek','Fri trening','Treningslogg','Klokka mi','Innstillingar'])}
  assert.equal(starts,2);
  const connection={screen:24,engine:{prep:false},discarding:false,bridge:{token:null,dualEnabled:()=>false},journal:{pendingCount:()=>0}};
  assert.deepEqual(Array.from(menu.call(connection)),['Tilbake','Kople til GG','Hent økter']);
  connection.bridge.token='fixture-token';
  assert.deepEqual(Array.from(menu.call(connection)),['Tilbake','Sjekk kontakt','Hent økter','Mobilvising på']);
  connection.journal.pendingCount=()=>1;
  assert.deepEqual(Array.from(menu.call(connection)),['Tilbake','Sjekk kontakt','Hent økter','Send resultat','Mobilvising på']);
  connection.bridge.dualEnabled=()=>true;
  assert.ok(menu.call(connection).includes('Mobilvising av'));
 }finally{simple=false;touchFirst=false}
});

test('data pages honour the selected profile while preserving timer and format-relevant controls',()=>{
 const pages=method('dataPages'),profileMethod=method('dataPageProfile');
 const local=vm.runInContext('[16,11,3,26,27]',ctx);
 for(const profile of ['local','focus','performance','complete'])for(const active of [false,true])for(const mode of [0,1,2,3,4,5,6]){
  const v={program:{active},engine:{mode},prefs:{pageOrder:local},bridge:{designValue:(key,fallback)=>key==='pageProfile'?profile:fallback}};
  v.dataPageProfile=profileMethod.bind(v);
  const order=profile==='focus'?[16,26]:profile==='performance'?[16,11,26]:[16,11,3,26,27];
  const expected=[2,...order.filter(id=>(active||![16,27].includes(id))&&(id!==3||[0,1,4,6].includes(mode)))];
  assert.deepEqual(Array.from(pages.call(v)),expected,[profile,active,mode].join('/'));
 }
 const v={program:{active:true},engine:{mode:6},prefs:{pageOrder:vm.runInContext('[27,-11,16,-3,26]',ctx)},bridge:{designValue:(key,fallback)=>fallback}};
 v.dataPageProfile=profileMethod.bind(v);
 assert.deepEqual(Array.from(pages.call(v)),[2,27,16,26]);
});


test('idle strength preview exposes existing Garmin download and launch actions, never while active',()=>{
 const menu=method('commandOptions'),plan={format:'Strength',planId:'test'};
 let ready=false,eligible=true;
 const v={screen:13,discarding:false,engine:{state:0,prep:false},program:{plan,active:false},sessionId:null,fit:{needsSave:()=>false},nativeCommandEligible(){return this.engine.state===0&&!this.program.active&&this.sessionId===null},bridge:{nativeWorkoutEligible:p=>p===plan&&eligible,nativeWorkoutReady:p=>p===plan&&ready}};
 assert.ok(menu.call(v).includes('Garmin: hent (60s kvile)'));assert.ok(!menu.call(v).includes('Garmin: start styrke'));
 ready=true;assert.ok(menu.call(v).includes('Garmin: start styrke'));assert.ok(!menu.call(v).includes('Garmin: hent (60s kvile)'));
 eligible=false;assert.ok(!Array.from(menu.call(v)).some(s=>s.startsWith('Garmin:')));
 eligible=true;v.program.active=true;assert.ok(!Array.from(menu.call(v)).some(s=>s.startsWith('Garmin:')));
 v.program.active=false;v.sessionId='pending';assert.ok(!Array.from(menu.call(v)).some(s=>s.startsWith('Garmin:')));
});

test('native handoff eligibility is conservative, shape matched to server; no mapping guesses',()=>{
 const bridge=read('Bruecke'),from=bridge.indexOf('    function nativeStrengthShape('),end=bridge.indexOf('    function nativeWorkoutHint(',from);
 assert.ok(from>=0&&end>from);
 const source=bridge.slice(from,end);
 const context=vm.createContext({L:{Dictionary:Object,Array:Array,String:String,Number:Number,Float:Number,Double:Number,Long:Number}});
 // Match Monkey C primitive type checks, rather than JS boxed-primitive semantics.
 const code=source.replace(/([\w]+(?:\["[^"]+"\])?) instanceof L\.Number/g,'Number.isInteger($1)').replace(/([\w]+(?:\["[^"]+"\])?) instanceof L\.(?:Float|Double|Long)/g,'(typeof $1==="number")').replace(/([\w]+(?:\["[^"]+"\])?) instanceof L\.String/g,'(typeof $1==="string")').replace(/([\w]+(?:\["[^"]+"\])?) instanceof L\.Dictionary/g,'($1!==null&&typeof $1==="object"&&!Array.isArray($1))').replace(/([\w]+(?:\["[^"]+"\])?) instanceof L\.Array/g,'Array.isArray($1)').replaceAll('.length()','.length').replaceAll('.size()','.length');
 vm.runInContext('String.prototype.equals=function(x){return this==x};'+code,context);
 const plan={version:1,format:'Strength',parts:[{format:'Strength',mode:6,warm:false,transition:0,items:[{id:'fixture',sets:3,reps:5,kg:22.5,slot:''}]}]};
 const check=x=>vm.runInContext('nativeStrengthShape('+JSON.stringify(x)+')',context);
 assert.equal(check(plan),true);
 for(const patch of [{kg:null},{kg:454},{sets:21},{reps:0},{slot:'1'},{roundReps:[5,4]},{durationSeconds:30},{distanceMeters:500},{calories:10}]){
  const p=structuredClone(plan);Object.assign(p.parts[0].items[0],patch);assert.equal(check(p),false,JSON.stringify(patch));
 }
 assert.equal(check({...plan,parts:[...plan.parts,...plan.parts]}),false);
 assert.equal(check({...plan,engine:{participation:'partner'}}),false);
 assert.equal(check({...plan,format:'EMOM'}),false);
 assert.match(bridge,/if\(!nativeStrengthShape\(p\)\)\{return false;\}/);
});

test('final status refers only to the current durable activity acknowledgement',()=>{
 const status=method('savedResultStatus');
 const row=(id,s,ack)=>vm.runInContext('('+JSON.stringify({id,syncState:s,ggLogId:ack})+')',ctx);
 const current=state=>({storageOk:true,sessionId:'current',journal:{count:()=>2,readAt:i=>i===0?row('older','synced','other'):state}});
 assert.equal(status.call(current(row('current','pending',null))),'GG ventar på synk');
 assert.equal(status.call(current(row('current','local',null))),'Berre lokal GG-logg');
 assert.equal(status.call(current(row('current','synced','gg-id'))),'GG lagra');
 assert.equal(status.call(current(row('different','synced','gg-id'))),'Ikkje ferdig lagra');
});

test('H79: stored pairing remains distinct from transport and server authentication',()=>{
 const bridge=read('Bruecke');
 const start=bridge.indexOf('    function authLabel(){'),end=bridge.indexOf('    function checkAuth(){',start);
 const label=vm.runInContext('(function(){with(this){'+bridge.slice(bridge.indexOf('{',start)+1,end).trim().slice(0,-1)+'}})',ctx);
 const state={authStorageFault:false,validUrl:()=>true,authDenied:false,authFresh:()=>false,token:'fixture',pairSecret:null,networkAvailable:()=>false};
 assert.equal(label.call(state),'Para · utan nett');
 state.networkAvailable=()=>true;assert.equal(label.call(state),'Para · ikkje verifisert');
 state.authFresh=()=>true;assert.equal(label.call(state),'GG verifisert');
 state.authDenied=true;assert.equal(label.call(state),'GG tilgang avvist');
 state.authStorageFault=true;assert.equal(label.call(state),'Paring kan ikkje lesast');
 state.authStorageFault=false;state.authDenied=false;state.authFresh=()=>false;state.token=null;
 assert.equal(label.call(state),'GG ikkje para');state.pairSecret='pending';assert.equal(label.call(state),'Paring ventar');
});
test('H79: storage read failure cannot trigger a replacement pairing request',()=>{
 const bridge=read('Bruecke');
 const start=bridge.indexOf('    function restoreAuthStorage(){'),end=bridge.indexOf('    function initialize(){',start);
 const body=bridge.slice(bridge.indexOf('{',start)+1,end).trim().slice(0,-1)
  .replace('auth instanceof L.Dictionary','(auth!==null&&typeof auth==="object")')
  .replace(/(auth\["[^"]+"\]) instanceof L\.String/g,'(typeof $1==="string")').replaceAll('.length()','.length');
 const restore=vm.runInContext('(function(){with(this){'+body+'}})',ctx);
 let record={url:'https://example.test',token:'fixture-token',deviceId:'fixture-device'},fail=true;
 const state={App:{Storage:{getValue(){if(fail)throw Error('temporary');return record;}}},endpoint:record.url,token:null,deviceId:null,authStorageFault:false,status:''};
 assert.equal(restore.call(state),false);assert.equal(state.authStorageFault,true);assert.equal(state.token,null);
 fail=false;assert.equal(restore.call(state),true);assert.equal(state.authStorageFault,false);assert.equal(state.token,'fixture-token');assert.equal(state.deviceId,'fixture-device');
 state.token=null;state.deviceId=null;state.endpoint='https://other.test';assert.equal(restore.call(state),true);assert.equal(state.token,null);
 assert.match(bridge,/if\(token==null&&authStorageFault\)\{\s*if\(!restoreAuthStorage\(\)\)\{Ui.requestUpdate\(\);return;\}/);
});
