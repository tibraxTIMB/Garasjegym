import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const face=readFileSync(new URL('../source/Zifferblatt.mc',import.meta.url),'utf8');
const design=readFileSync(new URL('../source/HgDesign.mc',import.meta.url),'utf8');
const app=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
const fonts={1:12,2:16,3:22,4:30,5:42,6:64,7:48,8:40};
const G={FONT_XTINY:1,FONT_TINY:2,FONT_SMALL:3,FONT_MEDIUM:4,FONT_LARGE:5,FONT_NUMBER_HOT:6,FONT_NUMBER_MEDIUM:7,FONT_NUMBER_MILD:8,COLOR_BLACK:0,COLOR_WHITE:0xffffff,COLOR_TRANSPARENT:-1,ARC_CLOCKWISE:0,TEXT_JUSTIFY_CENTER:1,TEXT_JUSTIFY_VCENTER:2};
let simpleProfile=false,fenixProfile=false;
const context=vm.createContext({hgSimpleProfile:()=>simpleProfile,hgMeasuredStrengthProfile:()=>simpleProfile||fenixProfile,G,M:Math,minValue:Math.min,maxValue:Math.max,idiv:(a,b)=>Math.trunc(a/b),tickDelta:(a,b)=>(a-b)|0});
vm.runInContext('Number.prototype.toNumber=function(){return Math.trunc(this)};Number.prototype.format=function(f){return this.toFixed(f==="%.1f"?1:f==="%.2f"?2:0)};Array.prototype.size=function(){return this.length};Array.prototype.add=function(v){this.push(v)};String.prototype.equals=function(v){return this==v};String.prototype.find=function(v){const i=this.indexOf(v);return i<0?null:i};',context);
const geometry=app.slice(app.indexOf('function hgRect(id)'),app.indexOf('class Uhrwerk {'));
vm.runInContext(geometry,context);
vm.runInContext(design.slice(design.indexOf('function hgAccent('),design.indexOf('function hgMenuText(')),context);
const painter={accent:0xffaa00,dim:0xaaaaaa,track:0x555555,blue:0x00aaff,green:0x00ff55,red:0xff5555};
for(const match of face.matchAll(/^    function (\w+)\(([^)]*)\)\s*\{/gm)){
 const [,name,args]=match;const begin=face.indexOf('{',match.index);let depth=1,end=begin+1;
 while(depth){if(face[end]==='{')depth++;else if(face[end]==='}')depth--;end++;}
 painter[name]=vm.runInContext('(function('+args+'){with(this){'+face.slice(begin+1,end-1).replaceAll('.length()','.length')+'}})',context).bind(painter);
}
// This is a source-driven rendering harness with synthetic font metrics, not Garmin simulator or screenshots.
const makeDc=(metrics=fonts,widthFactor=.50)=>{
 const records=[];const w=(s,f)=>Array.from(s).length*metrics[f]*widthFactor;
 const dc={records,getFontHeight:f=>metrics[f],getTextWidthInPixels:w,setColor(){},clear(){},setPenWidth(){},
 drawText(x,y,f,t){assert.ok(typeof t==='string');assert.ok(Number.isFinite(x+y));const half=w(t,f)/2,hh=metrics[f]/2;
 assert.ok(Math.hypot(Math.abs(x-130)+half,Math.abs(y-130)+hh)<=127.5,`clipped text: ${t} @ ${x},${y}`);records.push({type:'text',x,y,f,t,w:w(t,f)});},
 drawLine(x,y,x2,y2){for(const [a,b] of [[x,y],[x2,y2]])assert.ok(Math.hypot(a-130,b-130)<=127.5);},
 drawArc(x,y,r,direction,start,end){assert.ok(Math.hypot(x-130,y-130)+r<=127.5);assert.equal(direction,G.ARC_CLOCKWISE);assert.equal(start,90);assert.ok(end>=0&&end<360&&end!==start);records.push({type:'arc',start,end});},
 drawCircle(x,y,r){assert.ok(Math.hypot(x-130,y-130)+r<=127.5);},fillCircle(x,y,r){this.drawCircle(x,y,r);},
 fillRoundedRectangle(x,y,w,h,r){assert.ok(w>=0&&h>=0&&r>=0);for(const a of [x,x+w])for(const b of [y,y+h])assert.ok(Math.hypot(a-130,b-130)<=127.5);},drawRoundedRectangle(x,y,w,h,r){this.fillRoundedRectangle(x,y,w,h,r);}
 };return dc;
};
function fixture(screen){
 return vm.runInContext(`(()=>{
 const item={name:'Langt øvingsnamn med fleire ord',sets:3,reps:6,dose:'6 reps · 50 kg'};
 const part={title:'Styrke',format:'EMOM',mode:6,warm:false,items:[item,item]};
 const p={title:'Lang økt med fleire ord og øvingar',kind:'daily',parts:[part,part],scheduledDate:null};
 const row={mode:'Styrke',seconds:424,sets:[[0,5,100]],laps:[10,20],syncState:'pending',reason:'stopped',fitStatus:'FIT LAGRA'};
 return {screen:${screen},commandOpen:false,engine:{mode:6,state:1,prep:false,finalRest:true,prepMillis:3000,elapsed:()=>42000,limit:()=>60000,every:60,work:20,rest:10,slots:8,emomSets:8,lapCount:()=>2,laps:[10,20],displaySeconds:()=>42,minutes:12,accumulated:42000},
 names:['AMRAP','EMOM','Tabata','Intervall','For time','Stoppeklokke','Styrke'],program:{active:true,plan:p,part:()=>part,partIndex:0,ex:0,results:[{}],currentItem(){return part.items[this.ex]},repsKnown:true,reps:6,kgQuarter:200,kgText:()=>'50 kg',progressText:()=>'2/3 sett',quickEligible:()=>true,nextName:()=>'Roing',remainingSets:()=>1,detailLine:()=> '6 reps · 50 kg',detailPages:()=>2,totalSeconds:()=>42,totalSets:()=>2,reviewCount:()=>2,totalReps:()=>12,knownVolume:()=>600,lastPart:()=>false,rounds:2,extra:4,maxExtra:()=>19},
 bridge:{nativeWorkoutHint:()=>null,nativeWorkoutReady:()=>false,nativeWorkoutEligible:()=>false,designValue:(key,fallback)=>fallback,ggHistoryFailed:()=>false,ggHistoryRow:()=>({title:'Langt namn på ei treningsøkt',date:'2026-12-02',format:'Styrke',seconds:120,kg:50,reps:5}),ggHistoryStatus:'GG historikk',ggHistoryPos:0,ggHistoryOffset:0,token:null,pairDisplay:null,showingFavorites:false,isFavorite:()=>false,libraryNotice:()=> '',phoneConnected:()=>true,dualEnabled:()=>false,phoneLabel:()=>'Telefon tilkopla',probeLabel:()=>'Nett svarar',probeFresh:()=>true,ggLabel:()=>'GG ikkje para',cacheLabel:()=> 'Lagra',levelLabel:()=> 'RX',selectedLevel:()=> 'rx',authLabel:()=>'GG ikkje para',authFresh:()=>false,status:'Ikkje sendt',cachedDay:'2026-12-02',day:()=> '2026-12-02',count:()=>1,planAt:i=>i===0?p:null,morePlans:true,busy:false,unavailable:0},
 pulswerk:{zone:()=>3,zoneTotal:()=>10,zoneSamples:[0,1,2,3,2,2,0],signalLabel:()=> 'Ventar på puls',current:142,bpm:v=>v==null?'--':v.toString(),samples:[100,120,130,null,140],average:130,maximum:160,calories:164,recordedMillis:42000,trainingEffect:2.7,validSamples:40,restChange:null},
 strength:{rows:[[0,5,100]],exercises:['Benkpress'],exercise:0,reps:5,load:100,kgText:()=> '25 kg',repeatEligible:()=>true,totalReps:()=>5,knownVolume:()=>125},
 prefs:{pageOrder:[16,11,3,26,27],eco:false,value:()=> 'På',saved:true,favorite:0},journal:{count:()=>1,canStart:()=>true,pendingCount:()=>1},fit:{status:'FIT LAGRA',needsSave:()=>false,detailsStatus:'Lagra'},
 pulseZones:false,sessionWorkSeconds:()=>42,partStatusLabel:()=> 'Del avslutta',homeChoice:0,homeTitle:()=>p.title,homeSubtitle:()=> 'Dagens WOD',libraryLabel:i=>i===0?p.title:i===1?'Oppdater frå GG':i===2?'Neste side':'',libraryMax:()=>2,programIndex:0,
 mmss:()=> '00:42',historyDate:()=> '02.12.2026',selectedHistory:()=>row,ghostDelta:()=>null,storageOk:true,savedResultStatus:()=> 'GG ventar på synk',pulse:142,touchTraining:false,finishReason:'stopped',discardChoice:0,discardError:false,discarding:false,deleteChoice:0,prefRow:0,prefWindow:()=>0,correctionCount:0,connectionChoice:0,editField:0,detailPos:0,itemIndex:0,dosePage:0,transitionUntil:0,resultField:0,reviewChoice:0,reviewPage:0,zeroSetPrompted:false,needsZeroSetReview:()=>false,canReviewSets:()=>true,reviewPart:()=>part,reviewMovement:()=>item,reviewPartNo:()=>0,reviewItem:0,reviewField:0,reviewReps:6,reviewRepsKnown:true,reviewKg:240,reviewCount:3,reviewNotice:null,lapScroll:0,field:0,archiveFault:false,recordNotice:null,setStartEpoch:null,roundMovement:0,previewGroup:0,
 dataPages(){return this.program.active?[2,16,11,3,26,27]:[2,11,3,26]},dataPageIndex(){return this.dataPages().indexOf(this.screen)},dataPageName(id){return ({16:"Øvingar",11:"Puls",3:"Rundar / sett",26:"Framdrift",27:"Øktplan"})[Math.abs(id)]},pageChoice:0,pageWindow:()=>0,pauseOptions:()=>['FORTSET','AVSLUTT DEL','AVSLUTT OKT'],pauseChoice:0,pauseWindow:()=>0,
 emomQuickState:()=>0,scheduledEmomQuickIndex:()=>-1,commandValid:()=>true,commandOptions:()=>['Tilbake','Timer','Puls','Rundar / sett'],commandWindow:()=>0,commandChoice:0};
 })()`,context);
}
test('all 32 actual rendering branches execute with bounded synthetic text and shapes',()=>{
 for(let screen=0;screen<=31;screen++){
  const v=fixture(screen),dc=makeDc();painter.render(dc,v,1000);
  assert.ok(dc.records.length>=2,'screen '+screen);
 }
});
test('timer, menu, confirmation and dense list variants render within the circle',()=>{
 for(const screen of [2,5,7,10,17,19,20,21,22,23,24]){
  for(let i=0;i<12;i++){
   const v=fixture(screen);v.engine.state=i%3;v.engine.mode=i%7;v.engine.prep=i%4===0;v.engine.prepUntil=4000;
   v.program.active=i%2===0;v.touchTraining=i%2===1;v.homeChoice=i%2;v.connectionChoice=i%4;v.discardChoice=i%2;v.deleteChoice=i%2;v.reviewChoice=i%3;v.reviewPage=i%2;v.editField=i%3;
   v.commandOpen=screen===19&&i%2===0;v.commandChoice=i%3;
   painter.render(makeDc(),v,1000);
  }
 }
});
test('field text stays out of +/- touch columns even for long exercise names',()=>{
 const dc=makeDc();painter.fieldValue(dc,73,'A very long exercise name that would overlap buttons',true);
 assert.ok(dc.records.length===1);assert.ok(dc.records[0].w<=108);
});
test('editor touch disabled during active workout and destructive choices use red',()=>{
 assert.match(app,/function tap\(x,y\)[\s\S]*?if\(engine.state==1&&!touchTraining&&\(screen==7\|\|screen==17\)\)/);
 assert.match(app,/function swipe\(direction\)[\s\S]*?if\(engine.state==1&&!touchTraining&&\(screen==7\|\|screen==17\)\)/);
 assert.match(app,/function hold\(x,y\)[\s\S]*?if\(engine.state==1&&!touchTraining&&\(screen==7\|\|screen==17\)\)/);
 assert.equal(painter.actionColor('Forkast'),painter.red);assert.equal(painter.actionColor('Slett'),painter.red);assert.equal(painter.actionColor('Start'),painter.accent);
});

