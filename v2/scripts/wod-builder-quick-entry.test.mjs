import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {wodTimePresets,clampWodDuration} from '../src/lib/wodTimeDial.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
test('direct time shortcuts cover common AMRAP and interval values',()=>{
 assert.ok(wodTimePresets().includes(12));assert.ok(wodTimePresets('sek').includes(40));
 assert.deepEqual(wodTimePresets('min',10),[5,8,10]);assert.equal(clampWodDuration(999,180),180);
 const s=read('../src/components/WodStudioSurface.jsx');assert.match(s,/gg-time-direct-presets/);assert.doesNotMatch(s,/open&&<div className="gg-studio-clock-editor"/);
});
test('forward stage navigation uses existing validation and retains controlled dose state',()=>{
 const s=read('../src/components/WodBuilder.jsx');assert.match(s,/if\(step>mobileStage&&!goToStep\(step\)\)return/);
 assert.match(s,/label="Tal intervall"/);assert.match(s,/count\*emomEverySeconds/);
 assert.match(s,/Til alle som skal trena/);assert.match(s,/PT-notat \(valfritt\)/);
});
