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
