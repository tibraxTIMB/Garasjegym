import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const bridge=read('source/Bruecke.mc'),app=read('source/HandgelenkApp.mc');
test('private build advertises no Store-dependent settings while retaining existing internal property IDs',()=>{
 assert.doesNotMatch(read('resources/settings/settings.xml'),/<setting\s+propertyKey/);
 for(const id of ['bridgeUrl','pairCode','wodLevel','doseVariant','dualwerkPilot','dualwerkControlPilot'])assert.ok(read('resources/properties/properties.xml').includes('id="'+id+'"'));
 assert.match(bridge,/beginChallenge\(\);return;/);
 assert.match(app,/bridge\.toggleMirror\(\)/);
});
test('missing and unreadable properties cannot crash selection',()=>{
 const m=bridge.match(/function safeProperty\(key,fallback\)\{([\s\S]*?)\n    \}/);
 assert.ok(m);
 for(const getValue of [()=>{throw Error('missing')},()=>null,()=>undefined,()=>false]){
  const fn=vm.runInNewContext('(function(key,fallback){'+m[1]+'})',{App:{Properties:{getValue}}});
  assert.equal(fn('x','rx'),getValue.toString().includes('false')?false:'rx');
 }
 assert.match(bridge,/safeProperty\("wodLevel","rx"\)/);
 assert.match(bridge,/safeProperty\("doseVariant","common"\)/);
 assert.match(bridge,/safeProperty\("pairCode",""\)/);
});
test('mirror remains an explicit idle-only local choice and does not enable remote control',()=>{
 assert.match(app,/screen==24&&engine.state==0&&!engine.prep&&!program.active\)\{bridge.toggleMirror\(\);\}/);
 const toggle=bridge.slice(bridge.indexOf('function toggleMirror()'),bridge.indexOf('function selectedLevel()'));
 assert.match(toggle,/App.Properties.setValue\("dualwerkPilot",!dualEnabled\(\)\)/);
 assert.doesNotMatch(toggle,/dualwerkControlPilot/);
});

test('malformed or empty save acknowledgements cannot acknowledge pending results',()=>{
 const m=bridge.slice(bridge.indexOf('    function saved(code,data){'));
 assert.match(m,/r\["attemptId"\] instanceof L.String&&pendingId instanceof L.String/);
 assert.match(m,/r\["logId"\] instanceof L.String&&r\["logId"\].length\(\)>0&&pendingJournal!=null&&pendingJournal.ack/);
 assert.match(bridge,/auth\["token"\] instanceof L.String&&auth\["token"\].length\(\)>0/);
});

test('old, partial and corrupt local preference records retain usable defaults',()=>{
 const src=read('source/HgPrefs.mc');
 const body=src.slice(src.indexOf('    function initialize(){'),src.indexOf('    function restorePages(raw)'));
 // JS test harness models Monkey C Dictionary type and strict boolean values.
 const js=body.trim().replace('function initialize(){','function(){with(this){').replace('r instanceof L.Dictionary','r!==null && typeof r==="object" && !Array.isArray(r)').replaceAll('==true','===true').replaceAll('==false','===false')+'}';
 for(const [raw,legacy,expected] of [
  [{},null,[true,false,0,3,0,2,true]],
  [{touch:false,eco:true,prep:2,weight:1,favorite:6,signal:1},null,[false,true,2,1,6,1,true]],
  [{touch:"false",eco:5,prep:-1,weight:99,favorite:7,signal:-1},null,[true,false,0,3,0,2,true]],
  [null,false,[false,false,0,3,0,2,true]],
  ["corrupt",null,[true,false,0,3,0,2,false]]
 ]){
  const fn=vm.runInNewContext('('+js+')',{App:{Storage:{getValue:key=>key==='hgPrefs1'?raw:legacy}}});
  const v={touch:true,eco:false,prepIndex:0,weightIndex:3,favorite:0,signal:2,saved:true,validIndex:(n,f,h)=>Number.isInteger(n)&&n>=0&&n<=h?n:f,restorePages(){}};
  fn.call(v);
  assert.deepEqual([v.touch,v.eco,v.prepIndex,v.weightIndex,v.favorite,v.signal,v.saved],expected);
 }
});
