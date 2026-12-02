using Toybox.Application as App;
using Toybox.WatchUi as Ui;
using Toybox.Graphics as G;
using Toybox.System as Sys;
using Toybox.Timer as T;
using Toybox.Attention as A;
using Toybox.Math as M;
using Toybox.Activity as Activity;
using Toybox.Time as Time;

// H01: offline watch-local timer. No credentials, network or production mutations.
function minValue(a,b) { return a<b?a:b; }
function maxValue(a,b) { return a>b?a:b; }
class Uhrwerk {
    var mode = 0; // AMRAP, EMOM, TABATA, INTERVALL, FOR TIME, STOPPEKLOKKE
    var minutes = 12;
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

    function initialize() {}
    function elapsed(now) {
        if (state == 1) { return accumulated + (now-anchor); }
        return accumulated;
    }
    function limit() {
        if (mode == 0) { return minutes * 60000; }
        if (mode == 1) { return every * emomSets * 1000; }
        if (mode == 2 || mode == 3) { return (work+rest)*slots*1000; }
        return 0;
    }
    function start(now) {
        if (state == 0) { prep = true; prepUntil = now+3000; }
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
        state=0; accumulated=0; anchor=0; laps=[];
        lastLap=-5000; lastSlot=-1; lastPhase=-1; prep=false;
    }
    function registerLap(now) {
        if (state!=1 || prep || now-lastLap<2000 || (limit()>0 && elapsed(now)>=limit())) { return false; }
        if (laps.size()>=120) { return false; }
        laps.add(elapsed(now)/1000); lastLap=now; return true;
    }
    // Return cue: 1 start, 2 work, 3 rest, 4 finish.
    function tick(now) {
        if (prep && now>=prepUntil) {
            prep=false; state=1; anchor=now; lastSlot=0; lastPhase=0; return 1;
        }
        if (state!=1) { return 0; }
        var e=elapsed(now);
        if (limit()>0 && e>=limit()) { finish(now); return 4; }
        if (mode==1) {
            var slot=e/(every*1000);
            if (slot!=lastSlot) { lastSlot=slot; return 2; }
        }
        if (mode==2 || mode==3) {
            var cycle=(work+rest)*1000;
            var slot=e/cycle;
            var phase=(e%cycle>=work*1000)?1:0;
            if (slot!=lastSlot || phase!=lastPhase) {
                lastSlot=slot; lastPhase=phase; return phase==1?3:2;
            }
        }
        return 0;
    }
    function displaySeconds(now) {
        var e=elapsed(now);
        if (prep) { return (prepUntil-now+999)/1000; }
        if (state==3 && limit()>0 && e>=limit()) { return 0; }
        if (mode==1) { return (every*1000-e%(every*1000)+999)/1000; }
        if (mode==2 || mode==3) {
            var phase=e%((work+rest)*1000);
            var remain=phase<work*1000?work*1000-phase:(work+rest)*1000-phase;
            return (remain+999)/1000;
        }
        if (mode==0) { return maxValue(0,(limit()-e+999)/1000); }
        return e/1000;
    }
    function lapCount() { return laps.size(); }
}

