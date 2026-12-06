import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const src=fs.readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8')
const start=src.indexOf('    function planStartSelected('),end=src.indexOf('    function startPreview(',start)
const select=vm.runInNewContext('('+src.slice(start,end).trim().replaceAll(':dual','"dual"').replaceAll(':local','"local"').replace('function planStartSelected(choice){','function(choice){with(this){')+'})')
test('explicit paired-watch choice sets per-attempt mirror mode and starts once; cancel or running state cannot start',()=>{
 const v={screen:13,engine:{state:0,prep:false},program:{active:false},dualChoice:null,starts:0,startPreview(){this.starts++;this.program.active=true}}
 select.call(v,'cancel');assert.equal(v.starts,0)
 select.call(v,'dual');assert.equal(v.dualChoice,true);assert.equal(v.starts,1)
 select.call(v,'local');assert.equal(v.starts,1)
 v.program.active=false;v.dualChoice=null;select.call(v,'local');assert.equal(v.dualChoice,false);assert.equal(v.starts,2)
 v.program.active=false;v.engine.state=1;select.call(v,'dual');assert.equal(v.starts,2)
})
test('start selection is not restricted to native strength and Fran uses the normal engine',()=>{
 assert.match(src,/if\(screen==13\)\{choosePlanStart\(\);return;\}/)
 assert.doesNotMatch(src,/menu.addItem\(new Ui.MenuItem\("Klokke \+ mobil"/)
 assert.match(src,/function choosePlanStart\(\)\{[\s\S]*?simplePlanStart\(\);\s*\}/)
 assert.match(src,/dualChoice==null\?bridge.dualEnabled\(\):dualChoice/)
 assert.match(src,/dualChoice=null;screen=13/)
})
