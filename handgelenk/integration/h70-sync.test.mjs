import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');const a=read('HandgelenkApp'),b=read('Bruecke'),f=read('Zifferblatt');
const ctx=vm.createContext({Ui:{requestUpdate(){}},minValue:Math.min,maxValue:Math.max});
vm.runInContext('Array.prototype.size=function(){return this.length};String.prototype.equals=function(x){return this==x};',ctx);
function method(src,name){const from=src.indexOf('    function '+name+'('),begin=src.indexOf('{',from);assert.ok(from>=0);let d=1,end=begin+1;while(d){if(src[end]==='{')d++;else if(src[end]==='}')d--;end++;}return vm.runInContext('(function('+src.slice(src.indexOf('(',from)+1,src.indexOf(')',from))+'){with(this){'+src.slice(begin+1,end-1)+'}})',ctx);}
test('sent plan is recommended before daily, without changing plan kind',()=>{const choose=method(b,'recommendedIndex');const plans=vm.runInContext('[{kind:"daily"},{kind:"assigned",sent:true}]',ctx);assert.equal(choose.call({plans,cachedDay:'today',day:()=> 'today'}),1);});
test('history paging never writes a workout and local log remains reachable',()=>{
 const step=method(b,'stepGGHistory'),load=method(b,'loadGGHistory'),queue=method(b,'queueGGHistory'),rows=vm.runInContext('[{},{}]',ctx);
 const wanted=[];const v={ggHistoryWanted:null,busy:false,ggHistoryPos:1,ggHistoryOffset:0,ggHistoryMore:true,ggHistoryOlder:false,ggHistory:rows,token:'paired',loadGGHistory:load,queueGGHistory:queue,historyTick(){wanted.push([this.ggHistoryWanted,this.ggHistoryOlder]);this.ggHistoryWanted=null;}};
 step.call(v,1);v.ggHistoryOffset=12;v.ggHistoryPos=0;step.call(v,-1);
 assert.deepEqual(wanted,[[12,false],[0,true]]);
 const history=b.slice(b.indexOf('    function resetGGHistory('),b.indexOf('    function sendPending('));
 assert.match(history,/request\("history"/);
 assert.doesNotMatch(history,/request\("(?:save|dualClose)"|\.ack\(|\.finalize\(/);
 assert.match(a,/if\(screen==25\)\{openLocalHistory\(25\);return;\}/);
 assert.match(f,/GG-logg/);assert.match(f,/Klokkelogg/);
});
test('inbox opt-in, durable cache precedes received acknowledgement, bounded history',()=>{assert.match(b,/"inbox"=>!onlyFavorites/);assert.ok(b.indexOf('App.Storage.setValue("hgBridgePlans"')<b.indexOf('request("received"'));assert.match(b,/data\["rows"\].size\(\)>12/);});

test('daily cache refreshes after date rollover once promptly; retries and same-day cadence remain 5 min',()=>{
 let now=1000;ctx.Time={now:()=>({value:()=>now})};
 const refresh=method(b,'shouldRefresh');
 const fresh={token:'paired',cachedDay:'2026-12-17',day:()=> '2026-12-17',lastRefresh:970,requestedDay:'2026-12-17'};
 assert.equal(refresh.call(fresh),false);
 const stale={...fresh,cachedDay:'2026-12-16',requestedDay:'2026-12-16'};
 assert.equal(refresh.call(stale),true);
 assert.equal(refresh.call({...stale,requestedDay:'2026-12-17'}),false);
 assert.equal(refresh.call({...stale,lastRefresh:971}),false);
 assert.equal(refresh.call({...stale,token:null}),false);
 assert.equal(refresh.call({...fresh,cachedDay:null}),false);
 now=1270;assert.equal(refresh.call(fresh),true);
 assert.equal(refresh.call({...stale,requestedDay:'2026-12-17'}),true);
});
