using Toybox.Application as App;
using Toybox.WatchUi as Ui;
using Toybox.Graphics as G;
using Toybox.System as Sys;
using Toybox.Timer as T;
using Toybox.Attention as A;
using Toybox.Math as M;
using Toybox.Activity as Activity;
using Toybox.Time as Time;
using Toybox.Time.Gregorian as Calendar;
using Toybox.Lang as L;

// H01: offline watch-local timer. No credentials, network or production mutations.
function minValue(a,b) { return a<b?a:b; }
function maxValue(a,b) { return a>b?a:b; }
function idiv(a,b) {return (a/b).toNumber();}
// Monotonic timer wrap: signed 32-bit Sys.getTimer rollover.
function tickDelta(now,then){return now-then;}
// Timed work reaching its programmed duration is not a failed For Time cap.
function naturalFinishStatus(mode){return mode==4?"time_cap":"completed";}
// Shared render/hit-test contract, normalized to 260x260 device display.
function hgRect(id){
    if(id==0){return [50,186,104,40];}
    if(id==1){return [158,186,52,40];}
    if(id==2){return [47,177,166,34];}
    if(id==3){return [78,213,104,26];}
    if(id==4){return [65,188,130,30];}
    return [0,0,0,0];
}
function hgPreviewRect(){return [57,193,146,36];}
function hgPreviewHit(x,y){return hgEditorContains(hgPreviewRect(),x,y);}
function hgHit(id,x,y){var r=hgRect(id);return x>=r[0]&&x<r[0]+r[2]&&y>=r[1]&&y<r[1]+r[3];}
// Explicit rep-based For Time rounds only; no guessing timed or mixed prescriptions.
function hgRoundReps(item,round){
    var seq=item["roundReps"];
    if(seq!=null&&seq.size()>0){return seq[minValue(round,seq.size()-1)];}
    return item["reps"];
}
function hgSequentialRound(p){
    if(!hgMeasuredStrengthProfile()||p["warm"]||p["roundGoal"]==null||p["roundGoal"]<=0||p["items"].size()<2){return false;}
    var items=p["items"];
    for(var i=0;i<items.size();i+=1){
        var it=items[i];var n=hgRoundReps(it,0);
        if(n==null||n<=0||it["durationSeconds"]!=null||it["distanceMeters"]!=null||it["calories"]!=null){return false;}
    }
    return true;
}
// Review and correction geometry: visible controls and touch share one contract.
// Venu's destructive action is separated by a gap and follows the round bezel.
function hgReviewRect(row,simple){
    if(!simple){return [52,129+row*32,156,31];}
    if(row==0){return [42,128,176,34];}
    if(row==1){return [49,166,162,34];}
    return [67,204,126,30];
}
function hgReviewHit(x,y,simple){
    for(var i=0;i<3;i+=1){if(hgEditorContains(hgReviewRect(i,simple),x,y)){return i;}}
    return -1;
}
function hgCorrectionRect(id){
    if(id==0){return [61,182,138,34];}
    return [86,220,88,22];
}
// Shared editor geometry. Side hit targets are identical to rendered rows.
function hgEditorRect(field,side,result){
    var y=result?65+field*63:54+field*42;
    return [side<0?28:184,y,48,result?44:40];
}
function hgEditorContains(r,x,y){return x>=r[0]&&x<r[0]+r[2]&&y>=r[1]&&y<r[1]+r[3];}
function hgEditorField(x,y,result){
    if(x<28||x>=232){return -1;}
    var n=result?2:3;
    for(var i=0;i<n;i+=1){var r=hgEditorRect(i,-1,result);if(y>=r[1]&&y<r[1]+r[3]){return i;}}
    return -1;
}
function hgEditorDirection(field,x,y,result){
    if(hgEditorContains(hgEditorRect(field,-1,result),x,y)){return -1;}
    if(hgEditorContains(hgEditorRect(field,1,result),x,y)){return 1;}
    return 0;
}
// UHRWERK UI 2: one layout contract for painting and input, normalized by the view.
function hgHomeRect(id){
    if(id==0){return [40,91,180,68];}
    if(id==1){return [56,170,148,40];}
    return [0,0,0,0];
}
function hgHomeHit(x,y){
    for(var i=0;i<2;i+=1){if(hgEditorContains(hgHomeRect(i),x,y)){return i;}}
    return -1;
}
// Settings and data-page rows: one contract for render and touch; no hidden gap actions.
function hgConnectionRect(row){return row==3?[65,204,130,30]:[46,108+row*32,168,30];}
function hgConnectionHit(x,y){for(var i=0;i<4;i+=1){if(hgEditorContains(hgConnectionRect(i),x,y)){return i;}}return -1;}
function hgSettingRect(row){return [45,58+row*48,170,42];}
function hgSettingHit(x,y){
    for(var i=0;i<3;i+=1){if(hgEditorContains(hgSettingRect(i),x,y)){return i;}}
    return -1;
}
// Program results store actual confirmed sets independently of local quick-strength rows.
// Older archives have no movement names; show an explicit unknown name instead of guessing.
function hgHistoryProgramSets(row){
    if(row==null){return [];}
    if(row["historySets"]!=null){return row["historySets"];}
    var out=[];var result=row["programResult"];
    if(result==null||result["parts"]==null){return out;}
    var parts=result["parts"];
    for(var i=0;i<parts.size()&&out.size()<60;i+=1){
        var sets=parts[i]["sets"];
        if(sets==null){continue;}
        for(var j=0;j<sets.size()&&out.size()<60;j+=1){
            var s=sets[j];
            if(s["confirmed"]==true&&s["reps"]!=null){out.add(["Ukjend øving",s["reps"],s["kg"]]);}
        }
    }
    return out;
}
class Uhrwerk {
    var mode = 0; // AMRAP, EMOM, TABATA, INTERVALL, FOR TIME, STOPPEKLOKKE
    var minutes = 12;
    var exactCap = -1;
    var finalRest = true;
    var every = 60;
    var emomSets = 12;
    var work = 20;
    var rest = 10;
    var slots = 8;
    var state = 0; // ready, running, paused, done
    var accumulated = 0;
    var anchor = 0;
    var laps = [];
    var lastLap = -5000;
    var lastSlot = -1;
    var lastPhase = -1;
    var prep = false;
    var prepUntil = 0;
    var prepMillis = 3000;

    function initialize() {}
    function elapsed(now) {
        if (state == 1) { return accumulated + maxValue(0,tickDelta(now,anchor)); }
        return accumulated;
    }
    function limit() {
        if(exactCap>=0){return exactCap*1000;}
        if (mode == 0) { return minutes * 60000; }
        if (mode == 1) { return every * emomSets * 1000; }
        if (mode == 2 || mode == 3) { return ((work+rest)*slots-(finalRest?0:rest))*1000; }
        return 0;
    }
    function start(now) {
        if (state == 0) { prep = true; prepUntil = now+prepMillis; }
        else if (state == 2) { anchor=now; state=1; }
    }
    function toggle(now) {
        if (prep) { prep=false; return; }
        if (state == 1) { accumulated=elapsed(now); state=2; }
        else if (state == 0 || state == 2) { start(now); }
    }
    function finish(now) {
        var e=elapsed(now);
        var cap=limit();
        accumulated=(cap>0 && e>cap)?cap:e;
        state=3; prep=false;
    }
    function reset() {
        state=0; accumulated=0; anchor=0; laps=[]; exactCap=-1; finalRest=true;
        lastLap=-5000; lastSlot=-1; lastPhase=-1; prep=false;
    }
    function registerLap(now) {
        if (state!=1 || prep || tickDelta(now,lastLap)<2000 || (limit()>0 && elapsed(now)>=limit())) { return false; }
        if (laps.size()>=120) { return false; }
        var sec=idiv(elapsed(now),1000);if(laps.size()>0&&sec<=laps[laps.size()-1]){return false;}
        laps.add(sec); lastLap=now; return true;
    }
    // Return cue: 1 start, 2 work, 3 rest, 4 finish.
    function tick(now) {
        if (prep && tickDelta(now,prepUntil)>=0) {
            prep=false; state=1; anchor=now; lastSlot=0; lastPhase=0; return 1;
        }
        if (state!=1) { return 0; }
        var e=elapsed(now);
        if (limit()>0 && e>=limit()) { finish(now); return 4; }
        if (mode==1) {
            var slot=idiv(e,every*1000);
            if (slot!=lastSlot) { lastSlot=slot; return 2; }
        }
        if (mode==2 || mode==3) {
            var cycle=(work+rest)*1000;
            var slot=idiv(e,cycle);
            var phase=(e%cycle>=work*1000)?1:0;
            if (slot!=lastSlot || phase!=lastPhase) {
                lastSlot=slot; lastPhase=phase; return phase==1?3:2;
            }
        }
        return 0;
    }
    function displaySeconds(now) {
        var e=elapsed(now);
        if (prep) { return idiv(maxValue(0,prepUntil-now)+999,1000); }
        if (state==3 && limit()>0 && e>=limit()) { return 0; }
        if (mode==1) { return idiv(every*1000-e%(every*1000)+999,1000); }
        if (mode==2 || mode==3) {
            var phase=e%((work+rest)*1000);
            var remain=phase<work*1000?work*1000-phase:(work+rest)*1000-phase;
            return idiv(remain+999,1000);
        }
        if (mode==0||(mode==4||mode==5)&&limit()>0) { return maxValue(0,idiv(limit()-e+999,1000)); }
        return idiv(e,1000);
    }
    function undoLap() {
        if(state!=2||laps.size()==0){return false;}
        var next=[];for(var i=0;i<laps.size()-1;i+=1){next.add(laps[i]);}laps=next;return true;
    }
    function lapCount() { return laps.size(); }
}

