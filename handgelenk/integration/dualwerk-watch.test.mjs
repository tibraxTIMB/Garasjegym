// Source-driven harness: runs actual Monkey C transport method bodies translated
// to JavaScript, not a Garmin emulator. Storage and network are injected faults.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8');
const names=['dualBegin','dualMarkInitial','dualClose','dualRestoreClose','dualRecoverClose','dualCloseDone','dualPublish','dualDone','dualSendAck','dualAckDone'];
function fixture(storage=new Map()){
 let tick=100000,throwNetwork=false,storageFault=false;const requests=[];
 const context=vm.createContext({App:{Properties:{getValue:()=>false},Storage:{setValue:(k,v)=>{if(storageFault)throw Error('storage');storage.set(k,structuredClone(v))},getValue:k=>storage.has(k)?vm.runInContext('('+JSON.stringify(storage.get(k))+')',context):null,deleteValue:k=>{if(storageFault)throw Error('storage');storage.delete(k)}}},Sys:{getTimer:()=>tick},C:{REQUEST_CONTENT_TYPE_JSON:'json',HTTP_REQUEST_METHOD_POST:1,HTTP_RESPONSE_CONTENT_TYPE_JSON:2,makeWebRequest:(url,body,options,callback)=>{if(throwNetwork)throw Error('network');requests.push({url,body:structuredClone(body),callback})}},L:{Dictionary:Object,String:String},tickDelta:(a,b)=>a-b,minValue:Math.min});
 vm.runInContext('String.prototype.equals=function(v){return this.toString()===v}',context);
 // Inject VM realm Dictionary/String so instanceof also works for parsed responses.
 vm.runInContext('L.Dictionary=Object;L.String=String',context);
 const x=vm.runInContext('({endpoint:"https://fixture.invalid",token:"test-token",deviceId:"watch-a",authDenied:false,busy:false,dualPending:null,dualAccepted:0,dualAttempt:null,dualBlocked:false,dualLast:-10000,dualClosing:null,dualCloseBlocked:false,dualFailures:0,dualMarkerReady:false,dualLastPhase:null,dualLastRounds:-1,dualLastSets:-1,dualControl:false,dualAcceptedSnapshot:null,dualRemote:null,dualRemoteAck:null,dualRemoteSent:0,validUrl(){return true},method(n){return this[n].bind(this)}})',context);
 for(const n of names){
  const at=src.indexOf('    function '+n+'('),begin=src.indexOf('{',at);let end=begin+1,depth=1;
  while(depth){if(src[end]==='{')depth++;else if(src[end]==='}')depth--;end++}
  const args=src.slice(at+'    function '.length+n.length+1,src.indexOf(')',at)).split(',').map(v=>v.trim().split(' ')[0]).join(',');
  const code=src.slice(begin+1,end-1).replace(/ as L\.Dictionary/g,'').replace(/"([^"]+)"=>/g,'"$1":').replace(/:method=>/g,'"method":').replace(/:headers=>/g,'"headers":').replace(/:responseType=>/g,'"responseType":').replace(/method\(:(\w+)\)/g,'method("$1")').replace(/([\w\[\]"\.]+) instanceof L\.String/g,'(typeof $1==="string"||$1 instanceof L.String)');
  x[n]=vm.runInContext('(function('+args+'){with(this){'+code+'}})',context);
 }
 const realm=v=>vm.runInContext('('+JSON.stringify(v)+')',context);
 const body=(state='running',seq=1)=>realm({attemptId:'1796370000-1',planId:'a'.repeat(32),snapshot:{state,seq,revision:seq,capturedAtEpoch:1796370000,partIndex:0,phaseKey:'0:1',elapsedMs:1000,displaySeconds:59,direction:'down',rounds:0,sets:0,pulse:142,allowed:[]}});
 const response=(r,code,data)=>r.callback(code,realm(data));
 return {x,body,response,storage,requests,advance:ms=>tick+=ms,networkError:v=>throwNetwork=v,storageError:v=>storageFault=v};
}
test('watch close supersedes an unacknowledged heartbeat and retries immutable receipt after reboot',()=>{
 const a=fixture();assert.equal(a.x.dualBegin('1796370000-1'),true);
 a.x.dualPublish(a.body());assert.equal(a.requests.length,1);a.x.dualClose(a.body('saved'));
 a.x.dualRecoverClose();assert.equal(a.requests.length,1); // one request in flight
 a.response(a.requests[0],503,{});a.advance(10000);a.x.dualRecoverClose();
 assert.equal(a.requests[1].body.action,'dualClose');assert.equal(a.requests[1].body.body.snapshot.state,'saved');
 const b=fixture(a.storage);b.x.dualRestoreClose();assert.equal(b.x.dualAttempt,'1796370000-1');b.x.dualRecoverClose();
 assert.deepEqual(b.requests[0].body,a.requests[1].body);
 b.response(b.requests[0],200,{closed:true,attemptId:'1796370000-1',deviceId:'wrong',planId:'a'.repeat(32)});
 assert.ok(b.storage.has('hgDualClose1'));b.advance(10000);b.x.dualRecoverClose();
 b.response(b.requests[1],200,{closed:true,attemptId:'1796370000-1',deviceId:'watch-a',planId:'a'.repeat(32)});
 assert.equal(b.x.dualAttempt,null);assert.ok(!b.storage.has('hgDualClose1'));
});
test('watch retries fresh initial only after definite stale rejection and never overwrites an unresolved receipt',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.x.dualPublish(a.body());
 a.response(a.requests[0],409,{error:'Initial snapshot stale'});assert.equal(a.x.dualPending,null);assert.equal(a.x.dualBlocked,false);
 a.advance(5000);a.x.dualPublish(a.body());assert.equal(a.requests.length,2);
 a.response(a.requests[1],503,{});assert.ok(a.x.dualPending);assert.equal(a.x.dualBegin('1796370001-2'),false);
 const stored=a.body('saved');a.x.dualClose(stored);const b=fixture(a.storage);b.x.deviceId='watch-b';b.x.dualRestoreClose();assert.equal(b.x.dualAttempt,null);
});
test('watch storage fault cannot falsely clear a terminal receipt',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.x.dualClose(a.body('discarded'));a.x.dualRecoverClose();
 a.storageError(true);a.response(a.requests[0],200,{closed:true,attemptId:'1796370000-1',deviceId:'watch-a',planId:'a'.repeat(32)});
 assert.ok(a.storage.has('hgDualClose1'));assert.ok(a.x.dualClosing);assert.equal(a.x.dualBegin('new'),false);
});

