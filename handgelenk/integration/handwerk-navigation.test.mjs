import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../source/HandgelenkApp.mc',import.meta.url),'utf8');
function method(name,args,next){
 const marker='    function '+name+'('+args+')', end='    function '+next+'(';
 const from=source.indexOf(marker);assert.ok(from>=0,name);
 const body=source.slice(source.indexOf('{',from)+1,source.indexOf(end,from)).trim().slice(0,-1);
 return vm.runInNewContext('(function('+args+'){with(this){'+body.replaceAll('=>',':')+'}})',{Ui:{requestUpdate(){}},Sys:{getTimer:()=>10000},minValue:Math.min,maxValue:Math.max,idiv:(a,b)=>Math.trunc(a/b),hgMeasuredStrengthProfile:()=>false});
}
const adjust=method('adjust','delta','select'),select=method('select','','back');
test('physical keys reach both home choices and safe discard defaults',()=>{
 let opened=[];
 const v={screen:22,homeChoice:0,homeAction(){opened.push(this.homeChoice)},discarding:false,discardChoice:0,discardWorkout(){opened.push('discard')},back(){opened.push('cancel')},reviewChoice:0,askDiscard(){opened.push('ask')},finishRecording(){opened.push('save')}};
 for(let i=0;i<2;i++){select.call(v);adjust.call(v,1)}
 assert.deepEqual(opened,[0,1]);assert.equal(v.homeChoice,0);adjust.call(v,-1);assert.equal(v.homeChoice,1);v.screen=23;select.call(v);assert.equal(opened.at(-1),'cancel');adjust.call(v,1);select.call(v);assert.equal(opened.at(-1),'discard');
 v.screen=20;v.reviewChoice=0;v.openReviewDetails=()=>opened.push('details');adjust.call(v,1);select.call(v);assert.equal(opened.at(-1),'details');adjust.call(v,1);select.call(v);assert.equal(opened.at(-1),'ask');
});
test('physical START advances through set fields and never requires MENU',()=>{
 let saved=0;const v={screen:17,editField:0,confirmPlanSet(){saved++}};
 select.call(v);assert.equal(v.editField,1);select.call(v);assert.equal(v.editField,2);assert.equal(saved,0);select.call(v);assert.equal(saved,1);
});
test('discard intent precedes native discard and failed discard never resets or saves',()=>{
 const discard=method('discardWorkout','','undoLast');
 const events=[];
 const v={sessionId:'a',discarding:false,discardError:false,reviewReady:true,journal:{markDiscard(){events.push('intent');return true},clearDiscard(){events.push('clear');return true}},fit:{discardWorkout(){events.push('native');return false}},};
 discard.call(v);assert.deepEqual(events,['intent','native']);assert.equal(v.discarding,true);assert.equal(v.discardError,true);assert.equal(v.sessionId,'a');
});

test('pause options omit impossible actions and default to resume',()=>{
 const v={engine:{lapCount:()=>0,mode:0},program:{active:false}};
 // Monkey C array add/size are shimmed only for this method.
 const raw=source.slice(source.indexOf('function pauseOptions(){')+'function pauseOptions(){'.length,source.indexOf('function pauseWindow(){')).trim().slice(0,-1);
 const fn=vm.runInNewContext('(function(){with(this){'+raw.replaceAll('.add(','.push(')+'}})');
 assert.deepEqual(Array.from(fn.call(v)),['FORTSET','AVSLUTT OKT']);
 v.engine.lapCount=()=>1;v.engine.mode=6;v.program={active:true,lastPart:()=>true,part:()=>({warm:false})};
 assert.deepEqual(Array.from(fn.call(v)),['FORTSET','AVSLUTT OKT']);v.program.lastPart=()=>false;assert.ok(Array.from(fn.call(v)).includes('AVSLUTT OKT'));
});

