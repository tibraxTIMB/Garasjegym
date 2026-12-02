using Toybox.Time as Time;
using Toybox.Time.Gregorian as Calendar;
using Toybox.Lang as L;
// One plan snapshot; every measurement requires explicit confirmation.
class Planwerk {
    var plan=null;var deviceId=null;var active=false;var finished=false;var partRecorded=false;
    var partIndex=0;var results=[];var rows=[];var rounds=0;var extra=0;
    var ex=0;var reps=1;var kgQuarter=-1;var old=[];
    function initialize(){}
    function reset(){plan=null;deviceId=null;active=false;finished=false;partIndex=0;results=[];rows=[];partRecorded=false;}
    function load(p,d){reset();plan=p;deviceId=d;}
    function part(){return plan["parts"][partIndex];}
    function lastPart(){return partIndex>=plan["parts"].size()-1;}
    function beginPart(){rows=[];rounds=0;extra=0;partRecorded=false;ex=0;reps=1;kgQuarter=-1;prefill();}
    function next(){partIndex+=1;}
    function maxExtra(){var n=0;var list=part()["items"];for(var i=0;i<list.size();i+=1){if(list[i]["reps"]!=null){n+=list[i]["reps"];}}return maxValue(0,n-1);}
    function currentItem(){return part()["items"][ex];}
    function prefill(){
        var item=currentItem();reps=item["reps"]==null?1:minValue(2000,item["reps"]);kgQuarter=-1;
        if(item["kg"]!=null){kgQuarter=(item["kg"]*4).toNumber();}
        for(var i=rows.size()-1;i>=0;i-=1){if(rows[i]["key"].equals(item["key"])){reps=rows[i]["reps"];kgQuarter=rows[i]["kg"]==null?-1:(rows[i]["kg"]*4).toNumber();break;}}
    }
    function beginEdit(){old=[ex,reps,kgQuarter];}
    function cancelEdit(){ex=old[0];reps=old[1];kgQuarter=old[2];}
    function adjustSet(field,delta){
        if(field==0){var n=part()["items"].size();ex=(ex+delta+n)%n;prefill();}
        else if(field==1){reps=maxValue(1,minValue(2000,reps+delta));}
        else if(field==2){
            if(kgQuarter<0&&delta>0){kgQuarter=0;}
            else if(kgQuarter==0&&delta<0){kgQuarter=-1;}
            else{kgQuarter=maxValue(0,minValue(4000,kgQuarter+delta*10));}
        }
    }
    function kgText(){return kgQuarter<0?"UKJEND":(kgQuarter/4.0).format("%.2f")+" kg";}
    function confirmSet(){rows.add({"key"=>currentItem()["key"],"reps"=>reps,"kg"=>kgQuarter<0?null:kgQuarter/4.0,"confirmed"=>true});}
    function record(seconds,status){if(partRecorded){return;}results.add({"id"=>part()["id"],"elapsed"=>seconds,"status"=>status,"sets"=>rows,"rounds"=>rounds,"extra"=>extra});partRecorded=true;}
    function totalSeconds(){var sum=0;for(var i=0;i<results.size();i+=1){sum+=results[i]["elapsed"];}return sum;}
    function result(attempt,epoch){
        if(!finished||attempt==null||epoch<=0){return null;}
        var date=Calendar.info(new Time.Moment(epoch),Time.FORMAT_SHORT);
        var day=date.year.format("%04d")+"-"+date.month.format("%02d")+"-"+date.day.format("%02d");
        return {"attemptId"=>attempt,"planId"=>plan["planId"],"workoutDate"=>day,"parts"=>results};
    }
}