test('1000 variable-length titles fit synthetic circular bounds',()=>{for(let i=0;i<1000;i++){const dc=makeDc();const title=('Øving '+i+' '+('Benkpress med stang '.repeat(i%12+1)));painter.titlePair(dc,117,title,0xffffff);assert.ok(dc.records.length>0);}});

test('zone distribution renders without clipping',()=>{const v=fixture(11);v.pulseZones=true;painter.render(makeDc(),v,1000);});

test('primary clock selects actual largest permitted number font',()=>{const dc=makeDc();painter.mainClock(dc,106,'00:42',0xffffff);assert.equal(dc.records[0].f,G.FONT_NUMBER_HOT);});
test('editor button geometry within circle across all fields',()=>{for(const result of [false,true])for(let i=0;i<(result?2:3);i++){painter.editorButtons(makeDc(),i,result);}});

test('pairing code and status fit the circular screen',()=>{const v=fixture(24);v.bridge.pairDisplay='7A3F92BC4D10';v.bridge.status='Vent på stadfesting';const dc=makeDc();painter.render(dc,v,1000);for(const group of ['7A3F','92BC','4D10'])assert.ok(dc.records.some(x=>x.t===group));});

test('GG history uses read-only summary and local-log destination',()=>{const v=fixture(25),dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(x=>x.t==='Treningslogg'));assert.ok(dc.records.some(x=>x.t==='Klokkelogg'));v.bridge.ggHistoryRow=()=>null;v.bridge.ggHistoryStatus='Ingen GG-økter';painter.render(makeDc(),v,1000);});

