using Toybox.Activity as Activity;
using Toybox.UserProfile as Profile;
using Toybox.Sensor as Sensor;
// Read the active Garmin HR source, never pair directly or assert which sensor supplied HR.
// Native session stats remain authoritative; graph is a bounded 60-second visual sample.
class Pulswerk {
    var current=null;
    var average=null;
    var maximum=null;
    var calories=null;var recordedMillis=null;var trainingEffect=null;
    var zones=null;
    var samples=[];
    var validSamples=0;
    var missingSamples=0;
    var zoneSamples=[0,0,0,0,0,0,0];
    var lastSample=-1000;
    var preflightAt=-1000;
    var restAt=-1;var restStart=null;var restEnd=null;var restLastAt=-1;var restChange=null;var restSeconds=0;
    function initialize(){reset();}
    var sensorOn=false;
    function preflightEnabled(wanted){
        if(wanted==sensorOn){return;}
        try{if(wanted){Sensor.enableSensorType(Sensor.SENSOR_HEARTRATE);}else{Sensor.disableSensorType(Sensor.SENSOR_HEARTRATE);}sensorOn=wanted;}catch(e){}
    }
    function preflight(now){if(now-preflightAt<1000&&now>=preflightAt){return;}preflightAt=now;current=null;try{var i=Sensor.getInfo();if(i!=null&&valid(i.heartRate)){current=i.heartRate;}}catch(e){}}
    function recovery(rest,now){
        if(rest){if(restAt<0){restAt=now;restStart=current;restEnd=null;restLastAt=-1;restChange=null;restSeconds=0;}
            if(current!=null){if(restStart==null&&now-restAt<=2000){restStart=current;}restEnd=current;restLastAt=now;}}
        else if(restAt>=0){if(restStart!=null&&restEnd!=null&&now-restLastAt<=2000&&now-restAt>=5000){restChange=restStart-restEnd;restSeconds=(now-restAt)/1000;}restAt=-1;restStart=null;restEnd=null;}
    }
    function reset(){
        current=null;average=null;maximum=null;calories=null;recordedMillis=null;trainingEffect=null;samples=[];validSamples=0;missingSamples=0;zoneSamples=[0,0,0,0,0,0,0];lastSample=-1000;zones=null;preflightAt=-1000;restAt=-1;restStart=null;restEnd=null;restChange=null;restSeconds=0;
        try{
            var z=Profile.getHeartRateZones(Profile.HR_ZONE_SPORT_GENERIC);
            if(z!=null && z.size()==6){
                var ok=z[0]>0;
                for(var i=1;i<6;i+=1){if(z[i]<=z[i-1]){ok=false;}}
                if(ok){zones=z;}
            }
        }catch(e){}
    }
    function valid(value){return value!=null && value>0 && value<255;}
    // Session totals from Garmin, not all-day ActivityMonitor calories.
    // Keep the last known native values; never estimate unavailable sensor data.
    function readTotals(info){
        if(info==null){return;}
        if(valid(info.averageHeartRate)){average=info.averageHeartRate;}
        if(valid(info.maxHeartRate)){maximum=info.maxHeartRate;}
        if(info.calories!=null&&info.calories>=0){calories=info.calories;}
        if(info.timerTime!=null&&info.timerTime>=0){recordedMillis=info.timerTime;}
        if(info.trainingEffect!=null&&info.trainingEffect>=0&&info.trainingEffect<=5){trainingEffect=info.trainingEffect;}
    }
    function captureTotals(){try{readTotals(Activity.getActivityInfo());}catch(e){}}
    function sample(now){
        if(now-lastSample<1000 && now>=lastSample){return;}
        // Explicit gaps rather than connecting stale values across pauses.
        if(lastSample>=0 && now-lastSample>2500){samples=[];}
        lastSample=now;
        current=null;
        try{
            var info=Activity.getActivityInfo();
            if(info!=null){
                if(valid(info.currentHeartRate)){current=info.currentHeartRate;validSamples+=1;}
                readTotals(info);
            }
        }catch(e){}
        if(samples.size()>=60){
            var next=[];for(var i=1;i<samples.size();i+=1){next.add(samples[i]);}samples=next;
        }
        if(current==null){missingSamples+=1;}else{missingSamples=0;}
        samples.add(current);var z=zone();if(z>=0){zoneSamples[z]+=1;}
    }
    function signalLabel(){
        if(current!=null){return "Pulsdata";}
        if(missingSamples>=5){return "Ingen pulsdata";}
        return "Ventar på puls";
    }
    function zoneTotal(){var total=0;for(var i=0;i<zoneSamples.size();i+=1){total+=zoneSamples[i];}return total;}
    function zone(){
        if(current==null || zones==null){return -1;}
        if(current<zones[0]){return 0;}
        for(var i=1;i<=5;i+=1){if(current<=zones[i]){return i;}}
        return 6;
    }
    function bpm(value){return value==null?"--":value.toString();}
}
