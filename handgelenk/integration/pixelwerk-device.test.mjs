import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')
const source=read('source/HgCanvas.mc'),app=read('source/HandgelenkApp.mc'),face=read('source/Zifferblatt.mc')
const ctx=vm.createContext({M:Math,minValue:Math.min,maxValue:Math.max,hgAmoled:()=>true})
vm.runInContext('Number.prototype.toNumber=function(){return Math.trunc(this)}',ctx)
function methods(source){const out={};for(const m of source.matchAll(/^    function (\w+)\(([^)]*)\)\s*\{/gm)){const begin=source.indexOf('{',m.index);let end=begin+1,depth=1;while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++}out[m[1]]=vm.runInContext('(function('+m[2]+'){with(this){'+source.slice(begin+1,end-1)+'}})',ctx)}return out}
const f=methods(source),touch=methods(app.split('\n').find(l=>l.includes('function logicalTouch('))).logicalTouch
function canvas(side){const records=[];const dc={getWidth:()=>side,getHeight:()=>side,getFontHeight:()=>side===390?32:20,getTextWidthInPixels:()=>side===390?96:64,drawText(...x){records.push(x)},drawLine(...x){records.push(x)},drawCircle(...x){records.push(x)},setColor(...x){records.push(x)},setPenWidth(...x){records.push(x)}};const c={...f,raw:null,side:0,ox:0,oy:0};c.initialize(dc);return {c,records}}
test('native logical canvas uses actual panel center and scales circles and controls',()=>{
 for(const side of [260,390]){const {c,records}=canvas(side);c.drawCircle(130,130,122);c.drawText(130,100,2,'00:42',3);c.drawLine(50,186,154,226);assert.deepEqual(records[0],[side/2,side/2,Math.round(122*side/260)]);assert.deepEqual(records[1],[side/2,Math.round(100*side/260),2,'00:42',3]);assert.deepEqual(records[2],[50*side/260,186*side/260,154*side/260,226*side/260]);assert.equal(c.getTextWidthInPixels('text',2),64);assert.equal(c.getFontHeight(2),side===390?22:20)}
})
test('both tap and hold use the same inverse geometry as the renderer',()=>{
 assert.match(app,/function onTap\(event\) \{var p=view.logicalTouch\(event.getCoordinates\(\)\)/)
 assert.match(app,/function onHold\(event\) \{var p=view.logicalTouch\(event.getCoordinates\(\)\)/)
 assert.match(app,/face.render\(canvas,self,Sys.getTimer\(\)\)/)
 for(const side of [260,390])for(let x=0;x<260;x+=2)for(const y of [24,57,102,130,186,206,226,238]){const v={displayX:0,displayY:0,displaySide:side};assert.deepEqual(Array.from(touch.call(v,[Math.round(x*side/260),Math.round(y*side/260)])),[x,y])}
})
test('model profiles and expanded number hierarchy remain distinct',()=>{
 assert.match(read('source-venu3s/HgInputProfile.mc'),/hgTargetSide\(\)\{return 390;\}/)
 assert.match(read('source-venu3s/HgInputProfile.mc'),/hgAmoled\(\)\{return true;\}/)
 assert.match(read('source-fenix7pro/HgInputProfile.mc'),/hgTargetSide\(\)\{return 260;\}/)
 assert.match(read('source-fenix7pro/HgInputProfile.mc'),/hgTouchFirst\(\)\{return false;\}/)
 assert.match(face,/fittedClock\(dc,y,value,color,80\)/)
 assert.match(face,/fittedClock\(dc,119,time,G.COLOR_WHITE,108\)/)
 assert.match(face,/G.FONT_MEDIUM,value,color,224,y>=147\?28:22/)
})