test('interval plan uses clock slot and never editable set cursor, including final rest',()=>{for(let n=1;n<=12;n++){const p=vm.runInContext('({items:Array.from({length:'+n+'},()=>({}))})',context);for(let k=0;k<100;k++){const e={mode:3,work:20,rest:10,slots:2*n,elapsed:()=>k*12345};assert.equal(painter.plannedIndex(p,e,0),Math.min(2*n-1,Math.floor(k*12345/30000))%n);}assert.equal(painter.plannedIndex(p,{mode:1,every:60,emomSets:12,elapsed:()=>0},0),0);}});

test('EMOM explicit slot groups, gaps, and rotations follow mobile semantics',()=>{const p=vm.runInContext('({items:[{slot:"1, 3 / 5"},{slot:"1;2"},{slot:""}]})',context);const e={mode:1,every:60,emomSets:6,elapsed:()=>0};for(const [slot,expect] of [[1,[0,1]],[2,[1]],[3,[0]],[4,[]],[5,[0]],[6,[]]]){e.elapsed=()=>60000*(slot-1);assert.deepEqual(Array.from(painter.plannedRows(p,e,0)),expect);}const q=vm.runInContext('({items:[{slot:""},{slot:""},{slot:""}]})',context);for(let k=0;k<6;k++){e.elapsed=()=>k*60000;assert.deepEqual(Array.from(painter.plannedRows(q,e,0)),[k%3]);}});

test('multi-exercise EMOM shows both scheduled names without claiming completed sets',()=>{const v=fixture(2);v.engine.mode=1;v.engine.elapsed=()=>0;const part=v.program.part();part.mode=1;part.format="EMOM";part.items=vm.runInContext('([{name:"Burpees",slot:"1",dose:"5 reps"},{name:"Jump rope",slot:"1",dose:"20 reps"}])',context);const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(x=>x.t==="Burpees"));assert.ok(dc.records.some(x=>x.t==="Jump rope"));});

// Exercise source-driven paths with each KZ design profile, including hidden graph and high contrast.
test('GIPFELWERK design profiles retain circular geometry across screens',()=>{for(const settings of [{accent:'orange',largeTimer:true,ring:true,showPulse:true,showNext:true,showGraph:true,highContrast:false},{accent:'white',largeTimer:false,ring:false,showPulse:false,showNext:false,showGraph:false,highContrast:true},{accent:'blue',largeTimer:true,ring:true,showPulse:true,showNext:false,showGraph:false,highContrast:true}])for(const screen of [2,11,13,16,19,22,26,27]){const v=fixture(screen);v.bridge.designValue=(key,fallback)=>settings[key]??fallback;const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.length>1);}});

test('FEINSCHLIFF timer header contains pulse independently of interval next exercise',()=>{const v=fixture(2);v.engine.mode=3;v.engine.state=1;v.program.part().mode=3;v.program.part().format='INTERVALL';const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(x=>x.type==='text'&&x.t.includes('142 bpm')));v.bridge.designValue=(key,fallback)=>key==='showPulse'?false:fallback;const off=makeDc();painter.render(off,v,1000);assert.ok(!off.records.some(x=>x.type==='text'&&x.t.includes('142 bpm')));});

test('home WOD hero and Økter og logg share exact visible geometry and input bounds',()=>{
 const rect=vm.runInContext('hgHomeRect',context),hit=vm.runInContext('hgHomeHit',context);
 for(let i=0;i<2;i++){
  const [x,y,w,h]=rect(i);
  assert.equal(hit(x+w/2,y+h/2),i);
  for(const a of [x,x+w])for(const b of [y,y+h])assert.ok(Math.hypot(a-130,b-130)<=127.5);
 }
 assert.equal(hit(130,130),0);assert.equal(hit(130,164),-1);assert.equal(hit(130,24),-1);assert.equal(hit(85,82),-1);assert.equal(hit(130,190),1);
 for(let selected=0;selected<2;selected++){
  const v=fixture(22);v.homeChoice=selected;const dc=makeDc();painter.render(dc,v,1000);
  for(const label of ['Økter og logg','Opne økt'])assert.ok(dc.records.some(x=>x.t===label),label);
 }
});

test('superset and For Time live screen includes dose and both actual movement names',()=>{
 const v=fixture(2);v.engine.mode=1;v.engine.elapsed=()=>0;v.program.part().mode=1;v.program.part().items=vm.runInContext('([{name:"Back squat",slot:"1",reps:6},{name:"Pendlay Row",slot:"1",reps:6}])',context);
 const dc=makeDc();painter.render(dc,v,1000);
 assert.ok(dc.records.some(x=>x.t==="6 × Back squat"));assert.ok(dc.records.some(x=>x.t==="6 × Pendlay Row"));
 v.engine.mode=4;v.program.part().mode=4;v.program.part().format='For Time';v.program.part().items=vm.runInContext('([{name:"Thruster",roundReps:[21,15,9]},{name:"Pull-up",roundReps:[21,15,9]}])',context);
 const fran=makeDc();painter.render(fran,v,1000);assert.ok(fran.records.some(x=>x.t==="21-15-9 × Thruster"));assert.ok(fran.records.some(x=>x.t==="21-15-9 × Pull-up"));
});

test('native progress arc is clockwise, non-wrapping at zero, and exact at quarter turns',()=>{for(const [fraction,end] of [[0,null],[0.001,null],[0.25,0],[0.5,270],[0.75,180],[1,null]]){const dc=makeDc();painter.ring(dc,fraction,0xffaa00);const arcs=dc.records.filter(x=>x.type==='arc');assert.equal(arcs.length,end==null?0:1);if(end!=null)assert.equal(arcs[0].end,end);}});

test('R10 review displays Garmin pulse and calories before saving, and unknown values remain unknown',()=>{
 const v=fixture(20),dc=makeDc();painter.render(dc,v,1000);
 for(const label of ['Snitt 130 · Maks 160','164 kcal','Lagre økt','Detaljar','Forkast'])assert.ok(dc.records.some(x=>x.t===label),label);
 v.pulswerk.calories=null;v.pulswerk.average=null;v.pulswerk.maximum=null;const missing=makeDc();painter.render(missing,v,1000);
 assert.ok(missing.records.some(x=>x.t==='Snitt -- · Maks --'));
 assert.ok(missing.records.some(x=>x.t==='Kcal · ikkje tilgjengeleg'));
 v.screen=29;for(const page of [0,1]){v.reviewPage=page;const detail=makeDc();painter.render(detail,v,1000);assert.ok(detail.records.some(x=>x.t===(page===0?'Registrer sett':'Tilbake')));}
});

test('after-entry pages show movement and count of explicitly added sets',()=>{const v=fixture(31),dc=makeDc();painter.render(dc,v,1000);for(const t of ['6 reps','60.00 kg','3 nye sett','Stadfest sett'])assert.ok(dc.records.some(x=>x.t===t),t);});