test('DU12 abrupt reboot after first publish restores interrupted mirror marker without claiming saved activity',()=>{
 const a=fixture();assert.equal(a.x.dualBegin('1796370000-1'),true);a.x.dualPublish(a.body());
 assert.equal(a.requests[0].body.action,'dualPublish');assert.equal(a.storage.get('hgDualClose1').body.snapshot.state,'interrupted');
 const b=fixture(a.storage);b.x.dualRestoreClose();b.x.dualRecoverClose();
 assert.equal(b.requests[0].body.action,'dualClose');assert.equal(b.requests[0].body.body.snapshot.state,'interrupted');
 assert.equal(b.requests[0].body.body.snapshot.pulse,null);
});
test('DU12 initial storage failure prevents publication, local workout unaffected; retry after backoff',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.storageError(true);a.x.dualPublish(a.body());
 assert.equal(a.requests.length,0);assert.equal(a.x.dualPending,null);assert.equal(a.x.dualFailures,1);
 a.storageError(false);a.advance(9999);a.x.dualPublish(a.body());assert.equal(a.requests.length,0);
 a.advance(1);a.x.dualPublish(a.body());assert.equal(a.requests.length,1);assert.ok(a.storage.has('hgDualClose1'));
});
test('DU12 synchronous network failures use backoff, not a tight retry loop',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.networkError(true);a.x.dualPublish(a.body());
 assert.equal(a.x.busy,false);assert.equal(a.x.dualFailures,1);assert.ok(a.x.dualPending);
 a.networkError(false);a.advance(5000);a.x.dualPublish(a.body());assert.equal(a.requests.length,0);
 a.advance(5000);a.x.dualPublish(a.body());assert.equal(a.requests.length,1);
});

test('active heartbeat is two seconds; pause or set change sends immediately; only one in flight',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.x.dualPublish(a.body());
 a.response(a.requests[0],200,{session:{deviceId:'watch-a',attemptId:'1796370000-1',planId:'a'.repeat(32),snapshot:{seq:1}}});
 a.advance(1999);a.x.dualPublish(a.body('running',2));assert.equal(a.requests.length,1)
 a.advance(1);a.x.dualPublish(a.body('running',2));assert.equal(a.requests.length,2)
 const paused=a.body('paused',3);paused.snapshot.phaseKey='0:pause'
 a.x.dualPublish(paused);assert.equal(a.requests.length,2)
 a.response(a.requests[1],200,{session:{deviceId:'watch-a',attemptId:'1796370000-1',planId:'a'.repeat(32),snapshot:{seq:2}}})
 a.x.dualPublish(paused);assert.equal(a.requests.length,3)
})

