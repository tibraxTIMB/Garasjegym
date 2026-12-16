import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';const src=readFileSync(new URL('../src/components/GarminWatchSettings.jsx',import.meta.url),'utf8');test('paired watch list auto loads and refreshes while visible; initial pairing is visible only for verified empty list; replacing stays explicit',()=>{assert.match(src,/request\('devices',\{\},true\)/);assert.match(src,/setInterval\(poll,30000\)/);assert.match(src,/lastSeenAt/);assert.match(src,/\(pairOpen\|\|contact\.verified&&registered\.length===0\)&&/);assert.match(src,/onClick=\{\(\)=>request\('claimCode',\{code:claimCode\}\)\}/);assert.match(src,/others=registered.filter\(d=>d.deviceId!==selected\?\.deviceId\)/);assert.match(src,/contact.verified&&registered.length>1/);assert.match(src,/selected&&removableWatch\(d,contact,now\)/);assert.match(src,/disabled=\{busy\|\|!removableWatch\(d,contact,Date.now\(\)\)\}/);assert.match(src,/onClick=\{\(\)=>request\('revokeDevice'/);});

import {watchContact,removableWatch} from '../src/lib/watchContact.js';
const now=200000000;
const a={deviceId:'a',primary:true,lastSeenAt:now-1000,issuedAt:now-300000};
const b={deviceId:'b',primary:false,lastSeenAt:now-300000,issuedAt:now-400000};
test('only the selected watch can confirm contact; unrelated fresh devices never turn status green',()=>{
 const x=watchContact([a,b],{now,checkedAt:now});assert.equal(x.state,'confirmed');assert.equal(x.primary.deviceId,'a');
 const y=watchContact([{...a,lastSeenAt:now-300000},{...b,lastSeenAt:now-1000}],{now,checkedAt:now});assert.equal(y.state,'waiting');
 assert.equal(watchContact([a,b],{now,checkedAt:now,failed:true}).state,'unknown');
 assert.equal(watchContact([a,b],{now,checkedAt:now-46000}).state,'unknown');
});
test('never remove standard, recently seen, or any device when standard contact is unverified',()=>{
 const x=watchContact([a,b],{now,checkedAt:now});assert.equal(removableWatch(a,x,now),false);assert.equal(removableWatch(b,x,now),true);
 assert.equal(removableWatch({...b,lastSeenAt:now-1000},x,now),false);
 assert.equal(removableWatch(b,watchContact([a,b],{now,checkedAt:now,failed:true}),now),false);
 assert.equal(watchContact([{...a,primary:false},b],{now,checkedAt:now}).state,'choose');
 assert.equal(watchContact([b],{now,checkedAt:now}).primary.deviceId,'b');
});