test('zero-set action labels fit the watch screen',()=>{for(const prompted of [false,true]){const v=fixture(20),dc=makeDc();v.needsZeroSetReview=()=>true;v.zeroSetPrompted=prompted;v.program.totalSets=()=>0;painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Lagre utan sett'))}});

// UHRWERK 3: design quality regression, using actual renderer and synthetic fonts.
test('home labels remain complete and debug version stays out of primary screen',()=>{
 for(let selected=0;selected<2;selected++){
  const v=fixture(22);v.homeChoice=selected;const dc=makeDc();painter.render(dc,v,1000);
  for(const label of ['Økter og logg','Opne økt'])assert.ok(dc.records.some(r=>r.t===label),label);
  assert.ok(!dc.records.some(r=>/R10|IQ|UP\/DOWN/.test(r.t??'')));for(const hidden of ['Økter','Timer','Treningslogg','Oppsett'])assert.ok(!dc.records.some(r=>r.t===hidden),hidden);
 }
});
test('interval screen has one interval counter and does not pretend untimed work has progress',()=>{
 const v=fixture(2);v.program.active=false;v.engine.mode=1;v.engine.state=1;v.engine.elapsed=()=>42000;
 const dc=makeDc();painter.render(dc,v,1000);
 assert.equal(dc.records.filter(r=>/intervall 1\/8/i.test(r.t??'')).length,1);
 v.engine.mode=5;v.engine.limit=()=>0;
 const untimed=makeDc();painter.render(untimed,v,1000);assert.equal(untimed.records.filter(r=>r.type==='arc').length,0);
});
test('primary training text occupies distinct vertical slots for single exercise, EMOM and Fran',()=>{
 for(const mode of [1,2,3,4,6]){
  const v=fixture(2);v.engine.mode=mode;v.engine.state=1;v.engine.prep=false;
  v.program.part().mode=mode;v.program.part().items=vm.runInContext('([{name:"Benkpress",dose:"5 reps · 25 kg",reps:5,sets:3}])',context);
  const dc=makeDc();painter.render(dc,v,1000);
  const text=dc.records.filter(r=>r.type==='text'&&r.y>=30&&r.y<=181&&r.x===130).sort((a,b)=>a.y-b.y);
  for(let i=1;i<text.length;i++)assert.ok(text[i].y-text[i-1].y>=(fonts[text[i].f]+fonts[text[i-1].f])/2-1,'overlap: '+text[i-1].t+' / '+text[i].t);
 }
});

test('preview always presents the GG start and never advertises experimental native paths',()=>{
 const v=fixture(13);v.program.active=false;
 for(const [eligible,ready,label] of [[false,false,'BACK · Økter'],[true,false,'BACK · Økter'],[true,true,'BACK · Økter']]){
  v.bridge.nativeWorkoutEligible=()=>eligible;v.bridge.nativeWorkoutReady=()=>ready;const dc=makeDc();painter.render(dc,v,1000);
  assert.ok(dc.records.some(x=>x.t===label));assert.ok(dc.records.some(x=>x.t==='Start økt'));assert.ok(!dc.records.some(x=>x.t==='MENU · Garmin'||x.t==='MENU · Start'));
 }
});
test('completion screen uses explicit Garmin versus local storage language',()=>{
 const v=fixture(5),dc=makeDc();painter.render(dc,v,1000);
 assert.ok(dc.records.some(x=>x.t==='Garmin-aktivitet lagra'));
 assert.ok(dc.records.some(x=>x.t==='Lagra på klokka'));
 v.storageOk=false;const bad=makeDc();painter.render(bad,v,1000);assert.ok(bad.records.some(x=>x.t==='Lagringsfeil'));
});

test('live action label is identical for touch and LAP, including start versus finish set',()=>{
 const v=fixture(2);v.engine.mode=6;v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5}])',context);
 v.setStartEpoch=null;assert.equal(painter.liveLapAction(v,v.engine),'Start sett');
 v.setStartEpoch=123;assert.equal(painter.liveLapAction(v,v.engine),'Sett ferdig');
 for(const touch of [true,false]){v.touchTraining=touch;const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t===(touch?'Sett ferdig':'LAP · Sett ferdig')))}
 v.program.part().warm=true;assert.equal(painter.liveLapAction(v,v.engine),'Runde');
 v.program.active=false;assert.equal(painter.liveLapAction(v,v.engine),'Same sett');
});

test('long elapsed clock never abbreviates digits',()=>{for(const s of ['00:42','120:59','1800:00','10000:59']){const dc=makeDc();painter.mainClock(dc,101,s,0xffffff);assert.ok(dc.records.some(r=>r.t===s));assert.ok(!dc.records.some(r=>r.t?.includes('…')))}});
test('completed prescribed strength does not prompt another set',()=>{const v=fixture(2);v.engine.mode=6;v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5}])',context);v.program.remainingSets=()=>0;assert.equal(painter.liveLapAction(v,v.engine),'Alle sett');v.touchTraining=false;const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Alle sett logga'))});
test('review reflects actual workout mode, not a universal set counter',()=>{const v=fixture(20);const p=v.program.part();p.id='main';p.mode=0;p.warm=false;v.program.plan.parts=vm.runInContext('[]',context);v.program.plan.parts.push(p);v.program.results=vm.runInContext('([{id:"main",rounds:7,extra:3,status:"completed"}])',context);v.program.totalSets=()=>0;assert.equal(painter.reviewSummary(v,v.engine),'7 rundar + 3 reps');const dc=makeDc();painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='7 rundar + 3 reps'));p.mode=4;v.program.results[0].status='time_cap';assert.equal(painter.reviewSummary(v,v.engine),'Tidsgrense nådd');p.mode=6;assert.equal(painter.reviewSummary(v,v.engine),'Setta ikkje logga');v.program.totalSets=()=>3;assert.equal(painter.reviewSummary(v,v.engine),'3 logga sett')});

// Garmin documented western font sizes; widths remain estimated, not measured CFT glyph metrics.
const nativeProfiles={fenix7pro:{1:19,2:28,3:31,4:37,5:40,6:99,7:72,8:59},vivoactive4:{1:19,2:27,3:30,4:35,5:40,6:83,7:55,8:48}};
test('actual device reference font heights keep labels and native focus visible',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const dc=makeDc(metrics,.43);painter.label(dc,53,'Arbeid',0xffffff);painter.focusRow(dc,130,'Fortset',true);painter.mainClock(dc,101,'00:42',0xffffff);assert.ok(dc.records.some(r=>r.t==='Arbeid'),device);assert.ok(dc.records.some(r=>r.t==='Fortset'),device);assert.equal(dc.records.find(r=>r.t==='00:42').f,G.FONT_NUMBER_MEDIUM);}});
test('documented font heights show real primary timer text and dose',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(2);v.engine.mode=6;v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5,dose:"5 reps · 50 kg"}])',context);v.touchTraining=false;v.setStartEpoch=null;const dc=makeDc(metrics,.43);painter.render(dc,v,1000);for(const value of ['00:42','Benkpress','6 reps · 50 kg','LAP · Start sett'])assert.ok(dc.records.some(r=>r.t===value),device+': '+value);}});