test('preview browses every part, not only first; start resets part index',()=>{
 const parts=[{items:[{},{}]},{items:[{}]},{items:[{},{}]}];
 const v={screen:13,itemIndex:0,dosePage:0,program:{partIndex:0,part(){return parts[this.partIndex]},lastPart(){return this.partIndex===parts.length-1},next(){this.partIndex++},detailPages:()=>1}};
 // Monkey C array size() is the sole VM compatibility shim for this branch.
 for(const p of parts)p.items.size=()=>p.items.length;
 for(let i=0;i<4;i++)adjust.call(v,1);
 assert.equal(v.program.partIndex,2);assert.equal(v.itemIndex,1);
 for(let i=0;i<4;i++)adjust.call(v,-1);
 assert.equal(v.program.partIndex,0);assert.equal(v.itemIndex,0);
 assert.match(source,/program\.partIndex=0;program\.active=true;configurePart/);
});
test('discard confirmation freezes scheduled automatic transition',()=>{
 const ask=method('askDiscard','','discardWorkout');
 const v={screen:14,transitionUntil:15000,discardRest:0,discardChoice:1,discardError:false};
 ask.call(v);assert.equal(v.screen,23);assert.equal(v.transitionUntil,0);assert.equal(v.discardRest,5000);assert.equal(v.discardChoice,0);
});

