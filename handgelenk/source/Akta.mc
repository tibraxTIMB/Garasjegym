using Toybox.Application as App;
using Toybox.Lang as L;
// A bounded, explicit local journal. No auto deletion, no guessed sync status.
// Separate records keep the older vivoactive heap from loading all detailed sets.
class Akta {
    var index=[];
    var healthy=true;var pendingCache=-1;
    function initialize() {
        try {var data=App.Storage.getValue("hg2Index");if(data!=null){index=data as L.Array;}}catch(e){healthy=false;}
    }
    function publishGlance(){
        pendingCache=-1;
        try{
            var pendingCount=0;var latest=null;var missing=false;
            for(var i=0;i<index.size();i+=1){var r=readAt(i);if(r==null){missing=true;continue;}if(latest==null){latest=r;}if(r["syncState"]!=null&&r["syncState"].equals("pending")){pendingCount+=1;}}
            pendingCache=pendingCount;
            var title=latest==null?"":latest["mode"];
            App.Storage.setValue("hgGlanceLog1",{"pending"=>pendingCount,"count"=>index.size(),"last"=>title.substring(0,minValue(48,title.length())),"seconds"=>latest==null?0:latest["seconds"],"incomplete"=>latest!=null&&latest["reason"].equals("interrupted"),"fault"=>missing});
        }catch(e){try{App.Storage.deleteValue("hgGlanceLog1");}catch(ignore){}}
    }
    function pendingCount(){if(pendingCache>=0){return pendingCache;}var n=0;for(var i=0;i<index.size();i+=1){var r=readAt(i);if(r!=null&&r["syncState"]!=null&&r["syncState"].equals("pending")){n+=1;}}pendingCache=n;return n;}
    function count(){return index.size();}
    function canStart(){return healthy && (index.size()<12||reclaimable()>=0);}
    function reclaimable(){for(var i=index.size()-1;i>=0;i-=1){var r=readAt(i);if(r!=null&&r["syncState"]!=null&&r["syncState"].equals("synced")&&r["ggLogId"]!=null){return i;}}return -1;}
    function ghostFor(deviceId,signature){if(signature==null||deviceId==null){return null;}for(var i=0;i<index.size();i+=1){var r=readAt(i);if(r!=null&&r["deviceId"]!=null&&r["deviceId"].equals(deviceId)&&r["ghostSignature"]!=null&&r["ghostSignature"].equals(signature)&&r["programResult"]!=null&&r["reason"]!=null&&!r["reason"].equals("interrupted")){return r["programResult"];}}return null;}
    // Local quick-strength reference only, same exercise index and exact rep count.
    // Never call this a lifetime GG PR; archive is a bounded cache.
    function localBest(ex,reps){
        var best=null;
        for(var i=0;i<index.size();i+=1){
            var row=readAt(i);
            if(row==null||row["exerciseVersion"]!=1||row["reason"]==null||row["reason"].equals("interrupted")||row["deviceId"]!=null){continue;}
            var sets=row["sets"];if(sets==null){continue;}
            for(var j=0;j<sets.size();j+=1){var s=sets[j];if(s[0]==ex&&s[1]==reps&&s[2]>0&&(best==null||s[2]>best)){best=s[2];}}
        }return best;
    }
    function newId(epoch){
        if(!canStart()){return null;}
        if(index.size()>=12){var p=reclaimable();if(p<0||!removeAt(p)){return null;}}
        try {
            var raw=App.Storage.getValue("hg2Serial");var n=raw==null?0:(raw as L.Number);n+=1;
            App.Storage.setValue("hg2Serial",n);
            return epoch.toString()+"-"+n.toString();
        }catch(e){healthy=false;return null;}
    }
    function markDiscard(id){
        if(id==null){return true;}
        try{App.Storage.setValue("hgDiscard1",id);return true;}catch(e){return false;}
    }
    function clearDiscard(id){
        try{
            var raw=App.Storage.getValue("hg2Draft");
            if(raw!=null&&(raw as L.Dictionary)["id"].equals(id)){App.Storage.deleteValue("hg2Draft");}
            App.Storage.deleteValue("hgDiscard1");return true;
        }catch(e){return false;}
    }
    function writeDraft(record){
        try{App.Storage.setValue("hg2Draft",record);return true;}catch(e){return false;}
    }
    function finalize(record,clear){
        try{
            var id=record["id"];if(id==null){return false;}
            var seen=false;
            for(var i=0;i<index.size();i+=1){if(index[i].equals(id)){seen=true;}}
            if(!seen && index.size()>=12){return false;}
            App.Storage.setValue("hg2Result-"+id,record);
            if(!seen){
                var next=[id];for(var j=0;j<index.size();j+=1){next.add(index[j]);}
                App.Storage.setValue("hg2Index",next);index=next;
            }
            if(clear){App.Storage.deleteValue("hg2Draft");}
            healthy=true;publishGlance();return true;
        }catch(e){return false;}
    }
    function recover(){
        pendingCache=-1;
        try{
            var saved=App.Storage.getValue("hg2Index");index=saved==null?[]:(saved as L.Array);
            var raw=App.Storage.getValue("hg2Draft");
            if(raw!=null){
                var record=raw as L.Dictionary;
                var discard=App.Storage.getValue("hgDiscard1");
                if(discard!=null&&discard.equals(record["id"])){App.Storage.deleteValue("hg2Draft");App.Storage.deleteValue("hgDiscard1");healthy=true;publishGlance();return true;}
                // A final archive may already have been saved before draft deletion.
                var priorRaw=App.Storage.getValue("hg2Result-"+record["id"]);
                var prior=priorRaw==null?null:(priorRaw as L.Dictionary);
                if(prior!=null && (prior["fitStatus"].equals("FIT LAGRA")||prior["fitStatus"].equals("FIT LAGRA DELVIS"))){
                    if(!finalize(prior,true)){healthy=false;return false;}
                }
                else {
                    if(record["reason"].equals("in_progress")){record["reason"]="interrupted";record["syncState"]="local";}
                    record["fitStatus"]="FIT UKJENT";
                    if(!finalize(record,true)){healthy=false;return false;}
                }
            }
            healthy=true;publishGlance();return true;
        }catch(e){healthy=false;return false;}
    }
    function readAt(pos){
        if(pos<0||pos>=index.size()){return null;}
        try{var raw=App.Storage.getValue("hg2Result-"+index[pos]);return raw==null?null:(raw as L.Dictionary);}catch(e){return null;}
    }
    function pending(deviceId){
        for(var i=index.size()-1;i>=0;i-=1){
            var row=readAt(i);
            if(row!=null&&row["syncState"]!=null&&row["syncState"].equals("pending")&&row["deviceId"]!=null&&row["deviceId"].equals(deviceId)&&row["programResult"]!=null){return row;}
        }return null;
    }
    function ack(id,logId,deviceId){
        if(!(id instanceof L.String)||id.length()==0||!(logId instanceof L.String)||logId.length()==0||!(deviceId instanceof L.String)||deviceId.length()==0){return false;}
        try{
            var raw=App.Storage.getValue("hg2Result-"+id);if(raw==null){return false;}
            var row=raw as L.Dictionary;
            if(!id.equals(row["id"])||!deviceId.equals(row["deviceId"])||row["programResult"]==null){return false;}
            if("synced".equals(row["syncState"])){return logId.equals(row["ggLogId"]);}
            if(!"pending".equals(row["syncState"])||row["ggLogId"]!=null){return false;}
            row["syncState"]="synced";row["ggLogId"]=logId;
            App.Storage.setValue("hg2Result-"+id,row);publishGlance();return true;
        }catch(e){return false;}
    }
    function removeAt(pos){
        if(pos<0||pos>=index.size()){return false;}
        try {
            var raw=App.Storage.getValue("hg2Draft");
            if(raw!=null && (raw as L.Dictionary)["id"].equals(index[pos])){return false;}
            var id=index[pos];var record=readAt(pos);
            if(record!=null&&record["syncState"]!=null&&record["syncState"].equals("pending")){return false;}
            var next=[];
            for(var i=0;i<index.size();i+=1){if(i!=pos){next.add(index[i]);}}
            App.Storage.setValue("hg2Index",next);index=next;
            App.Storage.deleteValue("hg2Result-"+id);healthy=true;publishGlance();return true;
        }catch(e){return false;}
    }
}