test('PIXELWERK solo stopwatch uses the largest native numeric font that fits',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(2);v.program.active=false;v.engine.mode=5;v.engine.limit=()=>0;const dc=makeDc(metrics,.40);painter.render(dc,v,1000);const n=dc.records.find(r=>r.t==='00:42');assert.ok(n,device);assert.equal(n.y,130);assert.equal(n.f,G.FONT_NUMBER_HOT);assert.ok(!dc.records.some(r=>r.type==='arc'));}});
test('PIXELWERK active geometry preserves complete strength name and load for both native profiles',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(2);v.engine.mode=6;v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5}])',context);const dc=makeDc(metrics,.40);painter.render(dc,v,1000);const rows=dc.records.filter(r=>r.type==='text'&&r.x===130&&r.y>=27&&r.y<=178).sort((a,b)=>a.y-b.y);for(let i=1;i<rows.length;i++)assert.ok(rows[i].y-rows[i-1].y>=(metrics[rows[i].f]+metrics[rows[i-1].f])/2,device+' '+rows[i-1].t+' / '+rows[i].t);assert.ok(rows.some(r=>r.t==='Benkpress'));assert.ok(rows.some(r=>r.t==='6 reps · 50 kg'));}});

// PXL03: native-height home labels, short and long title, library and preview remain visible.
test('PIXELWERK home has one actionable WOD and Økter og logg on both native profiles',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){for(const name of ['Eber Donner','Lang økt med fleire ord og øvingar']){const v=fixture(22);v.homeTitle=()=>name;v.bridge.authLabel=()=> 'GG klar';for(let focus=0;focus<2;focus++){v.homeChoice=focus;const dc=makeDc(metrics,.40);painter.render(dc,v,1000);for(const label of ['Opne økt','Økter og logg'])assert.ok(dc.records.some(r=>r.t===label),device+': '+label);const hero=dc.records.filter(r=>r.type==='text'&&r.x===130&&r.y>=91&&r.y<=159).sort((a,b)=>a.y-b.y);for(let i=1;i<hero.length;i++)assert.ok(hero[i].y-hero[i-1].y>=(metrics[hero[i].f]+metrics[hero[i-1].f])/2,device+' home '+hero[i-1].t+' / '+hero[i].t);}}}});
test('PIXELWERK library and preview retain actual plan name and explicit start',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(12);v.program.plan.title='Eber Donner';v.program.plan.parts[0].format='EMOM';let dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Eber Donner'),device+' library title');v.screen=13;v.program.part().items[0].name='Benkpress';dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Benkpress'),device+' preview title');assert.ok(dc.records.some(r=>r.t==='Start økt'),device+' preview start');}});

test('VIVOWERK history renders actual program sets, including unknown load and old archives',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(9);const row=v.selectedHistory();row.historySets=vm.runInContext('[["Benkpress",5,25],["Roing",8,null]]',context);let dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Benkpress'),device);assert.ok(dc.records.some(r=>r.t==='5 × 25.00 kg'),device);assert.ok(dc.records.some(r=>r.t==='Ventar på GG'),device);assert.ok(!dc.records.some(r=>r.t==='Slett lokalt'));v.detailPos=1;dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='8 × Ukjend kg'),device);row.historySets=null;row.programResult=vm.runInContext('({parts:[{sets:[{key:"0-0",reps:4,kg:20,confirmed:true}]}]})',context);v.detailPos=0;dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Ukjend øving'),device);assert.ok(dc.records.some(r=>r.t==='4 × 20.00 kg'),device);}});

test('VIVOWERK settings show separate readable labels and values with native font heights',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(6);v.prefs.touchRequired=true;v.prefs.value=i=>['Touch + 2 knappar','VIKTIGE','Standard'][i];let dc=makeDc(metrics,.40);painter.render(dc,v,1000);for(const value of ['Touch','Touch + 2 knappar','Signal','VIKTIGE','Energi','Standard'])assert.ok(dc.records.some(r=>r.t===value),device+' '+value);v.screen=28;dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Meir'),device);}});

// Native-size secondary screens: complete numeric value and no collision in the center text column.
test('PIXELWERK final numeric secondary pages preserve native-height hierarchy',()=>{
 for(const [device,metrics] of Object.entries(nativeProfiles)){
  for(const screen of [5,8,11,20,26]){
   const v=fixture(screen),dc=makeDc(metrics,.40);painter.render(dc,v,1000);
   const rows=dc.records.filter(r=>r.type==='text'&&r.x===130&&r.y<=184).sort((a,b)=>a.y-b.y);
   for(let i=1;i<rows.length;i++)assert.ok(rows[i].y-rows[i-1].y>=(metrics[rows[i].f]+metrics[rows[i-1].f])/2,device+' screen '+screen+' '+rows[i-1].t+' / '+rows[i].t);
   if([5,8,20].includes(screen))assert.ok(rows.some(r=>r.t==='00:42'),device+' numeric '+screen);
   if(screen===11)assert.ok(rows.some(r=>r.t==='142'),device+' pulse');
  }
 }
});
test('unknown zone distribution is not displayed as measured zero percentages',()=>{
 for(const [device,metrics] of Object.entries(nativeProfiles)){for(const screen of [11,29]){const v=fixture(screen);v.pulseZones=true;v.reviewPage=1;v.pulswerk.zoneTotal=()=>0;const dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.equal(dc.records.filter(r=>r.t==='--').length,5,device);assert.ok(!dc.records.some(r=>r.t==='0%'),device);}}
});

test('AMRAP timer shows actual prescribed movements and round count without inferring reps performed',()=>{for(const [device,metrics] of Object.entries(nativeProfiles)){const v=fixture(2);v.engine.mode=0;v.program.part().mode=0;v.program.part().format='AMRAP';v.program.part().items=vm.runInContext('([{name:"Burpees",reps:5},{name:"Air squat",reps:10},{name:"Roing",reps:8}])',context);const dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='5 × Burpees'),device);assert.ok(dc.records.some(r=>r.t==='10 × Air squat +1'),device);assert.ok(dc.records.some(r=>r.type==='text'&&r.t.includes('2 rundar')),device);}});

test('Venu 3S 390px font profile normalized to logical canvas: all 32 screens stay within the circle',()=>{
 const physical={1:32,2:40,3:47,4:53,5:63,6:142,7:100,8:77};
 const metrics=Object.fromEntries(Object.entries(physical).map(([k,h])=>[k,Math.ceil(h/1.5)]));
 for(let screen=0;screen<=31;screen++){const v=fixture(screen);v.prefs.touchRequired=true;v.touchTraining=true;const dc=makeDc(metrics,.40);painter.render(dc,v,1000);assert.ok(dc.records.length>=2,'Venu screen '+screen);}
 const v=fixture(2);v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5}])',context);v.prefs.touchRequired=true;v.touchTraining=true;
 const dc=makeDc(metrics,.40);painter.render(dc,v,1000);
 const rows=dc.records.filter(r=>r.type==='text'&&r.x===130&&r.y>=27&&r.y<=174).sort((a,b)=>a.y-b.y);
 for(let i=1;i<rows.length;i++)assert.ok(rows[i].y-rows[i-1].y>=(metrics[rows[i].f]+metrics[rows[i-1].f])/2,'Venu '+rows[i-1].t+' / '+rows[i].t);
 assert.ok(rows.some(r=>r.t==='Benkpress'&&physical[r.f]>=40),'Venu uses at least 40px exercise label');
 assert.ok(rows.some(r=>r.t==='00:42'&&physical[r.f]>=100),'Venu uses at least 100px timer');
 assert.ok(rows.some(r=>r.t==='6 reps · 50 kg'),'Venu retains dose');
});

