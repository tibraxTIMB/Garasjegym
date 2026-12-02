import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
test('watch panel is build-gated, member-bound and reachable only from the current member page',()=>{
 const page=read('../src/components/MyPage.jsx'),panel=read('../src/components/GarminWatchSettings.jsx');
 assert.match(page,/watchPanelEnabled&&<button/);assert.match(page,/tab==='watch'&&watchPanelEnabled&&<GarminWatchSettings key=\{profile.id\} memberId=\{profile.id\}/);
 assert.match(panel,/VITE_GG_WATCH_ENABLED==='true'/);assert.match(panel,/data\?\.session\?\.user\?\.id!==memberId/);
 assert.match(panel,/redirect:'error'/);assert.match(panel,/apikey:publicKey/);assert.doesNotMatch(panel,/localStorage|sessionStorage|service_role/);
});
test('candidate workflow does not deploy to Pages or mutate the database',()=>{
 const wf=read('../../.github/workflows/watch-pairing-candidate.yml');
 assert.match(wf,/VITE_GG_WATCH_ENABLED: 'true'/);assert.match(wf,/fixture.invalid/);assert.doesNotMatch(wf,/deploy-pages|pages: write|supabase db push|service_role/);
});
