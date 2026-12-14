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
  const b={busy:false,token:'test',validUrl:()=>true,deviceId:'test',saveGate:true,status:'',sendPending(){sends++},checkAuth(){auth++;return true},...patch};
  manual.call(b,{pendingCount:()=>count,pending:()=>matching?{}:null});
  assert.equal(b.status,expected);assert.equal(sends,0);assert.equal(auth,0);
 }
});
test('manual result send checks unknown permission; only sends matching pending data with known allowed gate',()=>{
 let sends=0,auth=0;
 const b={busy:false,token:'test',validUrl:()=>true,deviceId:'test',saveGate:null,manualJournal:null,status:'',sendPending(){sends++},checkAuth(){auth++;return true}};
 const j={pendingCount:()=>1,pending:()=>({})};
 manual.call(b,j);assert.equal(auth,1);assert.equal(sends,0);assert.equal(b.manualJournal,j);
 b.saveGate=true;manual.call(b,j);assert.equal(sends,1);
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
 assert.match(bridge,/pendingJournal\.ack\(pendingId,r\["logId"\]\)/);
 assert.match(app,/r\["syncState"\]\.equals\("synced"\)&&r\["ggLogId"\]!=null/);
});

test('queued manual sync continues only after an authenticated receipt and an explicitly open save gate',()=>{
 assert.match(bridge,/var queued=manualJournal;manualJournal=null/);
 assert.match(bridge,/queued!=null&&code==200&&authFresh\(\)/);
 assert.match(bridge,/if\(saveGate==true\)\{sendPendingManual\(queued\);return;\}/);
});