test('save, details and discard each have unmistakable full-row focus and matching hit areas',()=>{
 for(const chosen of [0,1,2]){
  const v=fixture(20);v.reviewChoice=chosen;const dc=makeDc();const filled=[];let color;
  dc.setColor=c=>{color=c};const fill=dc.fillRoundedRectangle.bind(dc);
  dc.fillRoundedRectangle=(x,y,w,h,r)=>{fill(x,y,w,h,r);filled.push({x,y,w,h,color})};
  dc.drawRoundedRectangle=(x,y,w,h,r)=>fill(x,y,w,h,r);
  painter.render(dc,v,1000);
  const rows=filled.filter(r=>r.x===52&&r.w===156&&r.h===31);
  assert.equal(rows.length,1);assert.equal(rows[0].y,129+chosen*32);
  assert.equal(rows[0].color,chosen===2?painter.red:painter.accent);
  for(const label of ['Lagre økt','Detaljar','Forkast'])assert.ok(dc.records.some(r=>r.t===label),label)
 }
 assert.match(app,/hgReviewHit\(x,y,hgSimpleProfile\(\)\);if\(hitRow>=0\)\{reviewChoice=hitRow;select\(\);\}/)
 assert.match(face,/hgReviewRect\(k,hgSimpleProfile\(\)\)/)
})

test('large home phone glyph separates device phone connection and authenticated GG status',()=>{for(const [phone,verified] of [[true,true],[true,false],[false,true],[false,false]]){const v=fixture(22);v.bridge.phoneConnected=()=>phone;v.bridge.authFresh=()=>verified;const dc=makeDc();let pen=1;let color=0;const glyphs=[];const draw=dc.drawRoundedRectangle;dc.setPenWidth=w=>pen=w;dc.setColor=c=>color=c;dc.drawRoundedRectangle=(x,y,w,h,r)=>{draw.call(dc,x,y,w,h,r);glyphs.push({x,y,w,h,pen,color})};painter.render(dc,v,1000);const glyph=glyphs.find(r=>r.w===24&&r.h===36);assert.ok(glyph);assert.equal(glyph.pen,3);assert.equal(glyph.color,phone?(verified?painter.green:painter.accent):painter.dim);assert.ok(dc.records.some(r=>r.t===(phone?'Mobil på':'Mobil av')));assert.ok(dc.records.some(r=>r.t===(verified&&phone?'GG klar':'GG ukjend')));}});

 test('Venu Simple has one GG start, truthful cache label and readable pause/save actions',()=>{simpleProfile=true;try{for(const metrics of [fonts,...Object.values(nativeProfiles)]){for(const screen of [13,19,20,22]){const v=fixture(screen);v.prefs.touchRequired=true;v.homeSubtitle=()=> 'ELDRE DAGS-WOD';let dc=makeDc(metrics,.40);painter.render(dc,v,1000);const labels=dc.records.filter(r=>r.type==='text').map(r=>r.t);if(screen===13){assert.ok(labels.includes('Start økt'));assert.ok(!labels.includes('Start i GG'));assert.ok(!labels.includes('Start styrke'));}if(screen===22){assert.ok(labels.includes('Økter og logg'));assert.ok(labels.includes('ELDRE DAGS-WOD'));assert.ok(labels.includes('Mobil på'));assert.ok(labels.includes('GG ukjend'));}if(screen===19)assert.ok(labels.includes('Avslutt økt'));if(screen===20)assert.ok(labels.includes('Lagre økt'));}}}finally{simpleProfile=false}});

test('the local settings screen exposes actual mirror preference instead of a dead data-page link',()=>{
 for(const [device,metrics] of Object.entries(nativeProfiles)){
  for(const enabled of [false,true]){
   const v=fixture(6);v.prefRow=6;v.prefWindow=()=>4;v.bridge.dualEnabled=()=>enabled;
   const dc=makeDc(metrics,.40);painter.render(dc,v,1000);
   assert.ok(dc.records.some(r=>r.t==='Mobilvising'),device);
   assert.ok(dc.records.some(r=>r.t===(enabled?'På':'Av')),device);
   assert.ok(!dc.records.some(r=>r.t==='Datasider i GG'),device);
  }
 }
});

test('AMRAP shows a single score field when extra reps cannot be recorded',()=>{
 for(const metrics of Object.values(nativeProfiles)){
  for(const limit of [0,19]){
   const v=fixture(15);v.program.maxExtra=()=>limit;
   const dc=makeDc(metrics,.40);painter.render(dc,v,1000);
   assert.ok(dc.records.some(r=>r.t==='RUNDAR'));
   assert.equal(dc.records.some(r=>r.t==='EKSTRA REPS'),limit>0);
   assert.ok(dc.records.some(r=>r.t==='Stadfest'));
  }
 }
});

test('Venu measured strength displays ready, work, rest and complete without changing activity clock',()=>{
 const v=fixture(2),e=v.engine;
 v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:5}])',context);
 v.program.part().format='Styrke';v.touchTraining=true;
 v.mmss=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
 let count=0,remaining=3;e.lapCount=()=>count;v.program.remainingSets=()=>remaining;
 v.setStartEpoch=null;v.setStartTick=null;
 const check=(phase,seconds,now)=>{
  assert.deepEqual(Array.from(painter.measuredStrengthPhase(v,e,now)),[phase,seconds]);
  const dc=makeDc();painter.render(dc,v,now);
  assert.ok(dc.records.some(r=>r.t.includes(phase)),phase);
  assert.ok(dc.records.some(r=>r.t===v.mmss(seconds)),phase+' timer');
  assert.equal(e.elapsed(now),42000);
 };
 simpleProfile=true;
 try{
  check('Klar til sett',0,1000);
  v.setStartEpoch=123;v.setStartTick=1000;check('Arbeid',5,6500);
  v.setStartEpoch=null;v.setStartTick=null;count=2;remaining=1;check('Kvile',22,6500);
  remaining=0;check('Alle sett',42,6500);
  e.state=2;assert.equal(painter.measuredStrengthPhase(v,e,6500),null);
  e.state=1;e.mode=1;assert.equal(painter.measuredStrengthPhase(v,e,6500),null);
 }finally{simpleProfile=false;}
 e.mode=6;assert.equal(painter.measuredStrengthPhase(v,e,6500),null);
});

test('last-set correction editor has explicit save and cancel guidance',()=>{
 const v=fixture(32);v.program.part().items[0].name='Benkpress';v.correctionReps=7;v.correctionKg=110;v.correctionField=1;
 const dc=makeDc();painter.render(dc,v,1000);for(const t of ['Endre siste sett','7 reps','27.50 kg','Lagre retting','Avbryt'])assert.ok(dc.records.some(r=>r.t===t),t);
});

test('Venu result controls remain visible and separated on native-style font metrics',()=>{
 const v=fixture(20);simpleProfile=true;
 try{for(const choice of [0,1,2]){v.reviewChoice=choice;const dc=makeDc();painter.render(dc,v,1000);for(const t of ['Lagre økt','Detaljar','Forkast'])assert.ok(dc.records.some(r=>r.t===t),t);}}
 finally{simpleProfile=false;}
});

