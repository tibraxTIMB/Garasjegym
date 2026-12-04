import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL(p,import.meta.url));
test('GarasjeGym launcher uses exact existing 49 logo; identity and target devices unchanged',()=>{
 const manifest=read('../manifest.xml').toString();assert.match(manifest,/id="c74d37e31cd84edbb5bcc31a662cbe95"/);assert.match(manifest,/name="@Strings.AppName"/);assert.match(manifest,/launcherIcon="@Drawables.LauncherIcon"/);
 assert.match(manifest,/id="fenix7pro"/);assert.match(manifest,/id="vivoactive4"/);
 assert.match(read('../resources/strings/strings.xml').toString(),/<string id="AppName">GarasjeGym<\/string>/);
 assert.match(read('../resources/drawables/drawables.xml').toString(),/id="LauncherIcon" filename="gorilla.png"/);
 assert.deepEqual(read('../resources/drawables/gorilla.png'),read('../../v2/public/garasjegym-49-favicon-48.png'));
 assert.match(read('../source/HandgelenkGlance.mc').toString(),/main="GarasjeGym"/);
});
test('workout display distinguishes explicitly measured units without inventing reps',()=>{
 const src=read('../source/Zifferblatt.mc').toString();
 assert.match(src,/item\["durationSeconds"\].*?" s"/);assert.match(src,/item\["distanceMeters"\].*?" m"/);assert.match(src,/item\["calories"\].*?" cal"/);
});

test('glance uses only native glance font and adapts to actual row capacity',()=>{
 const s=read('../source/HandgelenkGlance.mc').toString();
 assert.match(s,/G\.FONT_GLANCE/);assert.doesNotMatch(s,/G\.FONT_(XTINY|TINY|SMALL|MEDIUM|LARGE)/);
 assert.match(s,/h>=line\*3\+6/);assert.match(s,/h>=line\*2\+4/);
});