class HandgelenkView extends Ui.View {
    var engine;
    var refreshTimer;
    var screen=0; // 0 mode, 1 settings, 2 live, 3 laps, 4 finish-confirm, 5 result
    var field=0;
    var names=["AMRAP","EMOM","TABATA","INTERVALL","FOR TIME","STOPPEKLOKKE","STYRKE"];
    var fit;
    var storageOk=true;
    var startedAt=0;
    var pulse=null;
    var orange=0xFFAA44;
    var grey=0xAAAAAA;
    function initialize() {
        View.initialize();
        engine=new Uhrwerk();
        fit=new Doppelakte();
        refreshTimer=new T.Timer();
    }
    function onShow() { refreshTimer.start(method(:refresh),200,true); }
    function onHide() { refreshTimer.stop(); }
    function vibrate(cue) {
        if (cue==0) { return; }
        if (cue==4) { A.vibrate([new A.VibeProfile(80,300),new A.VibeProfile(0,150),new A.VibeProfile(80,300)]); }
        else if (cue==3) { A.vibrate([new A.VibeProfile(45,150),new A.VibeProfile(0,100),new A.VibeProfile(45,150)]); }
        else { A.vibrate([new A.VibeProfile(75,cue==1?250:120)]); }
    }
    function refresh() {
        var cue=engine.tick(Sys.getTimer());
        if(cue==1) {
            startedAt=Time.now().value();
            fit.begin(names[engine.mode],engine.mode==6);
        }
        if(engine.state==1 && fit.isActive()) {
            var info=Activity.getActivityInfo();
            if(info!=null) { pulse=info.currentHeartRate; }
        }
        vibrate(cue);
        if (cue==4) { finishRecording(); }
        Ui.requestUpdate();
    }
    function saveResult() {
        try {
            App.Storage.setValue("lastResult",{"mode"=>names[engine.mode],"seconds"=>engine.accumulated/1000,"laps"=>engine.laps,"startedAt"=>startedAt,"fitStatus"=>fit.status,"individual"=>true});
            storageOk=true;
        } catch(e) { storageOk=false; }
    }
    function finishRecording() {
        fit.finish(); saveResult(); screen=5;
    }
    function onExit() {
        if(engine.state==1 || engine.state==2) { engine.finish(Sys.getTimer()); finishRecording(); }
    }
    function adjust(delta) {
        if (screen==0) { engine.mode=(engine.mode+delta+names.size())%names.size(); }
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
        } else if (screen==2 || screen==3) { screen=screen==2?3:2; }
        Ui.requestUpdate();
    }
    function select() {
        var now=Sys.getTimer();
        if (screen==0) {
            engine.reset(); fit.reset(); field=0; pulse=null; startedAt=0; storageOk=true;
            if (engine.mode==2) { engine.work=20; engine.rest=10; engine.slots=8; }
            if (engine.mode>=4) { screen=2; } else { screen=1; }
        } else if (screen==1) {
            var last=engine.mode==1?1:(engine.mode==2||engine.mode==3?2:0);
            if (field<last) { field+=1; }
            else {
                screen=2;
            }
        } else if (screen==2 || screen==3) {
            if(engine.state==1 && !engine.prep) { fit.pause(); }
            else if(engine.state==2) { fit.resume(); }
            engine.toggle(now); screen=2;
        } else if (screen==4) {
            engine.finish(now); finishRecording();
        } else if (screen==5) {
            if(fit.needsSave()) { fit.finish(); saveResult(); }
            else if(!storageOk) { saveResult(); }
            else { engine.reset(); screen=0; }
        }
        Ui.requestUpdate();
    }
    function back() {
        var now=Sys.getTimer();
        if (screen==0) { return false; }
        if (screen==1) { if (field>0) { field-=1; } else { screen=0; } }
        else if (screen==2 || screen==3) {
            if (engine.prep) { engine.prep=false; }
            else if (engine.state==0) { screen=1; if (engine.mode>=4) { screen=0; } }
            else if (engine.state==2) { screen=4; }
            else if (engine.state==1 && engine.registerLap(now)) { fit.lap(); vibrate(2); }
        } else if (screen==4) { screen=2; }
        else if (screen==5) { if(!fit.needsSave() && storageOk) { engine.reset(); screen=0; } }
        Ui.requestUpdate(); return true;
    }
    function mmss(value) {
        return (value/60).format("%02d")+":"+(value%60).format("%02d");
    }
    function line(dc,y,font,txt,color) {
        dc.setColor(color,G.COLOR_TRANSPARENT);
        dc.drawText(dc.getWidth()/2,y,font,txt,G.TEXT_JUSTIFY_CENTER|G.TEXT_JUSTIFY_VCENTER);
    }
    function onUpdate(dc) {
        dc.setColor(G.COLOR_BLACK,G.COLOR_BLACK);dc.clear();
        var now=Sys.getTimer();
        line(dc,32,G.FONT_XTINY,"HANDGELENK",orange);
        if (screen==0) {
            line(dc,70,G.FONT_SMALL,"HURTIGTIMER",grey);
            line(dc,124,G.FONT_MEDIUM,names[engine.mode],G.COLOR_WHITE);
            line(dc,164,G.FONT_SMALL,"UP / DOWN",grey);
            line(dc,196,G.FONT_SMALL,"START: vel",orange);
        } else if (screen==1) {
            line(dc,65,G.FONT_SMALL,names[engine.mode],G.COLOR_WHITE);
            var label="MINUTT";var val=engine.minutes;
            if (engine.mode==1) { if(field==0) {label="TAL SETT";val=engine.emomSets;} else {label="INTERVALL (sek)";val=engine.every;} }
            if (engine.mode==2 || engine.mode==3) {
                if (field==0) { label="ARBEID (sek)";val=engine.work; }
                if (field==1) { label="KVILE (sek)";val=engine.rest; }
                if (field==2) { label="INTERVALL";val=engine.slots; }
            }
            line(dc,94,G.FONT_SMALL,label,grey);
            line(dc,137,G.FONT_LARGE,val.toString(),G.COLOR_WHITE);
            line(dc,179,G.FONT_SMALL,"UP - / DOWN +",grey);
            line(dc,207,G.FONT_SMALL,"START: vidare",orange);
        } else if (screen==2) {
            line(dc,64,G.FONT_SMALL,names[engine.mode],grey);
            var phase="KLAR";
            if (engine.prep) { phase="GJER DEG KLAR"; }
            else if (engine.state==2) { phase="PAUSE"; }
            else if (engine.state==1) {
                phase="ARBEID";
                if ((engine.mode==2||engine.mode==3) && engine.elapsed(now)%((engine.work+engine.rest)*1000)>=engine.work*1000) { phase="KVILE"; }
            }
            line(dc,88,G.FONT_XTINY,phase,orange);
            line(dc,135,G.FONT_NUMBER_MEDIUM,mmss(engine.displaySeconds(now)),G.COLOR_WHITE);
            var sub="RUNDAR "+engine.lapCount().toString();
            if (engine.mode==1) { sub="INTERVALL "+minValue(engine.emomSets,engine.elapsed(now)/(engine.every*1000)+1).toString()+"/"+(engine.emomSets).toString(); }
            else if (engine.mode==2||engine.mode==3) { sub="INTERVALL "+minValue(engine.slots,engine.elapsed(now)/((engine.work+engine.rest)*1000)+1).toString()+"/"+engine.slots.toString(); }
            line(dc,177,G.FONT_SMALL,sub,orange);
            var signal=fit.status;
            if(pulse!=null && engine.state==1) { signal=pulse.toString()+" BPM | "+fit.status; }
            line(dc,196,G.FONT_XTINY,signal,grey);
            line(dc,215,G.FONT_XTINY,engine.state==2?"LAP: avslutt":"START: pause / start",grey);
        } else if (screen==3) {
            line(dc,60,G.FONT_SMALL,"RUNDETIDER",orange);
            var n=engine.laps.size(); var first=maxValue(0,n-4);
            for(var i=first;i<n;i+=1) {
                var prev=i==0?0:engine.laps[i-1];
                line(dc,90+(i-first)*26,G.FONT_SMALL,(i+1).toString()+"   "+mmss(engine.laps[i]-prev),G.COLOR_WHITE);
            }
            if(n==0){line(dc,130,G.FONT_SMALL,"Ingen rundar",grey);}
            line(dc,208,G.FONT_XTINY,"UP/DOWN: timer",grey);
        } else if(screen==4) {
            line(dc,104,G.FONT_MEDIUM,"Avslutt?",G.COLOR_WHITE);
            line(dc,149,G.FONT_SMALL,"START: ja",orange);
            line(dc,179,G.FONT_SMALL,"BACK: nei",grey);
        } else {
            line(dc,72,G.FONT_MEDIUM,"FERDIG",orange);
            line(dc,120,G.FONT_NUMBER_MEDIUM,mmss(engine.accumulated/1000),G.COLOR_WHITE);
            line(dc,163,G.FONT_SMALL,"RUNDAR "+engine.lapCount().toString(),G.COLOR_WHITE);
            line(dc,185,G.FONT_XTINY,fit.status,fit.status.equals("FIT LAGRA")?0x64BD85:orange);
            line(dc,202,G.FONT_XTINY,storageOk?"LOKALT LAGRA":"LOKAL LAGRINGSFEIL",grey);
            line(dc,220,G.FONT_XTINY,fit.needsSave()||!storageOk?"START: prov igjen":"START: ny okt",grey);
        }
    }
}
class HandgelenkDelegate extends Ui.InputDelegate {
    var view;
    function initialize(v) { InputDelegate.initialize();view=v; }
    function onKey(event) {
        var key=event.getKey();
        if(key==Ui.KEY_ENTER) {view.select();return true;}
        if(key==Ui.KEY_ESC||key==Ui.KEY_LAP) {return view.back();}
        if(key==Ui.KEY_UP) {view.adjust(-1);return true;}
        if(key==Ui.KEY_DOWN) {view.adjust(1);return true;}
        return false;
    }
}
class HandgelenkApp extends App.AppBase {
    var view;
    function initialize(){ AppBase.initialize(); }
    function getInitialView(){ view=new HandgelenkView();return [view,new HandgelenkDelegate(view)]; }
    function onStop(state) { if(view!=null) { view.onExit(); } }
}
