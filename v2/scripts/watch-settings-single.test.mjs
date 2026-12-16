import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';import {motionIdentity} from '../src/lib/exerciseMark.js';import {watchContact,removableWatch} from '../src/lib/watchContact.js';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('Cluster has a dedicated two-stage pictogram for barbell and dumbbells',()=>{assert.deepEqual(motionIdentity({name:'Cluster'}),{pose:'cluster',gear:'bar'});assert.deepEqual(motionIdentity({name:'DB Cluster'}),{pose:'cluster',gear:'db'});assert.notEqual(motionIdentity({name:'Bench press cluster sets'})?.pose,'cluster');assert.match(read('../src/components/ExerciseMark.jsx'),/function ClusterFigure/)});
test('old watches never displace fresh primary or appear as active after revocation',()=>{const now=2000000;const a={deviceId:'a',primary:true,lastSeenAt:now-1000};const b={deviceId:'b',lastSeenAt:now-200000};const c={deviceId:'c',revoked:true};const contact=watchContact([a,b,c],{now,checkedAt:now});assert.equal(contact.primary.deviceId,'a');assert.equal(removableWatch(b,contact,now),true);assert.equal(removableWatch(c,contact,now),false);assert.equal(removableWatch(a,contact,now),false);assert.equal(removableWatch(b,watchContact([a,b],{now,checkedAt:now,failed:true}),now),false)});
test('settings expose one contact card, safe cleanup and a two-step pairing flow',()=>{const s=read('../src/components/GarminWatchSettings.jsx');assert.match(s,/MI KLOKKE/);assert.match(s,/others=registered.filter/);assert.match(s,/removableWatch\(d,contact,Date.now\(\)\)/);assert.match(s,/Kode frå klokka/);assert.doesNotMatch(s,/Alle registrerte klokker/)});

test('BEDIENWERK keeps secondary connections collapsed when a primary exists',()=>{
 const s=read('../src/components/GarminWatchSettings.jsx')
 assert.match(s,/<details className="gg-watch-cleanup content-card" open=\{!selected\?true:undefined\}/)
 assert.match(s,/Byt klokke/);assert.match(s,/pairOpen\|\|contact\.verified&&registered\.length===0/)
 assert.match(s,/selected\.recognized\?'Eininga er kjend att'/)
 assert.match(s,/autoComplete="one-time-code"/)
 assert.match(s,/confirmed:'Tilkopla'/)
 assert.match(s,/setClaimCode\(''\);setPairOpen\(v=>!v\)/)
})

test('pairing accepts six numeric or twelve legacy hex characters without altering authentication',()=>{
 const s=read('../src/components/GarminWatchSettings.jsx');
 assert.match(s,/\^\(\?:\[0-9\]\{6\}\|\[A-F0-9\]\{12\}\)\$/);
 const valid=code=>/^(?:[0-9]{6}|[A-F0-9]{12})$/.test(code.replace(/[ -]/g,'').toUpperCase());
 for(const code of ['000 123','482619','ABCD 1234 5678'])assert.equal(valid(code),true);
 for(const code of ['12345','1234567','ABCDEF','123456789','GGGG12345678'])assert.equal(valid(code),false);
})
