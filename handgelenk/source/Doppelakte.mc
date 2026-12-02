using Toybox.ActivityRecording as R;
using Toybox.Activity as Activity;
using Toybox.FitContributor as F;
// One session per individual quick timer. No manual file export or account access.
// Only report FIT saved after the native API confirms success.
class Doppelakte {
    var session=null;
    var status="FIT KLAR";
    var recordingFault=false;
    var detailsStatus="IKKJE AKTUELL";
    var corrections=0;var lapDetail=null;var lapDetailsFault=false;var setField=null;var repsField=null;var volumeField=null;var summaryField=null;
    function initialize() {}
    function reset() { if(session==null) { status="FIT KLAR"; recordingFault=false;detailsStatus="IKKJE AKTUELL";corrections=0;lapDetail=null;lapDetailsFault=false;setField=null;repsField=null;volumeField=null;summaryField=null; } }
    function isActive() { try{return session!=null && session.isRecording();}catch(e){recordingFault=true;return false;} }
    function needsSave() { return session!=null; }
    function begin(name,strength,captureDetails) {
        if(session!=null) { status="FIT OPPTATT"; return; }
        recordingFault=false;
        try {
            session=R.createSession({:name=>"GG "+name,:sport=>Activity.SPORT_TRAINING,:subSport=>strength?Activity.SUB_SPORT_STRENGTH_TRAINING:Activity.SUB_SPORT_GENERIC});
            if(captureDetails) {
                try {
                    setField=session.createField("GG sets",0,F.DATA_TYPE_UINT16,{:mesgType=>F.MESG_TYPE_SESSION,:units=>"sets"});
                    repsField=session.createField("GG reps",1,F.DATA_TYPE_UINT32,{:mesgType=>F.MESG_TYPE_SESSION,:units=>"reps"});
                    volumeField=session.createField("GG known volume",2,F.DATA_TYPE_FLOAT,{:mesgType=>F.MESG_TYPE_SESSION,:units=>"kg"});
                    summaryField=session.createField("GG exercise sets",3,F.DATA_TYPE_STRING,{:mesgType=>F.MESG_TYPE_SESSION,:count=>224});
                    detailsStatus="FIT FELT KLAR";
                }catch(e){detailsStatus="FIT FELT FEIL";}
            }
            if(captureDetails){try{lapDetail=session.createField("GG lap detail",4,F.DATA_TYPE_STRING,{:mesgType=>F.MESG_TYPE_LAP,:count=>120,:units=>"set"});lapDetail.setData("NO SET");}catch(e){lapDetailsFault=true;}}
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
    function lap() {lapWithDetail("ROUND / NO SET");}
    function lapWithDetail(detail) {
        if(session==null) {return;}
        try {
            if(lapDetail!=null){try{lapDetail.setData(detail);}catch(e){lapDetailsFault=true;}}
            if(!session.isRecording() || !session.addLap()) { recordingFault=true; status="FIT RUNDEFEIL"; }
            // Do not claim a trailing automatic lap is a performed set.
            if(lapDetail!=null){try{lapDetail.setData("NO SET");}catch(e){lapDetailsFault=true;}}
        } catch(e) { recordingFault=true; status="FIT RUNDEFEIL"; }
    }
    function noteCorrection(){corrections+=1;}
    function correctedSummary(s){return corrections>0?"CORR "+corrections.toString()+" (laps raw); "+s:s;}
    function setStrengthSummary(log) {
        if(session==null || setField==null || repsField==null || volumeField==null || summaryField==null){detailsStatus="FIT FELT MANGLAR";return;}
        try{
            setField.setData(log.rows.size());repsField.setData(log.totalReps());volumeField.setData(log.knownVolume());
            summaryField.setData(correctedSummary(log.summary()));detailsStatus=lapDetailsFault||corrections>0?"FIT FELT DELVIS":"FIT FELT SETT";
        }catch(e){detailsStatus="FIT FELT FEIL";}
    }
    function setProgramSummary(log){
        if(session==null||setField==null||repsField==null||volumeField==null||summaryField==null){detailsStatus="FIT FELT MANGLAR";return;}
        try{setField.setData(log.totalSets());repsField.setData(log.totalReps());volumeField.setData(log.knownVolume());summaryField.setData(correctedSummary(log.summary()));detailsStatus=lapDetailsFault||corrections>0?"FIT FELT DELVIS":"FIT FELT SETT";}catch(e){detailsStatus="FIT FELT FEIL";}
    }
    function discardWorkout(){
        if(session==null){status="FIT FORKASTA";return true;}
        try{
            if(session.isRecording()&&!session.stop()){status="FIT STOPPFEIL";return false;}
            if(session.discard()){session=null;status="FIT FORKASTA";return true;}
        }catch(e){}
        status="FIT FORKASTINGSFEIL";return false;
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
