import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const page=read('../src/components/MyPage.jsx'),kz=read('../src/components/KommandoZentrale.jsx');
test('Mi side has one combined watch entry and preserves direct pulse links',()=>{assert.equal((page.match(/<strong>Klokke og puls<\/strong>/g)||[]).length,1);assert.match(page,/tab==='watch'&&<KommandoZentrale/);assert.match(page,/tab==='pulse'&&<KommandoZentrale[^>]+initialSection="pulse"/);});
test('design writes are authenticated and revision bound',()=>{assert.match(kz,/session\?\.user\?\.id!==memberId/);assert.match(kz,/expectedRevision:revision,deviceId:device\|\|null/);assert.match(kz,/appliedRevision===d.targetRevision/);assert.match(kz,/GarminWatchSettings memberId=\{memberId\}/);assert.match(kz,/<HeartRateSettings\/>/);});

test('watch hub opens overview with compact real status, live design preview with detailed settings collapsed',()=>{assert.match(kz,/initialSection='overview'/);assert.match(kz,/GarminWatchSettings memberId=\{memberId\} summaryOnly/);assert.match(kz,/\[advanced,setAdvanced\]=useState\(false\)/);assert.match(kz,/\[preview,setPreview\]=useState\(true\)/);assert.match(kz,/section==='overview'/);assert.match(kz,/preview&&<div className="kz-preview"/);assert.match(kz,/advanced&&<div className="kz-advanced"/);assert.match(kz,/disabled=\{busy\|\|!loaded\|\|!device\|\|!dirty\|\|statusFailed\}/);});

test('design has direct color choices, bounded requests and automatic acknowledgement refresh only without edits',()=>{assert.match(kz,/\[preview,setPreview\]=useState\(true\)/);assert.match(kz,/pendingAck\|\|dirty\|\|busy\)return/);assert.match(kz,/setTimeout\(refresh,5000\)/);assert.match(kz,/signal:controller.signal/);assert.match(kz,/aria-label="Aksentfarge"/);assert.match(kz,/busy\|\|editLocked/);assert.match(kz,/appliedRevision!==d.targetRevision/);});

test('watch menus use generous touch targets without extra levels',()=>{const css=read('../src/components/kommando-zentrale.css'),watch=read('../src/components/garmin-watch-settings.css');assert.match(css,/\.kz-menu button\{min-height:84px;grid-template-columns:32px minmax\(0,1fr\) 20px/);assert.match(css,/\.kz-profiles button\{min-height:68px/);assert.match(css,/\.kz-toggle\{min-height:52px/);assert.match(css,/\.kz-color-palette button\{min-height:76px/);assert.match(watch,/\.gg-watch-settings \.gg-watch-actions button\{min-height:52px/);});

import {readWatchDesign,watchDesignScope} from '../src/lib/watch-design.js'
test('design confirmation is scoped to selected device, validates all fields and resets across users',()=>{
 const defaults={accent:'orange',largeTimer:true,ring:true,showPulse:true,showNext:true,showGraph:true,highContrast:false,pageProfile:'local'}
 const devices=[{deviceId:'a',targetRevision:2,appliedRevision:2},{deviceId:'b',targetRevision:3,appliedRevision:1}]
 const r={revision:3,design:{accent:'blue',showGraph:false,pageProfile:'complete'},devices}
 const result=readWatchDesign(r,defaults)
 assert.equal(result.design.accent,'blue');assert.equal(result.design.showGraph,false);assert.equal(result.design.ring,true)
 assert.deepEqual(watchDesignScope(result.devices,'a'),[devices[0]])
 assert.deepEqual(watchDesignScope(result.devices,'b'),[devices[1]])
 assert.equal(watchDesignScope(result.devices,'missing').length,0)
 for(const bad of [{...r,design:{pageProfile:'unknown'}},{...r,design:{showGraph:1}},{...r,devices:[{...devices[0],appliedRevision:null}]},{...r,devices:[devices[0],devices[0]]}])assert.throws(()=>readWatchDesign(bad,defaults),/Ugyldig/)
 assert.match(kz,/key=\{props.memberId\|\|'signed-out'\}/)
 assert.match(kz,/scopedDevices.some\(d=>d.targetRevision>0&&d.appliedRevision!==d.targetRevision\)/)
 assert.match(kz,/body.deviceId&&!checked.devices.some/)
})

import {verifyWatchDesignWrite} from '../src/lib/watch-design.js'
test('design write must echo exact version and values and selected target; ambiguous write needs fresh read',()=>{
 const design={accent:'blue',largeTimer:true,ring:false};const body={expectedRevision:2,deviceId:'a',design};
 const response={revision:3,design,devices:[{deviceId:'a',targetRevision:3,appliedRevision:2},{deviceId:'b',targetRevision:2,appliedRevision:2}]};
 assert.equal(verifyWatchDesignWrite(response,body),response);
 for(const bad of [{...response,revision:2},{...response,design:{...design,ring:true}},{...response,devices:[response.devices[1]]},{...response,devices:[{...response.devices[0],targetRevision:2}]}])assert.throws(()=>verifyWatchDesignWrite(bad,body),/ikkje stadfesta/);
 assert.throws(()=>verifyWatchDesignWrite(response,{...body,deviceId:null}),/ikkje stadfesta/);
 assert.match(kz,/const confirmed=loaded&&!statusFailed/);assert.match(kz,/setStatusFailed\(true\)/);assert.match(kz,/if\(action==='designSet'\)verifyWatchDesignWrite/);
 assert.match(kz,/Ulagra endringar i denne visinga blir erstatta berre dersom hentinga lukkast/);
});

 test('design resolves the current standard watch and never broadcasts changes to all devices',()=>{assert.match(kz,/const list=await call\('devices',\{\}\)/);assert.match(kz,/if\(!selected\)throw Error/);assert.match(kz,/body=\{\.\.\.body,deviceId:selected.deviceId\}/);assert.match(kz,/action==='designSet'&&body.deviceId!==selected.deviceId/);assert.doesNotMatch(kz,/Alle registrerte klokker/)});