test('Venu uses visible full-sized start, pause, resume and cancel targets',()=>{
 const dc=makeDc(),drawn=[];const fill=dc.fillRoundedRectangle.bind(dc),stroke=dc.drawRoundedRectangle.bind(dc);
 dc.fillRoundedRectangle=(x,y,w,h,r)=>{fill(x,y,w,h,r);drawn.push([x,y,w,h]);};
 dc.drawRoundedRectangle=(x,y,w,h,r)=>{stroke(x,y,w,h,r);drawn.push([x,y,w,h]);};
 simpleProfile=true;
 try{
  for(const [id,label,active,expected] of [[2,'Start',true,[47,177,166,34]],[3,'Tilbake',false,[78,213,104,26]],[4,'Avbryt',false,[65,188,130,30]]]){
   drawn.length=0;painter.liveButton(dc,id,label,active);assert.ok(drawn.some(r=>r.join()===expected.join()),label);
  }
  drawn.length=0;painter.pauseButton(dc,42,66,176,38,'Fortset',false,false);assert.ok(drawn.some(r=>r.join()==='42,66,176,38'));
  drawn.length=0;painter.pauseButton(dc,53,156,154,38,'Avslutt økt',true,true);assert.ok(drawn.some(r=>r.join()==='53,156,154,38'));
 }finally{simpleProfile=false;}
});

test('Venu For Time renders prescribed rep count larger than the clock and advances displayed exercise',()=>{
 const v=fixture(2);const e=v.engine,p=v.program.part();p.format='FOR TIME';p.mode=e.mode=4;p.roundGoal=3;
 p.items=vm.runInContext('([{name:"Air squat",reps:10},{name:"Burpees",reps:5}])',context);e.lapCount=()=>0;v.touchTraining=true;
 simpleProfile=true;
 try{for(const [idx,n,name,next] of [[0,'10','Air squat','Neste: 5 × Burpees'],[1,'5','Burpees','Neste: 10 × Air squat']]){
  v.roundMovement=idx;const dc=makeDc();painter.render(dc,v,1000);
  for(const label of [n,name,next,'REPS'])assert.ok(dc.records.some(r=>r.t===label),label);
  assert.ok(fonts[dc.records.find(r=>r.t===n).f]>fonts[dc.records.find(r=>r.t==='00:42').f]);
  assert.equal(painter.liveLapAction(v,e),idx===0?'Neste øving':'Runde ferdig');
 }}finally{simpleProfile=false;}
});

test('Fenix 7 Pro uses measured strength phases and direct LAP finish with native MIP metrics',()=>{
 const v=fixture(2),e=v.engine;v.program.part().items=vm.runInContext('([{name:"Benkpress",sets:3,reps:6}])',context);v.program.part().format='STYRKE';v.touchTraining=false;
 v.mmss=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
 let remaining=1;v.program.remainingSets=()=>remaining;v.setStartEpoch=null;v.setStartTick=null;
 fenixProfile=true;
 try{
  let dc=makeDc(nativeProfiles.fenix7pro,.43);painter.render(dc,v,1000);
  assert.ok(dc.records.some(r=>r.t.includes('Kvile')));assert.ok(dc.records.some(r=>r.t==='00:22'));assert.ok(dc.records.some(r=>r.t==='LAP · Start sett'));
  remaining=0;dc=makeDc(nativeProfiles.fenix7pro,.43);painter.render(dc,v,1000);
  assert.ok(dc.records.some(r=>r.t==='LAP · Fullfør'));assert.equal(e.elapsed(1000),42000);
 }finally{fenixProfile=false;}
});

test('Fenix MIP rep-first retains time, next exercise, and full prescribed count',()=>{
 const v=fixture(2),p=v.program.part(),e=v.engine;p.mode=e.mode=4;p.roundGoal=3;p.format='FOR TIME';p.items=vm.runInContext('([{name:"Air squat",reps:21,roundReps:[21,15,9]},{name:"Burpees",reps:21,roundReps:[21,15,9]}])',context);
 e.lapCount=()=>1;v.roundMovement=0;v.touchTraining=false;fenixProfile=true;
 try{const dc=makeDc(nativeProfiles.fenix7pro,.43);painter.render(dc,v,1000);
  for(const t of ['15','REPS','Air squat','Neste: 15 × Burpees','00:42','LAP · Neste øving'])assert.ok(dc.records.some(r=>r.t===t),t);
  assert.ok(nativeProfiles.fenix7pro[dc.records.find(r=>r.t==='15').f]>nativeProfiles.fenix7pro[dc.records.find(r=>r.t==='00:42').f]);
 }finally{fenixProfile=false;}
});

test('Fenix UU pause uses complete labelled rows, focus shape and large font where it fits',()=>{
 const v=fixture(19);v.prefs.touchRequired=false;fenixProfile=true;
 try{
  for(let choice=0;choice<3;choice++){
   v.pauseChoice=choice;const dc=makeDc(nativeProfiles.fenix7pro,.40);const fills=[],outlines=[],lines=[];
   const fill=dc.fillRoundedRectangle.bind(dc),outline=dc.drawRoundedRectangle.bind(dc),line=dc.drawLine.bind(dc);
   dc.fillRoundedRectangle=(...r)=>{fills.push(r);fill(...r)};
   dc.drawRoundedRectangle=(...r)=>{outlines.push(r);outline(...r)};
   dc.drawLine=(...r)=>{lines.push(r);line(...r)};
   painter.render(dc,v,1000);
   for(const t of ['Fortset','Avslutt del','Avslutt økt'])assert.ok(dc.records.some(r=>r.t===t),t);
   assert.ok(fills.some(r=>r[1]===[66,111,156][choice]&&r[3]===38));
   assert.equal(outlines.filter(r=>r[3]===38).length,2);
   assert.ok(lines.length>=2);
   assert.equal(painter.dim,0xdddddd);
  }
 }finally{fenixProfile=false;}
});

test('Fenix and Venu selected WOD previews show real part sequence, direct start and readable detail',()=>{
 for(const device of ['fenix','venu']){
  fenixProfile=device==='fenix';simpleProfile=device==='venu';
  try{
   const v=fixture(13);v.program.plan.title='Eber Donner';
   const parts=vm.runInContext('([{warm:true,format:"Oppvarming"},{warm:false,format:"Styrke"},{warm:false,format:"AMRAP"}])',context);
   v.program.plan.parts=parts;
   let dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);
   for(const s of ['Eber Donner','1 · Oppvarming','2 · Styrke','3 · AMRAP','Start økt'])assert.ok(dc.records.some(r=>r.t===s),device+' '+s);
   v.previewGroup=-1;v.program.part().items[0].name='Benkpress';v.program.detailLine=()=> '3 × 6 · 50 kg';v.program.detailPages=()=>1;
   dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);
   for(const s of ['Benkpress','3 × 6 · 50 kg','Start økt'])assert.ok(dc.records.some(r=>r.t===s),device+' '+s);
  }finally{fenixProfile=false;simpleProfile=false;}
 }
});

