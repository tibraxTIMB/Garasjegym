import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const read=n=>readFileSync(new URL('../source/'+n+'.mc',import.meta.url),'utf8');
const app=read('HandgelenkApp'),design=read('HgDesign'),face=read('Zifferblatt');
const context=vm.createContext({hgMeasuredStrengthProfile:()=>true,hgSimpleProfile:()=>false,G:{FONT_XTINY:1,FONT_TINY:2,FONT_SMALL:3,FONT_MEDIUM:4,COLOR_BLACK:0,COLOR_WHITE:0xffffff,COLOR_TRANSPARENT:-1,TEXT_JUSTIFY_CENTER:1,TEXT_JUSTIFY_VCENTER:2},L:{Number:Number},Ui:{requestUpdate(){}}});
vm.runInContext('Number.prototype.toNumber=function(){return Math.trunc(this)};String.prototype.equals=function(x){return this==x};',context);
vm.runInContext(design.slice(design.indexOf('function hgAccent('),design.indexOf('class HgMenuLabel')).replaceAll('.length()','.length'),context);
function method(source,name){
 const from=source.indexOf('    function '+name+'('),begin=source.indexOf('{',from);assert.ok(from>=0,name);
 let depth=1,end=begin+1;while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}
 const args=source.slice(source.indexOf('(',from)+1,source.indexOf(')',from));return vm.runInContext('(function('+args+'){with(this){'+source.slice(begin+1,end-1)+'}})',context);
}
test('Garmin native custom menu is shared across idle library and shortcuts; no new training navigation state',()=>{
 assert.match(design,/class HgMenuCard extends Ui.CustomMenuItem/);
 assert.match(design,/CustomMenuItem.initialize\(id,\{:drawable=>labelView\}\)/);
 assert.match(design,/labelView.focused=isFocused\(\)/);
 assert.equal((app.match(/new HgMenuFactory\(hgAccent\(/g)||[]).length,5);
 assert.match(app,/Ui.pushView\(menu,new HgSettingsDelegate/);
 assert.match(app,/Ui.pushView\(menu,new HgHistoryDelegate/);
 assert.match(app,/Ui.pushView\(menu,new HgFreeTrainingDelegate/);
 assert.match(app,/if\(!nativeCommandEligible\(\)\|\|!\(Ui has :Menu2\)\)/);
 assert.match(app,/Ui.pushView\(menu,new HgNativeLibraryDelegate/);
 assert.match(face,/accent=hgAccent\(theme\)/);
});
test('native menu card drawing is measured inside item context at varied sizes, labels and focus states',()=>{
 const draw=method(design,'draw');const fonts={1:12,2:16,3:22,4:30};
 for(const w of [140,180,220,260])for(const h of [40,60,80])for(const focused of [false,true])for(const subtitle of [null,'DAGENS WOD'])for(const title of ['Økter','Rosenrot Schlachtschiff med mykje tekst']){
  const dc={getWidth:()=>w,getHeight:()=>h,getFontHeight:f=>fonts[f],getTextWidthInPixels:(s,f)=>s.length*fonts[f]*.5,setColor(){},
   fillRoundedRectangle(x,y,width,height){assert.ok(x>=0&&y>=0&&x+width<=w&&y+height<=h)},
   drawText(x,y,font,s){assert.ok(s.length*fonts[font]*.5<=w*.76);assert.ok(x>=0&&x<=w&&y>=0&&y<=h)}};
  draw.call({title,subtitle,ink:0xffaa00,isTitle:false,focused},dc);
 }
});
test('native numeric picker exposes exact timer ranges and updates only the selected idle field',()=>{
 const spec=method(app,'quickNumberSpec'),accept=method(app,'acceptQuickNumber');
 const v=vm.runInContext('({screen:1,field:0,engine:{mode:1,state:0,prep:false,minutes:12,emomSets:3,every:180,work:20,rest:10,slots:8},program:{active:false}})',context);v.quickNumberSpec=spec.bind(v);
 assert.deepEqual(Array.from(spec.call(v)),['Intervall',1,180,1,3]);
 v.field=1;assert.deepEqual(Array.from(spec.call(v)),['Sekund per intervall',15,420,15,180]);
 // Monkey C's Number type check is modeled in the VM, not a claim of native Picker execution.
 const acceptJs=String(accept).replace('!(value instanceof L.Number)','!Number.isInteger(value)');
 const fn=vm.runInContext('('+acceptJs+')',context);
 fn.call(v,1,1,195);assert.equal(v.engine.every,195);assert.equal(v.engine.emomSets,3);
 for(const bad of [0,16,421])fn.call(v,1,1,bad);assert.equal(v.engine.every,195);
 v.engine.state=1;fn.call(v,1,1,210);assert.equal(v.engine.every,195);
 v.engine.state=0;fn.call(v,0,1,210);assert.equal(v.engine.every,195);
 assert.match(design,/class HgNumberFactory extends Ui.PickerFactory/);
 assert.match(design,/function onCancel\(\)\{Ui.popView\(Ui.SLIDE_IMMEDIATE\);return true;\}/);
});

test('design updates run automatically while idle, with validation and bounded backoff',()=>{
 const bridge=read('Bruecke')
 assert.match(app,/\(screen==22\|\|screen==28\)&&engine.state==0/)
 const menu=app.slice(app.indexOf('    function commandOptions(){'),app.indexOf('    function closeCommand(){'))
 assert.doesNotMatch(menu,/opts.add\("Oppdater design"\)/)
 assert.match(app,/journal.pendingCount\(\)==0\)\{bridge.designTick\(\);\}/)
 assert.match(app,/choice.equals\("Oppdater design"\)&&screen==24&&engine.state==0&&!engine.prep&&sessionId==null&&storageOk&&!fit.needsSave\(\)&&journal.pendingCount\(\)==0\)\{bridge.refreshDesign\(\)/)
 assert.match(bridge,/function refreshDesign\(\)\{if\(busy\|\|token==null\|\|deviceId==null\)\{return;\}designAt=0;designTick\(\)/)
 assert.match(bridge,/designFailures==0\?120:minValue\(900,120\*\(designFailures\+1\)\)/)
 assert.match(bridge,/d\["pageProfile"\].equals\("complete"\)/)
 assert.match(bridge,/App.Storage.setValue\("hgRemoteDesign1"[^;]+;remoteDesign=pendingDesign;remoteRevision=pendingRevision;designAt=0;/)
 assert.match(bridge,/data\["revision"\]>=remoteRevision/)
})

test('native settings and history use idle-only guards and preserve pagination',()=>{
 assert.match(app,/function openNativeSettings\(\)\{\s*if\(screen!=6\|\|!nativeCommandEligible\(\)/);
 assert.match(app,/if\(i==0&&prefs.touchRequired\)\{continue;\}/);
 assert.match(app,/function openNativeHistory\(\)\{\s*if\(screen!=25\|\|!nativeCommandEligible\(\)\|\|bridge.busy/);
 assert.match(app,/bridge.ggHistoryOffset!=offset\)\{return;\}/);
 assert.match(app,/bridge.loadGGHistory\(offset\+12\)/);
 assert.match(app,/bridge.ggHistoryPos=i;Ui.requestUpdate\(\);return;/);
})

 test('Readable native menu uses measured full white labels and non-colour focus underline',()=>{
  const draw=method(design,'draw'),fonts={1:12,2:16,3:22,4:30};
  for(const focused of [true,false])for(const subtitle of [null,'Tildelt']){
   const rows=[];let color=0;let focusMarks=[];
   const dc={getWidth:()=>260,getHeight:()=>80,getFontHeight:f=>fonts[f],getTextWidthInPixels:(s,f)=>s.length*fonts[f]*.5,setColor(c){color=c},fillRoundedRectangle(x,y,w,h){focusMarks.push({x,y,w,h,color})},drawText(x,y,f,t){rows.push({y,f,t,color})}};
   draw.call({title:'Fri trening',subtitle,ink:0xffaa00,isTitle:false,focused},dc);
   assert.equal(rows[0].t,'Fri trening');assert.equal(rows[0].f,4);assert.equal(rows[0].color,0xffffff);assert.equal(focusMarks.length,focused?2:0);
   if(focused){assert.equal(focusMarks[0].color,0x25282b);assert.equal(focusMarks[1].color,0xffaa00);assert.equal(focusMarks[1].h,2);assert.ok(focusMarks[1].y>focusMarks[0].y);}
   if(subtitle){assert.equal(rows[1].t,subtitle);assert.equal(rows[1].f,3);assert.equal(rows[1].color,0xaaaaaa);assert.ok(rows[1].y-rows[0].y>=(fonts[rows[0].f]+fonts[rows[1].f])/2);}
  }
 });

test('SPARWERK limits idle wakes, plan polling and stops timer when hidden',()=>{
 const bridge=read('Bruecke')
 assert.match(app,/return engine.prep\|\|engine.state==1&&!prefs.eco\?200:1000/)
 assert.match(app,/if\(!refreshVisible\)\{return;\}/)
 assert.match(app,/function onHide\(\).*refreshVisible=false;refreshPeriod=0;refreshTimer.stop\(\)/)
 assert.match(app,/function onExit\(\)\s*\{\s*refreshVisible=false;refreshPeriod=0;refreshTimer.stop\(\)/)
 assert.match(bridge,/var elapsed=Time.now\(\).value\(\)-lastRefresh;/)
 assert.match(bridge,/return elapsed>=300\|\|\(staleDay&&firstForDay&&elapsed>=30\)/)
})
