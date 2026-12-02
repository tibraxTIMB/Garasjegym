using Toybox.Activity as Activity;
using Toybox.UserProfile as Profile;
// Read the active Garmin HR source, never pair directly or assert which sensor supplied HR.
// Native session stats remain authoritative; graph is a bounded 60-second visual sample.
class Pulswerk {
    var current=null;
    var average=null;
    var maximum=null;
    var zones=null;
    var samples=[];
    var validSamples=0;
    var lastSample=-1000;
    function initialize(){reset();}
    function reset(){
        current=null;average=null;maximum=null;samples=[];validSamples=0;lastSample=-1000;zones=null;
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
                if(valid(info.averageHeartRate)){average=info.averageHeartRate;}
                if(valid(info.maxHeartRate)){maximum=info.maxHeartRate;}
            }
        }catch(e){}
        if(samples.size()>=60){
            var next=[];for(var i=1;i<samples.size();i+=1){next.add(samples[i]);}samples=next;
        }
        samples.add(current);
    }
    function zone(){
        if(current==null || zones==null){return -1;}
        if(current<zones[0]){return 0;}
        for(var i=1;i<=5;i+=1){if(current<=zones[i]){return i;}}
        return 6;
    }
    function bpm(value){return value==null?"--":value.toString();}
}