test('GOLD overview uses larger measured text for short part names and does not hide additional parts',()=>{
 const v=fixture(13);v.program.plan.title='Fran';v.program.plan.parts=vm.runInContext('([{warm:true,format:"Oppvarming"},{warm:false,format:"Styrke"},{warm:false,format:"AMRAP"},{warm:false,format:"For time"}])',context);
 fenixProfile=true;try{
  let dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);
  const row=dc.records.find(r=>r.t==='2 · Styrke');assert.ok(row);assert.ok(nativeProfiles.fenix7pro[row.f]>=28);
  assert.ok(dc.records.some(r=>r.t.includes('Fleire delar')));
  v.previewGroup=1;dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);
  assert.ok(dc.records.some(r=>r.t==='4 · For time'));assert.ok(dc.records.some(r=>r.t==='Start økt'));
 }finally{fenixProfile=false;}
});

test('G06 preview then AMRAP result never shadows drawing method',()=>{
 const v=fixture(13);v.program.plan.title='Fran';fenixProfile=true;
 try{
  painter.render(makeDc(nativeProfiles.fenix7pro,.4),v,1000);
  assert.equal(typeof painter.text,'function');
  v.screen=15;const dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);
  assert.ok(dc.records.some(r=>r.t==='RUNDAR'));assert.ok(dc.records.some(r=>r.t==='Stadfest'));
 }finally{fenixProfile=false;}
});
test('G08 recognised exercise glyphs are bounded and unknown movement never gets misleading illustration',()=>{
 const cases=[['Benkpress',1],['Air squat',2],['Roing',3],['Burpees',4],['Markløft',5],['Ukjend øving',0]];
 for(const [name,kind] of cases){
  assert.equal(painter.exerciseGlyphKind(vm.runInContext(JSON.stringify(name),context)),kind);
  const dc=makeDc(nativeProfiles.fenix7pro,.4);let lines=0;const draw=dc.drawLine.bind(dc);
  dc.drawLine=(...args)=>{lines++;draw(...args)};
  if(kind>0)painter.exerciseGlyph(dc,kind,130,171);
  assert.equal(lines>0,kind>0);
 }
 const v=fixture(13);v.previewGroup=-1;v.program.part().items[0].name='Benkpress';v.program.detailPages=()=>1;
 fenixProfile=true;try{const dc=makeDc(nativeProfiles.fenix7pro,.4);painter.render(dc,v,1000);assert.ok(dc.records.some(r=>r.t==='Benkpress'));assert.ok(dc.records.some(r=>r.t==='Start økt'));}finally{fenixProfile=false;}
});

test('Native strength readiness is readable in the existing overview without replacing Start økt',()=>{
 try{
  for(const [device,metrics] of Object.entries({...nativeProfiles,venu3s:fonts})){
   fenixProfile=device==='fenix7pro';simpleProfile=device==='venu3s';
   const v=fixture(13);v.program.plan.parts.splice(1);v.bridge.nativeWorkoutHint=()=> 'Garmin klar · meny';
   const dc=makeDc(metrics,.40);painter.render(dc,v,1000);
   assert.ok(dc.records.some(r=>r.t==='Garmin klar · meny'),device);
   assert.ok(dc.records.some(r=>r.t==='Start økt'),device);
  }
 }finally{fenixProfile=false;simpleProfile=false;}
});

 test('native Garmin strength offer is visible before download on eligible overview',()=>{
 try{for(const device of ['fenix7pro','venu3s']){
 fenixProfile=device==='fenix7pro';simpleProfile=device==='venu3s';
 const v=fixture(13);v.program.plan.parts.splice(1);v.bridge.nativeWorkoutHint=()=> 'Garmin styrke · meny';
 const dc=makeDc(device==='fenix7pro'?nativeProfiles.fenix7pro:fonts,.40);painter.render(dc,v,1000);
 assert.ok(dc.records.some(r=>r.t==='Garmin styrke · meny'),device);
 assert.ok(dc.records.some(r=>r.t==='Start økt'),device);
 }}finally{fenixProfile=false;simpleProfile=false;}
 });

test('cached GG history shows transport failure, with local history still reachable',()=>{const v=fixture(25),dc=makeDc();v.bridge.ggHistoryFailed=()=>true;v.bridge.ggHistoryStatus='GG nettfeil';painter.render(dc,v,1000);assert.ok(dc.records.some(x=>x.t==='GG nettfeil'));assert.ok(dc.records.some(x=>x.t==='Klokkelogg'));});

test('Venu live set footer cannot cancel by tap; visible save and right swipe remain distinct',()=>{
 const delegate=app.slice(app.indexOf('class HandgelenkDelegate'));
 const bind=(src,name)=>{
  const from=src.indexOf('    function '+name+'('),a=src.indexOf('(',from),b=src.indexOf(')',a),begin=src.indexOf('{',b);assert.ok(from>=0);
  let d=1,end=begin+1;while(d){if(src[end]==='{')d++;else if(src[end]==='}')d--;end++;}
  return vm.runInContext('(function('+src.slice(a+1,b)+'){with(this){'+src.slice(begin+1,end-1)+'}})',context);
 };
 const ownUi=context.Ui,ownSys=context.Sys;
 context.Ui={requestUpdate(){},SWIPE_RIGHT:1};context.Sys={getTimer:()=>10000};simpleProfile=true;
 try{
  const v=fixture(17),dc=makeDc();v.touchTraining=true;v.displaySide=390;v.displayX=0;v.displayY=0;
  let cancelled=0,saved=null,cleared=0;
  v.program.cancelEdit=()=>{cancelled++;v.program.reps=6};
  v.program.reps=7;v.acceptGesture=()=>true;v.cancelPrimary=()=>{};
  v.clearSetTiming=()=>{cleared++};v.confirmPlanSet=()=>{saved=v.program.reps;v.screen=2};
  v.editTouch=()=>false;
  for(const n of ['tap','swipe','back','logicalTouch','trainingTouchBlocked'])v[n]=bind(app,n).bind(v);
  const d={view:v,suppressHoldTap:()=>false};
  const tap=(x,y)=>bind(delegate,'onTap').call(d,{getCoordinates:()=>[x,y]});
  const right=()=>bind(delegate,'onSwipe').call(d,{getDirection:()=>context.Ui.SWIPE_RIGHT});
  painter.render(dc,v,1000);
  assert.ok(dc.records.some(x=>x.t==='Lagre sett'));
  tap(195,351); // 390 px watch, footer at normalized (130,234).
  assert.deepEqual({screen:v.screen,cancelled,cleared,reps:v.program.reps},{screen:17,cancelled:0,cleared:0,reps:7});
  assert.ok(dc.records.some(x=>x.t==='Sveip høgre'));
  tap(195,300);assert.equal(saved,7);assert.equal(v.screen,2);
  v.screen=17;v.program.reps=8;right();
  assert.deepEqual({screen:v.screen,cancelled,cleared,reps:v.program.reps,saved},{screen:2,cancelled:1,cleared:1,reps:6,saved:7});
 }finally{simpleProfile=false;context.Ui=ownUi;context.Sys=ownSys}
});