test('Meir opens the existing command menu; all secondary destinations remain accessible',()=>{
 const home=method('homeAction','','openWods');let count=0;
 home.call({homeChoice:1,openCommand(){count++}});assert.equal(count,1);
 for(const label of ['Tildelte økter','WOD-bibliotek','Fri trening','Treningslogg','Klokka mi','Innstillingar'])assert.ok(source.includes('opts.add("'+label+'")'),label);
 assert.match(source,/function goHome\(\)\{bridge.restoreFirst\(\);homeChoice=0;/);
});


test('touch debounce accepts first gesture even with a negative Garmin uptime and recovers after timer reset',()=>{
 const raw=source.slice(source.indexOf('    function acceptGesture()'),source.indexOf('    // Touch-first devices must'));
 const body=raw.slice(raw.indexOf('{')+1,raw.lastIndexOf('}'));let now=-2000000000;
 const fn=vm.runInNewContext('(function(){with(this){'+body+'}})',{Sys:{getTimer:()=>now},tickDelta:(a,b)=>(a-b)|0,hgSimpleProfile:()=>false});
 const v={lastGesture:null};assert.equal(fn.call(v),true);now+=10;assert.equal(fn.call(v),false);now+=300;assert.equal(fn.call(v),true);now=-2147483640;assert.equal(fn.call(v),true);
});
test('single working START button navigates pause and review without touch or automatic destructive actions',()=>{
 let simple=false;
 function readMethod(name){const at=source.indexOf('    function '+name+'('),start=source.indexOf('{',at);let end=start+1,depth=1;while(depth){if(source[end]==='{')depth++;else if(source[end]==='}')depth--;end++;}const args=source.slice(source.indexOf('(',at)+1,source.indexOf(')',at));return vm.runInNewContext('(function('+args+'){with(this){'+source.slice(start+1,end-1)+'}})',{Ui:{requestUpdate(){}},tickDelta:(a,b)=>(a-b)|0,hgSimpleProfile:()=>simple});}
 let selected=[];const v={prefs:{touchRequired:true},commandOpen:false,discarding:false,screen:19,pauseChoice:0,reviewChoice:0,primaryAt:null,primaryScreen:-1,primaryChoice:-1,adjust(d){if(this.screen===19)this.pauseChoice=(this.pauseChoice+d)%3;else this.reviewChoice=(this.reviewChoice+d)%3},select(){selected.push([this.screen,this.primaryChoiceNow()])}};
 for(const name of ['primaryChoiceNow','cancelPrimary','primaryEligible','primaryPress','primaryTick'])v[name]=readMethod(name);
 v.primaryPress(1000);v.primaryPress(1200);v.primaryTick(1800);assert.equal(v.pauseChoice,1);assert.deepEqual(selected,[]);
 v.primaryPress(2000);v.primaryPress(2200);assert.equal(v.pauseChoice,2);v.primaryPress(3000);v.primaryTick(3450);assert.deepEqual(selected,[]);v.primaryTick(3500);assert.deepEqual(selected,[[19,2]]);
 v.screen=20;v.primaryPress(4000);assert.deepEqual(selected,[[19,2],[20,0]]);v.primaryTick(4500);assert.equal(selected.length,2);
 v.reviewChoice=1;v.primaryPress(5000);v.screen=2;v.primaryTick(5600);assert.equal(selected.length,2);
 v.prefs.touchRequired=false;v.screen=19;v.primaryPress(6000);assert.equal(selected.length,3);
 // Venu: one press selects immediately; no delayed or double-press navigation.
 simple=true;v.prefs.touchRequired=true;v.pauseChoice=0;v.primaryPress(7000);assert.equal(v.primaryAt,null);assert.deepEqual(selected.at(-1),[19,0]);assert.equal(selected.length,4);
 v.primaryTick(7500);assert.equal(selected.length,4);
 v.screen=20;v.reviewChoice=0;v.primaryPress(8000);assert.deepEqual(selected.at(-1),[20,0]);assert.equal(selected.length,5);v.primaryTick(8500);assert.equal(selected.length,5);
});

test('last-set correction updates the existing row, preserves timing and never records another lap',()=>{
 function extract(name){const at=source.indexOf('    function '+name+'('),start=source.indexOf('{',at);let end=start+1,d=1;while(d){if(source[end]==='{')d++;else if(source[end]==='}')d--;end++;}const args=source.slice(source.indexOf('(',at)+1,source.indexOf(')',at));return vm.runInNewContext('(function('+args+'){with(this){'+source.slice(start+1,end-1)+'}})',{Ui:{requestUpdate(){}}});}
 const row={key:'a',reps:5,kg:25,confirmed:true,timing:{offsetSeconds:2,durationSeconds:20}};
 const other={key:'a',reps:6,kg:20};const rows=[other,row];rows.size=()=>rows.length;
 let notes=0,prefills=0,saved=0,ok=true;
 const v={screen:32,correctionRow:row,correctionReps:7,correctionKg:110,correctionCount:0,canCorrectLastSet:()=>true,
 program:{rows,prefill(){prefills++;}},fit:{noteCorrection(){notes++;},lapWithDetail(){throw Error('no lap');}},
 checkpoint(){saved++;return ok;},vibrate(){},cancelLastSetCorrection:extract('cancelLastSetCorrection')};
 const save=extract('saveLastSetCorrection');
 save.call(v);assert.equal(row.reps,7);assert.equal(row.kg,27.5);assert.deepEqual(row.timing,{offsetSeconds:2,durationSeconds:20});assert.equal(rows.length,2);assert.equal(other.reps,6);assert.equal(v.correctionCount,1);assert.equal(notes,1);assert.equal(prefills,1);assert.equal(v.screen,2);
 v.screen=32;v.correctionRow=row;v.correctionReps=8;v.correctionKg=120;ok=false;
 save.call(v);assert.equal(row.reps,7);assert.equal(row.kg,27.5);assert.equal(v.correctionCount,1);assert.equal(notes,1);assert.equal(saved,2);
 v.screen=32;v.correctionRow=other;ok=true;save.call(v);assert.equal(saved,2);assert.equal(other.reps,6);
 v.screen=32;v.correctionRow=row;v.correctionReps=7;v.correctionKg=110;save.call(v);assert.equal(saved,2);
});

test('cancelled preparation in a later WOD block preserves prior work and offers review',()=>{
 const back=method('back','','mmss');
 const v={screen:2,engine:{state:0,prep:true},program:{active:true,finished:false},sessionId:'saved-session',discardRest:0,transitionUntil:0,planMenuFrom:0,partialFinish:false,finishReason:'stopped',
  askDiscard(){throw Error('must not offer whole-workout discard');},openReview(){this.screen=20;}};
 back.call(v);assert.equal(v.engine.prep,false);assert.equal(v.screen,2);
 back.call(v);assert.equal(v.screen,18);assert.equal(v.planMenuFrom,2);assert.equal(v.sessionId,'saved-session');
 back.call(v);assert.equal(v.screen,2);assert.equal(v.program.finished,false);
 back.call(v);select.call(v);assert.equal(v.screen,20);assert.equal(v.program.finished,true);assert.equal(v.finishReason,'incomplete');assert.equal(v.sessionId,'saved-session');
 const first={screen:2,engine:{state:0,prep:false},program:{active:true},sessionId:null};back.call(first);assert.equal(first.screen,13);assert.equal(first.program.active,false);
});
test('duplicate part completion cannot repeat transition, recording or review',()=>{
 const end=method('endPart','status','recordPart'),record=method('recordPart','','startNextPart');
 for(const flags of [{active:false},{partRecorded:true},{finished:true}]){
  const v={screen:2,program:{active:true,...flags},clearSetTiming(){throw Error('duplicate end');}};
  end.call(v,'completed');record.call(v);
 }
 const waiting={screen:15,program:{active:true,partRecorded:false,finished:false},clearSetTiming(){throw Error('pending score must not be reset');}};
 end.call(waiting,'completed');
});

test('all seven timer modes preserve one completed block and require explicit AMRAP score review',()=>{
 const end=method('endPart','status','recordPart'),record=method('recordPart','','startNextPart');
 for(let mode=0;mode<7;mode++){
  for(const last of [false,true]){
   for(const reason of ['completed','incomplete',...(mode===4?['time_cap']:[])]){
    const status={equals:s=>s===reason};
    let records=0,checkpoints=0,reviews=0,pauses=0;
    const part={mode,warm:false,transition:0};
    const program={active:true,finished:false,partRecorded:false,rounds:0,extra:0,part:()=>part,lastPart:()=>last,
     record(seconds,st,laps){assert.equal(seconds,42);assert.equal(st,status);assert.deepEqual(laps,[10,20]);this.partRecorded=true;records++;}};
    const v={screen:2,program,engine:{state:1,accumulated:42000,laps:[10,20],emomSets:8,lapCount:()=>2,finish(){this.state=3;}},
      pendingPartStatus:null,partialFinish:false,finishReason:'stopped',resultField:0,transitionUntil:0,
      clearSetTiming(){},captureActivityTotals(){},fit:{pause(){pauses++;}},checkpoint(){checkpoints++;},vibrate(){},
      openReview(){reviews++;this.screen=20;},recordPart:record};
    end.call(v,status);
    assert.equal(pauses,1);
    if(mode===0){assert.equal(v.screen,15);assert.equal(records,0);assert.equal(program.rounds,2);program.extra=3;end.call(v,status);assert.equal(program.extra,3);record.call(v);}
    assert.equal(records,1);assert.equal(v.screen,last?20:14);assert.equal(reviews,last?1:0);
    assert.equal(program.finished,last);
    if(last)assert.equal(v.finishReason,reason==='incomplete'?'incomplete':reason==='time_cap'?'time_cap':'stopped');
    if(mode===1&&reason==='completed')assert.equal(program.rounds,8);
    if(!last)assert.ok(checkpoints>=1);
    end.call(v,status);record.call(v);assert.equal(records,1);assert.equal(pauses,1);
   }
  }
 }
});

test('explicit For Time movement progression registers only a completed full round',()=>{
 const fn=method('sequentialRoundAction','now','timedStrength');
 let laps=0,fitLaps=0,ends=0,checkpoints=0,allow=true;
 const p={items:Object.assign([{reps:10},{reps:5}],{size(){return this.length}}),roundGoal:2};
 const v={roundMovement:0,engine:{state:1,prep:false,mode:4,registerLap(){if(!allow)return false;laps++;return true;},lapCount:()=>laps},program:{active:true,part:()=>p,rounds:0},hgSequentialRound:()=>true,fit:{lap(){fitLaps++;}},endPart(){ends++;},checkpoint(){checkpoints++;},storageOk:true,vibrate(){}};
 assert.equal(fn.call(v,1000),true);assert.equal(v.roundMovement,1);assert.equal(laps,0);
 allow=false;fn.call(v,1200);assert.equal(v.roundMovement,1);assert.equal(laps,0);
 allow=true;fn.call(v,3000);assert.equal(v.roundMovement,0);assert.equal(laps,1);assert.equal(fitLaps,1);assert.equal(checkpoints,1);
 fn.call(v,5000);fn.call(v,7000);assert.equal(laps,2);assert.equal(fitLaps,2);assert.equal(ends,1);
 v.engine.state=2;assert.equal(fn.call(v,8000),false);
});
test('Venu completed strength opens review or transition directly without extra lap',()=>{
 const fn=method('timedSetAction','','fastSet');let ended=0;
 const v={engine:{state:1},program:{remainingSets:()=>0,totalSets:()=>3},timedStrength:()=>true,hgMeasuredStrengthProfile:()=>true,endPart:s=>{assert.equal(s,'completed');ended++;},vibrate(){throw Error('unexpected vibration')}};
 fn.call(v);assert.equal(ended,1);
});

test('manual end distinguishes completed prescribed work from incomplete sets or rounds',()=>{
 const status=method('manualPartStatus','now','pauseAction');
 const v={engine:{mode:4,limit:()=>120000,elapsed:()=>42000,lapCount:()=>2},program:{part:()=>({roundGoal:3}),remainingSets:()=>1},timedStrength:()=>false};
 assert.equal(status.call(v,10000),'incomplete');v.engine.lapCount=()=>3;assert.equal(status.call(v,10000),'completed');
 v.engine.mode=6;v.timedStrength=()=>true;assert.equal(status.call(v,10000),'incomplete');v.program.remainingSets=()=>0;assert.equal(status.call(v,10000),'completed');
 v.engine.mode=0;assert.equal(status.call(v,10000),'incomplete');
});
test('last-set editor focus and minus do not turn an unknown load into zero',()=>{
 const fn=method('changeLastSetCorrection','field,delta','cancelLastSetCorrection');
 const v={correctionKg:-1,correctionReps:6,program:{weightStep:10}};
 fn.call(v,2,0);assert.equal(v.correctionKg,-1);fn.call(v,2,-1);assert.equal(v.correctionKg,-1);fn.call(v,2,1);assert.equal(v.correctionKg,0);
});

test('overview pages cover every part, then every dose; reverse navigation returns to overview',()=>{
 const fn=method('adjustPreview','delta','adjust');
 const parts=Array.from({length:7},(_,i)=>({items:Object.assign([{id:i},{id:i}],{size(){return this.length}})}));parts.size=()=>parts.length;
 const v={previewGroup:0,itemIndex:0,dosePage:0,program:{plan:{parts},partIndex:0,part(){return parts[this.partIndex]},lastPart(){return this.partIndex===6},next(){this.partIndex++},detailPages:()=>2}};
 fn.call(v,1);assert.equal(v.previewGroup,1);fn.call(v,1);assert.equal(v.previewGroup,2);fn.call(v,1);assert.equal(v.previewGroup,-1);
 for(let i=0;i<27;i++)fn.call(v,1);
 assert.deepEqual([v.program.partIndex,v.itemIndex,v.dosePage],[6,1,1]);fn.call(v,1);assert.deepEqual([v.program.partIndex,v.itemIndex,v.dosePage],[6,1,1]);
 for(let i=0;i<28;i++)fn.call(v,-1);assert.equal(v.previewGroup,2);assert.equal(v.program.partIndex,0);
 fn.call(v,-1);fn.call(v,-1);assert.equal(v.previewGroup,0);
});


test('bounded multi-row strength cannot log surplus sets and completes the part after the last confirmed row',()=>{
 const confirm=method('confirmPlanSet','','captureActivityTotals');
 let laps=0,ended=0,checkpoints=0,fitLaps=0;const counts=[0,0];
 const items=[{sets:1},{sets:1}];items.size=()=>items.length;
 const program={ex:0,repsKnown:true,part:()=>({warm:false,items}),totalSets:()=>counts[0]+counts[1],plannedStrengthRemaining:()=>2-counts[0]-counts[1],remainingSets(){return 1-counts[this.ex]},confirmSet(){counts[this.ex]++},advanceSet(){if(this.ex===0&&counts[0]===1){this.ex=1}},lapText:()=>''};
 const v={engine:{state:1,mode:6,registerLap(){laps++;return true}},program,setTiming:null,clearSetTiming(){},fit:{lapWithDetail(){fitLaps++}},checkpoint(){checkpoints++},vibrate(){},storageOk:true,screen:17,endPart(s){assert.equal(s,'completed');ended++;this.screen=14;this.engine.state=3}};
 confirm.call(v);assert.deepEqual(counts,[1,0]);assert.equal(program.ex,1);assert.equal(ended,0);
 program.ex=0;confirm.call(v);assert.deepEqual(counts,[1,0]);assert.equal(laps,1);
 program.ex=1;confirm.call(v);assert.deepEqual(counts,[1,1]);assert.equal(ended,1);assert.equal(v.screen,14);
 for(let i=0;i<7;i++)confirm.call(v);
 assert.equal(laps,2);assert.equal(fitLaps,2);assert.equal(ended,1);assert.equal(checkpoints,1);
});

test('BEDIENWERK free training opens native Menu2 only while idle, retaining existing configuration',()=>{
 assert.match(source,/function openFreeTraining\(\)\{[^]*?if\(!nativeCommandEligible\(\)\|\|!\(Ui has :Menu2\)\)\{return;\}[^]*?factory\.create\("FRI TRENING"\)[^]*?new HgFreeTrainingDelegate/)
 assert.match(source,/choice\.equals\(i\.toString\(\)\)\)\{engine\.mode=i;select\(\);return;\}/)
 assert.match(source,/choice\.equals\("Fri trening"\)\)\{openFreeTraining\(\);\}/)
})