class HandgelenkView extends Ui.View {
    var engine;
    var refreshTimer;
    var refreshPeriod=0;var refreshVisible=false;
    var screen=22; // 0 mode, 1 settings, 2 live, 3 laps, 4 finish-confirm, 5 result
    var field=0;
    var names=["AMRAP","EMOM","TABATA","INTERVALL","FOR TIME","STOPPEKLOKKE","STYRKE"];
    var fit;
    var storageOk=true;
    var startedAt=0;
    var setStartEpoch=null;var setStartTick=null;var setTiming=null;
    var pulse=null;
    var pulseZones=false;
    var pulswerk;
    var bridge;
    var program;
    var resultField=0;
    var programIndex=0;
    var itemIndex=0;var roundMovement=0;var previewGroup=0;
    var planMenuFrom=0;
    var transitionUntil=0;
    var pendingPartStatus="completed";
    var lastBridgeTick=-30000;
    var lastPrepCue=-1;
    var dosePage=0;
    var ghost=null;
    var prefs;
    var prefRow=0;var pageChoice=0;
    var bestBefore=null;
    var recordNotice=null;
    var pauseChoice=0;var pausedPage=2;
    var correctionCount=0;
    var correctionRow=null;var correctionReps=1;var correctionKg=-1;var correctionField=1;
    var reviewReady=false;
    var homeChoice=0;
    var reviewChoice=0;var reviewPage=0;var zeroSetPrompted=false;
    var reviewParts=[];var reviewPartPos=0;var reviewItem=0;var reviewField=0;
    var reviewReps=1;var reviewKg=-1;var reviewCount=1;var reviewRepsKnown=false;var reviewNotice=null;
    var discardChoice=0;
    var discardFrom=20;
    var discarding=false;
    var deleteChoice=0;
    var discardError=false;
    var discardRest=0;
    var saveIntent=false;
    var partialFinish=false;
    var connectionChoice=0;
    var connectionFrom=6;
    var commandOpen=false;
    var commandFrom=22;
    var commandState=0;
    var commandPrep=false;
    var commandChoice=0;
    var face;
    var displaySide=hgTargetSide();var displayX=0;var displayY=0;
    var touchTraining=false;
    var lastGesture=null;
    var primaryAt=null;var primaryScreen=-1;var primaryChoice=-1;
    var lapScroll=0;
    var helpFrom=0;var historyListPending=false;
    var lastDraw=-1;
    var lastScreen=-1;
    var journal;
    var sessionId=null;
    var dualFinal=null;
    var dualChoice=null; // explicit per-workout choice, never changes the account preference
    var finishReason="stopped";
    var lastCheckpoint=0;
    var strength;
    var editField=0;
    var historyPos=0;var historyFrom=22;
    var detailPos=0;
    var archiveFault=false;
    var orange=0xFFAA44;
    var grey=0xAAAAAA;
    function initialize() {
        View.initialize();
        engine=new Uhrwerk();
        fit=new Doppelakte();
        face=new Zifferblatt();
        strength=new EisenLog();
        pulswerk=new Pulswerk();
        program=new Planwerk();
        bridge=new Bruecke();
        journal=new Akta();
        prefs=new HgPrefs();
        prefs.touchRequired=hgTouchFirst();
        if(prefs.touchRequired){prefs.touch=true;}
        archiveFault=!journal.recover();
        if(archiveFault) {screen=8;}
        touchTraining=prefs.touch;applyPrefs();
        refreshTimer=new T.Timer();
    }
    function refreshCadence(){
        // Fast only for actual workout timing, not idle menus or result review.
        return engine.prep||engine.state==1&&!prefs.eco?200:1000;
    }
    function updateRefreshCadence(){
        if(!refreshVisible){return;}
        var period=refreshCadence();
        if(period==refreshPeriod){return;}
        refreshTimer.stop();refreshPeriod=period;
        refreshTimer.start(method(:refresh),period,true);
    }
    function onShow() { refreshVisible=true;refreshPeriod=0;updateRefreshCadence(); }
    function applyPrefs(){engine.prepMillis=prefs.prepSeconds()*1000;strength.weightStep=prefs.weightStep();program.weightStep=prefs.weightStep();}
    function prefWindow(){return maxValue(0,minValue(prefRow-1,4));}
    function pageWindow(){return maxValue(0,minValue(pageChoice-1,2));}
    function changePref(delta){prefs.change(prefRow,delta);touchTraining=hgSimpleProfile()||prefs.touch;applyPrefs();Ui.requestUpdate();}
    function goHome(){bridge.restoreFirst();homeChoice=0;screen=22;Ui.requestUpdate();}
    function homeAction(){
        if(homeChoice==0){
            if(bridge.busy){return;}
            bridge.restoreFirst();
            if(bridge.homeDailyUnavailable()){openWods();}
            else if(bridge.count()>0){programIndex=bridge.recommendedIndex();selectPlan();}
            else if(!bridge.validUrl()||bridge.token==null){connectionFrom=22;connectionChoice=0;screen=24;}
            else{openWods();}
        }else if(homeChoice==1){openCommand();}
        Ui.requestUpdate();
    }
    function openWods(){
        programIndex=0;
        // Cached plans are usable offline; a network request is not a prerequisite.
        if(bridge.token!=null&&!bridge.authDenied&&bridge.count()>0){screen=12;if(!bridge.busy){openNativeLibrary();}}
        else if(bridge.token==null){connectionFrom=22;connectionChoice=0;screen=24;bridge.refreshPlans();}
        else{screen=12;bridge.refreshPlans();}
        Ui.requestUpdate();
    }
    // Native list only while idle. Selection opens the existing configuration flow.
    function openFreeTraining(){
        engine.mode=prefs.favorite;screen=0;
        if(!nativeCommandEligible()||!(Ui has :Menu2)){return;}
        var factory=new HgMenuFactory(hgAccent(bridge.designValue("accent","orange")));
        var menu=factory.create("FRI TRENING");
        for(var i=0;i<names.size();i+=1){
            factory.add(menu,i.toString(),names[i],i==prefs.favorite?"Favoritt":null);
        }
        Ui.pushView(menu,new HgFreeTrainingDelegate(self),Ui.SLIDE_IMMEDIATE);
    }
    function nativeFreeTrainingSelected(choice){
        if(screen!=0||!nativeCommandEligible()){return;}
        for(var i=0;i<names.size();i+=1){
            if(choice.equals(i.toString())){engine.mode=i;select();return;}
        }
    }
    function openNativeSettings(){
        if(screen!=6||!nativeCommandEligible()||!(Ui has :Menu2)){return;}
        var factory=new HgMenuFactory(hgAccent(bridge.designValue("accent","orange")));
        var menu=factory.create("INNSTILLINGAR");
        var labels=["Touch","Signal","Energi","Klokka mi","Førebuing","Vektsteg","Mobilvising"];
        for(var i=0;i<labels.size();i+=1){
            if(i==0&&prefs.touchRequired){continue;}
            factory.add(menu,i.toString(),labels[i],i==3?null:i==6?(bridge.dualEnabled()?"På":"Av"):prefs.value(i));
        }
        if(dataPageProfile().equals("local")){factory.add(menu,"#pages","Datasider",null);}
        Ui.pushView(menu,new HgSettingsDelegate(self),Ui.SLIDE_IMMEDIATE);
    }
    function nativeSettingsSelected(choice){
        if(screen!=6||!nativeCommandEligible()){return;}
        if(choice.equals("#pages")&&dataPageProfile().equals("local")){pageChoice=0;screen=28;Ui.requestUpdate();return;}
        for(var i=0;i<7;i+=1){
            if(choice.equals(i.toString())&&!(i==0&&prefs.touchRequired)){
                prefRow=i;select();if(screen==6){openNativeSettings();}return;
            }
        }
    }
    function openNativeHistory(){
        if(screen!=25||!nativeCommandEligible()||bridge.busy||bridge.ggHistoryWanted!=null||!(Ui has :Menu2)){return;}
        var factory=new HgMenuFactory(hgAccent(bridge.designValue("accent","orange")));
        var menu=factory.create("TRENINGSLOGG");
        if(bridge.ggHistoryFailed()||bridge.ggHistory.size()==0){menu.setFooter(bridge.ggHistoryStatus);}
        for(var i=0;i<bridge.ggHistory.size();i+=1){
            var row=bridge.ggHistory[i];
            factory.add(menu,i.toString(),row["title"],row["date"]+" · "+row["format"]);
        }
        if(bridge.ggHistoryOffset>0){factory.add(menu,"#newer","Nyare økter",null);}
        if(bridge.ggHistoryMore){factory.add(menu,"#older","Eldre økter",null);}
        factory.add(menu,"#refresh","Oppdater logg",null);
        factory.add(menu,"#local","Klokkelogg",null);
        Ui.pushView(menu,new HgHistoryDelegate(self,bridge.ggHistoryOffset),Ui.SLIDE_IMMEDIATE);
    }
    function nativeHistorySelected(choice,offset){
        if(screen!=25||!nativeCommandEligible()||bridge.busy||bridge.ggHistoryOffset!=offset){return;}
        if(choice.equals("#local")){openLocalHistory(25);return;}
        if(choice.equals("#refresh")){historyListPending=true;bridge.loadGGHistory(0);return;}
        if(choice.equals("#newer")&&offset>0){historyListPending=true;bridge.loadGGHistory(maxValue(0,offset-12));return;}
        if(choice.equals("#older")&&bridge.ggHistoryMore){historyListPending=true;bridge.loadGGHistory(offset+12);return;}
        for(var i=0;i<bridge.ggHistory.size();i+=1){
            if(choice.equals(i.toString())){bridge.ggHistoryPos=i;Ui.requestUpdate();return;}
        }
    }
    function openNativeLibrary(){
        if(screen!=12||!nativeCommandEligible()||bridge.busy||bridge.count()==0||!(Ui has :Menu2)){return;}
        var factory=new HgMenuFactory(hgAccent(bridge.designValue("accent","orange")));
        var menu=factory.create("ØKTER");
        for(var i=0;i<bridge.count();i+=1){
            var p=bridge.planAt(i);
            factory.add(menu,p["planId"],p["title"],p["kind"].equals("daily")?"DAGENS WOD":p["kind"].equals("assigned")?"TILDELT":p["format"]);
        }
        factory.add(menu,"#refresh","Hent økter","Hent økter");
        if(bridge.morePlans){factory.add(menu,"#next","Neste side","Fleire økter");}
        Ui.pushView(menu,new HgNativeLibraryDelegate(self),Ui.SLIDE_IMMEDIATE);
    }
    function nativeLibrarySelected(choice){
        if(screen!=12||engine.state!=0||engine.prep||program.active||bridge.busy){return;}
        if(choice.equals("#refresh")){programIndex=0;bridge.refreshPlans();}
        else if(choice.equals("#next")){programIndex=0;if(bridge.morePlans){bridge.nextPage();}}
        else{
            for(var i=0;i<bridge.count();i+=1){
                var p=bridge.planAt(i);
                if(p["planId"].equals(choice)){programIndex=i;selectPlan();return;}
            }
        }
        Ui.requestUpdate();
    }
    function libraryMax(){return bridge.count()+(bridge.morePlans?1:0);}
    function libraryLabel(index){
        if(index<0||index>libraryMax()){return "";}
        var plan=bridge.planAt(index);
        if(plan!=null){return plan["title"];}
        return index>bridge.count()?"Neste side":"Hent økter";
    }
    function homeTitle(){return bridge.homeTitle();}
    function historyDate(row){
        if(row==null||row["startedAt"]==null||row["startedAt"]<=0){return "Dato ukjend";}
        var d=Calendar.info(new Time.Moment(row["startedAt"]),Time.FORMAT_SHORT);
        return d.day.format("%02d")+"."+d.month.format("%02d")+"."+d.year.format("%04d");
    }
    // Store only explicitly accepted local timer settings. Each format has an independent key.
    function boundedQuick(value,fallback,low,high){
        return value instanceof L.Number&&value>=low&&value<=high?value:fallback;
    }
    function restoreQuick(){
        var m=engine.mode;
        if(m<0||m>3){return;}
        // Defaults never inherit a programmed WOD's dose.
        engine.minutes=12;engine.emomSets=12;engine.every=60;engine.work=20;engine.rest=10;engine.slots=8;
        try{
            var raw=App.Storage.getValue("hgQuick"+m.toString());
            if(raw==null||!(raw instanceof L.Dictionary)){return;}
            engine.minutes=boundedQuick(raw["minutes"],12,1,180);
            engine.emomSets=boundedQuick(raw["sets"],12,1,180);
            engine.every=boundedQuick(raw["every"],60,15,420);
            engine.work=boundedQuick(raw["work"],20,5,600);
            engine.rest=boundedQuick(raw["rest"],10,0,600);
            engine.slots=boundedQuick(raw["slots"],8,1,60);
        }catch(e){}
    }
    function saveQuick(){
        if(engine.mode<0||engine.mode>3){return;}
        try{App.Storage.setValue("hgQuick"+engine.mode.toString(),{"minutes"=>engine.minutes,"sets"=>engine.emomSets,"every"=>engine.every,"work"=>engine.work,"rest"=>engine.rest,"slots"=>engine.slots});}
        catch(e){vibrate(3);}
    }
    function assignedShortcut(){
        if(bridge.busy){return;}
        bridge.restoreFirst();
        var index=bridge.assignedIndex();
        if(index>=0){programIndex=index;selectPlan();}
        else{openWods();}
    }
    function quickPreset(){
        if(screen!=1||engine.state!=0||engine.prep){return;}
        var values=[];var current=0;
        if(engine.mode==0){values=[5,8,10,12,15,20,30];current=engine.minutes;}
        else if(engine.mode==1&&field==0){values=[5,8,10,12,15,20];current=engine.emomSets;}
        else if(engine.mode==1){values=[30,45,60,90,120,180];current=engine.every;}
        else if(engine.mode==2||engine.mode==3){
            if(field==0){values=[20,30,40,45,60,90,120];current=engine.work;}
            else if(field==1){values=[0,10,15,20,30,60];current=engine.rest;}
            else{values=[4,6,8,10,12,16];current=engine.slots;}
        }else{return;}
        var next=values[0];for(var i=0;i<values.size();i+=1){if(values[i]>current){next=values[i];break;}}
        if(engine.mode==0){engine.minutes=next;}
        else if(engine.mode==1){if(field==0){engine.emomSets=next;}else{engine.every=next;}}
        else{if(field==0){engine.work=next;}else if(field==1){engine.rest=next;}else{engine.slots=next;}}
        Ui.requestUpdate();
    }
    function homeSubtitle(){return bridge.homeSubtitle();}
    function pauseOptions(){
        var opts=["FORTSET"];
        if(program.active&&!program.lastPart()){opts.add("AVSLUTT DEL");}
        opts.add("AVSLUTT OKT");return opts;
    }
    function pauseWindow(){
        return 0;
    }
    function activePart(){return program.part();}
    function displayTitle(){return program.active?program.part()["title"]:names[engine.mode];}
    function onHide() { commandOpen=false;refreshVisible=false;refreshPeriod=0;refreshTimer.stop();if(!fit.isActive()){pulswerk.preflightEnabled(false);} }
    function vibrate(cue) {
        if (cue==0||prefs.signal==0||(prefs.signal==1&&(cue==2||cue==5))) { return; }
        try {
        if (cue==4) { A.vibrate([new A.VibeProfile(80,300),new A.VibeProfile(0,150),new A.VibeProfile(80,300)]); }
        else if (cue==3) { A.vibrate([new A.VibeProfile(45,150),new A.VibeProfile(0,100),new A.VibeProfile(45,150)]); }
        else if(cue==5){A.vibrate([new A.VibeProfile(40,65)]);}
        else if(cue==8){A.vibrate([new A.VibeProfile(90,180)]);}
        else if(cue==7){A.vibrate([new A.VibeProfile(90,100),new A.VibeProfile(0,60),new A.VibeProfile(90,100),new A.VibeProfile(0,60),new A.VibeProfile(90,250)]);}
        else if(cue==6){A.vibrate([new A.VibeProfile(60,100),new A.VibeProfile(0,80),new A.VibeProfile(80,180)]);}
        else { A.vibrate([new A.VibeProfile(75,cue==1?250:120)]); }
        }catch(e){}
    }
    function drawInterval(){
        if(engine.prep){return 200;}
        if(commandOpen&&engine.state==1){return 1000;}
        if(screen==2&&engine.state==1){return prefs.eco?1000:200;}
        if(screen==22||screen==24||screen==14||screen==11||screen==2&&engine.state==0){return 1000;}
        if(engine.state==1&&(screen==3||screen==16||screen==26||screen==27)){return 1000;}
        return 0;
    }
    function partStatusLabel(){
        if(!program.active||program.results.size()==0){return "Del avslutta";}
        var r=program.results[program.results.size()-1];
        return r["status"]!=null&&r["status"].equals("incomplete")?"Del avbroten":r["status"]!=null&&r["status"].equals("time_cap")?"Tid ute":"Del avslutta";
    }
    function sessionWorkSeconds(now){
        var elapsed=idiv(engine.elapsed(now),1000);
        if(!program.active){return elapsed;}
        return program.totalSeconds()+(program.partRecorded?0:elapsed);
    }
    function refresh() {
        if(discarding||!refreshVisible){return;}
        updateRefreshCadence();
        var tickNow=Sys.getTimer();
        primaryTick(tickNow);
        var wantPreflight=engine.state==0&&!engine.prep&&(screen==11||!prefs.eco&&(screen==2||screen==16));
        if(engine.state==0&&!engine.prep){pulswerk.preflightEnabled(wantPreflight);}
        if(engine.prep){var n=engine.displaySeconds(tickNow);if(n>0&&n<=3&&n!=lastPrepCue){lastPrepCue=n;vibrate(5);}}else{lastPrepCue=-1;}
        var cue=engine.tick(tickNow);
        if(cue==1 && program.active && sessionId!=null) {
            fit.resume();checkpoint();
        } else if(cue==1) {
            startedAt=Time.now().value();
            sessionId=journal.newId(startedAt);
            lastCheckpoint=Sys.getTimer();
            if(sessionId==null || !checkpoint()) {
                engine.reset();storageOk=false;archiveFault=true;screen=8;
                Ui.requestUpdate();return;
            }
            fit.begin(program.active?program.plan["title"]:names[engine.mode],program.active?program.isStrengthOnly():engine.mode==6,program.active||engine.mode==6);
            checkpoint();
            if(program.active&&program.plan["sharedCapSeconds"]==null&&(dualChoice==null?bridge.dualEnabled():dualChoice)&&bridge.dualBegin(sessionId)){dualFinal=null;}
        }
        if(engine.state==1 && fit.isActive()) {
            pulswerk.sample(Sys.getTimer());
            pulse=pulswerk.current;
            pulswerk.recovery((engine.mode==2||engine.mode==3)&&engine.elapsed(tickNow)%((engine.work+engine.rest)*1000)>=engine.work*1000,tickNow);
        } else if(wantPreflight) {
            pulswerk.preflight(tickNow);pulse=pulswerk.current;
        } else if(engine.state!=3) {
            pulse=null;pulswerk.current=null;pulswerk.recovery(false,tickNow);
        }
        vibrate(cue);
        if (cue==4) { var status=naturalFinishStatus(engine.mode);if(program.active){endPart(status);}else{finishReason=status.equals("completed")?"stopped":status;captureActivityTotals();fit.pause();openReview();} }
        if(screen==14&&transitionUntil>0&&Sys.getTimer()>=transitionUntil) {transitionUntil=0;startNextPart();}
        if((screen==22||screen==24)&&engine.state==0&&!engine.prep){bridge.pairingTick();}
        if(screen==25){bridge.historyTick();if(historyListPending&&!bridge.busy&&bridge.ggHistoryWanted==null){historyListPending=false;openNativeHistory();}}else{historyListPending=false;}
        if(screen==22&&!bridge.busy&&bridge.showingFavorites){bridge.restoreFirst();}
        if((screen==22||screen==0||screen==5||screen==12)&&engine.state!=1&&!engine.prep&&!fit.needsSave()&&storageOk&&!bridge.authDenied&&tickDelta(tickNow,lastBridgeTick)>=30000) {
            lastBridgeTick=tickNow;bridge.sendPending(journal);if(!bridge.busy&&screen==22&&bridge.shouldRefresh()){bridge.refreshPlans();}if(!bridge.busy){bridge.syncNativeReceipt();}
        }
        else if(engine.state==1 && Sys.getTimer()-lastCheckpoint>=30000) {checkpoint();}
        // Results and WOD refresh get first use of the single request channel.
        if((screen==22||screen==28)&&engine.state==0&&!engine.prep&&!fit.needsSave()&&sessionId==null&&storageOk&&!bridge.busy&&!bridge.authDenied&&journal.pendingCount()==0){bridge.designTick();}
        if(screen==12&&!bridge.busy){programIndex=maxValue(0,minValue(libraryMax(),programIndex));}
        if(commandOpen&&!commandValid()){closeCommand();}
        if(bridge.dualAttempt!=null){
            if(bridge.dualClosing!=null){bridge.dualRecoverClose();}
            else if(!bridge.dualBlocked&&program.active&&sessionId!=null){
                if(bridge.dualControl&&bridge.dualRemote!=null){dualApplyRemote();}
                if(bridge.dualRemoteAck!=null){bridge.dualSendAck();}
                else{bridge.dualPublish(dualSnapshot(Sys.getTimer(),null));}
            }
        }else{dualFinal=null;}
        var now=Sys.getTimer();
        var interval=drawInterval();
        if(cue!=0||screen!=lastScreen||(interval>0&&tickDelta(now,lastDraw)>=interval)) {
            lastDraw=now;lastScreen=screen;Ui.requestUpdate();
        }
    }
    // Remote pause/resume and explicit AMRAP round confirmation. Watch actions remain authoritative.
    function dualHasAction(allowed,action){
        if(!(action instanceof L.String)){return false;}
        for(var i=0;i<allowed.size();i+=1){if(allowed[i].equals(action)){return true;}}
        return false;
    }
    function dualSameActions(a,b){
        if(a.size()!=b.size()){return false;}
        for(var i=0;i<a.size();i+=1){if(!a[i].equals(b[i])){return false;}}
        return true;
    }
    // Resolve the same exercise used by the local set editor. Never infer actual reps or load.
    function dualSetIndex(now){
        if(!program.active||program.partRecorded||program.part()["warm"]||program.totalSets()>=60||setStartEpoch!=null||engine.state!=1||engine.prep){return -1;}
        var p=program.part();var ix=program.ex;
        if(engine.mode==1||engine.mode==2||engine.mode==3){ix=face.plannedIndex(p,engine,now);}
        else if(engine.mode!=6&&engine.mode!=4){return -1;}
        if(ix<0||ix>=p["items"].size()){return -1;}
        return ix;
    }
    function dualRecordSet(c,now){
        var data=c["set"];var ix=dualSetIndex(now);
        if(ix<0||!(data instanceof L.Dictionary)){return false;}
        var key=data["key"];var reps=data["reps"];var quarter=data["kgQuarter"];
        if(!(key instanceof L.String)||!program.part()["items"][ix]["key"].equals(key)||!(reps instanceof L.Number)||reps<1||reps>2000||!(quarter instanceof L.Number)||quarter< -1||quarter>4000){return false;}
        var before=program.totalSets();
        program.beginEdit();program.ex=ix;program.reps=reps;program.repsKnown=true;program.kgQuarter=quarter;program.doseEdited=true;
        confirmPlanSet();
        if(program.totalSets()!=before+1){program.cancelEdit();return false;}
        return true;
    }
    function dualApplyRemote(){
        var c=bridge.dualRemote;bridge.dualRemote=null;
        var now=Sys.getTimer();var body=dualSnapshot(now,null);
        if(body==null||!(c instanceof L.Dictionary)||!(c["id"] instanceof L.String)){return;}
        var snap=body["snapshot"];var valid=c["validForMs"];var age=tickDelta(now,bridge.dualRemoteSent);
        var accepted=bridge.dualAcceptedSnapshot;var action=c["action"];var outcome="rejected";
        if(accepted!=null&&valid instanceof L.Number&&valid>0&&valid<=4000&&age>=0&&age<valid&&c["revision"]==accepted["revision"]&&snap["revision"]==c["revision"]&&c["phaseKey"] instanceof L.String&&c["phaseKey"].equals(snap["phaseKey"])&&dualHasAction(snap["allowed"],action)){
            if(action.equals("pause")){select();if(engine.state==2){outcome="applied";}}
            else if(action.equals("resume")){pauseChoice=0;pauseAction();if(engine.state==1){outcome="applied";}}
            else if(action.equals("register")){var before=engine.lapCount();back();if(engine.lapCount()==before+1){outcome="applied";}}
            else if(action.equals("next")){var beforePart=program.partIndex;startNextPart();if(program.partIndex==beforePart+1&&engine.prep){outcome="applied";}}
            else if(action.equals("finish")){endPart("incomplete");if(engine.state==3){outcome="applied";}}
            else if(action.equals("set")){if(dualRecordSet(c,now)){outcome="applied";}}
        }
        var after=dualSnapshot(Sys.getTimer(),null);
        if(after!=null){after["commandId"]=c["id"];after["outcome"]=outcome;bridge.dualRemoteAck=after;}
    }
    // Display snapshots never write a separate result.
    function dualSnapshot(now,terminalState){
        if(!program.active||sessionId==null||bridge.dualAttempt==null||!bridge.dualAttempt.equals(sessionId)){return null;}
        var state=terminalState;
        if(state==null){
            if(screen==5||screen==15||reviewReady||saveIntent||program.finished){state="review";}
            else if(screen==14||engine.prep||engine.state==3){state="transition";}
            else if(engine.state==2){state="paused";}
            else if(engine.state==1){state="running";}
            else{state="transition";}
        }
        var seq=bridge.dualAccepted+1;
        var elapsed=minValue(86400000,maxValue(0,sessionWorkSeconds(now)*1000));
        var direction=state.equals("running")?(engine.mode==0||engine.mode==1||engine.mode==2||engine.mode==3?"down":"up"):"hold";
        var partElapsed=engine.elapsed(now);
        var seconds=engine.mode==4&&!engine.prep?idiv(partElapsed,1000):engine.displaySeconds(now);
        var slot=0;var phase="work";
        if(engine.mode==1&&engine.every>0){slot=idiv(partElapsed,engine.every*1000);}
        else if((engine.mode==2||engine.mode==3)&&engine.work+engine.rest>0){
            var cycle=(engine.work+engine.rest)*1000;slot=idiv(partElapsed,cycle);
            if(partElapsed%cycle>=engine.work*1000){phase="rest";}
        }
        if(engine.prep){phase="prep";}
        if(screen==14){seconds=transitionUntil>0?maxValue(0,idiv(transitionUntil-now+999,1000)):0;phase="change";}
        if(state.equals("review")||terminalState!=null){seconds=sessionWorkSeconds(now);phase="review";}
        var rounds=0;var part=program.part();
        if(!part["warm"]&&(engine.mode==0||engine.mode==4&&part["roundGoal"]!=null&&part["roundGoal"]>0)){
            rounds=program.partRecorded||screen==15?program.rounds:engine.lapCount();
        }
        var pulseAge=tickDelta(now,pulswerk.lastSample);
        var currentPulse=state.equals("running")&&pulseAge>=0&&pulseAge<=2500?pulse:null;
        var allowed=[];var setTarget=null;var phaseKey=program.partIndex.toString()+":"+state+":"+slot.toString()+":"+phase;var revision=seq;
        if(bridge.dualControl==true){
            if(terminalState==null&&!commandOpen&&!discarding&&!engine.prep&&storageOk&&!reviewReady&&!saveIntent){
                if(state.equals("running")&&(screen==2||screen==3||screen==11||screen==16||screen==26||screen==27)&&(engine.limit()==0||partElapsed<engine.limit())){
                    allowed.add("pause");allowed.add("finish");
                    // No remote strength set: a round is explicitly confirmed by the athlete.
                    if(engine.mode==0&&!part["warm"]&&engine.lapCount()<120){allowed.add("register");}
                    var ix=dualSetIndex(now);if(ix>=0){setTarget=part["items"][ix]["key"];allowed.add("set");phaseKey=phaseKey+":set"+ix.toString();}
                }
                else if(state.equals("paused")&&screen==19){allowed.add("resume");allowed.add("finish");}
                else if(state.equals("transition")&&screen==14&&transitionUntil<=0&&!program.lastPart()){allowed.add("next");}
            }
            var prev=bridge.dualAcceptedSnapshot;
            if(prev!=null&&prev["phaseKey"].equals(phaseKey)&&prev["rounds"]==minValue(10000,rounds)&&prev["sets"]==program.totalSets()&&dualSameActions(prev["allowed"],allowed)){revision=prev["revision"];}
        }
        var snapshot={"seq"=>seq,"revision"=>revision,"capturedAtEpoch"=>Time.now().value(),"state"=>state,"partIndex"=>program.partIndex,"phaseKey"=>phaseKey,"elapsedMs"=>elapsed.toNumber(),"displaySeconds"=>minValue(86400,maxValue(0,seconds)).toNumber(),"direction"=>direction,"rounds"=>minValue(10000,rounds),"sets"=>program.totalSets(),"pulse"=>currentPulse,"allowed"=>allowed};
        // Old read-only endpoints reject unknown fields; extend the wire only when offered.
        if(setTarget!=null){snapshot["setTarget"]=setTarget;}
        return {"attemptId"=>sessionId,"planId"=>program.plan["planId"],"snapshot"=>snapshot};
    }
    function reviewWireResult(){
        var result=program.result(sessionId,startedAt);
        if(result!=null&&fit.status.equals("FIT LAGRA")){result["nativeRecording"]={"startEpoch"=>startedAt,"saved"=>true};}
        if(result!=null){result["activityMetrics"]={"calories"=>pulswerk.calories,"timerMillis"=>pulswerk.recordedMillis,"averageHeartRate"=>pulswerk.average,"maxHeartRate"=>pulswerk.maximum,"trainingEffect"=>pulswerk.trainingEffect,"pulseSamples"=>pulswerk.validSamples,"zoneSamples"=>pulswerk.zoneSamples};}
        return result;
    }
    // Local-only display snapshot. Never add fields to the server's actual result wire contract.
    function historySetsSnapshot(){
        if(!program.active||program.plan==null){return null;}
        var out=[];var parts=program.plan["parts"];
        for(var i=0;i<parts.size()&&out.size()<60;i+=1){
            var part=parts[i];var sets=null;
            if(i<program.results.size()&&program.results[i]["id"].equals(part["id"])){sets=program.results[i]["sets"];}
            else if(i==program.partIndex&&!program.partRecorded){sets=program.rows;}
            if(sets==null){continue;}
            for(var j=0;j<sets.size()&&out.size()<60;j+=1){
                var s=sets[j];if(s["confirmed"]!=true||s["reps"]==null){continue;}
                var name="Ukjend øving";var items=part["items"];
                for(var k=0;k<items.size();k+=1){
                    if(items[k]["key"].equals(s["key"])){name=items[k]["name"];break;}
                }
                out.add([name,s["reps"],s["kg"]]);
            }
        }
        return out;
    }
    function resultSnapshot(reason) {
        return {"schema"=>2,"id"=>sessionId,"mode"=>program.active?program.plan["title"]:names[engine.mode],"seconds"=>program.active?program.totalSeconds()+ (program.partRecorded?0:engine.elapsed(Sys.getTimer())/1000):engine.elapsed(Sys.getTimer())/1000,
            "laps"=>engine.laps,"sets"=>strength.rows,"exerciseVersion"=>1,"startedAt"=>startedAt,
            "pulseAverage"=>pulswerk.average,"pulseMax"=>pulswerk.maximum,"pulseSamples"=>pulswerk.validSamples,"zoneSamples"=>pulswerk.zoneSamples,
            "activityCalories"=>pulswerk.calories,"activityTimerMillis"=>pulswerk.recordedMillis,"activityTrainingEffect"=>pulswerk.trainingEffect,
            "fitStatus"=>fit.status,"fitDetails"=>fit.detailsStatus,"reason"=>reason,"individual"=>true,
            "deviceId"=>program.active?program.deviceId:null,
            "programResult"=>program.active?reviewWireResult():null,
            "programProgress"=>program.active?program.progress():null,
            "historySets"=>historySetsSnapshot(),
            "localBest"=>recordNotice,"corrections"=>correctionCount,
            "ghostSignature"=>program.active?program.plan["ghostSignature"]:null,
            "syncState"=>program.active&&program.finished&&program.hasMeasured()&&!reviewReady&&!discarding?"pending":"local"};
    }
    function checkpoint() {
        if(sessionId==null) {return false;}
        lastCheckpoint=Sys.getTimer();
        storageOk=journal.writeDraft(resultSnapshot("in_progress"));
        return storageOk;
    }
    function savedResultStatus(){
        if(!storageOk||sessionId==null){return "Ikkje ferdig lagra";}
        // Read this activity's durable acknowledgement, never a previous request's status.
        for(var i=0;i<journal.count();i+=1){
            var r=journal.readAt(i);
            if(r==null||r["id"]==null||!r["id"].equals(sessionId)){continue;}
            if(r["syncState"]!=null&&r["syncState"].equals("synced")&&r["ggLogId"]!=null){return "GG lagra";}
            if(r["syncState"]!=null&&r["syncState"].equals("pending")){return "GG ventar på synk";}
            return "Berre lokal GG-logg";
        }
        return "Ikkje ferdig lagra";
    }
    function saveResult() {
        if(sessionId==null) {storageOk=false;return;}
        storageOk=journal.finalize(resultSnapshot(finishReason),!fit.needsSave());
    }
    function finishRecording() {
        // First persist measured results, then save native recording.
        if(sessionId==null||!saveIntent){return;}
        storageOk=journal.writeDraft(resultSnapshot(finishReason));
        if(!storageOk){screen=5;return;}
        if(program.active){fit.setProgramSummary(program);}else if(engine.mode==6){fit.setStrengthSummary(strength);}
        fit.finish();saveResult();screen=5;
        if(storageOk&&!fit.needsSave()){
            if(program.active&&bridge.dualAttempt!=null&&bridge.dualAttempt.equals(sessionId)){dualFinal=dualSnapshot(Sys.getTimer(),"saved");bridge.dualClose(dualFinal);}
            bridge.sendPending(journal);
        }
    }
    function onExit() {
        refreshVisible=false;refreshPeriod=0;refreshTimer.stop();
        clearSetTiming();
        if(discarding){return;}
        if(screen==5&&sessionId!=null&&saveIntent&&(!storageOk||fit.needsSave())){finishRecording();return;}
        if(sessionId!=null&&screen!=5){
            // No implicit user consent to save a workout. Preserve interrupted draft only.
            if(engine.state==1){engine.toggle(Sys.getTimer());}
            fit.pause();checkpoint();
        }
    }
    function selectPlan(){
        if(bridge.busy){openWods();return;}
        var plan=bridge.planAt(programIndex);
        if(plan==null){bridge.refreshPlans();return;}
        if(!journal.canStart()){openHistory();return;}
        program.load(plan,bridge.deviceId);ghost=plan["sharedCapSeconds"]!=null?null:journal.ghostFor(bridge.deviceId,plan["ghostSignature"]);
        previewGroup=0;itemIndex=0;dosePage=0;dualChoice=null;screen=13;Ui.requestUpdate();
    }
    function beginPlan(){
        if(!journal.canStart()){program.reset();openHistory();return;}
        engine.reset();fit.reset();strength.reset();pulswerk.reset();
        sessionId=null;startedAt=0;pulse=null;storageOk=true;finishReason="stopped";recordNotice=null;
        correctionCount=0;reviewReady=false;saveIntent=false;partialFinish=false;program.partIndex=0;program.active=true;configurePart();screen=2;Ui.requestUpdate();
    }
    // One explicit start for every supported device; mirror preference is persistent.
    function choosePlanStart(){
        if(screen!=13||engine.state!=0||engine.prep||program.active){return;}
        simplePlanStart();
    }
    function simplePlanStart(){
        if(screen!=13||engine.state!=0||engine.prep||program.active||bridge.busy||!journal.canStart()||program.plan==null){return;}
        dualChoice=bridge.dualEnabled()&&bridge.token!=null&&!bridge.authDenied&&bridge.validUrl();
        startPreview();
    }
    function planStartSelected(choice){
        if(screen!=13||engine.state!=0||engine.prep||program.active){return;}
        if(choice==:dual||choice==:local){dualChoice=choice==:dual;startPreview();}
    }
    function startPreview(){
        if(screen!=13){return;}
        // Explicit START from preview starts the normal cancellable 3-second countdown.
        beginPlan();
        if(screen==2&&program.active&&engine.state==0&&!engine.prep){select();}
    }
    function configurePart(){
        clearSetTiming();
        var b=program.part();
        engine.reset();engine.mode=b["mode"];engine.exactCap=b["seconds"];
        if(engine.mode==1){engine.every=b["every"];engine.emomSets=b["slots"];}
        if(engine.mode==2||engine.mode==3){engine.work=b["work"];engine.rest=b["rest"];engine.slots=b["slots"];engine.finalRest=b["includeFinalRest"];}
        program.beginPart();itemIndex=0;roundMovement=0;dosePage=0;lapScroll=0;
    }
    function endPart(status){
        // A completed block or pending AMRAP review must not be finalized again.
        if(!program.active||program.partRecorded||program.finished||screen==15){return;}
        clearSetTiming();
        var handoffAt=Sys.getTimer();
        if(engine.state!=3){engine.finish(handoffAt);}
        // Local partner plan: one LAP confirms the entire distance. No new countdown,
        // no pause in the Garmin activity, and no extension of the shared time cap.
        if(program.plan!=null&&program.plan["sharedCapSeconds"]!=null&&program.partIndex==0){
            if(status.equals("completed")&&engine.lapCount()==1&&engine.accumulated<engine.limit()){
                var firstMs=engine.accumulated;var firstSeconds=idiv(firstMs,1000);var firstLapAt=engine.lastLap;
                if(firstSeconds>0){
                    program.rounds=1;program.record(firstSeconds,"completed",engine.laps);
                    program.next();configurePart();
                    engine.exactCap=program.plan["sharedCapSeconds"]-firstSeconds;
                    engine.accumulated=firstMs%1000;engine.anchor=handoffAt;engine.lastLap=firstLapAt;engine.state=1;screen=2;
                    checkpoint();vibrate(6);Ui.requestUpdate();return;
                }
            }
            partialFinish=true;
            if(status.equals("completed")){status="incomplete";}
        }
        captureActivityTotals();fit.pause();pendingPartStatus=status;
        if(program.part()["mode"]==1&&status.equals("completed")){program.rounds=engine.emomSets;}
        if(program.part()["mode"]==0&&!program.part()["warm"]){
            program.rounds=engine.lapCount();program.extra=0;resultField=0;screen=15;
            checkpoint();
        }else{recordPart();}
        Ui.requestUpdate();
    }
    function recordPart(){
        if(!program.active||program.partRecorded||program.finished){return;}
        program.record(engine.accumulated/1000,pendingPartStatus,engine.laps);
        if(program.lastPart()||partialFinish){
            program.finished=true;finishReason=partialFinish||pendingPartStatus.equals("incomplete")?"incomplete":pendingPartStatus.equals("time_cap")?"time_cap":"stopped";openReview();
        }else{
            screen=14;
            var seconds=program.part()["transition"];
            transitionUntil=seconds>0?Sys.getTimer()+seconds*1000:0;
            checkpoint();vibrate(6);
        }
    }
    function startNextPart(){
        if(screen!=14||transitionUntil>0||!program.active||program.lastPart()){return;}
        program.next();configurePart();screen=2;engine.start(Sys.getTimer());Ui.requestUpdate();
    }
    function openLiveOverview(){
        if(!program.active||engine.prep){return;}
        var count=program.part()["items"].size();
        itemIndex=maxValue(0,minValue(count-1,program.ex));dosePage=0;screen=16;lapScroll=0;
        if(engine.mode==4&&hgSequentialRound(program.part())){itemIndex=roundMovement;}
        else if(engine.mode==1||engine.mode==2||engine.mode==3){
            var scheduled=face.plannedRows(program.part(),engine,Sys.getTimer());if(scheduled.size()>0){itemIndex=scheduled[0];}
        }else if(engine.mode==0||engine.mode==4){itemIndex=0;}
    }
    function livePage(delta){
        if(engine.prep){return;}
        var pages=dataPages();
        var pos=-1;
        for(var i=0;i<pages.size();i+=1){if(pages[i]==screen){pos=i;}}
        // If the active format changes and the previous page is unavailable, return to timer.
        if(pos<0){screen=2;lapScroll=0;pulseZones=false;return;}
        var target=pages[(pos+delta+pages.size())%pages.size()];
        if(target==16){openLiveOverview();}else{screen=target;}
        lapScroll=0;pulseZones=false;
    }
    function liveScreen(){return screen==2||screen==3||screen==11||screen==16||screen==26||screen==27;}
    // Timer is invariant. Honour explicit GG/local page choices without irrelevant lap pages.
    function dataPageProfile(){return bridge.designValue("pageProfile","local");}
    function dataPages(){
        var pages=[2];var profile=dataPageProfile();
        var order=profile.equals("focus")?[16,26]:profile.equals("performance")?[16,11,26]:profile.equals("complete")?[16,11,3,26,27]:prefs.pageOrder;
        for(var i=0;i<order.size();i+=1){
            var id=order[i];
            if(id==3&&!(engine.mode==0||engine.mode==1||engine.mode==4||engine.mode==6)){continue;}
            if(id>0&&(program.active||(id!=16&&id!=27))){pages.add(id);}
        }
        return pages;
    }
    function dataPageIndex(){
        var pages=dataPages();for(var i=0;i<pages.size();i+=1){if(pages[i]==screen){return i;}}return -1;
    }
    function dataPageName(id){
        if(id<0){id=-id;}
        return id==16?"Øvingar":id==11?"Puls":id==3?"Rundar / sett":id==26?"Framdrift":"Øktplan";
    }
    function browseExercise(delta){
        if(!program.active){return;}
        var last=program.part()["items"].size()-1;
        if(delta>0&&dosePage+1<program.detailPages(itemIndex)){dosePage+=1;}
        else if(delta<0&&dosePage>0){dosePage-=1;}
        else if(delta>0&&itemIndex<last){itemIndex+=1;dosePage=0;}
        else if(delta<0&&itemIndex>0){itemIndex-=1;dosePage=program.detailPages(itemIndex)-1;}
    }
    // Narrow pilot: one explicit strength exercise, not EMOM or a compound WOD.
    function sequentialRoundAction(now){
        if(engine.state!=1||engine.prep||!program.active||engine.mode!=4||!hgSequentialRound(program.part())){return false;}
        var n=program.part()["items"].size();
        if(roundMovement<n-1){roundMovement+=1;Ui.requestUpdate();vibrate(2);return true;}
        if(!engine.registerLap(now)){return true;}
        roundMovement=0;fit.lap();program.rounds=engine.lapCount();
        if(program.rounds>=program.part()["roundGoal"]){endPart("completed");return true;}
        checkpoint();vibrate(storageOk?8:3);Ui.requestUpdate();return true;
    }
    function timedStrength(){return program.active&&engine.mode==6&&!program.part()["warm"]&&program.part()["items"].size()==1&&program.part()["items"][0]["sets"]!=null;}
    function clearSetTiming(){setStartEpoch=null;setStartTick=null;setTiming=null;}
    function timedSetAction(){
        if(engine.state!=1||!timedStrength()){return;}
        if(program.remainingSets()==0){if(hgMeasuredStrengthProfile()){endPart("completed");}else{vibrate(3);}return;}
        if(program.totalSets()>=60){return;}
        if(setStartEpoch==null){
            setTiming=null;setStartEpoch=Time.now().value();setStartTick=Sys.getTimer();vibrate(2);Ui.requestUpdate();return;
        }
        // Reject accidental immediate second press; keep the active measured set.
        var ticks=tickDelta(Sys.getTimer(),setStartTick);
        if(ticks<1000){return;}
        var end=Time.now().value();var dur=end-setStartEpoch;
        if(ticks>=1000&&dur>=1&&dur<=3600&&setStartEpoch>=startedAt&&dur*1000-ticks<=1500&&ticks-dur*1000<=1500){
            setTiming={"offsetSeconds"=>setStartEpoch-startedAt,"durationSeconds"=>dur};
        }else{setTiming=null;}
        setStartEpoch=null;setStartTick=null;
        if(program.quickEligible()){confirmPlanSet();}else{openPlanSet();}
    }
    // For an EMOM slot with one known movement, LAP confirms its prefilled dose.
    // An unknown weight stays unknown; an ambiguous slot still opens the editor.
    function scheduledEmomQuickIndex(now){
        if(!program.active||program.part()["warm"]||engine.mode!=1||engine.state!=1||engine.prep||program.totalSets()>=60){return -1;}
        var index=face.plannedIndex(program.part(),engine,now);
        if(index<0){return -1;}
        var item=program.part()["items"][index];
        if(index==program.ex&&program.repsKnown){return index;}
        if(item["reps"]!=null&&item["reps"]>=1&&item["reps"]<=2000){return index;}
        return -1;
    }
    // A scheduled empty slot is rest, not a request to log the previous movement.
    // A single-movement slot needs at most one quick confirmation; explicit edits remain separate.
    function emomQuickState(now){
        if(!program.active||engine.mode!=1||engine.state!=1||engine.prep||program.part()["warm"]||engine.every<=0){return 0;}
        var planned=face.plannedRows(program.part(),engine,now);
        if(planned.size()==0){return 1;}
        if(planned.size()!=1||engine.lapCount()==0){return 0;}
        var slot=idiv(engine.elapsed(now),engine.every*1000);
        var last=engine.laps[engine.lapCount()-1];
        return idiv(last,engine.every)==slot?2:0;
    }
    function metricOnlySlot(now){
        if(!program.active||(engine.mode!=2&&engine.mode!=3)){return false;}
        var p=program.part();if(p["format"]==null||!p["format"].equals("Row Intervals")&&!p["format"].equals("Stasjonssirkel")){return false;}
        var index=face.plannedIndex(p,engine,now);if(index<0){return false;}
        var item=p["items"][index];return item["reps"]==null&&item["maxReps"]!=true;
    }
    function fastSet(){
        var now=Sys.getTimer();
        // A timed row or distance/calorie station has no confirmed rep prescription.
        // LAP records an observed split only; it never invents reps or machine data.
        if(metricOnlySlot(now)){if(engine.registerLap(now)){fit.lap();checkpoint();vibrate(storageOk?8:3);}return;}
        if(emomQuickState(now)!=0){vibrate(2);return;}
        var scheduled=scheduledEmomQuickIndex(now);
        if(scheduled>=0){
            if(scheduled!=program.ex){program.ex=scheduled;program.prefill();}
            if(program.repsKnown){confirmPlanSet();return;}
        }
        // Do not use a stale previous exercise when the current EMOM slot is ambiguous.
        if(engine.mode==1){openPlanSet();return;}
        if(engine.mode==6&&program.part()["items"].size()>1&&program.plannedStrengthRemaining()==0){endPart("completed");return;}
        if(!program.quickEligible()||program.totalSets()>=60){openPlanSet();return;}
        confirmPlanSet();
    }
    function openPlanSet(){
        if(program.part()["warm"]||program.totalSets()>=60||metricOnlySlot(Sys.getTimer())){vibrate(3);return;}
        program.beginEdit();
        if(engine.mode==1||engine.mode==2||engine.mode==3){
            var index=face.plannedIndex(program.part(),engine,Sys.getTimer());if(index>=0&&index!=program.ex){program.ex=index;program.prefill();}
        }
        editField=0;screen=17;Ui.requestUpdate();
    }
    function confirmPlanSet(){
        if(engine.state!=1||program.totalSets()>=60||program.part()["warm"]||!program.repsKnown){vibrate(3);return;}
        var boundedMulti=engine.mode==6&&program.part()["items"].size()>1&&program.plannedStrengthRemaining()!=null;
        if(boundedMulti&&program.remainingSets()==0){vibrate(3);return;}
        if(!engine.registerLap(Sys.getTimer())){vibrate(3);return;}
        program.confirmSet();
        if(setTiming!=null&&timedStrength()){program.rows[program.rows.size()-1]["timing"]=setTiming;}
        clearSetTiming();fit.lapWithDetail(program.lapText());program.advanceSet();
        if(program.currentItem()["maxReps"]==true){program.reps=1;program.repsKnown=false;program.doseEdited=false;}
        if(boundedMulti&&program.plannedStrengthRemaining()==0){endPart("completed");return;}
        checkpoint();screen=2;vibrate(storageOk?8:3);
    }
    function captureActivityTotals(){if(sessionId!=null&&fit.isActive()){pulswerk.captureTotals();}}
    function openReview(){
        captureActivityTotals();fit.pause();reviewReady=true;saveIntent=false;zeroSetPrompted=false;reviewChoice=0;reviewPage=0;screen=20;checkpoint();Ui.requestUpdate();
    }
    function needsZeroSetReview(){return canReviewSets()&&!program.hasMeasured();}
    function reviewSaveAction(){
        if(!reviewReady||saveIntent){return;}
        // The labelled save action is explicit consent. Never force an editor or a second save.
        saveIntent=true;reviewReady=false;finishRecording();Ui.requestUpdate();
    }
    function openReviewDetails(){if(!reviewReady||saveIntent){return;}reviewPage=0;screen=29;Ui.requestUpdate();}
    function closeReviewDetails(){
        // START can dismiss this screen. Keep focus on Details, not Save.
        screen=20;reviewChoice=1;Ui.requestUpdate();
    }
    function canReviewSets(){return reviewReady&&!saveIntent&&program.active&&program.finished&&program.reviewPartIndices().size()>0&&program.totalSets()<60;}
    function reviewPartNo(){return reviewParts[reviewPartPos];}
    function reviewPart(){return program.plan["parts"][reviewPartNo()];}
    function reviewMovement(){return reviewPart()["items"][reviewItem];}
    function reviewPrefill(){
        var item=reviewMovement();reviewRepsKnown=item["reps"]!=null;reviewReps=reviewRepsKnown?minValue(2000,item["reps"]):1;reviewKg=-1;reviewCount=1;
        if(item["kg"]!=null&&item["kg"]>=0&&item["kg"]<=1000&&item["kg"]*4==(item["kg"]*4).toNumber()){reviewKg=(item["kg"]*4).toNumber();}
        var a=program.results[reviewPartNo()]["sets"];
        for(var i=a.size()-1;i>=0;i-=1){if(a[i]["key"].equals(item["key"])){reviewReps=a[i]["reps"];reviewRepsKnown=true;reviewKg=a[i]["kg"]==null?-1:(a[i]["kg"]*4).toNumber();break;}}
        if(item["maxReps"]==true){reviewReps=1;reviewRepsKnown=false;}
    }
    function openReviewSets(){
        if(!canReviewSets()){return;}
        reviewParts=program.reviewPartIndices();reviewPartPos=0;reviewItem=program.firstReviewMovement(reviewPartNo());reviewField=reviewParts.size()==1?1:0;reviewNotice=null;reviewPrefill();screen=30;Ui.requestUpdate();
    }
    function reviewAdjust(delta){
        if(screen==30){
            if(reviewField==0){reviewPartPos=maxValue(0,minValue(reviewParts.size()-1,reviewPartPos+delta));reviewItem=program.firstReviewMovement(reviewPartNo());}
            else{reviewItem=program.stepReviewMovement(reviewPartNo(),reviewItem,delta);}
            reviewPrefill();
        }else if(screen==31){
            if(reviewField==0){reviewReps=maxValue(1,minValue(2000,reviewRepsKnown?reviewReps+delta:maxValue(1,delta)));reviewRepsKnown=true;}
            else if(reviewField==1){if(reviewKg<0&&delta>0){reviewKg=0;}else if(reviewKg==0&&delta<0){reviewKg=-1;}else{reviewKg=maxValue(0,minValue(4000,reviewKg+delta*program.weightStep));}}
            else{
                var outstanding=program.reviewOutstanding(reviewPartNo(),reviewItem);
                if(reviewMovement()["maxReps"]==true){reviewCount=1;Ui.requestUpdate();return;}
                if(delta<0&&reviewCount==1&&outstanding>1){reviewCount=outstanding;}
                else{reviewCount=maxValue(1,minValue(60-program.totalSets(),reviewCount+delta));}
            }
        }
        reviewNotice=null;Ui.requestUpdate();
    }
    function reviewNext(){
        if(screen==30){if(reviewField==0){reviewField=1;}else{reviewField=0;screen=31;}}
        else if(screen==31){
            if(reviewField<2){reviewField+=1;}else{confirmReviewSets();}
        }
        Ui.requestUpdate();
    }
    function confirmReviewSets(){
        if(screen!=31||!canReviewSets()||!reviewRepsKnown){reviewNotice="Vel reps";Ui.requestUpdate();return;}
        var r=program.results[reviewPartNo()];var old=r["sets"];
        if(!program.addReviewSets(reviewPartNo(),reviewItem,reviewReps,reviewKg,reviewCount)){reviewNotice="Setta kunne ikkje leggjast til";Ui.requestUpdate();return;}
        if(!checkpoint()){r["sets"]=old;reviewNotice="Lagring feila";Ui.requestUpdate();return;}
        var savedCount=reviewCount;
        if(program.reviewOutstanding(reviewPartNo(),reviewItem)==0){
            var next=program.nextReviewRow(reviewPartNo(),reviewItem);
            if(next!=null){reviewPartPos=next[0];reviewItem=next[1];}
        }
        reviewPrefill();reviewNotice=savedCount.toString()+" sett lagra";reviewField=1;screen=30;Ui.requestUpdate();
    }
    function reviewSetTouch(x,y,multiplier){
        var f=hgEditorField(x,y,screen==30);
        if(f<0){return false;}
        reviewField=f;
        var delta=hgEditorDirection(f,x,y,screen==30)*multiplier;
        if(delta!=0){reviewAdjust(delta);}else{Ui.requestUpdate();}
        return true;
    }
    function askDiscard(){discardFrom=screen;discardChoice=0;discardError=false;discardRest=0;if(screen==14&&transitionUntil>0){discardRest=maxValue(1,transitionUntil-Sys.getTimer());transitionUntil=0;}screen=23;Ui.requestUpdate();}
    function discardWorkout(){
        // Persist intent before discarding native recording; no archive or GG save.
        if(!discarding){
            if(!journal.markDiscard(sessionId)){discardError=true;Ui.requestUpdate();return;}
            discarding=true;
        }
        if(!fit.discardWorkout()||!journal.clearDiscard(sessionId)){discardError=true;Ui.requestUpdate();return;}
        if(program.active&&bridge.dualAttempt!=null&&bridge.dualAttempt.equals(sessionId)){dualFinal=dualSnapshot(Sys.getTimer(),"discarded");bridge.dualClose(dualFinal);}
        discarding=false;discardError=false;reviewReady=false;saveIntent=false;partialFinish=false;sessionId=null;startedAt=0;storageOk=true;transitionUntil=0;
        engine.reset();program.reset();strength.reset();fit.reset();pulswerk.reset();ghost=null;recordNotice=null;
        goHome();
    }
    // Editing a completed set is not another LAP. Restrict to a single
    // prescribed exercise and no active measured set or recorded part.
    function canCorrectLastSet(){
        return hgMeasuredStrengthProfile()&&engine.state==1&&!engine.prep&&sessionId!=null&&storageOk&&timedStrength()&&!program.partRecorded&&setStartEpoch==null&&program.rows.size()>0&&engine.lapCount()>0;
    }
    function openLastSetCorrection(){
        if(!canCorrectLastSet()){return;}
        correctionRow=program.rows[program.rows.size()-1];
        correctionReps=correctionRow["reps"];
        correctionKg=correctionRow["kg"]==null?-1:(correctionRow["kg"]*4).toNumber();
        correctionField=1;screen=32;Ui.requestUpdate();
    }
    function changeLastSetCorrection(field,delta){
        if(delta==0){Ui.requestUpdate();return;}
        if(field==1){correctionReps=maxValue(1,minValue(2000,correctionReps+delta));}
        else if(field==2){
            if(correctionKg<0){if(delta>0){correctionKg=0;}}
            else if(correctionKg==0&&delta<0){correctionKg=-1;}
            else{correctionKg=maxValue(0,minValue(4000,correctionKg+delta*program.weightStep));}
        }
        Ui.requestUpdate();
    }
    function cancelLastSetCorrection(){correctionRow=null;screen=2;Ui.requestUpdate();}
    function saveLastSetCorrection(){
        if(screen!=32||!canCorrectLastSet()||correctionRow==null||program.rows[program.rows.size()-1]!=correctionRow){cancelLastSetCorrection();return;}
        var oldReps=correctionRow["reps"];var oldKg=correctionRow["kg"];
        var newKg=correctionKg<0?null:correctionKg/4.0;
        if(oldReps==correctionReps&&oldKg==newKg){cancelLastSetCorrection();return;}
        correctionRow["reps"]=correctionReps;correctionRow["kg"]=newKg;correctionCount+=1;
        if(!checkpoint()){
            correctionRow["reps"]=oldReps;correctionRow["kg"]=oldKg;correctionCount-=1;
            cancelLastSetCorrection();vibrate(3);return;
        }
        // FIT lap records already written are raw; final summary is corrected.
        fit.noteCorrection();program.prefill();cancelLastSetCorrection();vibrate(2);
    }
    function undoLast(){
        if(engine.state!=2||engine.lapCount()==0){return;}
        if(program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==2||engine.mode==3||engine.mode==6)){
            if(program.rows.size()==0){return;}program.undoSet();
        }else if(!program.active&&engine.mode==6){
            if(strength.rows.size()==0){return;}
            var next=[];for(var i=0;i<strength.rows.size()-1;i+=1){next.add(strength.rows[i]);}strength.rows=next;strength.restoreLast();recordNotice=null;
        }
        if(engine.undoLap()){if(program.active&&engine.mode==4){roundMovement=0;program.rounds=engine.lapCount();}correctionCount+=1;fit.noteCorrection();checkpoint();vibrate(2);}
    }
    function manualPartStatus(now){
        if((engine.mode<=3||engine.mode==5)&&engine.limit()>0&&engine.elapsed(now)<engine.limit()){return "incomplete";}
        if(engine.mode==4&&program.part()["roundGoal"]!=null&&program.part()["roundGoal"]>0&&engine.lapCount()<program.part()["roundGoal"]){return "incomplete";}
        if(timedStrength()&&program.remainingSets()>0){return "incomplete";}
        if(engine.mode==6&&!timedStrength()){
            var remaining=program.plannedStrengthRemaining();
            if(remaining!=null&&remaining>0){return "incomplete";}
        }
        return "completed";
    }
    function pauseAction(){
        var options=pauseOptions();pauseChoice=maxValue(0,minValue(options.size()-1,pauseChoice));
        var choice=options[pauseChoice];
        if(choice.equals("FORTSET")){screen=2;select();if(engine.state==1){screen=pausedPage;}}
        else if(choice.equals("AVSLUTT DEL")){screen=4;}
        else if(choice.equals("AVSLUTT OKT")){
            if(program.active){partialFinish=!program.lastPart();endPart(partialFinish?"incomplete":manualPartStatus(Sys.getTimer()));}
            else{finishReason="stopped";engine.finish(Sys.getTimer());openReview();}
        }
        Ui.requestUpdate();
    }
    function ghostDelta(){
        if(!program.active||ghost==null||program.part()["mode"]!=0||program.part()["warm"]||engine.lapCount()==0){return null;}
        var old=ghost["parts"];if(old==null||program.partIndex>=old.size()){return null;}
        var r=old[program.partIndex];
        if(!r["id"].equals(program.part()["id"])||r["splits"]==null||engine.lapCount()>r["splits"].size()){return null;}
        var n=engine.lapCount()-1;return engine.laps[n]-r["splits"][n];
    }
    function openHistory() {if(archiveFault||!journal.canStart()){openLocalHistory(22);return;}screen=25;historyListPending=true;bridge.loadGGHistory(0);Ui.requestUpdate();}
    function openLocalHistory(from){historyFrom=from;historyPos=0;detailPos=0;screen=8;Ui.requestUpdate();}
    function selectedHistory() {return journal.readAt(historyPos);}
    function canDeleteHistory(){
        var row=selectedHistory();
        return row!=null&&(row["syncState"]==null||!row["syncState"].equals("pending"));
    }
    function requestHistoryDelete(){
        if(screen!=9||!canDeleteHistory()){return;}
        deleteChoice=0;screen=10;Ui.requestUpdate();
    }
    function openStrength() {
        if(strength.rows.size()>=60) {vibrate(3);return;}
        editField=0;strength.beginEdit();screen=7;Ui.requestUpdate();
    }
    function localSetAction(){
        if(engine.state!=1||engine.prep){return;}
        if(strength.repeatEligible()){confirmStrength();}
        else{openStrength();}
    }
    function confirmStrength() {
        var now=Sys.getTimer();
        if(engine.state!=1 || strength.rows.size()>=60 || !engine.registerLap(now)) {vibrate(3);return;}
        bestBefore=journal.localBest(strength.exercise,strength.reps);
        strength.confirm(engine.elapsed(now)/1000);
        if(strength.load>0&&bestBefore!=null&&strength.load>bestBefore){recordNotice=strength.exercises[strength.exercise]+" "+strength.kgText(strength.load);vibrate(7);}
        fit.lapWithDetail("SET "+strength.rows.size().toString()+" "+strength.exercises[strength.exercise]+" "+strength.reps.toString()+" reps "+strength.kgText(strength.load));checkpoint();screen=2;vibrate(storageOk?8:3);
    }
    // Overview groups (three parts each), followed by full exercise/dose pages.
    function adjustPreview(delta){
        var parts=program.plan["parts"];var lastGroup=idiv(parts.size()-1,3);
        if(previewGroup>=0){
            if(delta>0&&previewGroup<lastGroup){previewGroup+=1;}
            else if(delta>0){previewGroup=-1;program.partIndex=0;itemIndex=0;dosePage=0;}
            else if(delta<0&&previewGroup>0){previewGroup-=1;}
            return;
        }
        var last=program.part()["items"].size()-1;
        if(delta>0&&dosePage+1<program.detailPages(itemIndex)){dosePage+=1;}
        else if(delta<0&&dosePage>0){dosePage-=1;}
        else if(delta>0&&itemIndex<last){itemIndex+=1;dosePage=0;}
        else if(delta<0&&itemIndex>0){itemIndex-=1;dosePage=program.detailPages(itemIndex)-1;}
        else if(delta>0&&!program.lastPart()){program.next();itemIndex=0;dosePage=0;}
        else if(delta<0&&program.partIndex>0){program.partIndex-=1;itemIndex=program.part()["items"].size()-1;dosePage=program.detailPages(itemIndex)-1;}
        else if(delta<0){previewGroup=lastGroup;program.partIndex=0;itemIndex=0;dosePage=0;}
    }
    function adjust(delta) {
        if(screen==32){changeLastSetCorrection(correctionField,delta);}
        else if(screen==22){homeChoice=(homeChoice+delta+2)%2;}
        else if(screen==23){discardChoice=discarding?1:(discardChoice+delta+2)%2;}
        else if(screen==20){reviewChoice=(reviewChoice+delta+3)%3;}
        else if(screen==29){reviewPage=(reviewPage+delta+2)%2;}
        else if(screen==30||screen==31){reviewAdjust(delta);}
        else if(screen==10){deleteChoice=(deleteChoice+delta+2)%2;}
        else if(screen==19){var n=pauseOptions().size();pauseChoice=(pauseChoice+delta+n)%n;}
        else if(screen==21){program.adjustSet(editField,delta);}
        else if(screen==24){connectionChoice=(connectionChoice+delta+4)%4;}
        else if(screen==6){prefRow=(prefRow+delta+7)%7;}
        else if(screen==28){pageChoice=(pageChoice+delta+5)%5;}
        else if(screen==17){program.adjustSet(editField,delta);}
        else if(screen==15){if(resultField==0){program.rounds=maxValue(0,minValue(10000,program.rounds+delta));}else{program.extra=maxValue(0,minValue(program.maxExtra(),program.extra+delta));}}
        else if(screen==12){if(!bridge.busy){programIndex=maxValue(0,minValue(libraryMax(),programIndex+delta));}}
        else if(screen==13&&hgMeasuredStrengthProfile()){adjustPreview(delta);}
        else if(screen==13){
            var last=program.part()["items"].size()-1;
            if(delta>0&&dosePage+1<program.detailPages(itemIndex)){dosePage+=1;}
            else if(delta<0&&dosePage>0){dosePage-=1;}
            else if(delta>0&&itemIndex<last){itemIndex+=1;dosePage=0;}
            else if(delta<0&&itemIndex>0){itemIndex-=1;dosePage=program.detailPages(itemIndex)-1;}
            else if(screen==13&&delta>0&&!program.lastPart()){program.next();itemIndex=0;dosePage=0;}
            else if(screen==13&&delta<0&&program.partIndex>0){program.partIndex-=1;itemIndex=program.part()["items"].size()-1;dosePage=program.detailPages(itemIndex)-1;}
            else if(screen==16){screen=delta>0?3:2;lapScroll=0;}
        }
        else if(screen==7) {strength.adjust(editField,delta);}
        else if(screen==25){bridge.stepGGHistory(delta);}
        else if(screen==8) {historyPos=maxValue(0,minValue(maxValue(0,journal.count()-1),historyPos+delta));}
        else if(screen==9) {
            var row=selectedHistory();
            if(row!=null) {
                var planned=hgHistoryProgramSets(row);var count=planned.size()>0?planned.size():row["sets"].size();
                detailPos=maxValue(0,minValue(maxValue(0,count-1),detailPos+delta));
            }
        }
        else if (screen==0) { engine.mode=(engine.mode+delta+names.size())%names.size(); }
        else if (screen==1) {
            if (engine.mode==0) { engine.minutes=maxValue(1,minValue(180,engine.minutes+delta)); }
            else if (engine.mode==1) {
                if (field==0) { engine.emomSets=maxValue(1,minValue(180,engine.emomSets+delta)); }
                else { engine.every=maxValue(15,minValue(420,engine.every+delta*15)); }
            } else if (engine.mode==2 || engine.mode==3) {
                if (field==0) { engine.work=maxValue(5,minValue(600,engine.work+delta*5)); }
                else if (field==1) { engine.rest=maxValue(0,minValue(600,engine.rest+delta*5)); }
                else { engine.slots=maxValue(1,minValue(60,engine.slots+delta)); }
            }
        } else if (screen==2||screen==11||screen==3||screen==16||screen==26||screen==27) {livePage(delta);}
        Ui.requestUpdate();
    }
    function select() {
        var now=Sys.getTimer();
        if(screen==32){if(correctionField==1){correctionField=2;Ui.requestUpdate();}else{saveLastSetCorrection();}return;}
        if(screen==22){homeAction();return;}
        if(screen==23){if(discardChoice==1||discarding){discardWorkout();}else{back();}return;}
        if(screen==19){pauseAction();return;}
        if((screen==2||screen==3||screen==11||screen==16||screen==26||screen==27)&&engine.state==1&&!engine.prep){pausedPage=screen;clearSetTiming();captureActivityTotals();fit.pause();engine.toggle(now);pauseChoice=0;screen=19;if(sessionId!=null){checkpoint();}Ui.requestUpdate();return;}
        if(screen==20){if(reviewChoice==2){askDiscard();}else if(reviewChoice==1){openReviewDetails();}else{reviewSaveAction();}return;}
        if(screen==29){if(reviewPage==0&&canReviewSets()){openReviewSets();}else{closeReviewDetails();}return;}
        if(screen==30||screen==31){reviewNext();return;}
        if(screen==21){if(editField<2){editField+=1;Ui.requestUpdate();}else{screen=19;Ui.requestUpdate();}return;}
        if(screen==12){if(bridge.busy){return;}if(programIndex>bridge.count()&&bridge.morePlans){programIndex=0;bridge.nextPage();}else if(programIndex>=bridge.count()){programIndex=0;bridge.refreshPlans();}else{selectPlan();}Ui.requestUpdate();return;}
        if(screen==13){choosePlanStart();return;}
        if(screen==14){startNextPart();return;}
        if(screen==18){partialFinish=true;transitionUntil=0;if(planMenuFrom==15){pendingPartStatus="incomplete";recordPart();}else{program.finished=true;finishReason="incomplete";openReview();}return;}
        if(screen==15){if(resultField==0&&program.maxExtra()>0){resultField=1;Ui.requestUpdate();}else{recordPart();Ui.requestUpdate();}return;}
        if(screen==16||screen==26||screen==27){screen=2;Ui.requestUpdate();return;}
        if(screen==17){if(editField<2){editField+=1;}else{confirmPlanSet();}Ui.requestUpdate();return;}
        if(screen==7) {if(editField<2){editField+=1;}else{confirmStrength();}Ui.requestUpdate();return;}
        if(screen==25){openLocalHistory(25);return;}
        if(screen==8) {if(selectedHistory()!=null){screen=9;detailPos=0;} Ui.requestUpdate();return;}
        if(screen==9){back();return;}
        if(screen==10) {
            if(deleteChoice==0){screen=9;Ui.requestUpdate();return;}
            if(journal.removeAt(historyPos)){historyPos=0;screen=8;}else{deleteChoice=0;screen=9;vibrate(3);}
            Ui.requestUpdate();return;
        }
        if(screen==24){if(bridge.pairDisplay!=null){bridge.pollChallenge();}else if(connectionChoice==0){if(bridge.token==null){bridge.refreshPlans();}else{bridge.checkAuth();}}else if(connectionChoice==1){bridge.refreshPlans();}else if(connectionChoice==2){bridge.sendPendingManual(journal);}else{screen=connectionFrom;}Ui.requestUpdate();return;}
        if (screen==6) {if(prefRow==3){connectionFrom=6;screen=24;connectionChoice=0;Ui.requestUpdate();}else if(prefRow==6){if(engine.state==0&&!engine.prep&&!program.active){bridge.toggleMirror();}Ui.requestUpdate();}else{changePref(1);}return;}
        if(screen==28){prefs.togglePage(pageChoice);Ui.requestUpdate();return;}
        if (screen==0) {
            if(!journal.canStart()) {openHistory();return;}
            program.reset();ghost=null;recordNotice=null;correctionCount=0;reviewReady=false;saveIntent=false;partialFinish=false;engine.reset(); fit.reset(); strength.reset(); pulswerk.reset(); sessionId=null; finishReason="stopped";field=0; pulse=null; startedAt=0; storageOk=true;
            restoreQuick();
            if (engine.mode>=4) { screen=2; } else { screen=1; }
        } else if (screen==1) {
            var last=engine.mode==1?1:(engine.mode==2||engine.mode==3?2:0);
            if (field<last) { field+=1; }
            else {
                saveQuick();screen=2;
            }
        } else if(screen==3||screen==11) {screen=2;}
        else if (screen==2) {
            if(engine.state==1 && !engine.prep) { fit.pause(); }
            else if(engine.state==2) { fit.resume(); }
            var wasPaused=engine.state==2;engine.toggle(now); screen=wasPaused&&engine.state==1?pausedPage:2;
            if(sessionId!=null) {checkpoint();}
        } else if (screen==4) {
            if(program.active){endPart(manualPartStatus(now));}
            else{finishReason="stopped";engine.finish(now);openReview();}
        } else if (screen==5) {
            if(fit.needsSave()||!storageOk) {finishRecording();}
            else { engine.reset();program.reset();sessionId=null;goHome(); }
        }
        Ui.requestUpdate();
    }
    function back() {
        var now=Sys.getTimer();
        if(screen==32){cancelLastSetCorrection();return true;}
        if(screen==22){return false;}
        if(screen==23){if(!discarding){screen=discardFrom;if(screen==14&&discardRest>0){transitionUntil=Sys.getTimer()+discardRest;}discardRest=0;}Ui.requestUpdate();return true;}
        if(screen==19){screen=2;Ui.requestUpdate();return true;}
        if(screen==20){reviewChoice=0;Ui.requestUpdate();return true;}
        if(screen==29){closeReviewDetails();return true;}
        if(screen==30){screen=29;reviewPage=0;Ui.requestUpdate();return true;}
        if(screen==31){screen=30;reviewField=1;reviewNotice=null;reviewPrefill();Ui.requestUpdate();return true;}
        if(screen==21){program.cancelEdit();screen=19;Ui.requestUpdate();return true;}
        if(screen==12){program.reset();goHome();return true;}
        if(screen==13){program.reset();screen=12;Ui.requestUpdate();return true;}
        if(screen==14||screen==15){planMenuFrom=screen;screen=18;if(screen==18&&planMenuFrom==14&&transitionUntil>0){discardRest=maxValue(1,transitionUntil-now);transitionUntil=0;}Ui.requestUpdate();return true;}
        if(screen==18){screen=planMenuFrom;if(screen==14&&discardRest>0){transitionUntil=now+discardRest;}discardRest=0;Ui.requestUpdate();return true;}
        if(screen==16||screen==26||screen==27||screen==3||screen==11){if(engine.state==1&&!engine.prep){screen=2;return back();}screen=2;Ui.requestUpdate();return true;}
        if(screen==17){clearSetTiming();program.cancelEdit();screen=2;Ui.requestUpdate();return true;}
        if(screen==7) {strength.cancelEdit();screen=2;Ui.requestUpdate();return true;}
        if(screen==10){screen=9;Ui.requestUpdate();return true;}
        if(screen==9) {screen=8;Ui.requestUpdate();return true;}
        if(screen==8) {
            if(archiveFault) {archiveFault=!journal.recover();if(archiveFault){Ui.requestUpdate();return true;}}
            screen=historyFrom;Ui.requestUpdate();return true;
        }
        if(screen==25){screen=22;Ui.requestUpdate();return true;}
        if(screen==24){screen=connectionFrom;Ui.requestUpdate();return true;}
        if(screen==28){screen=6;Ui.requestUpdate();return true;}
        if (screen==6) {screen=helpFrom;Ui.requestUpdate();return true;}
        if (screen==0) {goHome();return true;}
        if (screen==1) { if (field>0) { field-=1; } else { screen=0; } }
        else if(screen==3||screen==11){screen=2;}
        else if (screen==2) {
            if (engine.prep) { engine.prep=false; }
            else if(engine.state==0){
                if(program.active){
                    if(sessionId==null){program.active=false;previewGroup=0;itemIndex=0;dosePage=0;screen=13;}
                    else{
                        // The previous blocks already belong to this session.
                        // Offer an incomplete review, never default to discarding them.
                        planMenuFrom=2;screen=18;discardRest=0;
                    }
                }else{screen=1;if(engine.mode>=4){screen=0;}}
            }
            else if (engine.state==2) { pauseChoice=0;screen=19; }
            else if(engine.state==1&&program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==6||engine.mode==2||engine.mode==3)){if(timedStrength()){timedSetAction();}else{fastSet();}}
            else if(engine.state==1 && engine.mode==6&&!program.active) {localSetAction();}
            else if(engine.state==1&&engine.mode==4&&program.active&&sequentialRoundAction(now)){return true;}
            else if (engine.state==1 && engine.registerLap(now)) {
                fit.lap();
                if(program.active&&engine.mode==4&&program.part()["roundGoal"]!=null&&program.part()["roundGoal"]>0){
                    program.rounds=engine.lapCount();
                    if(program.rounds>=program.part()["roundGoal"]){endPart("completed");return true;}
                }
                checkpoint();vibrate(storageOk?8:3);
            }
        } else if (screen==4) { screen=2; }
        else if(screen==5){if(!fit.needsSave()&&storageOk){engine.reset();program.reset();sessionId=null;goHome();}}
        Ui.requestUpdate(); return true;
    }
    function mmss(value) {
        return idiv(value,60).format("%02d")+":"+(value%60).format("%02d");
    }
    function toggleTouch() {prefRow=0;changePref(1); }
    // KOMMANDOWERK overlays the current view. The underlying timer keeps ticking.
    function commandOptions(){
        var opts=["Tilbake"];
        if(discarding||engine.prep){return opts;}
        if(screen==22){
            opts.add("Hent økter");opts.add("Tildelte økter");opts.add("WOD-bibliotek");opts.add("Fri trening");opts.add("Treningslogg");if(journal.pendingCount()>0){opts.add("Send resultat");}opts.add("Klokka mi");opts.add("Innstillingar");return opts;
        }
        if(screen==0||screen==12){
            if(screen==0){opts.add("Set favoritt");}
            else{
                opts.add("Byt nivå");opts.add("Favorittar");
                if(bridge.planAt(programIndex)!=null){opts.add("Merk / fjern favoritt");}
                opts.add("Alle økter");
            }
            opts.add("Dagens økt");opts.add("Tildelte økter");opts.add("WOD-bibliotek");opts.add("Fri trening");opts.add("Treningslogg");opts.add("Heim");opts.add("Klokka mi");opts.add("Innstillingar");
        }else if(screen==2||screen==3||screen==11||screen==16||screen==26||screen==27){
            // Contextually useful destinations; safe default remains Tilbake.
            if(engine.state==1){
                opts.add("Pause");
                if(engine.mode==6&&hgMeasuredStrengthProfile()&&canCorrectLastSet()){opts.add("Endre siste sett");}
                if(program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==6||engine.mode==2||engine.mode==3)){opts.add("Endre sett");}
                else if(!program.active&&engine.mode==6){opts.add("Endre sett");}
            }else if(engine.state==2){opts.add("Pausemeny");}
            if(screen!=2){opts.add("Timer");}
            if(screen!=11){opts.add("Puls");}else{opts.add(pulseZones?"Pulsgraf":"Soneoversikt");}
            if(screen!=3&&(engine.mode==0||engine.mode==1||engine.mode==4||engine.mode==6)){opts.add("Rundar / sett");}
            if(program.active&&screen!=16){opts.add("Øvingsoversikt");}if(screen==16){opts.add("Neste øving / dose");opts.add("Førre øving / dose");}if(screen==3){opts.add("Eldre rundetider");opts.add("Nyare rundetider");}
        }else if(screen==5){if(storageOk&&!fit.needsSave()&&journal.pendingCount()>0){opts.add("Send resultat");}}
        else if(screen==19){opts.add("Timer");if(engine.lapCount()>0){opts.add("Angre siste");}if(program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==6)){opts.add("Juster neste");}}
        else if(screen==1||screen==7||screen==17||screen==21||screen==15){opts.add("Neste felt");opts.add("Førre felt");if(screen==1){opts.add("Vel tal");opts.add("Hurtigval");}}
        else if(screen==13){
            // The native Garmin route is an explicit option, not a hidden alternate start.
            if(nativeCommandEligible()&&bridge.nativeWorkoutEligible(program.plan)){
                if(bridge.nativeWorkoutReady(program.plan)){opts.add("Garmin: start styrke");}
                else{opts.add("Garmin: hent (60s kvile)");}
            }
            opts.add("Neste øving / dose");opts.add("Førre øving / dose");opts.add("WOD-bibliotek");
        }
        else if(screen==6){opts.add("Klokka mi");if(dataPageProfile().equals("local")){opts.add("Datasider");}}
        else if(screen==28){if(pageChoice>0){opts.add("Flytt opp");}if(pageChoice<4){opts.add("Flytt ned");}opts.add("Standard");}
        else if(screen==24){
            opts.add(bridge.token==null?"Kople til GG":"Sjekk kontakt");
            opts.add("Hent økter");
            if(journal.pendingCount()>0){opts.add("Send resultat");}
            if(bridge.token!=null){opts.add(bridge.dualEnabled()?"Mobilvising av":"Mobilvising på");}
        }
        else if(screen==25){opts.add("Vel økt");opts.add("Oppdater logg");opts.add("Klokkelogg");opts.add("Klokka mi");opts.add("Heim");}
        else if(screen==8||screen==9){if(screen==9&&canDeleteHistory()){opts.add("Slett lokal kopi");}opts.add("Heim");}
        // Native Garmin is opt-in, visible only for an eligible idle strength plan.
        // Keep the ordinary GG start and every live-training menu unchanged.
        if(screen==12&&nativeCommandEligible()){
            var nativePlan=bridge.planAt(programIndex);
            if(bridge.nativeWorkoutEligible(nativePlan)){
                if(bridge.nativeWorkoutReady(nativePlan)){opts.add("Garmin: start styrke");}
                else{opts.add("Garmin: hent (60s kvile)");}
            }
        }
        return opts;
    }
    function closeCommand(){commandOpen=false;Ui.requestUpdate();}
    function commandValid(){return commandOpen&&screen==commandFrom&&engine.state==commandState&&engine.prep==commandPrep&&!discarding;}
    function nativeCommandEligible(){
        // Do not push a native view while training, preparing, transitioning, or saving.
        // View.onHide stops refreshTimer: the live overlay must remain in the current view.
        return engine.state==0&&!engine.prep&&sessionId==null&&!discarding&&!program.active&&!fit.needsSave()&&(screen==22||screen==0||screen==1||screen==6||screen==12||screen==13||screen==24||screen==25||screen==28);
    }
    function nativeCommandSelected(origin,choice){
        if(screen!=origin||!nativeCommandEligible()){return;}
        var opts=commandOptions();
        for(var i=0;i<opts.size();i+=1){if(opts[i].equals(choice)){
            commandFrom=screen;commandState=engine.state;commandPrep=engine.prep;commandChoice=i;commandOpen=true;commandSelect();return;
        }}
    }
    // One shared descriptor for native numeric selection. No timer starts here.
    function quickNumberSpec(){
        if(engine.mode==0){return ["Minutt",1,180,1,engine.minutes];}
        if(engine.mode==1){
            if(field==0){return ["Intervall",1,180,1,engine.emomSets];}
            return ["Sekund per intervall",15,420,15,engine.every];
        }
        if(engine.mode==2||engine.mode==3){
            if(field==0){return ["Arbeid · sek",5,600,5,engine.work];}
            if(field==1){return ["Kvile · sek",0,600,5,engine.rest];}
            return ["Intervall",1,60,1,engine.slots];
        }
        return null;
    }
    function acceptQuickNumber(mode,selectedField,value){
        if(screen!=1||engine.state!=0||engine.prep||program.active||engine.mode!=mode||field!=selectedField){return;}
        var spec=quickNumberSpec();
        if(spec==null||!(value instanceof L.Number)||value<spec[1]||value>spec[2]||(value-spec[1])%spec[3]!=0){return;}
        if(mode==0){engine.minutes=value;}
        else if(mode==1){if(field==0){engine.emomSets=value;}else{engine.every=value;}}
        else if(mode==2||mode==3){if(field==0){engine.work=value;}else if(field==1){engine.rest=value;}else{engine.slots=value;}}
        Ui.requestUpdate();
    }
    function openQuickNumber(){
        if(screen!=1||!nativeCommandEligible()||!(Ui has :Picker)){return;}
        var spec=quickNumberSpec();if(spec==null){return;}
        var factory=new HgNumberFactory(spec[1],spec[2],spec[3]);
        var pos=maxValue(0,minValue(factory.getSize()-1,idiv(spec[4]-spec[1]+idiv(spec[3],2),spec[3])));
        var picker=new Ui.Picker({:title=>new Ui.Text({:text=>spec[0],:color=>G.COLOR_WHITE,:font=>G.FONT_SMALL,:justification=>G.TEXT_JUSTIFY_CENTER}),:pattern=>[factory],:defaults=>[pos]});
        Ui.pushView(picker,new HgNumberDelegate(self,engine.mode,field),Ui.SLIDE_IMMEDIATE);
    }
    function tryNativeCommand(){
        if(!nativeCommandEligible()||!(Ui has :Menu2)){return false;}
        var opts=commandOptions();var factory=new HgMenuFactory(hgAccent(bridge.designValue("accent","orange")));
        var title=screen==24?"TILKOPLING":screen==12?"ØKTBIBLIOTEK":screen==25?"TRENINGSLOGG":screen==6||screen==28?"INNSTILLINGAR":screen==13?"FØREBU ØKT":screen==0?"FRI TRENING":"HANDGELENK";
        var menu=factory.create(title);
        for(var i=0;i<opts.size();i+=1){factory.add(menu,opts[i],opts[i],null);}
        Ui.pushView(menu,new HgNativeCommandDelegate(self,screen),Ui.SLIDE_IMMEDIATE);return true;
    }
    function openCommand(){
        if(commandOpen){closeCommand();return;}
        // Confirmation, saving, preparation and transition screens retain exclusive controls.
        if(discarding||engine.prep||commandOptions().size()<2){return;}
        if(tryNativeCommand()){return;}
        commandFrom=screen;commandState=engine.state;commandPrep=engine.prep;
        commandChoice=0;commandOpen=true;Ui.requestUpdate();
    }
    function commandWindow(){return maxValue(0,minValue(commandChoice-1,commandOptions().size()-3));}
    function commandAdjust(delta){
        if(!commandValid()){closeCommand();return;}
        var n=commandOptions().size();commandChoice=(commandChoice+delta+n)%n;Ui.requestUpdate();
    }
    function commandSelect(){
        if(!commandValid()){closeCommand();return;}
        var opts=commandOptions();
        if(commandChoice<0||commandChoice>=opts.size()){closeCommand();return;}
        var choice=opts[commandChoice];closeCommand();
        if(choice.equals("Tilbake")){return;}
        if(choice.equals("Heim")){if(!archiveFault){goHome();}}
        else if(choice.equals("Dagens økt")){homeChoice=0;homeAction();}
        else if(choice.equals("Tildelte økter")){assignedShortcut();}
        else if(choice.equals("WOD-bibliotek")){if(screen==13){program.reset();}openWods();}
        else if(choice.equals("Fri trening")){openFreeTraining();}
        else if(choice.equals("Set favoritt")&&screen==0){prefs.setFavorite(engine.mode);}
        else if(choice.equals("Byt nivå")&&screen==12){bridge.cycleLevel();}
        else if(choice.equals("Favorittar")&&screen==12){bridge.openFavorites();}
        else if(choice.equals("Merk / fjern favoritt")&&screen==12){bridge.toggleFavorite(bridge.planAt(programIndex));}
        else if(choice.equals("Alle økter")&&screen==12&&!bridge.busy){bridge.restoreFirst();programIndex=0;if(bridge.count()==0){bridge.refreshPlans();}}
        else if(choice.equals("Treningslogg")){openHistory();}
        else if(choice.equals("Vel økt")&&screen==25){openNativeHistory();}
        else if(choice.equals("Oppdater logg")&&screen==25){historyListPending=true;bridge.loadGGHistory(0);}
        else if(choice.equals("Klokkelogg")&&screen==25){openLocalHistory(25);}
        else if(choice.equals("Slett lokal kopi")&&screen==9){requestHistoryDelete();}
        else if(choice.equals("Innstillingar")){helpFrom=screen;prefRow=0;screen=6;openNativeSettings();}
        else if(choice.equals("Datasider")&&screen==6&&dataPageProfile().equals("local")){pageChoice=0;screen=28;}
        else if(choice.equals("Flytt opp")&&screen==28){pageChoice=prefs.movePage(pageChoice,-1);}
        else if(choice.equals("Flytt ned")&&screen==28){pageChoice=prefs.movePage(pageChoice,1);}
        else if(choice.equals("Standard")&&screen==28){prefs.resetPages();pageChoice=0;}
        else if(choice.equals("Klokka mi")){connectionFrom=screen;connectionChoice=0;screen=24;}
        else if(choice.equals("Garmin: hent (60s kvile)")&&(screen==12||screen==13)&&nativeCommandEligible()){bridge.downloadNativeWorkout(screen==13?program.plan:bridge.planAt(programIndex));}
        else if(choice.equals("Garmin: start styrke")&&(screen==12||screen==13)&&nativeCommandEligible()){bridge.launchNativeWorkout(screen==13?program.plan:bridge.planAt(programIndex));}
        else if(choice.equals("Native: hent test")&&screen==24&&nativeCommandEligible()){bridge.downloadNativePilot();}
        else if(choice.equals("Native: start test")&&screen==24&&nativeCommandEligible()){bridge.launchNativePilot();}
        else if((choice.equals("Mobilvising på")||choice.equals("Mobilvising av"))&&screen==24&&engine.state==0&&!engine.prep&&!program.active){bridge.toggleMirror();}
        else if(choice.equals("Test nett")){bridge.probe();}
        else if(choice.equals("Kople til GG")&&screen==24){bridge.refreshPlans();}
        else if(choice.equals("Sjekk kontakt")){bridge.checkAuth();}
        else if(choice.equals("Hent økter")){if(screen==22){connectionFrom=22;connectionChoice=1;screen=24;}bridge.refreshPlans();}
        else if(choice.equals("Oppdater design")&&screen==24&&engine.state==0&&!engine.prep&&sessionId==null&&storageOk&&!fit.needsSave()&&journal.pendingCount()==0){bridge.refreshDesign();}
        else if(choice.equals("Send resultat")){if(screen==22){connectionFrom=22;connectionChoice=2;screen=24;}bridge.sendPendingManual(journal);}
        else if(choice.equals("Timer")){screen=2;}
        else if(choice.equals("Puls")){pulseZones=false;screen=11;}
        else if(choice.equals("Soneoversikt")&&screen==11){pulseZones=true;}
        else if(choice.equals("Pulsgraf")&&screen==11){pulseZones=false;}
        else if(choice.equals("Rundar / sett")){screen=3;lapScroll=0;}
        else if(choice.equals("Øvingsoversikt")&&program.active){openLiveOverview();}
        else if(choice.equals("Endre siste sett")){openLastSetCorrection();}
        else if(choice.equals("Endre sett")&&engine.state==1&&!engine.prep){
            if(program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==6||engine.mode==2||engine.mode==3)){openPlanSet();}
            else if(!program.active&&engine.mode==6){openStrength();}
        }
        else if(choice.equals("Pause")&&engine.state==1){select();}
        else if(choice.equals("Pausemeny")&&engine.state==2){pauseChoice=0;screen=19;}
        else if(choice.equals("Vel tal")&&screen==1){openQuickNumber();}
        else if(choice.equals("Hurtigval")&&screen==1){quickPreset();}
        else if(choice.equals("Neste felt")||choice.equals("Førre felt")){
            var delta=choice.equals("Neste felt")?1:-1;
            if(screen==15){var fields=program.maxExtra()>0?2:1;resultField=(resultField+delta+fields)%fields;}
            else if(screen==1){var n=engine.mode==1?2:(engine.mode==2||engine.mode==3?3:1);field=(field+delta+n)%n;}
            else{editField=(editField+delta+3)%3;}
        }
        else if(choice.equals("Neste øving / dose")){if(screen==16){browseExercise(1);}else{adjust(1);}}
        else if(choice.equals("Førre øving / dose")){if(screen==16){browseExercise(-1);}else{adjust(-1);}}
        else if(choice.equals("Eldre rundetider")&&screen==3){lapScroll=minValue(maxValue(0,engine.lapCount()-3),lapScroll+1);}
        else if(choice.equals("Nyare rundetider")&&screen==3){lapScroll=maxValue(0,lapScroll-1);}
        else if(choice.equals("Angre siste")&&screen==19){undoLast();}
        else if(choice.equals("Juster neste")&&screen==19){program.beginEdit();editField=0;screen=21;}
        Ui.requestUpdate();
    }
    function commandTap(x,y){
        if(!acceptGesture()){return true;}
        if(!commandValid()){closeCommand();return true;}
        if(engine.state==1&&!touchTraining){return true;}
        if(x>=45&&x<215&&y>=58&&y<202){
            var row=idiv(y-58,48);
            if((y-58)%48<42&&commandWindow()+row<commandOptions().size()){commandChoice=commandWindow()+row;commandSelect();}
        }else if(y>=212&&y<242){closeCommand();}
        return true;
    }
    function acceptGesture() {
        var now=Sys.getTimer();
        var delay=hgSimpleProfile()?220:300;
        if(lastGesture!=null){var age=tickDelta(now,lastGesture);if(age>=0&&age<delay){return false;}}
        lastGesture=now;return true;
    }
    // Touch-first devices must be able to navigate pause/save even with only START.
    // Single press confirms after the double-click window; double press only moves focus.
    function primaryChoiceNow(){return screen==19?pauseChoice:reviewChoice;}
    function cancelPrimary(){primaryAt=null;primaryScreen=-1;primaryChoice=-1;}
    function primaryEligible(){return prefs.touchRequired&&!hgSimpleProfile()&&!commandOpen&&!discarding&&(screen==19||(screen==20&&reviewChoice!=0));}
    function primaryPress(now){
        if(!primaryEligible()){cancelPrimary();select();return;}
        if(primaryAt!=null&&primaryScreen==screen&&primaryChoice==primaryChoiceNow()){
            var age=tickDelta(now,primaryAt);
            if(age>=0&&age<=450){cancelPrimary();adjust(1);return;}
        }
        cancelPrimary();primaryAt=now;primaryScreen=screen;primaryChoice=primaryChoiceNow();Ui.requestUpdate();
    }
    function primaryTick(now){
        if(primaryAt==null){return;}
        if(!primaryEligible()||primaryScreen!=screen||primaryChoice!=primaryChoiceNow()){cancelPrimary();return;}
        var age=tickDelta(now,primaryAt);
        if(age<0){cancelPrimary();return;}
        if(age>450){cancelPrimary();select();}
    }
    function editTouch(x,y,multiplier,allowFocus){
        var result=screen==15;
        var f=hgEditorField(x,y,result);
        if(f<0||(result&&f==1&&program.maxExtra()==0)){return false;}
        var delta=hgEditorDirection(f,x,y,result)*multiplier;
        if(delta==0&&!allowFocus){return false;}
        if(result){resultField=f;if(delta!=0){adjust(delta);}}
        else{
            editField=f;
            if(delta!=0){if(screen==7){strength.adjust(f,delta);}else{program.adjustSet(f,delta);}}
        }
        Ui.requestUpdate();return true;
    }
    function tap(x,y) {
        if(!acceptGesture()) {return true;}
        if(engine.state==1&&!touchTraining&&(screen==7||screen==17)){return true;}
        // All rendered controls use the same normalized rectangles as hit testing.
        if(screen==32){
            var cf=hgEditorField(x,y,false);
            if(cf==1||cf==2){correctionField=cf;changeLastSetCorrection(cf,hgEditorDirection(cf,x,y,false));}
            else if(hgEditorContains(hgCorrectionRect(0),x,y)){saveLastSetCorrection();}
            else if(hgEditorContains(hgCorrectionRect(1),x,y)){cancelLastSetCorrection();}
        }else if(screen==22){
            var hit=hgHomeHit(x,y);
            if(hit>=0&&hit<2){homeChoice=hit;homeAction();}
        }else if(screen==23){
            if(x>=48&&x<212&&y>=125&&y<163){discardChoice=1;select();}
            else if(x>=48&&x<212&&y>=171&&y<207){back();}
        }else if(screen==19){
            if(x>=42&&x<218&&y>=66&&y<104){pauseChoice=0;pauseAction();}
            else if(pauseOptions().size()==3&&x>=42&&x<218&&y>=111&&y<149){pauseChoice=1;pauseAction();}
            else if(x>=53&&x<207&&y>=156&&y<194){pauseChoice=pauseOptions().size()-1;pauseAction();}
            else if(x>=66&&x<194&&y>=202&&y<229&&prefs.touchRequired&&!hgSimpleProfile()){openCommand();}
        }else if(screen==20){
            var hitRow=hgReviewHit(x,y,hgSimpleProfile());if(hitRow>=0){reviewChoice=hitRow;select();}
        }else if(screen==29){
            if(x>=65&&x<195&&y>=193&&y<229){select();}
        }else if(screen==30||screen==31){
            if(!reviewSetTouch(x,y,1)&&x>=50&&x<210&&y>=190&&y<225){if(screen==30){reviewField=1;}else{reviewField=2;}reviewNext();}
         }else if(screen==21){
            if(!editTouch(x,y,1,true)){
                if(y>=190&&y<225&&x>=50&&x<210){screen=19;}
                else if(y>=229&&x>=65&&x<195){back();}
            }
        }else if(screen==0) {
            if(y>=49 && y<85 && x>=48 && x<212) {adjust(-1);}
            else if(y>=90 && y<154 && x>=20 && x<240) {select();}
            else if(y>=160 && y<196 && x>=48 && x<212) {adjust(1);}
            else if(y>=202 && y<235 && x>=65 && x<195) {goHome();}
        } else if(screen==1) {
            if(y>=102 && y<158 && x>=20 && x<76) {adjust(-1);}
            else if(y>=102 && y<158 && x>=184 && x<240) {adjust(1);}
            else if(y>=180 && y<216 && x>=45 && x<215) {select();}
            else if(y>=35 && y<65 && x>=70 && x<190) {back();}
        } else if(screen==2) {
            if(engine.prep) {if(touchTraining&&hgHit(4,x,y)){select();}return true;}
            if(engine.state==1) {
                if(touchTraining&&hgHit(0,x,y)){back();}
                else if(touchTraining&&hgHit(1,x,y)){select();}
            } else {
                if(hgHit(2,x,y)){select();}
                else if((engine.state==0||engine.state==2)&&hgHit(3,x,y)){back();}
            }
        } else if(screen==11) {
            if(y>=193 && y<229 && x>=65 && x<195) {screen=2;}
        } else if(screen==3) {
            if(y>=193 && y<229 && x>=65 && x<195) {screen=2;}
        } else if(screen==4) {
            if(y>=125 && y<163 && x>=48 && x<212) {select();}
            else if(y>=171 && y<207 && x>=48 && x<212) {back();}
        } else if(screen==5) {
            if(y>=193 && y<229 && x>=56 && x<204) {select();}
        } else if(screen==28){
            var row=hgSettingHit(x,y);
            if(row>=0&&pageWindow()+row<5){pageChoice=pageWindow()+row;select();}
            else if(x>=65&&x<195&&y>=219&&y<242){if(prefs.touchRequired){openCommand();}else{back();}}
        } else if(screen==6) {
            var row=hgSettingHit(x,y);
            if(row>=0&&prefWindow()+row<7){prefRow=prefWindow()+row;select();}
            else if(y>=212&&y<239&&x>=65&&x<195){back();}
        }else if(screen==24){
            if(bridge.pairDisplay!=null){if(x>=65&&x<195&&y>=193&&y<229){select();}}else{var row=hgConnectionHit(x,y);if(row>=0){connectionChoice=row;select();}}
        } else if(screen==7) {
            if(!editTouch(x,y,1,true)){
                if(y>=190&&y<225&&x>=50&&x<210){confirmStrength();}
                else if(y>=229&&x>=65&&x<195){back();}
            }
        } else if(screen==25){
            if(x>=70&&x<190&&y>=52&&y<83){adjust(-1);}
            else if(x>=70&&x<190&&y>=171&&y<202){adjust(1);}
            else if(x>=65&&x<195&&y>=207&&y<237){select();}
            // GG summary has no detail endpoint yet. Refresh is explicit in MENU.
            // A tap on the read-only summary must not launch a hidden request.
        } else if(screen==8) {
            if(x>=70&&x<190&&y>=52&&y<83){adjust(-1);}
            else if(x>=32&&x<228&&y>=88&&y<166){select();}
            else if(x>=70&&x<190&&y>=171&&y<202){adjust(1);}
            else if(x>=70&&x<190&&y>=207&&y<237){back();}
        } else if(screen==9) {
            if(x>=70&&x<190&&y>=55&&y<85){adjust(-1);}
            else if(x>=70&&x<190&&y>=166&&y<195){adjust(1);}
            else if(y>=199&&y<230&&x>=57&&x<203){if(canDeleteHistory()){openCommand();}else{back();}}
        } else if(screen==12){
            if(x>=45&&x<215&&y>=52&&y<83){adjust(-1);}
            else if(x>=28&&x<232&&y>=88&&y<166){select();}
            else if(x>=45&&x<215&&y>=171&&y<202){adjust(1);}
            else if(x>=65&&x<195&&y>=207&&y<237&&!bridge.busy){programIndex=libraryMax();select();}
        } else if(screen==13){
            if(hgMeasuredStrengthProfile()){
                if(hgPreviewHit(x,y)){choosePlanStart();}
            }else if(hgSimpleProfile()){
                if(x>=42&&x<218&&y>=120&&y<165){choosePlanStart();}
                else if(x>=65&&x<195&&y>=180&&y<216){back();}
            }else if(y>=55&&y<85){adjust(-1);}
            else if(y>=105&&y<166){dosePage=(dosePage+1)%program.detailPages(itemIndex);}
            else if(y>=167&&y<195){adjust(1);}
            else if(y>=199&&y<231){select();}
            else if(y>=232){back();}
        } else if(screen==14){
            if(transitionUntil==0&&x>=65&&x<195&&y>=193&&y<229){select();}
            else if(x>=65&&x<195&&y>=230&&y<246){back();}
        } else if(screen==18){
            if(x>=48&&x<212&&y>=125&&y<163){select();}
            else if(x>=48&&x<212&&y>=171&&y<207){back();}
        } else if(screen==15){
            if(!editTouch(x,y,1,true)){
                if(y>=193&&y<229&&x>=65&&x<195){recordPart();}
                else if(y>=230&&x>=65&&x<195){back();}
            }
        } else if(screen==16){
            if(x>=90&&x<170&&y>=55&&y<85){browseExercise(-1);}
            else if(x>=40&&x<220&&y>=105&&y<166){dosePage=(dosePage+1)%program.detailPages(itemIndex);}
            else if(x>=90&&x<170&&y>=167&&y<195){browseExercise(1);}
            else if(x>=57&&x<203&&y>=199&&y<231){screen=2;}
        } else if(screen==26||screen==27){
            if(x>=65&&x<195&&y>=193&&y<229){screen=2;}
        } else if(screen==17){
            if(!editTouch(x,y,1,true)){
                if(y>=190&&y<225&&x>=50&&x<210){confirmPlanSet();}
                else if(y>=229&&x>=65&&x<195){back();}
            }
        } else if(screen==10) {
            if(y>=125 && y<163 && x>=48 && x<212) {deleteChoice=1;select();}
            else if(y>=171 && y<207 && x>=48 && x<212) {back();}
        }
        Ui.requestUpdate();return true;
    }
    function swipe(direction) {
        if(!acceptGesture()) {return true;}
        if(engine.state==1&&!touchTraining&&(screen==7||screen==17)){return true;}
        if(engine.prep){return true;}
        if(screen==32){
            if(direction==Ui.SWIPE_RIGHT){cancelLastSetCorrection();}
            else if(direction==Ui.SWIPE_UP||direction==Ui.SWIPE_DOWN){correctionField=3-correctionField;Ui.requestUpdate();}
            return true;
        }
        // Venu native-first: scrolling moves focus, never changes a dose.
        // Only explicit +/- controls change reps/weight; right swipe uses the
        // existing return/cancel path (result review retains its exit prompt).
        if((screen==7||screen==15||screen==17||screen==21||screen==30||screen==31)&&hgSimpleProfile()){
            if(direction==Ui.SWIPE_RIGHT){return back();}
            if(direction==Ui.SWIPE_UP||direction==Ui.SWIPE_DOWN){
                var step=direction==Ui.SWIPE_UP?1:-1;
                if(screen==30||screen==31){
                    var reviewCount=screen==30?2:3;
                    reviewField=(reviewField+reviewCount+step)%reviewCount;
                }else if(screen==15){
                    var resultCount=program.maxExtra()>0?2:1;
                    resultField=(resultField+resultCount+step)%resultCount;
                }else{
                    editField=(editField+3+step)%3;
                }
                Ui.requestUpdate();
            }
            return true;
        }
        if(screen==22||screen==23||screen==20||screen==29||screen==10){if(direction==Ui.SWIPE_UP){adjust(1);}else if(direction==Ui.SWIPE_DOWN){adjust(-1);}else if(direction==Ui.SWIPE_RIGHT){back();}}
        else if(screen==30||screen==31){if(direction==Ui.SWIPE_UP){reviewField=(reviewField+(screen==30?1:2))%(screen==30?2:3);Ui.requestUpdate();}else if(direction==Ui.SWIPE_DOWN){reviewField=(reviewField+1)%(screen==30?2:3);Ui.requestUpdate();}else if(direction==Ui.SWIPE_LEFT){reviewAdjust(1);}else if(direction==Ui.SWIPE_RIGHT){back();}}
        else if(screen==19){if(direction==Ui.SWIPE_UP){adjust(1);}else if(direction==Ui.SWIPE_DOWN){adjust(-1);}else if(direction==Ui.SWIPE_RIGHT){back();}}
        else if(screen==15||screen==17||screen==21){
            var fields=screen==15?(program.maxExtra()>0?2:1):3;
            if(direction==Ui.SWIPE_UP){if(screen==15){resultField=(resultField+fields-1)%fields;}else{editField=(editField+fields-1)%fields;}}
            else if(direction==Ui.SWIPE_DOWN){if(screen==15){resultField=(resultField+1)%fields;}else{editField=(editField+1)%fields;}}
            else if(direction==Ui.SWIPE_LEFT){adjust(1);}
            else if(direction==Ui.SWIPE_RIGHT){adjust(-1);}
        } else if(screen==12||screen==13){
            if(screen==13&&hgMeasuredStrengthProfile()){
                if(direction==Ui.SWIPE_RIGHT){back();}
                else if(direction==Ui.SWIPE_UP||direction==Ui.SWIPE_LEFT){adjust(1);}
                else if(direction==Ui.SWIPE_DOWN){adjust(-1);}
                return true;
            }
            if(direction==Ui.SWIPE_UP){adjust(1);}
            else if(direction==Ui.SWIPE_DOWN){adjust(-1);}
            else if(direction==Ui.SWIPE_LEFT&&screen==16){screen=3;lapScroll=0;}
            else if(direction==Ui.SWIPE_RIGHT){if(screen==16){screen=2;}else{back();}}
        } else if(screen==7) {
            if(direction==Ui.SWIPE_UP) {editField=(editField+2)%3;}
            else if(direction==Ui.SWIPE_DOWN) {editField=(editField+1)%3;}
            else if(direction==Ui.SWIPE_LEFT) {strength.adjust(editField,1);}
            else if(direction==Ui.SWIPE_RIGHT) {strength.adjust(editField,-1);}
        } else if(screen==8 || screen==9 || screen==25) {
            if(direction==Ui.SWIPE_UP) {adjust(1);}
            else if(direction==Ui.SWIPE_DOWN) {adjust(-1);}
            else if(direction==Ui.SWIPE_RIGHT) {back();}
        } else if(screen==0 || screen==1) {
            if(direction==Ui.SWIPE_UP) {adjust(1);}
            else if(direction==Ui.SWIPE_DOWN) {adjust(-1);}
            else if(direction==Ui.SWIPE_RIGHT) {back();}
            else if(direction==Ui.SWIPE_LEFT && screen==1) {select();}
        } else if(screen==2 || screen==3 || screen==11 || screen==16 || screen==26 || screen==27) {
            // Vivoactive follows native vertical page navigation and right-swipe return.
            // Navigation never invokes BACK/LAP (which can record work).
            if(prefs.touchRequired&&direction==Ui.SWIPE_RIGHT){
                screen=2;lapScroll=0;pulseZones=false;
            }else if(direction==Ui.SWIPE_LEFT||direction==Ui.SWIPE_UP){livePage(1);}
            else if(direction==Ui.SWIPE_RIGHT||direction==Ui.SWIPE_DOWN){livePage(-1);}
        } else if(screen==4||screen==14||screen==18||screen==5){if(direction==Ui.SWIPE_RIGHT){back();}}
        else if(screen==6||screen==24||screen==28){if(direction==Ui.SWIPE_RIGHT){back();}else if(direction==Ui.SWIPE_UP){adjust(1);}else if(direction==Ui.SWIPE_DOWN){adjust(-1);}}
        Ui.requestUpdate();return true;
    }
    // Long-press shortcuts must never call back/LAP or confirm an editor.
    // Only the two-button profile uses the extra live touch shortcuts.
    function liveHold(x,y){
        if(!prefs.touchRequired||!touchTraining||screen!=2||engine.state!=1||engine.prep){return false;}
        if(x<35||x>=225||y<140||y>=184){return false;}
        if(!acceptGesture()){return true;}
        if(y<162){
            if(program.active){openLiveOverview();Ui.requestUpdate();}
            return true;
        }
        // For timed strength, preserve the explicit start/finish and timing path.
        // The context menu offers the existing explicit edit command.
        if(program.active&&!program.part()["warm"]&&(engine.mode==1||engine.mode==2||engine.mode==3||engine.mode==6)){
            openCommand();
        }else if(!program.active&&engine.mode==6){openStrength();}
        else if(program.active){openLiveOverview();Ui.requestUpdate();}
        return true;
    }
    function hold(x,y) {
        if(engine.state==1&&!touchTraining&&(screen==7||screen==17)){return true;}
        if(screen==32){return true;}
        if(liveHold(x,y)){return true;}
        if(screen==0&&x>=65&&x<195&&y>=202&&y<235&&acceptGesture()){goHome();return true;}
        if(screen==30||screen==31){if(acceptGesture()){reviewSetTouch(x,y,5);}return true;}
        if(screen==7||screen==17||screen==21||screen==15){
            if(acceptGesture()){editTouch(x,y,5,false);}
            return true;
        }
        if(screen!=1 || y<102 || y>=158 || !acceptGesture()) {return true;}
        if(x>=20 && x<76) {adjust(-5);}
        else if(x>=184 && x<240) {adjust(5);}
        return true;
    }
    function onUpdate(dc) {
        var canvas=new HgCanvas(dc);
        displaySide=canvas.side;displayX=canvas.ox;displayY=canvas.oy;
        face.render(canvas,self,Sys.getTimer());
    }
    // Fenix button-only preference blocks every live gesture, not just timer taps.
    function trainingTouchBlocked(){return !prefs.touchRequired&&!touchTraining&&(engine.state==1||engine.prep);}
    function logicalTouch(p){return [((p[0]-displayX)*260.0/displaySide).toNumber(),((p[1]-displayY)*260.0/displaySide).toNumber()];}

}
// Garmin owns list rendering, scrolling, touch and button focus in non-training menus.
class HgPlanStartDelegate extends Ui.Menu2InputDelegate {
    var target;
    function initialize(v){Menu2InputDelegate.initialize();target=v;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.planStartSelected(choice);}
}
class HgSettingsDelegate extends Ui.Menu2InputDelegate {
    var target;
    function initialize(v){Menu2InputDelegate.initialize();target=v;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.nativeSettingsSelected(choice);}
    function onBack(){Ui.popView(Ui.SLIDE_IMMEDIATE);target.back();}
}
class HgHistoryDelegate extends Ui.Menu2InputDelegate {
    var target;var offset;
    function initialize(v,o){Menu2InputDelegate.initialize();target=v;offset=o;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.nativeHistorySelected(choice,offset);}
}
class HgFreeTrainingDelegate extends Ui.Menu2InputDelegate {
    var target;
    function initialize(v){Menu2InputDelegate.initialize();target=v;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.nativeFreeTrainingSelected(choice);}
    function onBack(){Ui.popView(Ui.SLIDE_IMMEDIATE);target.goHome();}
}
class HgNativeLibraryDelegate extends Ui.Menu2InputDelegate {
    var target;
    function initialize(v){Menu2InputDelegate.initialize();target=v;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.nativeLibrarySelected(choice);}
    function onBack(){Ui.popView(Ui.SLIDE_IMMEDIATE);target.goHome();}
}
class HgNativeCommandDelegate extends Ui.Menu2InputDelegate {
    var target;var origin;
    function initialize(v,s){Menu2InputDelegate.initialize();target=v;origin=s;}
    function onSelect(item){var choice=item.getId();Ui.popView(Ui.SLIDE_IMMEDIATE);target.nativeCommandSelected(origin,choice);}
}
class HandgelenkDelegate extends Ui.InputDelegate {
    var view;
    var lastHoldTick=null;var lastHoldX=0;var lastHoldY=0;
    // Some gesture sequences deliver a release tap after a hold.
    // Suppress that nearby tap only; do not debounce physical buttons.
    function suppressHoldTap(x,y,now){
        if(lastHoldTick==null){return false;}
        var age=tickDelta(now,lastHoldTick);
        if(age<0||age>700){lastHoldTick=null;return false;}
        if(x>=lastHoldX-24&&x<=lastHoldX+24&&y>=lastHoldY-24&&y<=lastHoldY+24){lastHoldTick=null;return true;}
        return false;
    }
    function initialize(v) { InputDelegate.initialize();view=v; }
    function onKey(event) {
        // Venu: leave firmware-owned controls, screen locking and long START to Garmin.
        // Only delivered CIQ key events are mapped to ordinary workout actions.
        var key=event.getKey();
        if(view.commandOpen){
            if(key==Ui.KEY_MENU||key==Ui.KEY_ESC||key==Ui.KEY_LAP){view.closeCommand();return true;}
            if(key==Ui.KEY_ENTER||key==Ui.KEY_START){view.commandSelect();return true;}
            if(key==Ui.KEY_UP){view.commandAdjust(-1);return true;}
            if(key==Ui.KEY_DOWN){view.commandAdjust(1);return true;}
            return false;
        }
        if(key==Ui.KEY_ENTER || key==Ui.KEY_START) {view.primaryPress(Sys.getTimer());return true;}
        view.cancelPrimary();
        if(view.primaryEligible()&&(key==Ui.KEY_ESC||key==Ui.KEY_MENU||key==Ui.KEY_LAP)){view.adjust(1);return true;}
        if(key==Ui.KEY_ESC||key==Ui.KEY_LAP) {return view.back();}
        if(key==Ui.KEY_MENU) {view.openCommand();return true;}
        if(key==Ui.KEY_UP) {view.adjust(-1);return true;}
        if(key==Ui.KEY_DOWN) {view.adjust(1);return true;}
        return false;
    }
    function onTap(event) {var p=view.logicalTouch(event.getCoordinates());if(view.trainingTouchBlocked()){return true;}if(suppressHoldTap(p[0],p[1],Sys.getTimer())){return true;}view.cancelPrimary();if(view.commandOpen){return view.commandTap(p[0],p[1]);}return view.tap(p[0],p[1]);}
    function onSwipe(event) {if(view.trainingTouchBlocked()){return true;}view.cancelPrimary();var d=event.getDirection();if(view.commandOpen){if(view.acceptGesture()){if(d==Ui.SWIPE_UP){view.commandAdjust(1);}else if(d==Ui.SWIPE_DOWN){view.commandAdjust(-1);}else if(d==Ui.SWIPE_RIGHT){view.closeCommand();}}return true;}return view.swipe(d);}
    function onHold(event) {var p=view.logicalTouch(event.getCoordinates());if(view.trainingTouchBlocked()){return true;}lastHoldTick=Sys.getTimer();lastHoldX=p[0];lastHoldY=p[1];if(view.commandOpen){return true;}if((view.engine.state!=1||view.touchTraining)&&p[0]>=70&&p[0]<190&&p[1]>=12&&p[1]<45&&view.acceptGesture()){view.openCommand();return true;}return view.hold(p[0],p[1]);}
}
class HandgelenkApp extends App.AppBase {
    var view;
    function initialize(){ AppBase.initialize(); }
    (:glance)
    function getGlanceView(){return [new HandgelenkGlance()];}
    function getInitialView(){ view=new HandgelenkView();return [view,new HandgelenkDelegate(view)]; }
    function onStop(state) { if(view!=null) { view.onExit(); } }
}
