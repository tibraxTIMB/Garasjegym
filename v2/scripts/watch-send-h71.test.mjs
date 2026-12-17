import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const button=readFileSync(new URL('../src/components/WatchSendButton.jsx',import.meta.url),'utf8'),card=readFileSync(new URL('../src/components/WodCard.jsx',import.meta.url),'utf8');
test('watch send is account-scoped, explicit and never calls it delivered before retrieval',()=>{assert.match(button,/data\?\.session\?\.user\?\.id!==memberId/);assert.match(button,/action:'sendWod',body:\{wodId\}/);assert.match(button,/result.queued<1/);assert.match(button,/Lagt i kø/);assert.match(button,/redirect:'error'/);assert.match(card,/!samspel&&<WatchSendButton/);});

import {watchContact} from '../src/lib/watchContact.js';
test('send and settings share the same standard-watch selection, excluding inactive and malformed records',()=>{
 assert.match(button,/watchContact\(list.devices\)/);assert.match(button,/if\(!primary\)throw Error/);
 const a={deviceId:'a'},b={deviceId:'b'},old={deviceId:'old',expired:true,primary:true};
 assert.equal(watchContact([null,{},a,old]).primary?.deviceId,'a');
 assert.equal(watchContact([a,b]).primary,null);
 assert.equal(watchContact([{...a,primary:true},b,old]).primary?.deviceId,'a');
 assert.equal(watchContact([{...a,primary:true},{...b,primary:true}]).primary,null);
 assert.equal(watchContact([old]).primary,null);
});

test('watch transfer is bounded, cancelled on unmount and reports uncertain delivery without retry',()=>{
 assert.match(button,/new AbortController\(\)/);assert.match(button,/setTimeout\(\(\)=>controller.abort\(\),15000\)/);
 assert.equal((button.match(/signal:controller.signal/g)||[]).length,2);
 assert.match(button,/activeRequest.current\?\.abort\(\)/);
 assert.match(button,/if\(controller.signal.aborted\|\|!alive.current\)return/);
 assert.match(button,/sendStarted=true/);assert.match(button,/Svar manglar. Sjekk om økta ligg på klokka/);
 assert.match(button,/finally\{clearTimeout\(timeout\)/);
});