test('a finished timed strength prescription cannot append a fourth live set through the editor',()=>{
 const open=method('openPlanSet','','confirmPlanSet'),confirm=method('confirmPlanSet','','captureActivityTotals');
 const raw=source.slice(source.indexOf('function commandOptions(){')+'function commandOptions(){'.length,source.indexOf('function closeCommand(){')).trim().slice(0,-1);
 const menu=vm.runInNewContext('(function(){with(this){'+raw.replaceAll('.add(','.push(')+'}})');
 const planMode={warm:false,items:Object.assign([{sets:3}],{size(){return this.length}})};
 let saved=2,editorOpens=0,laps=0,cues=0;
 const v={engine:{state:1,prep:false,mode:6,registerLap(){laps++;return true;}},
  program:{active:true,partRecorded:false,repsKnown:true,part:()=>planMode,totalSets:()=>saved,remainingSets:()=>3-saved,beginEdit(){editorOpens++},confirmSet(){saved++},advanceSet(){},lapText:()=>''},
  screen:2,editField:0,discarding:false,setTiming:null,storageOk:true,
  timedStrength:()=>true,hgMeasuredStrengthProfile:()=>true,canCorrectLastSet:()=>true,vibrate(){cues++},clearSetTiming(){},fit:{lapWithDetail(){}},checkpoint(){}};
 open.call(v);assert.equal(editorOpens,1);assert.equal(v.screen,17);
 confirm.call(v);assert.equal(saved,3);assert.equal(laps,1);assert.equal(v.screen,2);
 const choices=Array.from(menu.call(v));
 open.call(v);
 const screenAfterEdit=v.screen;
 confirm.call(v);
 assert.deepEqual({saved,laps,editorOpens,screenAfterEdit,canCorrect:choices.includes('Endre siste sett'),offersAppend:choices.includes('Endre sett')},
  {saved:3,laps:1,editorOpens:1,screenAfterEdit:2,canCorrect:true,offersAppend:false});
});
