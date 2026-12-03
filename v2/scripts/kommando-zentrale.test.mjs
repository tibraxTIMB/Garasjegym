import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const page=read('../src/components/MyPage.jsx'),kz=read('../src/components/KommandoZentrale.jsx');
test('Mi side has one combined watch entry and preserves direct pulse links',()=>{assert.equal((page.match(/<strong>Kommando Zentrale<\/strong>/g)||[]).length,1);assert.match(page,/tab==='watch'&&<KommandoZentrale/);assert.match(page,/tab==='pulse'&&<KommandoZentrale[^>]+initialSection="pulse"/);});
test('design writes are authenticated and revision bound',()=>{assert.match(kz,/session\?\.user\?\.id!==memberId/);assert.match(kz,/expectedRevision:revision,deviceId:device\|\|null/);assert.match(kz,/appliedRevision===d.targetRevision/);assert.match(kz,/GarminWatchSettings memberId=\{memberId\}/);assert.match(kz,/<HeartRateSettings\/>/);});