test('remote delivery is opt-in, ack is immediate and receipt loss retries only the same ack',()=>{
 const a=fixture();a.x.dualBegin('1796370000-1');a.x.dualPublish(a.body());
 const response={session:{deviceId:'watch-a',attemptId:'1796370000-1',planId:'a'.repeat(32),snapshot:{seq:1},delivery:{id:'cmd',action:'pause',revision:1,validForMs:4000}}};
 a.response(a.requests[0],200,response);assert.equal(a.x.dualRemote,null)
 a.x.dualControl=true;a.advance(2000);a.x.dualPublish(a.body('running',2));response.session.snapshot.seq=2;a.response(a.requests[1],200,response);assert.equal(a.x.dualRemote.id,'cmd')
 a.x.dualRemote=null;const ack=a.body('paused',3);ack.commandId='cmd';ack.outcome='applied';a.x.dualRemoteAck=ack;a.x.dualSendAck();assert.equal(a.requests[2].body.action,'dualAck');
 a.response(a.requests[2],503,{});a.x.dualPublish(a.body('paused',3));assert.equal(a.requests.length,3)
 a.advance(4000);a.x.dualSendAck();assert.deepEqual(a.requests[3].body,a.requests[2].body)
 a.response(a.requests[3],200,{session:{deviceId:'watch-a',attemptId:'1796370000-1',planId:'a'.repeat(32),snapshot:{seq:3},command:{id:'cmd',status:'applied'}}});assert.equal(a.x.dualRemoteAck,null);assert.equal(a.x.dualAccepted,3)
})

// Scope is intentionally AMRAP rounds, not strength sets or guided Fran reps.
test('remote round confirmation uses the existing debounced watch lap action and acknowledges only an increment',()=>{
 const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
 const apply=app.slice(app.indexOf('    function dualApplyRemote('),app.indexOf('    // Display snapshots never write a separate result.'))
 assert.match(app,/engine\.mode==0&&!part\["warm"\]&&engine\.lapCount\(\)<120\)\{allowed\.add\("register"\)/)
 assert.match(app,/dualSameActions\(prev\["allowed"\],allowed\)/)
 assert.match(apply,/dualHasAction\(snap\["allowed"\],action\)/)
 assert.match(apply,/action\.equals\("register"\)\)\{var before=engine\.lapCount\(\);back\(\);if\(engine\.lapCount\(\)==before\+1\)/)
 assert.match(app,/tickDelta\(now,lastLap\)<2000/)
 assert.match(app,/if\(after!=null\)\{after\["commandId"\]=c\["id"\];after\["outcome"\]=outcome/)
})

test('common finish and next actions use the same local part engine; no early automatic completed score',()=>{
 const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
 assert.match(app,/allowed\.add\("pause"\);allowed\.add\("finish"\)/)
 assert.match(app,/screen==14&&transitionUntil<=0&&!program\.lastPart\(\)\)\{allowed\.add\("next"\)/)
 assert.match(app,/action\.equals\("next"\)\)\{var beforePart=program\.partIndex;startNextPart\(\);if\(program\.partIndex==beforePart\+1&&engine\.prep\)/)
 assert.match(app,/action\.equals\("finish"\)\)\{endPart\("incomplete"\);if\(engine\.state==3\)/)
 assert.match(app,/if\(screen!=14\|\|transitionUntil>0\|\|!program\.active\|\|program\.lastPart\(\)\)\{return;\}/)
})

test('remote set registration uses explicit performed values, verifies exercise and uses existing local confirmation',()=>{
 const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
 assert.match(app,/setStartEpoch!=null\|\|engine.state!=1/)
 assert.match(app,/ix=face.plannedIndex\(p,engine,now\)/)
 assert.match(app,/!program.part\(\)\["items"\]\[ix\]\["key"\].equals\(key\)/)
 assert.match(app,/program.reps=reps;program.repsKnown=true;program.kgQuarter=quarter;program.doseEdited=true;/)
 assert.match(app,/confirmPlanSet\(\);\s*if\(program.totalSets\(\)!=before\+1\)\{program.cancelEdit\(\);return false;\}/)
 assert.match(app,/phaseKey=phaseKey\+":set"\+ix.toString\(\)/)
})

test('legacy read-only wire is unchanged when a performed-set target is not advertised',()=>{
 const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
 assert.match(app,/if\(setTarget!=null\)\{snapshot\["setTarget"\]=setTarget;\}/)
 assert.doesNotMatch(app,/"setTarget"=>setTarget/)
})
