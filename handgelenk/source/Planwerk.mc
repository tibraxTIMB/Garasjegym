using Toybox.Time as Time;
using Toybox.Time.Gregorian as Calendar;
using Toybox.Lang as L;
// One plan snapshot; every measurement requires explicit confirmation.
class Planwerk {
    var plan=null;var deviceId=null;var active=false;var finished=false;var partRecorded=false;
    var partIndex=0;var results=[];var rows=[];var rounds=0;var extra=0;
    var weightStep=10;
    var ex=0;var reps=1;var kgQuarter=-1;var old=[];var repsKnown=false;var doseEdited=false;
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
        var item=currentItem();repsKnown=item["reps"]!=null;reps=repsKnown?minValue(2000,item["reps"]):1;kgQuarter=-1;doseEdited=false;
        if(item["kg"]!=null&&item["kg"]>=0&&item["kg"]<=1000&&item["kg"]*4==(item["kg"]*4).toNumber()){kgQuarter=(item["kg"]*4).toNumber();}
        for(var i=rows.size()-1;i>=0;i-=1){if(rows[i]["key"].equals(item["key"])){reps=rows[i]["reps"];repsKnown=true;kgQuarter=rows[i]["kg"]==null?-1:(rows[i]["kg"]*4).toNumber();break;}}
        // An open/max-reps set is a new measurement every time, not a repeat prescription.
        if(item["maxReps"]==true){reps=1;repsKnown=false;doseEdited=false;}
    }
    function beginEdit(){old=[ex,reps,kgQuarter,repsKnown,doseEdited];}
    function cancelEdit(){ex=old[0];reps=old[1];kgQuarter=old[2];repsKnown=old[3];doseEdited=old[4];}
    function adjustSet(field,delta){
        if(field==0){var n=part()["items"].size();ex=(ex+delta+n)%n;prefill();}
        else if(field==1){reps=maxValue(1,minValue(2000,reps+delta));repsKnown=true;doseEdited=true;}
        else if(field==2){doseEdited=true;
            if(kgQuarter<0&&delta>0){kgQuarter=0;}
            else if(kgQuarter==0&&delta<0){kgQuarter=-1;}
            else{kgQuarter=maxValue(0,minValue(4000,kgQuarter+delta*weightStep));}
        }
    }
    function progressText(){var it=currentItem();var n=countFor(it["key"]);var goal=part()["mode"]==1&&part()["items"].size()==1?part()["slots"]:it["sets"];return n.toString()+(goal==null?" sett":"/"+goal.toString()+" sett");}
    function nextName(){
        var p=part();var items=p["items"];
        // Only predict automatic progression for an explicit strength prescription.
        if(p["mode"]==6&&!p["warm"]&&ex+1<items.size()&&currentItem()["sets"]!=null){
            return items[ex+1]["name"];
        }
        return null;
    }
    function remainingSets(){
        var item=currentItem();
        if(part()["mode"]!=6||item["sets"]==null){return null;}
        return maxValue(0,item["sets"]-countFor(item["key"]));
    }
    // Null means open strength, not a bounded prescription.
    function plannedStrengthRemaining(){
        if(part()["mode"]!=6||part()["warm"]){return null;}
        var items=part()["items"];var remaining=0;
        for(var i=0;i<items.size();i+=1){
            var goal=items[i]["sets"];if(goal==null){return null;}
            remaining+=maxValue(0,goal-countFor(items[i]["key"]));
        }
        return remaining;
    }
    function countFor(key){var n=0;for(var i=0;i<rows.size();i+=1){if(rows[i]["key"].equals(key)){n+=1;}}return n;}
    function quickEligible(){
        var p=part();var it=currentItem();
        if(p["warm"]||!repsKnown||totalSets()>=60){return false;}
        // Unknown load can only be repeated after an explicit confirmed set for this row.
        if(kgQuarter<0&&countFor(it["key"])==0){return false;}
        if(p["mode"]==1&&p["items"].size()==1){return rows.size()<p["slots"];}
        if(p["mode"]==6&&it["sets"]!=null){return countFor(it["key"])<it["sets"];}
        return false;
    }
    function advanceSet(){
        if(part()["mode"]!=6){return;}
        var items=part()["items"];
        if(currentItem()["sets"]!=null&&countFor(currentItem()["key"])>=currentItem()["sets"]){
            if(plannedStrengthRemaining()!=null){
                for(var offset=1;offset<items.size();offset+=1){
                    var candidate=(ex+offset)%items.size();
                    if(countFor(items[candidate]["key"])<items[candidate]["sets"]){ex=candidate;prefill();return;}
                }
            }else if(ex+1<items.size()){ex+=1;prefill();}
        }
    }
    function undoSet(){
        if(rows.size()==0){return;}
        var last=rows[rows.size()-1];var next=[];
        for(var i=0;i<rows.size()-1;i+=1){next.add(rows[i]);}rows=next;
        var items=part()["items"];for(var j=0;j<items.size();j+=1){if(items[j]["key"].equals(last["key"])){ex=j;}}
        prefill();
    }
    function kgText(){if(kgQuarter<0){return "Ukjend";}var kg=kgQuarter/4.0;return kg.format(kgQuarter%4==0?"%.0f":kgQuarter%2==0?"%.1f":"%.2f")+" kg";}
    function confirmSet(){rows.add({"key"=>currentItem()["key"],"reps"=>reps,"kg"=>kgQuarter<0?null:kgQuarter/4.0,"confirmed"=>true});}
    function record(seconds,status,splits){if(partRecorded){return;}results.add({"id"=>part()["id"],"elapsed"=>seconds,"status"=>status,"sets"=>rows,"rounds"=>rounds,"extra"=>extra,"splits"=>splits});partRecorded=true;}
    function lapText(){var n=currentItem()["name"];n=n.substring(0,minValue(18,n.length()));return "SET "+totalSets().toString()+" "+n+" "+reps.toString()+" reps "+kgText();}
    function isStrengthOnly(){for(var i=0;i<plan["parts"].size();i+=1){var p=plan["parts"][i];if(!p["warm"]&&p["mode"]!=6){return false;}}return true;}
    function progress(){return {"planId"=>plan["planId"],"partIndex"=>partIndex,"parts"=>results,"currentSets"=>rows,"partRecorded"=>partRecorded};}
    function allSets(){
        var all=[];for(var i=0;i<results.size();i+=1){for(var j=0;j<results[i]["sets"].size();j+=1){all.add(results[i]["sets"][j]);}}
        if(!partRecorded){for(var k=0;k<rows.size();k+=1){all.add(rows[k]);}}return all;
    }
    // A round score is the primary AMRAP result. Never request a second set-by-set record for it.
    // Explicit strength/interval measurements remain editable, including unplanned doses.
    function usesRoundScore(p){
        if(p["warm"]||p["mode"]!=0||p["items"].size()==0){return false;}
        // Mixed units or unspecified repetitions still need an optional manual detail path.
        for(var i=0;i<p["items"].size();i+=1){
            var item=p["items"][i];
            if(item["reps"]==null||item["reps"]<1||item["durationSeconds"]!=null||item["distanceMeters"]!=null||item["calories"]!=null){return false;}
            if(item["roundReps"]!=null&&item["roundReps"].size()>0){return false;}
        }
        return true;
    }
    // Review mode adds only explicitly confirmed results; no new lap or elapsed time.
    function canReviewMovement(p,item){
        if(p["format"]!=null&&(p["format"].equals("Row Intervals")||p["format"].equals("Stasjonssirkel"))){return item["reps"]!=null||item["maxReps"]==true;}
        return true;
    }
    function reviewPartIndices(){
        var out=[];
        if(!active||!finished||plan==null){return out;}
        for(var i=0;i<results.size()&&i<plan["parts"].size();i+=1){
            var p=plan["parts"][i];var r=results[i];
            if(plan["sharedCapSeconds"]==null&&!p["warm"]&&!usesRoundScore(p)&&p["id"].equals(r["id"])&&p["items"].size()>0){
                var eligible=false;for(var j=0;j<p["items"].size();j+=1){if(canReviewMovement(p,p["items"][j])){eligible=true;}}
                if(eligible){out.add(i);}
            }
        }
        return out;
    }
    function firstReviewMovement(partNo){
        var p=plan["parts"][partNo];for(var i=0;i<p["items"].size();i+=1){if(canReviewMovement(p,p["items"][i])){return i;}}return 0;
    }
    function stepReviewMovement(partNo,itemNo,delta){
        var p=plan["parts"][partNo];var direction=delta<0?-1:1;var i=itemNo+direction;
        while(i>=0&&i<p["items"].size()){if(canReviewMovement(p,p["items"][i])){return i;}i+=direction;}return itemNo;
    }
    function reviewCount(partNo,itemNo){
        var p=plan["parts"][partNo];var key=p["items"][itemNo]["key"];var a=results[partNo]["sets"];var n=0;
        for(var i=0;i<a.size();i+=1){if(a[i]["key"].equals(key)){n+=1;}}
        return n;
    }
    // Suggested outstanding count is a shortcut, never an automatic result.
    function reviewOutstanding(partNo,itemNo){
        var p=plan["parts"][partNo];var item=p["items"][itemNo];var goal=item["sets"];
        if(p["mode"]==1&&p["items"].size()==1){goal=p["slots"];}
        if(!canReviewMovement(p,item)||goal==null||goal<1){return 0;}
        return maxValue(0,minValue(60-totalSets(),goal-reviewCount(partNo,itemNo)));
    }
    function nextReviewRow(partNo,itemNo){
        var parts=reviewPartIndices();var found=false;
        for(var i=0;i<parts.size();i+=1){var pn=parts[i];var items=plan["parts"][pn]["items"];
            for(var j=0;j<items.size();j+=1){
                if(found&&reviewOutstanding(pn,j)>0){return [i,j];}
                if(pn==partNo&&j==itemNo){found=true;}
            }
        }return null;
    }
    function addReviewSets(partNo,itemNo,repsValue,quarter,count){
        if(!active||!finished||partNo<0||partNo>=results.size()||partNo>=plan["parts"].size()){return false;}
        var p=plan["parts"][partNo];var r=results[partNo];
        if(p["warm"]||usesRoundScore(p)||!p["id"].equals(r["id"])||itemNo<0||itemNo>=p["items"].size()||repsValue<1||repsValue>2000||quarter< -1||quarter>4000||count<1||totalSets()+count>60){return false;}
        var item=p["items"][itemNo];if(!canReviewMovement(p,item)||item["maxReps"]==true&&count!=1){return false;}
        var key=item["key"];
        var next=[];var a=r["sets"];for(var i=0;i<a.size();i+=1){next.add(a[i]);}
        for(var j=0;j<count;j+=1){next.add({"key"=>key,"reps"=>repsValue,"kg"=>quarter<0?null:quarter/4.0,"confirmed"=>true});}
        r["sets"]=next;
        return true;
    }
    function totalSets(){return allSets().size();}
    function totalReps(){var a=allSets();var n=0;for(var i=0;i<a.size();i+=1){n+=a[i]["reps"];}return n;}
    function knownVolume(){var a=allSets();var n=0.0;for(var i=0;i<a.size();i+=1){if(a[i]["kg"]!=null){n+=a[i]["reps"]*a[i]["kg"];}}return n;}
    function summary(){
        var a=allSets();var out="";
        for(var i=0;i<a.size();i+=1){
            var r=a[i];var name="SETT";
            for(var j=0;j<plan["parts"].size();j+=1){var items=plan["parts"][j]["items"];for(var k=0;k<items.size();k+=1){if(items[k]["key"].equals(r["key"])){name=items[k]["name"];}}}
            var entry=name+" "+r["reps"].toString()+"x"+(r["kg"]==null?"?":r["kg"].format("%.2f"))+"; ";
            if(out.length()+entry.length()>100){return out+"...";}out+=entry;
        }return out;
    }
    function hasMeasured(){for(var i=0;i<results.size();i+=1){var p=plan["parts"][i];var r=results[i];if(!p["warm"]&&(r["sets"].size()>0||p["mode"]==0||(p["mode"]==4&&r["status"].equals("completed")&&r["elapsed"]>0)||(p["format"]!=null&&(p["format"].equals("Row Intervals")||p["format"].equals("Stasjonssirkel"))&&r["elapsed"]>0))){return true;}}return false;}
    function detailText(idx){var i=part()["items"][idx];return i["dose"]+(i["previous"]==null?"":" | SIST: "+i["previous"]);}
    function detailChunks(idx){
        var d=detailText(idx);var out=[];var start=0;
        while(start<d.length()){
            var end=minValue(d.length(),start+20);var cut=end;
            if(end<d.length()){for(var i=end;i>start+7;i-=1){if(d.substring(i-1,i).equals(" ")){cut=i;break;}}}
            out.add(d.substring(start,cut));start=cut;
        }
        if(out.size()==0){out.add("");}return out;
    }
    function detailPages(idx){return detailChunks(idx).size();}
    function detailLine(idx,page){var chunks=detailChunks(idx);return chunks[maxValue(0,minValue(chunks.size()-1,page))];}
    function totalSeconds(){var sum=0;for(var i=0;i<results.size();i+=1){sum+=results[i]["elapsed"];}return sum;}
    function result(attempt,epoch){
        if(!finished||attempt==null||epoch<=0){return null;}
        var date=Calendar.info(new Time.Moment(epoch),Time.FORMAT_SHORT);
        var day=date.year.format("%04d")+"-"+date.month.format("%02d")+"-"+date.day.format("%02d");
        return {"attemptId"=>attempt,"planId"=>plan["planId"],"workoutDate"=>day,"parts"=>results};
    }
}
