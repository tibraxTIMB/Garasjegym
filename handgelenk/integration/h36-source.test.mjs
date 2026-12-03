import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/Bruecke.mc',import.meta.url),'utf8');
const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
const scope=vm.createContext({Sys:{getDeviceSettings:()=>({phoneConnected:true,connectionAvailable:true})},Time:{now:()=>({value:()=>1000})},Ui:{requestUpdate(){}}});
vm.runInContext('String.prototype.equals=function(x){return this==x}',scope);
function method(name){const from=source.indexOf('    function '+name+'('),begin=source.indexOf('{',from);assert.ok(from>=0);let depth=1,end=begin+1;while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}
const args=source.slice(source.indexOf('(',from)+1,source.indexOf(')',from));
return vm.runInContext('(function('+args+'){with(this){'+source.slice(begin+1,end-1)+'}})',scope);}
test('actual phone status independent of GG credentials and HTTP probe age',()=>{
const v={phoneConnected:method('phoneConnected'),networkAvailable:method('networkAvailable'),validUrl:()=>false,token:null,status:'GG ikkje para',probeBusy:false,probeAt:0,probeStatus:'Nett ikkje testa'};
for(const k of ['phoneConnected','networkAvailable'])v[k]=v[k].bind(v);
assert.equal(method('phoneLabel').call(v),'Telefon tilkopla');
assert.equal(method('ggLabel').call(v),'GG adresse manglar');
assert.equal(method('probeLabel').call(v),'Nett ikkje testa');
v.probeAt=1;assert.equal(method('probeLabel').call(v),'Nett: eldre test');
v.validUrl=()=>true;assert.equal(method('ggLabel').call(v),'GG ikkje para');
});
test('public HTTP probe sends no token or private payload, distinct from GG',()=>{
const part=source.slice(source.indexOf('    function probe(){'),source.indexOf('    function probeDone('));
assert.match(part,/C\.makeWebRequest\("https:\/\/api\.github\.com\/repos\/tibraxTIMB\/Garasjegym\/contents\/handgelenk\/integration\/phone-probe\.json[^"]*",null/);
assert.doesNotMatch(part,/Authorization|Bearer|deviceId|pairCode/);
assert.match(part,/HTTP_REQUEST_METHOD_GET/);
assert.match(source,/data\["path"\]\.equals\("handgelenk\/integration\/phone-probe\.json"\)/);
});
test('no transport does not issue probe or falsely mark connection',()=>{
const v={busy:false,probeBusy:false,networkAvailable:()=>false,probeStatus:'Nett ikkje testa',probeCode:1,probeAt:0};
assert.equal(method('probeReady').call(v),false);assert.equal(v.probeStatus,'Ingen nettveg');assert.equal(v.probeBusy,false);assert.equal(v.probeCode,null);
});
test('connection screen exposes four key-selectable choices, shared touch rows and focus rendering',()=>{
assert.match(app,/connectionChoice=\(connectionChoice\+delta\+4\)%4/);
assert.match(app,/connectionChoice==0\)\{if\(bridge\.token==null\)\{bridge\.refreshPlans\(\);\}else\{bridge\.checkAuth\(\);\}/);
assert.match(app,/y>=112&&y<224.*idiv\(y-112,28\)/);
assert.match(face,/focusRow\(dc,126\+k\*28,opts\[k\]/);
assert.match(face,/phoneMark\(dc,56,53,v\.bridge\.phoneConnected\(\)\)/);
});

test('stale or pending network response never displays fresh green status',()=>{const v={probeBusy:false,probeAt:999,probeStatus:'Nett svarar'};assert.equal(method('probeFresh').call(v),true);v.probeAt=1;assert.equal(method('probeFresh').call(v),false);v.probeAt=999;v.probeBusy=true;assert.equal(method('probeFresh').call(v),false);});
