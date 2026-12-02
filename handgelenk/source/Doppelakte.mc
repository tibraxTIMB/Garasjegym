using Toybox.ActivityRecording as R;
using Toybox.Activity as Activity;
// One session per individual quick timer. No manual file export or account access.
// Only report FIT saved after the native API confirms success.
class Doppelakte {
    var session=null;
    var status="FIT KLAR";
    var recordingFault=false;
    function initialize() {}
    function reset() { if(session==null) { status="FIT KLAR"; recordingFault=false; } }
    function isActive() { return session!=null && session.isRecording(); }
    function needsSave() { return session!=null; }
    function begin(name,strength) {
        if(session!=null) { status="FIT OPPTATT"; return; }
        recordingFault=false;
        try {
            session=R.createSession({:name=>"GG "+name,:sport=>Activity.SPORT_TRAINING,:subSport=>strength?Activity.SUB_SPORT_STRENGTH_TRAINING:Activity.SUB_SPORT_GENERIC});
            if(session.start()) { status="FIT AKTIV"; } else { recordingFault=true; status="FIT STARTFEIL"; }
        } catch(e) { recordingFault=true; status="FIT STARTFEIL"; }
    }
    function pause() {
        if(session==null) { return; }
        try {
            if(session.isRecording() && !session.stop()) { recordingFault=true;status="FIT PAUSEFEIL"; return; }
            status="FIT PAUSE";
        } catch(e) { recordingFault=true; status="FIT PAUSEFEIL"; }
    }
    function resume() {
        if(session==null) { return; }
        try {
            if(!session.isRecording() && !session.start()) { recordingFault=true; status="FIT STARTFEIL"; return; }
            status="FIT AKTIV";
        } catch(e) { recordingFault=true; status="FIT STARTFEIL"; }
    }
    function lap() {
        if(session==null) {return;}
        try {
            if(!session.isRecording() || !session.addLap()) { recordingFault=true; status="FIT RUNDEFEIL"; }
        } catch(e) { recordingFault=true; status="FIT RUNDEFEIL"; }
    }
    function finish() {
        if(session==null) { return; }
        try {
            if(session.isRecording() && !session.stop()) { status="FIT STOPPFEIL"; return; }
            if(session.save()) { session=null; status=recordingFault?"FIT LAGRA DELVIS":"FIT LAGRA"; }
            else { status="FIT LAGRINGSFEIL"; }
        } catch(e) { status="FIT LAGRINGSFEIL"; }
    }
}
