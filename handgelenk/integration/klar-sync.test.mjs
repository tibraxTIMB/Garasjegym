import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const app=read('HandgelenkApp'),bridge=read('Bruecke'),face=read('Zifferblatt');
function method(source,name){
 const from=source.indexOf('    function '+name+'('),begin=source.indexOf('{',from);
 assert.ok(from>=0,name);
 let depth=1,end=begin+1;while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}
 return '(function('+source.slice(source.indexOf('(',from)+1,source.indexOf(')',from))+'){with(this){'+source.slice(begin+1,end-1)+'}})';
}
const ctx=vm.createContext({Ui:{requestUpdate(){}}});
vm.runInContext('String.prototype.equals=function(s){return this==s};Number.prototype.toString=Number.prototype.toString;',ctx);
const manual=vm.runInContext(method(bridge,'sendPendingManual'),ctx);
const label=vm.runInContext(method(bridge,'operationLabel').replaceAll('.size()','.length'),ctx);
test('manual result send gives explicit blocked/no-results feedback without a write',()=>{
 for(const [patch,count,matching,expected] of [
  [{token:null},1,true,'Kople til GG først'],
  [{},0,false,'Ingen resultat å senda'],
  [{},1,false,'Ingen resultat for denne koplinga'],
  [{saveGate:false},1,true,'GG lagring er sperra']
 ]){
  let sends=0,auth=0;
  const b={busy:false,token:'test',validUrl:()=>true,deviceId:'test',authDenied:false,saveGate:true,status:'',sendPending(){sends++},checkAuth(){auth++;return true},...patch};
  manual.call(b,{pendingCount:()=>count,pending:()=>matching?{}:null});
  assert.equal(b.status,expected);assert.equal(sends,0);assert.equal(auth,0);
 }
});
test('manual result send checks unknown permission; only sends matching pending data with known allowed gate',()=>{
 let sends=0,auth=0;
 const b={busy:false,token:'test',validUrl:()=>true,deviceId:'test',authDenied:false,saveGate:null,manualJournal:null,manualDrain:false,status:'',sendPending(){sends++},checkAuth(){auth++;return true}};
 const j={pendingCount:()=>1,pending:()=>({})};
 manual.call(b,j);assert.equal(auth,1);assert.equal(sends,0);assert.equal(b.manualJournal,j);
 b.saveGate=true;manual.call(b,j);assert.equal(sends,1);assert.equal(b.manualDrain,true);
 b.busy=true;manual.call(b,j);assert.equal(sends,1);
});
test('labels distinguish active requests and acknowledged results from fetch completion',()=>{
 for(const [action,expected] of [['plans','Hentar økter…'],['save','Sender resultat…'],['status','Sjekkar kontakt…']]){
  const b=vm.runInContext('({busy:true,requestAction:'+JSON.stringify(action)+',status:""})',ctx);
  assert.equal(label.call(b),expected);
 }
 const b=vm.runInContext('({busy:false,requestAction:"save",status:"GG LAGRA",plans:[1,2]})',ctx);
 assert.equal(label.call(b),'Resultat stadfesta');
 b.status='GG plan lagra';assert.equal(label.call(b),'2 økter henta');
});
test('connection render and touch share targets; result send is manual, durable receipt remains authoritative',()=>{
 assert.match(app,/function hgConnectionRect\(row\)/);
 assert.match(app,/var row=hgConnectionHit\(x,y\)/);
 assert.match(face,/var target=hgConnectionRect\(k\);button\(dc,target\[0\],target\[1\],target\[2\],target\[3\]/);
 assert.match(app,/bridge\.sendPendingManual\(journal\)/);
 assert.match(bridge,/pendingJournal\.ack\(pendingId,r\["logId"\],deviceId\)/);
 assert.match(app,/r\["syncState"\]\.equals\("synced"\)&&r\["ggLogId"\]!=null/);
});

test('queued manual sync continues only after an authenticated receipt and an explicitly open save gate',()=>{
 assert.match(bridge,/var queued=manualJournal;manualJournal=null/);
 assert.match(bridge,/queued!=null&&code==200&&authFresh\(\)/);
 assert.match(bridge,/if\(saveGate==true\)\{sendPendingManual\(queued\);return;\}/);
});

test('retry delay remains bounded and queue draining requires a verified receipt',()=>{
 const retry=vm.runInNewContext(method(bridge,'retryWait'),{minValue:Math.min,maxValue:Math.max});
 assert.deepEqual([0,1,2,5,10,20].map(saveFailures=>retry.call({saveFailures})),[30,30,60,150,300,300]);
 assert.match(bridge,/if\(!manualDrain&&saveFailures>0&&age>=0&&age<retryWait\(\)\)/);
 assert.match(bridge,/if\(acknowledged&&manualDrain&&queue!=null&&saveGate==true&&queue.pending\(deviceId\)!=null\)\{sendPending\(queue\);return;\}/);
 assert.match(bridge,/noteSaveFailure\(\)\{saveFailures=minValue\(10,saveFailures\+1\);saveFailedAt=Time.now\(\).value\(\);manualDrain=false;\}/);
});
test('all connection targets fit round screens and every pixel selects at most one action',()=>{
 const geometry=app.slice(app.indexOf('function hgRect(id)'),app.indexOf('class Uhrwerk {'));
 const {hgConnectionRect,hgConnectionHit,hgEditorContains}=vm.runInNewContext(geometry+';({hgConnectionRect,hgConnectionHit,hgEditorContains})');
 const targets=[0,1,2,3].map(i=>Array.from(hgConnectionRect(i)));
 for(const [x,y,w,h] of targets){assert.ok(h*1.5>=45);for(const a of [x,x+w])for(const b of [y,y+h])assert.ok(Math.hypot(a-130,b-130)<=127.5);}
 for(let y=0;y<260;y++)for(let x=0;x<260;x++){
  const hits=targets.map((r,i)=>hgEditorContains(r,x,y)?i:-1).filter(i=>i>=0);
  assert.ok(hits.length<=1);assert.equal(hgConnectionHit(x,y),hits[0]??-1);
 }
});
test('time-only station and row actions cannot manufacture measured set rows',()=>{
 const plan=read('Planwerk');
 assert.match(app,/if\(metricOnlySlot\(now\)\)\{if\(engine.registerLap\(now\)\)\{fit.lap\(\);checkpoint\(\)/);
 assert.match(app,/program.part\(\)\["warm"\]\|\|program.totalSets\(\)>=60\|\|metricOnlySlot\(Sys.getTimer\(\)\)/);
 assert.match(plan,/!canReviewMovement\(p,item\)\|\|item\["maxReps"\]==true&&count!=1/);
 assert.match(plan,/if\(item\["maxReps"\]==true\)\{reps=1;repsKnown=false;doseEdited=false;\}/);
 assert.match(face,/v.metricOnlySlot\(now\)\)\{return "Mellomtid";\}/);
});


test('journal acknowledgement cannot change another pairing, a local-only entry or an already acknowledged identity',()=>{
 const rows=new Map();let writes=0,glance=0;
 const c=vm.createContext({L:{String},App:{Storage:{getValue:key=>rows.has(key)?structuredClone(rows.get(key)):null,setValue:(key,row)=>{writes++;rows.set(key,structuredClone(row))}}}});
 vm.runInContext('L.String=String;String.prototype.equals=function(v){return typeof v==="string"&&String(this)===v};',c);
 // Only bridge Monkey C's cast, string type and length syntax for the actual method.
 const ack=vm.runInContext(method(read('Akta'),'ack').replaceAll(' as L.Dictionary','').replace(/!\((\w+) instanceof L.String\)/g,'typeof $1!=="string"').replaceAll('.length()','.length'),c);
 const owner={id:'a',deviceId:'watch-a',syncState:'pending',programResult:{attemptId:'a'}};
 const journal={publishGlance(){glance++}};
 const put=row=>rows.set('hg2Result-a',row);
 put(owner);assert.equal(ack.call(journal,'a','gg1','watch-b'),false);assert.equal(writes,0);
 put({...owner,id:'wrong'});assert.equal(ack.call(journal,'a','gg1','watch-a'),false);
 put({...owner,syncState:'local'});assert.equal(ack.call(journal,'a','gg1','watch-a'),false);
 put(owner);assert.equal(ack.call(journal,'a','gg1','watch-a'),true);assert.equal(writes,1);assert.equal(glance,1);
 assert.equal(ack.call(journal,'a','gg1','watch-a'),true);assert.equal(ack.call(journal,'a','gg2','watch-a'),false);assert.equal(writes,1);
 assert.equal(rows.get('hg2Result-a').ggLogId,'gg1');assert.equal(rows.get('hg2Result-a').syncState,'synced');
});


test('denied access never sends cached pending data before explicit reauthentication',()=>{
 let sends=0,auth=0;const j={pendingCount:()=>1,pending:()=>({})};
 const b={busy:false,token:'test',validUrl:()=>true,deviceId:'test',authDenied:true,saveGate:true,status:'',manualJournal:null,sendPending(){sends++},checkAuth(){auth++;return true}};
 manual.call(b,j);assert.equal(auth,1);assert.equal(sends,0);assert.equal(b.manualJournal,j);
 const automatic=vm.runInContext(method(bridge,'sendPending').replace('method(:saved)','null'),ctx);
 automatic.call(b,{pending(){throw Error('must not inspect or send denied queue')}});
 assert.match(app,/storageOk&&!bridge.authDenied&&tickDelta\(tickNow,lastBridgeTick\)>=30000/);
 assert.match(app,/!bridge.busy&&!bridge.authDenied&&journal.pendingCount\(\)==0/);
});
